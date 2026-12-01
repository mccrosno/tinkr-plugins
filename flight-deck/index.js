// Flight Deck: a data-focused cockpit for the current Claude session.
//
// Two data sources:
// - Live: Tinkr's activity events (thinking, replying, tool, waiting), for the status light,
//   the activity timeline and turn timing.
// - Measured: Claude Code's own session transcript, read by telemetry.mjs through Node, for
//   real token counts, context size, cache use, tool calls and an estimated cost.

import { CSS as STYLES } from './style.js'
import { summarize, costOf, contextOf, fmtTok, fmtCost, fmtPct, fmtDur, fmtClock } from './data.js'

const PANEL = 'flight-deck.deck'
const ICON = 'M12 3a9 9 0 1 0 9 9M12 12l5-5M12 7v1M7 12H6M18 12h-1M8.5 8.5l.7.7'
const KINDS = ['thinking', 'replying', 'tool', 'waiting', 'idle']
const KIND_LABEL = { thinking: 'Thinking', replying: 'Replying', tool: 'Running tool', waiting: 'Waiting for you', idle: 'Idle' }
const AGENT_LABEL = { running: '● running', done: '✓ done', stalled: '⚠ quiet' }

/** Color override settings and the CSS variable each one sets. */
const COLOR_SETTINGS = {
  colorThinking: '--fd-s1',
  colorReplying: '--fd-s2',
  colorTool: '--fd-s3',
  colorOutput: '--fd-s4',
  colorAgents: '--fd-s5',
  colorOk: '--fd-ok',
  colorWarn: '--fd-warn',
  colorDanger: '--fd-danger',
}
/** Settings that change what telemetry.mjs reads or how it's summarized. */
const DATA_SETTINGS = new Set(['contextWindow', 'subagentTools', 'session', 'agentStaleSeconds'])

