// Voxel Valley: terrain generation, lighting, chunk meshing and the procedural textures. The kinds of block are in blocks.js.

import {
  AIR, MOSS, SOIL, STONE, SAND, WATER, TIMBER, CANOPY, PLANKS, BRICK, GLASS, SNOW, LAMP, RUBBLE, CLAY, CRYSTAL,
  GRASS, EMBERBLOOM, SKYBELL, NEEDLES, SPINEPLANT, PALE, COT, CAP, STALK, BLOSSOM, GLOWMOSS, BASALT, ASH, EMBER,
  CHARWOOD, MUD, MIREMOSS, REEDS, LILY, ICE, STONE_TILES, MOSSY_BRICK, THATCH, PALE_PLANKS, SUNORE, SUNSTONE,
  GLOWSHROOM, GOURD, GLOWGOURD, CRATE, SHELF, TINTED, CACHE, SAPLING, GOLDGRAIN, SWEETBERRY, EMBERHEART, FARMLAND,
  GLOOMSILK, TROUT, GLOWFIN, EEL, NEST, VENISON, ROAST, GRILLED, FLUFF, CAMPFIRE, BED_HEAD, CRAFT_TABLE, STICK, ROD,
  CHEST, FURNACE, COAL_ORE, COAL, DOOR_TOP, TOOL_IDS, BED, BLOCKS, COLORS, COLOR_TILE0
} from './blocks.js'
import { boxesFor, FACING_VEC, JOINS, turnBox, HOLDERS } from './shapes.js'
import { HT as HOMETILE, HOME_TILE0 } from './hometiles.js'
import { homePainters } from './homepaint.js'
export * from './blocks.js'

export const CS = 16 // chunk width and depth
export const H = 64 // world height
export const SEA = 24

const isPlant = new Uint8Array(BLOCKS.length)
/** For a shaped block, its shape's name (see shapes.js); null for everything else. */
const SHAPE_OF = new Array(BLOCKS.length).fill(null)
/** 1 for blocks that stop light without hiding the faces beside them (slabs, stairs, doors). */
const STOPS = new Uint8Array(BLOCKS.length)
const SHAPED = new Uint8Array(BLOCKS.length)
const OCC = new Uint8Array(BLOCKS.length)
const SOLID = new Uint8Array(BLOCKS.length)
/** How much light drops passing into a block; 255 = it stops light. */
const ATTEN = new Uint8Array(BLOCKS.length)
BLOCKS.forEach((b, id) => {
  isPlant[id] = b.plant ? 1 : 0
  OCC[id] = id !== AIR && !b.clear && !b.plant ? 1 : 0
  SOLID[id] = id !== AIR && id !== WATER && !b.plant && !b.passable ? 1 : 0
  ATTEN[id] = OCC[id] || b.stopsLight ? 255 : id === WATER ? 3 : b.clear && id !== GLASS ? 2 : 1
  SHAPE_OF[id] = b.shape || null
  SHAPED[id] = b.shape ? 1 : 0
  STOPS[id] = b.stopsLight ? 1 : 0
})
/** How tall a block is (beds are lower than a full block). */
const HT = new Float32Array(BLOCKS.length)
BLOCKS.forEach((b, id) => { HT[id] = b.ht || 1 })
export const heightOf = (id) => HT[id]
export const occludes = (id) => OCC[id] === 1
export const solid = (id) => SOLID[id] === 1
export const plant = (id) => isPlant[id] === 1
/** A shaped block's shape name ('slab', 'stair', 'post', 'pane', 'door', 'ladder', 'gate' and so on, see shapes.js), or null. */
export const shapeOf = (id) => SHAPE_OF[id]
/** Whether a post, pane or wall reaches out to the block beside it: its own kind, or anything whole and solid. */
function joinsOn(kind, nid) {
  return OCC[nid] === 1 || SHAPE_OF[nid] === kind || (kind === 'pane' && (nid === GLASS || nid === TINTED))
}

// ---------- noise ----------

export function hash(a, b, c, s) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1103515245) + Math.imul(s | 0, 1442695041)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

function value2(x, z, s) {
  const xi = Math.floor(x), zi = Math.floor(z)
  const fx = x - xi, fz = z - zi
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz)
  const a = hash(xi, zi, 0, s), b = hash(xi + 1, zi, 0, s), c = hash(xi, zi + 1, 0, s), d = hash(xi + 1, zi + 1, 0, s)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

function value3(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z)
  const fx = x - xi, fy = y - yi, fz = z - zi
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz)
  const l = (a, b, t) => a + (b - a) * t
  const c = (dx, dy, dz) => hash(xi + dx, zi + dz, yi + dy, s)
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
    l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  )
}

/**
 * value3 down one column of blocks, for generate(). Along a column only y changes, so the hashes
 * of each lattice level (blended along x) are worked out once and reused for every y between
 * them. The sums are the same as value3's, in the same order, so the result is identical.
 */
class ColumnNoise {
  constructor() {
    this.near = new Float64Array(H + 2) // each lattice level blended along x, at z = zi
    this.far = new Float64Array(H + 2) // and at z = zi + 1
    this.stamp = new Int32Array(H + 2)
    this.round = 0
    this.xi = this.zi = this.s = this.u = this.w = 0
  }
  /** Starts a column at value3's x and z (already scaled). */
  start(x, z, s) {
    const xi = Math.floor(x), zi = Math.floor(z)
    const fx = x - xi, fz = z - zi
    this.xi = xi; this.zi = zi; this.s = s
    this.u = fx * fx * (3 - 2 * fx)
    this.w = fz * fz * (3 - 2 * fz)
    this.round++
  }
  level(yl) {
    if (this.stamp[yl] === this.round) return
    const xi = this.xi, zi = this.zi, s = this.s, u = this.u
    const a = hash(xi, zi, yl, s), b = hash(xi + 1, zi, yl, s), c = hash(xi, zi + 1, yl, s), d = hash(xi + 1, zi + 1, yl, s)
    this.near[yl] = a + (b - a) * u
    this.far[yl] = c + (d - c) * u
    this.stamp[yl] = this.round
  }
  /** value3(x, y, z, s) for this column's x, z and s; y (already scaled) must be from 0 to H. */
  at(y) {
    const yi = Math.floor(y)
    const fy = y - yi
    const v = fy * fy * (3 - 2 * fy)
    this.level(yi)
    this.level(yi + 1)
    const n0 = this.near[yi], f0 = this.far[yi]
    const a = n0 + (this.near[yi + 1] - n0) * v, b = f0 + (this.far[yi + 1] - f0) * v
    return a + (b - a) * this.w
  }
}
const caveBig = new ColumnNoise(), caveSmall = new ColumnNoise(), sunVeins = new ColumnNoise(), coalSeams = new ColumnNoise()

function fbm2(x, z, s, octaves) {
  let total = 0, amp = 1, sum = 0, f = 1
  for (let i = 0; i < octaves; i++) {
    total += value2(x * f, z * f, s + i * 31) * amp
    sum += amp
    amp *= 0.5
    f *= 2
  }
  return total / sum
}

export function seedFromText(text) {
  const t = String(text ?? '').trim()
  if (/^-?\d+$/.test(t)) return Number(t) | 0
  let h = 2166136261
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619)
  return h | 0
}

// ---------- world ----------

export const chunkKey = (cx, cz) => cx + ',' + cz
export const idx = (x, y, z) => (y * CS + z) * CS + x

export const DESERT = 0, TUNDRA = 1, FOREST = 2, MEADOW = 3, GLOWCAP = 4, BLOSSOMS = 5, ASHLANDS = 6, MIRE = 7
export const BIOME_NAMES = ['Desert', 'Snowy pines', 'Forest', 'Meadow', 'Glowcap hollow', 'Blossom grove', 'Ashlands', 'Mirelands']
const smooth = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)))
const TOWER_REGION = 80
const TOWER_DEF = { kind: 'tower', name: 'Watchtower', region: TOWER_REGION }

/** Kinds of place scattered over the land, one at most per region. `r` is how far they reach. */
export const STRUCTS = [
  { kind: 'cottage', name: 'Cottage', region: 96, seed: 1100, chance: 0.55, r: 5, biomes: [MEADOW, FOREST, BLOSSOMS] },
  { kind: 'shrine', name: 'Desert shrine', region: 104, seed: 1200, chance: 0.6, r: 5, biomes: [DESERT] },
  { kind: 'cairn', name: 'Frost cairn', region: 96, seed: 1300, chance: 0.6, r: 4, biomes: [TUNDRA] },
  { kind: 'stilthut', name: 'Stilt hut', region: 88, seed: 1400, chance: 0.65, r: 5, biomes: [MIRE] },
  { kind: 'obelisk', name: 'Ash obelisk', region: 96, seed: 1500, chance: 0.65, r: 3, biomes: [ASHLANDS] },
  { kind: 'geode', name: 'Crystal geode', region: 64, seed: 1600, chance: 0.5, r: 5, deep: true },
  { kind: 'village', name: 'Village', region: 176, seed: 1700, chance: 0.5, r: 18, biomes: [MEADOW, FOREST, BLOSSOMS] },
  { kind: 'forge', name: 'Ember forge', region: 224, seed: 1800, chance: 0.75, r: 13, biomes: [ASHLANDS] },
  // a buried hall; `r` covers its stair up to the surface, `room` just the hall
  { kind: 'delving', name: 'Old delving', region: 144, seed: 1900, chance: 0.7, r: 52, room: 8, deep: true },
]

const BUILDERS = {
  cottage(W, { x, z, h, v, village }) {
    // clear the plot, lay a foundation and a plank floor
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -4; dx <= 4; dx++) {
        for (let y = h + 1; y <= h + 8; y++) W(x + dx, y, z + dz, AIR)
        for (let y = h - 3; y < h; y++) W(x + dx, y, z + dz, RUBBLE, true)
        if (Math.abs(dx) <= 3 && Math.abs(dz) <= 2) W(x + dx, h, z + dz, PLANKS)
      }
    // walls: pale posts at the corners, planks between, a door and windows
    for (let y = h + 1; y <= h + 3; y++)
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -3; dx <= 3; dx++) {
          const edgeX = Math.abs(dx) === 3, edgeZ = Math.abs(dz) === 2
          if (!edgeX && !edgeZ) continue
          let id = edgeX && edgeZ ? PALE : PLANKS
          if (dz === 2 && dx === 0 && y <= h + 2) id = AIR // the door
          if (y === h + 2 && ((edgeZ && Math.abs(dx) === 2) || (edgeX && dz === 0))) id = GLASS
          W(x + dx, y, z + dz, id)
        }
    // a thatched roof, gabled along x, with plank gable ends
    for (let k = 0; k <= 3; k++) {
      const y = h + 4 + k
      for (let dz = -(3 - k); dz <= 3 - k; dz++)
        for (let dx = -4; dx <= 4; dx++) {
          if (Math.abs(dz) === 3 - k) W(x + dx, y, z + dz, THATCH)
          else if (Math.abs(dx) === 3) W(x + dx, y, z + dz, PLANKS)
        }
    }
    // inside: a bed, a cache, a crate, a shelf and a hanging lamp
    W(x - 2, h + 1, z, COT)
    W(x - 2, h + 1, z - 1, BED_HEAD)
    W(x + 2, h + 1, z - 1, village ? CRATE : CACHE) // village homes are lived in: no treasure
    W(x + 2, h + 1, z + 1, CRATE)
    W(x - 2, h + 1, z + 1, SHELF)
    W(x, h + 4, z, LAMP)
    // a little gourd patch by the door
    if (v < 0.7) { W(x - 2, h + 1, z + 3, GOURD); W(x + 2, h + 1, z + 3, GOURD) }
  },

  shrine(W, { x, z, h, v }) {
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        for (let y = h - 3; y <= h; y++) W(x + dx, y, z + dz, y === h ? STONE_TILES : CLAY, y !== h)
        for (let y = h + 1; y <= h + 6; y++) W(x + dx, y, z + dz, AIR)
      }
    // a ring of pillars, some fallen short, the whole ones capped with sunstone
    const ring = [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3], [3, -3], [-3, -3]]
    ring.forEach(([dx, dz], i) => {
      for (let y = h - 2; y <= h; y++) W(x + dx, y, z + dz, STONE_TILES)
      const tall = 1 + Math.floor(hash(x + dx, z + dz, i, 1201) * 4)
      for (let y = h + 1; y <= h + tall; y++) W(x + dx, y, z + dz, STONE_TILES)
      if (tall >= 4) W(x + dx, h + tall + 1, z + dz, SUNSTONE)
    })
    // a raised altar with the cache
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) W(x + dx, h + 1, z + dz, BRICK)
    W(x, h + 2, z, CACHE)
    if (v < 0.5) W(x, h - 1, z, SUNORE)
  },

  cairn(W, { x, z, h }) {
    // a stepped pile of stones hiding a cache, a lamp on top as a beacon
    for (let lvl = 0; lvl <= 3; lvl++) {
      const r = 3 - lvl
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) W(x + dx, h + 1 + lvl, z + dz, (dx + dz + lvl) % 3 === 0 ? STONE : RUBBLE)
    }
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) for (let y = h - 2; y <= h; y++) W(x + dx, y, z + dz, RUBBLE, true)
    W(x, h + 1, z, CACHE)
    W(x, h + 5, z, LAMP)
  },

  stilthut(W, { x, z }) {
    const deck = SEA + 3
    // four stilts down into the mud
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) for (let y = SEA - 3; y < deck; y++) W(x + dx, y, z + dz, TIMBER)
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) for (let y = deck; y <= deck + 4; y++) W(x + dx, y, z + dz, AIR)
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) W(x + dx, deck, z + dz, PLANKS)
    // reed-thatch walls with a doorway, and a roof
    for (let y = deck + 1; y <= deck + 2; y++)
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) {
          if (Math.abs(dx) !== 2 && Math.abs(dz) !== 2) continue
          if (dz === 2 && dx === 0) continue
          W(x + dx, y, z + dz, Math.abs(dx) === 2 && Math.abs(dz) === 2 ? TIMBER : THATCH)
        }
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) W(x + dx, deck + 3, z + dz, THATCH)
    W(x, deck + 4, z, THATCH)
    W(x - 1, deck + 1, z - 1, CACHE)
    W(x + 1, deck + 1, z - 1, GLOWGOURD)
    // steps up out of the water
    W(x, deck - 1, z + 3, PLANKS)
    W(x, deck - 2, z + 4, PLANKS)
    W(x, deck - 3, z + 5, PLANKS)
  },

  obelisk(W, { x, z, h }) {
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        for (let y = h - 2; y <= h + 3; y++) W(x + dx, y, z + dz, Math.abs(dx) === 1 && Math.abs(dz) === 1 && y === h + 3 ? EMBER : BASALT)
      }
    for (let y = h + 4; y <= h + 11; y++) W(x, y, z, BASALT)
    W(x, h + 12, z, EMBER)
    for (let y = h + 1; y <= h + 2; y++) W(x, y, z + 2, AIR)
    W(x, h + 1, z + 2, CACHE)
  },

  /** Four homes round a covered well, with paths, lamp posts and a field of goldgrain. */
  village(W, { x, z, h, v }) {
    const ground = (wx, wz) => this.heightAt(wx, wz)
    // the well
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        for (let y = h + 1; y <= h + 4; y++) W(x + dx, y, z + dz, AIR)
        const rim = dx || dz
        W(x + dx, h, z + dz, rim ? STONE_TILES : WATER)
        if (!rim) { W(x, h - 1, z, WATER); W(x, h - 2, z, WATER); W(x, h - 3, z, STONE_TILES) }
        if (rim) W(x + dx, h - 1, z + dz, STONE_TILES)
      }
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let y = h + 1; y <= h + 2; y++) W(x + dx, y, z + dz, PALE)
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) W(x + dx, h + 3, z + dz, THATCH)
    // homes, each joined to the well by a gravel path
    const homes = [[-11, -9], [11, -8], [-10, 10], [12, 9]]
    homes.forEach(([ox, oz], i) => {
      const hx = x + ox, hz = z + oz, hh = ground(hx, hz)
      if (hh <= SEA + 1) return
      BUILDERS.cottage.call(this, W, { x: hx, z: hz, h: hh, v: hash(hx, hz, i, 1701), village: true })
      // path: along x from the well, then along z to the door
      const doorZ = hz + 3
      const step = (px, pz) => {
        if (Math.abs(px - x) <= 1 && Math.abs(pz - z) <= 1) return
        if (Math.abs(px - hx) <= 4 && Math.abs(pz - hz) <= 2) return // stop at the walls, never through them
        const gy = ground(px, pz)
        W(px, gy, pz, RUBBLE)
        W(px, gy + 1, pz, AIR, false)
      }
      for (let px = x; px !== hx; px += Math.sign(hx - x)) step(px, z + 2)
      for (let pz = z + 2; pz !== doorZ; pz += Math.sign(doorZ - z - 2)) step(hx, pz)
    })
    // lamp posts round the square
    for (const [dx, dz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
      const gy = ground(x + dx, z + dz)
      for (let y = gy + 1; y <= gy + 3; y++) W(x + dx, y, z + dz, PALE)
      W(x + dx, gy + 4, z + dz, LAMP)
    }
    // a goldgrain field with a water channel down the middle
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = 3; dx <= 8; dx++) {
        const gy = ground(x + dx, z + dz)
        W(x + dx, gy + 1, z + dz, AIR)
        W(x + dx, gy + 2, z + dz, AIR)
        if (dz === 0) { W(x + dx, gy, z + dz, WATER); continue }
        W(x + dx, gy, z + dz, FARMLAND)
        W(x + dx, gy + 1, z + dz, GOLDGRAIN)
      }
    if (v < 0.5) W(x - 3, ground(x - 3, z + 3) + 1, z + 3, GOURD)
  },

  /** The Ember Warden's arena: a flattened basalt ring among ember-topped pillars, with a throne. */
  forge(W, { x, z, h }) {
    for (let dz = -11; dz <= 11; dz++)
      for (let dx = -11; dx <= 11; dx++) {
        const d = Math.hypot(dx, dz)
        if (d > 11.5) continue
        for (let y = h - 3; y <= h; y++) W(x + dx, y, z + dz, d > 9.6 && d < 10.6 && (dx + dz) % 3 === 0 ? EMBER : BASALT)
        for (let y = h + 1; y <= h + 14; y++) W(x + dx, y, z + dz, AIR)
      }
    for (let i = 0; i < 10; i++) {
      if (i === 2) continue // a gap to walk in through
      const a = (i / 10) * Math.PI * 2
      const px = Math.round(x + Math.cos(a) * 9), pz = Math.round(z + Math.sin(a) * 9)
      const tall = 4 + (i % 3)
      for (let y = h + 1; y <= h + tall; y++) W(px, y, pz, BASALT)
      W(px, h + tall + 1, pz, EMBER)
    }
    // the throne at the back
    for (let dx = -1; dx <= 1; dx++) {
      W(x + dx, h + 1, z - 7, BASALT)
      W(x + dx, h + 2, z - 8, BASALT)
      W(x + dx, h + 3, z - 8, dx ? BASALT : EMBER)
    }
  },

  delving(W, { x, z, cy }) {
    // a buried hall of mossy brick, dark but for a few glowshrooms, with a gloom nest on a plinth in the middle
    const f = cy - 2 // the floor's top
    for (let dz = -5; dz <= 5; dz++)
      for (let dx = -7; dx <= 7; dx++)
        for (let y = f - 1; y <= f + 5; y++) {
          const shell = Math.abs(dx) === 7 || Math.abs(dz) === 5 || y === f - 1 || y === f + 5
          W(x + dx, y, z + dz, !shell ? AIR : y === f - 1 || y === f + 5 ? STONE_TILES : hash(x + dx, z + dz, y, 1901) < 0.5 ? MOSSY_BRICK : STONE_TILES)
        }
    for (const [px, pz] of [[-4, -2], [4, -2], [-4, 2], [4, 2]]) for (let y = f; y <= f + 4; y++) W(x + px, y, z + pz, STONE_TILES)
    W(x, f, z, BASALT)
    W(x, f + 1, z, NEST)
    // treasure in the far corners, with a little light to find it by
    W(x - 6, f, z - 4, CACHE)
    W(x - 6, f, z + 4, CACHE)
    W(x - 5, f, z - 4, GLOWSHROOM)
    W(x - 5, f, z + 4, GLOWSHROOM)
    // the stair: out of the east wall, one block up for each block along, until it meets daylight
    for (let y = f; y <= f + 2; y++) for (let dz = -1; dz <= 1; dz++) W(x + 7, y, z + dz, AIR)
    for (let i = 0; i < 60; i++) {
      const sx = x + 8 + i, ground = this.heightAt(sx, z)
      const top = f - 1 + i // the step's own block
      if (top >= ground) {
        // an arch over the way down, with a lamp on top so it's seen at night
        for (let y = ground + 1; y <= ground + 3; y++) { W(sx, y, z - 2, MOSSY_BRICK); W(sx, y, z + 2, MOSSY_BRICK) }
        for (let dz = -2; dz <= 2; dz++) W(sx, ground + 4, z + dz, dz ? MOSSY_BRICK : STONE_TILES)
        W(sx, ground + 5, z, LAMP)
        for (let y = ground + 1; y <= ground + 3; y++) for (let dz = -1; dz <= 1; dz++) W(sx, y, z + dz, AIR)
        break
      }
      for (let dz = -1; dz <= 1; dz++) {
        W(sx, top, z + dz, STONE_TILES)
        for (let y = top + 1; y <= top + 4; y++) W(sx, y, z + dz, AIR)
        if (top + 5 < ground) W(sx, top + 5, z + dz, STONE_TILES)
      }
      for (let y = top; y <= Math.min(top + 4, ground - 1); y++) { W(sx, y, z - 2, MOSSY_BRICK); W(sx, y, z + 2, MOSSY_BRICK) }
    }
  },

  geode(W, { x, z, cy }) {
    // a hollow ball deep underground: crystal and tinted glass inside a basalt shell
    for (let dy = -5; dy <= 5; dy++)
      for (let dz = -5; dz <= 5; dz++)
        for (let dx = -5; dx <= 5; dx++) {
          const d = Math.hypot(dx, dy * 1.15, dz)
          if (d > 5.2) continue
          const y = cy + dy
          if (d <= 3.2) W(x + dx, y, z + dz, AIR)
          else if (d <= 4.2) W(x + dx, y, z + dz, hash(x + dx, z + dz, y, 1601) < 0.6 ? CRYSTAL : TINTED)
          else W(x + dx, y, z + dz, BASALT)
        }
    W(x, cy - 3, z, CACHE)
  },
}

