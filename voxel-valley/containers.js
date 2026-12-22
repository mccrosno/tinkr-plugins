// Voxel Valley: chests and furnaces. What they hold, how a furnace burns and smelts, and how their
// contents are saved and checked on the way back in. Nothing here draws: the inventory screen shows
// them and the game ticks them.
//
// A container is { kind: 'chest' | 'furnace', slots: [{ id, count, wear }...] }, and a furnace also has
// burn (seconds of fuel left), burnMax (what the fuel it's on lasted) and progress (seconds smelted).
// The game keeps them in a Map by "x,y,z", next to the block they belong to.
import {
  BLOCKS, AIR, CHEST, FURNACE, COAL, PLANKS, PALE_PLANKS, TIMBER, PALE, CHARWOOD, STICK,
  VENISON, ROAST, TROUT, EEL, GRILLED, SAND, GLASS, RUBBLE, STONE, CLAY, BRICK, MUD, SAWBENCH,
  PALE_PLANKS as PALE_P, BASALT, STONE_TILES, MOSSY_BRICK, SLAB_PLANKS, SLAB_STONE, STAIRS_PLANKS, STAIRS_STONE, POST, SLAB_PALE,
  STAIRS_PALE, POST_PALE, SLAB_BRICK, STAIRS_BRICK, SLAB_TILES, STAIRS_TILES, SLAB_BASALT, STAIRS_BASALT, SLAB_MOSSY, STAIRS_MOSSY,
  WALL_STONE, WALL_BRICK, WALL_TILES, WALL_BASALT, WALL_MOSSY, PLANKS as PLANKS_ID, HB,
} from './world.js'
import { STATIONS, STATION_OF_BLOCK, stationAccepts, tickStation } from './stations.js'
import { stackOf } from './survival.js'
import { cleanExtra, saveSlot } from './itemextra.js'

export const CHEST_SLOTS = 27
/** A furnace's slots: what it's smelting, what it burns, and what it made. */
export const F_IN = 0, F_FUEL = 1, F_OUT = 2
/** Seconds to smelt one thing. */
export const SMELT_TIME = 10

/** What smelts into what. */
export const SMELTS = {
  [VENISON]: ROAST, [TROUT]: GRILLED, [EEL]: GRILLED,
  [SAND]: GLASS, [RUBBLE]: STONE, [CLAY]: BRICK, [MUD]: CLAY,
  [TIMBER]: CHARWOOD, [PALE]: CHARWOOD,
}
/** Seconds each fuel burns for (a coal lump smelts eight things). */
export const FUELS = {
  [COAL]: 80, [CHARWOOD]: 20, [TIMBER]: 15, [PALE]: 15, [PLANKS]: 5, [PALE_PLANKS]: 5, [STICK]: 2.5,
}
const MAX_BURN = Math.max(...Object.values(FUELS))

// The sawbench: put a block in the top slot and it is cut, as fast as you can take it, into the pieces the
// saw is set to (a button on its screen changes which). A slab is two cuts from one block, the others one for one.
export const S_IN = 0, S_OUT = 1
const FAMILIES = [
  [PLANKS_ID, SLAB_PLANKS, STAIRS_PLANKS, POST], [PALE_P, SLAB_PALE, STAIRS_PALE, POST_PALE],
  [STONE, SLAB_STONE, STAIRS_STONE, WALL_STONE], [BRICK, SLAB_BRICK, STAIRS_BRICK, WALL_BRICK],
  [STONE_TILES, SLAB_TILES, STAIRS_TILES, WALL_TILES], [BASALT, SLAB_BASALT, STAIRS_BASALT, WALL_BASALT],
  [MOSSY_BRICK, SLAB_MOSSY, STAIRS_MOSSY, WALL_MOSSY],
]
/** What each cuttable block can be cut into, as [id, how many]; the saw's setting picks one. */
export const CUTS = Object.fromEntries(FAMILIES.map(([base, slab, stairs, third]) => [base, [[slab, 2], [stairs, 1], [third, 1]]]))

const SIZES = { chest: CHEST_SLOTS, furnace: 3, blast: 3, sawbench: 2, ...Object.fromEntries(Object.entries(STATIONS).map(([k, s]) => [k, s.ins + 1])) }
const BLOCK_OF = { chest: CHEST, furnace: FURNACE, blast: HB.BLAST_FURNACE, sawbench: SAWBENCH, ...Object.fromEntries(Object.entries(STATIONS).map(([k, s]) => [k, s.block])) }
/** A furnace or a blast furnace (which works twice as fast). */
export const isFurnace = (c) => c.kind === 'furnace' || c.kind === 'blast'
/** Whether a container is a workstation (see stations.js). */
export const isStation = (c) => !!STATIONS[c.kind]
const smeltTime = (f) => (f.kind === 'blast' ? SMELT_TIME / 2 : SMELT_TIME)

