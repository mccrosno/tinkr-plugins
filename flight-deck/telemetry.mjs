// Reads the newest Claude Code session transcript (~/.claude/projects/<project>/<session>.jsonl)
// and prints a JSON summary for the Flight Deck panel. Read only: it never writes anything.
//
//   node telemetry.mjs [sessionId]
//
// With a session id it reads that session; otherwise the most recently written one.

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

const root = join(homedir(), '.claude', 'projects')

function newestSession(wanted) {
  let best = null
  for (const project of safeDir(root)) {
    const dir = join(root, project)
    for (const name of safeDir(dir)) {
      if (!name.endsWith('.jsonl')) continue
      if (wanted && name !== `${wanted}.jsonl`) continue
      const file = join(dir, name)
      let mtime = 0
      try {
        mtime = statSync(file).mtimeMs
      } catch {
        continue
      }
      if (!best || mtime > best.mtime) best = { file, dir, project, id: name.slice(0, -6), mtime }
    }
  }
  return best
}

function safeDir(dir) {
  try {
    return readdirSync(dir)
  } catch {
    return []
  }
}

function lines(file) {
  const out = []
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line) continue
    try {
      out.push(JSON.parse(line))
    } catch {
      // A line still being written: skip it.
    }
  }
  return out
}

/** One request's usage, as compact numbers. */
function usageOf(entry) {
  const u = entry.message.usage
  const cc = u.cache_creation || {}
  const write1h = cc.ephemeral_1h_input_tokens ?? 0
  const write5m = cc.ephemeral_5m_input_tokens ?? Math.max(0, (u.cache_creation_input_tokens ?? 0) - write1h)
  return {
    t: Date.parse(entry.timestamp) || 0,
    model: entry.message.model || '',
    in: u.input_tokens ?? 0,
    w5: write5m,
    w1: write1h,
    r: u.cache_read_input_tokens ?? 0,
    out: u.output_tokens ?? 0,
    think: u.output_tokens_details?.thinking_tokens ?? 0,
    fast: u.speed === 'fast' ? 1 : 0,
  }
}

/** Parse one transcript: requests (deduplicated by message id), tools, compactions, prompts. */
function parse(file) {
  const seen = new Map()
  const toolNames = new Map() // tool_use id -> name
  const tools = {}
  const compactions = []
  const prompts = new Set()
  let effort = null
  let title = null
  let renamed = null
  let cwd = null
  let branch = null
  let firstT = 0
  let lastT = 0
  let lastStop = null
  let handedBack = false
  const open = new Set() // tool_use ids still waiting for a result

  for (const e of lines(file)) {
    const t = Date.parse(e.timestamp) || 0
    if (t) {
      if (!firstT) firstT = t
      lastT = t
    }
    if (e.cwd) cwd = e.cwd
    if (e.type === 'ai-title') title = e.aiTitle
    if (e.type === 'custom-title') renamed = e.customTitle
    if (e.gitBranch) branch = e.gitBranch
    if (e.type === 'assistant' && e.message?.usage) {
      if (e.effort) effort = e.effort
      const key = e.message.id || e.requestId || e.uuid
      // Each content block is written as its own line with the same usage: keep the last.
      const prev = seen.get(key)
      const req = usageOf(e)
      req.side = e.isSidechain ? 1 : 0
      if (prev) req.t = prev.t
      // Claude Code's placeholder replies (an interrupt, an error) used no tokens: counted,
      // they would plot as the context emptying.
      if (req.model !== '<synthetic>') seen.set(key, req)
      if (e.message.stop_reason) lastStop = e.message.stop_reason
      for (const block of e.message.content || []) {
        // A subagent ends by handing its report back; that call isn't real work.
        if (block.type === 'tool_use' && block.name === 'SubagentHandback') {
          handedBack = true
          continue
        }
        if (block.type === 'tool_use' && block.id && !toolNames.has(block.id)) {
          toolNames.set(block.id, block.name)
          open.add(block.id)
          const t = (tools[block.name] ??= { n: 0, err: 0 })
          t.n++
        }
      }
    } else if (e.type === 'user') {
      const content = e.message?.content
      if (Array.isArray(content)) {
        for (const block of content) {
          if (block.type === 'tool_result') open.delete(block.tool_use_id)
          if (block.type === 'tool_result' && block.is_error) {
            const name = toolNames.get(block.tool_use_id)
            if (name && tools[name]) tools[name].err++
          }
        }
      }
      const fromHuman =
        !e.isMeta &&
        !e.isSidechain &&
        (typeof content === 'string' || (Array.isArray(content) && content.some((b) => b.type === 'text')))
      if (fromHuman) prompts.add(e.promptId || e.uuid)
    } else if (e.type === 'system' && e.subtype === 'compact_boundary') {
      compactions.push({ at: seen.size, t: Date.parse(e.timestamp) || 0, pre: e.compactMetadata?.preTokens ?? null })
    }
  }
  return {
    requests: [...seen.values()],
    tools,
    compactions,
    prompts: prompts.size,
    effort,
    title: renamed || title,
    cwd,
    branch,
    firstT,
    lastT,
    // Finished: the last reply ended the turn and no tool call is left waiting.
    finished: handedBack || (lastStop === 'end_turn' && open.size === 0),
  }
}