export class World {
  constructor(seed, savedEdits) {
    this.seed = seed
    this.chunks = new Map()
    /** chunkKey -> Map(localIndex -> blockId) */
    this.edits = new Map()
    /** What single blocks remember (facing, open or shut, text...): a BlockStates the game attaches. See blockstate.js. */
    this.states = null
    if (savedEdits && typeof savedEdits === 'object') {
      for (const [k, list] of Object.entries(savedEdits)) {
        if (!Array.isArray(list)) continue
        const m = new Map()
        for (let i = 0; i + 1 < list.length; i += 2) if (Number.isInteger(list[i + 1]) && list[i + 1] >= 0 && list[i + 1] < BLOCKS.length) m.set(list[i], list[i + 1])
        this.edits.set(k, m)
      }
    }
  }

  serializeEdits() {
    const out = {}
    for (const [k, m] of this.edits) {
      if (!m.size) continue
      const list = []
      for (const [i, id] of m) list.push(i, id)
      out[k] = list
    }
    return out
  }

  /** The three slow noises that decide the lands. */
  climate(x, z) {
    const s = this.seed
    return {
      temp: fbm2(x / 420, z / 420, s + 500, 3),
      hum: fbm2(x / 360, z / 360, s + 600, 3),
      wild: fbm2(x / 300, z / 300, s + 700, 3),
    }
  }

  biomeAt(x, z) {
    return this.biomeWith(x, z, this.climate(x, z))
  }

  /** biomeAt, given climate(x, z). */
  biomeWith(x, z, { hum, wild: w0, temp: t0 }) {
    const s = this.seed
    const temp = t0 + (hash(x, z, 3, s) - 0.5) * 0.02
    if (temp > 0.56 && hum < 0.52) return DESERT
    if (temp > 0.58 && hum >= 0.52) return ASHLANDS
    if (temp < 0.43) return TUNDRA
    // the third noise picks out the rarer lands within the green ones
    const wild = w0 + (hash(x, z, 4, s) - 0.5) * 0.02
    if (wild > 0.61) return GLOWCAP
    if (wild < 0.39) return BLOSSOMS
    if (hum > 0.6) return MIRE
    if (hum > 0.55) return FOREST
    return MEADOW
  }

  heightAt(x, z) {
    return this.heightWith(x, z, this.climate(x, z))
  }

  /** heightAt, given climate(x, z). */
  heightWith(x, z, { temp, hum, wild }) {
    const s = this.seed
    let base = fbm2(x / 150, z / 150, s, 4)
    base = Math.max(0, Math.min(1, (base - 0.5) * 2.4 + 0.5))
    const hills = fbm2(x / 42, z / 42, s + 101, 3)
    let m = fbm2(x / 260, z / 260, s + 202, 3) - 0.52
    m = m > 0 ? m * m * 300 : 0
    let h = 15 + base * 22 + (hills - 0.5) * 9 + m
    // the Mirelands sink to just around the water line, in pools and hummocks
    const mire = smooth(hum, 0.59, 0.63) * (1 - smooth(Math.abs(wild - 0.5), 0.09, 0.11)) * smooth(temp, 0.43, 0.46) * (1 - smooth(temp, 0.57, 0.59))
    if (mire > 0) h = h * (1 - mire) + (SEA + 0.6 + (hills - 0.5) * 4) * mire
    // the Ashlands push up jagged basalt columns
    const ash = smooth(temp, 0.58, 0.61) * smooth(hum, 0.52, 0.55)
    // (and the whole land is raised, so it's high and dry rather than under a lake)
    if (ash > 0) h += ash * (9 + Math.max(0, value2(x / 6, z / 6, s + 808) - 0.6) * 28)
    return Math.max(2, Math.min(H - 10, Math.floor(h)))
  }

  getChunk(cx, cz) {
    return this.chunks.get(chunkKey(cx, cz))
  }

  get(x, y, z) {
    if (y < 0) return STONE
    if (y >= H) return AIR
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS)
    const c = this.chunks.get(chunkKey(cx, cz))
    if (!c) return AIR
    return c.data[idx(x - cx * CS, y, z - cz * CS)]
  }

  /** [sky, block] light from 0 to 1 at a block, as of its chunk's last meshing. */
  lightAt(x, y, z) {
    if (y >= H) return [1, 0]
    if (y < 0) return [0, 0]
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS)
    const c = this.chunks.get(chunkKey(cx, cz))
    if (!c || !c.light) return [1, 0]
    const v = c.light[idx(x - cx * CS, y, z - cz * CS)]
    return [(v >> 4) / 15, (v & 15) / 15]
  }

  /**
   * Returns { now, later }: the chunk to remesh at once, and its neighbours, whose
   * light may have changed. null if nothing changed. `state` is what the new block starts out
   * remembering (see blockstate.js), such as `{ f: 2 }` for a stair that faces south.
   */
  set(x, y, z, id, state = null) {
    if (y < 0 || y >= H) return null
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS)
    const key = chunkKey(cx, cz)
    const c = this.chunks.get(key)
    if (!c) return null
    const i = idx(x - cx * CS, y, z - cz * CS)
    if (c.data[i] === id) return null
    if (this.recorder) this.recorder(x, y, z, c.data[i], this.states?.get(x, y, z))
    c.data[i] = id
    // what a block remembered goes with it, and a new block can start with something to remember
    if (this.states) {
      if (this.states.size) this.states.delete(x, y, z)
      if (state) this.states.set(x, y, z, state)
    }
    let m = this.edits.get(key)
    if (!m) this.edits.set(key, (m = new Map()))
    m.set(i, id)
    const later = []
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue
        const n = this.getChunk(cx + dx, cz + dz)
        if (n) { n.dirty = true; later.push(n) }
      }
    c.dirty = true
    return { now: c, later }
  }

  /**
   * The boxes (in the block's own 0 to 1 space) filling the shaped block at a position, or null if it
   * isn't one. A door's top reads what its bottom remembers; posts and panes join on to what's beside them.
   * With `collision`, the boxes that stop you instead of the ones that are drawn.
   */
  shapeAt(x, y, z, collision = false) {
    const id = this.get(x, y, z)
    const kind = SHAPE_OF[id]
    if (!kind) return null
    const st = this.states
    const sy = kind === 'door' && id === DOOR_TOP ? y - 1 : y
    const f = st ? st.facing(x, sy, z) : 0, v = st ? st.variant(x, sy, z) : 0
    let near = null
    if (JOINS.includes(kind)) near = FACING_VEC.map(([dx, dz]) => joinsOn(kind, this.get(x + dx, y, z + dz)))
    return boxesFor(kind, f, v, near, collision)
  }

  /**
   * Marks the chunk holding a block (and its neighbours, for light) to be meshed again, as set() does,
   * for when only what the block remembers changed. Returns { now, later } or null if that land isn't loaded.
   */
  touch(x, y, z) {
    if (y < 0 || y >= H) return null
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS)
    const c = this.chunks.get(chunkKey(cx, cz))
    if (!c) return null
    const later = []
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue
        const n = this.getChunk(cx + dx, cz + dz)
        if (n) { n.dirty = true; later.push(n) }
      }
    c.dirty = true
    return { now: c, later }
  }

  generate(cx, cz) {
    const s = this.seed
    const data = new Uint16Array(CS * CS * H)
    const x0 = cx * CS, z0 = cz * CS
    const setL = (x, y, z, id, onlyAir) => {
      if (x < 0 || x >= CS || z < 0 || z >= CS || y < 0 || y >= H) return
      const i = idx(x, y, z)
      if (onlyAir && data[i] !== AIR && !isPlant[data[i]]) return
      data[i] = id
    }

    for (let z = 0; z < CS; z++) {
      for (let x = 0; x < CS; x++) {
        const wx = x0 + x, wz = z0 + z
        // the climate is shared by the height and the biome, so it's worked out once
        const clim = this.climate(wx, wz)
        const h = this.heightWith(wx, wz, clim)
        const biome = this.biomeWith(wx, wz, clim)
        const beach = h <= SEA + 1
        const desert = biome === DESERT
        const snowy = biome === TUNDRA ? h > SEA + 1 : h >= 44 + hash(wx, wz, 0, s + 5) * 5
        const rocky = !desert && h >= 40 && hash(wx, wz, 1, s + 5) < (h - 40) / 10
        const top = Math.max(h, SEA)
        const ashen = biome === ASHLANDS, mire = biome === MIRE
        caveBig.start(wx / 18, wz / 18, s + 300)
        caveSmall.start(wx / 7, wz / 7, s + 400)
        sunVeins.start(wx / 5, wz / 5, s + 990)
        coalSeams.start(wx / 3, wz / 3, s + 1210)
        for (let y = 0, i = idx(x, 0, z); y <= top; y++, i += CS * CS) {
          // caves, with glowshrooms on their floors (below)
          if (y >= 1 && y < h - 4 && caveBig.at(y / 10) * 0.7 + caveSmall.at(y / 7) * 0.3 > 0.7) {
            data[i] = AIR
            continue
          }
          let id
          if (y > h) id = biome === TUNDRA && y === SEA ? ICE : WATER // the snowy lands' lakes freeze over
          else if (y === h) {
            if (mire) id = h <= SEA ? MUD : MIREMOSS
            else if (ashen) id = hash(wx, wz, 2, s + 9) < 0.03 ? EMBER : h >= 36 ? BASALT : ASH
            else if (h < SEA) id = hash(wx, wz, 2, s + 9) < 0.3 ? CLAY : SAND
            else if (beach || desert) id = SAND
            else if (snowy) id = SNOW
            else if (rocky) id = STONE
            else id = biome === GLOWCAP ? GLOWMOSS : MOSS
          } else if (ashen && y > h - 7) id = hash(wx, wz, y, s + 19) < 0.04 ? EMBER : BASALT
          else if (mire && y > h - 4) id = MUD
          else if (y > h - 4) id = beach || desert || h < SEA ? SAND : snowy || rocky ? STONE : SOIL
          else if (desert && y > h - 8) id = CLAY
          else {
            id = STONE
            if (y < 20 && hash(wx, wz, y, s + 13) < 0.004) id = CRYSTAL
            else if (y < 16 && sunVeins.at(y / 4) > 0.78) id = SUNORE // deep veins
            else if (y < 44 && coalSeams.at(y / 3) > 0.77) id = COAL_ORE // coal seams, reaching up nearer the surface
            else if (hash(wx, wz, y, s + 17) < 0.01) id = RUBBLE
          }
          data[i] = id
        }
        for (let y = 2; y < h - 6; y++)
          if (data[idx(x, y, z)] === AIR && SOLID[data[idx(x, y - 1, z)]] && hash(wx, wz, y, s + 23) < 0.035) data[idx(x, y, z)] = GLOWSHROOM
        // ground plants
        if (h > SEA && h + 1 < H) {
          const surface = data[idx(x, h, z)]
          const r = hash(wx, wz, 4, s + 31)
          if (surface === MOSS || surface === GLOWMOSS) {
            const grass = biome === MEADOW ? 0.3 : biome === FOREST ? 0.14 : biome === BLOSSOMS ? 0.22 : biome === GLOWCAP ? 0.04 : 0.06
            const flowers = biome === MEADOW ? 0.045 : biome === BLOSSOMS ? 0.09 : biome === GLOWCAP ? 0.03 : 0.012
            if (r < flowers) data[idx(x, h + 1, z)] = hash(wx, wz, 5, s + 31) < 0.5 ? EMBERBLOOM : SKYBELL
            else if (r < flowers + grass) data[idx(x, h + 1, z)] = GRASS
            else if (r < flowers + grass + 0.004 && (biome === MEADOW || biome === FOREST)) data[idx(x, h + 1, z)] = GOURD
            else if (r < flowers + grass + 0.016 && (biome === FOREST || biome === BLOSSOMS || biome === MEADOW)) data[idx(x, h + 1, z)] = SWEETBERRY
          } else if (surface === MIREMOSS) {
            if (r < 0.28 && h <= SEA + 1) data[idx(x, h + 1, z)] = REEDS // reeds at the water's edge
            else if (r < 0.2) data[idx(x, h + 1, z)] = GRASS
            else if (r < 0.215) data[idx(x, h + 1, z)] = GLOWSHROOM
          } else if (surface === SAND && desert && r < 0.006) {
            const tall = 1 + Math.floor(hash(wx, wz, 6, s + 31) * 3)
            for (let y = h + 1; y <= h + tall; y++) setL(x, y, z, SPINEPLANT)
          }
        }
        // lily pads floating on the Mirelands' pools, reeds standing in the shallows
        if (mire && h < SEA) {
          const r = hash(wx, wz, 4, s + 31)
          if (r < 0.14) data[idx(x, SEA + 1, z)] = LILY
          else if (r < 0.22 && h === SEA - 1) data[idx(x, SEA + 1, z)] = REEDS
        }
      }
    }

    // trees (looking past the edges so canopies cross chunk borders)
    for (let tz = -3; tz < CS + 3; tz++) {
      for (let tx = -3; tx < CS + 3; tx++) {
        const wx = x0 + tx, wz = z0 + tz
        const r = hash(wx, wz, 0, s + 77)
        if (r >= 0.04) continue
        const biome = this.biomeAt(wx, wz)
        const rate = biome === FOREST ? 0.04 : biome === TUNDRA ? 0.012 : biome === MEADOW ? 0.007
          : biome === GLOWCAP ? 0.011 : biome === BLOSSOMS ? 0.018 : biome === MIRE ? 0.02 : biome === ASHLANDS ? 0.01 : 0
        if (r >= rate) continue
        const h = this.heightAt(wx, wz)
        if (h <= SEA || h >= 46 || (h === SEA + 1 && biome !== MIRE)) continue
        const r2 = hash(wx, wz, 1, s + 77)
        if (biome === MIRE) this.mireTree(setL, tx, h, tz, r2, wx, wz)
        else if (biome === ASHLANDS) this.deadTree(setL, tx, h, tz, r2)
        else if (biome === GLOWCAP) this.giantMushroom(setL, tx, h, tz, r2)
        else if (biome === BLOSSOMS) this.blossomTree(setL, tx, h, tz, r2, wx, wz)
        else if (biome === TUNDRA || h >= 40) this.pine(setL, tx, h, tz, r2)
        else if (biome === FOREST && r2 < 0.35) this.paleTree(setL, tx, h, tz, r2, wx, wz)
        else this.roundTree(setL, tx, h, tz, r2, wx, wz)
      }
    }

    this.towers(setL, x0, z0)
    this.structures(setL, x0, z0)

    const edits = this.edits.get(chunkKey(cx, cz))
    if (edits) for (const [i, id] of edits) data[i] = id

    const chunk = { cx, cz, key: chunkKey(cx, cz), data, dirty: true, buf: null, count: 0, wbuf: null, wcount: 0 }
    this.chunks.set(chunk.key, chunk)
    return chunk
  }

  /** Where the watchtower of an 80x80 region stands, or null. */
  towerAt(rx, rz) {
    const s = this.seed + 900
    if (hash(rx, rz, 7, s) >= 0.5) return null
    const x = rx * TOWER_REGION + 12 + Math.floor(hash(rx, rz, 8, s) * (TOWER_REGION - 24))
    const z = rz * TOWER_REGION + 12 + Math.floor(hash(rx, rz, 9, s) * (TOWER_REGION - 24))
    const h = this.heightAt(x, z)
    if (h <= SEA + 1 || h > 46) return null
    return { x, z, h, height: 8 + Math.floor(hash(rx, rz, 10, s) * 5) }
  }

  /** Old ruined watchtowers: a spiral stair inside, a lamp on top, crystals under the floor. */
  towers(setL, x0, z0) {
    const s = this.seed + 900
    const r0x = Math.floor((x0 - 8) / TOWER_REGION), r1x = Math.floor((x0 + CS + 8) / TOWER_REGION)
    const r0z = Math.floor((z0 - 8) / TOWER_REGION), r1z = Math.floor((z0 + CS + 8) / TOWER_REGION)
    for (let rz = r0z; rz <= r1z; rz++)
      for (let rx = r0x; rx <= r1x; rx++) {
        const t = this.towerAt(rx, rz)
        if (!t) continue
        const { x: tx, z: tz, h, height: ht } = t
        // the ring of cells just inside the walls, in order around, for the stair
        const ring = []
        for (let i = -2; i < 2; i++) ring.push([i, -2])
        for (let i = -2; i < 2; i++) ring.push([2, i])
        for (let i = 2; i > -2; i--) ring.push([i, 2])
        for (let i = 2; i > -2; i--) ring.push([-2, i])
        const stair = new Map()
        for (let k = 1; k < ht; k++) stair.set(h + k, ring[k % ring.length])
        // openings in the top platform above the last steps, so there's headroom to climb out
        const holes = [ht - 2, ht - 1, ht].map((k) => ring[k % ring.length])
        for (let dz = -3; dz <= 3; dz++)
          for (let dx = -3; dx <= 3; dx++) {
            const lx = tx + dx - x0, lz = tz + dz - z0
            if (lx < 0 || lx >= CS || lz < 0 || lz >= CS) continue
            const wall = Math.abs(dx) === 3 || Math.abs(dz) === 3
            const corner = Math.abs(dx) === 3 && Math.abs(dz) === 3
            const stone = (y) => (hash(tx + dx, tz + dz, y, s + 1) < 0.3 ? BRICK : hash(tx + dx, tz + dz, y, s + 2) < 0.5 ? RUBBLE : STONE)
            for (let y = h - 3; y <= h + ht + 2 && y < H; y++) {
              const k = y - h
              let id = AIR
              if (k <= 0) id = k === 0 && !wall ? PLANKS : RUBBLE
              else if (wall) {
                const door = dz === 3 && dx === 0 && k <= 2
                const window = k === 5 && (dx === 0 || dz === 0)
                if (k <= ht) id = door || window ? AIR : stone(y)
                else if (k === ht + 1 && (corner || (dx + dz) % 2 === 0) && hash(tx + dx, tz + dz, y, s + 3) < 0.8) id = stone(y)
              } else if (k === ht) {
                id = holes.some(([hx, hz]) => hx === dx && hz === dz) ? AIR : PLANKS
              } else if (k === ht + 1 && dx === 0 && dz === 0) id = LAMP
              else {
                const st = stair.get(y)
                if (st && st[0] === dx && st[1] === dz) id = PLANKS
              }
              setL(lx, y, lz, id)
            }
            // a small cache of crystals under the middle of the floor
            if ((dx === 0 && dz === 0) || (dx === 1 && dz === 0)) setL(lx, h - 1, lz, CRYSTAL)
          }
      }
  }

  // ---------- places to find ----------

  /** Where a place of this kind stands in region (rx, rz), or null. */
  siteAt(def, rx, rz) {
    // remembered, since the map asks about the same regions many times a second
    const key = def.kind + rx + ',' + rz
    this.siteMemo = this.siteMemo || new Map()
    if (this.siteMemo.has(key)) return this.siteMemo.get(key)
    const site = this.findSite(def, rx, rz)
    if (this.siteMemo.size > 4000) this.siteMemo.clear()
    this.siteMemo.set(key, site)
    return site
  }

  findSite(def, rx, rz) {
    if (def === TOWER_DEF) return this.towerAt(rx, rz)
    const s = this.seed + def.seed
    if (hash(rx, rz, 7, s) >= def.chance) return null
    const pad = (def.room ?? def.r) + 4
    const x = rx * def.region + pad + Math.floor(hash(rx, rz, 8, s) * (def.region - pad * 2))
    const z = rz * def.region + pad + Math.floor(hash(rx, rz, 9, s) * (def.region - pad * 2))
    if (def.biomes && !def.biomes.includes(this.biomeAt(x, z))) return null
    const h = this.heightAt(x, z)
    const v = hash(rx, rz, 10, s)
    if (def.deep) {
      const cy = 7 + Math.floor(v * 10)
      if (def.kind === 'delving') return h > SEA + 2 && h - cy > 14 ? { kind: def.kind, x, z, h, cy, v, nest: [x, cy - 1, z] } : null
      return cy + def.r + 3 < h ? { kind: def.kind, x, z, h, cy, v } : null
    }
    if (def.kind === 'stilthut' ? h < SEA - 3 : h <= SEA + 1) return null
    if (h > 46) return null
    return { kind: def.kind, x, z, h, v }
  }

  /** Every place (towers too) within `radius` of (x, z), for the map and the field notes. */
  sitesNear(x, z, radius) {
    const out = []
    for (const def of [TOWER_DEF, ...STRUCTS]) {
      for (let rz = Math.floor((z - radius) / def.region); rz <= Math.floor((z + radius) / def.region); rz++)
        for (let rx = Math.floor((x - radius) / def.region); rx <= Math.floor((x + radius) / def.region); rx++) {
          const site = this.siteAt(def, rx, rz)
          if (site && Math.hypot(site.x - x, site.z - z) <= radius) out.push({ kind: def.kind, ...site })
        }
    }
    return out
  }

  structures(setL, x0, z0) {
    for (const def of STRUCTS) {
      const r0x = Math.floor((x0 - def.r - 2) / def.region), r1x = Math.floor((x0 + CS + def.r + 2) / def.region)
      const r0z = Math.floor((z0 - def.r - 2) / def.region), r1z = Math.floor((z0 + CS + def.r + 2) / def.region)
      for (let rz = r0z; rz <= r1z; rz++)
        for (let rx = r0x; rx <= r1x; rx++) {
          const site = this.siteAt(def, rx, rz)
          if (!site) continue
          // builders work in world coordinates; this keeps the part inside this chunk
          const W = (wx, y, wz, id, onlyAir) => setL(wx - x0, y, wz - z0, id, onlyAir)
          BUILDERS[def.kind].call(this, W, site)
        }
    }
  }

  /** A drooping swamp tree: a flat canopy with strands hanging from its edge. */
  mireTree(setL, tx, h, tz, r, wx, wz) {
    const trunk = 4 + Math.floor(r * 3)
    for (let y = h + 1; y <= h + trunk; y++) setL(tx, y, tz, TIMBER)
    const top = h + trunk
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        const d2 = dx * dx + dz * dz
        if (d2 > 10) continue
        setL(tx + dx, top, tz + dz, CANOPY, true)
        if (d2 <= 3) setL(tx + dx, top + 1, tz + dz, CANOPY, true)
        // strands hanging from the rim
        if (d2 >= 7 && hash(wx + dx, wz + dz, 3, this.seed + 83) < 0.55) {
          const len = 1 + Math.floor(hash(wx + dx, wz + dz, 4, this.seed + 83) * 3)
          for (let k = 1; k <= len; k++) setL(tx + dx, top - k, tz + dz, CANOPY, true)
        }
      }
  }

  /** A burnt, leafless tree in the Ashlands. */
  deadTree(setL, tx, h, tz, r) {
    const trunk = 3 + Math.floor(r * 3)
    for (let y = h + 1; y <= h + trunk; y++) setL(tx, y, tz, CHARWOOD)
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    const a = dirs[Math.floor(r * 4) % 4], b = dirs[(Math.floor(r * 4) + 2) % 4]
    setL(tx + a[0], h + trunk - 1, tz + a[1], CHARWOOD)
    setL(tx + a[0] * 2, h + trunk, tz + a[1] * 2, CHARWOOD)
    setL(tx + b[0], h + trunk, tz + b[1], CHARWOOD)
  }

  /** A tall pale stalk under a wide glowing cap that lights the hollow at night. */
  giantMushroom(setL, tx, h, tz, r) {
    const stem = 4 + Math.floor(r * 4)
    for (let y = h + 1; y <= h + stem; y++) setL(tx, y, tz, STALK)
    const top = h + stem + 1
    const R = r > 0.5 ? 3 : 2
    for (let dz = -R; dz <= R; dz++)
      for (let dx = -R; dx <= R; dx++) {
        const d2 = dx * dx + dz * dz
        if (d2 <= (R - 1) * (R - 1) + 1) setL(tx + dx, top + 1, tz + dz, CAP, true) // dome
        if (d2 <= R * R + 1) setL(tx + dx, top, tz + dz, CAP, true) // cap
        if (d2 > (R - 1) * (R - 1) + 1 && d2 <= R * R + 1) setL(tx + dx, top - 1, tz + dz, CAP, true) // rim
      }
  }

  blossomTree(setL, tx, h, tz, r, wx, wz) {
    const trunk = 4 + Math.floor(r * 3)
    setL(tx, h, tz, SOIL)
    for (let y = h + 1; y <= h + trunk; y++) setL(tx, y, tz, PALE)
    const topY = h + trunk
    for (let dy = -2; dy <= 1; dy++) {
      const rad = dy === 1 ? 1 : dy === -2 ? 2 : 3
      for (let dz = -rad; dz <= rad; dz++)
        for (let dx = -rad; dx <= rad; dx++) {
          const d2 = dx * dx + dz * dz
          if (d2 > rad * rad + (rad > 1 ? 0 : 1)) continue
          if (d2 >= rad * rad - 1 && hash(wx + dx, wz + dz, dy, this.seed + 81) < 0.35) continue
          setL(tx + dx, topY + dy, tz + dz, BLOSSOM, true)
        }
    }
  }

  roundTree(setL, tx, h, tz, r, wx, wz) {
    const trunk = 4 + Math.floor(r * 3)
    setL(tx, h, tz, SOIL)
    for (let y = h + 1; y <= h + trunk; y++) setL(tx, y, tz, TIMBER)
    const topY = h + trunk
    for (let dy = -2; dy <= 1; dy++) {
      const rad = dy >= 0 ? 1 : 2
      for (let dz = -rad; dz <= rad; dz++)
        for (let dx = -rad; dx <= rad; dx++) {
          if (Math.abs(dx) === rad && Math.abs(dz) === rad && (dy === 1 || hash(wx + dx, wz + dz, dy, this.seed + 78) < 0.5)) continue
          setL(tx + dx, topY + dy, tz + dz, CANOPY, true)
        }
    }
  }

  paleTree(setL, tx, h, tz, r, wx, wz) {
    const trunk = 6 + Math.floor(r * 6)
    setL(tx, h, tz, SOIL)
    for (let y = h + 1; y <= h + trunk; y++) setL(tx, y, tz, PALE)
    const topY = h + trunk
    for (let dy = -3; dy <= 1; dy++) {
      const rad = dy === 1 || dy === -3 ? 1 : 2
      for (let dz = -rad; dz <= rad; dz++)
        for (let dx = -rad; dx <= rad; dx++) {
          if (Math.abs(dx) === rad && Math.abs(dz) === rad && (rad === 1 || hash(wx + dx, wz + dz, dy, this.seed + 79) < 0.6)) continue
          setL(tx + dx, topY + dy, tz + dz, CANOPY, true)
        }
    }
  }

  pine(setL, tx, h, tz, r) {
    const trunk = 6 + Math.floor(r * 3)
    setL(tx, h, tz, SOIL)
    for (let y = h + 1; y <= h + trunk; y++) setL(tx, y, tz, TIMBER)
    const topY = h + trunk
    setL(tx, topY + 1, tz, NEEDLES, true)
    setL(tx, topY + 2, tz, NEEDLES, true)
    for (let i = 0; i < trunk - 1; i++) {
      const y = topY - i
      const rad = i < 2 ? 1 : i % 2 ? 1 : 2
      for (let dz = -rad; dz <= rad; dz++)
        for (let dx = -rad; dx <= rad; dx++) {
          if (!dx && !dz) continue
          if (Math.abs(dx) + Math.abs(dz) > rad + (rad === 2 ? 1 : 0)) continue
          setL(tx + dx, y, tz + dz, NEEDLES, true)
        }
    }
  }
}

