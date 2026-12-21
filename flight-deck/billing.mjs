// Totals the tokens every Claude Code chat on this machine used since a moment in time, per
// chat (subagents counted with their chat), so the Flight Deck can split the account's credits
// movement between chats that ran at the same time. Read only: it never writes anything.
//
//   node billing.mjs <sinceMs>
//
// Prints { ok, sessions: { <sessionId>: [ { model, fast, in, w5, w1, r, out } ] } }, one entry
// per model and speed. Pricing is data.js's job, so the rates live in one place.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { homedir } from 'node:os'

const since = Number(process.argv[2])
if (!Number.isFinite(since) || since <= 0) {
  process.stdout.write(JSON.stringify({ ok: false, reason: 'Needs a start time in milliseconds' }))
  process.exit(0)
}

const projectsDir = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects')

/** message id -> one request, so the lines of one reply count once. */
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
      if (statSync(file).mtimeMs < since) continue
    } catch {
      continue
    }
    // <project>/<session>.jsonl, or <project>/<session>/subagents/<agent>.jsonl for a subagent.
    const parts = relative(projectsDir, file).split(sep)
    readTranscript(file, parts.length > 2 ? parts[1] : parts.at(-1).slice(0, -6))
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
    const key = m.id || e.requestId || e.uuid
    const prev = requests.get(key)
    // A reply's lines are written one per content block with the same usage: keep the last,
    // timed by the first.
    const time = prev?.t ?? t
    const u = m.usage
    const cc = u.cache_creation || {}
    const w1 = cc.ephemeral_1h_input_tokens ?? 0
    requests.set(key, {
      t: time,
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

const sessions = {}
for (const r of requests.values()) {
  if (r.t < since) continue
  const list = (sessions[r.session] ??= [])
  let row = list.find((x) => x.model === r.model && x.fast === r.fast)
  if (!row) list.push((row = { model: r.model, fast: r.fast, in: 0, w5: 0, w1: 0, r: 0, out: 0 }))
  for (const k of ['in', 'w5', 'w1', 'r', 'out']) row[k] += r[k]
}
process.stdout.write(JSON.stringify({ ok: true, sessions }))
