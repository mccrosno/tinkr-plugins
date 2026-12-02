/** @param {import('../tinkr-api').TinkrApi} api */

// WMO weather codes (Open-Meteo) -> [label, emoji by day, emoji by night]
const CODES = {
  0: ['Clear', '☀️', '🌙'],
  1: ['Mostly clear', '🌤️', '🌙'],
  2: ['Partly cloudy', '⛅', '☁️'],
  3: ['Overcast', '☁️', '☁️'],
  45: ['Fog', '🌫️', '🌫️'],
  48: ['Freezing fog', '🌫️', '🌫️'],
  51: ['Light drizzle', '🌦️', '🌧️'],
  53: ['Drizzle', '🌦️', '🌧️'],
  55: ['Heavy drizzle', '🌧️', '🌧️'],
  56: ['Freezing drizzle', '🌧️', '🌧️'],
  57: ['Freezing drizzle', '🌧️', '🌧️'],
  61: ['Light rain', '🌦️', '🌧️'],
  63: ['Rain', '🌧️', '🌧️'],
  65: ['Heavy rain', '🌧️', '🌧️'],
  66: ['Freezing rain', '🌧️', '🌧️'],
  67: ['Freezing rain', '🌧️', '🌧️'],
  71: ['Light snow', '🌨️', '🌨️'],
  73: ['Snow', '🌨️', '🌨️'],
  75: ['Heavy snow', '❄️', '❄️'],
  77: ['Snow grains', '🌨️', '🌨️'],
  80: ['Light showers', '🌦️', '🌧️'],
  81: ['Showers', '🌧️', '🌧️'],
  82: ['Violent showers', '⛈️', '⛈️'],
  85: ['Snow showers', '🌨️', '🌨️'],
  86: ['Heavy snow showers', '❄️', '❄️'],
  95: ['Thunderstorm', '⛈️', '⛈️'],
  96: ['Thunderstorm, hail', '⛈️', '⛈️'],
  99: ['Thunderstorm, hail', '⛈️', '⛈️'],
}
const describe = (code, isDay = 1) => {
  const c = CODES[code] ?? ['Unknown', '🌡️', '🌡️']
  return { label: c[0], icon: isDay ? c[1] : c[2] }
}

const CSS = `
.weather-root { flex: 1; min-height: 0; display: flex; flex-direction: column; container-type: size; color: var(--tk-text); }
.weather-scroll { flex: 1; min-height: 0; overflow: auto; padding: 10px; display: flex; flex-direction: column; gap: 12px; }
.weather-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.weather-place { flex: 1; min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.weather-muted { color: var(--tk-text-muted, var(--tk-text)); opacity: 0.75; font-size: 0.85em; }
.weather-now { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; }
.weather-big-icon { font-size: 2.6em; line-height: 1; }
.weather-temp { font-size: 2.2em; font-weight: 600; line-height: 1; }
.weather-facts { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.weather-section { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.weather-section h4 { margin: 0; font-size: 0.8em; text-transform: uppercase; letter-spacing: 0.05em; opacity: 0.7; }
.weather-hours { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; }
.weather-hour { flex: 0 0 auto; display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 6px 8px; border-radius: 6px; background: var(--tk-surface-2, var(--tk-surface)); min-width: 48px; }
.weather-days { display: grid; gap: 4px; }
.weather-day { display: grid; grid-template-columns: minmax(3em, 1fr) 1.8em minmax(0, 2fr) auto; align-items: center; gap: 8px;
  padding: 4px 6px; border-radius: 6px; }
.weather-day:nth-child(odd) { background: var(--tk-surface-2, var(--tk-surface)); }
.weather-day-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.weather-day-range { white-space: nowrap; font-variant-numeric: tabular-nums; }
.weather-error { color: var(--tk-danger, #e55); overflow-wrap: anywhere; }
@container (min-width: 560px) and (max-height: 260px) {
  .weather-scroll { flex-direction: row; align-items: flex-start; }
  .weather-section, .weather-now-wrap { flex: 1; min-width: 0; }
}
@container (max-width: 220px) {
  .weather-day { grid-template-columns: minmax(2.5em, 1fr) 1.6em auto; }
  .weather-day-desc { display: none; }
}
`