// ---------- lighting ----------

const M = 8 // how far past the chunk edges light is worked out
const RX = CS + 2 * M, RZ = CS + 2 * M, RCELLS = RX * RZ * H
const LAYER = RX * RZ // cells in one level of the region
// the region is 32 x 32 columns, so a cell's x and z come out of its index with masks and shifts
const XBITS = 5
if (RX !== 1 << XBITS || RZ !== 1 << XBITS) throw new Error('the light region must be 32 x 32 columns')
const QMASK = (1 << 18) - 1
const queue = new Int32Array(QMASK + 1)
const regIds = new Uint16Array(RCELLS)
const regSky = new Uint8Array(RCELLS)
const regBlk = new Uint8Array(RCELLS)
/** ATTEN of each cell's block, so spreading light needs one lookup instead of two. */
const regAtt = new Uint8Array(RCELLS)
/** For each column, the lowest level sunlight falls straight down to (H if none). */
const colTop = new Int32Array(LAYER)
/** The glowing cells found while filling the region, in index order. */
const glowCells = new Int32Array(RCELLS)
/** The cells of blocks that stop light without hiding what's beside them (slabs, stairs, doors), and the light they are given. */
const stopCells = new Int32Array(RCELLS)
const stopLight = new Uint8Array(RCELLS * 2)
const ridx = (rx, y, rz) => (y * RZ + rz) * RX + rx
const GLOW = new Uint8Array(BLOCKS.length)
/** 1 where sunlight falls straight through a block at full strength. */
const SKYPASS = new Uint8Array(BLOCKS.length)
BLOCKS.forEach((b, id) => {
  GLOW[id] = b.glow || 0
  SKYPASS[id] = id === AIR || id === GLASS || isPlant[id] ? 1 : 0
})

// Light spreads by raising each open neighbour to (this cell's light - the neighbour's ATTEN). The
// result is the largest value every cell can get that way, which doesn't depend on the order cells
// are taken from the queue, so only cells that can still raise a neighbour need to be queued.
function propagate(light, head, tail) {
  const att = regAtt, q = queue
  while (head !== tail) {
    const i = q[head]
    head = (head + 1) & QMASK
    const L = light[i]
    if (L <= 1) continue
    const rx = i & (RX - 1), rz = (i >> XBITS) & (RZ - 1)
    let n, nl
    // an opaque neighbour has ATTEN 255, so nl goes negative and it is never raised
    if (rx !== RX - 1) { n = i + 1; nl = L - att[n]; if (nl > light[n]) { light[n] = nl; q[tail] = n; tail = (tail + 1) & QMASK } }
    if (rx !== 0) { n = i - 1; nl = L - att[n]; if (nl > light[n]) { light[n] = nl; q[tail] = n; tail = (tail + 1) & QMASK } }
    if (rz !== RZ - 1) { n = i + RX; nl = L - att[n]; if (nl > light[n]) { light[n] = nl; q[tail] = n; tail = (tail + 1) & QMASK } }
    if (rz !== 0) { n = i - RX; nl = L - att[n]; if (nl > light[n]) { light[n] = nl; q[tail] = n; tail = (tail + 1) & QMASK } }
    if (i < RCELLS - LAYER) { n = i + LAYER; nl = L - att[n]; if (nl > light[n]) { light[n] = nl; q[tail] = n; tail = (tail + 1) & QMASK } }
    if (i >= LAYER) { n = i - LAYER; nl = L - att[n]; if (nl > light[n]) { light[n] = nl; q[tail] = n; tail = (tail + 1) & QMASK } }
  }
}

/** Fills regIds, regSky and regBlk for the chunk and the M blocks around it. */
function computeLight(nb) {
  const ids = regIds, att = regAtt, sky = regSky, blk = regBlk, q = queue
  // copy the blocks in, a row of x at a time (missing neighbours count as stone), noting what glows
  sky.fill(0)
  let glowing = 0, stopping = 0, ri = 0
  for (let y = 0; y < H; y++)
    for (let rz = 0; rz < RZ; rz++) {
      const oz = rz < M ? -1 : rz < M + CS ? 0 : 1, lz = rz - M - oz * CS
      for (let ox = -1; ox <= 1; ox++) {
        const d = nb[(oz + 1) * 3 + (ox + 1)]
        const len = ox ? M : CS
        if (!d) {
          for (let k = 0; k < len; k++, ri++) { ids[ri] = STONE; att[ri] = ATTEN[STONE]; blk[ri] = 0 }
          continue
        }
        let di = idx(ox < 0 ? CS - M : 0, y, lz)
        for (let k = 0; k < len; k++, ri++, di++) {
          const id = d[di]
          ids[ri] = id
          att[ri] = ATTEN[id]
          const g = GLOW[id]
          blk[ri] = g
          if (g) glowCells[glowing++] = ri
          if (STOPS[id]) stopCells[stopping++] = ri
        }
      }
    }
  // sunlight: full strength straight down each column until something stops it
  for (let c = 0; c < LAYER; c++) {
    let y = H - 1, i = c + (H - 1) * LAYER
    while (y >= 0 && SKYPASS[ids[i]]) { sky[i] = 15; i -= LAYER; y-- }
    colTop[c] = y + 1
  }
  // queue only the lit cells that can light something more: the bottom of each lit column, and the
  // cells beside a neighbouring column that the sun doesn't reach as far down
  let tail = 0
  for (let c = 0; c < LAYER; c++) {
    const top = colTop[c]
    if (top >= H) continue
    const rx = c & (RX - 1), rz = c >> XBITS
    let hi = top + 1
    if (rx !== RX - 1 && colTop[c + 1] > hi) hi = colTop[c + 1]
    if (rx !== 0 && colTop[c - 1] > hi) hi = colTop[c - 1]
    if (rz !== RZ - 1 && colTop[c + RX] > hi) hi = colTop[c + RX]
    if (rz !== 0 && colTop[c - RX] > hi) hi = colTop[c - RX]
    for (let y = top, i = c + top * LAYER; y < hi; y++, i += LAYER) { q[tail] = i; tail = (tail + 1) & QMASK }
  }
  propagate(sky, 0, tail)
  for (let k = 0; k < glowing; k++) q[k] = glowCells[k]
  propagate(blk, 0, glowing)
  if (stopping) lightStoppers(stopping)
}

/**
 * Light doesn't get into a block that stops it, so its own cell would stay dark and darken the faces of
 * whatever stands beside it. Each such cell takes the brightest light among the cells around it instead
 * (worked out for all of them first, so the order doesn't matter). Nothing spreads on from it.
 */
function lightStoppers(count) {
  const sky = regSky, blk = regBlk
  for (let k = 0; k < count; k++) {
    const i = stopCells[k]
    const rx = i & (RX - 1), rz = (i >> XBITS) & (RZ - 1)
    let s = 0, b = 0
    const look = (n) => { if (!STOPS[regIds[n]]) { if (sky[n] > s) s = sky[n]; if (blk[n] > b) b = blk[n] } }
    if (rx !== RX - 1) look(i + 1)
    if (rx !== 0) look(i - 1)
    if (rz !== RZ - 1) look(i + RX)
    if (rz !== 0) look(i - RX)
    if (i < RCELLS - LAYER) look(i + LAYER)
    if (i >= LAYER) look(i - LAYER)
    stopLight[k * 2] = s
    stopLight[k * 2 + 1] = b
  }
  for (let k = 0; k < count; k++) { sky[stopCells[k]] = stopLight[k * 2]; blk[stopCells[k]] = stopLight[k * 2 + 1] }
}

// ---------- meshing ----------

const AO = [0.5, 0.68, 0.84, 1]
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
export const FLOATS = 8 // x y z u v shade sky block

export const FACES = DIRS.map((n) => {
  const a = n[0] ? 0 : n[1] ? 1 : 2
  const s = n[a]
  const u = (a + 1) % 3, v = (a + 2) % 3
  let corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([cu, cv]) => {
    const p = [0, 0, 0]
    p[a] = s > 0 ? 1 : 0
    p[u] = cu
    p[v] = cv
    return p
  })
  // make the quad counter-clockwise when seen from outside
  const e1 = corners[1].map((c, i) => c - corners[0][i])
  const e2 = corners[2].map((c, i) => c - corners[0][i])
  const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
  if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) corners = [corners[0], corners[3], corners[2], corners[1]]
  return {
    n,
    slot: a === 1 ? (s > 0 ? 0 : 2) : 1,
    light: a === 1 ? (s > 0 ? 1 : 0.55) : a === 0 ? 0.8 : 0.68,
    corners: corners.map((p) => {
      const du = [0, 0, 0], dv = [0, 0, 0]
      du[u] = p[u] ? 1 : -1
      dv[v] = p[v] ? 1 : -1
      const side1 = [n[0] + du[0], n[1] + du[1], n[2] + du[2]]
      const side2 = [n[0] + dv[0], n[1] + dv[1], n[2] + dv[2]]
      const corner = [n[0] + du[0] + dv[0], n[1] + du[1] + dv[1], n[2] + du[2] + dv[2]]
      const tu = a === 1 ? p[0] : a === 0 ? p[2] : p[0]
      const tv = a === 1 ? p[2] : 1 - p[1]
      return { p, side1, side2, corner, tu, tv }
    }),
  }
})

// two crossed quads for plants, each listed both ways round
const CROSS = [
  [[0.15, 0, 0.15], [0.85, 0, 0.85], [0.85, 1, 0.85], [0.15, 1, 0.15]],
  [[0.85, 0, 0.15], [0.15, 0, 0.85], [0.15, 1, 0.85], [0.85, 1, 0.15]],
]

export const ATLAS_COLS = 8, ATLAS_ROWS = 48

export function tileUV(tile) {
  const tw = 1 / ATLAS_COLS, th = 1 / ATLAS_ROWS
  const ex = 0.5 / (ATLAS_COLS * 16), ey = 0.5 / (ATLAS_ROWS * 16)
  return { u0: (tile % ATLAS_COLS) * tw + ex, v0: Math.floor(tile / ATLAS_COLS) * th + ey, du: tw - 2 * ex, dv: th - 2 * ey }
}

// Tables for meshChunk, worked out once from FACES and tileUV so the numbers are exactly the same.
// For face f and corner k (index f * 4 + k): where the corner is, its texture corner, and the
// region-index offsets and y steps of the two blocks beside it and the one diagonal from it.
const FACE_OFF = new Int32Array(6), FACE_DY = new Int32Array(6), FACE_SLOT = new Int32Array(6)
const CP0 = new Int8Array(24), CP1 = new Int8Array(24), CP2 = new Int8Array(24), CTU = new Int8Array(24), CTV = new Int8Array(24)
const S1_OFF = new Int32Array(24), S1_DY = new Int32Array(24), S2_OFF = new Int32Array(24), S2_DY = new Int32Array(24)
const CN_OFF = new Int32Array(24), CN_DY = new Int32Array(24)
/** A face's light times each ambient-occlusion level, at f * 4 + level. */
const SHADE = new Float64Array(24)
const regOff = (d) => d[0] + d[2] * RX + d[1] * LAYER
FACES.forEach((f, fi) => {
  FACE_OFF[fi] = regOff(f.n)
  FACE_DY[fi] = f.n[1]
  FACE_SLOT[fi] = f.slot
  f.corners.forEach((c, k) => {
    const j = fi * 4 + k
    CP0[j] = c.p[0]; CP1[j] = c.p[1]; CP2[j] = c.p[2]; CTU[j] = c.tu; CTV[j] = c.tv
    S1_OFF[j] = regOff(c.side1); S1_DY[j] = c.side1[1]
    S2_OFF[j] = regOff(c.side2); S2_DY[j] = c.side2[1]
    CN_OFF[j] = regOff(c.corner); CN_DY[j] = c.corner[1]
    SHADE[j] = f.light * AO[k]
  })
})
const TILES = ATLAS_COLS * ATLAS_ROWS
const TILE_U0 = new Float64Array(TILES), TILE_V0 = new Float64Array(TILES), TILE_DU = new Float64Array(TILES), TILE_DV = new Float64Array(TILES)
for (let t = 0; t < TILES; t++) {
  const { u0, v0, du, dv } = tileUV(t)
  TILE_U0[t] = u0; TILE_V0[t] = v0; TILE_DU[t] = du; TILE_DV[t] = dv
}
// each block's [top, side, bottom] tiles and whether it lies flat, read here rather than from BLOCKS,
// whose objects come in many shapes and are slow to read in a hot loop
const BLOCK_TILES = new Int16Array(BLOCKS.length * 3), FLAT = new Uint8Array(BLOCKS.length)
BLOCKS.forEach((b, id) => {
  if (b.tiles) for (let k = 0; k < 3; k++) BLOCK_TILES[id * 3 + k] = b.tiles[k]
  FLAT[id] = b.flat ? 1 : 0
})
// Natural blocks whose pictures have no "up": like Minecraft's grass, dirt and sand, each block turns the picture on
// its top and bottom a random quarter turn (no mirror), so the same 16 pixels don't repeat in a visible grid.
// Sides stay upright, as they do there.
const TURNED = new Uint8Array(BLOCKS.length)
for (const name of ['Moss', 'Soil', 'Stone', 'Sand', 'Snow', 'Rubble', 'Clay', 'Glowmoss', 'Basalt', 'Ash', 'Mud', 'Mire moss', 'Ice']) {
  const id = BLOCKS.findIndex((b) => b.name === name)
  if (id > 0 && BLOCKS[id].tiles) TURNED[id] = 1
}
// the two ways a quad's corners are split into triangles, and both windings of a plant's quad
const SPLIT = new Int8Array([0, 1, 2, 0, 2, 3]), SPLIT_FLIP = new Int8Array([1, 2, 3, 1, 3, 0])
const BOTH_WAYS = new Int8Array([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2])
const SQUARE = [[0, 0], [1, 0], [1, 1], [0, 1]]
const PLANT_UV = [[0, 1], [1, 1], [1, 0], [0, 0]]
// per corner of the face being built: ambient occlusion level, sky and block light
const cAO = new Int32Array(4), cSky = new Float64Array(4), cBlk = new Float64Array(4)

// Vertices are written into these and copied out at the end; they only ever grow.
let scratchOpaque = new Float32Array(1 << 16), scratchWater = new Float32Array(1 << 14)
/** Room for at least one more block's vertices (6 faces of 6 vertices). */
const BLOCK_FLOATS = 6 * 6 * FLOATS
function grow(a) {
  const b = new Float32Array(a.length * 2)
  b.set(a)
  return b
}

/** Room for the most floats one shaped block can write: ten boxes of six faces. */
const SHAPED_FLOATS = 10 * 6 * 6 * FLOATS
const FACE_AXIS = DIRS.map((n) => (n[0] ? 0 : n[1] ? 1 : 2))