const empty = () => ({ id: AIR, count: 0, wear: 0 })
const isEmpty = (s) => !s || !s.count || s.id === AIR

/** 'chest' or 'furnace' for a block that holds things, else null. */
export const kindOf = (id) => (id === CHEST ? 'chest' : id === FURNACE ? 'furnace' : id === HB.BLAST_FURNACE ? 'blast' : id === SAWBENCH ? 'sawbench' : STATION_OF_BLOCK[id] || null)
/** The block a kind of container is. */
export const blockOf = (kind) => BLOCK_OF[kind]
export const isFuel = (id) => FUELS[id] > 0
export const smeltOf = (id) => SMELTS[id] ?? null

export function makeContainer(kind) {
  const c = { kind, slots: Array.from({ length: SIZES[kind] }, empty) }
  if (kind === 'furnace' || kind === 'blast') Object.assign(c, { burn: 0, burnMax: 0, progress: 0, cooking: AIR })
  if (kind === 'sawbench') c.cut = 0
  if (STATIONS[kind]) Object.assign(c, { progress: 0, making: null })
  return c
}

/** Whether a player may put this id into slot `i` (a furnace's output only gives, its fuel slot takes only fuel). */
export function accepts(c, i, id) {
  if (c.kind === 'sawbench') return i === S_IN && !!CUTS[id]
  if (STATIONS[c.kind]) return stationAccepts(c, i)
  if (!isFurnace(c)) return true
  if (i === F_OUT) return false
  if (i === F_FUEL) return isFuel(id)
  return true
}

/** What the saw is set to cut the block in its top slot into: [id, count], or null when it is empty or can't be cut. */
export function sawCut(c) {
  const s = c.slots[S_IN]
  const options = isEmpty(s) ? null : CUTS[s.id]
  return options ? options[c.cut % options.length] : null
}

/** Cuts everything in the top slot the saw can, as far as the output slot has room. True if anything changed. */
export function sawProcess(c) {
  let changed = false
  for (let guard = 0; guard < 200; guard++) {
    const cut = sawCut(c)
    if (!cut) break
    const [id, n] = cut, out = c.slots[S_OUT]
    if (!isEmpty(out) && (out.id !== id || out.count + n > stackOf(id))) break
    if (isEmpty(out)) c.slots[S_OUT] = { id, count: n, wear: 0 }
    else out.count += n
    if (!--c.slots[S_IN].count) c.slots[S_IN] = empty()
    changed = true
  }
  return changed
}

/** Whether a furnace has something it can smelt and room for what that makes. */
export function canSmelt(f) {
  const s = f.slots[F_IN], out = f.slots[F_OUT]
  if (isEmpty(s)) return false
  const to = SMELTS[s.id]
  if (to == null) return false
  return isEmpty(out) || (out.id === to && out.count < stackOf(to))
}

/**
 * Runs a furnace for `dt` seconds, however long. It lights a new piece of fuel only when it has
 * something to smelt; once lit, the fuel burns down whether or not there's still anything to smelt.
 * Smelting only moves on while it's burning with a valid input and room in the output, and nothing
 * is saved up while it's idle. Taking out or swapping the input starts that item over.
 * Returns true if any slot changed (fuel used, something made).
 */
export function tickFurnace(f, dt) {
  let changed = false
  const s = f.slots[F_IN]
  const now = isEmpty(s) ? AIR : s.id
  if (now !== f.cooking) { f.cooking = now; f.progress = 0 }
  // each pass either lights fuel, makes one thing or burns the fuel out, so it ends quickly
  for (let guard = 0; dt > 1e-9 && guard < 10000; guard++) {
    const can = canSmelt(f)
    if (f.burn <= 0) {
      f.burn = 0
      const fuel = f.slots[F_FUEL]
      if (!can || isEmpty(fuel) || !isFuel(fuel.id)) break
      f.burn = f.burnMax = FUELS[fuel.id]
      if (!--fuel.count) f.slots[F_FUEL] = empty()
      changed = true
    }
    let step = Math.min(dt, f.burn)
    if (can) step = Math.min(step, smeltTime(f) - f.progress)
    f.burn = Math.max(0, f.burn - step)
    dt -= step
    if (!can) continue
    f.progress += step
    if (f.progress < smeltTime(f) - 1e-6) continue
    const into = SMELTS[f.slots[F_IN].id]
    const out = f.slots[F_OUT]
    if (isEmpty(out)) f.slots[F_OUT] = { id: into, count: 1, wear: 0 }
    else out.count++
    if (!--f.slots[F_IN].count) f.slots[F_IN] = empty()
    f.progress = 0
    changed = true
  }
  return changed
}

