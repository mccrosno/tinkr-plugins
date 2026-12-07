// Flight Deck: a data-focused cockpit for the session of the chat on screen (any agent but Gemini).
//
// Two data sources:
// - Live: Tinkr's activity events (thinking, replying, tool, waiting), for the status light,
//   the activity timeline and turn timing.
// - Measured: Claude Code's own session transcript, read by telemetry.mjs through Node, for
//   real token counts, context size, cache use, tool calls and an estimated cost. In a Codex
//   chat codex.mjs reads Codex's session log instead, and opencode.mjs and grok.mjs do the
//   same for theirs (no cost: only Claude's prices are known).
//   A Tinkr without api.app.chat (before 1.1.0) can't say which chat is on screen, so there
//   the newest Claude session is followed.
// - Subscription: the plan's limits from Tinkr (api.usage), and usage.mjs for the usage
//   measured across every session on this machine. That scans a week of transcripts, so it
//   runs on its own, slower schedule.

import { CSS as STYLES } from './style.js'
import {
  summarize,
  summarizeUsage,
  costOf,
  contextOf,
  fmtTok,
  fmtCost,
  fmtPct,
  fmtDur,
  fmtClock,
  fmtWhen,
  fmtMoney,
  fmtPlanPct,
} from './data.js'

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
  /** The chat on screen. An older Tinkr can't say: it's taken to be Claude's, session unknown. */
  const LEGACY = { id: 'legacy', agent: 'claude', sessionId: undefined }
  const knowsChats = typeof api.app.chat === 'function'
  const chatNow = () => (knowsChats ? api.app.chat() : LEGACY)
  let chat = chatNow()
  // Who has a session log reader of its own. Claude's is telemetry.mjs; Gemini has none.
  const READERS = { codex: 'codex.mjs', opencode: 'opencode.mjs', grok: 'grok.mjs' }
  const AGENT_NAMES = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini', grok: 'Grok', opencode: 'OpenCode' }
  const agentName = (id = chat.agent) => AGENT_NAMES[id] ?? id
  const showCost = () => S('showCost') !== false && chat.agent === 'claude'

  /** ok / warn / danger for a context fraction, using the user's thresholds. */
  function levelOf(p) {
    const warn = num('contextWarn', 60) / 100
    const danger = Math.max(warn, num('contextDanger', 85) / 100)
    return p >= danger ? 'danger' : p >= warn ? 'warn' : 'ok'
  }

  /** ok / warn / danger for a plan limit: Anthropic's own severity, else 75% and 90%. */
  function planLevel(l) {
    if (!l || l.expired) return 'ok'
    const s = String(l.severity || '').toLowerCase()
    if (/crit|exceed|block|reached/.test(s) || l.pct >= 90) return 'danger'
    if (/warn|high/.test(s) || l.pct >= 75) return 'warn'
    return 'ok'
  }

  /** Absolute path of a script in this plugin's folder. */
  function scriptPath(name) {
    const dir = api.plugin.dir
    if (!dir) throw new Error('The plugin folder is unknown')
    return `${dir.replace(/[\\/]+$/, '')}/${name}`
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

  // Everything above belongs to one chat. The others' is kept here while they're off screen.
  const kept = new Map()
  function closeSegment(list, spent, now) {
    const cur = list.at(-1)
    if (!cur || cur.end) return
    cur.end = now
    spent[cur.kind] = (spent[cur.kind] ?? 0) + (now - cur.start)
  }
  const blankState = () => ({ data: null, error: '', loadedAt: 0, segments: [], timeIn: Object.fromEntries(KINDS.map((k) => [k, 0])), turns: [], turn: null })

  /** Move to the chat now on screen, putting this one's numbers aside. True if anything changed. */
  function syncChat() {
    const next = chatNow()
    if (next.id === chat.id && next.agent === chat.agent && next.sessionId === chat.sessionId) return false
    const now = Date.now()
    if (next.id === chat.id) {
      // The same chat: a new one got its session, or its agent was picked.
      if (next.agent !== chat.agent || chat.sessionId) {
        data = null
        error = ''
        loadedAt = 0
      }
      chat = next
    } else {
      closeSegment(segments, timeIn, now)
      kept.set(chat.id, { data, error, loadedAt, segments: [...segments], timeIn: { ...timeIn }, turns: [...turns], turn, sessionId: chat.sessionId })
      const s = kept.get(next.id) ?? blankState()
      kept.delete(next.id)
      chat = next
      const same = s.sessionId === undefined || s.sessionId === next.sessionId
      data = same ? s.data : null
      error = same ? s.error : ''
      loadedAt = same ? s.loadedAt : 0
      segments.splice(0, segments.length, ...s.segments)
      Object.assign(timeIn, s.timeIn)
      turns.splice(0, turns.length, ...s.turns)
      turn = s.turn
      activity = api.app.activity()
      segments.push({ kind: activity.kind, tool: activity.tool, start: now, end: null })
      if (activity.kind !== 'idle' && !turn) {
        turn = { start: now, end: null, firstReply: null, outcome: 'running', tools: 0, base: snapshotBase(), out: null, cost: null }
        turns.unshift(turn)
      }
    }
    renderAll()
    refresh()
    if (S('showPlan') !== false) usageIfStale()
    return true
  }

  // ---------------------------------------------------------------- telemetry
  /** The reader's arguments for a chat, or null if there is nothing of it to read. */
  function readerArgs(of) {
    if (READERS[of.agent]) return of.sessionId ? [scriptPath(READERS[of.agent]), of.sessionId] : null
    if (of.agent !== 'claude') return null
    const pinned = String(S('session') ?? '').trim()
    if (pinned && !/^[\w-]+$/.test(pinned)) throw new Error(`"${pinned}" isn't a session id (letters, digits and dashes)`)
    const session = pinned || of.sessionId
    // A new chat has no session. Only a Tinkr that can't say falls back to the newest one.
    if (!session && of.sessionId === null) return null
    return [scriptPath('telemetry.mjs'), ...(session ? [session] : [])]
  }

  async function refresh() {
    if (loading) return void (again = true)
    loading = true
    // The chat this read is for: the user may switch before it comes back.
    const of = chat
    let next = null
    let failed = ''
    try {
      const args = readerArgs(of)
      if (args) {
        const r = await api.programs.run('node', args, { timeoutMs: 20000 })
        if (r.code !== 0) throw new Error(r.stderr.trim().split('\n').pop() || `node exited with ${r.code}`)
        const raw = JSON.parse(r.stdout)
        if (!raw.ok) throw new Error(raw.reason)
        next = summarize(raw, {
          window: Number(S('contextWindow')) || 0,
          subTools: !!S('subagentTools'),
          staleMs: num('agentStaleSeconds', 90) * 1000,
        })
      }
    } catch (e) {
      const msg = String(e?.message || e)
      failed = /ENOENT|cannot find|program/i.test(msg)
        ? `Couldn't run Node.js (${msg}). Flight Deck needs Node on the PATH to read session data.`
        : `Couldn't read session data: ${msg}`
      api.log.warn(failed)
    } finally {
      // A result goes to the chat it was read for, on screen or not.
      const here = of.id === chat.id
      if (here && of.agent === chat.agent && of.sessionId === chat.sessionId) {
        if (!failed) {
          data = next
          loadedAt = Date.now()
          fillTurnDeltas()
        }
        error = failed
      } else if (!here && kept.get(of.id)?.sessionId === of.sessionId) {
        Object.assign(kept.get(of.id), failed ? { error: failed } : { data: next, error: '', loadedAt: Date.now() })
      }
      loading = false
      renderAll()
      if (again) {
        again = false
        refresh()
      }
    }
  }

  /** Why there are no session numbers, when that isn't an error. */
  function noDataNote() {
    if (chat.agent !== 'claude' && !READERS[chat.agent]) return `Flight Deck can't read ${agentName()} sessions. Plan limits and activity still show.`
    if (chat.sessionId === null) return 'This chat has no session yet. Its numbers appear after your first message.'
    return ''
  }

  // ---------------------------------------------------------------- subscription usage
  // Per agent, so a read that finishes after a switch stays with the agent it was for.
  // raw is { plan, windows }: plan from Tinkr's api.usage, windows from usage.mjs (Claude
  // only). summarizeUsage() runs at draw time, as limits expire with the clock.
  const usages = new Map()
  const U = (agent = chat.agent) => {
    if (!usages.has(agent)) usages.set(agent, { raw: null, error: '', loadedAt: 0, loading: false, plan: null, logged: false })
    return usages.get(agent)
  }

  /** Tinkr's UsageReport -> the limits, credits and reading time the card draws. */
  function toPlan(report) {
    const limits = []
    for (const w of report.windows ?? []) {
      if (typeof w.used !== 'number') continue
      const label = String(w.label || '')
      // Tinkr's labels: "Current session (5 hours)", "Current week", "Current week (Opus)"...
      const minutes = typeof w.windowMinutes === 'number' ? w.windowMinutes : null
      const session = minutes !== null ? minutes <= 1440 : /session/i.test(label)
      const scope = !session && /\(([^)]+)\)\s*$/.exec(label)?.[1]
      // Claude's and Codex's windows get the deck's own names; the others keep theirs.
      const name = report.agent && report.agent !== 'claude' && report.agent !== 'codex' ? label : null
      limits.push({
        kind: session ? 'session' : scope ? 'weekly_scoped' : 'weekly_all',
        group: session ? 'session' : 'weekly',
        model: scope || null,
        name,
        minutes,
        pct: w.used,
        resetsAt: w.resetsAt ? Date.parse(w.resetsAt) || null : null,
        severity: null,
      })
    }
    const x = report.extra
    return {
      // Limits reported during a chat turn carry that turn's time; a direct read is from now.
      fetchedAt: (report.asOf && Date.parse(report.asOf)) || Date.now(),
      fromTurn: !!report.asOf,
      name: report.plan || null,
      limitsAvailable: report.limitsAvailable !== false,
      unavailable: report.unavailable || null,
      limits,
      // Claude Code reports credits in minor units (cents), as its own /usage cache does.
      extra: x ? { enabled: true, used: x.used != null ? x.used / 100 : null, limit: x.limit != null ? x.limit / 100 : null, currency: x.currency || 'USD', reached: false } : null,
    }
  }

  async function refreshUsage(maxAgeMs = 60_000, agent = chat.agent) {
    const state = U(agent)
    if (state.loading) return
    state.loading = true
    const errors = []
    try {
      // The plan's limits, from Tinkr. Reading them starts the agent's program, so Tinkr
      // hands back a report up to maxAgeMs old.
      try {
        const report = await api.usage.get(knowsChats ? { maxAgeMs, agent } : { maxAgeMs })
        if (!state.logged) {
          state.logged = true
          api.log.info(
            `usage (${agent}): plan ${report.plan ?? 'none'}, limits ${report.limitsAvailable ? 'available' : 'not available'}, ` +
              `${report.windows?.length ?? 0} windows${report.asOf ? ` from the chat turn at ${report.asOf}` : ''}, ` +
              `extra ${report.extra ? `${report.extra.used} of ${report.extra.limit}` : 'off'}`,
          )
        }
        state.plan = toPlan(report)
      } catch (e) {
        errors.push(`plan limits: ${String(e?.message || e)}`)
      }
      let windows = null
      if (agent === 'claude') {
        // Usage measured from the transcripts, with the windows lined up on the plan's resets.
        const session = state.plan?.limits.find((l) => l.kind === 'session')
        const weekly = state.plan?.limits.find((l) => l.kind === 'weekly_all')
        const args = [scriptPath('usage.mjs'), String(session?.resetsAt ?? 0), String(weekly?.resetsAt ?? 0)]
        const r = await api.programs.run('node', args, { timeoutMs: 30000 })
        if (r.code !== 0) throw new Error(r.stderr.trim().split('\n').pop() || `node exited with ${r.code}`)
        const raw = JSON.parse(r.stdout)
        if (!raw.ok) throw new Error(raw.reason || 'no data')
        windows = raw.windows
      }
      if (state.plan || windows) {
        state.raw = { plan: state.plan, windows }
        state.loadedAt = Date.now()
      }
    } catch (e) {
      errors.push(`measured usage: ${String(e?.message || e)}`)
    } finally {
      state.error = errors.length ? `Couldn't read ${errors.join('; ')}` : ''
      if (state.error) api.log.warn(state.error)
      state.loading = false
      renderAll()
    }
  }
  const usage = () => (U().raw ? summarizeUsage(U().raw) : null)
  /** Refresh usage if the last read is older than a minute (on opening the deck, after a turn). */
  const usageIfStale = () => Date.now() - U().loadedAt > 60_000 && refreshUsage()

  /** Token and cost change for turns that finished since they started. */
  function fillTurnDeltas() {
    if (!data) return
    for (const t of turns) {
      // A turn that began before any data arrived: measure from now on, if it's still running.
      if (!t.base) {
        if (!t.end) t.base = snapshotBase()
      } else if (t.end && t.out == null) {
        t.out = data.totals.output + data.totals.subOutput - t.base.out
        t.cost = data.totals.allCost == null || t.base.cost == null ? null : data.totals.allCost - t.base.cost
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
    syncChat() // a switch can be told here first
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

  api.app.onDidFinishTurn(({ outcome, chatId, agent }) => {
    syncChat()
    // The receipt goes to the chat whose turn it was, which may be out of sight.
    const state = chatId && chatId !== chat.id ? kept.get(chatId) : null
    const ended = state ? state.turn : !chatId || chatId === chat.id ? turn : null
    if (ended) {
      ended.end = Date.now()
      ended.outcome = outcome
      if (state) state.turn = null
      else turn = null
    }
    // Give the agent a moment to finish writing its log.
    if (!state) later(refresh, 700)
    // A turn brings new limits: ask for a fresh report (the shortest age Tinkr allows).
    const whose = agent ?? chat.agent
    later(() => Date.now() - U(whose).loadedAt > 30_000 && refreshUsage(15_000, whose), 1500)
    renderAll()
  })

  if (knowsChats) api.app.onDidChangeChat(() => syncChat())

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

  // Subscription usage scans a week of transcripts (about a second), so it has its own,
  // slower schedule, and runs only while the deck or the strip can show it.
  let usageTimer = null
  function restartUsagePolling() {
    clearInterval(usageTimer)
    timers.delete(usageTimer)
    const secs = Math.max(30, Number(api.settings.get('planRefresh')) || 120)
    usageTimer = every(() => {
      if ((deckVisible && S('showPlan') !== false) || api.settings.get('strip')) refreshUsage()
    }, secs * 1000)
  }
  restartUsagePolling()

  // One clock for the things that count up (turn timer, timeline, "updated 4s ago").
  // While a subagent is running, also read its progress every 5 seconds.
  every(() => {
    for (const v of views) v.tick?.()
    if (data?.agentsRunning && !loading && Date.now() - loadedAt > 5000) refresh()
  }, 1000)

  api.settings.onDidChange((key) => {
    if (key === 'refresh') restartPolling()
    if (key === 'planRefresh') restartUsagePolling()
    if (key === 'showPlan' && S('showPlan') !== false) usageIfStale()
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
    badge: () =>
      (!!data && (levelOf(data.contextPct) === 'danger' || turns[0]?.outcome === 'error')) ||
      planLevel(usage()?.top) === 'danger',
    mount(el, ctx) {
      const view = buildDeck(el)
      views.add(view)
      deckVisible = ctx.visible
      const vis = ctx.onDidChangeVisibility((v) => {
        deckVisible = v
        if (v && Date.now() - loadedAt > 3000) refresh()
        if (v && S('showPlan') !== false) usageIfStale()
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
    const noteBox = h('div', 'fd-note')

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
    const kPlan = tile('Plan limit')
    const planMeter = h('div', 'fd-meter', null, [h('div')])
    planMeter.setAttribute('role', 'meter')
    kPlan.t.append(planMeter)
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
    const cPlan = card('Plan usage', 'showPlan')
    const cMix = card('Token mix', 'showMix')
    const cTools = card('Tool calls', 'showTools')
    const cAgents = card('Agents', 'showAgents')
    const cAct = card('Activity', 'showActivity')
    const cTurns = card('Recent turns', 'showTurns')
    const allCards = [cContext, cPlan, cMix, cTools, cAgents, cAct, cTurns]

    scroll.append(head, errorBox, noteBox, kpis, cards)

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
      const reqs = data?.perTurn ? [] : (data?.main ?? [])
      const { w, h: ht } = chartSize
      if (!reqs.length || w < 40 || ht < 30) {
        if (data) chartBox.append(h('div', 'fd-empty', data.perTurn ? `${agentName(data.agent)} records usage per turn, not per request, so there's no chart.` : 'No requests yet.'))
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
            ['Context', data.window ? `${fmtTok(contextOf(q))} (${fmtPct(contextOf(q) / data.window)})` : fmtTok(contextOf(q))],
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
      if (!all.length) return void cAgents.body.append(h('div', 'fd-empty', data.agent === 'claude' ? 'No subagents in this session yet.' : `Subagent details aren't read for ${agentName(data.agent)}.`))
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

    // ---- plan usage: plan limits from Claude Code's last reading, then what was measured here
    let planDrawnAt = 0
    function drawPlan() {
      planDrawnAt = Date.now()
      cPlan.body.replaceChildren()
      if (!cPlan.shown()) return
      const usageError = U().error
      const usageLoading = U().loading
      if (usageError) cPlan.body.append(h('div', 'fd-plan-error', usageError))
      const u = usage()
      if (!u) {
        cPlan.right.textContent = ''
        if (!usageError) cPlan.body.append(h('div', 'fd-empty', usageLoading ? 'Reading usage…' : 'No usage read yet.'))
        return
      }
      const age = u.fetchedAt ? Date.now() - u.fetchedAt : null
      cPlan.right.textContent =
        (u.planName ? (/\s/.test(u.planName) ? u.planName : `${u.planName[0].toUpperCase()}${u.planName.slice(1)} plan`) : '') +
        (u.planName && age != null ? ' · ' : '') +
        (age != null ? `read ${fmtDur(age)} ago` : u.planName ? '' : 'measured here')

      // Limits, each with a tick for how much of its window has gone by.
      if (u.hasPlan) {
        const list = h('div', 'fd-limits')
        for (const l of u.limits) list.append(limitRow(l, u))
        const x = u.extra
        if (x?.enabled && x.limit) {
          const pct = ((x.used ?? 0) / x.limit) * 100
          list.append(
            limitRow(
              { label: 'Usage credits', pct, expired: false, elapsed: null, projected: null, severity: x.reached ? 'reached' : null },
              u,
              `${fmtMoney(x.used ?? 0, x.currency)} of ${fmtMoney(x.limit, x.currency)} this month`,
            ),
          )
        }
        cPlan.body.append(list)
        if (!u.limits.length) {
          cPlan.body.append(
            h('div', 'fd-note', chat.agent === 'claude' ? 'No limits reported yet. Claude Code reports them during a chat turn, so they appear after your next message.' : `${agentName()} reported no usage windows.`),
          )
        } else if (u.fromTurn && age > 15 * 60_000) {
          // Limits from a chat turn don't change until the next one.
          cPlan.body.append(h('div', 'fd-note', `From your last chat turn, ${fmtDur(age)} ago. They update with your next message.`))
        } else if (!u.fromTurn && age > 15 * 60_000) {
          cPlan.body.append(h('div', 'fd-note', `These limits are from ${fmtDur(age)} ago: newer reads failed.`))
        }
      } else if (u.noLimits) {
        cPlan.body.append(
          h('div', 'fd-note', u.unavailable || 'Claude Code is signed in with an API key or a cloud provider, which have no plan limits.'),
        )
      } else if (!usageError) {
        cPlan.body.append(h('div', 'fd-note', 'Reading plan limits…'))
      }

      // Measured from the transcripts on this machine.
      if (!u.windows) return
      cPlan.body.append(h('div', 'fd-subhead', 'Measured on this machine'))
      const w = u.windows
      const list = h('div', 'fd-turns')
      const sinceText = (win, rolling) =>
        win.source === 'idle' ? 'none open' : win.source === 'rolling' ? rolling : `since ${fmtWhen(win.start)}${win.source === 'estimate' ? ' · est.' : ''}`
      list.append(
        windowRow('5-hour window', sinceText(w.session, ''), w.session),
        windowRow('Last 24 h', '', w.day),
        windowRow('This week', sinceText(w.week, 'last 7 days'), w.week),
      )
      cPlan.body.append(list)
      const models = w.week.models.filter((m) => (showCost() ? m.cost : m.out) > 0)
      if (models.length) {
        cPlan.body.append(h('div', 'fd-subhead', showCost() ? 'This week by model, at API prices' : 'This week by model, output tokens'))
        cPlan.body.append(
          ...shareBar(
            models.map((m) => ({
              name: m.name,
              value: showCost() ? m.cost : m.out,
              label: showCost() ? fmtCost(m.cost) : fmtTok(m.out),
              rows: [['Requests', String(m.n)], ['Output', fmtTok(m.out)], ...(showCost() ? [['At API prices', fmtCost(m.cost)]] : [])],
            })),
          ),
        )
      }
    }

    /** One limit: name, reset time and value above a meter with a pace tick. */
    function limitRow(l, u, whenText) {
      const value = h('span', 'fd-limit-val fd-num', l.expired ? '–' : fmtPlanPct(l.pct))
      const when =
        whenText ?? (l.expired ? `reset ${fmtWhen(l.resetsAt)} · no reading since` : l.resetsAt ? `resets ${fmtWhen(l.resetsAt)}` : '')
      const top = h('div', 'fd-limit-top', null, [h('span', 'fd-limit-name', l.label), h('span', 'fd-limit-when', when), value])
      const bar = h('div', 'fd-meter fd-limit-meter', null, [h('div')])
      bar.dataset.level = planLevel(l)
      bar.firstChild.style.width = l.expired ? '0' : `${Math.min(100, l.pct)}%`
      if (l.elapsed != null) {
        const tick = h('span', 'fd-pace')
        tick.style.left = `${l.elapsed * 100}%`
        bar.append(tick)
      }
      const row = h('div', 'fd-limit', null, [top, bar])
      if (l.expired) row.classList.add('fd-limit-expired')
      hover(row, () => ({
        title: l.label,
        rows: [
          ['Used', l.expired ? 'unknown since the reset' : fmtPlanPct(l.pct)],
          ...(l.resetsAt ? [[l.expired ? 'Reset at' : 'Resets', fmtWhen(l.resetsAt)]] : []),
          ...(l.elapsed != null ? [['Window gone by', fmtPct(l.elapsed)]] : []),
          ...(l.projected != null ? [['At this pace, by reset', fmtPlanPct(l.projected)]] : []),
          ...(whenText ? [] : u.fetchedAt ? [['Reading from', fmtWhen(u.fetchedAt)]] : []),
        ],
      }))
      return row
    }

    /** A 100% stacked bar and its legend; items: { name, value, label, rows }. */
    function shareBar(items) {
      const total = items.reduce((a, i) => a + i.value, 0) || 1
      const stack = h('div', 'fd-stack')
      stack.setAttribute('role', 'img')
      stack.setAttribute('aria-label', items.map((i) => `${i.name} ${i.label}`).join(', '))
      const legend = h('div', 'fd-legend')
      items.forEach((i, n) => {
        const color = `var(--fd-s${(n % 5) + 1})`
        const seg = h('div')
        seg.style.cssText = `flex:${i.value} 1 0;background:${color}`
        hover(seg, () => ({ title: i.name, rows: [...i.rows, ['Share', fmtPct(i.value / total)]] }))
        stack.append(seg)
        const key = h('span', 'fd-key')
        key.style.background = color
        legend.append(h('div', null, null, [key, h('span', 'fd-lname', i.name), h('span', 'fd-lval', i.label)]))
      })
      return [stack, legend]
    }

    /** One measured window: name, totals, and when it started. */
    function windowRow(name, since, w) {
      const stats = h('div', 'fd-turn-stats fd-num')
      const stat = (txt) => stats.append(h('span', null, txt))
      stat(`${w.requests} req`)
      stat(`${w.sessions} session${w.sessions === 1 ? '' : 's'}`)
      stat(`${fmtTok(w.output)} out`)
      if (showCost()) stat(fmtCost(w.cost))
      const row = h('div', 'fd-turn', null, [h('span', 'fd-win-name', name), stats, h('span', 'fd-turn-time', since)])
      hover(row, () => ({
        title: name,
        rows: [
          ...(w.start ? [['From', fmtWhen(w.start)]] : []),
          ...(w.source === 'estimate' ? [['Window', 'estimated from your requests']] : []),
          ['Requests', String(w.requests)],
          ['Sessions', String(w.sessions)],
          ['Output', fmtTok(w.output)],
          ...(showCost() ? [['At API prices', fmtCost(w.cost)]] : []),
          ...w.models.slice(0, 4).map((m) => [m.name, showCost() ? fmtCost(m.cost) : `${fmtTok(m.out)} out`]),
        ],
      }))
      return row
    }

    /** The Plan limit tile: the fullest limit that's still current. */
    function drawPlanTile() {
      const u = usage()
      kPlan.t.hidden = S('showPlan') === false || !u?.hasPlan
      if (kPlan.t.hidden) return
      const l = u.top
      const age = u.fetchedAt ? Date.now() - u.fetchedAt : null
      kPlan.value.textContent = l ? fmtPlanPct(l.pct) : '–'
      kPlan.sub.textContent = l
        ? `${l.label}${l.resetsAt ? ` · resets ${fmtWhen(l.resetsAt)}` : ''}`
        : u.limits.length
          ? 'windows reset since the last reading'
          : 'no limits reported'
      kPlan.t.title = `Your ${agentName()} plan's usage limits${age != null ? `, read ${fmtDur(age)} ago` : ''}.`
      planMeter.dataset.level = planLevel(l)
      planMeter.firstChild.style.width = l ? `${Math.min(100, l.pct)}%` : '0'
      planMeter.setAttribute('aria-valuenow', l ? String(Math.round(l.pct)) : '0')
      planMeter.setAttribute('aria-label', l ? `${l.label} ${fmtPlanPct(l.pct)} used` : 'No current plan reading')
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
      // Until a turn is seen live, show the ones the log records.
      const listed = turns.length
        ? turns
        : (data?.logTurns ?? []).map((t) => ({ start: t.start, end: t.end ?? t.start, firstReply: t.firstReplyMs != null ? t.start + t.firstReplyMs : null, outcome: t.outcome, tools: null, out: null, cost: null })).reverse()
      if (!listed.length) return void cTurns.body.append(h('div', 'fd-empty', 'Turns appear here as you chat.'))
      const list = h('div', 'fd-turns')
      for (const t of listed.slice(0, Math.round(num('recentTurns', 5)))) {
        const dur = (t.end ?? Date.now()) - t.start
        const label = { success: '✓ done', aborted: '■ stopped', error: '✗ error', running: '● running' }[t.outcome] ?? t.outcome
        const outcome = h('span', 'fd-turn-outcome', label)
        outcome.dataset.outcome = t.outcome
        const stats = h('div', 'fd-turn-stats fd-num')
        const stat = (txt) => stats.append(h('span', null, txt))
        stat(fmtDur(dur))
        if (t.firstReply) stat(`first reply ${fmtDur(t.firstReply - t.start)}`)
        if ((t.calls ?? t.tools) != null) stat(`${t.calls ?? t.tools} tools`)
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
      noteBox.textContent = error || data ? '' : noDataNote()
      noteBox.hidden = !noteBox.textContent
      tickUpdated()
      // Subscription usage doesn't depend on this session's data.
      drawPlanTile()
      drawPlan()
      if (!data) {
        if (!error) statusText.textContent = loading ? 'Reading session data…' : KIND_LABEL[activity.kind]
        // Nothing of the last chat's may stay behind.
        for (const k of [kContext, kCost, kOut, kCache, kReq, kTools]) {
          k.value.textContent = '–'
          k.sub.textContent = ' '
        }
        meter.firstChild.style.width = '0'
        meter.dataset.level = 'ok'
        for (const c of [cContext, cMix, cTools, cAgents]) c.right.textContent = ''
        drawContextChart()
        drawMix()
        drawTools()
        drawAgents()
        drawTimeline()
        drawTurns()
        return
      }
      const t = data.totals
      // KPIs
      // Not every log (or model list) says how big the window is: then only the size shows.
      kContext.value.textContent = data.window ? fmtPct(data.contextPct) : fmtTok(data.context)
      const lastCompact = data.compactions.at(-1)
      kContext.sub.textContent = (data.window ? `${fmtTok(data.context)} / ${fmtTok(data.window)}${data.windowSource === 'compact' ? ' (auto-compact)' : ''}` : 'window size unknown') + (lastCompact?.pre ? ` · compacted at ${fmtTok(lastCompact.pre)}` : '')
      meter.dataset.level = levelOf(data.contextPct)
      meter.firstChild.style.width = `${Math.min(100, data.contextPct * 100)}%`
      meter.setAttribute('aria-valuenow', String(Math.round(data.contextPct * 100)))
      meter.setAttribute('aria-label', data.window ? `Context ${fmtPct(data.contextPct)} used` : 'Context window size unknown')
      kCost.value.textContent = fmtCost(t.allCost)
      kCost.sub.textContent = t.subCost ? `incl. ${fmtCost(t.subCost)} subagents` : 'API-equivalent'
      kCost.t.title = 'Estimated at first-party API prices. On a subscription plan this is not billed per token.'
      kOut.value.textContent = fmtTok(t.output + t.subOutput)
      kOut.sub.textContent = t.thinking ? `${fmtTok(t.thinking)} thinking` : `avg ${fmtTok(t.output / Math.max(1, t.requests))} / ${data.perTurn ? 'turn' : 'request'}`
      kCache.value.textContent = fmtPct(t.cacheHit)
      kCache.sub.textContent = `${fmtTok(t.read)} read from cache`
      kReq.value.textContent = data.perTurn ? '—' : String(t.requests + t.subRequests)
      kReq.sub.textContent = `${data.prompts} prompts · ${data.compactions.length} compactions`
      kTools.value.textContent = String(data.toolCalls)
      kTools.sub.textContent =
        (data.toolErrors ? `✗ ${data.toolErrors} failed (${fmtPct(data.toolErrors / data.toolCalls)})` : 'none failed') +
        (S('subagentTools') ? ' · incl. agents' : '') +
        (data.agentsRunning ? ` · ${data.agentsRunning} agent${data.agentsRunning > 1 ? 's' : ''} running` : '')
      // Cards
      const mp = maxPoints()
      cContext.right.textContent = data.main.length > mp ? `last ${mp} of ${data.main.length}` : `${data.main.length} ${data.perTurn ? 'turns' : 'requests'}`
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
        // Reset times, ages and pace ticks move with the clock; twice a minute is enough.
        if (U().raw && Date.now() - planDrawnAt > 30_000) {
          drawPlanTile()
          drawPlan()
        }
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

  // The strip is one centered pill in three groups: what Claude is doing, ring gauges
  // (context and the plan's 5-hour and weekly limits), and the session's counters. Icons
  // and rings stand in for text labels; each item's tooltip says what it is.
  function buildStrip(host) {
    const wrap = h('div', 'fd-strip-wrap')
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
    const item = (cls, ...kids) => h('span', `fd-strip-item ${cls}`, null, kids)
    const group = (cls, ...kids) => h('div', `fd-strip-group ${cls}`, null, kids)

    // Status: a light with a halo while Claude works, the state and the turn's running time.
    const orb = h('span', 'fd-strip-orb')
    const state = h('span', 'fd-strip-label')
    const timer = h('span', 'fd-strip-time')

    // Gauges.
    const ctxRing = ring()
    const ctxPct = h('b')
    const ctxTok = h('span', 'fd-strip-sub fd-strip-ctxtok')
    const ctxItem = item('fd-strip-ctx', ctxRing.el, ctxPct, ctxTok)
    const planItems = ['session', 'weekly_all'].map((kind) => {
      const r = ring()
      const pct = h('b')
      const el = item('fd-strip-plan', r.el, h('span', 'fd-strip-sub', kind === 'session' ? '5h' : 'wk'), pct)
      return { kind, ring: r, pct, el }
    })

    // Counters.
    const cost = h('b')
    const out = h('b')
    const tools = h('b')
    const toolErr = h('span', 'fd-strip-err')
    const agents = h('b')
    const costItem = item('fd-strip-cost', cost)
    costItem.title = 'Estimated API-equivalent cost of this session'
    const outItem = item('fd-strip-out', icon(ICONS.output), out)
    outItem.title = 'Output tokens, subagents included'
    const toolsItem = item('fd-strip-tools', icon(ICONS.tools), tools, toolErr)
    const agentsItem = item('fd-strip-agents', icon(ICONS.agents), agents)

    const statusGroup = group('fd-strip-status', item('', orb, state, timer))
    const gaugeGroup = group('fd-strip-gauges', ctxItem, ...planItems.map((p) => p.el))
    const statGroup = group('fd-strip-stats', costItem, outItem, toolsItem, agentsItem)
    root.append(statusGroup, gaugeGroup, statGroup)
    wrap.append(root)
    host.append(wrap)

    // Pick the layout by measuring rather than by breakpoints, since the pill's width
    // depends on what it shows (a three-digit cost, a failure count, running agents).
    // From the most compact on: one row; the status on a row of its own; the same without
    // the token count and output counter; and last, the counters on a third row.
    const sameRow = (els) => {
      const tops = els.filter((el) => !el.hidden).map((el) => el.getBoundingClientRect().top)
      return tops.every((t) => Math.abs(t - tops[0]) < 4)
    }
    function fit() {
      const cl = root.classList
      cl.remove('fd-strip-stacked', 'fd-strip-tight', 'fd-strip-split')
      if (sameRow([statusGroup, gaugeGroup, statGroup])) return
      cl.add('fd-strip-stacked')
      if (sameRow([gaugeGroup, statGroup])) return
      cl.add('fd-strip-tight')
      if (sameRow([gaugeGroup, statGroup])) return
      cl.add('fd-strip-split')
    }
    // Refit when the chat changes width. The refit itself changes the strip's height, so it
    // runs on the next frame: changing an observed element inside the observer's callback
    // makes the browser report a ResizeObserver loop error.
    let lastWidth = -1
    let frame = 0
    const resize = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width)
      if (w === lastWidth) return
      lastWidth = w
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        stopMorph()
        fit()
      })
    })
    resize.observe(wrap)

    // Slide the pill's width when its contents change, instead of snapping. CSS can't
    // animate between two automatic widths, so this measures the width before and after
    // an update and plays a short width animation between the two. The animation only
    // overrides the width while it runs; when it ends (or is cancelled by the next update)
    // the pill is back on its automatic width, with nothing left to clean up.
    let slide = null
    function startMorph() {
      const from = root.getBoundingClientRect().width // mid-slide, wherever it has got to
      const wasStacked = root.classList.contains('fd-strip-stacked')
      stopMorph()
      return { from, wasStacked }
    }
    function endMorph({ from, wasStacked }) {
      fit() // measures the natural layout, so it runs with no animation applied
      const to = root.getBoundingClientRect().width
      const stacked = root.classList.contains('fd-strip-stacked')
      // Stacked layouts change height rather than width, so they don't slide. Nor does
      // anything while the window is hidden: animations are paused then and couldn't finish.
      const still = root.classList.contains('fd-no-motion') || document.hidden
      if (!from || Math.abs(to - from) < 1 || stacked || wasStacked || still) return
      root.classList.add('fd-strip-resizing')
      slide = root.animate([{ width: `${from}px` }, { width: `${to}px` }], { duration: 200, easing: 'cubic-bezier(.2, .8, .2, 1)' })
      const done = slide
      const finish = () => {
        if (slide !== done) return // a newer slide has taken over
        slide = null
        root.classList.remove('fd-strip-resizing')
      }
      done.onfinish = finish
      done.oncancel = finish
    }
    function stopMorph() {
      slide?.cancel()
      slide = null
      root.classList.remove('fd-strip-resizing')
    }

    const STATE_SHORT = { ...KIND_LABEL, waiting: 'Waiting', tool: 'Tool' }
    function showState() {
      // MCP tools are named mcp__<server>__<tool>; the last part is enough here.
      state.textContent = activity.kind === 'tool' && activity.tool ? activity.tool.split('__').pop() : STATE_SHORT[activity.kind]
      state.title = activity.kind === 'tool' && activity.tool ? activity.tool : ''
      // Empty (and hidden by CSS) between turns.
      timer.textContent = turn ? fmtDur(Date.now() - turn.start) : ''
    }
    return {
      restyle: () => applyLook(root),
      render() {
        const morph = startMorph()
        applyLook(root)
        const compact = S('stripStyle') === 'compact'
        root.dataset.kind = orb.dataset.kind = activity.kind
        showState()

        // Plan rings: the session and weekly limits that are still current. The compact
        // strip shows one only once it's getting full. The tick on a ring marks how much of
        // that limit's window has gone by, so a fill past the tick is ahead of pace.
        const u = usage()
        const read = u?.fetchedAt ? `\nRead ${fmtDur(Date.now() - u.fetchedAt)} ago` : ''
        for (const p of planItems) {
          const l = (u?.limits ?? []).find((x) => x.kind === p.kind && !x.expired)
          const level = planLevel(l)
          p.el.hidden = !l || (compact && level === 'ok')
          if (!l) continue
          p.ring.set((l.pct ?? 0) / 100, level, l.elapsed)
          p.pct.textContent = fmtPlanPct(l.pct)
          p.pct.dataset.level = level
          const name = p.kind === 'session' ? '5-hour limit' : 'Weekly limit'
          const resets = l.resetsAt ? `, resets ${fmtWhen(l.resetsAt)}` : ''
          const pace = l.elapsed != null ? `\nThe tick marks ${Math.round(l.elapsed * 100)}% of the window gone` : ''
          p.el.title = `${name}: ${fmtPlanPct(l.pct)} used${resets}${pace}${read}`
        }

        costItem.hidden = !showCost()
        outItem.hidden = toolsItem.hidden = compact
        // Agents: while one is running, or in the full strip once there are any.
        agentsItem.hidden = !data?.agents.length || (compact && !data.agentsRunning)
        statGroup.hidden = [costItem, outItem, toolsItem, agentsItem].every((el) => el.hidden)

        if (data) {
          ctxRing.set(data.contextPct, levelOf(data.contextPct))
          ctxPct.textContent = data.window ? fmtPct(data.contextPct) : '—'
          ctxPct.dataset.level = levelOf(data.contextPct)
          ctxTok.textContent = fmtTok(data.context)
          ctxItem.title = data.window ? `Context: ${fmtTok(data.context)} of ${fmtTok(data.window)} tokens${data.windowSource === 'compact' ? ' (your auto-compact window)' : ''}` : `Context: ${fmtTok(data.context)} tokens (window size unknown)`
          cost.textContent = fmtCost(data.totals.allCost)
          out.textContent = fmtTok(data.totals.output + data.totals.subOutput)
          tools.textContent = String(data.toolCalls)
          toolErr.textContent = data.toolErrors ? `✗${data.toolErrors}` : ''
          toolErr.hidden = !data.toolErrors
          toolsItem.title = `${data.toolCalls} tool calls` + (data.toolErrors ? `, ${data.toolErrors} failed` : '')
          agents.textContent = String(data.agentsRunning || data.agents.length)
          agentsItem.toggleAttribute('data-running', !!data.agentsRunning)
          agentsItem.title = data.agentsRunning
            ? `${data.agentsRunning} of ${data.agents.length} subagents running`
            : `${data.agents.length} subagents, none running`
        } else {
          ctxRing.set(0, 'ok')
          ctxPct.textContent = cost.textContent = out.textContent = tools.textContent = '–'
          ctxTok.textContent = ''
          toolErr.hidden = true
        }
        endMorph(morph)
      },
      tick() {
        if (!turn) return
        const morph = startMorph()
        showState()
        endMorph(morph)
      },
      dispose() {
        resize.disconnect()
        cancelAnimationFrame(frame)
        wrap.remove()
      },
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
  later(() => (S('showPlan') !== false || api.settings.get('strip')) && refreshUsage(), 1500)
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

const SVG_NS = 'http://www.w3.org/2000/svg'
/** Small line icons for the strip, on a 24x24 grid. */
const ICONS = {
  output: 'M12 19V6M6.5 11.5 12 6l5.5 5.5M5 20h14',
  tools:
    'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z',
  agents: 'M6 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM18 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM6 7v1a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V7M12 11v6',
}

function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  return el
}

function icon(path) {
  const svg = svgEl('svg', { viewBox: '0 0 24 24', class: 'fd-strip-icon', 'aria-hidden': 'true' })
  svg.append(svgEl('path', { d: path }))
  return svg
}

/**
 * A small ring gauge. set(fraction, level, tick) fills it clockwise from the top and colors
 * it by level (ok, warn, danger); tick (0 to 1, optional) puts a notch at that point.
 */
function ring() {
  const svg = svgEl('svg', { viewBox: '0 0 16 16', class: 'fd-ring', 'aria-hidden': 'true' })
  const circle = (cls) => svgEl('circle', { class: cls, cx: 8, cy: 8, r: 5.8, pathLength: 100, transform: 'rotate(-90 8 8)' })
  const val = circle('fd-ring-val')
  // The tick is a thin light line across the ring, inside a gap cut out of the ring by a
  // mask. The gap is truly see-through, so it shows whatever is behind the pill and the
  // tick stands out against the fill and the track in every theme.
  const id = `fd-ring-cut-${Math.random().toString(36).slice(2, 10)}`
  const mask = svgEl('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 16, height: 16 })
  const cut = svgEl('line', { x1: 8, y1: 0.4, x2: 8, y2: 4.6, stroke: 'black', 'stroke-width': 3.2, 'stroke-linecap': 'round' })
  mask.append(svgEl('rect', { x: 0, y: 0, width: 16, height: 16, fill: 'white' }), cut)
  const defs = svgEl('defs', {})
  defs.append(mask)
  const body = svgEl('g', {})
  body.append(circle('fd-ring-track'), val)
  const tick = svgEl('line', { class: 'fd-ring-tick', x1: 8, y1: 0.8, x2: 8, y2: 4.2 })
  svg.append(defs, body, tick)
  return {
    el: svg,
    set(fraction, level, at) {
      const p = Math.max(0, Math.min(100, (Number(fraction) || 0) * 100))
      val.style.strokeDasharray = `${p} 100`
      val.style.opacity = p < 0.5 ? '0' : '1'
      svg.dataset.level = level
      tick.style.display = at == null ? 'none' : ''
      if (at == null) body.removeAttribute('mask')
      else {
        const turn = `rotate(${Math.max(0, Math.min(1, at)) * 360} 8 8)`
        cut.setAttribute('transform', turn)
        tick.setAttribute('transform', turn)
        body.setAttribute('mask', `url(#${id})`)
      }
    },
  }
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
