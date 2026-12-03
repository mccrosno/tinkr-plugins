// Checks that each kind of activity reaches the right station: a made-up transcript goes
// through read.mjs (as the panel runs it) and then through model.js.
//
//   node lot-map-dev/test.mjs

import { mkdtempSync, mkdirSync, writeFileSync, appendFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { emptyModel, apply, strength, freshness, STATIONS } from '../lot-map/model.js'
import { createReplay, paceFor, SPEEDS } from '../lot-map/replay.js'
import { emptyConfig, nodes, route, addNode, removeNode, MAX_NODES } from '../lot-map/stations.js'
import { describe } from '../lot-map/details.js'

const reader = fileURLToPath(new URL('../lot-map/read.mjs', import.meta.url))
// read.mjs looks under the home folder, so give it one of its own.
const home = mkdtempSync(join(tmpdir(), 'lot-map-test-'))
const project = join(home, '.claude', 'projects', 'test')
mkdirSync(project, { recursive: true })
const transcript = join(project, 'abc.jsonl')

let failed = 0
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) failed++
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${ok ? '' : `\n      got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`}`)
}

function read(cursor = {}) {
  const run = spawnSync(process.execPath, [reader], {
    input: JSON.stringify({ ...cursor, session: 'abc' }),
    env: { ...process.env, HOME: home, USERPROFILE: home },
    encoding: 'utf8',
  })
  if (run.status !== 0) throw new Error(run.stderr)
  return JSON.parse(run.stdout)
}

const timestamp = new Date().toISOString()
const line = (entry) => `${JSON.stringify({ timestamp, ...entry })}\n`
let n = 0
const call = (name, input, id = `call${++n}`) =>
  line({ type: 'assistant', message: { id: `m-${id}`, model: 'claude-sonnet-5-5', usage: { input_tokens: 1 }, content: [{ type: 'tool_use', id, name, input }] } })
const result = (id, error = false) =>
  line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: error }] } })

// ---- which station each call goes to
const memory = 'C:\\Users\\x\\.claude\\projects\\p\\memory\\MEMORY.md'
const cases = [
  ['Read a file', 'Read', { file_path: 'C:\\repo\\src\\app.js' }, 'files'],
  ['Edit a file', 'Edit', { file_path: '/repo/src/app.js' }, 'files'],
  ['grep in a shell', 'Bash', { command: 'cd /repo && grep -n x a.js' }, 'files'],
  ['PowerShell Get-Content', 'PowerShell', { command: 'Get-Content a.txt' }, 'files'],
  ['run a program', 'Bash', { command: 'node --version' }, 'shell'],
  ['git status stays in Shell', 'Bash', { command: 'git status' }, 'shell'],
  ['git push', 'Bash', { command: 'git push origin main' }, 'network'],
  ['curl', 'Bash', { command: 'curl -sI https://example.com' }, 'network'],
  ['npm install', 'Bash', { command: 'npm install left-pad' }, 'network'],
  ['web fetch', 'WebFetch', { url: 'https://example.com/a?token=secret' }, 'network'],
  ['web search', 'WebSearch', { query: 'secret words' }, 'network'],
  ['MCP tool', 'mcp__tinkr__list_panels', {}, 'network'],
  ['browser MCP tool', 'mcp__Claude_Browser__navigate', { url: 'x' }, 'browser'],
  ['memory file', 'Read', { file_path: memory }, 'memory'],
  ['memory MCP server', 'mcp__my-memory__search', {}, 'memory'],
  ['subagent', 'Agent', { description: 'Look around' }, 'agents'],
  ['list agents', 'ListAgents', {}, 'agents'],
  ['skill', 'Skill', { skill: 'tinkr-plugin' }, 'skills'],
  ['tool search', 'ToolSearch', { query: 'x' }, 'skills'],
  ['question for you', 'AskUserQuestion', { questions: [] }, 'you'],
]
writeFileSync(transcript, cases.map(([, name, input]) => call(name, input)).join(''))
let data = read()
const calls = data.events.filter((e) => e.k === 'call')
cases.forEach(([what, , , station], i) => check(`${what} → ${STATIONS[station]}`, calls[i]?.station, station))
check('no secrets in labels', calls.some((c) => /secret|token/.test(c.label)), false)

// ---- the rest of the life of a session
writeFileSync(
  transcript,
  line({ type: 'user', message: { content: 'hello' } }) +
    call('Read', { file_path: '/a/b' }, 'ok') +
    call('Read', { file_path: '/a/c' }, 'bad') +
    result('ok') +
    result('bad', true) +
    call('Bash', { command: 'node x.js' }, 'slow') +
    line({ type: 'attachment', attachment: { type: 'nested_memory', path: '/repo/CLAUDE.md' } }) +
    line({ type: 'attachment', attachment: { type: 'hook_blocking_error', hookName: 'PreToolUse' } }) +
    line({ type: 'attachment', attachment: { type: 'queued_command', commandMode: 'task-notification', origin: { kind: 'task-notification' } } }) +
    line({ type: 'attachment', attachment: { type: 'queued_command', commandMode: 'prompt', origin: { kind: 'human' } } }),
)
data = read()
const model = emptyModel()
const effects = data.events.flatMap((e) => apply(model, e))
check('your message, and one sent mid-reply, reach You', model.count.you, 2)
check('a mid-reply message leaves running calls running', [...model.running.keys()], ['slow'])
check('a mid-reply message keeps the error badge', model.errors.files, 1)
check('hook that blocked reaches Hooks, in red', [model.count.hooks, model.errors.hooks], [1, 1])
check('added memory is counted as unasked', model.memory.unasked, 1)
check('failed call sends a red pulse back', effects.some((f) => f.station === 'files' && f.kind === 'error' && f.back), true)

// ---- reading only what's new, and half-written lines
const done = line({
  type: 'assistant',
  message: { id: 'end', model: 'claude-opus-5-5', stop_reason: 'end_turn', usage: { input_tokens: 5, cache_read_input_tokens: 700000 }, content: [] },
})
appendFileSync(transcript, result('slow') + done.slice(0, 20))
data = read({ file: data.file, offset: data.offset })
check('only the new, complete line is read', data.events.map((e) => e.k), ['end'])
appendFileSync(transcript, done.slice(20))
data = read({ file: data.file, offset: data.offset })
const last = data.events.flatMap((e) => apply(model, e))
check('the finished reply sends the wide ring', last.some((f) => f.type === 'wave' && f.kind === 'done'), true)
check('a model change is flagged', last.some((f) => f.kind === 'switch'), true)
check('context size is tracked', model.context, 700005)

// ---- replaying
const whole = read({ file: data.file, offset: -1, all: true })
const replay = createReplay(whole.events)
while (!replay.done) replay.step()
const final = JSON.stringify(replay.model.count)
check('a replay ends with the same counts as the live map', final, JSON.stringify(model.count))
replay.seek(3)
check('seeking back rebuilds an earlier moment', [replay.index, replay.model.count.files, replay.model.running.size > 0], [3, 1, true])
replay.seek(replay.length + 50)
check('seeking forward again, past the end, stops at the end', [replay.done, JSON.stringify(replay.model.count)], [true, final])
const gaps = createReplay([{ k: 'prompt', t: 0 }, { k: 'prompt', t: 3_600_000 }])
gaps.step()
check('an hour of waiting is cut short', [gaps.delay(1), gaps.delay(4)], [1200, 300])

check('movement speeds up with the replay, up to 3×', SPEEDS.map(paceFor), [1, 2, 3, 3])

// ---- lines between stations
const lines = emptyModel()
let when = 0
for (const station of ['network', 'files', 'files', 'network', 'model', 'files', 'shell'])
  apply(lines, { k: 'call', id: `t${when}`, station, label: 'x', t: ++when })
check(
  'moves are counted per pair, either way round; repeats and the model are not moves',
  Object.values(lines.links).map((l) => [l.a, l.b, l.count, l.last]),
  [['files', 'network', 3, 6], ['files', 'shell', 1, 7]],
)
check('a much used line is stronger', strength(3, 3) > strength(1, 3), true)
const second = 1000
check('a line holds, then fades gradually, then is gone', [0, 14, 20, 600].map((s) => Math.round(freshness(s * second, 0) * 10) / 10), [1, 0.5, 0, 0])
check('a much used line lasts longer', freshness(24 * second, 1) > freshness(24 * second, 0.2), true)

const hung = emptyModel()
apply(hung, { k: 'call', id: 'never', station: 'shell', label: 'x', t: 1 })
apply(hung, { k: 'done', id: 'reply', t: 2 })
check('a finished reply leaves nothing running', hung.running.size, 0)
const cut = createReplay([{ k: 'call', id: 'never', station: 'shell', label: 'x', t: 1 }])
cut.step()
check('the end of a replay leaves nothing running', cut.model.running.size, 0)

// ---- adding and removing nodes
const git = addNode(emptyConfig(), 'Git', ['git '])
check('a node can be added', [git.ok, nodes(git.config).at(-1).name], [true, 'Git'])
const sent = (event) => route(git.config, { k: 'call', station: 'shell', ...event }).station
check('matching calls go to it, others stay', [sent({ label: 'git status' }), sent({ label: 'node x' })], [git.config.added[0].id, 'shell'])
check('the same name twice is refused', addNode(git.config, 'git').ok, false)
check('an added node can be removed', nodes(removeNode(git.config, 'GIT').config).length, 10)
const hidden = removeNode(emptyConfig(), 'Browser')
check('a built-in node is hidden', nodes(hidden.config).some((n) => n.id === 'browser'), false)
check('and comes back by name', nodes(addNode(hidden.config, 'browser').config).length, 10)
check('removing what is not there is refused', removeNode(emptyConfig(), 'Nope').ok, false)
let many = emptyConfig()
for (let i = 0; i < 10; i++) many = addNode(many, `N${i}`).config ?? many
check('the map stops at its limit', nodes(many).length, MAX_NODES)

// ---- what a node says about itself
const told = emptyModel()
apply(told, { k: 'call', id: 'old', station: 'shell', label: 'first', t: 1 })
for (let i = 0; i < 70; i++) apply(told, { k: 'call', id: `f${i}`, station: 'files', label: `file ${i}`, t: 2 + i })
apply(told, { k: 'end', id: 'old', error: true, t: 100 })
const about = (id, config = emptyConfig()) => describe(id, { model: told, config, now: 100_000, contextWindow: 200_000, coreName: 'CLAUDE' })
check('a node keeps its own recent rows, even ones gone from the feed', about('shell').recent.map((r) => [r.label, r.state]), [['first', 'error']])
check('only the newest few are kept, newest first', [about('files').recent.length, about('files').recent[0].label], [8, 'file 69'])
check('it counts uses and errors', about('shell').facts.slice(0, 2), [['Used this session', 1], ['Errors since your message', 1]])
check('an added node says what it takes', about(git.config.added[0].id, git.config).about, 'Added by you. Takes calls containing "git".')
check('the centre describes the session', about('claude').facts.at(-1), ['Running', 70])
check('a removed node has nothing to say', about('browser', hidden.config), null)

rmSync(home, { recursive: true, force: true })
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
