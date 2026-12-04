// Reads one Grok session folder (~/.grok/sessions/<folder>/<session id>/) and prints the
// same summary telemetry.mjs prints for Claude. Read only.
//
//   node grok.mjs <sessionId>
//
// Grok records usage per turn, not per model request, so each entry in `requests` is a
// turn and `perTurn` is set. Not read here: cost, the git branch and subagents.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

const root = join(process.env.GROK_HOME || join(homedir(), '.grok'), 'sessions')

const json = (text) => {
  try {
    return JSON.parse(text) ?? {}
  } catch {
    return {} // missing, or a line still being written
  }
}

function read(path) {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return ''
  }
}

const lines = (text) => text.split('\n').filter(Boolean).map(json)

function find(id) {
  let folders
  try {
    folders = readdirSync(root, { withFileTypes: true })
  } catch {
    return null
  }
  for (const folder of folders) {
    if (!folder.isDirectory()) continue
    const path = join(root, folder.name, id)
    try {
      if (statSync(path).isDirectory()) return path
    } catch {}
  }
  return null
}

/** `files` holds the text of the session's files, '' for one that isn't there. */
export function parse(files) {
  const usage = json(files.usage)
  const signals = json(files.signals)
  const summary = json(files.summary)
  const out = { requests: [], tools: {}, compactions: [], turns: [], prompts: 0, effort: null, perTurn: true }

  for (const u of usage.turns ?? []) {
    const cached = u.cachedReadTokens ?? 0
    const written = u.cacheCreationTokens ?? 0
    out.requests.push({
      t: Date.parse(u.endedAt) || 0,
      model: u.primaryModelId ?? summary.current_model_id ?? '',
      // Grok counts cached input inside inputTokens; the deck wants them apart.
      in: Math.max(0, (u.inputTokens ?? 0) - cached - written),
      w5: written,
      w1: 0,
      r: cached,
      out: u.outputTokens ?? 0,
      think: u.reasoningTokens ?? 0,
      fast: 0,
      side: 0,
    })
  }

  let turn = null
  for (const e of lines(files.events)) {
    const t = Date.parse(e.ts) || 0
    if (e.type === 'turn_started') {
      out.prompts++
      turn = { start: t, end: null, outcome: 'running', firstReplyMs: null }
      out.turns.push(turn)
    } else if (e.type === 'first_token' && turn) turn.firstReplyMs ??= t - turn.start
    else if (e.type === 'turn_ended' && turn) {
      turn.end = t
      turn.outcome = e.outcome === 'completed' ? 'success' : e.outcome === 'error' ? 'error' : 'aborted'
      turn = null
    } else if (e.type === 'tool_completed') {
      const tool = (out.tools[e.tool_name ?? 'tool'] ??= { n: 0, err: 0 })
      tool.n++
      if (e.outcome !== 'success') tool.err++
    }
  }
  out.turns = out.turns.slice(-20)

  // How full the context is now: signals.json where Grok writes it, else the running
  // total on the latest update.
  const totals = files.updates.match(/"totalTokens":\d+(?=[^{}]*"eventId")/g)
  out.context = signals.contextTokensUsed ?? (totals ? Number(totals.at(-1).split(':')[1]) : null)
  out.contextWindow = signals.contextWindowTokens ?? null
  return out
}

function main(id) {
  if (!id || !/^[\w-]+$/.test(id)) return { ok: false, reason: 'No Grok session id was given' }
  const dir = find(id)
  if (!dir) return { ok: false, reason: `Grok session ${id} wasn't found in ${root}` }
  const files = {
    usage: read(join(dir, 'usage.json')),
    signals: read(join(dir, 'signals.json')),
    summary: read(join(dir, 'summary.json')),
    events: read(join(dir, 'events.jsonl')),
    updates: read(join(dir, 'updates.jsonl')),
  }
  const cwd = json(files.summary).info?.cwd ?? null
  return { ok: true, agent: 'grok', sessionId: id, cwd, project: null, branch: null, modified: statSync(dir).mtimeMs, subagents: [], ...parse(files) }
}

if (process.argv[1]?.endsWith('grok.mjs')) process.stdout.write(JSON.stringify(main(process.argv[2])))
