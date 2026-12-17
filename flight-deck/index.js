// Flight Deck: a data-focused cockpit for the session of the chat on screen (any agent but Gemini).
//
// Data sources:
// - Live: Tinkr's activity events (status, activity timeline, turn timing) and its task
//   list (agents of every open chat).
// - Measured: Claude Code's own session transcript, read by telemetry.mjs through Node, for
//   token counts, context size, cache use, tool calls and an estimated cost. In a Codex,
//   OpenCode or Grok chat its reader reads that agent's log instead (no cost).
// - Subscription: the plan's limits from Tinkr (api.usage), and usage.mjs for the usage
//   measured across every session on this machine, on its own slower schedule.
// Turns and activity are saved in the plugin's data folder, so a reload keeps them.

import { CSS as STYLES } from './style.js'
import { summarize, summarizeUsage, prettyModel, costOf } from './data.js'
import { buildDeck } from './deck.js'
import { buildStrip } from './strip.js'

const PANEL = 'flight-deck.deck'
const ICON = 'M12 3a9 9 0 1 0 9 9M12 12l5-5M12 7v1M7 12H6M18 12h-1M8.5 8.5l.7.7'
/** Settings that change what telemetry.mjs reads or how it's summarized. */
const DATA_SETTINGS = new Set(['contextWindow', 'subagentTools'])
const PLAN_REFRESH_MS = 60_000
const AGENT_STALE_MS = 90_000
const HISTORY = 'history.json'
const BILLING = 'billing.json'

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
  let chat = api.app.chat()
  // Who has a session log reader of its own. Claude's is telemetry.mjs; Gemini has none.
  const READERS = { codex: 'codex.mjs', opencode: 'opencode.mjs', grok: 'grok.mjs' }
  const AGENT_NAMES = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini', grok: 'Grok', opencode: 'OpenCode' }
  const agentName = (id = chat.agent) => AGENT_NAMES[id] ?? id
  /**
   * What dollar figure means something on this account:
   * 'billed'   - Enterprise is billed per token against monthly credits, so the credits meter is real.
   * 'none'     - a flat-fee plan with 5-hour limits (Pro, Max, Team): dollars aren't charged, so none are shown.
   * 'estimate' - an API key or an unknown plan: tokens at API prices is the best there is.
   */
  const costMode = () => {
    if (S('showCost') === false || chat.agent !== 'claude') return 'none'
    const u = usage()
    if (/enterprise/i.test(u?.planName || '')) return 'billed'
    if (u?.limits.some((l) => l.kind === 'session')) return 'none'
    return 'estimate'
  }
  const showCost = () => costMode() !== 'none'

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

  function applyLook(el) {
    el.classList.toggle('fd-no-motion', api.app.reducedMotion())
  }

  // ---------------------------------------------------------------- state
  let data = null // summarize() output
  let error = ''
  let loadedAt = 0
  let loading = false
  let again = false

  const born = Date.now()
  /** Activity segments: { kind, tool, start, end } (end null while current). */
  const segments = []
  let activity = api.app.activity()
  segments.push({ kind: activity.kind, tool: activity.tool, start: born, end: null })

  /** Turns: { start, end, firstReply, outcome, tools, base, out, cost } */
  const turns = []
  let turn = null

  const views = new Set() // things that re-render: { render(), tick() }

  // Everything above belongs to one chat. The others' is kept here while they're off screen.
  const kept = new Map()
  function closeSegment(list, now) {
    const cur = list.at(-1)
    if (cur && !cur.end) cur.end = now
  }
  const blankState = () => ({ data: null, error: '', loadedAt: 0, segments: [], turns: [], turn: null })

  /** Chat id -> agent and session, and session id -> title, for the agent tree. */
  const chats = new Map()
  const titles = new Map()
  const note = (id, agent, sessionId) => id && chats.set(id, { agent: agent ?? chats.get(id)?.agent, sessionId: sessionId ?? chats.get(id)?.sessionId })
  note(chat.id, chat.agent, chat.sessionId)

  /** Move to the chat now on screen, putting this one's numbers aside. True if anything changed. */
  function syncChat() {
    const next = api.app.chat()
    note(next.id, next.agent, next.sessionId)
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
      closeSegment(segments, now)
      kept.set(chat.id, { data, error, loadedAt, segments: [...segments], turns: [...turns], turn, sessionId: chat.sessionId })
      const s = kept.get(next.id) ?? blankState()
      kept.delete(next.id)
      chat = next
      const same = s.sessionId === undefined || s.sessionId === next.sessionId
      data = same ? s.data : null
      error = same ? s.error : ''
      loadedAt = same ? s.loadedAt : 0
      segments.splice(0, segments.length, ...s.segments)
      turns.splice(0, turns.length, ...s.turns)
      turn = s.turn
      activity = api.app.activity()
      segments.push({ kind: activity.kind, tool: activity.tool, start: now, end: null })
      if (activity.kind !== 'idle' && !turn) {
        turn = { start: now, end: null, firstReply: null, outcome: 'running', tools: 0, base: snapshotBase(), out: null, cost: null }
        turns.unshift(turn)
      }
    }
    restore()
    renderAll()
    refresh()
    usageIfStale()
    return true
  }

  // ---------------------------------------------------------------- telemetry
  /** The reader's arguments for a chat, or null if there is nothing of it to read. */
  function readerArgs(of) {
    if (READERS[of.agent]) return of.sessionId ? [scriptPath(READERS[of.agent]), of.sessionId] : null
    if (of.agent !== 'claude') return null
    // A new chat has no session yet.
    return of.sessionId ? [scriptPath('telemetry.mjs'), of.sessionId] : null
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
          staleMs: AGENT_STALE_MS,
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
        if (next?.title) titles.set(of.sessionId, next.title)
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
    // A request that comes in mid-read (right after a turn, say) is run once this one ends,
    // not dropped, so the numbers don't stay old until the next scheduled read.
    if (state.loading) {
      state.again = true
      return
    }
    state.loading = true
    const errors = []
    try {
      // The plan's limits, from Tinkr. Reading them starts the agent's program, so Tinkr
      // hands back a report up to maxAgeMs old.
      try {
        const report = await api.usage.get({ maxAgeMs, agent })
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
      if (state.again) {
        state.again = false
        later(() => refreshUsage(15_000, agent), 500)
      }
    }
  }
  const usage = () => (U().raw ? summarizeUsage(U().raw) : null)
  /** Refresh usage if the last read is older than a minute (on opening the deck, after a turn). */
  const usageIfStale = () => Date.now() - U().loadedAt > 60_000 && refreshUsage()

  // ---------------------------------------------------------------- billed cost (Enterprise)
  // Enterprise is billed per token against monthly credits, so the credits meter is the real
  // number. But it is account-wide: when two chats run at once it moves for both. So a chat's
  // billed cost is its share of the meter's movement since the deck first saw the chat, split
  // between every chat that ran in that time by what each one's tokens cost at list prices
  // (measured by billing.mjs). A chat that ran alone gets the whole movement. Baselines are
  // saved, so a restart doesn't reset them.
  /** Session id -> { start: credits used (dollars) when first seen, at: when }. */
  let baselines = {}
  let baselinesRead = false
  api.data
    .readText(BILLING)
    .then((text) => (baselines = JSON.parse(text)))
    .catch(() => {}) // nothing saved yet
    .finally(() => (baselinesRead = true))

  function saveBaselines() {
    baselines = Object.fromEntries(Object.entries(baselines).sort((a, b) => b[1].at - a[1].at).slice(0, 50))
    api.data.writeText(BILLING, JSON.stringify(baselines)).catch((e) => api.log.warn(`Couldn't save billing baselines: ${e}`))
  }

  /** What the chats on this machine used since a moment, priced: { id, at, costs: {sessionId: dollars}, loadedAt }. */
  let split = null
  let splitRunning = false

  async function refreshSplit(id, at) {
    if (splitRunning) return
    splitRunning = true
    try {
      const r = await api.programs.run('node', [scriptPath('billing.mjs'), String(at)], { timeoutMs: 30000 })
      if (r.code !== 0) throw new Error(r.stderr.trim().split('\n').pop() || `node exited with ${r.code}`)
      const raw = JSON.parse(r.stdout)
      if (!raw.ok) throw new Error(raw.reason || 'no data')
      const costs = {}
      for (const [sid, rows] of Object.entries(raw.sessions)) costs[sid] = rows.reduce((a, row) => a + costOf(row), 0)
      split = { id, at, costs, loadedAt: Date.now() }
    } catch (e) {
      api.log.warn(`Couldn't split the credits between chats: ${String(e?.message || e)}`)
      split = { id, at, costs: null, loadedAt: Date.now() } // try again in a while, not on every draw
    } finally {
      splitRunning = false
      renderAll()
    }
  }

  /**
   * The chat on screen's billed cost, or null when the credits can't be read:
   * { cost, since, moved, tokens, others, outside }
   *   cost    - dollars: this chat's share of the credits movement
   *   moved   - dollars the credits meter moved since `since`, for the whole account
   *   tokens  - this chat's tokens at list prices, others - every other chat's (null: not measured yet)
   *   outside - the meter moved much more than the chats on this machine explain
   */
  function billed() {
    const x = usage()?.extra
    const id = chat.sessionId
    if (chat.agent !== 'claude' || !id || !baselinesRead || !x?.enabled || x.used == null) return null
    let b = baselines[id]
    if (!b) {
      b = baselines[id] = { start: x.used, at: Date.now() }
      saveBaselines()
    } else if (x.used < b.start) {
      // The credits reset on the 1st: what was used before then is no longer in the meter.
      b.start = 0
      saveBaselines()
    }
    const moved = Math.max(0, x.used - b.start)
    // Measure every chat's tokens since this chat's baseline, again if it is a different chat
    // or the reading is old.
    if (!splitRunning && (split?.id !== id || split.at !== b.at || Date.now() - split.loadedAt > 30_000)) refreshSplit(id, b.at)
    const costs = split?.id === id && split.at === b.at ? split.costs : null
    // Not measured yet: the whole movement, which a chat running alone would get anyway. The
    // caller says it may include other chats.
    if (!costs) return { cost: moved, since: b.at, moved, tokens: null, others: null, outside: false }
    const mine = costs[id] ?? 0
    const total = Object.values(costs).reduce((a, c) => a + c, 0)
    const others = total - mine
    // Credits lag the transcripts by up to a minute and round to cents, so only a large gap counts.
    const outside = moved > total * 1.25 + 0.1
    return { cost: total > 0 ? (moved * mine) / total : 0, since: b.at, moved, tokens: mine, others, outside }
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
    closeSegment(segments, now)
    segments.push({ kind: a.kind, tool: a.tool, start: now, end: null })
    // Keep an hour.
    while (segments.length > 2 && segments[1].end && segments[1].end < now - 3_600_000) segments.shift()
    activity = a
    saveSoon()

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
    note(chatId, agent)
    saveSoon()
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
    later(() => Date.now() - U(whose).loadedAt > 15_000 && refreshUsage(15_000, whose), 1500)
    renderAll()
  })

  api.app.onDidChangeChat(() => syncChat())

  if (activity.kind !== 'idle') {
    turn = { start: born, end: null, firstReply: null, outcome: 'running', tools: 0, base: null, out: null, cost: null }
    turns.unshift(turn)
  }

  // ---------------------------------------------------------------- history
  /** Session id -> { at, title, turns, segments }, as saved. */
  let history = {}
  const restored = new Set()
  let saveTimer = null

  /** Put a session's saved turns and activity behind what has been seen since loading. */
  function restore() {
    const id = chat.sessionId
    const saved = id && history[id]
    if (!saved || restored.has(id)) return
    restored.add(id)
    const first = segments[0]?.start ?? Date.now()
    segments.unshift(...saved.segments.filter((s) => s.end && s.end <= first))
    const earliest = turns.at(-1)?.start ?? Infinity
    turns.push(...saved.turns.filter((t) => t.end && t.start < earliest))
    turns.splice(20)
    if (saved.title && !titles.has(id)) titles.set(id, saved.title)
  }

  function save() {
    saveTimer = null
    const now = Date.now()
    const put = (id, state) => {
      if (!id || (!state.turns.length && !history[id])) return
      // Not read back yet: writing now would drop what was saved before.
      if (history[id] && !restored.has(id)) return
      restored.add(id)
      history[id] = {
        at: now,
        title: titles.get(id),
        turns: state.turns.filter((t) => t.end).slice(0, 20),
        segments: state.segments.map((s) => ({ ...s, end: s.end ?? now })).filter((s) => s.end > now - 3_600_000),
      }
    }
    put(chat.sessionId, { turns, segments })
    for (const state of kept.values()) put(state.sessionId, state)
    history = Object.fromEntries(Object.entries(history).sort((a, b) => b[1].at - a[1].at).slice(0, 20))
    api.data.writeText(HISTORY, JSON.stringify(history)).catch((e) => api.log.warn(`Couldn't save history: ${e}`))
  }
  let historyRead = false
  function saveSoon() {
    if (!historyRead || saveTimer) return
    saveTimer = setTimeout(save, 3000)
    timers.add(saveTimer)
  }
  api.data
    .readText(HISTORY)
    .then((text) => (history = JSON.parse(text)))
    .catch(() => {}) // nothing saved yet
    .finally(() => {
      historyRead = true
      for (const [id, s] of Object.entries(history)) if (s.title && !titles.has(id)) titles.set(id, s.title)
      restore()
      renderAll()
    })

  // ---------------------------------------------------------------- agents
  const taskState = { running: 'running', paused: 'running', completed: 'done', failed: 'failed', stopped: 'done' }

  /**
   * Agents grouped by the chat that started them, this chat first. This chat's come from
   * its session log (model, tools, cost), with Tinkr's task list saying how they stand;
   * other chats' come from the task list alone.
   */
  function agentGroups() {
    const tasks = api.tasks.list().filter((t) => t.type === 'agent')
    const fromTask = (t) => ({
      description: t.title,
      modelName: t.model ? prettyModel(t.model) : '',
      status: taskState[t.status],
      start: t.startedAt,
      end: t.endedAt,
      toolCalls: t.toolUses,
      cost: null,
    })
    const mine = tasks.filter((t) => t.chatId === chat.id)
    const logged = (data?.agents ?? []).map((a) => {
      const i = mine.findIndex((t) => a.description.startsWith(t.title.replace(/…$/, '')))
      const t = i < 0 ? null : mine.splice(i, 1)[0]
      return t ? { ...a, status: taskState[t.status], end: t.endedAt ?? a.end } : a
    })
    const title = (chatId, fallback) => titles.get(chats.get(chatId)?.sessionId) ?? fallback
    const groups = [{ chatId: chat.id, current: true, title: title(chat.id, 'This chat'), agents: [...logged, ...mine.map(fromTask)] }]
    for (const t of tasks) {
      if (!t.chatId || t.chatId === chat.id) continue
      let g = groups.find((x) => x.chatId === t.chatId)
      if (!g) groups.push((g = { chatId: t.chatId, current: false, title: title(t.chatId, `${agentName(t.agent)} chat`), agents: [] }))
      g.agents.push(fromTask(t))
    }
    return groups.filter((g) => g.agents.length)
  }
  api.tasks.onDidChange(() => renderAll())
  api.themes.onDidChange(() => renderAll())
  api.app.onDidChangeReducedMotion(() => renderAll())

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
  every(() => {
    if (deckVisible || api.settings.get('strip')) refreshUsage()
  }, PLAN_REFRESH_MS)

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
    renderAll()
  })

  function renderAll() {
    for (const v of views) v.render()
  }

  // ---------------------------------------------------------------- the panel and the tab
  /** What the views read from here. */
  const viewContext = {
    state: () => ({ data, error, loading, activity, turn, turns, segments, usage: usage(), usageError: U().error }),
    applyLook,
    levelOf,
    planLevel,
    showCost,
    costMode,
    billed,
    timelineMinutes: () => Math.min(60, num('timelineMinutes', 10)),
    noDataNote,
    agentGroups,
    visible: () => deckVisible,
    openSections: () => api.settings.get('openSections', {}),
    setSectionOpen: (id, isOpen) => {
      const all = api.settings.get('openSections', {})
      if (!!all[id] !== isOpen) api.settings.set('openSections', { ...all, [id]: isOpen })
    },
    components: api.components,
    openTasks: () => api.layout.show('tasks'),
    openDeck: () => api.layout.show(PANEL),
  }

  api.panels.register({
    id: 'deck',
    title: 'Flight Deck',
    location: 'right',
    icon: ICON,
    buttons: [
      { title: 'Refresh now', icon: 'M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6', run: () => (refresh(), refreshUsage(15_000)) },
      { title: 'Flight Deck settings', icon: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4', run: () => api.commands.execute('view.pluginSettings', api.plugin.name) },
    ],
    badge: () =>
      (!!data && (levelOf(data.contextPct) === 'danger' || turns[0]?.outcome === 'error')) ||
      planLevel(usage()?.top) === 'danger',
    mount(el, ctx) {
      const view = buildDeck(el, viewContext)
      views.add(view)
      deckVisible = ctx.visible
      const vis = ctx.onDidChangeVisibility((v) => {
        deckVisible = v
        if (v && Date.now() - loadedAt > 3000) refresh()
        if (v) usageIfStale()
        if (v) view.render()
      })
      view.render()
      return () => {
        vis.dispose()
        view.dispose()
        views.delete(view)
      }
    },
  })

  // ---------------------------------------------------------------- the tab
  let strip = null
  function mountStrip() {
    const want = !!api.settings.get('strip')
    if (want && !strip) {
      strip = api.ui.mount('chat.aboveComposer', (el) => {
        const view = buildStrip(el, viewContext)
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

  mountStrip()

  // ---------------------------------------------------------------- button, shortcut, layout
  api.commands.register({ id: 'toggle', title: 'Flight Deck: show or hide', keybinding: 'Ctrl+Alt+F', run: () => api.layout.toggle(PANEL) })
  api.commands.register({ id: 'refresh', title: 'Flight Deck: refresh session data', run: () => refresh() })
  api.commands.register({
    id: 'toggleStrip',
    title: 'Flight Deck: show or hide the usage tab',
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

  later(refresh, 300)
  later(() => refreshUsage(), 1500)
}

let cleanup = null
export function deactivate() {
  cleanup?.()
  if (globalThis.__flightDeckStop === cleanup) delete globalThis.__flightDeckStop
  cleanup = null
}