export function activate(api) {
  api.styles.add(CSS)

  /** @type {null | { place: string, data: any, at: number }} */
  let latest = null
  let error = ''
  let loading = false
  const listeners = new Set()
  const notify = () => listeners.forEach((fn) => fn())

  async function getJson(url) {
    const r = await api.programs.run('curl', ['-s', '-S', '-f', '-L', '--max-time', '15', url], { timeoutMs: 20000 })
    if (r.code !== 0) throw new Error(r.stderr.trim() || `curl exited with ${r.code}`)
    return JSON.parse(r.stdout)
  }

  async function resolvePlace() {
    const typed = String(api.settings.get('location') || '').trim()
    if (typed) {
      const cached = api.settings.get('geoCache', null)
      if (cached && cached.query === typed) return cached
      const g = await getJson(
        `https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=${encodeURIComponent(typed)}`,
      )
      const hit = g.results?.[0]
      if (!hit) throw new Error(`Couldn't find a place called "${typed}". Check the Location setting.`)
      const place = {
        query: typed,
        lat: hit.latitude,
        lon: hit.longitude,
        name: [hit.name, hit.admin1, hit.country_code].filter(Boolean).join(', '),
      }
      api.settings.set('geoCache', place)
      return place
    }
    // Detect from IP address, cached for 6 hours.
    const cached = api.settings.get('ipCache', null)
    if (cached && Date.now() - cached.at < 6 * 3600 * 1000) return cached
    const g = await getJson('https://get.geojs.io/v1/ip/geo.json')
    if (!g.latitude || !g.longitude) throw new Error('Couldn\'t detect your location. Set one in the plugin settings.')
    const place = {
      at: Date.now(),
      lat: Number(g.latitude),
      lon: Number(g.longitude),
      name: [g.city, g.region, g.country_code].filter(Boolean).join(', ') || 'Your area',
    }
    api.settings.set('ipCache', place)
    return place
  }

  async function refresh() {
    if (loading) return
    loading = true
    error = ''
    notify()
    try {
      const place = await resolvePlace()
      const metric = api.settings.get('units') === 'metric'
      const q = new URLSearchParams({
        latitude: String(place.lat),
        longitude: String(place.lon),
        current:
          'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,precipitation',
        hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset',
        temperature_unit: metric ? 'celsius' : 'fahrenheit',
        wind_speed_unit: metric ? 'kmh' : 'mph',
        precipitation_unit: metric ? 'mm' : 'inch',
        timezone: 'auto',
        forecast_days: '7',
      })
      const data = await getJson(`https://api.open-meteo.com/v1/forecast?${q}`)
      if (data.error) throw new Error(data.reason || 'The weather service returned an error.')
      latest = { place: place.name, data, at: Date.now() }
    } catch (e) {
      error = e?.message || String(e)
      api.log.warn('weather:', error)
    } finally {
      loading = false
      notify()
    }
  }

  // Refresh on a timer.
  function restartTimer() {
    clearInterval(timer)
    const mins = Math.max(5, Number(api.settings.get('refreshMinutes')) || 30)
    timer = setInterval(refresh, mins * 60 * 1000)
  }
  restartTimer()

  api.settings.onDidChange((key) => {
    if (key === 'refreshMinutes') restartTimer()
    if (key === 'location' || key === 'units') refresh()
  })

  const unitT = () => (api.settings.get('units') === 'metric' ? '°C' : '°F')
  const round = (n) => (n == null ? '–' : Math.round(n))
  const compass = (deg) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8]
  const hourLabel = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric' })
  const timeLabel = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  function summary() {
    if (!latest) return error ? `Weather unavailable: ${error}` : 'Loading weather…'
    const c = latest.data.current
    const d = describe(c.weather_code, c.is_day)
    const daily = latest.data.daily
    return `${d.icon} ${round(c.temperature_2m)}${unitT()} ${d.label} in ${latest.place} · H ${round(daily.temperature_2m_max[0])}° L ${round(daily.temperature_2m_min[0])}°`
  }

  const el = (tag, cls, text) => {
    const n = document.createElement(tag)
    if (cls) n.className = cls
    if (text != null) n.textContent = String(text)
    return n
  }

  function render(root) {
    root.replaceChildren()
    const scroll = el('div', 'weather-scroll')
    root.append(scroll)

    const head = el('div', 'weather-head')
    head.append(el('div', 'weather-place', latest ? `📍 ${latest.place}` : 'Weather'))
    const btn = el('button', 'tk-icon-button', loading ? '…' : '⟳')
    btn.title = 'Refresh'
    btn.disabled = loading
    btn.addEventListener('click', refresh)
    const gear = el('button', 'tk-icon-button', '⚙')
    gear.title = 'Location and units'
    gear.addEventListener('click', () => api.commands.execute('view.pluginSettings', api.plugin.name))
    head.append(btn, gear)
    scroll.append(head)

    if (error) scroll.append(el('div', 'weather-error', error))
    if (!latest) {
      if (!error) scroll.append(el('div', 'weather-muted', 'Loading…'))
      return
    }

    const { current: c, hourly: h, daily: dl, current_units: cu } = latest.data
    const now = describe(c.weather_code, c.is_day)

    const nowWrap = el('div', 'weather-now-wrap weather-section')
    const nowRow = el('div', 'weather-now')
    nowRow.append(el('div', 'weather-big-icon', now.icon), el('div', 'weather-temp', `${round(c.temperature_2m)}${unitT()}`))
    const facts = el('div', 'weather-facts')
    facts.append(
      el('div', null, now.label),
      el('div', 'weather-muted', `Feels like ${round(c.apparent_temperature)}° · Humidity ${round(c.relative_humidity_2m)}%`),
      el('div', 'weather-muted', `Wind ${round(c.wind_speed_10m)} ${cu.wind_speed_10m} ${compass(c.wind_direction_10m)}`),
      el('div', 'weather-muted', `Sunrise ${timeLabel(dl.sunrise[0])} · Sunset ${timeLabel(dl.sunset[0])}`),
    )
    nowRow.append(facts)
    nowWrap.append(nowRow, el('div', 'weather-muted', `Updated ${new Date(latest.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`))
    scroll.append(nowWrap)

    // Next 12 hours, starting at the current hour.
    const hoursSec = el('div', 'weather-section')
    hoursSec.append(el('h4', null, 'Next hours'))
    const hours = el('div', 'weather-hours')
    const nowMs = Date.now()
    let start = h.time.findIndex((t) => new Date(t).getTime() + 3600e3 > nowMs)
    if (start < 0) start = 0
    for (let i = start; i < Math.min(start + 12, h.time.length); i++) {
      const d = describe(h.weather_code[i], h.is_day[i])
      const cell = el('div', 'weather-hour')
      cell.title = d.label
      cell.append(
        el('div', 'weather-muted', i === start ? 'Now' : hourLabel(h.time[i])),
        el('div', null, d.icon),
        el('div', null, `${round(h.temperature_2m[i])}°`),
        el('div', 'weather-muted', h.precipitation_probability[i] ? `💧${h.precipitation_probability[i]}%` : ' '),
      )
      hours.append(cell)
    }
    hoursSec.append(hours)
    scroll.append(hoursSec)

    // 7 days.
    const daysSec = el('div', 'weather-section')
    daysSec.append(el('h4', null, '7 days'))
    const days = el('div', 'weather-days')
    dl.time.forEach((t, i) => {
      const d = describe(dl.weather_code[i], 1)
      const row = el('div', 'weather-day')
      row.title = d.label
      const name = i === 0 ? 'Today' : new Date(`${t}T12:00`).toLocaleDateString([], { weekday: 'short' })
      const rain = dl.precipitation_probability_max[i]
      row.append(
        el('div', 'weather-day-label', name),
        el('div', null, d.icon),
        el('div', 'weather-day-desc weather-muted weather-day-label', rain ? `${d.label} · 💧${rain}%` : d.label),
        el('div', 'weather-day-range', `${round(dl.temperature_2m_max[i])}° / ${round(dl.temperature_2m_min[i])}°`),
      )
      days.append(row)
    })
    daysSec.append(days)
    scroll.append(daysSec)
  }

  api.panels.register({
    id: 'panel',
    title: 'Weather',
    location: 'right',
    icon: 'M12 3v2M5.6 5.6l1.4 1.4M3 12h2M18.4 5.6 17 7M16 12a4 4 0 1 0-7.5 2M7 20h10a3 3 0 0 0 0-6 5 5 0 0 0-9.5-1A3.5 3.5 0 0 0 7 20z',
    mount(host, ctx) {
      const root = el('div', 'weather-root')
      host.append(root)
      const draw = () => render(root)
      listeners.add(draw)
      draw()
      // Fetch on open if the data is missing or older than the refresh interval.
      const stale = () => !latest || Date.now() - latest.at > (Number(api.settings.get('refreshMinutes')) || 30) * 60e3
      if (stale()) refresh()
      const sub = ctx.onDidChangeVisibility?.(() => ctx.visible && stale() && refresh())
      return () => {
        listeners.delete(draw)
        sub?.dispose?.()
        root.remove()
      }
    },
  })

  // Status bar button: shows the current temperature, opens the panel.
  api.actions.register({
    id: 'status',
    slot: 'statusbar',
    title: 'Weather',
    tooltip: 'Weather: open the forecast',
    icon: 'M12 3v2M5.6 5.6l1.4 1.4M3 12h2M18.4 5.6 17 7M16 12a4 4 0 1 0-7.5 2M7 20h10a3 3 0 0 0 0-6 5 5 0 0 0-9.5-1A3.5 3.5 0 0 0 7 20z',
    run: () => api.layout.show('weather.panel'),
  })

  api.commands.register({ id: 'open', title: 'Weather: show', run: () => api.layout.show('weather.panel') })
  api.commands.register({ id: 'refresh', title: 'Weather: refresh', run: refresh })

  api.slashCommands.register({
    name: 'weather',
    description: 'Show the current weather in your area',
    async run() {
      await refresh()
      return summary()
    },
  })

  // First fetch in the background so the status button has data.
  firstFetch = setTimeout(refresh, 1500)
}

let timer = null
let firstFetch = null
export function deactivate() {
  clearInterval(timer)
  clearTimeout(firstFetch)
}
