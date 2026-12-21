// Reads one Codex session log (~/.codex/sessions/<y>/<m>/<d>/rollout-<time>-<session id>.jsonl)
// and prints the same summary telemetry.mjs prints for Claude. Read only.
//
//   node codex.mjs <sessionId>
//
// The id is the one Tinkr's chat is bound to, which is also the end of the log's file name.
// Not in these logs, or not read here: cost (Codex prices aren't known to Flight Deck),
// the git branch and subagent details.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

const root = join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'sessions')

function find(dir, suffix) {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return null
  }
  // Newest folders first: a chat in use is usually a recent one.
  for (const entry of entries.sort((a, b) => b.name.localeCompare(a.name))) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      const found = find(path, suffix)
      if (found) return found
    } else if (entry.name.endsWith(suffix)) return path
  }
  return null
}

/** Items that are conversation rather than a tool being used. */
const NOT_TOOLS = new Set(['UserMessage', 'AgentMessage', 'Reasoning', 'ContextCompaction', 'EnteredReviewMode', 'ExitedReviewMode', 'Plan'])

const toolName = (item) =>
  item.type === 'CommandExecution'
    ? 'Command'
    : item.type === 'FileChange'
      ? 'File change'
      : item.type === 'McpToolCall'
        ? `${item.server}.${item.tool}`
        : item.type === 'Extension'
          ? String(item.kind)
          : String(item.type)

export function parse(text) {
  const out = {
    requests: [],
    tools: {},
    compactions: [],
    turns: [],
    prompts: 0,
    effort: null,
    cwd: null,
    contextWindow: null,
  }
  let model = ''
  let counted = -1
  const turns = new Map()
  const turnOf = (id) => {
    if (!turns.has(id)) turns.set(id, { start: 0, end: null, outcome: 'running', firstReplyMs: null })
    return turns.get(id)
  }

  for (const line of text.split('\n')) {
    if (!line) continue
    let e
    try {
      e = JSON.parse(line)
    } catch {
      continue // a line still being written
    }
    const p = e.payload || {}
    const t = Date.parse(e.timestamp) || 0
    if (e.type === 'session_meta') out.cwd = p.cwd ?? out.cwd
    else if (e.type === 'turn_context') {
      model = p.model ?? model
      out.effort = p.effort ?? out.effort
      out.cwd = p.cwd ?? out.cwd
    } else if (e.type === 'compacted') {
      out.compactions.push({ at: out.requests.length, t, pre: out.requests.length ? out.lastInput : null })
    } else if (e.type !== 'event_msg') continue
    else if (p.type === 'token_count' && p.info?.last_token_usage) {
      out.contextWindow = p.info.model_context_window ?? out.contextWindow
      // The same count is written again when only the rate limits changed.
      const total = p.info.total_token_usage?.total_tokens
      if (total !== undefined && total === counted) continue
      counted = total
      const u = p.info.last_token_usage
      const cached = u.cached_input_tokens ?? 0
      const written = u.cache_write_input_tokens ?? 0
      out.lastInput = u.input_tokens ?? 0
      out.requests.push({
        t,
        model,
        // Codex counts cached input inside input_tokens; the deck wants them apart.
        in: Math.max(0, (u.input_tokens ?? 0) - cached - written),
        w5: written,
        w1: 0,
        r: cached,
        out: u.output_tokens ?? 0,
        think: u.reasoning_output_tokens ?? 0,
        fast: 0,
        side: 0,
      })
    } else if (p.type === 'item_completed' && p.item) {
      if (p.item.type === 'UserMessage') out.prompts++
      if (NOT_TOOLS.has(p.item.type)) continue
      const tool = (out.tools[toolName(p.item)] ??= { n: 0, err: 0 })
      tool.n++
      if (p.item.status === 'failed' || p.item.status === 'declined') tool.err++
    } else if (p.type === 'task_started') turnOf(p.turn_id).start = t
    else if (p.type === 'task_complete' || p.type === 'turn_aborted') {
      const turn = turnOf(p.turn_id)
      turn.end = t
      turn.outcome = p.type === 'turn_aborted' ? 'aborted' : 'success'
      if (p.duration_ms != null && !turn.start) turn.start = t - p.duration_ms
      turn.firstReplyMs = p.time_to_first_token_ms ?? null
    }
  }
  delete out.lastInput
  out.turns = [...turns.values()].filter((t) => t.start).slice(-20)
  return out
}

function main(id) {
  if (!id || !/^[\w-]+$/.test(id)) return { ok: false, reason: 'No Codex session id was given' }
  const file = find(root, `-${id}.jsonl`)
  if (!file) return { ok: false, reason: `Codex session ${id} wasn't found in ${root}` }
  return { ok: true, agent: 'codex', sessionId: id, project: null, branch: null, modified: statSync(file).mtimeMs, subagents: [], ...parse(readFileSync(file, 'utf8')) }
}

if (process.argv[1]?.endsWith('codex.mjs')) process.stdout.write(JSON.stringify(main(process.argv[2])))
