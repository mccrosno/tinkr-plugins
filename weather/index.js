// Weather panel: finds where you are and shows the current conditions, the next hours and
// the week ahead from Open-Meteo (free, no API key).
//
// Where you are, in order:
//   1. The "Location" setting, if you typed a place (looked up with Open-Meteo's geocoder).
//   2. Windows location services, read through PowerShell. The webview's own
//      navigator.geolocation isn't used: in Tinkr it times out even with location turned on.
//   3. An approximate location from your IP address (ipwho.is, then ipapi.co).

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search'
const REVERSE_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client'

// Asks Windows for a position and prints it as JSON. Waits at most 10 seconds for a fix.
const WINDOWS_LOCATION_SCRIPT = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Device
$w = New-Object System.Device.Location.GeoCoordinateWatcher
[void]$w.TryStart($false, [TimeSpan]::FromSeconds(10))
$deadline = (Get-Date).AddSeconds(10)
while ($w.Status -ne 'Ready' -and $w.Permission -ne 'Denied' -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 200 }
$c = $w.Position.Location
$denied = $w.Permission -eq 'Denied'
$w.Stop()
if ($denied) { @{ error = 'location access is turned off in Windows settings' } | ConvertTo-Json -Compress }
elseif ($c.IsUnknown) { @{ error = 'Windows has no position yet' } | ConvertTo-Json -Compress }
else { @{ lat = $c.Latitude; lon = $c.Longitude; accuracy = $c.HorizontalAccuracy } | ConvertTo-Json -Compress }
`

/** @param {import('../tinkr-api').TinkrApi} api */
export function activate(api) {
  api.styles.add(CSS)

  /** Set by the panel once it's mounted, so the command can reach it. */
  let refreshPanel = null

  api.panels.register({
    id: 'panel',
    title: 'Weather',
    location: 'right',
    // A sun peeking out from behind a cloud.
    icon: 'M9 3v1.5M4.2 5.2l1 1M2.5 10H4M13.8 5.2l-1 1M6.2 12.3A3.5 3.5 0 1 1 12.4 8.6M9 20h8.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 9 20z',
    mount(el, ctx) {
      const panel = createPanel(api, el, ctx)
      refreshPanel = panel.refresh
      return () => {
        refreshPanel = null
        panel.dispose()
      }
    },
  })

  api.commands.register({
    id: 'refresh',
    title: 'Weather: refresh',
    run: () => {
      api.layout.show('weather.panel')
      refreshPanel?.({ relocate: true })
    },
  })
}

// ---------------------------------------------------------------------------
// The panel
// ---------------------------------------------------------------------------

function createPanel(api, el, ctx) {
  const root = h('div', 'wx')
  const scroll = h('div', 'wx-scroll')
  root.append(scroll)
  el.append(root)

  /** @type {{ lat: number, lon: number, name: string, source: 'manual' | 'device' | 'ip' } | null} */
  let place = null
  let weather = null
  let error = null
  let loading = false
  let updatedAt = 0
  let disposed = false
  let timer = null
  let ageTimer = null

  /** A refresh asked for while one was running; it runs when that one ends. */
  let queued = null

  async function refresh({ relocate = false } = {}) {
    if (disposed) return
    if (loading) {
      queued = { relocate: relocate || !!queued?.relocate }
      return
    }
    loading = true
    error = null
    render()
    try {
      if (!place || relocate) place = await locate(api)
      weather = await getForecast(place, units(api))
      updatedAt = Date.now()
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
      api.log.warn('Weather: ' + error)
    } finally {
      loading = false
      if (!disposed) render()
      if (queued && !disposed) {
        const next = queued
        queued = null
        refresh(next)
      }
    }
  }

  function render() {
    scroll.replaceChildren(renderHeader())
    if (error) scroll.append(renderError())
    if (weather && place) {
      scroll.append(renderBody(weather, units(api)))
    } else if (loading) {
      scroll.append(h('div', 'wx-empty', 'Finding your location and the forecast…'))
    }
  }

  function renderHeader() {
    const head = h('div', 'wx-head')
    const where = h('div', 'wx-place')
    const name = h('div', 'wx-name', place ? place.name : 'Weather')
    if (place) name.title = `${place.name} (${place.lat.toFixed(3)}, ${place.lon.toFixed(3)})`
    where.append(name)

    // Two lines, so neither is cut off in a narrow panel.
    if (place) where.append(h('div', 'wx-sub', SOURCE_LABEL[place.source]))
    if (updatedAt) where.append(h('div', 'wx-sub wx-age', `Updated ${ago(updatedAt)}`))
    head.append(where)

    const buttons = h('div', 'wx-buttons')
    if (place?.source === 'ip') {
      const set = h('button', 'tk-button', 'Set location')
      set.title = 'Type a city in the plugin settings for a more exact forecast'
      set.addEventListener('click', () => api.commands.execute('view.pluginSettings', api.plugin.name))
      buttons.append(set)
    }
    const again = h('button', 'tk-icon-button wx-refresh')
    again.title = 'Refresh (finds your location again)'
    again.setAttribute('aria-label', 'Refresh')
    again.disabled = loading
    again.append(svgIcon(REFRESH_PATH, loading ? 'wx-spin' : ''))
    again.addEventListener('click', () => refresh({ relocate: true }))
    buttons.append(again)
    head.append(buttons)
    return head
  }

  function renderError() {
    const box = h('div', 'wx-error')
    box.append(h('div', null, weather ? `Couldn't update: ${error}` : `Couldn't load the weather: ${error}`))
    return box
  }

  // Refresh on a timer while the panel is on screen, and when it comes back if the data is old.
  function schedule() {
    clearInterval(timer)
    const minutes = Math.max(5, Number(api.settings.get('refreshMinutes')) || 30)
    timer = setInterval(() => ctx.visible && refresh(), minutes * 60_000)
  }
  // Keeps "Updated 5 min ago" honest without a full refresh.
  ageTimer = setInterval(() => {
    if (!ctx.visible || !updatedAt) return
    const age = scroll.querySelector('.wx-age')
    if (age) age.textContent = `Updated ${ago(updatedAt)}`
  }, 30_000)

  const visibility = ctx.onDidChangeVisibility((visible) => {
    const minutes = Math.max(5, Number(api.settings.get('refreshMinutes')) || 30)
    if (visible && Date.now() - updatedAt > minutes * 60_000) refresh()
  })

  const settings = api.settings.onDidChange((key) => {
    if (key === 'location' || key === 'useWindowsLocation') refresh({ relocate: true })
    else if (key === 'units') refresh()
    else if (key === 'refreshMinutes') schedule()
  })

  schedule()
  render()
  // Load once straight away: after a reload the panel can be on screen without `visible`
  // being true yet, and no visibility change follows to start it.
  refresh()

  return {
    refresh,
    dispose() {
      disposed = true
      clearInterval(timer)
      clearInterval(ageTimer)
      visibility.dispose()
      settings.dispose()
      root.remove()
    },
  }
}

const SOURCE_LABEL = {
  manual: 'From your settings',
  device: 'Your current location (Windows)',
  ip: 'Approximate, from your IP address',
}

function units(api) {
  return api.settings.get('units') === 'metric' ? 'metric' : 'imperial'
}

// ---------------------------------------------------------------------------
// Drawing the forecast
// ---------------------------------------------------------------------------

function renderBody(w, unitSystem) {
  const body = h('div', 'wx-body')
  const c = w.current
  const tempUnit = unitSystem === 'metric' ? '°C' : '°F'
  const windUnit = unitSystem === 'metric' ? 'km/h' : 'mph'
  const precipUnit = unitSystem === 'metric' ? 'mm' : 'in'

  // Now
  const now = h('div', 'wx-now')
  const main = h('div', 'wx-now-main')
  main.append(weatherIcon(c.weather_code, c.is_day === 1, 'wx-now-icon'))
  const temps = h('div', 'wx-now-temps')
  temps.append(h('div', 'wx-temp', `${Math.round(c.temperature_2m)}°`))
  temps.append(h('div', 'wx-cond', describe(c.weather_code)))
  main.append(temps)
  now.append(main)

  const today = w.daily
  const facts = h('dl', 'wx-facts')
  const fact = (label, value) => {
    const row = h('div', 'wx-fact')
    row.append(h('dt', null, label), h('dd', null, value))
    facts.append(row)
  }
  fact('Feels like', `${Math.round(c.apparent_temperature)}${tempUnit}`)
  if (today?.temperature_2m_max?.length) {
    fact('High / low', `${Math.round(today.temperature_2m_max[0])}° / ${Math.round(today.temperature_2m_min[0])}°`)
  }
  fact('Humidity', `${Math.round(c.relative_humidity_2m)}%`)
  fact('Wind', `${Math.round(c.wind_speed_10m)} ${windUnit} ${compass(c.wind_direction_10m)}`)
  if (c.precipitation > 0) fact('Precipitation', `${c.precipitation} ${precipUnit}`)
  if (today?.sunrise?.length) {
    fact('Sunrise', clock(today.sunrise[0]))
    fact('Sunset', clock(today.sunset[0]))
  }
  now.append(facts)
  body.append(now)

  // The next 24 hours, starting with the current hour.
  const hourly = w.hourly
  if (hourly?.time?.length) {
    const start = Math.max(0, hourly.time.findIndex((t) => t >= c.time.slice(0, 13)))
    const section = h('section', 'wx-section wx-hours-section')
    section.append(h('h3', 'wx-heading', 'Next hours'))
    const strip = h('div', 'wx-hours')
    for (let i = start; i < Math.min(start + 24, hourly.time.length); i++) {
      const cell = h('div', 'wx-hour')
      cell.append(h('div', 'wx-hour-time', i === start ? 'Now' : hourLabel(hourly.time[i])))
      cell.append(weatherIcon(hourly.weather_code[i], hourly.is_day?.[i] !== 0, 'wx-hour-icon'))
      cell.append(h('div', 'wx-hour-temp', `${Math.round(hourly.temperature_2m[i])}°`))
      const chance = hourly.precipitation_probability?.[i]
      cell.append(h('div', 'wx-chance', chance >= 10 ? `${chance}%` : ' '))
      cell.title = `${describe(hourly.weather_code[i])}${chance >= 10 ? `, ${chance}% chance of precipitation` : ''}`
      strip.append(cell)
    }
    section.append(strip)
    body.append(section)
  }

  // The week. Bars show each day's range against the whole week's range.
  if (today?.time?.length) {
    const section = h('section', 'wx-section wx-days-section')
    section.append(h('h3', 'wx-heading', `${today.time.length}-day forecast`))
    const list = h('div', 'wx-days')
    const lo = Math.min(...today.temperature_2m_min)
    const hi = Math.max(...today.temperature_2m_max)
    const span = Math.max(1, hi - lo)
    today.time.forEach((day, i) => {
      const row = h('div', 'wx-day')
      row.title = describe(today.weather_code[i])
      row.append(h('div', 'wx-day-name', i === 0 ? 'Today' : dayLabel(day)))
      row.append(weatherIcon(today.weather_code[i], true, 'wx-day-icon'))
      const chance = today.precipitation_probability_max?.[i]
      row.append(h('div', 'wx-chance', chance >= 10 ? `${chance}%` : ''))
      row.append(h('div', 'wx-day-lo', `${Math.round(today.temperature_2m_min[i])}°`))
      const bar = h('div', 'wx-bar')
      const fill = h('div', 'wx-bar-fill')
      fill.style.left = `${((today.temperature_2m_min[i] - lo) / span) * 100}%`
      fill.style.right = `${((hi - today.temperature_2m_max[i]) / span) * 100}%`
      bar.append(fill)
      row.append(bar)
      row.append(h('div', 'wx-day-hi', `${Math.round(today.temperature_2m_max[i])}°`))
      list.append(row)
    })
    section.append(list)
    body.append(section)
  }

  body.append(h('div', 'wx-credit', 'Weather data by Open-Meteo.com'))
  return body
}

// ---------------------------------------------------------------------------
// Location and forecast requests
// ---------------------------------------------------------------------------

async function locate(api) {
  const typed = String(api.settings.get('location') || '').trim()
  if (typed) return geocode(typed)

  if (api.settings.get('useWindowsLocation') !== false) {
    try {
      const { lat, lon } = await windowsPosition(api)
      const name = await placeName(lat, lon).catch(() => null)
      return { lat, lon, name: name || `${lat.toFixed(2)}, ${lon.toFixed(2)}`, source: 'device' }
    } catch (e) {
      api.log.info(`Weather: Windows location unavailable (${e?.message || e}); using your IP address instead`)
    }
  }

  // Not every IP database knows the town (geojs.io only knew the country on this network),
  // so try two and take the first that does.
  let lastError = null
  for (const lookup of [ipWhoIs, ipApiCo]) {
    try {
      return await lookup()
    } catch (e) {
      lastError = e
      api.log.info(`Weather: ${e?.message || e}`)
    }
  }
  throw new Error(`Could not work out your location (${lastError?.message || 'no answer'}). Type a place in the Location setting.`)
}

/** Windows location services, read through PowerShell. */
async function windowsPosition(api) {
  const r = await api.programs.run(
    'powershell',
    ['-NoProfile', '-NonInteractive', '-Command', WINDOWS_LOCATION_SCRIPT],
    { timeoutMs: 25_000 },
  )
  if (r.code !== 0) throw new Error(r.stderr.trim().split('\n')[0] || `PowerShell exited with ${r.code}`)
  const out = JSON.parse(r.stdout.trim())
  if (out.error) throw new Error(out.error)
  const lat = Number(out.lat)
  const lon = Number(out.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('Windows gave no coordinates')
  return { lat, lon }
}

async function ipWhoIs() {
  const r = await getJson('https://ipwho.is/')
  if (r.success === false) throw new Error(`ipwho.is: ${r.message || 'no answer'}`)
  return ipPlace(r.latitude, r.longitude, r.city, r.region, r.country)
}

async function ipApiCo() {
  const r = await getJson('https://ipapi.co/json/')
  if (r.error) throw new Error(`ipapi.co: ${r.reason || 'no answer'}`)
  return ipPlace(r.latitude, r.longitude, r.city, r.region, r.country_name)
}

function ipPlace(latitude, longitude, city, region, country) {
  const lat = Number(latitude)
  const lon = Number(longitude)
  if (!city || !Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('the IP lookup only knew the country')
  return { lat, lon, name: [city, region || country].filter(Boolean).join(', '), source: 'ip' }
}

/** "Starkville, Mississippi" for a point, or null. */
async function placeName(lat, lon) {
  const r = await getJson(`${REVERSE_URL}?latitude=${lat}&longitude=${lon}&localityLanguage=en`)
  const town = r.city || r.locality
  const region = r.principalSubdivision || r.countryName
  return [town, region].filter(Boolean).join(', ') || null
}

/** A typed place such as "Starkville" or "Starkville, MS" to coordinates. */
async function geocode(text) {
  // The geocoder matches the town name only, so search with what comes before a comma
  // and use the rest to pick between towns of the same name.
  const [town, ...rest] = text.split(',').map((s) => s.trim())
  const hint = rest.join(' ').toLowerCase()
  const r = await getJson(`${GEOCODE_URL}?name=${encodeURIComponent(town)}&count=10&language=en&format=json`)
  const results = r.results || []
  if (!results.length) throw new Error(`No place called "${text}" was found. Check the Location setting.`)
  const matches = (p) =>
    [p.admin1, p.country, p.country_code, STATE_CODES[p.admin1]]
      .filter(Boolean)
      .some((v) => v.toLowerCase() === hint || v.toLowerCase().startsWith(hint))
  const best = (hint && results.find(matches)) || results[0]
  const name = [best.name, best.admin1 || best.country].filter(Boolean).join(', ')
  return { lat: best.latitude, lon: best.longitude, name, source: 'manual' }
}

async function getForecast(place, unitSystem) {
  const params = new URLSearchParams({
    latitude: String(place.lat),
    longitude: String(place.lon),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,precipitation,wind_speed_10m,wind_direction_10m',
    hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset',
    timezone: 'auto',
    forecast_days: '7',
  })
  if (unitSystem === 'imperial') {
    params.set('temperature_unit', 'fahrenheit')
    params.set('wind_speed_unit', 'mph')
    params.set('precipitation_unit', 'inch')
  }
  return getJson(`${FORECAST_URL}?${params}`)
}

async function getJson(url) {
  const abort = new AbortController()
  const limit = setTimeout(() => abort.abort(), 15_000)
  try {
    const res = await fetch(url, { signal: abort.signal })
    if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`)
    return await res.json()
  } catch (e) {
    if (e?.name === 'AbortError') throw new Error(`${new URL(url).host} took too long to answer`)
    if (e instanceof TypeError) throw new Error(`couldn't reach ${new URL(url).host} (${e.message})`)
    throw e
  } finally {
    clearTimeout(limit)
  }
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

