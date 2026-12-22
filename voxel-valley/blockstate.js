// Voxel Valley: what one placed block remembers. The world stores only a block's number, so anything
// more (which way a stair climbs, whether a door is open, the words on a sign, how far along something
// is, what a shelf holds) lives here, in a sparse store keyed by the block's position. Most blocks have
// no entry at all.
//
// An entry can have:
//   f  facing, 0 to 3: north (-z), east (+x), south (+z), west (-x)
//   v  a small number from 0 to 255 for whatever the block needs: a bit for "open", for "upper half"...
//   t  text, up to TEXT_MAX characters
//   p  progress, a number of 0 or more (growth, a timer, a count)
//   s  contents: a list of stacks like a bag's, [{ id, count, wear, extra? } or null]
//
// The game attaches one of these to its world as `world.states`; the mesher, physics and picking read
// it from there. World.set drops a position's entry when the block there changes to another kind.
import { loadSlot, saveSlot } from './containers.js'

export const TEXT_MAX = 120
export const SLOTS_MAX = 64
/** What the four facings look along, as [dx, dz]. */
export const FACING_VEC = [[0, -1], [1, 0], [0, 1], [-1, 0]]
export const FACING_NAMES = ['north', 'east', 'south', 'west']

/** The facing nearest to where a player looking along `yaw` is looking (the game's yaw: forward is [-sin, -cos]). */
export function facingFromYaw(yaw) {
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw)
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz < 0 ? 0 : 2
}

const key = (x, y, z) => `${x},${y},${z}`
const KEY = /^-?\d{1,9},-?\d{1,3},-?\d{1,9}$/
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype
const FIELDS = ['f', 'v', 't', 'p', 's']

/** One field made safe: the value to keep, or undefined to leave it out. Throws nothing. */
function clean(name, v) {
  if (v === null || v === undefined) return undefined
  if (name === 'f') return Number.isInteger(v) && v > 0 && v < 4 ? v : undefined
  if (name === 'v') return Number.isInteger(v) && v > 0 && v < 256 ? v : undefined
  if (name === 't') return typeof v === 'string' && v.length ? v.slice(0, TEXT_MAX) : undefined
  if (name === 'p') return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(v, 1e9) : undefined
  if (name === 's') {
    if (!Array.isArray(v) || v.length > SLOTS_MAX) return undefined
    const slots = v.map((x) => (x && x.count ? { id: x.id, count: x.count, wear: x.wear || 0, ...(x.extra ? { extra: x.extra } : {}) } : null))
    return slots.some(Boolean) ? slots : undefined
  }
  return undefined
}

export class BlockStates {
  constructor() {
    this.map = new Map()
  }

  get size() {
    return this.map.size
  }

  /** The entry at a position, or undefined. Treat it as read-only; change it with set(). */
  get(x, y, z) {
    return this.map.get(key(x, y, z))
  }

  has(x, y, z) {
    return this.map.has(key(x, y, z))
  }

  /** Which way the block faces (0 when it has no entry). */
  facing(x, y, z) {
    return this.map.get(key(x, y, z))?.f || 0
  }

  /** The block's small number (0 when it has no entry). */
  variant(x, y, z) {
    return this.map.get(key(x, y, z))?.v || 0
  }

  /**
   * Changes some fields of a position's entry: `{ f: 2 }` or `{ v: 0, t: 'hello' }`. A field set to
   * null, undefined, 0, '' or an empty list is removed, and an entry with nothing left is removed.
   * Returns true if anything changed.
   */
  set(x, y, z, patch) {
    const k = key(x, y, z)
    const old = this.map.get(k)
    const next = { ...(old || {}) }
    for (const name of FIELDS) {
      if (!(name in patch)) continue
      const v = clean(name, patch[name])
      if (v === undefined) delete next[name]
      else next[name] = v
    }
    const same = JSON.stringify(old || {}) === JSON.stringify(next)
    if (same) return false
    if (Object.keys(next).length) this.map.set(k, next)
    else this.map.delete(k)
    return true
  }

  delete(x, y, z) {
    return this.map.delete(key(x, y, z))
  }

  [Symbol.iterator]() {
    return this.map[Symbol.iterator]()
  }
}

// ---------- saving ----------

/** Entries as plain data: { "x,y,z": { f?, v?, t?, p?, s?: [[id, count, wear?, extra?] | null...] } }. */
export function saveStates(states) {
  const out = {}
  for (const [k, e] of states) {
    const o = {}
    for (const name of FIELDS) {
      if (e[name] === undefined) continue
      o[name] = name === 's' ? e.s.map((x) => (x ? saveSlot(x) : null)) : e[name]
    }
    if (Object.keys(o).length) out[k] = o
  }
  return out
}

/**
 * Saved entries back as a BlockStates. Anything that doesn't look right is left out, or with `strict`
 * (for a backup being imported) the whole thing is refused and null comes back.
 */
export function loadStates(raw, strict = false) {
  const states = new BlockStates()
  if (raw === null || raw === undefined) return states
  if (!isObject(raw)) return strict ? null : states
  const entries = Object.entries(raw)
  if (entries.length > 50000) return strict ? null : states
  for (const [k, v] of entries) {
    const e = KEY.test(k) && isObject(v) ? readEntry(v) : null
    if (!e) {
      if (strict) return null
      continue
    }
    if (Object.keys(e).length) states.map.set(k, e)
  }
  return states
}

/** One saved entry as its fields, or null if any field is not something this store could have written. */
function readEntry(v) {
  const e = {}
  for (const name of Object.keys(v)) {
    if (!FIELDS.includes(name)) return null
    let val = v[name]
    const empty = val === null || val === 0 || val === ''
    if (name === 's') {
      if (!Array.isArray(val) || val.length > SLOTS_MAX) return null
      // a null slot is an empty one; loadSlot gives null for a stack that isn't real
      val = val.map((x) => (x === null ? { count: 0 } : loadSlot(x)))
      if (val.includes(null)) return null
    }
    const c = clean(name, val)
    if (c === undefined && !empty && !(name === 's' && !val.some((x) => x.count))) return null
    if (c !== undefined) e[name] = c
  }
  return e
}