/** How lit a furnace is (0–1) and how far along the current item is (0–1), for the screen. */
export function furnaceLevels(f) {
  return { fire: f.burn > 0 && f.burnMax > 0 ? Math.min(1, f.burn / f.burnMax) : 0, done: Math.min(1, f.progress / smeltTime(f)) }
}

/** Empties a container, returning what was in it as [id, count, wear, extra] (for spilling into the world). */
export function takeAll(c) {
  const out = []
  for (let i = 0; i < c.slots.length; i++) {
    const s = c.slots[i]
    if (!isEmpty(s)) out.push(s.extra ? [s.id, s.count, s.wear || 0, s.extra] : [s.id, s.count, s.wear || 0])
    c.slots[i] = empty()
  }
  if (isFurnace(c)) Object.assign(c, { burn: 0, burnMax: 0, progress: 0, cooking: AIR })
  if (STATIONS[c.kind]) Object.assign(c, { progress: 0, making: null })
  return out
}

// ---------- saving ----------

const round = (v) => Math.round(v * 100) / 100

/** Containers as plain data: { "x,y,z": { kind, slots: [[id, count, wear?] | null...], burn?, burnMax?, progress? } }. */
export function saveContainers(map) {
  const out = {}
  for (const [key, c] of map) {
    const o = { kind: c.kind, slots: c.slots.map((s) => (isEmpty(s) ? null : saveSlot(s))) }
    // an empty chest needs no saving: it is made again when opened
    if (isFurnace(c)) Object.assign(o, { burn: round(c.burn), burnMax: round(c.burnMax), progress: round(c.progress) })
    else if (c.kind === 'sawbench') o.cut = c.cut
    else if (STATIONS[c.kind]) o.progress = round(c.progress || 0)
    else if (o.slots.every((s) => s === null)) continue
    out[key] = o
  }
  return out
}

const KEY = /^-?\d{1,9},-?\d{1,3},-?\d{1,9}$/
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype
const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo)

export { saveSlot }

/** One saved slot back as { id, count, wear }, an empty stack for nothing, or null if it isn't a real stack. */
export function loadSlot(v) {
  if (v === null || v === undefined || v === 0) return empty()
  if (!Array.isArray(v) || v.length < 2 || v.length > 4) return null
  const [id, count, wear = 0, extra = null] = v
  if (!Number.isInteger(id) || id <= AIR || !BLOCKS[id] || !Number.isInteger(count) || count < 1 || count > stackOf(id)) return null
  const t = BLOCKS[id].tool
  if (!Number.isInteger(wear) || wear < 0 || (t ? wear >= t.uses : wear !== 0)) return null
  if (extra !== null && (!t || count !== 1 || !cleanExtra(extra))) return null
  return extra ? { id, count, wear, extra: cleanExtra(extra) } : { id, count, wear }
}

/**
 * Saved containers back as a Map. Anything that doesn't look right is left out, or with `strict`
 * (for a backup being imported) the whole thing is refused and null comes back.
 */
export function loadContainers(raw, strict = false) {
  const map = new Map()
  if (raw === null || raw === undefined) return map
  if (!isObject(raw)) return strict ? null : map
  const entries = Object.entries(raw)
  if (entries.length > 20000) return strict ? null : map
  for (const [key, v] of entries) {
    const ok = KEY.test(key) && isObject(v) && SIZES[v.kind] && Array.isArray(v.slots) && v.slots.length === SIZES[v.kind]
    const slots = ok ? v.slots.map(loadSlot) : null
    if (!ok || slots.includes(null)) {
      if (strict) return null
      if (!ok) continue
    }
    const c = makeContainer(v.kind)
    c.slots = slots.map((s) => s || empty())
    if (v.kind === 'sawbench') c.cut = Number.isInteger(v.cut) && v.cut >= 0 && v.cut < 3 ? v.cut : 0
    if (STATIONS[v.kind]) c.progress = num(v.progress, 0, 600)
    if (v.kind === 'furnace' || v.kind === 'blast') {
      c.burnMax = num(v.burnMax, 0, MAX_BURN)
      c.burn = num(v.burn, 0, c.burnMax)
      c.progress = num(v.progress, 0, smeltTime(c) - 0.01)
      c.cooking = isEmpty(c.slots[F_IN]) ? AIR : c.slots[F_IN].id
    }
    map.set(key, c)
  }
  return map
}

export { tickStation }