/** What the named parts of a shaped block (see shapes.js) are made of; `v` is the block's small number. */
const ACCENT = { plank: 9, soil: 2, stone: 3, water: 5, glass: 11, leaf: HOMETILE.leaf, bloom: HOMETILE.bloom, wax: HOMETILE.wax, fire: HOMETILE.fire, globe: HOMETILE.globe,
  clock: HOMETILE.clock, metal: HOMETILE.metal, pot: HOMETILE.pot }
const LIGHT_COLOURS = [0, 1, 7, 8, 11, 15]
function accentTile(tag, v) {
  if (tag === 'cloth') return COLOR_TILE0 + (v & 15)
  if (tag === 'stripe') return COLOR_TILE0 + (LIGHT_COLOURS.includes(v & 15) ? 3 : 0)
  if (tag === 'paint') return HOMETILE.paint0 + (v & 3)
  return ACCENT[tag]
}

/**
 * Writes the faces of the shaped block at (wx, wy, wz), whose cell in the light region is `ri`, from
 * `n` on in `out`; returns where the next vertex goes. Each box face is flat shaded with the brightest
 * light of its own cell and the one it looks into, and its picture is laid on by where the face is in
 * the cell, so a slab's side shows half a plank and a door's edge a thin strip of its picture.
 */
function meshShaped(out, n, world, wx, wy, wz, id, ri) {
  let boxes = world.shapeAt(wx, wy, wz)
  if (!boxes) return n
  const kind = SHAPE_OF[id]
  const st = world.states
  const v = st?.variant(wx, wy, wz) || 0
  if (HOLDERS[kind]) {
    // what is held (in a frame, aquarium, mount...) is a thin picture of it: a seventh number on a box names its own tile
    const held = st?.get(wx, wy, wz)?.s?.[0]
    const tile = held && BLOCKS[held.id]?.tiles ? BLOCKS[held.id].tiles[BLOCKS[held.id].item ? 0 : 1] : -1
    if (tile >= 0) boxes = [...boxes, [...turnBox(HOLDERS[kind], st.facing(wx, wy, wz)), tile]]
  }
  const ids = regIds, sky = regSky, blk = regBlk
  for (const b of boxes) {
    for (let f = 0; f < 6; f++) {
      const dir = DIRS[f], a = FACE_AXIS[f]
      const plane = dir[a] > 0 ? b[a + 3] : b[a]
      const ny = wy + dir[1], fi = ri + FACE_OFF[f]
      // a face lying on the edge of the cell is hidden by an opaque block just past it
      if ((dir[a] > 0 ? plane >= 1 : plane <= 0) && (ny < 0 || (ny < H && OCC[ids[fi]]))) continue
      let s = sky[ri], l = blk[ri]
      if (ny >= H) s = 15
      else if (ny >= 0) { if (sky[fi] > s) s = sky[fi]; if (blk[fi] > l) l = blk[fi] }
      const tile = typeof b[6] === 'string' ? accentTile(b[6], v) : b[6] ?? BLOCK_TILES[id * 3 + FACE_SLOT[f]]
      const u0 = TILE_U0[tile], v0 = TILE_V0[tile], du = TILE_DU[tile], dv = TILE_DV[tile]
      const corners = FACES[f].corners
      for (let m = 0; m < 6; m++) {
        const c = corners[SPLIT[m]].p
        const qx = c[0] ? b[3] : b[0], qy = c[1] ? b[4] : b[1], qz = c[2] ? b[5] : b[2]
        out[n] = wx + qx; out[n + 1] = wy + qy; out[n + 2] = wz + qz
        out[n + 3] = u0 + (a === 0 ? qz : qx) * du
        out[n + 4] = v0 + (a === 1 ? qz : 1 - qy) * dv
        out[n + 5] = SHADE[f * 4 + 3]; out[n + 6] = s / 15; out[n + 7] = l / 15
        n += 8
      }
    }
  }
  return n
}

/** Builds { opaque, water } Float32Arrays of FLOATS per vertex. */
export function meshChunk(world, chunk) {
  const { cx, cz, data } = chunk
  const nb = []
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) nb.push(world.getChunk(cx + dx, cz + dz)?.data)
  computeLight(nb)
  const ids = regIds, sky = regSky, blk = regBlk
  // keep this chunk's own light (sky << 4 | block) for lighting things that move
  const keep = chunk.light || (chunk.light = new Uint8Array(CS * CS * H))
  for (let y = 0; y < H; y++)
    for (let z = 0; z < CS; z++) {
      let i = ridx(M, y, z + M), k = idx(0, y, z)
      for (let x = 0; x < CS; x++, i++, k++) keep[k] = (sky[i] << 4) | blk[i]
    }

  let opaque = scratchOpaque, water = scratchWater, on = 0, wn = 0
  const x0 = cx * CS, z0 = cz * CS

  for (let y = 0; y < H; y++) {
    for (let z = 0; z < CS; z++) {
      let ri = ridx(M, y, z + M), di = idx(0, y, z)
      for (let x = 0; x < CS; x++, ri++, di++) {
        const id = data[di]
        if (id === AIR) continue
        if (on + BLOCK_FLOATS > opaque.length) opaque = scratchOpaque = grow(opaque)
        if (wn + BLOCK_FLOATS > water.length) water = scratchWater = grow(water)

        if (isPlant[id]) {
          const sk = sky[ri] / 15, bl = blk[ri] / 15
          const tile = BLOCK_TILES[id * 3]
          const u0 = TILE_U0[tile], v0 = TILE_V0[tile], du = TILE_DU[tile], dv = TILE_DV[tile]
          if (FLAT[id]) {
            // lying flat just above the water, turned a random way
            const turn = Math.floor(hash(x0 + x, z0 + z, y, 93) * 4)
            for (let m = 0; m < 12; m++) {
              const k = BOTH_WAYS[m]
              const [u, v] = SQUARE[(k + turn) % 4]
              opaque[on] = x0 + x + SQUARE[k][0]; opaque[on + 1] = y - 0.08; opaque[on + 2] = z0 + z + SQUARE[k][1]
              opaque[on + 3] = u0 + u * du; opaque[on + 4] = v0 + v * dv
              opaque[on + 5] = 0.95; opaque[on + 6] = sk; opaque[on + 7] = bl
              on += 8
            }
            continue
          }
          // a small per-plant offset so fields don't look like a grid
          const jx = (hash(x0 + x, z0 + z, y, 91) - 0.5) * 0.3, jz = (hash(x0 + x, z0 + z, y, 92) - 0.5) * 0.3
          for (const q of CROSS)
            for (let m = 0; m < 12; m++) {
              const k = BOTH_WAYS[m], p = q[k]
              opaque[on] = x0 + x + p[0] + jx; opaque[on + 1] = y + p[1]; opaque[on + 2] = z0 + z + p[2] + jz
              opaque[on + 3] = u0 + PLANT_UV[k][0] * du; opaque[on + 4] = v0 + PLANT_UV[k][1] * dv
              // 0.921 marks a plant's top corners, which the shader sways in the wind; glowing plants hold still
              opaque[on + 5] = GLOW[id] ? 1.75 : p[1] ? 0.921 : 0.92; opaque[on + 6] = sk; opaque[on + 7] = bl
              on += 8
            }
          continue
        }

        if (SHAPED[id]) {
          while (on + SHAPED_FLOATS > opaque.length) opaque = scratchOpaque = grow(opaque)
          on = meshShaped(opaque, on, world, x0 + x, y, z0 + z, id, ri)
          continue
        }

        const isWater = id === WATER
        const out = isWater ? water : opaque
        let n = isWater ? wn : on
        const lowTop = isWater && (y + 1 >= H || ids[ri + LAYER] !== WATER)
        const ht = HT[id]
        const glow = GLOW[id] !== 0, evenLight = isWater || glow
        for (let f = 0; f < 6; f++) {
          const dy = FACE_DY[f], ny = y + dy, fi = ri + FACE_OFF[f]
          const nid = ny < 0 ? STONE : ny >= H ? AIR : ids[fi]
          // a low block's top is always seen; its sides hide only behind solid blocks
          if (nid !== AIR && (OCC[nid] || (nid === id && ht === 1)) && !(ht < 1 && dy === 1)) continue
          // each corner's light is the average over the open blocks among: the one the face looks
          // into, the two beside the corner, and the diagonal one (unless both sides are closed)
          let fs = 0, fb = 0, fc = 0
          if (!OCC[nid]) {
            fc = 1
            if (ny >= H) fs = 15
            else { fs = sky[fi]; fb = blk[fi] }
          }
          for (let k = 0; k < 4; k++) {
            let s = fs, b = fb, c = fc, ao = 3
            if (!evenLight) {
              const j = f * 4 + k
              const y1 = y + S1_DY[j], y2 = y + S2_DY[j], y3 = y + CN_DY[j]
              const i1 = ri + S1_OFF[j], i2 = ri + S2_OFF[j], i3 = ri + CN_OFF[j]
              // below the world counts as stone, above it as open sky
              const o1 = y1 < 0 ? 1 : y1 >= H ? 0 : OCC[ids[i1]]
              const o2 = y2 < 0 ? 1 : y2 >= H ? 0 : OCC[ids[i2]]
              const o3 = y3 < 0 ? 1 : y3 >= H ? 0 : OCC[ids[i3]]
              ao = o1 && o2 ? 0 : 3 - (o1 + o2 + o3)
              if (!o1) { c++; if (y1 >= H) s += 15; else { s += sky[i1]; b += blk[i1] } }
              if (!o2) { c++; if (y2 >= H) s += 15; else { s += sky[i2]; b += blk[i2] } }
              if (!(o1 && o2) && !o3) { c++; if (y3 >= H) s += 15; else { s += sky[i3]; b += blk[i3] } }
            }
            cAO[k] = ao
            cSky[k] = c ? s / c / 15 : 0
            cBlk[k] = c ? b / c / 15 : 0
          }
          const split = cAO[0] + cAO[2] < cAO[1] + cAO[3] ? SPLIT_FLIP : SPLIT
          const tile = BLOCK_TILES[id * 3 + FACE_SLOT[f]]
          const u0 = TILE_U0[tile], v0 = TILE_V0[tile], du = TILE_DU[tile], dv = TILE_DV[tile]
          // the sides of a low block show the bottom of their picture
          const lowSide = ht < 1 && dy === 0
          // 0 to 3 quarter turns, the same for a block's top and bottom
          const turn = TURNED[id] && FACE_SLOT[f] !== 1 ? Math.floor(hash(x0 + x, z0 + z, y, 94) * 4) : 0
          for (let m = 0; m < 6; m++) {
            const k = split[m], j = f * 4 + k, py = CP1[j]
            let tu = CTU[j], tv = CTV[j]
            if (turn) {
              const t0 = tu
              if (turn === 1) { tu = 1 - tv; tv = t0 } else if (turn === 2) { tu = 1 - tu; tv = 1 - tv } else { tu = tv; tv = 1 - t0 }
            }
            out[n] = x0 + x + CP0[j]
            out[n + 1] = y + (lowTop && py ? 0.88 : py * ht)
            out[n + 2] = z0 + z + CP2[j]
            out[n + 3] = u0 + tu * du
            out[n + 4] = v0 + (lowSide ? 1 - (1 - tv) * ht : tv) * dv
            out[n + 5] = glow ? 2 : SHADE[f * 4 + cAO[k]]
            out[n + 6] = cSky[k]
            out[n + 7] = cBlk[k]
            n += 8
          }
        }
        if (isWater) wn = n
        else on = n
      }
    }
  }
  return { opaque: opaque.slice(0, on), water: water.slice(0, wn) }
}

// ---------- map ----------

/** Average colour of each atlas tile, for drawing the map. */
export function tileColors(atlas) {
  const g = atlas.getContext('2d')
  const img = g.getImageData(0, 0, atlas.width, atlas.height).data
  const out = []
  for (let t = 0; t < ATLAS_COLS * ATLAS_ROWS; t++) {
    const ox = (t % ATLAS_COLS) * 16, oy = Math.floor(t / ATLAS_COLS) * 16
    let r = 0, gg = 0, b = 0, n = 0
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const i = ((oy + y) * atlas.width + ox + x) * 4
        if (img[i + 3] < 128) continue
        r += img[i]; gg += img[i + 1]; b += img[i + 2]; n++
      }
    out.push(n ? [r / n, gg / n, b / n] : [0, 0, 0])
  }
  return out
}

/** A 16x16 picture of a chunk seen from above (RGBA), shaded by height and slope. */
export function chunkMap(chunk, colors) {
  const out = new Uint8ClampedArray(CS * CS * 4)
  const tops = new Int16Array(CS * CS)
  const { data } = chunk
  for (let z = 0; z < CS; z++)
    for (let x = 0; x < CS; x++) {
      let y = H - 1
      let depth = 0, id = AIR
      for (; y >= 0; y--) {
        id = data[idx(x, y, z)]
        if (id === AIR) continue
        if (id === WATER) { depth++; continue }
        break
      }
      const top = y + depth
      tops[z * CS + x] = top
      let c = id === AIR ? [20, 24, 32] : colors[BLOCKS[id].tiles[0]]
      if (depth) {
        const w = Math.min(0.85, 0.45 + depth * 0.08)
        c = [c[0] + (46 - c[0]) * w, c[1] + (132 - c[1]) * w, c[2] + (186 - c[2]) * w]
      }
      // lighter when high, and lit from the north-west across slopes
      let k = 0.8 + Math.max(-0.25, Math.min(0.3, (top - SEA) / 70))
      if (!depth && x > 0 && z > 0) {
        const slope = top - (tops[(z - 1) * CS + x] + tops[z * CS + x - 1]) / 2
        k += Math.max(-0.2, Math.min(0.2, slope * 0.08))
      }
      const i = (z * CS + x) * 4
      out[i] = c[0] * k; out[i + 1] = c[1] * k; out[i + 2] = c[2] * k; out[i + 3] = 255
    }
  return out
}

// ---------- textures ----------

function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k, c[3] ?? 255]
const NONE = [0, 0, 0, 0]

/**
 * The hand tools are drawn pixel by pixel in Pixel Studio (kit "VV tools") and every one fills the same
 * diagonal, handle end at the bottom left, head or tip at the top right. In the grids: i is the outline,
 * a-d the wooden handle (dark to light) and e-h the head (dark to light). `head` is the tier's colour.
 */
const TOOL_GRIDS = {
  shovel: [
    '................', '..........iiii..', '.........ihggfi.', '........ihggffi.', '.......ihggfffi.', '......iiggfffei.',
    '........ifffei..', '.......iaifei...', '......ici.ii....', '.....ici..i.....', '....ici.........', '...ici..........',
    '..ici...........', '.ici............', 'ici.............', '.i..............',
  ],
  pick: [
    '................', '................', '....iiiiii......', '...ihhggggii....', '....iiiiggggi...', '........iiffi...',
    '........iciffi..', '.......iciiffi..', '......ici..ifi..', '.....ici...ifi..', '....ici....iei..', '...ici.....iei..',
    '..ici.......i...', '.ici............', 'ici.............', '.i..............',
  ],
  axe: [
    '........i.......', '.......ihi......', '......ihggi.....', '.....ihggfi.....', '....ihggfffi....', '.....igfffei....',
    '......iifeeei...', '.......iceei....', '......iciii.....', '.....ici........', '....ici.........', '...ici..........',
    '..ici...........', '.ici............', 'ici.............', '.i..............',
  ],
  sword: [
    '................', '................', '...........iii..', '..........ihgi..', '.........ihgfi..', '........ihgfi...',
    '.......ihgfi....', '......ihgfi.....', '..i..ihgfi......', '.iciihgfi.......', '..icigfi........', '...icii.........',
    '..icici.........', '.ici.ici........', 'ici...i.........', '.i..............',
  ],
}

const HANDLE_TONES = { a: [74, 48, 28], b: [110, 74, 42], c: [150, 104, 60], d: [184, 134, 80] }
const HEAD_TONES = { e: 0.62, f: 0.86, g: 1.12, h: 1.4 }


// stem shapes for plants: true where a pixel is part of the stalk
const grassBlade = (x, y, t) => t.blades.some(([bx, h, lean]) => y >= 16 - h && Math.round(bx + (16 - y) * lean) === x)

