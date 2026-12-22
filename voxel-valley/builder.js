// Voxel Valley: the builder's tools, kept free of the game so they can be tested alone.
//  - colour families, for the paint brush
//  - style sets, for the chisel
//  - copying an area, the blueprint text for sharing one, and the history behind Undo
import * as B from './blocks.js'

const { HB, BLOCKS, WOOL_IDS, STAINED_IDS, CLAY_TILE_IDS, PLASTER_IDS, LAMP_IDS } = B

// ---------- paint brush ----------
export const COLOUR_FAMILIES = [WOOL_IDS, STAINED_IDS, CLAY_TILE_IDS, PLASTER_IDS, LAMP_IDS]

/** { list, i }: the colour family a block belongs to and its place in it (the same order as COLORS), or null. */
export function colourOf(id) {
  for (const list of COLOUR_FAMILIES) { const i = list.indexOf(id); if (i >= 0) return { list, i } }
  return null
}

/** The same kind of block in colour number `i` (0 to 15), or the block itself if it has no colours. */
export function recoloured(id, i) {
  const c = colourOf(id)
  return c ? c.list[((i % 16) + 16) % 16] : id
}

// ---------- chisel ----------
const H = (...keys) => keys.map((k) => HB[k])
const SLABS = [B.SLAB_PLANKS, B.SLAB_PALE, B.SLAB_STONE, B.SLAB_BRICK, B.SLAB_TILES, B.SLAB_BASALT, B.SLAB_MOSSY]
const STAIRS = [B.STAIRS_PLANKS, B.STAIRS_PALE, B.STAIRS_STONE, B.STAIRS_BRICK, B.STAIRS_TILES, B.STAIRS_BASALT, B.STAIRS_MOSSY]
/** Blocks that are the same shape in different materials or finishes: the chisel steps through one set. */
export const CHISEL_SETS = [
  [B.STONE_TILES, B.POLISHED, HB.CARVED, HB.CRACKED, HB.MOSAIC, B.BRICK, B.MOSSY_BRICK, HB.POLISHED_BASALT],
  [B.MARBLE, B.GRANITE, B.SLATE, B.LIMESTONE],
  H('SANDSTONE', 'SANDSTONE_SMOOTH', 'SANDSTONE_CUT'),
  H('TF_PLAIN', 'TF_CROSS', 'TF_DIAG'),
  [B.PLANKS, B.PALE_PLANKS, HB.MUSHROOM_PLANKS, HB.MIRE_PLANKS],
  [...H('SHINGLE', 'SLATE_ROOF', 'COPPER_ROOF'), B.THATCH],
  [...H('SHINGLE_SLAB', 'SLATE_ROOF_SLAB', 'COPPER_ROOF_SLAB'), HB.THATCH_SLAB],
  [...H('SHINGLE_STAIRS', 'SLATE_ROOF_STAIRS', 'COPPER_ROOF_STAIRS'), HB.THATCH_STAIRS],
  H('GRAVEL_PATH', 'COBBLE_PATH', 'BOARDWALK', 'STEPPING'),
  SLABS, STAIRS,
  [B.WALL_STONE, B.WALL_BRICK, B.WALL_TILES, B.WALL_BASALT, B.WALL_MOSSY],
  [B.POST, B.POST_PALE], [B.GATE_PLANKS, B.GATE_PALE], [B.TRAPDOOR_PLANKS, B.TRAPDOOR_PALE],
  H('BARS', 'PORTCULLIS'),
]

/** The next style after `id` in its set (wrapping round), or null when the block has no other styles. */
export function chiselNext(id, back = false) {
  for (const set of CHISEL_SETS) {
    const i = set.indexOf(id)
    if (i >= 0) return set[(i + (back ? set.length - 1 : 1)) % set.length]
  }
  return null
}

// ---------- copying an area ----------
export const MAX_AREA = 8000
const KEEP = ['f', 'v', 't', 'p']

/**
 * Copies the blocks between two corners (inclusive). Air is left out. Returns
 * { w, h, d, cells: [{ x, y, z, id, st }] } with x, y, z counted from the lowest corner, or an
 * { error } when the area is too large.
 */
export function copyArea(get, state, a, b, max = MAX_AREA) {
  const lo = [0, 1, 2].map((i) => Math.min(a[i], b[i])), hi = [0, 1, 2].map((i) => Math.max(a[i], b[i]))
  const w = hi[0] - lo[0] + 1, h = hi[1] - lo[1] + 1, d = hi[2] - lo[2] + 1
  if (w * h * d > max) return { error: `That is ${w * h * d} blocks: copying takes at most ${max}` }
  const cells = []
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) {
    const id = get(lo[0] + x, lo[1] + y, lo[2] + z)
    if (!id) continue
    const s = state(lo[0] + x, lo[1] + y, lo[2] + z)
    let st = null
    if (s) for (const k of KEEP) if (s[k]) (st ||= {})[k] = s[k]
    cells.push({ x, y, z, id, st })
  }
  return { w, h, d, cells }
}

