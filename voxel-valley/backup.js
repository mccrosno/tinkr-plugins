// World export/import: serialize, validate, and restore worlds.
import { loadContainers, saveContainers } from './containers.js'
import { loadStates, saveStates } from './blockstate.js'
import { BLOCKS, CS, H } from './world.js'

/**
 * Check if a value is a plain object (not null, array, or other type).
 * @param {any} v
 * @returns {boolean}
 */
function isPlainObject(v) {
  return v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype
}

/**
 * Validate and sanitize a string value.
 * @param {any} v - value to validate
 * @param {number} maxLen - maximum length
 * @returns {string | null} - sanitized string or null if invalid
 */
function validateString(v, maxLen = 1000) {
  if (typeof v !== 'string') return null
  if (v.length > maxLen) return null
  return v
}

/**
 * Validate and sanitize a number.
 * @param {any} v
 * @returns {number | null}
 */
function validateNumber(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/**
 * Validate a world entry object { name, seed, mode, created, played }.
 * Note: id is not required (it's generated on import).
 * Returns a sanitized copy or null if invalid.
 * @param {any} entry
 * @returns {object | null}
 */
function validateEntry(entry) {
  if (!isPlainObject(entry)) return null
  // over-long names and seeds (possible in very old worlds) are cut short, not refused
  const name = typeof entry.name === 'string' ? entry.name.slice(0, 100) : null
  const seed = typeof entry.seed === 'string' ? entry.seed.slice(0, 100) : null
  const mode = entry.mode === 'survival' || entry.mode === 'creative' ? entry.mode : null
  const created = validateNumber(entry.created)
  const played = validateNumber(entry.played)
  if (name === null || seed === null || mode === null || created === null || played === null) return null
  // Allow empty names and seeds (will be filled with defaults on import)
  return { name, seed, mode, created, played }
}

/**
 * Validate edits object (from serializeEdits: { chunkKey: [index, id, ...] }).
 * Returns a sanitized copy or null if invalid.
 * @param {any} edits
 * @returns {object | null}
 */
function validateEdits(edits) {
  if (!isPlainObject(edits)) return null
  const result = {}
  for (const [k, v] of Object.entries(edits)) {
    if (k === '__proto__' || k.length > 100) return null
    if (!Array.isArray(v)) return null
    if (v.length > 100000) return null // cap array size
    if (v.length % 2 !== 0) return null // must be pairs
    // pairs of [cell in the chunk, block number], both of which must exist
    const list = []
    for (let i = 0; i < v.length; i++) {
      const item = v[i], limit = i % 2 ? BLOCKS.length : CS * CS * H
      if (!Number.isInteger(item) || item < 0 || item >= limit) return null
      list.push(item)
    }
    result[k] = list
  }
  return result
}

/**
 * Validate player state object.
 * Returns a sanitized copy or null if invalid.
 * @param {any} playerState
 * @returns {object | null}
 */
function validatePlayer(playerState) {
  if (!isPlainObject(playerState)) return null
  const result = {}
  // Validate top-level fields - each should be a JSON-serializable value
  for (const [k, v] of Object.entries(playerState)) {
    if (k === '__proto__' || k.length > 100) return null
    // Check that the value can be JSON serialized and doesn't contain circular refs
    try {
      const json = JSON.stringify(v)
      if (json.length > 1000000) return null // cap per-field size to 1MB
      result[k] = v
    } catch (e) {
      return null // non-serializable value
    }
  }
  return result
}

/**
 * Validate chests and furnaces (from saveContainers: { "x,y,z": { kind, slots, ... } }).
 * Backups made before containers existed have none, which is fine.
 * Returns a sanitized copy or null if invalid.
 * @param {any} containers
 * @returns {object | null}
 */
function validateContainers(containers) {
  if (containers === undefined || containers === null) return {}
  const map = loadContainers(containers, true)
  return map ? saveContainers(map) : null
}

/**
 * Validate what single blocks remember (from saveStates: { "x,y,z": { f, v, t, p, s } }).
 * Backups made before this existed have none, which is fine.
 * Returns a sanitized copy or null if invalid.
 * @param {any} states
 * @returns {object | null}
 */
function validateStates(states) {
  if (states === undefined || states === null) return {}
  const loaded = loadStates(states, true)
  return loaded ? saveStates(loaded) : null
}

/**
 * Create a backup object from world metadata, edits, player state and containers.
 * The entry should include name, seed, mode, created, played (id is optional and will be ignored).
 * @param {{ name: string, seed: string, mode: string, created: number, played: number, id?: string }} entry
 * @param {any} edits - serialized edits
 * @param {any} playerState - player save data
 * @param {any} [containers] - chests and furnaces
 * @param {any} [states] - what single blocks remember
 * @returns {object}
 */
export function createBackup(entry, edits, playerState, containers, states) {
  return {
    version: 1,
    entry: { name: entry.name, seed: entry.seed, mode: entry.mode, created: entry.created, played: entry.played },
    edits: edits || {},
    playerState: playerState || {},
    containers: containers || {},
    states: states || {},
  }
}

/**
 * Serialize a backup to JSON string.
 * @param {object} backup
 * @returns {string}
 */
export function serializeBackup(backup) {
  // no indenting: it more than doubles a big world and can push it past the import limit
  return JSON.stringify(backup)
}

/**
 * Deserialize and validate a backup from JSON string.
 * @param {string} text
 * @returns {{ version: number, entry: any, edits: any, playerState: any, containers: any } | { error: string }}
 */
export function deserializeBackup(text) {
  try {
    if (typeof text !== 'string' || text.length > 10000000) {
      return { error: 'Backup text too large' }
    }
    const data = JSON.parse(text)
    if (!isPlainObject(data)) {
      return { error: 'Backup must be a JSON object' }
    }
    if (data.version !== 1) {
      return { error: 'Unknown backup version' }
    }
    const entry = validateEntry(data.entry)
    if (!entry) {
      return { error: 'Invalid world entry in backup' }
    }
    const edits = validateEdits(data.edits)
    if (edits === null) {
      return { error: 'Invalid edits in backup' }
    }
    const playerState = validatePlayer(data.playerState)
    if (playerState === null) {
      return { error: 'Invalid player state in backup' }
    }
    const containers = validateContainers(data.containers)
    if (containers === null) {
      return { error: 'Invalid chests or furnaces in backup' }
    }
    const states = validateStates(data.states)
    if (states === null) {
      return { error: 'Invalid block memory in backup' }
    }
    return { version: 1, entry, edits, playerState, containers, states, error: null }
  } catch (e) {
    return { error: `Failed to parse backup: ${e.message}` }
  }
}

/**
 * Export a world from the game to a backup string.
 * @param {string} worldId - world ID to export
 * @param {any} gameOpts - game options with load, worlds, currentWorld
 * @returns {{ backup: string, error?: string }}
 */
export function exportWorld(worldId, gameOpts) {
  try {
    // Load the world entry
    const worlds = gameOpts.load('worlds')
    if (!Array.isArray(worlds)) {
      return { error: 'No worlds found' }
    }
    const entry = worlds.find((w) => w.id === worldId)
    if (!entry) {
      return { error: 'World not found' }
    }

    // Load the world's data
    const edits = gameOpts.load(`save.edits.${worldId}`)
    const playerState = gameOpts.load(`save.player.${worldId}`)
    // (tidied the way the game loads them, so a backup never carries anything its import would refuse)
    const containers = saveContainers(loadContainers(gameOpts.load(`save.containers.${worldId}`)))

    const states = saveStates(loadStates(gameOpts.load(`save.states.${worldId}`)))
    const backup = createBackup(entry, edits, playerState, containers, states)
    const text = serializeBackup(backup)
    // never hand out a backup that couldn't be brought back
    const check = deserializeBackup(text)
    if (check.error) return { error: `This world can't be backed up: ${check.error}` }
    return { backup: text }
  } catch (e) {
    return { error: `Export failed: ${e.message}` }
  }
}

/**
 * Import a backup and create a new world.
 * Never overwrites an existing world.
 * @param {string} text - backup text to import
 * @param {any} gameOpts - game options with load, save, worlds, currentWorld
 * @returns {{ worldId: string, error?: string }}
 */
export function importWorld(text, gameOpts) {
  try {
    const result = deserializeBackup(text)
    if (result.error) {
      return { error: result.error }
    }

    // Load worlds to check for conflicts and find next ID
    let worlds = gameOpts.load('worlds')
    if (!Array.isArray(worlds)) {
      worlds = []
    }

    // Create a new unique ID for the imported world
    let newId = `w${Date.now().toString(36)}`
    while (worlds.some((w) => w.id === newId)) {
      newId = `w${(Date.now() + Math.random()).toString(36)}`
    }

    // Create the imported world entry
    const importedEntry = {
      id: newId,
      name: result.entry.name || 'Imported world',
      seed: result.entry.seed || Math.random().toString(36).slice(2, 8),
      mode: result.entry.mode || 'survival',
      created: Date.now(),
      played: 0,
    }

    // Add to worlds list
    worlds.push(importedEntry)
    gameOpts.save('worlds', worlds)

    // Save the imported world's data
    if (result.edits && Object.keys(result.edits).length > 0) {
      gameOpts.save(`save.edits.${newId}`, result.edits)
    }
    if (result.playerState && Object.keys(result.playerState).length > 0) {
      gameOpts.save(`save.player.${newId}`, result.playerState)
    }
    if (result.containers && Object.keys(result.containers).length > 0) {
      gameOpts.save(`save.containers.${newId}`, result.containers)
    }
    if (result.states && Object.keys(result.states).length > 0) {
      gameOpts.save(`save.states.${newId}`, result.states)
    }

    return { worldId: newId }
  } catch (e) {
    return { error: `Import failed: ${e.message}` }
  }
}
