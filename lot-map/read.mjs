// Reads what's new in Tinkr's Claude Code session transcript and prints it as short events
// for the Lot Map panel. Read only: it never writes anything.
//
//   node read.mjs        stdin: {"file": path|null, "offset": bytes, "session": id|"", "all": bool}
//
// Only short names leave this script: a file's last two path parts, a web address's host,
// a command's description or program name. Never prompts, replies, file contents or
// command lines.

import { readdirSync, statSync, openSync, readSync, closeSync, readFileSync } from 'node:fs'
import { join, basename, dirname } from 'node:path'
import { homedir } from 'node:os'

const root = join(homedir(), '.claude', 'projects')
/** A followed session is kept while it was written this recently. */
const KEEP_MS = 20000
/** A subagent that hasn't written for this long is no longer counted as running. */
const SUBAGENT_QUIET_MS = 60000

const list = (dir) => {
  try {
    return readdirSync(dir)
  } catch {
    return []
  }
}
const stat = (file) => {
  try {
    return statSync(file)
  } catch {
    return null
  }
}

/** The bytes of `file` from `start` to its end. */
function readFrom(file, start, size) {
  const buffer = Buffer.alloc(Math.max(0, size - start))
  const fd = openSync(file, 'r')
  try {
    const read = readSync(fd, buffer, 0, buffer.length, start)
    return buffer.subarray(0, read)
  } finally {
    closeSync(fd)
  }
}

/** Whether the app (not a terminal or another program) is writing this session. */
function fromTinkr(file, size) {
  return readFrom(file, Math.max(0, size - 65536), size).includes('"entrypoint":"sdk-ts"')
}

function chooseSession({ file, session, all }) {
  if (session) {
    for (const project of list(root)) {
      const wanted = join(root, project, `${session}.jsonl`)
      if (stat(wanted)) return wanted
    }
    return null
  }
  const current = file ? stat(file) : null
  // A replay is of the session on the map, however long ago it was written.
  if (current && (all || Date.now() - current.mtimeMs < KEEP_MS)) return file
  const found = []
  for (const project of list(root)) {
    const dir = join(root, project)
    for (const name of list(dir)) {
      if (!name.endsWith('.jsonl')) continue
      const full = join(dir, name)
      const s = stat(full)
      if (s) found.push({ full, mtime: s.mtimeMs, size: s.size })
    }
  }
  found.sort((a, b) => b.mtime - a.mtime)
  const tinkr = found.slice(0, 8).find((f) => fromTinkr(f.full, f.size))
  return (tinkr ?? found[0])?.full ?? null
}

// ---------------------------------------------------------------- naming a call

const clip = (text, max = 60) => {
  const line = String(text ?? '').split('\n')[0].trim()
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}
const shortPath = (path) => String(path ?? '').split(/[\\/]/).filter(Boolean).slice(-2).join('/')
const host = (url) => {
  try {
    return new URL(url).host
  } catch {
    return 'web'
  }
}
const isMemory = (path) => /[\\/]\.claude[\\/]projects[\\/][^\\/]+[\\/]memory([\\/]|$)/.test(String(path ?? ''))

const FILE_PROGRAMS = new Set(
  'cat head tail grep rg sed awk mv cp rm mkdir touch ls find tee wc diff get-content select-string set-content get-childitem remove-item copy-item move-item new-item'.split(' '),
)
const NETWORK_PROGRAMS = new Set('curl wget gh ssh scp rsync ping az invoke-webrequest invoke-restmethod iwr irm'.split(' '))
const NETWORK_PAIRS = /^(git (push|pull|fetch|clone)|(npm|pnpm|yarn|bun|pip) (install|i|add|ci)|docker (pull|push)|dotnet restore)\b/

/** Which station a command line belongs to, and the program it starts with. */
function readCommand(command) {
  // The first thing it does, past any `cd` and variable assignments.
  const parts = String(command ?? '')
    .split(/&&|\|\||;|\n|\|/)
    .map((p) => p.trim().replace(/^(\w+=\S+\s+)+/, ''))
    .filter(Boolean)
  const first = parts.find((p) => !/^(cd|set-location|export)\b/i.test(p)) ?? parts[0] ?? ''
  const words = first.split(/\s+/)
  const program = (words[0] ?? '').replace(/^.*[\\/]/, '').toLowerCase()
  let station = 'shell'
  if (NETWORK_PROGRAMS.has(program) || NETWORK_PAIRS.test(first.toLowerCase())) station = 'network'
  else if (FILE_PROGRAMS.has(program)) station = 'files'
  return { station, program: /^[\w.-]{1,24}$/.test(program) ? program : 'command' }
}