// ---------- blueprint text ----------
export const BLUEPRINT_PREFIX = 'VVBP1:'
export const BLUEPRINT_MAX = 32

const b64 = (s) => { const bytes = new TextEncoder().encode(s); let r = ''; for (const c of bytes) r += String.fromCharCode(c); return btoa(r) }
const unb64 = (s) => { const r = atob(s), bytes = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) bytes[i] = r.charCodeAt(i); return new TextDecoder().decode(bytes) }

/** A copied area as text that can be shared: blocks as runs of [id, count] in x, y, z order, then what the odd ones remember. */
export function encodeBlueprint(area, name = '') {
  const grid = new Array(area.w * area.h * area.d).fill(0)
  const at = (c) => (c.x * area.h + c.y) * area.d + c.z
  const states = []
  for (const c of area.cells) { grid[at(c)] = c.id; if (c.st) states.push([at(c), c.st]) }
  const runs = []
  for (let i = 0; i < grid.length;) {
    let n = 1
    while (i + n < grid.length && grid[i + n] === grid[i]) n++
    runs.push(grid[i], n)
    i += n
  }
  return BLUEPRINT_PREFIX + b64(JSON.stringify({ n: String(name).slice(0, 40), w: area.w, h: area.h, d: area.d, r: runs, s: states }))
}

/** Reads blueprint text back: { name, area } or { error }. Nothing in it is trusted. */
export function decodeBlueprint(text) {
  try {
    const t = String(text).trim()
    if (!t.startsWith(BLUEPRINT_PREFIX)) return { error: 'That is not a blueprint' }
    const o = JSON.parse(unb64(t.slice(BLUEPRINT_PREFIX.length)))
    const dim = (n) => Number.isInteger(n) && n >= 1 && n <= BLUEPRINT_MAX
    if (!dim(o.w) || !dim(o.h) || !dim(o.d)) return { error: `A blueprint is at most ${BLUEPRINT_MAX} blocks each way` }
    if (!Array.isArray(o.r) || o.r.length % 2 || o.r.length > 2 * o.w * o.h * o.d) return { error: 'The blueprint is damaged' }
    const total = o.w * o.h * o.d
    const grid = []
    for (let i = 0; i < o.r.length; i += 2) {
      const id = o.r[i], n = o.r[i + 1]
      if (!Number.isInteger(id) || id < 0 || id >= BLOCKS.length || !Number.isInteger(n) || n < 1 || grid.length + n > total) return { error: 'The blueprint is damaged' }
      for (let k = 0; k < n; k++) grid.push(id)
    }
    if (grid.length !== total) return { error: 'The blueprint is damaged' }
    const states = new Map()
    for (const [i, st] of Array.isArray(o.s) ? o.s : []) {
      if (!Number.isInteger(i) || i < 0 || i >= total || !st || typeof st !== 'object') continue
      const clean = {}
      for (const k of KEEP) if (st[k]) clean[k] = k === 't' ? String(st[k]).slice(0, 120) : Number(st[k]) || 0
      states.set(i, clean)
    }
    const cells = []
    for (let x = 0; x < o.w; x++) for (let y = 0; y < o.h; y++) for (let z = 0; z < o.d; z++) {
      const i = (x * o.h + y) * o.d + z
      if (grid[i]) cells.push({ x, y, z, id: grid[i], st: states.get(i) || null })
    }
    return { name: String(o.n || '').slice(0, 40), area: { w: o.w, h: o.h, d: o.d, cells } }
  } catch { return { error: 'That is not a blueprint' } }
}

// ---------- undo ----------
/** Changes made while a group is open are remembered, so one click (or one paste) undoes as a whole. */
export class History {
  constructor(max = 60) { this.max = max; this.groups = []; this.cur = null; this.busy = false }

  begin() { this.cur = [] }

  end() {
    if (this.cur?.length) { this.groups.push(this.cur); if (this.groups.length > this.max) this.groups.shift() }
    this.cur = null
  }

  /** Called for every block written: what was there, and what it remembered. */
  record(x, y, z, oldId, oldState) {
    if (this.cur && !this.busy) this.cur.push([x, y, z, oldId, oldState ? { ...oldState } : null])
  }

  get size() { return this.groups.length }

  /** Takes back the latest group by calling `restore(x, y, z, id, state)` newest change first. Returns how many blocks went back. */
  undo(restore) {
    const g = this.groups.pop()
    if (!g) return 0
    this.busy = true
    try { for (let i = g.length - 1; i >= 0; i--) restore(...g[i]) } finally { this.busy = false }
    return g.length
  }
}