/** @param {import('../tinkr-api').TinkrApi} api */
export function activate(api) {
  api.styles.add(STYLES)

  // Every timer is tracked as soon as it starts. If an earlier load failed partway through
  // activate(), Tinkr can't stop its timers for it, so a new load stops them first.
  globalThis.__flightDeckStop?.()
  const timers = new Set()
  const later = (fn, ms) => timers.add(setTimeout(fn, ms))
  const every = (fn, ms) => {
    const id = setInterval(fn, ms)
    timers.add(id)
    return id
  }
  const stop = () => {
    for (const id of timers) {
      clearInterval(id)
      clearTimeout(id)
    }
    timers.clear()
  }
  globalThis.__flightDeckStop = stop
  cleanup = stop

  /** A setting's value (the listed default until the user changes it). */
  const S = (key) => api.settings.get(key)
  const num = (key, fallback) => {
    const n = Number(S(key))
    return Number.isFinite(n) && n > 0 ? n : fallback
  }
  const showCost = () => S('showCost') !== false

  /** ok / warn / danger for a context fraction, using the user's thresholds. */
  function levelOf(p) {
    const warn = num('contextWarn', 60) / 100
    const danger = Math.max(warn, num('contextDanger', 85) / 100)
    return p >= danger ? 'danger' : p >= warn ? 'warn' : 'ok'
  }

  /**
   * Apply the palette choice, light or dark steps, motion and color overrides to a view's
   * root. Overrides that aren't valid CSS colors are ignored (and logged once).
   */
  const badColors = new Set()
  function applyLook(el) {
    el.classList.toggle('fd-pal-safe', S('palette') === 'safe')
    el.classList.toggle('fd-dark', dark)
    el.classList.toggle('fd-no-motion', S('motion') === false || api.app.reducedMotion())
    for (const [key, cssVar] of Object.entries(COLOR_SETTINGS)) {
      const value = String(S(key) ?? '').trim()
      if (value && CSS.supports('color', value)) el.style.setProperty(cssVar, value)
      else {
        el.style.removeProperty(cssVar)
        if (value && !badColors.has(`${key}=${value}`)) {
          badColors.add(`${key}=${value}`)
          api.log.warn(`Ignoring ${key}: "${value}" isn't a CSS color.`)
        }
      }
    }
  }

  // ---------------------------------------------------------------- state
  let data = null // summarize() output
  let error = ''
  let loadedAt = 0
  let loading = false
  let again = false
  let dark = true

  const born = Date.now()
  /** Activity segments: { kind, tool, start, end } (end null while current). */
  const segments = []
  /** Time spent in each state since the plugin loaded. */
  const timeIn = Object.fromEntries(KINDS.map((k) => [k, 0]))
  let activity = api.app.activity()
  segments.push({ kind: activity.kind, tool: activity.tool, start: born, end: null })

  /** Turns: { start, end, firstReply, outcome, tools, base, out, cost } */
  const turns = []
  let turn = null

  const views = new Set() // things that re-render: { render(), tick() }

  // ---------------------------------------------------------------- telemetry
  async function refresh() {
    if (loading) return void (again = true)
    loading = true
    try {
      const dir = api.plugin.dir
      if (!dir) throw new Error('The plugin folder is unknown')
      const script = `${dir.replace(/[\\/]+$/, '')}/telemetry.mjs`
      const args = [script]
      const pinned = String(S('session') ?? '').trim()
      if (pinned) {
        if (!/^[\w-]+$/.test(pinned)) throw new Error(`"${pinned}" isn't a session id (letters, digits and dashes)`)
        args.push(pinned)
      }
      const r = await api.programs.run('node', args, { timeoutMs: 20000 })
      if (r.code !== 0) throw new Error(r.stderr.trim().split('\n').pop() || `node exited with ${r.code}`)
      const raw = JSON.parse(r.stdout)
      if (!raw.ok) throw new Error(raw.reason)
      data = summarize(raw, {
        window: Number(S('contextWindow')) || 0,
        subTools: !!S('subagentTools'),
        staleMs: num('agentStaleSeconds', 90) * 1000,
      })
      error = ''
      loadedAt = Date.now()
      fillTurnDeltas()
    } catch (e) {
      const msg = String(e?.message || e)
      error = /not found|ENOENT|cannot find|program/i.test(msg)
        ? `Couldn't run Node.js (${msg}). Flight Deck needs Node on the PATH to read Claude Code's session data.`
        : `Couldn't read session data: ${msg}`
      api.log.warn(error)
    } finally {
      loading = false
      renderAll()
      if (again) {
        again = false
        refresh()
      }
    }
  }

  /** Token and cost change for turns that finished since they started. */
  function fillTurnDeltas() {
    if (!data) return
    for (const t of turns) {
      // A turn that began before any data arrived: measure from now on, if it's still running.
      if (!t.base) {
        if (!t.end) t.base = snapshotBase()
      } else if (t.end && t.out == null) {
        t.out = data.totals.output + data.totals.subOutput - t.base.out
        t.cost = data.totals.allCost - t.base.cost
        t.calls = data.toolCalls - t.base.calls
        t.requests = data.main.length - t.base.n
      }
    }
  }

  // ---------------------------------------------------------------- live activity
  function snapshotBase() {
    return data ? { out: data.totals.output + data.totals.subOutput, cost: data.totals.allCost, calls: data.toolCalls, n: data.main.length } : null
  }

  api.app.onDidChangeActivity((a) => {
    const now = Date.now()
    const cur = segments.at(-1)
    cur.end = now
    timeIn[cur.kind] = (timeIn[cur.kind] ?? 0) + (now - cur.start)
    segments.push({ kind: a.kind, tool: a.tool, start: now, end: null })
    // Keep an hour.
    while (segments.length > 2 && segments[1].end && segments[1].end < now - 3_600_000) segments.shift()
    activity = a

    if (a.kind !== 'idle' && !turn) {
      turn = { start: now, end: null, firstReply: null, outcome: 'running', tools: 0, base: snapshotBase(), out: null, cost: null }
      turns.unshift(turn)
      if (turns.length > 20) turns.pop()
    }
    if (turn && a.kind === 'replying' && !turn.firstReply) turn.firstReply = now
    if (turn && a.kind === 'tool') turn.tools++
    renderAll()
  })

  api.app.onDidFinishTurn(({ outcome }) => {
    if (turn) {
      turn.end = Date.now()
      turn.outcome = outcome
      turn = null
    }
    // Give Claude Code a moment to finish writing the transcript.
    later(refresh, 700)
    renderAll()
  })

  if (activity.kind !== 'idle') {
    turn = { start: born, end: null, firstReply: null, outcome: 'running', tools: 0, base: null, out: null, cost: null }
    turns.unshift(turn)
  }

  // ---------------------------------------------------------------- theme
  function updateMode() {
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(api.themes.token('bg'))
    dark = m ? 0.2126 * +m[1] + 0.7152 * +m[2] + 0.0722 * +m[3] < 128 : true
    for (const v of views) v.restyle()
  }
  api.themes.onDidChange(() => {
    updateMode()
    renderAll()
  })
  api.app.onDidChangeReducedMotion(() => updateMode())

  // ---------------------------------------------------------------- polling
  let deckVisible = false
  let pollTimer = null
  function restartPolling() {
    clearInterval(pollTimer)
    timers.delete(pollTimer)
    const secs = Math.max(5, Number(api.settings.get('refresh')) || 20)
    pollTimer = every(() => {
      if (deckVisible || api.settings.get('strip')) refresh()
    }, secs * 1000)
  }
  restartPolling()

  // One clock for the things that count up (turn timer, timeline, "updated 4s ago").
  // While a subagent is running, also read its progress every 5 seconds.
  every(() => {
    for (const v of views) v.tick?.()
    if (data?.agentsRunning && !loading && Date.now() - loadedAt > 5000) refresh()
  }, 1000)

  api.settings.onDidChange((key) => {
    if (key === 'refresh') restartPolling()
    if (DATA_SETTINGS.has(key)) refresh()
    if (key === 'strip') mountStrip()
    if (key in COLOR_SETTINGS || key === 'palette' || key === 'motion') updateMode()
    renderAll()
  })

  function renderAll() {
    for (const v of views) v.render()
  }

  // ---------------------------------------------------------------- the panel
  api.panels.register({
    id: 'deck',
    title: 'Flight Deck',
    location: 'right',
    icon: ICON,
    badge: () => !!data && (levelOf(data.contextPct) === 'danger' || turns[0]?.outcome === 'error'),
    mount(el, ctx) {
      const view = buildDeck(el)
      views.add(view)
      deckVisible = ctx.visible
      const vis = ctx.onDidChangeVisibility((v) => {
        deckVisible = v
        if (v && Date.now() - loadedAt > 3000) refresh()
        if (v) view.render()
      })
      updateMode()
      view.render()
      return () => {
        vis.dispose()
        view.dispose()
        views.delete(view)
      }
    },
  })

  /** Build the deck's DOM once; render() fills it in. */
  function buildDeck(host) {
    const root = h('div', 'fd')
    const tip = h('div', 'fd-tip')
    const scroll = h('div', 'fd-scroll')
    root.append(scroll, tip)
    host.append(root)

    // Header
    const head = h('div', 'fd-head')
    const dot = h('span', 'fd-dot')
    const statusText = h('span', 'fd-status-text')
    const status = h('div', 'fd-status', null, [dot, statusText])
    status.setAttribute('role', 'status')
    const chips = h('div', 'fd-chips')
    const updated = h('span', 'fd-updated fd-muted fd-num')
    const refreshBtn = iconButton('Refresh now', 'M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6', () => refresh())
    const settingsBtn = iconButton('Flight Deck settings', 'M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4', () =>
      api.commands.execute('view.pluginSettings', api.plugin.name),
    )
    head.append(status, chips, h('div', 'fd-actions', null, [updated, refreshBtn, settingsBtn]))
    const errorBox = h('div', 'fd-error')

    // KPI tiles
    const kpis = h('div', 'fd-kpis')
    const tile = (label) => {
      const value = h('div', 'fd-tile-value', '–')
      const sub = h('div', 'fd-tile-sub', ' ')
      const t = h('div', 'fd-tile', null, [h('div', 'fd-tile-label', label), value, sub])
      kpis.append(t)
      return { t, value, sub }
    }
    const kContext = tile('Context')
    const meter = h('div', 'fd-meter', null, [h('div')])
    meter.setAttribute('role', 'meter')
    kContext.t.append(meter)
    const kCost = tile('Est. cost')
    const kOut = tile('Output')
    const kCache = tile('Cache hits')
    const kReq = tile('Requests')
    const kTools = tile('Tool calls')

    // Cards
    const cards = h('div', 'fd-cards')
    /** A card; `setting` is the boolean that shows or hides it. */
    const card = (title, setting) => {
      const right = h('span')
      const body = h('div')
      body.style.cssText = 'display:flex;flex-direction:column;gap:6px;min-width:0'
      const section = h('section', 'fd-card', null, [h('div', 'fd-card-title', null, [h('span', null, title), right]), body])
      cards.append(section)
      return { right, body, section, shown: () => S(setting) !== false }
    }
    const cContext = card('Context per request', 'showContext')
    const chartBox = h('div', 'fd-chart')
    cContext.body.append(chartBox)
    const cMix = card('Token mix', 'showMix')
    const cTools = card('Tool calls', 'showTools')
    const cAgents = card('Agents', 'showAgents')
    const cAct = card('Activity', 'showActivity')
    const cTurns = card('Recent turns', 'showTurns')
    const allCards = [cContext, cMix, cTools, cAgents, cAct, cTurns]

    scroll.append(head, errorBox, kpis, cards)

    // Redraw the chart when its box changes size.
    let chartSize = { w: 0, h: 0 }
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      if (Math.abs(width - chartSize.w) > 1 || Math.abs(height - chartSize.h) > 1) {
        chartSize = { w: width, h: height }
        drawContextChart()
      }
    })
    ro.observe(chartBox)

    // ---- tooltip
    function showTip(evt, rows, title) {
      tip.replaceChildren()
      if (title) tip.append(h('b', null, title))
      for (const [k, v] of rows) tip.append(h('div', 'fd-tip-row', null, [h('span', 'fd-muted', k), h('span', null, v)]))
      tip.style.display = 'block'
      const box = root.getBoundingClientRect()
      const tw = tip.offsetWidth
      const th = tip.offsetHeight
      let x = evt.clientX - box.left + 12
      let y = evt.clientY - box.top + 12
      if (x + tw > box.width - 4) x = evt.clientX - box.left - tw - 12
      if (y + th > box.height - 4) y = evt.clientY - box.top - th - 12
      tip.style.left = `${Math.max(4, x)}px`
      tip.style.top = `${Math.max(4, y)}px`
    }
    const hideTip = () => (tip.style.display = 'none')
    function hover(el, fn) {
      el.addEventListener('mousemove', (e) => {
        const r = fn(e)
        if (r) showTip(e, r.rows, r.title)
        else hideTip()
      })
      el.addEventListener('mouseleave', hideTip)
    }

    // ---- context chart: area of context size per main request, compactions marked
    const SVG = 'http://www.w3.org/2000/svg'
    const svg = (tag, attrs = {}) => {
      const n = document.createElementNS(SVG, tag)
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v))
      return n
    }
    let chartPoints = []
    const maxPoints = () => Math.round(num('chartPoints', 120))
    function drawContextChart() {
      chartBox.replaceChildren()
      if (!cContext.shown()) return
      const MAX_POINTS = maxPoints()
      const reqs = data?.main ?? []
      const { w, h: ht } = chartSize
      if (!reqs.length || w < 40 || ht < 30) {
        if (data) chartBox.append(h('div', 'fd-empty', 'No requests yet.'))
        chartPoints = []
        return
      }
      const offset = Math.max(0, reqs.length - MAX_POINTS)
      const shown = reqs.slice(offset)
      const vals = shown.map(contextOf)
      const max = Math.max(...vals) * 1.12 || 1
      const padL = 34
      const padB = 14
      const pw = w - padL - 2
      const ph = ht - padB - 4
      const x = (i) => padL + (shown.length === 1 ? pw / 2 : (i / (shown.length - 1)) * pw)
      const y = (v) => 4 + ph - (v / max) * ph

      const s = svg('svg', { viewBox: `0 0 ${w} ${ht}`, role: 'img', 'aria-label': `Context per request, latest ${fmtTok(vals.at(-1))} tokens` })
      // Recessive grid: 3 lines with labels.
      for (let g = 0; g <= 2; g++) {
        const v = (max / 1.12) * (g / 2)
        const gy = y(v)
        s.append(svg('line', { x1: padL, x2: w - 2, y1: gy, y2: gy, stroke: 'var(--fd-grid)', 'stroke-width': 1 }))
        const label = svg('text', { x: padL - 5, y: gy + 3, 'text-anchor': 'end', 'font-size': 9.5, fill: 'var(--tk-text-muted)', 'font-family': 'var(--tk-font-mono)' })
        label.textContent = fmtTok(v)
        s.append(label)
      }
      // Compaction markers.
      for (const c of data.compactions) {
        const i = c.at - offset
        if (i < 0 || i >= shown.length) continue
        const cx = x(Math.max(0, i - 0.5))
        s.append(svg('line', { x1: cx, x2: cx, y1: 2, y2: 4 + ph, stroke: 'var(--tk-text-muted)', 'stroke-dasharray': '3 3', 'stroke-width': 1 }))
        const t = svg('text', { x: cx + 3, y: 11, 'font-size': 10, fill: 'var(--tk-text-muted)' })
        t.textContent = '⟲ compacted'
        s.append(t)
      }
      // Area + 2px line.
      const pts = vals.map((v, i) => [x(i), y(v)])
      const line = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join('')
      const area = `${line}L${pts.at(-1)[0].toFixed(1)},${4 + ph}L${pts[0][0].toFixed(1)},${4 + ph}Z`
      s.append(svg('path', { d: area, fill: 'var(--fd-s1)', 'fill-opacity': 0.16 }))
      s.append(svg('path', { d: line, fill: 'none', stroke: 'var(--fd-s1)', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }))
      // Latest point, labelled.
      const [lx, ly] = pts.at(-1)
      s.append(svg('circle', { cx: lx, cy: ly, r: 4, fill: 'var(--fd-s1)', stroke: 'var(--tk-surface)', 'stroke-width': 2 }))
      // x labels: first and last request number.
      const xl = (txt, xx, anchor) => {
        const t = svg('text', { x: xx, y: ht - 2, 'text-anchor': anchor, 'font-size': 9.5, fill: 'var(--tk-text-muted)', 'font-family': 'var(--tk-font-mono)' })
        t.textContent = txt
        s.append(t)
      }
      xl(`#${offset + 1}`, padL, 'start')
      if (shown.length > 1) xl(`#${reqs.length}`, w - 2, 'end')
      // Hover crosshair.
      const cross = svg('line', { y1: 4, y2: 4 + ph, stroke: 'var(--tk-text-muted)', 'stroke-width': 1, visibility: 'hidden' })
      const ring = svg('circle', { r: 4, fill: 'var(--fd-s1)', stroke: 'var(--tk-surface)', 'stroke-width': 2, visibility: 'hidden' })
      s.append(cross, ring)
      chartBox.append(s)
      chartPoints = pts.map(([px, py], i) => ({ px, py, req: shown[i], n: offset + i + 1 }))

      s.addEventListener('mousemove', (e) => {
        const r = s.getBoundingClientRect()
        const mx = e.clientX - r.left
        let best = chartPoints[0]
        for (const p of chartPoints) if (Math.abs(p.px - mx) < Math.abs(best.px - mx)) best = p
        cross.setAttribute('x1', best.px)
        cross.setAttribute('x2', best.px)
        ring.setAttribute('cx', best.px)
        ring.setAttribute('cy', best.py)
        cross.setAttribute('visibility', 'visible')
        ring.setAttribute('visibility', 'visible')
        const q = best.req
        showTip(
          e,
          [
            ['Context', `${fmtTok(contextOf(q))} (${fmtPct(contextOf(q) / data.window)})`],
            ['Cache read', fmtTok(q.r)],
            ['Cache write', fmtTok(q.w5 + q.w1)],
            ['Uncached in', fmtTok(q.in)],
            ['Output', fmtTok(q.out)],
            ...(showCost() ? [['Cost', fmtCost(costOf(q))]] : []),
          ],
          `Request #${best.n} · ${fmtClock(q.t)}`,
        )
      })
      s.addEventListener('mouseleave', () => {
        cross.setAttribute('visibility', 'hidden')
        ring.setAttribute('visibility', 'hidden')
        hideTip()
      })
    }

    // ---- token mix: one 100% stacked bar + legend with values
    function drawMix() {
      cMix.body.replaceChildren()
      if (!data) return
      const t = data.totals
      const parts = [
        ['Cache read', t.read, 'var(--fd-s1)'],
        ['Cache write', t.write, 'var(--fd-s2)'],
        ['Uncached input', t.input, 'var(--fd-s3)'],
        ['Output', t.output, 'var(--fd-s4)'],
      ]
      const total = parts.reduce((a, p) => a + p[1], 0)
      cMix.right.textContent = `${fmtTok(total)} tokens`
      if (!total) return void cMix.body.append(h('div', 'fd-empty', 'No tokens yet.'))
      const stack = h('div', 'fd-stack')
      stack.setAttribute('role', 'img')
      stack.setAttribute('aria-label', parts.map(([n, v]) => `${n} ${fmtTok(v)}`).join(', '))
      const legend = h('div', 'fd-legend')
      for (const [name, v, color] of parts) {
        if (v > 0) {
          const seg = h('div')
          seg.style.cssText = `flex:${v} 1 0;background:${color}`
          hover(seg, () => ({ title: name, rows: [['Tokens', fmtTok(v)], ['Share', fmtPct(v / total)]] }))
          stack.append(seg)
        }
        const key = h('span', 'fd-key')
        key.style.background = color
        legend.append(h('div', null, null, [key, h('span', 'fd-lname', name), h('span', 'fd-lval', fmtTok(v))]))
      }
      cMix.body.append(stack, legend)
      if (data.subagents || t.subRequests) {
        cMix.body.append(
          h(
            'div',
            'fd-muted',
            `Subagents (not in the bar): ${data.subagents} · ${t.subRequests} requests · ${fmtTok(t.subOutput)} out` +
              (showCost() ? ` · ${fmtCost(t.subCost)}` : ''),
          ),
        )
      }
    }

    // ---- agents: one row per subagent, with a swimlane on a shared time axis
    function drawAgents() {
      cAgents.body.replaceChildren()
      if (!data) return
      const all = data.agents
      const running = all.filter((a) => a.status === 'running').length
      cAgents.right.textContent = all.length ? `${all.length} this session${running ? ` · ${running} running` : ''}` : ''
      if (!all.length) return void cAgents.body.append(h('div', 'fd-empty', 'No subagents in this session yet.'))
      const limit = Math.round(num('maxAgents', 6))
      // The most recent ones, oldest first so the lanes read left to right, top to bottom.
      const shown = all.slice(-limit)
      const now = Date.now()
      const endOf = (a) => (a.status === 'running' ? now : a.end)
      const from = Math.min(...shown.map((a) => a.start))
      const to = Math.max(...shown.map(endOf), from + 1000)
      const span = to - from

      const list = h('div', 'fd-agents')
      for (const a of shown) {
        const status = h('span', 'fd-agent-status', AGENT_LABEL[a.status])
        status.dataset.status = a.status
        const desc = h('span', 'fd-agent-desc', a.description)
        desc.title = a.description
        const top = h('div', 'fd-agent-top', null, [status, desc, h('span', 'fd-agent-type', a.type)])
        const stats = h('div', 'fd-agent-stats fd-num')
        const stat = (txt) => stats.append(h('span', null, txt))
        stat(a.modelName)
        stat(fmtDur(endOf(a) - a.start))
        stat(`${a.toolCalls} tools${a.toolErrors ? ` ✗${a.toolErrors}` : ''}`)
        stat(`${fmtTok(a.output)} out`)
        if (showCost()) stat(fmtCost(a.cost))
        if (a.background) stat('background')
        const lane = h('div', 'fd-lane')
        const bar = h('div', 'fd-lane-bar')
        bar.dataset.status = a.status
        bar.style.left = `${((a.start - from) / span) * 100}%`
        bar.style.width = `${((endOf(a) - a.start) / span) * 100}%`
        lane.append(bar)
        const row = h('div', 'fd-agent', null, [top, stats, lane])
        hover(row, () => ({
          title: a.description,
          rows: [
            ['Type', a.type],
            ['Model', a.modelName],
            ['Status', a.status === 'stalled' ? 'quiet: no activity lately, may have stopped' : a.status],
            ['Started', fmtClock(a.start)],
            ['Ran for', fmtDur(endOf(a) - a.start)],
            ['Requests', String(a.requests)],
            ['Tool calls', `${a.toolCalls} (${a.toolErrors} failed)`],
            ['Context', fmtTok(a.context)],
            ['Output', fmtTok(a.output)],
            ...(showCost() ? [['Cost', fmtCost(a.cost)]] : []),
          ],
        }))
        list.append(row)
      }
      const axis = h('div', 'fd-axis', null, [h('span', null, fmtClock(from)), h('span', null, running ? 'now' : fmtClock(to))])
      cAgents.body.append(list, axis)
      if (all.length > shown.length) cAgents.body.append(h('div', 'fd-muted', `${all.length - shown.length} older agents not shown`))
    }

    // ---- tool calls: horizontal bars, top 8 then "Other"
    function drawTools() {
      cTools.body.replaceChildren()
      if (!data) return
      cTools.right.textContent =
        (data.toolErrors ? `${data.toolCalls} calls · ✗ ${data.toolErrors} failed` : `${data.toolCalls} calls`) +
        (S('subagentTools') ? ' · incl. agents' : '')
      if (!data.tools.length) return void cTools.body.append(h('div', 'fd-empty', 'No tool calls yet.'))
      let list = data.tools
      if (list.length > 8) {
        const rest = list.slice(7)
        list = list.slice(0, 7).concat({ name: `Other (${rest.length})`, n: rest.reduce((a, t) => a + t.n, 0), err: rest.reduce((a, t) => a + t.err, 0) })
      }
      const max = Math.max(...list.map((t) => t.n))
      const bars = h('div', 'fd-bars')
      for (const t of list) {
        const fill = h('div', 'fd-bar-fill')
        fill.style.width = `${(t.n / max) * 100}%`
        const val = h('span', 'fd-bar-val', String(t.n))
        if (t.err) val.append(h('span', 'fd-bar-err', `✗${t.err}`))
        const row = h('div', 'fd-bar-row', null, [h('span', 'fd-bar-name', t.name), h('div', 'fd-bar-track', null, [fill]), val])
        hover(row, () => ({ title: t.name, rows: [['Calls', String(t.n)], ['Failed', String(t.err)], ['Share', fmtPct(t.n / data.toolCalls)]] }))
        bars.append(row)
      }
      cTools.body.append(bars)
    }

    // ---- activity timeline (live, last N minutes) + time in each state
    const timeline = h('div', 'fd-timeline')
    timeline.setAttribute('role', 'img')
    const axis = h('div', 'fd-axis', null, [h('span'), h('span', null, 'now')])
    const actLegend = h('div', 'fd-legend')
    cAct.body.append(timeline, axis, actLegend)
    hover(timeline, (e) => {
      const r = timeline.getBoundingClientRect()
      const span = minutes() * 60_000
      const at = Date.now() - span + ((e.clientX - r.left) / r.width) * span
      const seg = segments.find((s) => s.start <= at && (s.end ?? Date.now()) >= at)
      if (!seg) return null
      return {
        title: KIND_LABEL[seg.kind] + (seg.tool ? `: ${seg.tool}` : ''),
        rows: [['Started', fmtClock(seg.start)], ['Lasted', fmtDur((seg.end ?? Date.now()) - seg.start)]],
      }
    })
    const minutes = () => Math.max(1, Number(api.settings.get('timelineMinutes')) || 10)
    function drawTimeline() {
      const now = Date.now()
      const span = minutes() * 60_000
      const from = now - span
      cAct.right.textContent = `last ${minutes()} min`
      axis.firstChild.textContent = `−${minutes()}m`
      timeline.replaceChildren()
      for (const s of segments) {
        const end = s.end ?? now
        if (end < from || s.kind === 'idle') continue
        const a = Math.max(s.start, from)
        const seg = h('div', 'fd-seg')
        seg.dataset.kind = s.kind
        seg.style.left = `${((a - from) / span) * 100}%`
        seg.style.width = `max(1px, ${((end - a) / span) * 100}%)`
        timeline.append(seg)
      }
      // Totals since load, including the running segment.
      const cur = segments.at(-1)
      const totals = { ...timeIn, [cur.kind]: timeIn[cur.kind] + (now - cur.start) }
      actLegend.replaceChildren()
      for (const k of KINDS) {
        const key = h('span', 'fd-key')
        key.dataset.kind = k
        actLegend.append(h('div', null, null, [key, h('span', 'fd-lname', KIND_LABEL[k]), h('span', 'fd-lval', fmtDur(totals[k]))]))
      }
      timeline.setAttribute('aria-label', KINDS.map((k) => `${KIND_LABEL[k]} ${fmtDur(totals[k])}`).join(', '))
    }

    // ---- recent turns
    function drawTurns() {
      cTurns.body.replaceChildren()
      cTurns.right.textContent = data ? `${data.prompts} prompts this session` : ''
      if (!turns.length) return void cTurns.body.append(h('div', 'fd-empty', 'Turns appear here as you chat.'))
      const list = h('div', 'fd-turns')
      for (const t of turns.slice(0, Math.round(num('recentTurns', 5)))) {
        const dur = (t.end ?? Date.now()) - t.start
        const label = { success: '✓ done', aborted: '■ stopped', error: '✗ error', running: '● running' }[t.outcome] ?? t.outcome
        const outcome = h('span', 'fd-turn-outcome', label)
        outcome.dataset.outcome = t.outcome
        const stats = h('div', 'fd-turn-stats fd-num')
        const stat = (txt) => stats.append(h('span', null, txt))
        stat(fmtDur(dur))
        if (t.firstReply) stat(`first reply ${fmtDur(t.firstReply - t.start)}`)
        stat(`${t.calls ?? t.tools} tools`)
        if (t.out != null) stat(`${fmtTok(t.out)} out`)
        if (t.cost != null && showCost()) stat(fmtCost(t.cost))
        list.append(h('div', 'fd-turn', null, [outcome, stats, h('span', 'fd-turn-time', fmtClock(t.start))]))
      }
      cTurns.body.append(list)
    }

    function render() {
      applyLook(root)
      for (const c of allCards) c.section.hidden = !c.shown()
      kCost.t.hidden = !showCost()
      // Status
      dot.dataset.kind = activity.kind
      statusText.textContent = KIND_LABEL[activity.kind] + (activity.tool ? `: ${activity.tool}` : '')
      // Chips
      chips.replaceChildren()
      if (data) {
        const chip = (txt, strong, title) => {
          const c = h('span', `fd-chip${strong ? ' fd-chip-strong' : ''}`, txt)
          if (title) c.title = title
          chips.append(c)
        }
        chip(data.modelName + (data.fast ? ' · fast' : ''), true, data.model)
        if (data.effort) chip(`effort ${data.effort}`)
        chip(data.project + (data.branch && data.branch !== 'HEAD' ? ` · ${data.branch}` : ''), false, `Session ${data.sessionId}`)
      }
      errorBox.textContent = error
      tickUpdated()
      if (!data) {
        if (!error) statusText.textContent = loading ? 'Reading session data…' : KIND_LABEL[activity.kind]
        drawTimeline()
        drawTurns()
        return
      }
      const t = data.totals
      // KPIs
      kContext.value.textContent = fmtPct(data.contextPct)
      const lastCompact = data.compactions.at(-1)
      kContext.sub.textContent = `${fmtTok(data.context)} / ${fmtTok(data.window)}` + (lastCompact?.pre ? ` · compacted at ${fmtTok(lastCompact.pre)}` : '')
      meter.dataset.level = levelOf(data.contextPct)
      meter.firstChild.style.width = `${Math.min(100, data.contextPct * 100)}%`
      meter.setAttribute('aria-valuenow', String(Math.round(data.contextPct * 100)))
      meter.setAttribute('aria-label', `Context ${fmtPct(data.contextPct)} used`)
      kCost.value.textContent = fmtCost(t.allCost)
      kCost.sub.textContent = t.subCost ? `incl. ${fmtCost(t.subCost)} subagents` : 'API-equivalent'
      kCost.t.title = 'Estimated at first-party API prices. On a subscription plan this is not billed per token.'
      kOut.value.textContent = fmtTok(t.output + t.subOutput)
      kOut.sub.textContent = t.thinking ? `${fmtTok(t.thinking)} thinking` : `avg ${fmtTok(t.output / Math.max(1, t.requests))} / request`
      kCache.value.textContent = fmtPct(t.cacheHit)
      kCache.sub.textContent = `${fmtTok(t.read)} read from cache`
      kReq.value.textContent = String(t.requests + t.subRequests)
      kReq.sub.textContent = `${data.prompts} prompts · ${data.compactions.length} compactions`
      kTools.value.textContent = String(data.toolCalls)
      kTools.sub.textContent =
        (data.toolErrors ? `✗ ${data.toolErrors} failed (${fmtPct(data.toolErrors / data.toolCalls)})` : 'none failed') +
        (S('subagentTools') ? ' · incl. agents' : '') +
        (data.agentsRunning ? ` · ${data.agentsRunning} agent${data.agentsRunning > 1 ? 's' : ''} running` : '')
      // Cards
      const mp = maxPoints()
      cContext.right.textContent = data.main.length > mp ? `last ${mp} of ${data.main.length}` : `${data.main.length} requests`
      drawContextChart()
      drawMix()
      drawTools()
      drawAgents()
      drawTimeline()
      drawTurns()
    }

    function tickUpdated() {
      updated.textContent = loading ? 'reading…' : loadedAt ? `updated ${fmtDur(Date.now() - loadedAt)} ago` : ''
    }

    return {
      render,
      restyle: () => applyLook(root),
      tick() {
        if (!deckVisible) return
        tickUpdated()
        drawTimeline()
        if (turn) drawTurns()
        if (data?.agentsRunning) drawAgents()
        if (turn || activity.kind !== 'idle') {
          statusText.textContent = KIND_LABEL[activity.kind] + (activity.tool ? `: ${activity.tool}` : '') + (turn ? ` · ${fmtDur(Date.now() - turn.start)}` : '')
        }
      },
      dispose() {
        ro.disconnect()
        root.remove()
      },
    }
  }

  // ---------------------------------------------------------------- telemetry strip
  let strip = null
  function mountStrip() {
    const want = !!api.settings.get('strip')
    if (want && !strip) {
      strip = api.ui.mount('chat.aboveComposer', (el) => {
        const view = buildStrip(el)
        views.add(view)
        view.render()
        return () => {
          view.dispose()
          views.delete(view)
        }
      })
    } else if (!want && strip) {
      strip.dispose()
      strip = null
    }
  }

  function buildStrip(host) {
    const root = h('div', 'fd-strip')
    root.tabIndex = 0
    root.setAttribute('role', 'button')
    root.title = 'Open Flight Deck'
    const open = () => api.layout.show(PANEL)
    root.addEventListener('click', open)
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        open()
      }
    })
    const dot = h('span', 'fd-dot')
    const state = h('span')
    const meter = h('div', 'fd-strip-meter', null, [h('div')])
    const ctxVal = h('b')
    const cost = h('b')
    const out = h('b')
    const tools = h('b')
    const agents = h('b')
    const item = (...kids) => h('span', 'fd-strip-item', null, kids)
    const costItem = item(h('span', null, 'cost'), cost)
    const outItem = item(h('span', null, 'out'), out)
    const toolsItem = item(h('span', null, 'tools'), tools)
    const agentsItem = item(h('span', null, 'agents'), agents)
    root.append(
      item(h('span', 'fd-strip-title', 'FD')),
      item(dot, state),
      item(h('span', null, 'ctx'), meter, ctxVal),
      costItem,
      outItem,
      toolsItem,
      agentsItem,
    )
    host.append(root)

    function stateText() {
      return (activity.kind === 'tool' && activity.tool ? activity.tool : KIND_LABEL[activity.kind]) + (turn ? ` ${fmtDur(Date.now() - turn.start)}` : '')
    }
    return {
      restyle: () => applyLook(root),
      render() {
        applyLook(root)
        const compact = S('stripStyle') === 'compact'
        costItem.hidden = !showCost()
        outItem.hidden = toolsItem.hidden = compact
        // Agents show only while one is running, or always in the full strip once there are any.
        agentsItem.hidden = !data?.agents.length || (compact && !data.agentsRunning)
        dot.dataset.kind = activity.kind
        state.textContent = stateText()
        if (data) {
          agents.textContent = data.agentsRunning ? `${data.agentsRunning} running` : String(data.agents.length)
          meter.dataset.level = levelOf(data.contextPct)
          meter.firstChild.style.width = `${Math.min(100, data.contextPct * 100)}%`
          ctxVal.textContent = `${fmtPct(data.contextPct)} ${fmtTok(data.context)}`
          cost.textContent = fmtCost(data.totals.allCost)
          out.textContent = fmtTok(data.totals.output + data.totals.subOutput)
          tools.textContent = data.toolErrors ? `${data.toolCalls} ✗${data.toolErrors}` : String(data.toolCalls)
        } else {
          ctxVal.textContent = cost.textContent = out.textContent = tools.textContent = '–'
        }
      },
      tick() {
        if (turn) state.textContent = stateText()
      },
      dispose: () => root.remove(),
    }
  }

  mountStrip()

  // ---------------------------------------------------------------- button, shortcut, layout
  api.commands.register({ id: 'toggle', title: 'Flight Deck: show or hide', keybinding: 'Ctrl+Alt+F', run: () => api.layout.toggle(PANEL) })
  api.commands.register({ id: 'refresh', title: 'Flight Deck: refresh session data', run: () => refresh() })
  api.commands.register({
    id: 'toggleStrip',
    title: 'Flight Deck: show or hide the telemetry strip',
    run: () => api.settings.set('strip', !api.settings.get('strip')),
  })

  api.actions.register({
    id: 'titlebar',
    slot: 'titlebar',
    title: 'Flight Deck',
    tooltip: 'Flight Deck: session telemetry',
    icon: ICON,
    order: 10,
    isActive: () => deckVisible,
    run: () => api.layout.toggle(PANEL),
  })

  api.layout.registerPreset({
    id: 'cockpit',
    name: 'Flight Deck cockpit',
    layout: {
      tinkrLayout: 1,
      root: {
        direction: 'row',
        children: [
          { tabs: ['chats', 'files'], px: 220 },
          { tabs: ['chat'], weight: 3 },
          { tabs: [PANEL], weight: 2 },
        ],
      },
    },
  })

  updateMode()
  later(refresh, 300)
}

let cleanup = null
export function deactivate() {
  cleanup?.()
  if (globalThis.__flightDeckStop === cleanup) delete globalThis.__flightDeckStop
  cleanup = null
}

// ---------------------------------------------------------------- DOM helpers

/** Create an element with a class, optional text and children. Text goes in as textContent. */
function h(tag, cls, text, kids) {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text != null) el.textContent = text
  if (kids) el.append(...kids)
  return el
}

function iconButton(label, path, onClick) {
  const b = document.createElement('button')
  b.className = 'tk-icon-button'
  b.type = 'button'
  b.title = label
  b.setAttribute('aria-label', label)
  b.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
  b.addEventListener('click', onClick)
  return b
}