// WMO weather codes, as Open-Meteo returns them.
const CONDITIONS = {
  0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Freezing fog',
  51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle',
  61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain',
  71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains',
  80: 'Light showers', 81: 'Showers', 82: 'Heavy showers', 85: 'Snow showers', 86: 'Heavy snow showers',
  95: 'Thunderstorms', 96: 'Thunderstorms with hail', 99: 'Thunderstorms with hail',
}
const describe = (code) => CONDITIONS[code] ?? 'Unknown'

function iconKind(code, day) {
  if (code === 0 || code === 1) return day ? 'sun' : 'moon'
  if (code === 2) return day ? 'partly' : 'partlyNight'
  if (code === 3) return 'cloud'
  if (code === 45 || code === 48) return 'fog'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  if (code >= 95) return 'storm'
  if (code >= 51) return 'rain'
  return 'cloud'
}

const compass = (deg) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8]

// Open-Meteo gives local times at the forecast's place, like "2026-12-02T14:00", with no
// offset. Read the parts directly so the computer's own time zone doesn't shift them.
function hourLabel(iso) {
  const hour = Number(iso.slice(11, 13))
  return `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`
}
function clock(iso) {
  const hour = Number(iso.slice(11, 13))
  return `${hour % 12 || 12}:${iso.slice(14, 16)} ${hour < 12 ? 'AM' : 'PM'}`
}
function dayLabel(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short' })
}
function ago(time) {
  const minutes = Math.round((Date.now() - time) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  return `${Math.round(minutes / 60)} h ago`
}

const STATE_CODES = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO',
  Connecticut: 'CT', Delaware: 'DE', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID',
  Illinois: 'IL', Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA',
  Maine: 'ME', Maryland: 'MD', Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN',
  Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV',
  'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY',
  'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR',
  Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD',
  Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA', Washington: 'WA',
  'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY',
}