const wanted = process.argv[2] && /^[\w-]+$/.test(process.argv[2]) ? process.argv[2] : null
const session = newestSession(wanted)
if (!session) {
  const reason = wanted ? `Session ${wanted} wasn't found in ${root}` : `No Claude Code transcripts found in ${root}`
  process.stdout.write(JSON.stringify({ ok: false, reason }))
  process.exit(0)
}

const main = parse(session.file)

// Subagents write transcripts of their own beside the session's.
const subDir = join(session.dir, session.id, 'subagents')
const subagents = []
if (existsSync(subDir)) {
  for (const name of safeDir(subDir)) {
    if (!name.endsWith('.jsonl')) continue
    const file = join(subDir, name)
    const id = name.slice(0, -6)
    const sub = parse(file)
    // Claude Code keeps the agent's type, description and model beside its transcript.
    let meta = {}
    try {
      meta = JSON.parse(readFileSync(join(subDir, `${id}.meta.json`), 'utf8'))
    } catch {
      // Older Claude Code versions don't write one.
    }
    let mtime = sub.lastT
    try {
      mtime = statSync(file).mtimeMs
    } catch {}
    subagents.push({
      id,
      type: typeof meta.agentType === 'string' ? meta.agentType : null,
      description: typeof meta.description === 'string' ? meta.description : null,
      model: typeof meta.model === 'string' ? meta.model : null,
      background: meta.requestShape === 'background',
      start: sub.firstT,
      end: sub.lastT,
      modified: mtime,
      finished: sub.finished,
      requests: sub.requests,
      tools: sub.tools,
    })
  }
}
subagents.sort((a, b) => a.start - b.start)

// The user's auto-compact windows (Claude Code's modelSettings.<model>.autoCompactWindow,
// or a top-level autoCompactWindow), from user, then project, then local settings.
// Tinkr's own "Autocompact size" beats them all: Tinkr passes it to every chat it runs.
function compactSettings(cwd) {
  const files = [join(homedir(), '.claude', 'settings.json')]
  if (cwd) files.push(join(cwd, '.claude', 'settings.json'), join(cwd, '.claude', 'settings.local.json'))
  const out = { window: null, models: {}, enabled: true }
  for (const file of files) {
    let j
    try {
      j = JSON.parse(readFileSync(file, 'utf8'))
    } catch {
      continue
    }
    if (Number(j.autoCompactWindow) > 0) out.window = Number(j.autoCompactWindow)
    if (j.autoCompactEnabled === false) out.enabled = false
    else if (j.autoCompactEnabled === true) out.enabled = true
    for (const [model, m] of Object.entries(j.modelSettings ?? {})) {
      if (Number(m?.autoCompactWindow) > 0) out.models[model] = Number(m.autoCompactWindow)
    }
  }
  try {
    const tinkr = JSON.parse(readFileSync(join(homedir(), '.config', 'tinkr', 'settings.json'), 'utf8'))
    const size = Number(tinkr.app?.['chat.autoCompactWindow'])
    if (size > 0) Object.assign(out, { window: size, models: {} })
  } catch {
    // Not run from Tinkr, or its settings can't be read.
  }
  return out
}

process.stdout.write(
  JSON.stringify({
    ok: true,
    compact: compactSettings(main.cwd),
    sessionId: session.id,
    project: session.project,
    cwd: main.cwd,
    branch: main.branch,
    modified: session.mtime,
    effort: main.effort,
    title: main.title,
    prompts: main.prompts,
    requests: main.requests,
    tools: main.tools,
    compactions: main.compactions,
    subagents,
  }),
)