const SOIL_TOP = '8f5c457c503c704836764b39794e3a754c39915d467e513d7a4f3b794e3b744a387048378a58438b59446f47367c4f3c8857426c463583543f6d463571493788574283544080533e8957436d46358354408756417148367e503d89705f7a4f3b7a4e3c8a594367413280523f704836764c3a7a4e3b754b39784d3a7c4f3c7d503c9278667a4e3b764c39886f5e83543f6f47366a44338455408f5b457e513e754b39734938764b398e5c459a7f6a8e5a447149376440308757428454407149377048377c503c885742955f487c4f3c70483684554080513e774c39744b386f473586564170483680523e8a72607b4e3c7c4f3d905c47714937754b38714937794e3b6f4736754a38855540724937915d46875741875642905c467a4e3b784d3b8756419379666b45346e47358555417d503c7e513d6d46346743327349389077646f47368b72607c4f3c64403181533f8354408958427048368958427d503c8a59437f513e875641734a387248377d503c7f523d7b4f3c754b387d503c794d3b774c39734937774c396e47368b594380523e8c5a44865641957b688f5c4581533f7b4e3b82533f7b4f3c6541316742327048377b4f3b9379667148367d4f3c754c397e513d734a388656416d46347e503c744a38764b397f513d8a72607c4f3c784d3a7349388858428757428556407a4f3c7e513c7e513e6e4635764c39774d3a724a388f7664764b38734a388857426c45347e503d895843905c45724938875742784c3a84544085554080533f6641327d513d784d3a7048377b4f3c917764784d3b764c398d7462714936784d3a8f76647048378a58446e47358958427c4f3c85554080523e6c45357b4e3c7c4f3c7d503d915d467149377349378455406e4736845540794d3b724937905d46774b397249378455408e5c447d503c855641977d696b45346c45348354408b5a44895842744b38855540855540774d396a43348c5a446b453481523f744a387e513d73493770483680523e7d503d925e47734a388e5b457f513e734a387149378857417248378a5843845541794d3a80513e'
const STONE_TILE = '767b88797f8d7e84927c8290848a99818794787d8a7a7f8c8187957a7f8d818795787e8b7c828f7a808d7b818f777c897d83917579878086947f85927b818f787e8b7e8492828997787e8b828897757b888187957d83907a808d787e8c797f8b7e8493797f8d7a808e767c89747a877e84937d83907f85927d8391838897787e8a7b818f7b808e7f85927b818f797f8c7f8593777d8a7a808e83899771768379808d7d83917c828f7b818e787e8b767c897a808d767b89848a997f84927c82907c818f787d89757a877b82907c83907e8391797e8b787e8b777d8a808794787e8b7d8391767b88848a987c818f797e8c7d83917d82907d8290777d8b8187957378857d83917378857278848087957c83907f8593787f8b7c828f7f84937479867c818f7b818e7b818e767d89787e8b7d83907c828f767c887a808d7378848086947e8491838996757a877c828f7f85937c8290797f8d8187947d83907d838f7f85927d83907e8492767c89787d8b808694767b88828795737784777c897e84927b818e797f8c818695787e8b7a808e8086947d83917e8491818795787d8a7e8391777d8a808694757b887e84917d828f7a808e7c828f7e84927c828f7b818e787e8b7377847d82907c82907a7f8d8288968288977b818e7e83918086947a7f8d878c9b7b808d7f8492747a887a808d7b818e797f8d7d8391797e8b797f8c7f85937b808e737986797f8c8085937c828f828897787f8c737985767b88757a87727784787f8c7f85937f85928288967e83927378857f8694818795757b887f85947b818f838997727784808694787d8a7a7f8c7f85938086947d8391767b887176837d8490797e8b7a7f8d767c8979808d707582888e9d808593777c897e8492787d8b808794747a867f8593787f8b757b87757a877a808d7a808d7a7f8d8085937277847f8593808694787e8c8187957b818e7f8593777d8a828896767b887e8391797f8c7a7f8d787e8b787e8c7b818f797e8b7a808e767a88858c9a7e8491838997767c897a7f8d757b887e83927a7f8d8187957b808d7b818e7b818f7e8493'
const fixedTile = (data, x, y) => {
  const i = (y * 16 + x) * 6
  return [0, 2, 4].map((k) => parseInt(data.slice(i + k, i + k + 2), 16))
}
// hand-tuned 16x16 tiles (hex rgb). Low contrast with no big shapes or single bright/dark pixels,
// so the quarter-turn rotation of ground blocks does not show a grid or repeated stamps.
const FIXED_TILES = {
  14: '727a8b737c8c6269776f77877078886b73835a606d676f7e646c7a6e7686717989717a8a6e76866168756f77875d63716f7787707887616876686f7e717989646b79727a8a5a606d626977727b8b69707f757e8f707888616876626977737b8c6a71806c73836067746d7584656d7b767f90767e8f777f90727b8b747c8c747c8c636a7853596568707e6067755e6573585e6a616876727a8a6c7483616876778091737c8c778091757d8e7a839559606c6f77875b616e666e7c68707e666d7c6a71806066747179897078887780916b73826a72816c7483656c7a686f7e6e76866b728259606d6c73836a71806b72815e64726067756b73826f77876f778769707f757d8e767e8f666d7c6c73836c74847078885a606d6a72816b738269707f686f7e6e768668707f727a8a747c8c7a83957981937982937d8697575e6a5c626f5f6673656c7a5d64715c63706168767078886a71806c73835d63706c7483686f7e68707f788091656c7b5d6371717a8a7078886c73835c6370747d8d6d75846067757179897078885a606d717989676e7c68707f595f6c7881927b84955b626f6e76856c7383646b79737b8c6e76866e7585727a8a6e7686727b8b666d7c656c7a555b675d64717a83947982937b84965b616e585e6b656c7a7078886f77865c63706f778769707f6a72815d63705c62706b73826c7383737b8b737b8b778091676e7c788092798293646b795d6471727a8a6168766d7484676e7d5e65736c73836a72816b72815b626f575d6a646b796c7483777f907e8799767e8f6f77877078887179896d75847179895e64725b616e68707f6f7787575d69666e7c6b7382565c697b84957e8799676e7d747c8d757e8e7179896067745b616e6e7585676e7d68707f5a606d616876686f7e6a7180686f7e7b8496838d9f636a78707888737b8c616876707887717989636a787078886c74836067756a7180585f6b5e6472727a8a777f90626977707888727a8a6b7282656c7a6d75846a7281737c8c6a71815d6471697180656d7b676f7d6f7787737c8c727a8b5e65726c73836d7585',
  15: 'b87867bb7968bc7968bd7a69bc7968bc7a69c07c6bbe7b6ab97867bd7b69ba7867bf7c6ac07c6bb87766bf7c6abc7968bc7968bb7968b97867b77666c07c6bc07c6bc07c6bbd7a69bf7b6abe7b6aba7967bd7a69b97867bb7868bc7a69bb7968be7b6abc7a68be7b6abc7969bc7968ba7867ba7867bb7968be7b69bf7b6abe7b69bd7a6ab87867bf7c6abd7a69b97867b97767b97867b97767b97866ba7867bf7b6abc7a68bf7c6ac17c6bc07d6bba7967bb7968bd7a69c07d6bbd7a69bc7a69c07c6abb7967b97867be7b6abd7a69b97867be7a6aba7968be7b6abc7968ba7867ba7967c17c6bc07c6bbc7968b87767bc7968bd7a69b87867bc7a69c07c6bbc7968bb7968c17d6bbe7a6ab87666be7b69bb7968b87766bc7969bd7a69bf7c6ab97867ba7868bc7a69bc7a69ba7967c17c6bbf7c6abb7868ba7867ba7868c17d6bc07c6abc7969b97767c17d6bba7867bf7c6ab97867bf7b6abf7b6ab97867ba7867b97766bb7868c17c6bbb7968bc7a68ba7867c07c6bc07c6abb7968bb7967bb7868bd7a69be7b69bf7b6abe7b6ac17d6bb97867bc7a69be7b6abb7968b97766b77766ba7868bf7b6ab87766c17d6bbb7968c07c6bc07c6aba7868ba7868b97767ba7867bf7c6abb7968be7b6ac07c6abc7a68b87767bd7b69bb7968be7b69bc7969bd7b69c17c6bbf7c6abe7c6abc7968ba7968ba7867ba7867bc7968ba7868bd7a69be7b69b97867b97867be7b6ab97767ba7867be7b69bb7967bd7a69bd7a69bf7b6abe7b6abf7b6abe7c6abc7969ba7868c17e6bba7868ba7867b97867be7b69bf7b6aba7968be7b6aba7867b87767ba7867bb7968bb7968bd7a69bf7b6ab97867ba7968bc7968c07c6bc17d6bc07c6bc17d6bc17d6cbd7a69be7a69b87766bd7a69bb7867b97867b97867bc7a68c07c6bb87766b87767ba7868bd7a69c07c6bc17d6bba7868bc7969bc7969bc7a68be7b6aba7868ba7867b97767bb7968bd7b69bd7a69bb7968be7a6abc7a69bd7a69ba7867b97767bc7969bb7968c07c6bbc7a68ba7968b87766be7b69c07c6abf7b6abe7b69bf7b6abc7969bb7968',
  23: 'cec8bbd2ccbfdbd5c7d3cdc0e1dbcdddd7c9ccc6badbd5c8ded8cbdad5c7dcd6c8dbd5c8d9d3c5d2ccbfd6d1c3ded8cbdad4c7d1cbbf5c59545d5b55d2ccbfd2ccbfdbd5c7dcd6c9d2ccbfdad4c6d5cfc2e1dbcdd8d2c5e0daccdad5c7d4cec1d1cbbecec8bcddd7cad8d2c5dad4c7d7d1c4cfcabdd1cbbecfc9bcd6d0c3d4cfc1cfc9bcdfd9cbcfcabdddd7c9dfd9cbd6d0c3d7d1c4cec9bccec8bbd9d3c6d0cabdd8d2c557554f5d5b55d0cabdd7d2c4d4cec1cfcabde0dacdcfc9bcd4cec1d5cfc2dfd9ccd7d2c4e1dbcdd8d2c4e0dacccdc8bbd8d2c5d6d0c3cfc9bce0daccd1ccbfd5d0c2dbd5c8dad4c7d2cdc0dbd5c8ccc6badad4c7cec9bcdfd9cbcdc7bbded8cadbd6c8dad4c7d7d2c4e1dbcdd2ccbfdfd9cbcec8bbd8d2c5d5cfc2d8d3c55957515c5954dad4c6cdc7bbe1dbcdcfcabddcd6c8ddd7c9e1dbcddfd9ccd5d0c3ded8cad0cbbeded8cad3cdc0d5cfc2d8d2c5d9d3c5dcd6c8d3cec0cec9bcdcd6c9d7d2c4cfc9bcd5cfc2d1ccbfdbd5c7dfd9ccd9d3c6d6d0c3d0cabddcd6c9d7d1c4d9d3c5d9d3c6d6d0c3d4cec1d5cfc2ddd7c9ccc7bae1dbcdd0cabddbd5c8cfc9bddbd5c8dfd9ccd3cdc0cfcabdcdc7bbe2dccedad4c7d5cfc2d4cfc2cfcabdd0cbbed5cfc2d9d3c5d6d0c3ccc7bad7d1c4d8d2c5ddd7c9ded8cbd4cfc2ded8cacdc7bad6d0c356544f5a58525e5c565b5853dbd5c7d3cdc0d5cfc2d4cec1d8d2c5d4cec1dfd9cbd3cdc0d0cabddcd6c8dbd6c8dcd6c8dcd6c8d2cdc0ddd7c9d0cbbedbd5c8d2ccbfd5cfc2d8d2c5ddd7cacfc9bddfdaccccc7bae0daccd1cbbedbd5c7cdc8bbdbd5c7ccc7bad6d0c3d8d3c5e1dbcddbd5c7ccc7bacbc6b9cdc8bbd9d3c6ded8cbdad5c7dad4c7d9d3c6d9d4c6cdc7bacdc8bbd5cfc2ddd7cad8d3c5cfc9bce2dccee2dcceded8cadad4c75e5c56595751d8d3c5ccc7baccc6bad7d1c4e0dacccfc9bde0daccdad5c7d5d0c2cfcabdd4cec1dbd6c8dcd6c8dad4c6dcd6c8cfc9bdccc7bad5d0c2cec9bcd0cabdddd7c9dbd5c7d9d3c6d8d3c5d7d1c4dad5c7ded8cae2dcced7d1c4dbd5c7ccc6bae1dbcddcd7c9',
  41: '60a796387678316a6d336d7028575b2c5f633370742d6265295a5e316b702653562652562e6569336e732c6065336c6f2e6366356f7160a696336a6c2d60642d62662e65692e656929595d2c60642e636629585a2e626530676a336e71336c6e2754582d606329555760a5942b5b5d2c5f612c616526535728575b28575b2a595c5ea3932a595b2c5e615fa5952c5e612a5c60346e713166683771725fa59532696d30686d316b6f28585c2f676b2b5a5d2c5d602f636630666831686b31686b2b5d613775795fa696346c6f316769306667346f722e646928575b30686d2552552a5b5f31696c3066683571752a5d60265357336e712f666931696c2a5a5d5fa69631686b2c5e602c5e612d606326515529595c2f64685ea5952c5d5f2e65692a5c60326e722a5b5e316a6e2f64672a5b5d3b7b7d3166685ea3933166682f63652e6163316769326a6d30676a30686c2752552c5e6129595d2a5c602a5c5f28565a326a6d5fa4952957593065675ea4945da39326535527565a2a5d612b5d605fa6963571742d626530686d2d626629595d32696d336e7129585b2e63662f62643167692d5f622f676c2e6468347074346f72397b7f2f676b306769336d70316a6d30686d316a6f30686c306a6e2c62662c61652f676b316c702f6569377579326c6f2f676b2a5c602f62665fa69630676a337175316a6f2d61652b5e622c5f632a5a5d2b5c5f34707330686b2f646730666a2d62672a5b5f2e62652b5d602f64662e64692e62652754562e60612753562c5c5e5ea5952c5e61346d715fa5952d5e612d62662a5b5f295b5f275558255255295b5e2f62645fa494356b6b5fa493306262336a6b346d6f2f64682d6164244e51295a5e27555926525529585a2753562957592f63645ea3935fa3922e5d5d5ea2915ea39329585a244e522550522a5c5f295a5e2a5b5f2d63672e63665ea595336e7231696c306465346d6e5fa3932d5d5e2b595b2c5d60295a5e2b5e62377477346f732f666b2f666a30676a2f666937777b30696e2a5d603671752f64682f63662a5c60326d7236767b316a6c',
  45: '3e3b453c3a422e2d322f2e35312f373937402d2b323332393a384038363e3a373f32313738363d2a282e2e2c323e3c453c394234323a36353c36343b302e342a292f3230372f2e3337363d3d3b4437343c35343a312f362c2a30312f362e2b32302d353d3a4237353d312f363c3a4138353d34323a3b394136343a35333a2c2b3139373f38373e302f3639373e36343c3431392c2a3036343b3532393331383c39423331373e3c433f3d462a282e343239312f363e3c4437363d35333934313936333b2f2d333b38402f2d3339373e312f353b39423a3940333138323037333138343238312f3632313737353c3d3a4437353d302e343a373f3a383f3d3b43302d3437353d2b2a2f343239302e34302f3538363e2e2c323332383e3c45302f363330383e3c452c2a313c39412e2e3337343b3332392e2c3326252a403e46302e353f3d4527252a312f363d3b42312f372f2d3539373e3331382d2c323f3d45312f352e2d3232303634323836343a302e343433392d2c3236343b38353d39363f3b38413a383f39383f39383f35333a2e2c323a383f302f352c2b31312f363c3a4231303636343c3231373230372c29303f3c4632303639373f38363d25232937343c28262b2f2d34323136323037312f363a39403b3940343239312f373e3b45302e35333138302e3436343b36333b39363f3d3b4332313838363e35333a2d2b32312f3536343b2d2c313432392e2d342b292f2e2d33302e342f2d3335333a35333b35333a3a383f3230373e3c443a373f37353d35333936353b3432392c29303330382c2a3131303629272c3e3b4336343c3a3840403e463a383f29272e3d3a432a282f3230363c39412e2d3233303938363f37353d2e2c3236343b32303635333b2f2f3536353b2f2d332f2d33302e353e3c442f2d333d3b432e2e3336343c322f373432393c3a423331372d2b312e2c332b2a2f3a373f35333a3c3a4139363e2a292f37353b3a38403b394035323b34313937353c312f3632303738363e34323a3f3d462f2c33333139403e4534323a302e342c2a3133313836343c39363f',
  46: '908c8a716e6c908b89615b5b7a7675817d7b8c87857d7a787875737e7b797d7977827d7c615b5b85817f8f8a88716d6c817d7b84807e908c8a7c78767e7a78757170615c5c85817f7b7675787472767371868280757270807c7a7c7876726f6d797573807c7b8d8987736f6d84807e807c7a888482615b5b837f7d767271817d7b7d7a7888848277757376727175716f85817f84807e7a75737a7775898482767271615b5b888482807c7a817d7b615b5b837e7c7976747f7b79888482837f7d726f6d6e6b6a85807e7f7b7a73706e807c7a757170837f7d827e7c6f6d6b7f7b79787472807c7a817d7b84807e7f7b797e7a797975737d7977807d7b7773716f6c6a807d7b7b7876898583807c7a878381615b5b84807e79757476727085817f615c5c837f7d615b5b7975747c78767e7b79615b5b7a777588848283807e918c8a8d89867b76748a86848782817e7a78878381706d6b85817f817d7b787472726f6d8f8b8875716f74706e726f6d7f7b7983807e817d7b73706f7c787673706f7773717e7b79777371878380706c6a797573837f7d716e6c7a7674827e7c78747287828077737185807e827e7c726e6d888482837f7d605b5b84807e837f7d7f7b797f7b797975738b86846e6a69736f6d8f898775716f807c7a716d6b817d7b7b777574716f827e7c7672718984837a76747874717b7876878381837f7d7c7977817d7b757170888482615b5b84807e84807f7b78767e7a7985817f7572707f7b79807d7b7f7b798b87857b7876797573615b5b888482615b5b878381807c7a615b5b898583605b5b8e8a887673718a868495908e8c8684615b5b7a76748a8583807b7a7873717b777688848276727176727085817f7e7a7874716f817e7c7b7775777270807d7b807c7a85807e7c78768c888684807e706c6a615b5b83807e8985837976748a86847a777573706e7f7b79888482767271757270817d7b7d7977615b5b827e7c74706f8682807f7b797c7977716d6c8984827e7b79777371797674847f7d837f7d615b5b7874727b78767a7675868280868280827f7d7b7876',
  50: '543c2e563e2f543d2e4a34284933274c36284d362a563d2f6a594b5a4131553d2e6a594b4b3529432f245f44344a34274d362a6045355940315e4433493328573f2f4d362a543c2d5e43336044344a34285a41324e372a69584b4832274a34286044345d4332563e2f6347355940306046355d42334833274933275b42324d362a4b34285a41314e372a5c42325c41324f372a4631265c42326448365d43324d362a4f382b6a594b4934284d362a573f2f4933286448364832274c36296549375b4131563e2f4a34286246355b41314f372a644837594030573e305e4333593f304531255940305b41315e43334f372b68574a4b37294d372a3f2d23543d2e573f30503a2c4b35294c362950392b68574a4d372a594030543c2e68574a4d382a553d2e533c2d5c42325b41316045345e43335b4232563d2f563e2e473226593f304832275d43325e42324a3429624636412e2369584b563e2f533b2d563e2f50392b513a2b4b362969584b553d2f513a2c69584b523b2c533c2e3e2c224732265a4131594031573f306448365e43334b3529614635563e2e422e23654837614535553e2f473226563d2f47322661463550382b4b34295940304c35294f382b5a41305e43335c4233432f24543a2d5a413163473661453565483661463551392c5940314631265a403152392d5f44334b3528523a2c493427543d2e5b42315f44335c4232593f315d43335e43326246366145344e372b4430254f382b61463548322752392c5e44334a35285d43336246355f44346145354e372b6045346045344f382b503a2b553c2e5c42324530265b413259403069594b69584b543c2d402d233f2c225c42324933275940315c41325c423269584b5d42334c35295d42325e4333583f2f523b2c443025453025583f305d4333563e2e5d42334a34274d3629583f2f422f244833275b413259403069584b594030422e235b41325f44334b35294430255b4231563f306045345e4333543d2d553d2e67574a6045345e4333523b2c5b4231432f244c37295a4131523b2d523b2d4b3428523b2d583f2f5d4333',
  51: '47623b48643d4c683f4c69404a673f4f6e435271454e6c425070455171444f6e43506e43718d4f47633c4d6b41708d4f49663e708c4f4a663f46623c728e4f4d6b424f6d4346623c537446587a4a4c6a414b674048643d4c694047633c5271455170454b683f5576484f6c424f6e444d6a4057794a567648708c4f46623b51714547613b5070444b683f4d6c414d6a4147633c647d46708c4e45603a55764845603a51704457784a708c4e4b684045613b47623c708d4e405a374a663f445f3b49653e6f8b4d47613b4f6e43506e436e8a4d4c6940708c4f445e3a55754840573545603a527045455f3a49663e6b864b4d6b41425b386c884c5677495373464b684045603b527346537346537346506f444c6a415677495576484b69414c693f4f6e446984496f8a4d4d6a41435d394d6a414a673f3e56356f8b4e4c6940708b4e708b4e435d3847633d51704541593756764846613b405836708c4f435d386d884c4a673f5170443f57354a673f6781484a663f49653e708c4e557648516f4457784a4b69404b69404f6d4348633c4f6e43435e39567648547547708d4f47633c4f6d42708d4f4c694149653e46613c47633d4c6a404d6a4145603b5373464b673f6f8b4e54754752724546623c5271454d6b4149663e718d4f56764847623c5170454a663e708c4f47623c5373465171444e6c4148643d435c38506e44445e394d6a41435c38698349537345718d4f5b7e4d4a663f5170444c6a4155774955754745603b5a7e4c4b69404f6d434f6e435b7e4d47623c46613b5e834f4a663e506e43537246455f3a728e4f4b68404a663e587b4b48653d47623c587a4b4b68404a673f56774845603b5271454d6c425b7e4c4a673f45603a537446506f444a673e5373464b6940425c3848643d708d4f718d4f46613b425c385b7d4c506f444d6b416d884c4c69404d6b4249653e567649718d4e48643c5474474b684049663f557648455f3a52724548653d4b69405a7d4c46603b47613c4f6d4255754852724646613b50704447633d5170445678494b683f49663e718d4f5576484c6840',
  55: 'aed9f5b4e1feb3e0fdacd6f3abd6f2a9d3eeacd7f3a8d2ee9fc7e19fc7e2a9d4f0a6cfebaad4f19fc7e2a8d3efaed9f6a9d4efb6e4feb3e1fea5cee9a9d2eeaed9f6b0ddfaa6d0eba3cbe7a2cbe69cc3dda5cfeaa9d4f0a5cdeaa7d1eca9d4f0a6d0ecaad4f0a7d1edc1ddf0aed9f6acd7f4a8d3efa4cee9b1dcfaa7d1ed9fc8e2a6cfebabd6f3aad4f1aad6f2a7d1ecaed9f7a7d1eda8d2efa8d2eecbe8fcc8e5f7abd6f3a9d3efa1cae5a1c9e3aad4f0a4cde8a0c8e3a5cee9a9d3efadd9f6aad4f1a6cfeaadd8f4b1ddfaacd7f4a5cfe9acd7f4a0c7e2a7d0eca8d3eeacd8f5add7f4a4cde9a5ceeaacd7f3afdaf7abd7f3add9f6aed9f7a8d4efa5ceeaaed9f6a9d3efabd6f2a5ceeaacd7f4aad5f1a3cce7a8d2efabd6f3b0dcfaaad5f1acd8f4acd7f3aad5f1a7d1eca8d1edabd7f3a8d3efa5cfebaed9f6aad5f1a4cde9a5cfeaa6cfebabd6f2acd8f5acd6f3a7d1eca8d2eda8d3eeaedaf6aed9f6abd6f2b1ddfbaed9f6a6cfebadd8f4aedaf79fc7e2a3cce8a2cae5abd6f3a3cce7a9d4efaad5f1aad4f1a6cfeba1cae5acd6f3a5ceeaa5cfebadd8f5a6d0eba4cde9aad4f2a4cde8add8f5acd7f4aad5f2a2cbe5aed9f6a7d1eea8d2eeacd7f3b0ddfaa7d0eca3cbe7a8d2eeadd9f5a2cae5a9d3f0add9f6a8d3efa7d1eeaed9f6a7d1eda3cce7a0c8e3a7d1eda4cee8a7d0eca5ceeaadd7f4a4cce7a9d4efd0edfeb3e0fdabd5f2b1defba7d0eca9d3f0a7d1eca3cbe79ec6e09bc3ddabd6f29dc4dfacd7f4b3e0fdaed9f5c0dbeeb5e2feb4e1ffb0dcf9b0dcfba4cde9a2cbe6a3cce7a7d1ed9fc7e1a1c9e49ec5dfa7d0eca3cbe7aad4f2a7cfebcce8fcb2dffcadd9f6abd7f3b0ddfbaedaf7aad5f2a1c9e49fc7e1a8d1eea8d2eea5ceea9ec6e0a7d1edcae6f8c8e5f7b1dcfaa8d1eeacd7f3aad6f2acd6f3b0dbf9a1cae4abd6f2aad4f0afdcf9a6d0eca7d0eba5cee9b1defbaad5f1b2defcadd8f5a2cae5a9d3efa8d2eda4cde9a3cce7b0dbf9b4e1ffb1ddfbadd8f5acd7f4aedaf8add9f5a7d0eca0c9e49cc3dd9cc2ddaddaf6acd7f4b0dcf9a6d0eca4ceeaaed9f6',
  57: 'ba5b44b05640ad553faf5540b45842b65943b15741ccc3b73e764ebc5c45ba5b44af5640a6513d9c4c39ba5b44ccc2b7bd5d45c05e47af5640b05640b35842c05e46ad543fd6ccc03e764ec15e47c25f47af5640b25741ad553fb55842d4cabea14e3ba9533ebc816f549060c05e46ae5540b75943cec5b9a8523db05640b85a449b4c39a14f3baa533ebc5c45d5cbbfd2c8bcd1c8bcd3c9bd3e764e3e764ecfc5bad4cabed5cbbfcfc6ba468054468054cdc4b8cec4b8d5cbbfd5cbbfd2c8bcae5540ac543f9a4b38d5cbbf549060af56409e4d3aaa533ec46048468054a04e3bcfc6bab65943a34f3cc66149c15e47a6513dc15e47c46048ccc2b7bc5c45a3503c9a4b38a04e3bc46048b75943be5d46d2c9bdbd5d459c4c39994b38af5540b55942bc5c45c56048cec5b9b35742468054468054a4503cba5b44be5d46be5d46d1c8bcab533f549060c15e47aa533ecfc6bacec4b9d3c9bdcfc6bacdc3b8d2c8bcd5cbbfcfc5b9c28f7ed4cabed1c7bcd2c8bccdc3b83e764e3e764ed5cbbfb35742c15e47ad543fa6513db77e6cb45842b75943cec4b8c39d8ebd8371c15f479e4d3aa5513caf5540ba5b44d5cbbfc25f47b35842af5640aa533e9b4c39a9533ea6513dcec4b8ab533fa9533e3e764e3e764ec46048b25741ab543fd5cbbfc15f479a4b39a4503cbd5c45bd5c45a3503ca9533ed5cbbfae5540ad553fa4503c549060b75a43a5513cb75943cec5b9d2c8bdcbc2b6468054468054d4cabed6ccc0d0c6bacec5b9d3c9bdd2c8bcd5cbbfccc3b7d3c9beccc2b7d0c6bad5cbbfa3503c3e764eb75a43549060b35842c25f47b05640a7523daa533e994b38ac543fcec5b9994b38ac543fba5b44a3503c9a4b385490603e764e3e764ea8523ec36048a4503cac543fa5513db55942b67a68d5cbbfc15f47468054468054c46048a7523db65943bb5b44d4cabebd5c45c661499f4e3aad553f9a4b38a6513dc39b8cc89e8ec05e464680549a4b38be5d46ccc3b7cdc3b7cfc5b9d6ccc0cfc5b9d0c6bbd0c6bad4cabed1c8bcd4cabecfc5b9ccc2b7d5cbbfd2c8bcd0c7bbd6ccc0',
}
const GRASS_TOP = '57a1735cab7a89d3994f93685aa978559f7052986c5aa6775aa97757a07287d197549d705aa77759a6755ba97852996c5aa877549d70549c6e57a2734e91674d8f664d8f6557a07283cb9359a67559a6764f936859a6764e916751966a5aa97751966a83ca935094695aa777549c6e57a374549c6e5aa8775baa7957a27351966a57a37457a2737dc18c51976b5aa87758a4745aa87751966a5baa7957a37452986c82c8914e916751976b5baa7957a374559e707abc8859a5754e90675baa7950936989d2994f926751976b559e7059a6765cab7956a07252986c5aa87752996d5cab7a5ba978559f7058a374549c6f549d7058a374549c6e51966a7bbe8a52996d5ba97858a47489d29951976b559e70559f70549b6e559e705cac7a58a4745cab7a5baa7988d1985cab7a4e8f66559e705ba97881c89158a3745aa8775aa97756a0714e91674f936881c790549b6e5ba9785ba9787ec38d5cac7a7ec38d51956a5cac7a57a17287d1978ad49a559e7057a273559e705cac7a51966a58a4745aa977549c6f559f70559f704f93685cab797fc48e4d8f6559a57558a37450936951956a80c68f86cf964f936952996d52996c549c6f4e90675aa9775baa7979ba8784cc945094695aa87757a27384cc947ec38d4f926753996d559f7051986c51966b81c79050956a51966a51966b4f9368569f70549d7085cd945aa777549c6e59a6754e906757a17357a273549d7058a4745baa79549c6f59a6765baa794f9268559e705caa7989d39a549c6f56a071559d7058a47451956a7dc08c5ba97851966b83ca934e9167559e7083cb9357a374539a6d57a27350946a7dc18c5ba97857a0724e916787d19751976b51966a4e916751966a51986c5aa6764f9368559e7056a071539a6d56a07189d39a4f936857a27352996d549c6e77b7855aa77756a07159a575539a6d56a0714e926750946952996d549b6e57a17257a27357a27377b88553996d4e91674e91674d8f664f936877b98653996d51966a4e916780c6905aa8775aa7774e906679bb8752996c5cab7a56a07152996d59a57583c992'

