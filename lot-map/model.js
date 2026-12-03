// What the map knows, built from read.mjs events. No DOM here.

export const STATIONS = {
  you: 'You',
  model: 'Model',
  memory: 'Memory',
  files: 'Files',
  shell: 'Shell',
  network: 'Network',
  browser: 'Browser',
  agents: 'Agents',
  skills: 'Skills',
  hooks: 'Hooks',
}

const MAX_ROWS = 60
/** How many of each station's rows its card can show. */
const MAX_RECENT = 8

export function emptyModel() {
  return {
    count: {}, // station -> calls this session
    errors: {}, // station -> errors since your last message
    running: new Map(), // call id -> { station, label, since }
    rows: [], // oldest first: { station, label, state, t, id? }
    recent: {}, // station -> its own newest rows, the same objects as in `rows`
    seen: new Set(), // ids already counted
    links: {}, // "a|b" -> { a, b, count, last }: how often work moved between two stations
    at: '', // the station work is at
    hop: null, // the newest move: { key, from, n }
    last: {}, // station -> when it was last used
    step: 0, // model requests since your last message
    memory: { asked: 0, unasked: 0 },
    context: 0,
    model: '',
    subagents: 0,
  }
}

function addRow(m, row) {
  m.rows.push(row)
  if (m.rows.length > MAX_ROWS) m.rows.shift()
  const own = (m.recent[row.station] ??= [])
  own.push(row)
  if (own.length > MAX_RECENT) own.shift()
}

function visit(m, station, t) {
  m.count[station] = (m.count[station] ?? 0) + 1
  m.last[station] = t
  // The model is on the way to everything, so moves to it aren't counted. A repeat
  // visit isn't a move either.
  if (station === 'model' || station === m.at) return
  if (m.at) {
    const [a, b] = [m.at, station].sort()
    const key = `${a}|${b}`
    const link = (m.links[key] ??= { a, b, count: 0, last: 0 })
    link.count++
    link.last = t
    m.hop = { key, from: m.at, n: (m.hop?.n ?? 0) + 1, at: t }
  }
  m.at = station
}

/** A connection stays as it is for this long after it was used... */
const HOLD_MS = 8000
/** ...then takes this long to fade away: longer the more it has been used. */
const FADE_MS = 12000
const FADE_EXTRA_MS = 18000

/** How much of the most used one's strength something has, 0 to 1. */
export const strength = (count, most) => (count > 0 && most > 0 ? Math.sqrt(count / most) : 0)

/** 1 just after use, down to 0 once it has faded away. */
export function freshness(age, share) {
  return Math.max(0, Math.min(1, 1 - (age - HOLD_MS) / (FADE_MS + FADE_EXTRA_MS * share)))
}

/** Stop showing calls as running, for those that will never report back. */
export function settle(m) {
  for (const call of m.running.values()) call.row.state = 'done'
  m.running.clear()
}

/**
 * Apply one event. Returns what to animate: a list of
 * { type: 'pulse', station, kind?, back? } or { type: 'wave', kind, station? }.
 */
export function apply(m, e) {
  const fx = []
  const pulse = (station, kind, back) => fx.push({ type: 'pulse', station, kind, back })

  if (e.k === 'prompt') {
    // A message sent mid-reply doesn't start over: the work goes on.
    if (!e.midTurn) {
      m.errors = {}
      m.step = 0
      // Calls cut off by an interrupt never report back.
      settle(m)
    }
    visit(m, 'you', e.t)
    addRow(m, { station: 'you', label: 'Your message', state: 'done', t: e.t })
    pulse('you', undefined, true)
  } else if (e.k === 'model') {
    // One request is written as several lines with the same id.
    if (e.context) m.context = e.context
    if (m.model && e.model && e.model !== m.model) {
      addRow(m, { station: 'model', label: `${shortModel(m.model)} → ${shortModel(e.model)}`, state: 'switch', t: e.t })
      fx.push({ type: 'wave', kind: 'switch', station: 'model' })
    }
    if (e.model) m.model = e.model
    if (!m.seen.has(e.id)) {
      m.seen.add(e.id)
      visit(m, 'model', e.t)
      addRow(m, { station: 'model', label: `${shortModel(e.model)} · step ${++m.step}`, state: 'done', t: e.t })
      pulse('model')
    }
  } else if (e.k === 'call') {
    if (m.seen.has(e.id)) return fx
    m.seen.add(e.id)
    visit(m, e.station, e.t)
    if (e.memory) m.memory.asked++
    const row = { station: e.station, label: e.label, state: 'running', t: e.t, id: e.id }
    m.running.set(e.id, { station: e.station, label: e.label, since: e.t, memory: e.memory, row })
    addRow(m, row)
    pulse(e.station, e.memory ? 'memory' : undefined)
  } else if (e.k === 'end') {
    const call = m.running.get(e.id)
    if (!call) return fx
    m.running.delete(e.id)
    call.row.state = e.error ? 'error' : 'done'
    call.row.ms = Math.max(0, e.t - call.row.t)
    if (e.error) m.errors[call.station] = (m.errors[call.station] ?? 0) + 1
    pulse(call.station, e.error ? 'error' : call.memory ? 'memory' : undefined, true)
  } else if (e.k === 'memory') {
    m.memory.unasked++
    visit(m, 'memory', e.t)
    addRow(m, { station: 'memory', label: `Added: ${e.label}`, state: 'done', t: e.t })
    pulse('memory', 'unasked', true)
  } else if (e.k === 'hook') {
    visit(m, 'hooks', e.t)
    if (e.blocked) m.errors.hooks = (m.errors.hooks ?? 0) + 1
    addRow(m, { station: 'hooks', label: e.label, state: e.blocked ? 'error' : 'done', t: e.t })
    pulse('hooks', e.blocked ? 'error' : undefined)
  } else if (e.k === 'compact') {
    visit(m, 'model', e.t)
    addRow(m, { station: 'model', label: 'Context compacted', state: 'switch', t: e.t })
    pulse('model')
  } else if (e.k === 'done') {
    if (m.seen.has(`done:${e.id}`)) return fx
    m.seen.add(`done:${e.id}`)
    settle(m)
    fx.push({ type: 'wave', kind: 'done' })
  }
  return fx
}

export const shortModel = (id) =>
  String(id)
    .replace(/^claude-/, '')
    .replace(/-\d{8}$/, '')
    .replace(/-(\d+)-(\d+)/, ' $1.$2')
    .replace(/-(\d+)/, ' $1')

/** Newest first, with finished calls in a row at one station folded into one. */
export function foldRows(rows, max = 30) {
  const out = []
  for (let i = rows.length - 1; i >= 0 && out.length < max; i--) {
    const row = rows[i]
    const last = out.at(-1)
    if (last && row.state === 'done' && last.state === 'done' && last.station === row.station) {
      last.more++
      if (row.ms !== undefined) last.ms = (last.ms ?? 0) + row.ms
    }
    else out.push({ ...row, more: 0 })
  }
  return out
}