// ---------------------------------------------------------------------------
// Elements and icons
// ---------------------------------------------------------------------------

/** An element with an optional class and text (always as text, never as HTML). */
function h(tag, cls, text) {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text != null) el.textContent = text
  return el
}

const SVG_NS = 'http://www.w3.org/2000/svg'
const REFRESH_PATH = 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7'

function svgIcon(d, cls) {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('class', `wx-svg ${cls || ''}`)
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(SVG_NS, 'path')
  path.setAttribute('d', d)
  svg.append(path)
  return svg
}

// Each icon is a list of [path, color role]. Roles map to theme-friendly colors in CSS.
const CLOUD = 'M7 19h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.4A3.3 3.3 0 0 0 7 19z'
const SMALL_CLOUD = 'M8 17h9a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 8 17z'
const SUN_RAYS = 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'
const ICONS = {
  sun: [['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'sun'], [SUN_RAYS, 'sun']],
  moon: [['M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z', 'moon']],
  partly: [
    ['M9 3v1.5M4.2 5.2l1 1M2.5 10H4M13.8 5.2l-1 1', 'sun'],
    ['M6.2 12.3A3.5 3.5 0 1 1 12.4 8.6', 'sun'],
    ['M9 20h8.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 9 20z', 'cloud'],
  ],
  partlyNight: [
    ['M12.6 7.8A4.5 4.5 0 0 1 6.8 3a4.5 4.5 0 1 0 0 9', 'moon'],
    ['M9 20h8.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 9 20z', 'cloud'],
  ],
  cloud: [[CLOUD, 'cloud']],
  fog: [['M8 11h9a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 8 11z', 'cloud'], ['M4 15h16M6 19h12', 'cloud']],
  rain: [[SMALL_CLOUD, 'cloud'], ['M9 19.5l-1 2M13 19.5l-1 2M17 19.5l-1 2', 'rain']],
  snow: [[SMALL_CLOUD, 'cloud'], ['M9 20h.01M13 21h.01M17 20h.01M11 22.5h.01M15 22.5h.01', 'snow']],
  storm: [[SMALL_CLOUD, 'cloud'], ['M13 17l-2.5 3.5h3l-2 3', 'storm']],
}

function weatherIcon(code, day, cls) {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('class', `wx-wicon ${cls}`)
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', describe(code))
  for (const [d, role] of ICONS[iconKind(code, day)]) {
    const path = document.createElementNS(SVG_NS, 'path')
    path.setAttribute('d', d)
    path.setAttribute('class', `wx-i-${role}`)
    svg.append(path)
  }
  return svg
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const CSS = `
.wx {
  flex: 1; min-height: 0; display: flex; flex-direction: column;
  container-type: size; container-name: wx;
  color: var(--tk-text); font-size: 13px;
  --wx-sun: #f5b83d; --wx-moon: #c9b8f0; --wx-rain: #4ea3e8; --wx-snow: #a8d8f0; --wx-storm: #f5c542;
  --wx-cloud: color-mix(in srgb, var(--tk-text) 70%, transparent);
}
.wx-scroll {
  flex: 1; min-height: 0; overflow: auto;
  display: flex; flex-direction: column; gap: 12px; padding: 10px 12px 12px;
}
.wx-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
.wx-place { flex: 1 1 140px; min-width: 0; }
.wx-name { font-weight: 600; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wx-sub { color: var(--tk-text-muted); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wx-buttons { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-left: auto; }
.wx-svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.wx-spin { animation: wx-spin 1s linear infinite; }
@keyframes wx-spin { to { rotate: 360deg; } }
@media (prefers-reduced-motion: reduce) { .wx-spin { animation: none; } }

.wx-empty { color: var(--tk-text-muted); padding: 8px 0; }
.wx-error {
  padding: 8px 10px; border-radius: var(--tk-radius-sm);
  background: var(--tk-danger-bg); color: var(--tk-danger); overflow-wrap: anywhere;
}

.wx-body { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); align-content: start; }
.wx-now { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.wx-now-main { display: flex; align-items: center; gap: 12px; min-width: 0; }
.wx-now-temps { min-width: 0; }
.wx-temp { font-size: 44px; font-weight: 300; line-height: 1; font-variant-numeric: tabular-nums; }
.wx-cond { margin-top: 4px; color: var(--tk-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.wx-wicon { flex: none; fill: none; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.wx-now-icon { width: 64px; height: 64px; }
.wx-i-sun { stroke: var(--wx-sun); }
.wx-i-moon { stroke: var(--wx-moon); }
.wx-i-cloud { stroke: var(--wx-cloud); }
.wx-i-rain { stroke: var(--wx-rain); }
.wx-i-snow { stroke: var(--wx-snow); stroke-width: 2.6; }
.wx-i-storm { stroke: var(--wx-storm); }

.wx-facts {
  margin: 0; display: grid; gap: 6px 12px;
  grid-template-columns: repeat(auto-fill, minmax(min(120px, 100%), 1fr));
}
.wx-fact {
  min-width: 0; padding: 6px 8px; border-radius: var(--tk-radius-sm);
  background: var(--tk-surface-2);
}
.wx-fact dt { font-size: 11px; color: var(--tk-text-muted); }
.wx-fact dd { margin: 2px 0 0; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.wx-section { min-width: 0; }
.wx-heading {
  margin: 0 0 6px; font-size: 11px; font-weight: 600; letter-spacing: 0.04em;
  text-transform: uppercase; color: var(--tk-text-muted);
}
.wx-hours { display: flex; gap: 4px; overflow-x: auto; padding-bottom: 4px; }
.wx-hour {
  flex: none; width: 48px; display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 6px 0; border-radius: var(--tk-radius-sm); background: var(--tk-surface-2);
  font-variant-numeric: tabular-nums;
}
.wx-hour-time { font-size: 11px; color: var(--tk-text-muted); white-space: nowrap; }
.wx-hour-icon { width: 24px; height: 24px; }
.wx-hour-temp { font-weight: 600; }
.wx-chance { font-size: 11px; color: var(--wx-rain); font-variant-numeric: tabular-nums; }

.wx-days { display: flex; flex-direction: column; }
.wx-day {
  display: grid; align-items: center; gap: 8px; padding: 5px 0;
  grid-template-columns: 3.2em 22px 2.8em 2.4em minmax(30px, 1fr) 2.4em;
  border-top: 1px solid var(--tk-border); font-variant-numeric: tabular-nums;
}
.wx-day:first-child { border-top: 0; }
.wx-day-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wx-day-icon { width: 22px; height: 22px; }
.wx-day-lo { color: var(--tk-text-muted); text-align: right; }
.wx-day-hi { text-align: right; }
.wx-bar { position: relative; height: 4px; border-radius: 2px; background: var(--tk-surface-2); }
.wx-bar-fill {
  position: absolute; top: 0; bottom: 0; border-radius: 2px;
  background: linear-gradient(90deg, var(--wx-rain), var(--wx-sun));
}
.wx-credit { font-size: 10px; color: var(--tk-text-muted); }

/* Narrow: drop the range bars so the numbers still fit. */
@container wx (max-width: 230px) {
  .wx-day { grid-template-columns: 3em 20px 1fr auto auto; gap: 6px; }
  .wx-day .wx-bar { display: none; }
  .wx-temp { font-size: 36px; }
  .wx-now-icon { width: 48px; height: 48px; }
}
/* Wide: current conditions on the left, the forecast on the right. */
@container wx (min-width: 560px) {
  .wx-body { grid-template-columns: minmax(220px, 1fr) minmax(0, 1.6fr); }
  .wx-now { grid-row: span 2; }
  .wx-credit { grid-column: 1 / -1; }
}
/* Wide and short, as along the bottom: three columns side by side. */
@container wx (min-width: 760px) and (max-height: 320px) {
  .wx-body { grid-template-columns: minmax(200px, 0.9fr) minmax(0, 1.2fr) minmax(260px, 1fr); }
  .wx-now { grid-row: auto; }
  .wx-temp { font-size: 36px; }
  .wx-now-icon { width: 48px; height: 48px; }
}
`