const PAINTERS = [
  // 0 moss top
  // hand-tuned 16x16 (low contrast, so the quarter-turn rotation does not show a grid)
  (x, y) => {
    const i = (y * 16 + x) * 6
    return [0, 2, 4].map((k) => parseInt(GRASS_TOP.slice(i + k, i + k + 2), 16))
  },
  // 1 moss side
  (x, y, r, t) => (y < 2 + t.drip[x] ? mul([84, 158, 112], 0.85 + r() * 0.25) : PAINTERS[2](x, y, r)),
  // 2 soil
  (x, y) => fixedTile(SOIL_TOP, x, y),
  // 3 stone (fixed tile: no single crack line, which turned into a stamp under rotation)
  (x, y) => fixedTile(STONE_TILE, x, y),
  // 4 sand
  (x, y, r) => mul([232, 206, 166], 0.92 + r() * 0.12),
  // 5 water
  (x, y, r) => mul((y + Math.round(Math.sin(x * 0.7) * 1.5)) % 5 === 0 ? [120, 200, 230] : [46, 132, 186], 0.94 + r() * 0.1),
  // 6 timber side
  (x, y, r) => mul(x % 4 === 0 ? [62, 46, 40] : [104, 76, 60], 0.85 + r() * 0.25),
  // 7 timber top
  (x, y, r) => {
    const d = Math.hypot(x - 7.5, y - 7.5)
    if (d > 7) return mul([104, 76, 60], 0.9 + r() * 0.2)
    return mul(Math.floor(d) % 2 ? [196, 158, 108] : [168, 128, 86], 0.95 + r() * 0.1)
  },
  // 8 canopy
  (x, y, r) => (r() < 0.2 ? NONE : r() < 0.15 ? mul([120, 196, 120], 0.9 + r() * 0.2) : mul([52, 128, 90], 0.8 + r() * 0.3)),
  // 9 planks
  (x, y, r) => {
    const row = y >> 2
    if (y % 4 === 3 || x === (row * 5 + 3) % 16) return mul([120, 86, 52], 1)
    return mul([206, 160, 104], 0.9 + r() * 0.15)
  },
  // 10 brick
  (x, y, r) => {
    const row = y >> 2
    if (y % 4 === 3 || (x + (row % 2 ? 4 : 0)) % 8 === 7) return mul([214, 204, 192], 0.95 + r() * 0.05)
    return mul([180, 88, 66], 0.85 + r() * 0.25)
  },
  // 11 glass
  (x, y) => {
    if (x === 0 || y === 0 || x === 15 || y === 15) return [196, 226, 236, 255]
    if ((x + y === 6 || x + y === 8 || x + y === 22) && x > 1 && y > 1 && x < 14 && y < 14) return [236, 248, 255, 255]
    return NONE
  },
  // 12 snow
  (x, y, r) => mul([238, 245, 252], 0.94 + r() * 0.06),
  // 13 lamp
  (x, y) => {
    if (x === 0 || y === 0 || x === 15 || y === 15) return [120, 84, 52, 255]
    if (x % 5 === 0 || y % 5 === 0) return mul([226, 150, 70], 1)
    const d = Math.hypot(x - 7.5, y - 7.5)
    return mul([255, 226, 150], 1.05 - d * 0.03)
  },
  // 14 rubble
  (x, y) => fixedTile(FIXED_TILES[14], x, y),
  // 15 clay
  (x, y) => fixedTile(FIXED_TILES[15], x, y),
  // 16 crystal
  (x, y, r, t) => {
    const s = t.shard(x, y)
    if (s > 0) return mul([176, 120, 238], 0.8 + s * 0.4)
    return PAINTERS[3](x, y, r, t)
  },
  // 17 tall grass
  (x, y, r, t) => (grassBlade(x, y, t) ? mul([96, 172, 116], 0.75 + (16 - y) / 40 + r() * 0.1) : NONE),
  // 18 emberbloom
  (x, y, r) => {
    const d = Math.hypot(x - 7.5, y - 5)
    if (d < 1.2) return [255, 220, 120, 255]
    if (d < 3.6 && (Math.atan2(y - 5, x - 7.5) * 5 + 10) % 2 < 1.4) return mul([236, 92, 70], 0.9 + r() * 0.2)
    if ((x === 7 || x === 8) && y > 7) return mul([70, 140, 90], 1)
    if (y === 11 && x >= 9 && x <= 11) return mul([84, 158, 100], 1)
    return NONE
  },
  // 19 skybell
  (x, y, r) => {
    const cup = (cx, cy) => y >= cy && y <= cy + 3 && Math.abs(x - cx) <= (y - cy + 1) / 1.5
    if (cup(5, 3) || cup(10, 5)) return mul([110, 156, 240], 0.85 + r() * 0.25)
    if ((x === 7 && y > 6) || (y === 4 && x >= 5 && x <= 7) || (y === 6 && x >= 8 && x <= 10)) return mul([70, 140, 90], 1)
    return NONE
  },
  // 20 pine needles
  (x, y, r) => (r() < 0.16 ? NONE : mul((x + y * 3) % 5 === 0 ? [70, 120, 96] : [34, 84, 70], 0.8 + r() * 0.35)),
  // 21 spineplant side
  (x, y, r) => {
    if (x === 1 || x === 14) return mul([46, 110, 70], 1)
    if ((x === 4 || x === 11) && y % 4 === 1) return [236, 230, 190, 255]
    return mul(x % 5 === 2 ? [70, 150, 92] : [90, 170, 104], 0.9 + r() * 0.15)
  },
  // 22 spineplant top
  (x, y, r) => {
    const d = Math.hypot(x - 7.5, y - 7.5)
    if (d > 7.2) return mul([46, 110, 70], 1)
    return mul(d < 2 ? [150, 200, 120] : [90, 170, 104], 0.9 + r() * 0.15)
  },
  // 23 pale timber side
  (x, y) => fixedTile(FIXED_TILES[23], x, y),
  // 24 pale timber top
  (x, y, r) => {
    const d = Math.hypot(x - 7.5, y - 7.5)
    if (d > 7) return mul([226, 220, 206], 0.9 + r() * 0.1)
    return mul(Math.floor(d) % 2 ? [236, 214, 170] : [214, 190, 146], 0.95 + r() * 0.1)
  },
  // 25-30: creature fur and faces
  fur([236, 214, 186], [206, 178, 150]),
  face([236, 214, 186], [40, 30, 36], [244, 150, 160]),
  fur([224, 236, 250], [184, 204, 234]),
  face([224, 236, 250], [36, 52, 96], [170, 200, 250]),
  fur([226, 152, 86], [186, 112, 60], true),
  face([226, 152, 86], [44, 28, 20], [250, 196, 120]),
  // 31: cracks for a block being broken. Alpha says when each pixel appears:
  // the shader shows pixels whose alpha is above (1 - progress).
  (x, y, r, t) => {
    const a = t.cracks2.get(x + ',' + y)
    return a === undefined ? NONE : [34, 26, 30, Math.round(255 * (1 - a))]
  },
  // 32 cot top: a striped blanket with a pillow, in a wooden frame
  (x, y, r) => {
    if (x === 0 || x === 15 || y === 0 || y === 15) return mul([150, 100, 62], 0.9 + r() * 0.15)
    if (y <= 4) return mul([240, 236, 226], 0.94 + r() * 0.06)
    if (y % 5 === 2) return mul([236, 214, 150], 0.95 + r() * 0.05)
    return mul([86, 128, 196], 0.9 + r() * 0.12)
  },
  // 33 cot side
  (x, y, r) => {
    if (y <= 3) return mul([86, 128, 196], 0.85 + r() * 0.1)
    if (y === 4 || y === 9) return mul([110, 72, 44], 1)
    if (y > 9 && (x <= 2 || x >= 13)) return mul([110, 72, 44], 0.9 + r() * 0.1)
    if (y > 9) return mul([70, 50, 36], 0.9)
    return mul([170, 120, 74], 0.9 + r() * 0.15)
  },
  // 34 glowcap: violet with pale spots
  (x, y, r, t) => (t.spots(x, y) ? mul([246, 226, 255], 0.95 + r() * 0.05) : mul([150, 88, 214], 0.88 + r() * 0.2)),
  // 35 mushroom stalk side
  (x, y, r) => mul(x % 5 === 1 ? [204, 190, 172] : [232, 222, 204], 0.93 + r() * 0.08),
  // 36 stalk top / cap underside: gills
  (x, y, r) => {
    const a = Math.atan2(y - 7.5, x - 7.5)
    return mul(Math.floor(a * 6) % 2 ? [214, 196, 226] : [184, 160, 204], 0.92 + r() * 0.08)
  },
  // 37 blossom leaves
  (x, y, r) => (r() < 0.2 ? NONE : r() < 0.2 ? mul([255, 214, 232], 0.95 + r() * 0.05) : mul([236, 148, 186], 0.85 + r() * 0.25)),
  // 38 shade wisp: a dark swirl with a bright heart and two pale eyes
  (x, y, r) => {
    if ((x === 5 || x === 6 || x === 9 || x === 10) && (y === 6 || y === 7)) return [236, 230, 255, 255]
    const d = Math.hypot(x - 7.5, y - 8.5)
    const swirl = Math.sin(Math.atan2(y - 7.5, x - 7.5) * 3 + d * 0.8)
    if (d < 3) return mul([170, 110, 250], 1.05 - d * 0.1)
    return mul(swirl > 0.3 ? [92, 52, 140] : [46, 24, 78], 0.85 + r() * 0.2)
  },
  // 39 stone pick, 40 crystal pick (held and shown as icons)
  pick([150, 156, 168]),
  pick([186, 128, 246]),
  // 41 glowmoss top: dark teal with glowing specks
  (x, y) => fixedTile(FIXED_TILES[41], x, y),
  // 42 glowmoss side
  (x, y, r, t) => (y < 2 + t.drip[x] ? mul([44, 96, 100], 0.85 + r() * 0.25) : PAINTERS[2](x, y, r)),
  // 43-44 glimmerkit fur and face
  fur([176, 146, 232], [136, 104, 204]),
  face([176, 146, 232], [32, 20, 64], [255, 200, 246]),
  // 45 basalt: dark columns
  (x, y) => fixedTile(FIXED_TILES[45], x, y),
  // 46 ash
  (x, y) => fixedTile(FIXED_TILES[46], x, y),
  // 47 ember stone: dark rock split by glowing cracks
  (x, y, r, t) => {
    const [, edge] = t.voronoi(x, y)
    if (edge < 0.7) return mul([255, 170, 70], 1)
    if (edge < 1.4) return mul([230, 90, 30], 0.95 + r() * 0.1)
    return mul([54, 40, 38], 0.85 + r() * 0.25)
  },
  // 48 charwood side: burnt bark with an ember fleck here and there
  (x, y, r) => (r() < 0.025 ? [240, 120, 40, 255] : mul(x % 4 === 1 ? [26, 22, 22] : [46, 38, 36], 0.85 + r() * 0.25)),
  // 49 charwood top
  (x, y, r) => {
    const d = Math.hypot(x - 7.5, y - 7.5)
    return mul(d > 7 ? [46, 38, 36] : Math.floor(d) % 2 ? [66, 54, 48] : [38, 30, 28], 0.9 + r() * 0.15)
  },
  // 50 mud
  (x, y) => fixedTile(FIXED_TILES[50], x, y),
  // 51 mire moss top
  (x, y) => fixedTile(FIXED_TILES[51], x, y),
  // 52 mire moss side
  (x, y, r, t) => (y < 2 + t.drip[x] ? mul([78, 108, 66], 0.85 + r() * 0.25) : PAINTERS[50](x, y, r)),
  // 53 reeds: stalks with brown heads
  (x, y, r, t) => {
    for (const [bx, h] of t.reeds) {
      if (x === bx && y >= 16 - h) return y < 16 - h + 4 && h > 10 ? mul([118, 78, 48], 0.9 + r() * 0.15) : mul([106, 150, 82], 0.85 + r() * 0.2)
    }
    return NONE
  },
  // 54 lily pad: a round leaf with a notch and veins
  (x, y, r) => {
    const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy)
    if (d > 7.2) return NONE
    if (dx > 0 && Math.abs(dy) < dx * 0.35) return NONE // the notch
    if (d < 1.2 && r() < 0.5) return [250, 214, 230, 255]
    const vein = Math.abs(Math.sin(Math.atan2(dy, dx) * 4)) < 0.12
    return mul(vein ? [120, 190, 110] : [66, 146, 82], 0.88 + r() * 0.16)
  },
  // 55 ice
  (x, y) => fixedTile(FIXED_TILES[55], x, y),
  // 56 stone tiles: a grid of slabs, each a slightly different shade
  (x, y, r) => {
    if (x % 8 === 0 || y % 8 === 0) return mul([96, 100, 112], 1)
    const k = [0.95, 1.05, 1, 0.92][(x >> 3) + ((y >> 3) << 1)]
    return mul([150, 154, 166], k * (0.95 + r() * 0.08))
  },
  // 57 mossy brick
  (x, y) => fixedTile(FIXED_TILES[57], x, y),
  // 58 thatch: straw laid in slanted bundles
  (x, y, r) => mul((x + y * 2) % 5 === 0 ? [168, 132, 66] : (y % 6 === 5 ? [150, 116, 60] : [214, 182, 104]), 0.88 + r() * 0.18),
  // 59 pale planks
  (x, y, r) => {
    const row = y >> 2
    if (y % 4 === 3 || x === (row * 7 + 2) % 16) return mul([176, 150, 112], 1)
    return mul([234, 214, 176], 0.92 + r() * 0.1)
  },
  // 60 sunstone ore: stone with golden flecks
  (x, y, r, t) => (t.spots(x, y) ? mul([255, 204, 80], 0.85 + r() * 0.3) : PAINTERS[3](x, y, r, t)),
  // 61 sunstone: glowing gold facets
  (x, y, r) => {
    const facet = (Math.abs(x - 7.5) + Math.abs(y - 7.5)) % 6 < 1
    return mul(facet ? [255, 246, 200] : [255, 200, 90], 0.92 + r() * 0.1)
  },
  // 62 glowshroom: a few small glowing mushrooms
  (x, y, r) => {
    for (const [cx, top, w] of [[4, 6, 3], [10, 9, 2], [7, 11, 2]]) {
      if (y >= top - 2 && y <= top && Math.abs(x - cx) <= w - (top - y === 2 ? 1 : 0)) return mul((x + y) % 3 ? [110, 236, 214] : [200, 255, 244], 1)
      if (x === cx && y > top && y < 16) return mul([226, 230, 214], 0.95)
    }
    return NONE
  },
  // 63 gourd side: orange ribs
  (x, y, r) => mul(x % 4 === 0 ? [196, 98, 28] : [236, 136, 44], 0.9 + r() * 0.12 - Math.abs(y - 7.5) * 0.01),
  // 64 gourd top: a stem in the middle
  (x, y, r) => (Math.hypot(x - 7.5, y - 7.5) < 2 ? mul([110, 120, 50], 1) : mul((x + y) % 4 === 0 ? [196, 98, 28] : [236, 136, 44], 0.9 + r() * 0.12)),
  // 65 glowgourd: a carved face lit from inside
  (x, y, r) => {
    const eye = (y >= 4 && y <= 7 && ((x >= 3 && x <= 6 && y - 4 >= Math.abs(x - 4.5) - 0.5) || (x >= 9 && x <= 12 && y - 4 >= Math.abs(x - 10.5) - 0.5)))
    const mouth = y >= 10 && y <= 12 && x >= 3 && x <= 12 && !(y === 10 && (x === 5 || x === 10))
    if (eye || mouth) return mul([255, 236, 140], 1)
    return mul(x % 4 === 0 ? [196, 98, 28] : [236, 136, 44], 0.9 + r() * 0.12)
  },
  // 66 crate: a frame with a diagonal brace
  (x, y, r) => {
    if (x <= 1 || y <= 1 || x >= 14 || y >= 14 || Math.abs(x - y) <= 1) return mul([136, 92, 54], 0.9 + r() * 0.15)
    return mul(y % 4 === 0 ? [150, 108, 66] : [190, 144, 92], 0.9 + r() * 0.12)
  },
  // 67 scroll shelf: two shelves of rolled scrolls
  (x, y, r) => {
    if (x === 0 || x === 15 || y === 0 || y === 15 || y === 7 || y === 8) return mul([120, 82, 48], 0.95)
    const col = (x - 1) >> 1
    const ties = [[196, 60, 60], [60, 96, 196], [70, 150, 80], [200, 160, 60]]
    if (y === 4 || y === 11) return mul(ties[(col + (y > 8 ? 2 : 0)) % 4], 1)
    return mul([236, 222, 190], 0.82 + ((x % 2) ? 0.12 : 0) + r() * 0.06)
  },
  // 68 tinted glass: a violet frame and streaks
  (x, y) => {
    if (x === 0 || y === 0 || x === 15 || y === 15) return [150, 100, 210, 255]
    if ((x + y) % 7 === 0 && x > 1 && y > 1 && x < 14 && y < 14) return [196, 150, 250, 255]
    return NONE
  },
  // 69 treasure cache, top: dark wood with gold trim and a lock
  (x, y, r) => {
    if (x <= 1 || y <= 1 || x >= 14 || y >= 14) return mul([226, 186, 70], 0.9 + r() * 0.15)
    if (Math.abs(x - 7.5) < 2 && Math.abs(y - 7.5) < 2) return mul([250, 214, 100], 1)
    return mul([92, 58, 42], 0.88 + r() * 0.15)
  },
  // 70 treasure cache, side
  (x, y, r) => {
    if (y === 3 || y === 12 || x <= 1 || x >= 14) return mul([226, 186, 70], 0.9 + r() * 0.15)
    if (x >= 6 && x <= 9 && y >= 5 && y <= 9) return y === 7 && (x === 7 || x === 8) ? [40, 28, 20, 255] : mul([250, 214, 100], 1)
    return mul(y % 4 === 0 ? [72, 44, 32] : [96, 60, 44], 0.88 + r() * 0.15)
  },
  // 71 sapling: a little stem with leaves
  (x, y, r) => {
    if ((x === 7 || x === 8) && y >= 8) return mul([110, 78, 50], 1)
    for (const [cx, cy, rad] of [[7.5, 5, 3.2], [4.5, 8, 2.2], [10.5, 7.5, 2.2]]) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < rad) return mul([84, 166, 96], 0.85 + r() * 0.25)
    return NONE
  },
  // 72 sunstone pick
  pick([255, 204, 90]),
  // 73-74 mirefrog skin and face
  fur([104, 168, 84], [72, 124, 60], true),
  (x, y, r) => {
    for (const cx of [3.5, 11.5]) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - 4.5)
      if (d < 1.2) return [20, 20, 16, 255]
      if (d < 3) return [246, 236, 180, 255]
    }
    if (y === 11 && x >= 2 && x <= 13) return mul([50, 90, 40], 1)
    return mul([104, 168, 84], 0.9 + r() * 0.12)
  },
  // 75-76 cinderbeetle shell and face
  (x, y, r) => ((x === 7 || x === 8) ? mul([255, 130, 50], 1) : mul([56, 40, 50], 0.8 + r() * 0.25 + (y < 5 ? 0.15 : 0))),
  (x, y, r) => ((y >= 5 && y <= 7 && ((x >= 3 && x <= 5) || (x >= 10 && x <= 12))) ? [255, 170, 60, 255] : mul([46, 34, 42], 0.85 + r() * 0.2)),
  // 77-78 lopehorn fur (spotted) and face
  (x, y, r, t) => (t.spots(x, y) && r() < 0.8 ? mul([236, 224, 204], 1) : mul([170, 118, 78], 0.88 + r() * 0.16)),
  face([170, 118, 78], [30, 20, 16], [232, 206, 176]),
  // 79 antler
  (x, y, r) => mul([228, 216, 192], 0.85 + r() * 0.2),
  // 80 bird feathers
  (x, y, r) => mul(y > 11 ? [40, 70, 140] : (x + y) % 5 === 0 ? [140, 190, 250] : [86, 140, 220], 0.9 + r() * 0.15),
  // 81 fish scales
  (x, y, r) => mul((x + (y % 2 ? 2 : 0)) % 4 === 0 ? [110, 170, 190] : [170, 220, 228], 0.9 + r() * 0.12),
  // 82-84 villager robes: green, blue, rust
  robe([96, 140, 88]),
  robe([82, 110, 168]),
  robe([170, 96, 64]),
  // 85 villager face: hair on top, eyes, cheeks, a small smile
  (x, y, r) => {
    if (y < 4 || ((x < 2 || x > 13) && y < 8)) return mul([96, 64, 44], 0.85 + r() * 0.2)
    if (y >= 7 && y <= 8 && (x === 4 || x === 5 || x === 10 || x === 11)) return [40, 30, 28, 255]
    if (y === 10 && (x === 3 || x === 12)) return mul([236, 150, 140], 1)
    if (y === 12 && x >= 6 && x <= 9) return mul([150, 80, 70], 1)
    return mul([232, 192, 152], 0.95 + r() * 0.06)
  },
  // 86 straw hat
  (x, y, r) => mul((x + y) % 3 === 0 ? [176, 140, 70] : [222, 190, 110], 0.9 + r() * 0.12),
  // 87 goldgrain: stalks with heavy golden heads
  (x, y, r, t) => {
    for (const [bx, h] of t.reeds) {
      if (x === bx && y >= 16 - h) return y < 16 - h + 5 ? mul([236, 196, 80], 0.85 + r() * 0.25) : mul([170, 170, 80], 0.85 + r() * 0.2)
      if (Math.abs(x - bx) === 1 && y >= 16 - h && y < 16 - h + 4 && (y + x) % 2 === 0) return mul([226, 186, 70], 0.9)
    }
    return NONE
  },
  // 88 sweetberry bush: a round leafy bush dotted with red berries
  (x, y, r, t) => {
    const d = Math.hypot(x - 7.5, y - 9)
    if (d > 7 + t.drip[x] * 0.4) return NONE
    if (t.spots(x, y) && r() < 0.55) return mul([214, 40, 60], 0.9 + r() * 0.2)
    return mul([62, 128, 70], 0.8 + r() * 0.3)
  },
  // 89 the Warden's body: basalt veined with embers
  (x, y, r, t) => {
    const [, edge] = t.voronoi(x, y)
    if (edge < 0.55) return mul([255, 140, 50], 1)
    return mul([50, 44, 50], 0.8 + r() * 0.25)
  },
  // 90 the Warden's face: two burning slits and a glowing mouth
  (x, y, r) => {
    if (y >= 5 && y <= 6 && ((x >= 2 && x <= 6) || (x >= 9 && x <= 13))) return [255, 220, 110, 255]
    if (y >= 10 && y <= 11 && x >= 4 && x <= 11) return [255, 130, 40, 255]
    return mul([46, 40, 46], 0.85 + r() * 0.2)
  },
  // 91 ember heart: a blazing core
  (x, y, r) => {
    const d = Math.hypot(x - 7.5, y - 7.5)
    if (d < 2.5) return [255, 250, 200, 255]
    if (d < 5) return mul([255, 190, 80], 0.95 + r() * 0.08)
    return mul([230, 80, 40], 0.85 + r() * 0.2)
  },
  // 92 farmland: dark tilled soil in furrows
  (x, y, r) => mul(y % 4 === 0 ? [62, 40, 30] : [96, 64, 46], 0.88 + r() * 0.2),
  // 93 fireball
  (x, y, r) => {
    const d = Math.hypot(x - 7.5, y - 7.5)
    return d < 3 ? [255, 250, 210, 255] : d < 6 ? mul([255, 180, 60], 1) : mul([240, 90, 30], 0.9 + r() * 0.15)
  },
  // 94 villager trousers and sleeves
  (x, y, r) => mul([86, 70, 60], 0.85 + r() * 0.2),
  // 95 gloomcrawler shell: dark plates with violet seams
  (x, y, r, t) => {
    const [cell, edge] = t.voronoi(x, y)
    return edge < 0.8 ? mul([110, 64, 160], 0.8 + r() * 0.2) : mul([44, 38, 56], 0.8 + cell * 0.35 + r() * 0.1)
  },
  // 96 gloomcrawler face: a cluster of glowing eyes over little mandibles
  (x, y, r) => {
    for (const [ex, ey, big] of [[3, 4, 1], [11, 4, 1], [6, 7, 0], [9, 7, 0]]) {
      const s = big ? 2 : 1
      if (x >= ex && x < ex + s + 1 && y >= ey && y < ey + s + 1) return x === ex && y === ey ? [255, 220, 240, 255] : [255, 70, 140, 255]
    }
    if (y >= 12 && y <= 14 && (x === 5 || x === 10 || (y === 14 && (x === 6 || x === 9)))) return mul([150, 140, 160], 1)
    return mul([40, 34, 50], 0.85 + r() * 0.15)
  },
  // 97 stone blade, 98 crystal blade, 99 sunstone blade
  blade([150, 152, 162]),
  blade([150, 220, 255]),
  blade([255, 205, 90]),
  // 100 gloom silk: a skein of pale violet thread with a loose end
  (x, y, r) => {
    const d = Math.hypot(x - 7.5, y - 7)
    if (d < 5.6) return mul((x + y) % 3 === 0 ? [236, 220, 255] : [190, 160, 230], 0.9 + r() * 0.12)
    if (d < 6.6) return [70, 50, 96, 255]
    if (y >= 11 && y <= 14 && x === 13 - (y - 11) * 2 + 3 && x < 16) return [220, 200, 250, 255]
    return NONE
  },
  // 101 valley trout, 102 glowfin, 103 mire eel
  fish([120, 150, 120], [230, 220, 190], [200, 100, 90]),
  fish([60, 150, 220], [190, 250, 255], [120, 240, 255]),
  fish([80, 72, 50], [150, 140, 90], [60, 54, 40], true),
  // 104 gloom nest: woven dark strands with glowing eggs tucked in
  (x, y, r, t) => {
    if (t.spots(x, y)) return mul([210, 150, 255], 0.85 + r() * 0.15)
    const strand = (x * 3 + y * 5) % 7 < 2 || (x * 5 - y * 3 + 70) % 9 < 2
    return mul(strand ? [96, 78, 110] : [38, 30, 46], 0.85 + r() * 0.2)
  },
  // 105 bobber: red above, white below
  (x, y, r) => (y < 7 ? mul([220, 50, 50], 0.9 + r() * 0.1) : y < 9 ? [30, 30, 30, 255] : mul([240, 240, 240], 0.92 + r() * 0.08)),
  // 106 fishing rod: a cane tapering to the tip, a wrapped grip and a little brass reel
  (x, y, r) => {
    const s = x + y
    if (Math.hypot(x - 5.5, y - 9.5) < 1.6) return Math.hypot(x - 5.5, y - 9.5) < 0.8 ? [120, 90, 40, 255] : [214, 172, 80, 255]
    if (s === 15 && x >= 1 && x <= 14) return mul(x > 8 ? [186, 146, 92] : [140, 98, 58], 0.9 + r() * 0.15)
    if (s === 16 && x >= 1 && x <= 9) return mul(x > 4 ? [120, 82, 48] : (x + y) % 2 ? [60, 44, 34] : [90, 64, 44], 1)
    if (x === 15 && y === 0) return [236, 236, 236, 255]
    return NONE
  },
  // 107 a heart
  (x, y) => {
    const X = (x - 7.5) / 6.2, Y = -(y - 8.2) / 6.2 + 0.18
    const v = (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3
    if (v > 0) return NONE
    return v > -0.04 ? [150, 30, 60, 255] : x < 6 && y < 6 ? [255, 190, 210, 255] : [255, 80, 120, 255]
  },
  // 108 a companion's ribbon: red with a gold stitch
  (x, y, r) => (y === 7 || y === 8 ? mul([240, 196, 80], 0.95) : mul([210, 40, 60], 0.88 + r() * 0.12)),
  // 109 fluff: soft white tufts
  (x, y, r, t) => {
    const [cell, edge] = t.voronoi(x, y)
    return mul([238, 236, 230], (edge < 0.7 ? 0.82 : 0.95) + cell * 0.06 + r() * 0.05)
  },
  // 110 raw venison, 111 roast venison: a steak on the bone
  steak([200, 60, 70], [236, 160, 160]),
  steak([140, 78, 40], [200, 130, 70]),
  // 112 grilled fish: browned, with grill marks
  (() => {
    const f = fish([170, 110, 50], [220, 170, 100], [130, 80, 40])
    return (x, y, r) => {
      const c = f(x, y, r)
      if (c[3] === 255 && (x + y) % 4 === 0 && c[0] > 100) return [60, 36, 20, 255]
      return c
    }
  })(),
  // 113 campfire top: crossed logs round a blaze
  (x, y, r) => {
    const d = Math.hypot(x - 7.5, y - 7.5)
    if (d < 3) return d < 1.5 ? [255, 244, 190, 255] : mul([255, 170, 50], 0.9 + r() * 0.15)
    if (Math.abs(x - y) < 2 || Math.abs(x + y - 15) < 2) return mul([110, 70, 40], 0.85 + r() * 0.2)
    return NONE
  },
  // 114 campfire side: a stone ring, logs, and flames licking up
  (x, y, r) => {
    if (y >= 13) return mul([120, 122, 130], 0.8 + r() * 0.2)
    if (y >= 10) return mul((x + (y % 2) * 2) % 5 === 0 ? [70, 44, 26] : [116, 74, 42], 0.9 + r() * 0.15)
    const flame = Math.abs(x - 7.5) < (10 - y) * 0.55 + Math.sin(x * 1.7) * 1.2
    if (flame) return y > 6 ? mul([255, 150, 40], 0.95 + r() * 0.1) : mul([255, 220, 110], 0.95 + r() * 0.1)
    return NONE
  },
  // 115 stick
  (x, y, r) => {
    const s2 = x + y
    // two pixels thick, like the handles of the tools, with a dark edge
    if ((s2 === 15 || s2 === 16) && y >= 2 && y <= 13) return mul(s2 === 15 ? [176, 132, 82] : [140, 98, 58], 0.9 + r() * 0.15)
    if (s2 === 17 && y >= 3 && y <= 14) return [80, 54, 32, 255]
    if (s2 === 14 && y >= 1 && y <= 12) return [80, 54, 32, 255]
    return NONE
  },
  // 116 wooden pick
  pick([168, 122, 74]),
  // 117-120 axes, 121-124 shovels (wood, stone, crystal, sunstone)
  toolSprite('axe', [168, 122, 74]), toolSprite('axe', [150, 156, 168]), toolSprite('axe', [186, 128, 246]), toolSprite('axe', [255, 204, 90]),
  toolSprite('shovel', [168, 122, 74]), toolSprite('shovel', [150, 156, 168]), toolSprite('shovel', [186, 128, 246]), toolSprite('shovel', [255, 204, 90]),
  // 125 wooden blade
  blade([176, 128, 80]),
  // 126 crafting table top: a planked board ruled into a grid
  (x, y, r) => {
    if (x === 0 || x === 15 || y === 0 || y === 15) return mul([96, 62, 36], 0.9 + r() * 0.1)
    if (x === 5 || x === 10 || y === 5 || y === 10) return mul([120, 80, 46], 0.95)
    return mul([196, 150, 96], 0.88 + r() * 0.14)
  },
  // 127 crafting table side: planks with a saw and a hammer hung on them
  (x, y, r) => {
    if (y <= 2) return mul([196, 150, 96], 0.85 + r() * 0.1)
    if (y === 3 || y === 15) return mul([96, 62, 36], 0.95)
    if (x >= 2 && x <= 7 && y >= 6 && y <= 8) return mul([170, 176, 186], 0.9 + r() * 0.1) // saw blade
    if (x >= 8 && x <= 9 && y >= 6 && y <= 8) return [90, 56, 30, 255]
    if (x === 11 && y >= 5 && y <= 12) return [110, 72, 40, 255] // hammer handle
    if (x >= 10 && x <= 13 && y >= 5 && y <= 6) return mul([120, 124, 134], 1)
    return mul((y % 4 === 0) ? [140, 98, 58] : [172, 124, 76], 0.9 + r() * 0.12)
  },
  // 128 bed head: a quilt with a plump pillow in the middle
  (x, y, r) => {
    if (x === 0 || x === 15 || y === 0 || y === 15) return mul([150, 100, 62], 0.9 + r() * 0.15)
    if (x >= 3 && x <= 12 && y >= 4 && y <= 11) return mul([244, 240, 230], (x === 3 || x === 12 || y === 4 || y === 11 ? 0.86 : 0.97) + r() * 0.04)
    return mul([200, 64, 70], 0.88 + r() * 0.1)
  },
  // 129 bed side: quilt over a wooden frame (only the lower part shows on a low bed)
  (x, y, r) => {
    if (y <= 10) return mul([200, 64, 70], 0.82 + r() * 0.1)
    if (y === 11) return mul([236, 214, 150], 0.95)
    if (y >= 13 && (x <= 1 || x >= 14)) return mul([96, 62, 36], 0.95)
    return mul([150, 100, 62], 0.85 + r() * 0.12)
  },
  // 130 bed foot: a quilt in squares
  (x, y, r) => {
    if (x === 0 || x === 15 || y === 0 || y === 15) return mul([150, 100, 62], 0.9 + r() * 0.15)
    const sq = ((x >> 2) + (y >> 2)) % 2
    if (x % 4 === 0 || y % 4 === 0) return mul([236, 214, 150], 0.93)
    return mul(sq ? [200, 64, 70] : [176, 48, 58], 0.88 + r() * 0.1)
  },
  // 131 chest top: a planked lid in a dark frame
  (x, y, r) => {
    if (x <= 1 || y <= 1 || x >= 14 || y >= 14) return mul([92, 60, 34], 0.9 + r() * 0.12)
    if (x === 5 || x === 10) return mul([132, 90, 50], 0.95)
    return mul([184, 132, 78], 0.88 + r() * 0.14)
  },
  // 132 chest side: boards, the seam under the lid, and an iron latch
  (x, y, r) => {
    if (x >= 6 && x <= 9 && y >= 4 && y <= 8) return (x === 7 || x === 8) && y === 7 ? [36, 30, 30, 255] : mul([176, 180, 190], 0.9 + r() * 0.1)
    if (x <= 1 || x >= 14 || y === 0 || y === 15) return mul([92, 60, 34], 0.9 + r() * 0.12)
    if (y === 5) return mul([60, 38, 22], 1)
    return mul(y % 4 === 2 ? [140, 96, 56] : [184, 132, 78], 0.88 + r() * 0.14)
  },
  // 133 furnace top: cut stone slabs
  (x, y, r) => {
    if (x === 0 || y === 0 || x === 15 || y === 15 || x === 7 || y === 7) return mul([84, 88, 98], 0.95)
    return mul([134, 138, 150], 0.88 + r() * 0.12)
  },
  // 134 furnace side: stone bricks round a dark mouth with embers in it
  (x, y, r) => {
    const mouth = x >= 4 && x <= 11 && y >= 7 && y <= 13 && !(y === 7 && (x === 4 || x === 11))
    if (mouth) return y >= 12 ? mul([255, 140, 40], 0.8 + r() * 0.3) : y >= 11 ? mul([180, 70, 24], 0.9 + r() * 0.2) : [30, 26, 28, 255]
    const row = y >> 2
    if (y % 4 === 3 || (x + (row % 2 ? 4 : 0)) % 8 === 7) return mul([78, 80, 90], 1)
    return mul([128, 132, 144], 0.88 + r() * 0.12)
  },
  // 135 coal ore: stone with black lumps
  (x, y, r, t) => (t.spots(x, y) ? mul(r() < 0.2 ? [70, 70, 78] : [34, 32, 36], 0.9 + r() * 0.2) : PAINTERS[3](x, y, r, t)),
  // 136 coal: a black lump with a dull shine
  (x, y, r) => {
    const inLump = (a, b) => ((a - 7.5) / 5.6) ** 2 + ((b - 8.5) / 4.8) ** 2 + Math.sin(a * 1.7 + b) * 0.08 <= 1
    if (inLump(x, y)) return (x + y) % 5 === 0 && y < 9 ? mul([110, 110, 122], 1) : mul([42, 40, 46], 0.85 + r() * 0.25)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inLump(x + dx, y + dy)) return [16, 14, 18, 255]
    return NONE
  },
  // 137 wooden door, lower half: a dark frame round boards, an inset panel and a brass knob
  (x, y, r) => {
    if (x >= 11 && x <= 12 && y >= 2 && y <= 3) return mul([222, 182, 70], y === 2 ? 1.1 : 0.85)
    if (x <= 1 || x >= 14 || y >= 14) return mul([108, 72, 42], 0.9 + r() * 0.15)
    const inset = x >= 3 && x <= 12 && y >= 4 && y <= 12
    if (inset && (x === 3 || y === 4)) return mul([112, 76, 46], 1)
    if (inset && (x === 12 || y === 12)) return mul([214, 166, 108], 1)
    return mul(inset ? [168, 120, 72] : [184, 134, 82], 0.9 + r() * 0.14 + (x % 4 === 0 ? -0.08 : 0))
  },
  // 138 wooden door, upper half: the same frame round four small panes of glass and a panel below
  (x, y, r) => {
    if (x <= 1 || x >= 14 || y <= 1) return mul([108, 72, 42], 0.9 + r() * 0.15)
    const window = x >= 3 && x <= 12 && y >= 3 && y <= 8
    if (window) {
      if (x === 7 || x === 8 || y === 5) return mul([108, 72, 42], 1)
      return mul([156, 204, 224], 0.9 + r() * 0.12 + ((x + y) % 5 === 0 ? 0.18 : 0))
    }
    const inset = x >= 3 && x <= 12 && y >= 10
    if (inset && (x === 3 || y === 10)) return mul([112, 76, 46], 1)
    return mul(inset ? [168, 120, 72] : [184, 134, 82], 0.9 + r() * 0.14)
  },
  // 139 ladder: two rails and three rungs, with the wall showing through (see-through pixels are cut out)
  (x, y, r) => {
    const rail = (x >= 1 && x <= 2) || (x >= 13 && x <= 14)
    const rung = x >= 3 && x <= 12 && (y === 2 || y === 3 || y === 7 || y === 8 || y === 12 || y === 13)
    if (rail) return mul([152, 106, 62], (x === 1 || x === 13 ? 1.12 : 0.88) + r() * 0.1)
    if (rung) return mul([194, 144, 88], (y === 2 || y === 7 || y === 12 ? 1.1 : 0.85) + r() * 0.1)
    return NONE
  },
  // 140 glass pane: a pale frame round clear glass with a few glints (the clear pixels are cut out)
  (x, y, r) => {
    if (x === 0 || x === 15 || y === 0 || y === 15) return mul([186, 222, 236], 0.92 + r() * 0.1)
    if ((x + y) % 8 === 3 && x >= 2 && x <= 13 && y >= 2 && y <= 13) return [232, 246, 252, 255]
    return NONE
  },
]

