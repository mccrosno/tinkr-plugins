// Reads one OpenCode session from its database (<data>/opencode/opencode.db) and prints
// the same summary telemetry.mjs prints for Claude. Read only.
//
//   node opencode.mjs <sessionId>
//
// Needs a Node.js with node:sqlite (22.13 or newer). Not read here: cost, the git branch
// and subagent sessions.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

const data = join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'opencode', 'opencode.db')
const models = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'opencode', 'models.json')

const json = (text) => {
  try {
    return JSON.parse(text) ?? {}
  } catch {
    return {}
  }
}

/** The model's context window from OpenCode's own model list, if it has one. */
function windowOf(model) {
  try {
    return json(readFileSync(models, 'utf8'))[model?.providerID]?.models?.[model?.id]?.limit?.context ?? null
  } catch {
    return null
  }
}

/** `messages` and `parts` are the session's rows, oldest first. */
export function parse(messages, parts) {
  const out = { requests: [], tools: {}, compactions: [], turns: [], prompts: 0, effort: null, contextWindow: null }
  let model = null
  let turn = null
  for (const row of messages) {
    const m = json(row.data)
    if (row.type === 'user') {
      out.prompts++
      turn = { start: row.time_created, end: null, outcome: 'running', firstReplyMs: null }
      out.turns.push(turn)
    } else if (row.type === 'assistant') {
      if (m.model) model = m.model
      if (turn && turn.firstReplyMs === null && m.time?.firstToken) turn.firstReplyMs = m.time.firstToken - turn.start
      // A turn stopped or failed may get no 'idle' row.
      if (turn && m.error) {
        turn.end = m.time?.completed ?? row.time_created
        turn.outcome = m.error.type === 'aborted' ? 'aborted' : 'error'
      }
      const u = m.tokens
      if (!u) continue
      out.requests.push({
        t: row.time_created,
        model: m.model?.id ?? '',
        in: u.input ?? 0,
        w5: u.cache?.write ?? 0,
        w1: 0,
        r: u.cache?.read ?? 0,
        // OpenCode keeps reasoning apart from output; the deck's output includes it.
        out: (u.output ?? 0) + (u.reasoning ?? 0),
        think: u.reasoning ?? 0,
        fast: 0,
        side: 0,
      })
    } else if (row.type === 'idle' && turn) {
      turn.end = row.time_created
      turn.outcome = m.outcome === 'succeeded' ? 'success' : m.outcome === 'failed' ? 'error' : 'aborted'
      turn = null
    } else if (row.type === 'compaction') {
      const last = out.requests.at(-1)
      out.compactions.push({ at: out.requests.length, t: row.time_created, pre: last ? last.in + last.w5 + last.r : null })
    }
  }
  for (const row of parts) {
    if (row.type !== 'tool') continue
    const part = json(row.data)
    const tool = (out.tools[part.name ?? 'tool'] ??= { n: 0, err: 0 })
    tool.n++
    if (part.state?.status === 'error') tool.err++
  }
  out.turns = out.turns.slice(-20)
  out.contextWindow = windowOf(model)
  return out
}

async function main(id) {
  if (!id || !/^[\w-]+$/.test(id)) return { ok: false, reason: 'No OpenCode session id was given' }
  if (!existsSync(data)) return { ok: false, reason: `OpenCode's database wasn't found at ${data}` }
  let DatabaseSync
  try {
    ;({ DatabaseSync } = await import('node:sqlite'))
  } catch {
    return { ok: false, reason: `Reading OpenCode sessions needs Node.js 22.13 or newer (this is ${process.version})` }
  }
  const db = new DatabaseSync(data, { readOnly: true })
  try {
    const session = db.prepare('select directory, time_updated from session_v2 where id = ?').get(id)
    if (!session) return { ok: false, reason: `OpenCode session ${id} wasn't found` }
    const messages = db.prepare('select type, data, time_created from session_message where session_id = ? order by seq').all(id)
    const parts = db.prepare('select type, data from session_part where session_id = ?').all(id)
    return { ok: true, agent: 'opencode', sessionId: id, cwd: session.directory, project: null, branch: null, modified: session.time_updated, subagents: [], ...parse(messages, parts) }
  } finally {
    db.close()
  }
}

if (process.argv[1]?.endsWith('opencode.mjs')) process.stdout.write(JSON.stringify(await main(process.argv[2])))
