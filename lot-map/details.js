// What a node says about itself when hovered or clicked. No DOM here.
//
// To tell more about a node, add to ABOUT (a sentence) or EXTRA (facts of its own).
// Added nodes get the common facts and their match words.

import { strength, shortModel } from './model.js'
import { nodes, nodeName } from './stations.js'

const ABOUT = {
  claude: 'The session itself. The ring is how full its context window is.',
  you: 'Your messages, and the questions and task lists Claude shows you.',
  model: 'Requests to the model.',
  memory: 'Saved memory and project instructions.',
  files: 'Reading, searching and editing files.',
  shell: 'Commands run in a terminal.',
  network: 'Web requests, connected services, and commands that go online.',
  browser: 'Tools that drive a browser.',
  agents: 'Subagents and other background work.',
  skills: 'Skills, tool loading, and anything without a node of its own.',
  hooks: 'Hooks that added something or blocked something.',
}

/** Facts only one node has: (context) => [[label, value]]. */
const EXTRA = {
  claude: ({ model, contextWindow }) => [
    ['Model', model.model ? shortModel(model.model) : '—'],
    ['Context', model.context ? `${thousands(model.context)} of ${thousands(contextWindow)}` : '—'],
    ['Running', model.running.size],
  ],
  model: ({ model }) => [
    ['Model', model.model ? shortModel(model.model) : '—'],
    ['Steps since your message', model.step],
  ],
  memory: ({ model }) => [
    ['Asked for', model.memory.asked],
    ['Added unasked', model.memory.unasked],
  ],
  agents: ({ model }) => [['Subagents running', model.subagents]],
}

const thousands = (n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n))

export function ago(ms) {
  if (ms < 5000) return 'just now'
  if (ms < 60000) return `${Math.floor(ms / 1000)} s ago`
  if (ms < 3_600_000) return `${Math.floor(ms / 60000)} min ago`
  return `${Math.floor(ms / 3_600_000)} h ago`
}

/**
 * { title, about, facts: [[label, value]], recent: [row] } for a node id or 'claude',
 * or null if the map has no such node. `context` is { model, config, now, contextWindow, coreName }.
 */
export function describe(id, context) {
  const { model, config, now } = context
  const extra = EXTRA[id]?.(context) ?? []
  if (id === 'claude') return { title: context.coreName, about: ABOUT.claude, facts: extra, recent: [] }
  if (!nodes(config).some((n) => n.id === id)) return null

  const added = config.added.find((n) => n.id === id)
  const words = added?.matches?.map((w) => `"${w}"`).join(', ')
  const about = added
    ? words
      ? `Added by you. Takes calls containing ${words}.`
      : 'Added by you. It has no words to match, so no calls reach it.'
    : (ABOUT[id] ?? '')

  const running = [...model.running.values()].filter((c) => c.station === id).length
  const errors = model.errors[id] ?? 0
  const facts = [['Used this session', model.count[id] ?? 0]]
  if (running) facts.push(['Running now', running])
  if (errors) facts.push(['Errors since your message', errors])
  if (model.last[id]) facts.push(['Last used', ago(now - model.last[id])])
  facts.push(...extra)

  // The two nodes work most often moved to or from.
  const links = Object.values(model.links).filter((l) => l.a === id || l.b === id)
  links.sort((x, y) => strength(y.count, 1) - strength(x.count, 1))
  if (links.length) {
    const names = links.slice(0, 2).map((l) => `${nodeName(config, l.a === id ? l.b : l.a)} (${l.count})`)
    facts.push(['Moves with', names.join(', ')])
  }

  return { title: nodeName(config, id), about, facts, recent: [...(model.recent[id] ?? [])].reverse() }
}
