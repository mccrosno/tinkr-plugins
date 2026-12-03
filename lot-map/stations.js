// Which nodes the map has: the built-in stations, minus those removed, plus any added.
// `config` is what the plugin stores: { added: [{ id, name, matches }], hidden: [id] }.

import { STATIONS } from './model.js'

/** More than this and the nodes would run into each other. */
export const MAX_NODES = 14
const MAX_NAME = 12

export const emptyConfig = () => ({ added: [], hidden: [] })

/** The stored value, whatever state it's in. */
export function readConfig(value) {
  return {
    added: Array.isArray(value?.added) ? value.added.filter((n) => n && typeof n.id === 'string' && typeof n.name === 'string') : [],
    hidden: Array.isArray(value?.hidden) ? value.hidden.filter((id) => id in STATIONS) : [],
  }
}

/** The nodes to draw, in their order around the map: [{ id, name, added }]. */
export function nodes(config) {
  const builtIn = Object.entries(STATIONS)
    .filter(([id]) => !config.hidden.includes(id))
    .map(([id, name]) => ({ id, name, added: false }))
  return [...builtIn, ...config.added.map(({ id, name }) => ({ id, name, added: true }))]
}

export const nodeName = (config, id) => STATIONS[id] ?? config.added.find((n) => n.id === id)?.name ?? id

/** A call goes to the first added node one of whose words is in its tool name or label. */
export function route(config, event) {
  if (event.k !== 'call') return event
  const text = `${event.tool ?? ''} ${event.label ?? ''}`.toLowerCase()
  const node = config.added.find((n) => (n.matches ?? []).some((word) => text.includes(word)))
  return node ? { ...event, station: node.id } : event
}

const same = (a, b) => a.toLowerCase() === b.toLowerCase()
const builtInId = (name) => Object.keys(STATIONS).find((id) => same(id, name) || same(STATIONS[id], name))
const listed = (config) => nodes(config).map((n) => n.name).join(', ')

/** Add a node, or bring back a removed one. Gives { ok, message, config? }. */
export function addNode(config, rawName, rawMatches = []) {
  const name = String(rawName ?? '').trim()
  if (!name || name.length > MAX_NAME) return { ok: false, message: `A name needs 1 to ${MAX_NAME} characters.` }
  const matches = [...new Set(rawMatches.map((w) => String(w).trim().toLowerCase()).filter(Boolean))].slice(0, 10)
  const full = nodes(config).length >= MAX_NODES
  const tooMany = { ok: false, message: `The map holds ${MAX_NODES} nodes. Remove one first.` }

  const builtIn = builtInId(name)
  if (builtIn) {
    if (!config.hidden.includes(builtIn)) return { ok: false, message: `${STATIONS[builtIn]} is already on the map.` }
    if (full) return tooMany
    const next = { ...config, hidden: config.hidden.filter((id) => id !== builtIn) }
    return { ok: true, config: next, message: `Brought back ${STATIONS[builtIn]}. Nodes: ${listed(next)}.` }
  }
  if (config.added.some((n) => same(n.name, name))) return { ok: false, message: `${name} is already on the map.` }
  if (full) return tooMany

  // The prefix keeps an added node's id apart from the built-in ones.
  const id = `added-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${config.added.length}`
  const next = { ...config, added: [...config.added, { id, name, matches }] }
  const takes = matches.length ? `Calls containing ${matches.map((w) => `"${w}"`).join(' or ')} go to it.` : 'It has no words to match, so no calls reach it.'
  return { ok: true, config: next, message: `Added ${name}. ${takes} Nodes: ${listed(next)}.` }
}

/** Remove an added node, or hide a built-in one. Gives { ok, message, config? }. */
export function removeNode(config, rawName) {
  const name = String(rawName ?? '').trim()
  const added = config.added.find((n) => same(n.name, name))
  const builtIn = builtInId(name)
  if (!added && (!builtIn || config.hidden.includes(builtIn)))
    return { ok: false, message: `There's no node called "${name}". Nodes: ${listed(config)}.` }
  if (nodes(config).length <= 1) return { ok: false, message: 'The map needs at least one node.' }
  const next = added
    ? { ...config, added: config.added.filter((n) => n !== added) }
    : { ...config, hidden: [...config.hidden, builtIn] }
  const done = added ? `Removed ${added.name}.` : `Hid ${STATIONS[builtIn]}; adding it again brings it back.`
  return { ok: true, config: next, message: `${done} Nodes: ${listed(next)}.` }
}