/** One tool call as { station, label, memory? }. */
function nameCall(name, input = {}) {
  const path = input.file_path ?? input.notebook_path ?? input.path
  if (['Read', 'Write', 'Edit', 'NotebookEdit', 'Grep', 'Glob', 'LSP'].includes(name)) {
    const label = path ? `${name} ${shortPath(path)}` : name
    return isMemory(path) ? { station: 'memory', label, memory: true } : { station: 'files', label }
  }
  if (name === 'Bash' || name === 'PowerShell' || name === 'Monitor') {
    const { station, program } = readCommand(input.command)
    const label = clip(input.description) || program
    if (isMemory(input.command)) return { station: 'memory', label, memory: true }
    return { station, label }
  }
  if (name === 'WebFetch') return { station: 'network', label: `Fetch ${host(input.url)}` }
  if (name === 'WebSearch') return { station: 'network', label: 'Web search' }
  if (name === 'Agent' || name === 'Task') return { station: 'agents', label: clip(input.description) || 'Subagent' }
  if (/^(SendMessage|TaskStop|TaskOutput|ListAgents|Workflow|Cron|ScheduleWakeup|RemoteTrigger)/.test(name))
    return { station: 'agents', label: name }
  if (name === 'Skill') return { station: 'skills', label: `Skill ${clip(input.skill, 40)}` }
  if (name === 'ToolSearch') return { station: 'skills', label: 'Loading tools' }
  if (/^(AskUserQuestion|TodoWrite|TaskCreate|TaskUpdate|TaskList|TaskGet|EnterPlanMode|ExitPlanMode|SendUserFile|PushNotification)$/.test(name))
    return { station: 'you', label: name === 'AskUserQuestion' ? 'Question for you' : name }
  const mcp = /^mcp__(.+?)__(.+)$/.exec(name)
  if (mcp) {
    const [, server, tool] = mcp
    const label = `${server.replace(/^claude_ai_/, '')}: ${tool}`
    if (/browser|chrome|playwright/i.test(server)) return { station: 'browser', label }
    if (/memory/i.test(server)) return { station: 'memory', label, memory: true }
    return { station: 'network', label }
  }
  return { station: 'skills', label: name }
}

// ---------------------------------------------------------------- transcript lines

function eventsFrom(entry, out) {
  if (entry.isSidechain) return
  const t = Date.parse(entry.timestamp) || Date.now()
  if (entry.type === 'assistant') {
    const m = entry.message ?? {}
    if (m.model === '<synthetic>') return
    const u = m.usage
    if (u) {
      const context =
        (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.output_tokens ?? 0)
      out.push({ k: 'model', id: m.id ?? entry.uuid, model: m.model ?? '', context, t })
    }
    for (const block of m.content ?? []) {
      if (block.type !== 'tool_use' || block.name === 'SubagentHandback') continue
      out.push({ k: 'call', id: block.id, t, tool: block.name, ...nameCall(block.name, block.input) })
    }
    if (m.stop_reason === 'end_turn') out.push({ k: 'done', id: m.id ?? entry.uuid, t })
  } else if (entry.type === 'user') {
    const content = entry.message?.content
    if (Array.isArray(content)) {
      for (const block of content) {
        if (block.type === 'tool_result') out.push({ k: 'end', id: block.tool_use_id, error: !!block.is_error, t })
      }
    }
    const fromHuman =
      !entry.isMeta &&
      !entry.isCompactSummary &&
      (typeof content === 'string' || (Array.isArray(content) && content.some((b) => b.type === 'text')))
    if (fromHuman) out.push({ k: 'prompt', t })
  } else if (entry.type === 'system') {
    if (entry.subtype === 'compact_boundary') out.push({ k: 'compact', t })
  } else if (entry.type === 'attachment') {
    const a = entry.attachment ?? {}
    // A message sent while Claude is working is recorded as queued, not as a user line.
    if (a.type === 'queued_command' && a.commandMode === 'prompt' && a.origin?.kind === 'human') out.push({ k: 'prompt', midTurn: true, t })
    else if (a.type === 'nested_memory') out.push({ k: 'memory', label: shortPath(a.path), t })
    else if (/^hook_(additional_context|blocking_error|non_blocking_error|permission_decision|stopped_continuation)$/.test(a.type)) {
      // A hook that allowed something without a word isn't worth a pulse.
      if (a.type === 'hook_permission_decision' && a.decision === 'allow') return
      const blocked = a.type !== 'hook_additional_context'
      out.push({ k: 'hook', label: clip(a.hookName, 40) || 'Hook', blocked, t })
    }
  }
}

/** Subagents write transcripts of their own beside the session's. */
function runningSubagents(file) {
  const dir = join(dirname(file), basename(file, '.jsonl'), 'subagents')
  let running = 0
  for (const name of list(dir)) {
    if (!name.endsWith('.jsonl')) continue
    const full = join(dir, name)
    const s = stat(full)
    if (!s || Date.now() - s.mtimeMs > SUBAGENT_QUIET_MS) continue
    const tail = readFrom(full, Math.max(0, s.size - 65536), s.size).toString('utf8').trimEnd()
    const last = tail.slice(tail.lastIndexOf('\n') + 1)
    if (!last.includes('"stop_reason":"end_turn"') && !last.includes('"SubagentHandback"')) running++
  }
  return running
}

// ---------------------------------------------------------------- main

let asked = {}
try {
  asked = JSON.parse(readFileSync(0, 'utf8') || '{}')
} catch {
  // No state yet.
}
const session = /^[\w-]+$/.test(asked.session ?? '') ? asked.session : ''
const all = asked.all === true
const file = chooseSession({ file: asked.file, session, all })

if (!file) {
  process.stdout.write(JSON.stringify({ ok: false, reason: 'No Claude Code session was found yet.' }))
} else {
  const { size } = stat(file)
  // Start over for another session, or if the file was rewritten.
  const fresh = file !== asked.file || !(asked.offset >= 0) || asked.offset > size
  const start = fresh ? 0 : asked.offset
  const bytes = readFrom(file, start, size)
  // Leave a line that's still being written for next time.
  const end = bytes.lastIndexOf(10) + 1
  const events = []
  for (const line of bytes.subarray(0, end).toString('utf8').split('\n')) {
    if (!line) continue
    try {
      eventsFrom(JSON.parse(line), events)
    } catch {
      // Not a line we understand.
    }
  }
  process.stdout.write(
    JSON.stringify({
      ok: true,
      file,
      offset: start + end,
      fresh,
      // A long history is only needed for its tail, except to replay it.
      events: all ? events : events.slice(-1500),
      subagents: runningSubagents(file),
    }),
  )
}
