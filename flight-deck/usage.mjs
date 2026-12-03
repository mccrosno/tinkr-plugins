// Usage measured from Claude Code's transcripts, for the Flight Deck panel's Plan usage
// card. Read only: it never writes anything.
//
//   node usage.mjs [sessionResetMs] [weeklyResetMs]
//
// Sums every Claude Code transcript on this machine (subagents included) per window and per
// model. The plan's limits themselves come from Tinkr (api.usage); their reset times are
// passed in so the windows here line up with the real ones.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { homedir } from 'node:os'

const HOUR = 3_600_000
const SESSION_MS = 5 * HOUR
const WEEK_MS = 7 * 24 * HOUR
const now = Date.now()

const configDir = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude')
const projectsDir = join(configDir, 'projects')

/** A reset time in ms from the command line, or null. */
const arg = (i) => {
  const n = Number(process.argv[i])
  return Number.isFinite(n) && n > 0 ? n : null
}
const sessionReset = arg(2)
const weeklyReset = arg(3)

// ---------------------------------------------------------------- windows

// The weekly window is fixed: once a reset has passed, the next one is a week later.
let week
if (weeklyReset) {
  let reset = weeklyReset
  while (reset <= now) reset += WEEK_MS
  week = { start: reset - WEEK_MS, end: reset, source: 'plan' }
} else {
  week = { start: now - WEEK_MS, end: null, source: 'rolling' }
}
const day = { start: now - 24 * HOUR, end: null, source: 'rolling' }
const scanFrom = Math.min(week.start, day.start)

// ---------------------------------------------------------------- transcripts

/** message id -> { t, session, model, fast, in, w5, w1, r, out } */
const requests = new Map()

function walk(dir) {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const ent of entries) {
    const file = join(dir, ent.name)
    if (ent.isDirectory()) {
      walk(file)
      continue
    }
    if (!ent.name.endsWith('.jsonl')) continue
    try {
      if (statSync(file).mtimeMs < scanFrom) continue
    } catch {
      continue
    }
    // <project>/<session>.jsonl, or <project>/<session>/subagents/<agent>.jsonl for a subagent.
    const parts = relative(projectsDir, file).split(sep)
    const session = parts.length > 2 ? parts[1] : parts.at(-1).slice(0, -6)
    readTranscript(file, session)
  }
}

function readTranscript(file, session) {
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    return
  }
  for (const line of text.split('\n')) {
    // Cheap filter first: most lines are tool results and prompts.
    if (!line.includes('"usage"') || !line.includes('"assistant"')) continue
    let e
    try {
      e = JSON.parse(line)
    } catch {
      continue
    }
    const m = e.message
    if (e.type !== 'assistant' || !m?.usage || !m.model || m.model === '<synthetic>') continue
    const t = Date.parse(e.timestamp) || 0
    if (t < scanFrom) continue
    const key = m.id || e.requestId || e.uuid
    const u = m.usage
    const cc = u.cache_creation || {}
    const w1 = cc.ephemeral_1h_input_tokens ?? 0
    const prev = requests.get(key)
    // Each content block is its own line with the same usage: keep the last, timed by the first.
    requests.set(key, {
      t: prev?.t ?? t,
      session,
      model: m.model,
      fast: u.speed === 'fast' ? 1 : 0,
      in: u.input_tokens ?? 0,
      w5: cc.ephemeral_5m_input_tokens ?? Math.max(0, (u.cache_creation_input_tokens ?? 0) - w1),
      w1,
      r: u.cache_read_input_tokens ?? 0,
      out: u.output_tokens ?? 0,
    })
  }
}

walk(projectsDir)
const all = [...requests.values()].sort((a, b) => a.t - b.t)

// The 5-hour window: from the plan reading while it's current. Otherwise estimated the way
// the limit works: a window opens with the first request after the last one closed.
let session
if (sessionReset && sessionReset > now) {
  session = { start: sessionReset - SESSION_MS, end: sessionReset, source: 'plan' }
} else {
  let start = null
  let end = sessionReset ?? 0
  for (const r of all) {
    if (r.t >= end) {
      start = r.t
      end = r.t + SESSION_MS
    }
  }
  session = start != null && end > now ? { start, end, source: 'estimate' } : { start: null, end: null, source: 'idle' }
}

/** Sum the requests in [start, now] per model. */
function measure(w) {
  const out = { ...w, requests: 0, sessions: 0, models: [] }
  if (w.start == null) return out
  const sessions = new Set()
  const byModel = new Map()
  for (const r of all) {
    if (r.t < w.start) continue
    out.requests++
    sessions.add(r.session)
    const key = `${r.model}|${r.fast}`
    const s = byModel.get(key) ?? { model: r.model, fast: r.fast, n: 0, in: 0, w5: 0, w1: 0, r: 0, out: 0 }
    s.n++
    s.in += r.in
    s.w5 += r.w5
    s.w1 += r.w1
    s.r += r.r
    s.out += r.out
    byModel.set(key, s)
  }
  out.sessions = sessions.size
  out.models = [...byModel.values()]
  return out
}

process.stdout.write(
  JSON.stringify({
    ok: true,
    now,
    windows: { session: measure(session), day: measure(day), week: measure(week) },
  }),
)