/**
 * The first-person hand, drawn in Pixel Studio (kit "VV hand"): the back of a fist and a sleeve with a leather
 * cuff. They go on the faces of two small boxes in `renderHand`. Letters: a-d skin, e-h sleeve, i-k cuff.
 */
const HAND_GRIDS = {
  fist: [
    'ddccccccccccccbb', 'dcccccccccccccbb', 'cccccccccccccbbb', 'cccccccccccccbbb',
    'cccccccccccbbbbb', 'ccccccccccbbbbbb', 'ccccccccccbbbbbb', 'ccccccccccbbbbbb',
    'ccccccccccbbbbbb', 'ccccccccccbbbbbb', 'cccccccccbbbbbbb', 'ccccccbbbbbbbbbb',
    'bbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbba', 'bbbbbbbbbbbbbaaa', 'bbbbbbbbbaaaaaaa',
  ],
  sleeve: [
    'ggfffeeffggfffee', 'hgfffeeffhgfffee', 'ggfffeeffggfffee', 'ggfffeeffggfffee',
    'eggfffeeffggfffe', 'eggfffeeffggfffe', 'eggfffeeffggfffe', 'eggfffeeffggfffe',
    'eeggfffeeffggfff', 'eeggfffeeffggfff', 'eeggfffeeffggfff', 'eeggfffeeffggfff',
    'eeeeeeeeeeeeeeee', 'kkkkkkkkkkkkkkkk', 'jjjjjjjjjjjjjjjj', 'iiiiiiiiiiiiiiii',
  ],
}
const HAND_COLORS = {
  a: [138, 74, 52], b: [184, 105, 74], c: [220, 148, 104], d: [248, 196, 150],
  e: [34, 47, 85], f: [52, 80, 140], g: [79, 122, 192], h: [134, 174, 228],
  i: [107, 74, 42], j: [150, 104, 60], k: [196, 154, 100],
}
const handPainter = (rows) => (x, y) => [...HAND_COLORS[rows[y][x]], 255]
/** The two hand tiles, added after every other tile so no existing tile number moves. */
export const HAND_TILES = { fist: PAINTERS.length, sleeve: PAINTERS.length + 1 }
PAINTERS.push(handPainter(HAND_GRIDS.fist), handPainter(HAND_GRIDS.sleeve))

// Home stage tiles, 143 on. The cut-out ones return NONE where there is nothing, which the shader leaves clear.
const WOOD_LOOKS = { planks: { light: [206, 160, 104], dark: [120, 86, 52] }, pale: { light: [234, 214, 176], dark: [176, 150, 112] } }
/** A fence gate leaf: two stiles, two rails and a middle brace, in the wood's colours (143 and 144). */
const gatePainter = ({ light, dark }) => (x, y, r) => {
  const stile = x <= 2 || x >= 13, rail = (y >= 1 && y <= 3) || (y >= 7 && y <= 9), brace = (x === 7 || x === 8) && y >= 1 && y <= 9
  if (stile) return mul(dark, (x === 0 || x === 15 ? 0.85 : 1) + r() * 0.1)
  if (brace) return mul(dark, 0.95 + r() * 0.1)
  if (rail) return mul(light, (y === 1 || y === 7 ? 1.08 : y === 3 || y === 9 ? 0.88 : 1) + r() * 0.08)
  return NONE
}
/** A hatch: boards in a frame with two straps and their studs (145 and 146). */
const trapdoorPainter = ({ light, dark }) => (x, y, r) => {
  const strap = (y === 3 || y === 4 || y === 11 || y === 12) && x >= 1 && x <= 14
  if (strap) return (x === 3 || x === 12) && (y === 3 || y === 11) ? mul([200, 200, 210], 1) : mul([62, 52, 48], 0.9 + r() * 0.15)
  if (x === 0 || x === 15 || y === 0 || y === 15) return mul(dark, 0.9 + r() * 0.1)
  if (x === 5 || x === 10) return mul(dark, 1)
  return mul(light, 0.9 + r() * 0.12)
}
PAINTERS.push(
  gatePainter(WOOD_LOOKS.planks), gatePainter(WOOD_LOOKS.pale), // 143, 144
  trapdoorPainter(WOOD_LOOKS.planks), trapdoorPainter(WOOD_LOOKS.pale), // 145, 146
  // 147 wooden lattice: sticks crossing in a frame
  (x, y, r) => {
    if (x === 0 || x === 15 || y === 0 || y === 15) return mul([128, 90, 52], 0.9 + r() * 0.1)
    if ((x + y) % 6 < 2 || (x - y + 18) % 6 < 2) return mul([176, 128, 76], 0.88 + r() * 0.14)
    return NONE
  },
  // 148 torch: a thin stick in the middle of the tile with a flame at its top (only columns 7 and 8 are ever shown)
  (x, y, r) => {
    if (x !== 7 && x !== 8) return NONE
    if (y < 3 || y > 15) return NONE
    if (y <= 4) return y === 3 && x === 8 ? NONE : mul([255, 232, 130], 1)
    if (y === 5) return mul([255, 170, 60], 0.95 + r() * 0.1)
    if (y === 6) return mul([200, 90, 30], 1)
    if (y === 7) return mul([60, 40, 28], 1)
    return mul([152, 106, 62], (x === 7 ? 1.08 : 0.82) + r() * 0.08)
  },
  // 149 lantern: a glowing cage with a cap, a base and a handle on top (columns 5 to 10; the handle is columns 7 and 8)
  (x, y, r) => {
    if (y >= 3 && y <= 6) return x === 7 || x === 8 ? mul([60, 52, 48], y === 3 ? 1.2 : 0.95) : NONE
    if (x < 5 || x > 10 || y < 7 || y > 15) return NONE
    if (y === 7 || y === 8 || y === 15) return mul([66, 56, 50], 0.95 + r() * 0.1)
    if (x === 5 || x === 10) return mul([66, 56, 50], 1)
    return mul([255, 214, 110], 0.92 + (x + y) % 3 * 0.06 + r() * 0.06)
  },
  // 150 sign: a plank board with three lines of writing, on a short post (the board is rows 2 to 9, the post below)
  (x, y, r) => {
    if (y >= 2 && y <= 9) {
      if (x === 0 || x === 15) return NONE
      if (x === 1 || x === 14 || y === 2 || y === 9) return mul([120, 86, 52], 0.9 + r() * 0.1)
      if ((y === 4 || y === 6 || y === 8) && x >= 3 && x <= (y === 6 ? 12 : y === 4 ? 10 : 8)) return mul([150, 108, 62], 1)
      return mul([226, 186, 124], 0.92 + r() * 0.1)
    }
    return mul([152, 106, 62], 0.9 + r() * 0.12)
  },
  // 151 polished stone: smooth grey blocks, each edge a shade lighter or darker
  (x, y, r) => {
    if (x === 0 || y === 0) return mul([170, 174, 186], 1)
    if (x === 15 || y === 15) return mul([108, 112, 124], 1)
    return mul([142, 146, 158], 0.96 + r() * 0.06)
  },
  // 152 marble: near white with faint grey veins running one way
  (x, y, r) => mul((x + y * 2) % 11 === 0 || (x * 2 - y + 40) % 13 === 0 ? [196, 198, 208] : [236, 234, 238], 0.97 + r() * 0.05),
  // 153 granite: pink-grey speckle
  (x, y, r) => mul(r() < 0.14 ? [124, 96, 94] : r() < 0.3 ? [190, 152, 144] : [164, 128, 122], 0.95 + r() * 0.08),
  // 154 slate: blue-grey in thin layers
  (x, y, r) => mul(y % 5 === 0 ? [60, 68, 82] : [82, 92, 108], 0.94 + r() * 0.1),
  // 155 limestone: pale cream with soft grain
  (x, y, r) => mul([218, 206, 172], 0.93 + r() * 0.1 - (y % 8 === 7 ? 0.06 : 0)),
  // 156 shutter: upright slats in a frame with a gap of light between each (the clear pixels are cut out)
  (x, y, r) => {
    if (x <= 1 || x >= 14 || y <= 1 || y >= 14) return mul([140, 98, 58], 0.9 + r() * 0.1)
    if (y % 3 === 0) return NONE
    return mul([196, 148, 92], (y % 3 === 1 ? 1.08 : 0.9) + r() * 0.08)
  },
  // 157 rope: a twisted strand down the middle of the tile
  (x, y, r) => {
    const mid = 7.5 + Math.sin(y * 0.9) * 0.6
    if (Math.abs(x - mid) < 1.6) return mul((y + x) % 4 < 2 ? [186, 156, 104] : [140, 112, 70], 0.92 + r() * 0.1)
    return NONE
  },
  // 158 to 161: a woven rug, a border round stripes, in cream, red, blue and green
  ...[[[226, 214, 184], [160, 132, 92]], [[176, 52, 48], [236, 200, 120]], [[52, 92, 176], [226, 222, 200]], [[62, 132, 84], [226, 214, 150]]].map(([base, edge]) => (x, y, r) => {
    const d = Math.min(x, y, 15 - x, 15 - y)
    if (d === 1 || d === 3) return mul(edge, 0.95 + r() * 0.06)
    if (d === 0) return mul(base, 0.82 + r() * 0.05)
    return mul(base, (x + y) % 4 < 2 ? 0.97 : 0.9 + r() * 0.04)
  }),
  // 162 throne cushion (the top): deep red with a gold button in the middle
  (x, y, r) => {
    if ((x === 7 || x === 8) && (y === 7 || y === 8)) return mul([240, 200, 90], 1)
    const edge = x <= 1 || y <= 1 || x >= 14 || y >= 14
    return mul(edge ? [150, 100, 40] : [150, 36, 52], 0.92 + r() * 0.1)
  },
  // 163 throne wood: dark carved wood with a gold line
  (x, y, r) => mul(y % 6 === 0 || x % 8 === 0 ? [226, 178, 70] : [96, 60, 40], 0.92 + r() * 0.1),
  // 164 sawbench top: planks with a saw lying across them
  (x, y, r) => {
    if (y >= 6 && y <= 8 && x >= 2 && x <= 13) return y === 6 ? mul([206, 210, 220], 1) : mul([120, 124, 136], 0.95 + r() * 0.08)
    if (y === 9 && x >= 2 && x <= 13 && x % 2 === 0) return mul([90, 94, 104], 1)
    if (x <= 1 || y <= 1 || x >= 14 || y >= 14) return mul([120, 86, 52], 0.95)
    return mul([206, 160, 104], 0.9 + r() * 0.12)
  },
  // 165 sawbench side: a plank frame on two trestles
  (x, y, r) => {
    if (y <= 3) return mul([226, 182, 120], 0.9 + r() * 0.1)
    if (y === 4) return mul([96, 66, 40], 1)
    if (x <= 2 || x >= 13 || (y > 4 && (x === 7 || x === 8) && y < 8)) return mul([150, 106, 62], 0.9 + r() * 0.1)
    return mul([120, 86, 52], 0.85 + r() * 0.08)
  },
)

// the sixteen colours in each family, in the order blocks.js lays them out: wool, stained glass, clay tile, plaster, dye
for (let family = 0; family < 5; family++) {
  for (const [, c] of COLORS) {
    const dark = c.map((v) => v * 0.7), light = c.map((v) => Math.min(255, v * 1.18 + 14))
    PAINTERS.push(
      family === 0 ? (x, y, r, t) => { const [cell, edge] = t.voronoi(x, y); return mul(c, (edge < 0.7 ? 0.82 : 0.95) + cell * 0.06 + r() * 0.05) }
        : family === 1 ? (x, y) => {
          if (x === 0 || y === 0 || x === 15 || y === 15) return [...light.map(Math.round), 255]
          if ((x + y) % 7 === 0 && x > 1 && y > 1 && x < 14 && y < 14) return [...c.map(Math.round), 255]
          return NONE
        }
          : family === 2 ? (x, y, r) => (x % 8 === 0 || y % 8 === 0 ? mul(dark, 1) : mul(c, ((x >> 3) + (y >> 3)) % 2 ? 0.96 : 1.02 + r() * 0.04))
            : family === 3 ? (x, y, r) => mul(c, 0.95 + r() * 0.07 + (y % 5 === 0 ? -0.04 : 0))
              : (x, y, r) => {
                // a small bottle with a cork, full of the colour
                if (x >= 6 && x <= 9 && y >= 1 && y <= 3) return mul([176, 132, 84], 0.95 + r() * 0.08)
                if (x >= 7 && x <= 8 && y >= 4 && y <= 5) return [210, 226, 232, 255]
                if (x >= 4 && x <= 11 && y >= 6 && y <= 14) {
                  const edge = x === 4 || x === 11 || y === 14 || y === 6
                  return edge ? [210, 226, 232, 255] : mul(c, (x < 7 ? 1.12 : 0.92) + r() * 0.05)
                }
                return NONE
              },
    )
  }
}

// 246 item frame: a wooden frame round a cream mat (the thing in it is drawn over the middle)
PAINTERS.push((x, y, r) => {
  const d = Math.min(x, y, 15 - x, 15 - y)
  if (d <= 1) return mul([140, 98, 58], (d === 0 ? 0.85 : 1.05) + r() * 0.06)
  if (d === 2) return mul([96, 66, 40], 1)
  return mul([232, 222, 196], 0.94 + r() * 0.06)
})

// the Home stage's pictures (hometiles.js names them, homepaint.js draws them); they start where the list above ends
if (PAINTERS.length !== HOME_TILE0) throw new Error(`home tiles start at ${HOME_TILE0} but there are ${PAINTERS.length} painters`)
PAINTERS.push(...homePainters(mul, NONE, COLORS.map(([, c]) => c)))

/** How many tile pictures there are, for checking that no block points past the last one. */
export const PAINTER_COUNT = PAINTERS.length

function gridPainter(rows, head) {
  return (x, y, r) => {
    const c = rows[y][x]
    if (c === '.') return NONE
    if (c === 'i') return [24, 20, 26, 255]
    if (HEAD_TONES[c]) return mul(head, HEAD_TONES[c] + r() * 0.06)
    return mul(HANDLE_TONES[c], 0.95 + r() * 0.1)
  }
}

/** An axe or shovel, handle from the bottom left, head at the top right. */
function toolSprite(kind, head) {
  return gridPainter(TOOL_GRIDS[kind], head)
}

/** A short sword, tip at the top right, with a brass-coloured guard. */
function blade(metal) {
  return gridPainter(TOOL_GRIDS.sword, metal)
}

/** A steak with a little bone sticking out: meat and a paler marbling. */
function steak(meat, fat) {
  const inMeat = (x, y) => ((x - 7) / 5.6) ** 2 + ((y - 8.5) / 4.6) ** 2 <= 1
  const inBone = (x, y) => (y >= 2 && y <= 5 && (x === 12 || x === 13)) || ((x === 11 || x === 14) && y >= 1 && y <= 2)
  const filled = (x, y) => inMeat(x, y) || inBone(x, y)
  return (x, y, r) => {
    if (inBone(x, y)) return [236, 230, 214, 255]
    if (inMeat(x, y)) return mul((x * 3 + y * 5) % 9 === 0 ? fat : meat, 0.88 + r() * 0.14)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (filled(x + dx, y + dy)) return [40, 22, 20, 255]
    return NONE
  }
}

/** A fish seen from the side, facing left: a body, a paler belly, a tail and fins. `eel` makes it long and thin. */
function fish(body, belly, fin, eel) {
  const inBody = (x, y) => {
    if (eel) { const cy = 8 + Math.sin(x * 0.7) * 1.2; return x >= 1 && x <= 14 && Math.abs(y - cy) <= 1.6 - (x > 12 ? (x - 12) * 0.5 : 0) }
    return ((x - 6.5) / 5.6) ** 2 + ((y - 8) / 3.4) ** 2 <= 1
  }
  const inTail = (x, y) => !eel && x >= 11 && x <= 15 && Math.abs(y - 8) <= (x - 10) * 0.9 && Math.abs(y - 8) >= (x - 13) * 1.2
  const inFin = (x, y) => !eel && ((y === 4 && x >= 5 && x <= 8) || (y === 5 && x >= 4 && x <= 9))
  const filled = (x, y) => inBody(x, y) || inTail(x, y) || inFin(x, y)
  return (x, y, r) => {
    if (inBody(x, y)) {
      if (x === (eel ? 2 : 3) && y === (eel ? Math.round(8 + Math.sin(1.4) * 1.2) - 1 : 7)) return [16, 16, 20, 255] // the eye
      const lower = y > (eel ? 8 + Math.sin(x * 0.7) * 1.2 : 8.5)
      return mul(lower ? belly : body, 0.88 + r() * 0.14 + ((x * 7 + y * 3) % 5 === 0 ? 0.15 : 0))
    }
    if (inTail(x, y) || inFin(x, y)) return mul(fin, 0.9 + r() * 0.12)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (filled(x + dx, y + dy)) return [24, 22, 28, 255]
    return NONE
  }
}

function robe(c) {
  return (x, y, r) => {
    if (y === 9 || y === 10) return mul([110, 74, 44], 0.95) // belt
    const fold = x % 5 === 2 ? 0.82 : 1
    return mul(c, fold * (0.9 + r() * 0.12))
  }
}

function pick(head) {
  return gridPainter(TOOL_GRIDS.pick, head)
}

function fur(base, tuft, stripes) {
  return (x, y, r) => {
    if (stripes && (y + (x >> 2)) % 6 < 2) return mul(tuft, 0.9 + r() * 0.15)
    return r() < 0.18 ? mul(tuft, 0.9 + r() * 0.2) : mul(base, 0.9 + r() * 0.14)
  }
}

function face(base, eye, cheek) {
  return (x, y, r) => {
    const inEye = (cx) => x >= cx && x <= cx + 2 && y >= 5 && y <= 8
    if (inEye(3) || inEye(11)) {
      if ((x === 3 || x === 11) && y === 5) return [255, 255, 255, 255] // a glint
      return mul(eye, 1)
    }
    if ((y === 10 || y === 11) && (x === 1 || x === 2 || x === 13 || x === 14)) return mul(cheek, 1)
    if (y === 11 && (x === 7 || x === 8)) return mul(eye, 1.4)
    return mul(base, 0.92 + r() * 0.1)
  }
}

export function makeAtlas() {
  const W = ATLAS_COLS * 16, Hh = ATLAS_ROWS * 16
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = Hh
  const g = canvas.getContext('2d')
  const img = g.createImageData(W, Hh)
  PAINTERS.forEach((paint, tile) => {
    const r = rng(tile * 9973 + 17)
    const pts = Array.from({ length: 7 }, () => [r() * 16, r() * 16, r()])
    const cracks = new Set()
    let cx = Math.floor(r() * 16), cy = Math.floor(r() * 16)
    for (let i = 0; i < 9; i++) {
      cracks.add(cx + ',' + cy)
      cx = (cx + 1) % 16
      cy = (cy + (r() < 0.5 ? 1 : -1) + 16) % 16
    }
    const marks = new Set()
    for (let i = 0; i < 6; i++) {
      const mx = Math.floor(r() * 13), my = Math.floor(r() * 16), len = 2 + Math.floor(r() * 3)
      for (let k = 0; k < len; k++) marks.add(mx + k + ',' + my)
    }
    // branching cracks spreading from the middle; each pixel notes how far along it appears
    const cracks2 = new Map()
    for (let b = 0; b < 7; b++) {
      let px = 7.5, py = 7.5
      const ang = (b / 7) * Math.PI * 2 + r()
      for (let s = 0; s < 11; s++) {
        px += Math.cos(ang) + (r() - 0.5) * 1.2
        py += Math.sin(ang) + (r() - 0.5) * 1.2
        const key = Math.floor(px) + ',' + Math.floor(py)
        if (px < 0 || py < 0 || px >= 16 || py >= 16) break
        if (!cracks2.has(key)) cracks2.set(key, Math.min(0.92, 0.05 + s / 12 + r() * 0.06))
      }
    }
    const spotList = Array.from({ length: 6 }, () => [r() * 16, r() * 16, 1.2 + r() * 1.3])
    const t = {
      cracks2,
      spots: (x, y) => spotList.some(([sx, sy, sr]) => Math.hypot(x + 0.5 - sx, y + 0.5 - sy) < sr),
      drip: Array.from({ length: 16 }, () => Math.floor(r() * 3)),
      wave: Array.from({ length: 16 }, () => r()),
      blades: Array.from({ length: 7 }, () => [2 + Math.floor(r() * 12), 6 + Math.floor(r() * 9), (r() - 0.5) * 0.5]),
      crack: (x, y) => cracks.has(x + ',' + y),
      marks: (x, y) => marks.has(x + ',' + y),
      voronoi(x, y) {
        let a = 1e9, b = 1e9, cell = 0
        for (const p of pts) {
          let dx = Math.abs(x + 0.5 - p[0]), dy = Math.abs(y + 0.5 - p[1])
          dx = Math.min(dx, 16 - dx)
          dy = Math.min(dy, 16 - dy)
          const d = Math.hypot(dx, dy)
          if (d < a) { b = a; a = d; cell = p[2] } else if (d < b) b = d
        }
        return [cell, b - a]
      },
      shard(x, y) {
        for (const [px, py] of pts.slice(0, 4)) {
          const dx = x - px, dy = y - py
          if (Math.abs(dx) + Math.abs(dy) * 0.5 < 2.2) return 1 - (Math.abs(dx) + Math.abs(dy)) / 6
        }
        return 0
      },
    }
    // (added last so the other textures keep their random patterns)
    t.reeds = Array.from({ length: 5 }, () => [1 + Math.floor(r() * 14), 7 + Math.floor(r() * 9)])
    const ox = (tile % ATLAS_COLS) * 16, oy = Math.floor(tile / ATLAS_COLS) * 16
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const c = paint(x, y, r, t)
        const i = ((oy + y) * W + ox + x) * 4
        img.data[i] = Math.max(0, Math.min(255, c[0]))
        img.data[i + 1] = Math.max(0, Math.min(255, c[1]))
        img.data[i + 2] = Math.max(0, Math.min(255, c[2]))
        img.data[i + 3] = c[3] ?? 255
      }
    }
  })
  g.putImageData(img, 0, 0)
  return canvas
}
