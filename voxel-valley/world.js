// Voxel Valley: blocks, procedural textures, terrain generation, lighting and chunk meshing.

import { NEW_TILES } from './tiles.js'

export const CS = 16 // chunk width and depth
export const H = 64 // world height
export const SEA = 24

export const AIR = 0, MOSS = 1, SOIL = 2, STONE = 3, SAND = 4, WATER = 5, TIMBER = 6, CANOPY = 7,
  PLANKS = 8, BRICK = 9, GLASS = 10, SNOW = 11, LAMP = 12, RUBBLE = 13, CLAY = 14, CRYSTAL = 15,
  GRASS = 16, EMBERBLOOM = 17, SKYBELL = 18, NEEDLES = 19, SPINEPLANT = 20, PALE = 21,
  COT = 22, CAP = 23, STALK = 24, BLOSSOM = 25, GLOWMOSS = 26,
  BASALT = 27, ASH = 28, EMBER = 29, CHARWOOD = 30, MUD = 31, MIREMOSS = 32, REEDS = 33, LILY = 34, ICE = 35,
  STONE_TILES = 36, MOSSY_BRICK = 37, THATCH = 38, PALE_PLANKS = 39, SUNORE = 40, SUNSTONE = 41, GLOWSHROOM = 42,
  GOURD = 43, GLOWGOURD = 44, CRATE = 45, SHELF = 46, TINTED = 47, CACHE = 48, SAPLING = 49,
  GOLDGRAIN = 50, SWEETBERRY = 51, EMBERHEART = 52, FARMLAND = 53,
  GLOOMSILK = 54, TROUT = 55, GLOWFIN = 56, EEL = 57, NEST = 58,
  VENISON = 59, ROAST = 60, GRILLED = 61, FLUFF = 62, CAMPFIRE = 63,
  BED_HEAD = 64, CRAFT_TABLE = 65, STICK = 66, ROD = 83,
  CHEST = 84, FURNACE = 85, COAL_ORE = 86, COAL = 87
/** Tools: [pick, axe, shovel, blade] ids for each tier (1 wood, 2 stone, 3 crystal, 4 sunstone). */
export const TOOL_IDS = [null, [67, 68, 69, 70], [71, 72, 73, 74], [75, 76, 77, 78], [79, 80, 81, 82]]
export const BED = COT

// tiles: [top, side, bottom] indexes into the texture atlas
// sound: which noise digging and walking on it makes
export const BLOCKS = [
  { name: 'Air' },
  { name: 'Moss', tiles: [0, 1, 2], sound: 'soft' },
  { name: 'Soil', tiles: [2, 2, 2], sound: 'soft' },
  { name: 'Stone', tiles: [3, 3, 3], sound: 'hard' },
  { name: 'Sand', tiles: [4, 4, 4], sound: 'sand' },
  { name: 'Water', tiles: [5, 5, 5], clear: true, sound: 'water' },
  { name: 'Timber', tiles: [7, 6, 7], sound: 'wood' },
  { name: 'Canopy', tiles: [8, 8, 8], clear: true, sound: 'leaf' },
  { name: 'Planks', tiles: [9, 9, 9], sound: 'wood' },
  { name: 'Brick', tiles: [10, 10, 10], sound: 'hard' },
  { name: 'Glass', tiles: [11, 11, 11], clear: true, sound: 'glass' },
  { name: 'Snow', tiles: [12, 12, 12], sound: 'snow' },
  { name: 'Lamp', tiles: [13, 13, 13], glow: 15, sound: 'glass' },
  { name: 'Rubble', tiles: [14, 14, 14], sound: 'hard' },
  { name: 'Clay', tiles: [15, 15, 15], sound: 'soft' },
  { name: 'Crystal', tiles: [16, 16, 16], glow: 9, sound: 'glass' },
  { name: 'Tall grass', tiles: [17, 17, 17], plant: true, sound: 'leaf' },
  { name: 'Emberbloom', tiles: [18, 18, 18], plant: true, sound: 'leaf' },
  { name: 'Skybell', tiles: [19, 19, 19], plant: true, sound: 'leaf' },
  { name: 'Pine needles', tiles: [20, 20, 20], clear: true, sound: 'leaf' },
  { name: 'Spineplant', tiles: [22, 21, 22], sound: 'leaf' },
  { name: 'Pale timber', tiles: [24, 23, 24], sound: 'wood' },
  { name: 'Bed', tiles: [130, 129, 9], ht: 0.5625, clear: true, sound: 'wood' },
  { name: 'Glowcap', tiles: [34, 34, 36], glow: 11, sound: 'soft' },
  { name: 'Mushroom stalk', tiles: [36, 35, 36], sound: 'soft' },
  { name: 'Blossom', tiles: [37, 37, 37], clear: true, sound: 'leaf' },
  { name: 'Glowmoss', tiles: [41, 42, 2], sound: 'soft' },
  { name: 'Basalt', tiles: [45, 45, 45], sound: 'hard' },
  { name: 'Ash', tiles: [46, 46, 46], sound: 'sand' },
  { name: 'Ember stone', tiles: [47, 47, 47], glow: 12, sound: 'hard' },
  { name: 'Charwood', tiles: [49, 48, 49], sound: 'wood' },
  { name: 'Mud', tiles: [50, 50, 50], sound: 'soft' },
  { name: 'Mire moss', tiles: [51, 52, 50], sound: 'soft' },
  { name: 'Reeds', tiles: [53, 53, 53], plant: true, sound: 'leaf' },
  { name: 'Lily pad', tiles: [54, 54, 54], plant: true, flat: true, sound: 'leaf' },
  { name: 'Ice', tiles: [55, 55, 55], sound: 'glass' },
  { name: 'Stone tiles', tiles: [56, 56, 56], sound: 'hard' },
  { name: 'Mossy brick', tiles: [57, 57, 57], sound: 'hard' },
  { name: 'Thatch', tiles: [58, 58, 58], sound: 'leaf' },
  { name: 'Pale planks', tiles: [59, 59, 59], sound: 'wood' },
  { name: 'Sunstone ore', tiles: [60, 60, 60], sound: 'hard' },
  { name: 'Sunstone', tiles: [61, 61, 61], glow: 14, sound: 'glass' },
  { name: 'Glowshroom', tiles: [62, 62, 62], plant: true, glow: 7, sound: 'leaf' },
  { name: 'Gourd', tiles: [64, 63, 64], sound: 'soft', food: 5 },
  { name: 'Glowgourd', tiles: [64, 65, 64], glow: 13, sound: 'soft' },
  { name: 'Crate', tiles: [66, 66, 66], sound: 'wood' },
  { name: 'Scroll shelf', tiles: [59, 67, 59], sound: 'wood' },
  { name: 'Tinted glass', tiles: [68, 68, 68], clear: true, sound: 'glass' },
  { name: 'Treasure cache', tiles: [69, 70, 70], sound: 'wood' },
  { name: 'Sapling', tiles: [71, 71, 71], plant: true, sound: 'leaf' },
  { name: 'Goldgrain', tiles: [87, 87, 87], plant: true, sound: 'leaf', food: 1 },
  { name: 'Sweetberry bush', tiles: [88, 88, 88], plant: true, sound: 'leaf', food: 3 },
  { name: 'Ember heart', tiles: [91, 91, 91], glow: 15, sound: 'glass' },
  { name: 'Farmland', tiles: [92, 2, 2], sound: 'soft' },
  // items: carried and used, never placed (they draw flat, like plants)
  { name: 'Gloom silk', tiles: [100, 100, 100], item: true, sound: 'leaf' },
  { name: 'Valley trout', tiles: [101, 101, 101], item: true, sound: 'soft', food: 4 },
  { name: 'Glowfin', tiles: [102, 102, 102], item: true, sound: 'soft', food: 8 },
  { name: 'Mire eel', tiles: [103, 103, 103], item: true, sound: 'soft', food: 6 },
  { name: 'Gloom nest', tiles: [104, 104, 104], glow: 6, sound: 'leaf' },
  { name: 'Raw venison', tiles: [110, 110, 110], item: true, sound: 'soft', food: 3 },
  { name: 'Roast venison', tiles: [111, 111, 111], item: true, sound: 'soft', food: 9 },
  { name: 'Grilled fish', tiles: [112, 112, 112], item: true, sound: 'soft', food: 8 },
  { name: 'Fluff', tiles: [109, 109, 109], sound: 'snow' },
  { name: 'Campfire', tiles: [113, 114, 114], glow: 14, clear: true, sound: 'wood' },
  { name: 'Bed', tiles: [128, 129, 9], ht: 0.5625, clear: true, sound: 'wood', drop: COT }, // the head end
  { name: 'Crafting table', tiles: [126, 127, 9], sound: 'wood' },
  { name: 'Stick', tiles: [115, 115, 115], item: true, sound: 'wood' },
  { name: 'Wooden pick', tiles: [116, 116, 116], item: true, sound: 'wood', tool: { kind: 'pick', tier: 1, uses: 60 } },
  { name: 'Wooden axe', tiles: [117, 117, 117], item: true, sound: 'wood', tool: { kind: 'axe', tier: 1, uses: 60 } },
  { name: 'Wooden shovel', tiles: [121, 121, 121], item: true, sound: 'wood', tool: { kind: 'shovel', tier: 1, uses: 60 } },
  { name: 'Wooden blade', tiles: [125, 125, 125], item: true, sound: 'wood', tool: { kind: 'blade', tier: 1, uses: 60 } },
  { name: 'Stone pick', tiles: [39, 39, 39], item: true, sound: 'wood', tool: { kind: 'pick', tier: 2, uses: 132 } },
  { name: 'Stone axe', tiles: [118, 118, 118], item: true, sound: 'wood', tool: { kind: 'axe', tier: 2, uses: 132 } },
  { name: 'Stone shovel', tiles: [122, 122, 122], item: true, sound: 'wood', tool: { kind: 'shovel', tier: 2, uses: 132 } },
  { name: 'Stone blade', tiles: [97, 97, 97], item: true, sound: 'wood', tool: { kind: 'blade', tier: 2, uses: 132 } },
  { name: 'Crystal pick', tiles: [40, 40, 40], item: true, sound: 'wood', tool: { kind: 'pick', tier: 3, uses: 260 } },
  { name: 'Crystal axe', tiles: [119, 119, 119], item: true, sound: 'wood', tool: { kind: 'axe', tier: 3, uses: 260 } },
  { name: 'Crystal shovel', tiles: [123, 123, 123], item: true, sound: 'wood', tool: { kind: 'shovel', tier: 3, uses: 260 } },
  { name: 'Crystal blade', tiles: [98, 98, 98], item: true, sound: 'wood', tool: { kind: 'blade', tier: 3, uses: 260 } },
  { name: 'Sunstone pick', tiles: [72, 72, 72], item: true, sound: 'wood', tool: { kind: 'pick', tier: 4, uses: 900 } },
  { name: 'Sunstone axe', tiles: [120, 120, 120], item: true, sound: 'wood', tool: { kind: 'axe', tier: 4, uses: 900 } },
  { name: 'Sunstone shovel', tiles: [124, 124, 124], item: true, sound: 'wood', tool: { kind: 'shovel', tier: 4, uses: 900 } },
  { name: 'Sunstone blade', tiles: [99, 99, 99], item: true, sound: 'wood', tool: { kind: 'blade', tier: 4, uses: 900 } },
  { name: 'Fishing rod', tiles: [106, 106, 106], item: true, sound: 'wood', tool: { kind: 'rod', tier: 1, uses: 64 } },
  // containers: right-click to open (their contents live in the game's container store, not the block)
  { name: 'Chest', tiles: [131, 132, 131], sound: 'wood' },
  { name: 'Furnace', tiles: [133, 134, 133], sound: 'hard' },
  { name: 'Coal ore', tiles: [135, 135, 135], sound: 'hard' },
  { name: 'Coal', tiles: [136, 136, 136], item: true, sound: 'hard' },
]

const isPlant = new Uint8Array(BLOCKS.length)
const OCC = new Uint8Array(BLOCKS.length)
const SOLID = new Uint8Array(BLOCKS.length)
/** How much light drops passing into a block; 255 = it stops light. */
const ATTEN = new Uint8Array(BLOCKS.length)
BLOCKS.forEach((b, id) => {
  isPlant[id] = b.plant ? 1 : 0
  OCC[id] = id !== AIR && !b.clear && !b.plant ? 1 : 0
  SOLID[id] = id !== AIR && id !== WATER && !b.plant ? 1 : 0
  ATTEN[id] = OCC[id] ? 255 : id === WATER ? 3 : b.clear && id !== GLASS ? 2 : 1
})
/** How tall a block is (beds are lower than a full block). */
const HT = new Float32Array(BLOCKS.length)
BLOCKS.forEach((b, id) => { HT[id] = b.ht || 1 })
export const heightOf = (id) => HT[id]
export const occludes = (id) => OCC[id] === 1
export const solid = (id) => SOLID[id] === 1
export const plant = (id) => isPlant[id] === 1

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
   * light may have changed. null if nothing changed.
   */
  set(x, y, z, id) {
    if (y < 0 || y >= H) return null
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS)
    const key = chunkKey(cx, cz)
    const c = this.chunks.get(key)
    if (!c) return null
    const i = idx(x - cx * CS, y, z - cz * CS)
    if (c.data[i] === id) return null
    c.data[i] = id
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
  let glowing = 0, ri = 0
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

// stem shapes for plants: true where a pixel is part of the stalk
const grassBlade = (x, y, t) => t.blades.some(([bx, h, lean]) => y >= 16 - h && Math.round(bx + (16 - y) * lean) === x)

const SOIL_TOP = '8f5c457c503c704836764b39794e3a754c39915d467e513d7a4f3b794e3b744a387048378a58438b59446f47367c4f3c8857426c463583543f6d463571493788574283544080533e8957436d46358354408756417148367e503d89705f7a4f3b7a4e3c8a594367413280523f704836764c3a7a4e3b754b39784d3a7c4f3c7d503c9278667a4e3b764c39886f5e83543f6f47366a44338455408f5b457e513e754b39734938764b398e5c459a7f6a8e5a447149376440308757428454407149377048377c503c885742955f487c4f3c70483684554080513e774c39744b386f473586564170483680523e8a72607b4e3c7c4f3d905c47714937754b38714937794e3b6f4736754a38855540724937915d46875741875642905c467a4e3b784d3b8756419379666b45346e47358555417d503c7e513d6d46346743327349389077646f47368b72607c4f3c64403181533f8354408958427048368958427d503c8a59437f513e875641734a387248377d503c7f523d7b4f3c754b387d503c794d3b774c39734937774c396e47368b594380523e8c5a44865641957b688f5c4581533f7b4e3b82533f7b4f3c6541316742327048377b4f3b9379667148367d4f3c754c397e513d734a388656416d46347e503c744a38764b397f513d8a72607c4f3c784d3a7349388858428757428556407a4f3c7e513c7e513e6e4635764c39774d3a724a388f7664764b38734a388857426c45347e503d895843905c45724938875742784c3a84544085554080533f6641327d513d784d3a7048377b4f3c917764784d3b764c398d7462714936784d3a8f76647048378a58446e47358958427c4f3c85554080523e6c45357b4e3c7c4f3c7d503d915d467149377349378455406e4736845540794d3b724937905d46774b397249378455408e5c447d503c855641977d696b45346c45348354408b5a44895842744b38855540855540774d396a43348c5a446b453481523f744a387e513d73493770483680523e7d503d925e47734a388e5b457f513e734a387149378857417248378a5843845541794d3a80513e'
const STONE_TILE = '767b88797f8d7e84927c8290848a99818794787d8a7a7f8c8187957a7f8d818795787e8b7c828f7a808d7b818f777c897d83917579878086947f85927b818f787e8b7e8492828997787e8b828897757b888187957d83907a808d787e8c797f8b7e8493797f8d7a808e767c89747a877e84937d83907f85927d8391838897787e8a7b818f7b808e7f85927b818f797f8c7f8593777d8a7a808e83899771768379808d7d83917c828f7b818e787e8b767c897a808d767b89848a997f84927c82907c818f787d89757a877b82907c83907e8391797e8b787e8b777d8a808794787e8b7d8391767b88848a987c818f797e8c7d83917d82907d8290777d8b8187957378857d83917378857278848087957c83907f8593787f8b7c828f7f84937479867c818f7b818e7b818e767d89787e8b7d83907c828f767c887a808d7378848086947e8491838996757a877c828f7f85937c8290797f8d8187947d83907d838f7f85927d83907e8492767c89787d8b808694767b88828795737784777c897e84927b818e797f8c818695787e8b7a808e8086947d83917e8491818795787d8a7e8391777d8a808694757b887e84917d828f7a808e7c828f7e84927c828f7b818e787e8b7377847d82907c82907a7f8d8288968288977b818e7e83918086947a7f8d878c9b7b808d7f8492747a887a808d7b818e797f8d7d8391797e8b797f8c7f85937b808e737986797f8c8085937c828f828897787f8c737985767b88757a87727784787f8c7f85937f85928288967e83927378857f8694818795757b887f85947b818f838997727784808694787d8a7a7f8c7f85938086947d8391767b887176837d8490797e8b7a7f8d767c8979808d707582888e9d808593777c897e8492787d8b808794747a867f8593787f8b757b87757a877a808d7a808d7a7f8d8085937277847f8593808694787e8c8187957b818e7f8593777d8a828896767b887e8391797f8c7a7f8d787e8b787e8c7b818f797e8b7a808e767a88858c9a7e8491838997767c897a7f8d757b887e83927a7f8d8187957b808d7b818e7b818f7e8493'
const fixedTile = (data, x, y) => {
  const i = (y * 16 + x) * 6
  return [0, 2, 4].map((k) => parseInt(data.slice(i + k, i + k + 2), 16))
}
// fixed 16x16 tile with see-through pixels: 8 hex digits a pixel (rgba)
const fixedTileA = (data, x, y) => {
  const i = (y * 16 + x) * 8
  return [0, 2, 4, 6].map((k) => parseInt(data.slice(i + k, i + k + 2), 16))
}
const TIMBER_SIDE = '70544245332c6a4e3d6c5140634939694d3d6f534146332c624839735644684c3c44322b6f53416c514044322b735744654a3a6f53416348396248396a4e3d7255436e534145332c745745684c3c694d3c46342d674c3c6349394130297154426248396e52416c5140694d3d705442684c3c654a3b44322b6d524063483964493a43312a6c514074574545332c6a4e3d6e5241664b3b43312a6a4e3d654a3b664b3b71554343322b6d514063493a654a3b42312a7155436f534144322b725643705442694d3d44322b705442654b3b73564464493a694d3d624839664b3b654a3a43312a674c3b654a3a43322b6d5240674c3c63493942302a7155436f54426c51406c5140664b3b664b3b64493a694d3d43312a6d5240654a3b413029654a3a654a3a63493942302a624839684d3c72554374574444322b745745684d3c72554345322b6f534174574544322b725543644a3a6e524144322b705442725543654a3a62483943312a7356446a4e3d6d524047342d63493973564445332c6f534163493962483946342c694d3c63493974574570544245332c7255436c513f6e534142312a7256436d524046332c694d3c6d51406e524146332c74574474574470544270544243312a634939644a3a694d3d44322b6f534162483943312a624839674c3b684d3c44322b6e5341715543694d3d73564344322b664b3b694d3c73564446332c6a4e3d654a3a43312a624839634939664b3b47342d6f5341694d3d674c3c6e5341664b3b634939694d3d71554345332c654a3a63493942312a664b3b6d524043312a654a3a735644684d3c674c3c674c3c664b3b725643745744664b3b43312a6e5341684c3c44322b664b3b674c3c45322b664b3b7054426f53416d514070544263493942302a6e5241694d3d43312b674c3c6c514045332c644a3a694d3d42312a654a3a664b3b7256436c5140624839654a3a45332c6a4e3d6c513f6c513f745744654b3b43312a6e5241664b3b45322b7457446f5342634939684d3c694d3d45332c72564372554363493944322b674c3c6c514043312a6d5240'
const PINE_TILE = '235546ff316852ff346e57ff245747ff1b463aff1b463bff235747ff245848ff255a49ff245848ff255b4aff255a4aff245848ff245949ff316752ff235546ff245848ff306651ff336d56ff245949ff1c483cff1d4a3eff255a49ff245848ff1d4a3eff1c483cff1c483cff255b4bff326953ff306651ff316852ff245848ff00000000255949ff336b55ff235647ff1b463aff00000000255b4aff1c483cff1b473bff1d4a3dff1d4a3eff255a49ff326b55ff346d57ff306751ff235546ff255a49ff245747ff255b4bff000000001b473bff1d4a3eff1c483cff1d4a3eff000000001d4a3dff255b4aff336b55ff336d56ff326b54ff336c56ff235546ff245949ff1c493dff1c473bff1b463aff1c483cff1b453aff1c483cff1c493dff1c493dff245848ff346e57ff316752ff316853ff336c56ff255a4aff235545ff326a54ff1c493cff1b463aff1c473bff255a49ff235647ff235546ff000000001d4b3eff1d4b3eff235545ff255a4aff255a4aff235647ff336d56ff336d56ff336c56ff245848ff1d4b3eff245747ff326a54ff326a54ff336d56ff245848ff1d4b3eff1b463bff1b463bff000000001d4a3eff235646ff326a54ff316852ff326954ff235546ff00000000235646ff326a54ff336b55ff336c56ff255b4bff1c473bff1c493cff1b463bff1c483cff245747ff245949ff235647ff336d56ff326a54ff235647ff1c493cff255a4aff336d56ff326954ff326953ff245948ff1d4a3eff000000001b463aff245747ff316953ff235747ff1b463aff316853ff336d56ff235647ff1c473cff235647ff316853ff235646ff245747ff235546ff245848ff235647ff245949ff235646ff245949ff235545ff1c473bff245848ff326a54ff245949ff1c473bff1d4a3eff235747ff235646ff235546ff316852ff326b55ff306651ff326b55ff245848ff1c483cff1c483cff1c473bff255a49ff1b463aff1b473bff00000000235646ff306751ff336c56ff326a54ff336c56ff326953ff316752ff316953ff235646ff235646ff000000001d4b3eff1c483cff1b463aff1c493dff245949ff336c56ff336b55ff326a54ff336d56ff316953ff245949ff336c56ff346e57ff336b55ff255a4aff1c493cff1c473bff1c473bff1b453aff00000000255a4aff326953ff316852ff326a54ff255a4aff326b55ff326a54ff326a54ff336c56ff245747ff245848ff1b463aff1c473bff00000000255a49ff245949ff235546ff316752ff346e57ff326953ff255c4bff255a4aff316852ff245747ff255949ff245848ff235546ff255c4bff1c473bff1d4a3dff255b4aff255a4aff326954ff336c55ff245848ff255b4aff245748ff235647ff336d56ff235445ff245949ff255b4bff255a4aff245747ff235646ff245848ff'
const BLOSSOM_TILE = 'e493b6fff2b3ccffffbdd8ffea97baffda84a9ffda85aaffe996b9ffeb97bbfff09bbfffed99bdfff39dc2fff29cc1ffeb97bbffef9abeffefb1caffe594b7ffed99bdffedafc8fffcbbd5ffee99bdffdf87adffe68cb3fff09bc0ffec98bcffe78cb4ffe088aeffe189affff59ec3fff4b4ceffeeb0c9fff1b2ccffed99bdff00000000f09abffff9b8d3ffe895b8ffda84a9ff00000000f49dc2ffdf87adffdc86abffe58bb2ffe68cb3fff19bc0fff8b7d1fffebcd7ffeeb0caffe593b6fff09bbfffe996b9fff59ec3ff00000000dc85abffe78cb4ffe088aeffe68cb3ff00000000e58bb2fff39dc2fff9b8d2fffcbbd5fff7b7d1fffcbad5ffe594b7ffee99beffe48ab1ffdd86acffda84a9ffde87adffd883a8ffe188aeffe38ab0ffe48ab1ffec98bcffffbdd8fff0b2cbfff2b3cdfffbb9d4fff19bc0ffe392b5fff6b6d0ffe289afffd984a8ffdd86acfff09bbfffe895b8ffe593b6ff00000000e88db4ffe88db5ffe392b5fff19bc0fff19cc0ffe895b9fffdbbd6fffdbbd6fffbbad5ffec98bcffe88db4ffe996bafff7b7d1fff6b6d0fffdbbd6ffec98bcffe98db5ffdb85aaffdb85aaff00000000e68bb2ffe594b7fff6b6d0fff1b2ccfff5b5cfffe493b6ff00000000e694b7fff7b7d1fff9b8d3fffbb9d4fff49dc3ffdd86acffe289afffdb85aaffdf87adffe996baffef9abfffe895b9fffdbbd6fff6b6d0ffe895b9ffe289affff19bc0fffdbbd6fff5b5cffff4b4ceffed99bdffe68cb3ffe088aeffd984a9ffea97bafff3b4ceffe895b9ffda84a9fff3b3cdfffdbbd6ffe795b8ffde87adffe895b9fff2b3cdffe694b7ffea97baffe493b6ffec98bcffe895b9ffef9abeffe694b7ffef9abeffe392b5ffdc86abffec98bcfff6b6d0ffee99beffde86acffe78cb4ffe895b9ffe795b8ffe493b6fff0b2cbfff8b7d2ffecafc8fff8b8d2ffeb98bcffe088aeffdf87adffdd86abfff19bc0ffda84a9ffdc86abff00000000e694b7ffeeb0c9fffbb9d4fff6b6d0fffbbad5fff4b4ceffefb1cafff3b3cdffe795b8ffe694b7ffe58bb2ffe98db5ffe088aeffd984a8ffe28ab0ffee9abefffbbad4fff9b8d2fff7b6d0fffcbad5fff3b4ceffef9abefffcbad5ffffbdd8fff9b8d3fff19bc0ffe289afffdd86acffdd86acffd883a8ff00000000f29cc0fff4b4cefff2b3ccfff7b7d1fff39cc1fff8b7d1fff5b5cffff6b6d0fffbb9d4ffe996baffeb97bbffda84a9ffdd86acff00000000f19bc0ffee99bdffe593b6fff0b2cbfffebcd7fff4b5cffff59ec4fff29cc0fff1b2cbffe996baffef9abfffeb97bbffe594b6fff59ec4ffde87acffe58bb2fff39dc2fff39cc1fff5b5cffffab9d4ffeb97bbfff49dc2ffea97bbffe895b8fffdbbd6ffe392b5ffee99befff59ec3fff29cc1ffe996b9ffe795b8ffec98bcff'
const CANOPY_TILE = '327c57ff418b60ff459466ff347f59ff2b6d50ff2b6d50ff337e59ff347f5aff35825cff34815aff36845dff35845cff347f5aff35825bff408a5fff327c57ff34805aff40895eff449265ff34815bff2c7052ff2d7354ff35825cff34805aff2d7455ff2c7052ff2c7052ff36855dff418d61ff40895fff418b60ff34815aff0000000035825bff439063ff337e58ff2b6d50ff0000000036845dff2c6f52ff2b6e50ff2d7354ff2d7354ff35835cff428f63ff449365ff408a5fff327c57ff35825cff337e59ff36855dff000000002b6e50ff2d7455ff2c7052ff2d7354ff000000002d7354ff36845dff438f63ff449264ff428f63ff439164ff337c57ff34815bff2d7253ff2b6e51ff2b6d50ff2c6f51ff2a6c4fff2c7052ff2d7153ff2d7253ff34805aff459366ff408b60ff418c61ff439164ff35835cff327b57ff428e62ff2c7153ff2b6c4fff2b6f51ff35825cff337e58ff327c57ff000000002e7455ff2e7455ff327b57ff35835cff35835cff337e58ff449265ff449265ff439164ff34805aff2e7455ff337f59ff428f62ff428e62ff449265ff34805aff2e7455ff2b6d50ff2b6d50ff000000002d7354ff337c58ff428e62ff418b60ff428d61ff327c57ff00000000337d58ff428e62ff439063ff439164ff36855dff2b6f51ff2c7153ff2b6e50ff2c7052ff337f59ff35825bff337e58ff449265ff428e62ff337e58ff2c7153ff35835cff449265ff428d61ff418d61ff34815bff2d7354ff2c7052ff2b6d4fff347f59ff418c61ff337e59ff2b6d50ff418c61ff449265ff337d58ff2c6f51ff337e58ff418c61ff337d58ff347f59ff327c57ff34805aff337e58ff35825bff337d58ff35825bff327b56ff2b6e51ff34805aff428e62ff34815bff2c6f51ff2d7455ff337e59ff337d58ff327c57ff418b60ff438f63ff3f885eff438f63ff34805aff2c7052ff2c6f51ff2b6e51ff35835cff2b6d50ff2b6e51ff00000000337d58ff40895fff439164ff428e62ff439164ff418d61ff408a5fff418c61ff337d58ff337d58ff000000002e7455ff2c7052ff2b6c4fff2c7153ff35815bff439164ff439063ff428e62ff449164ff418c61ff35825bff449164ff449366ff439063ff35835cff2c7153ff2b6f51ff2b6f51ff2a6c4fff0000000035835cff418d61ff418b60ff428f62ff35845dff428f63ff428d62ff428e62ff439164ff337e59ff347f5aff2b6d50ff2b6f51ff0000000035825cff34815bff327c57ff408b60ff449365ff428d61ff36855eff35835cff418b60ff337f59ff35825bff347f5aff327c57ff36855eff2c6f51ff2d7354ff36845dff35845dff428d62ff439064ff347f5aff36845dff347f59ff337e58ff449265ff327b56ff34815bff36855eff35835cff337e59ff337d58ff34805aff'
// hand-tuned 16x16 tiles (hex rgb). Low contrast with no big shapes or single bright/dark pixels,
// so the quarter-turn rotation of ground blocks does not show a grid or repeated stamps.
const FIXED_TILES = {
  4: 'dbc29ddcc39de9cfa7e5cba4e6cca4e2c9a2ecd1a9ead0a7ead0a7e2c8a2e2c8a2e1c7a1dfc6a0e5cba4d9c19ce8cea6dcc49eeed4aae1c8a1dac29cf0d5acead0a8e5cba4ebd1a8f1d6acdfc69fdec59fdac19cdec59fdcc49ee9cfa7dac29ce5cca4ebd1a8ead0a8e2c9a2ead0a7dcc49ee3caa3e0c7a0e7cda5edd2a9e2c9a2d5bd99ddc49edac19cebd0a8e2c9a2dec59febd1a8d5be99e6cca4ebd0a8eacfa7dec59fe8cea6e1c8a1ebd1a8ecd2a9ead0a8dbc39dd8c09bdfc6a0e2c9a2edd3aadac29cd8c09ae5cba4ead0a8dfc6a0e3caa2eed3aae2c8a1ddc59edec59fe8cea6dbc29debd1a8ebd0a8e2c9a2ddc49edec59fe9cea6edd2a9dfc6a0dec59fe4cba3edd3aae3caa2ead0a7e2c9a2dfc69fdfc6a0ead0a7e3c9a2ddc49ee6cca5e9cfa7e6cca4e7cda5d7bf9aeed3aaddc49ee7cda6d9c19ce6cca5dfc69fead0a7ebd0a8e6cca5dcc39ddcc49ee6cca4dac29ce7cea6dac19ce4cba3e0c7a1dec59fecd2a9e1c7a1e2c8a1ddc59eead0a7e8cea6e2c9a2ead0a7e8cea6dec59fedd2aadcc49edfc69fe8cea6e1c8a1e0c7a0dac19cecd1a9e9cfa7e3caa3e6cca5dfc6a0e0c7a0e8cea6e6cca5e3caa3ebd1a8d6be99e5cba4dac29cefd5abe9cfa7dac19ce0c7a1dfc6a0eacfa7ddc49ee9cfa7e6cca5dec59fecd2a9e9cfa7e4cba3e6cda5dfc6a0dfc6a0dbc39deed3aae6cca5dbc29ddac29cedd2a9ebd1a8e2c9a2e4caa3e5cba4dbc39dead0a7d6be99e8cea6e2c9a2d8c09ae4cba3ebd1a8dfc69fdcc49ee5cba4e7cda5e1c8a1ecd1a9e4cba3e9cea6e5cba4e7cda5dbc39dead0a7e8cea6e9cfa7dcc49edfc6a0dac19cdec59fe2c9a2eed3aae7cda5e6cca4dfc6a0ddc49eebd0a8e9cfa7ddc49ee7cda5ddc49ee0c7a0e5cba4dfc6a0d8c09beed3aae4caa3e3c9a2e3c9a2f0d5ace4caa3e0c7a0e4cba3ddc49ef0d5abe2c9a2f1d6acdec59fdec59fe1c8a1dfc6a0e2c9a2e1c7a1dec59fdec59fe2c9a2f0d5abe6cca4e2c9a2e3c9a2e0c7a0ead0a8e3c9a2e5cba4e8cea6dfc6a0e0c7a0e1c8a1e1c7a1dcc39dead0a8e7cda5e5cba4dfc6a0e7cda5',
  12: 'e4eaf1e4ebf2ebf2f9e9eff6e9f0f7e8eef5ecf3faebf2f9ebf2f9e7eef5e7eef5e7edf4e6edf3e9f0f6e3eaf0ebf1f8e4ebf2eef5fce7eef5e3eaf1eff6fdecf2f9e9f0f7ecf3faeff6fde6ecf3e5ecf3e3eaf0e5ecf3e5ebf2ebf2f9e3eaf1e9f0f7ecf3faecf3f9e7eef5ebf2f9e4ebf2e8eff6e6edf4eaf1f8edf4fbe8eef5e1e7eee5ebf2e3eaf0ecf3fae7eef5e5ecf3ecf3fae1e8eee9f0f7ecf3faebf2f9e5ecf3eaf1f8e7eef5ecf3faedf3faecf2f9e4ebf1e2e9f0e6edf3e8eef5edf4fbe3eaf1e2e9efe9f0f6ecf3f9e6edf3e8eff5edf4fbe7eef5e5ecf2e5ecf3eaf1f8e4eaf1ecf3faecf3fae7eef5e5ebf2e5ecf3ebf2f9edf4fbe6edf4e5ecf3e8eff6edf4fbe8eff6ebf2f9e7eef5e6ecf3e6edf3ebf2f9e8eef5e5ecf2e9f0f7ebf2f9e9f0f7eaf1f7e2e9efedf4fbe5ecf2eaf1f8e3eaf0e9f0f7e6ecf3ebf2f9ecf3fae9f0f7e4ebf2e4ebf2e9f0f7e3eaf1eaf1f8e3eaf0e9eff6e7edf4e5ecf3edf4fbe7edf4e7eef5e5ecf2ebf2f9eaf1f8e8eef5ebf2f9eaf1f8e5ecf3edf4fbe5ebf2e6ecf3ebf1f8e7eef4e6edf4e3eaf0ecf3faebf2f9e8eff6eaf0f7e6edf4e6edf4ebf2f8e9f0f7e8eff6ecf3fae1e8eee9f0f7e3eaf1eef5fcebf2f9e3eaf0e7edf4e6edf3ebf2f9e5ecf2ebf2f9eaf0f7e5ecf3edf3faebf2f9e9eff6eaf1f7e6edf3e6edf3e4ebf1eef5fbe9f0f7e4eaf1e3eaf1edf4fbecf3fae7eef5e8eff6e9f0f7e4ebf1ebf2f9e1e8eeeaf1f8e7eef5e2e9efe8eff6ecf3fae6ecf3e4ebf2e9f0f6eaf1f8e7edf4ecf3fae9eff6ebf2f9e9f0f7eaf1f8e4ebf1ebf2f9ebf2f8ebf2f9e4ebf2e6edf3e3eaf1e5ecf3e7eef5edf4fbeaf1f7e9f0f7e6edf3e5ecf2ecf3faebf2f9e5ebf2eaf1f8e5ebf2e6edf4e9f0f7e6edf4e2e9f0eef5fce8eff6e8eef5e8eff5eff6fde8eff6e6edf4e9eff6e5ecf2eef5fce8eef5eff6fde5ecf3e5ecf3e7eef4e6edf3e8eef5e7edf4e5ecf3e5ecf3e7eef5eef5fce9f0f7e8eef5e8eff5e6edf4ecf3fae8eff5e9eff6eaf1f8e6edf3e6edf4e7eef5e7edf4e4ebf2ecf2f9eaf1f7e9f0f6e6edf4eaf1f8',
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
  (x, y) => fixedTile(FIXED_TILES[4], x, y),
  // 5 water
  (x, y, r) => mul((y + Math.round(Math.sin(x * 0.7) * 1.5)) % 5 === 0 ? [120, 200, 230] : [46, 132, 186], 0.94 + r() * 0.1),
  // 6 timber side
  (x, y) => fixedTile(TIMBER_SIDE, x, y),
  // 7 timber top
  (x, y, r) => {
    const d = Math.hypot(x - 7.5, y - 7.5)
    if (d > 7) return mul([104, 76, 60], 0.9 + r() * 0.2)
    return mul(Math.floor(d) % 2 ? [196, 158, 108] : [168, 128, 86], 0.95 + r() * 0.1)
  },
  // 8 canopy
  (x, y) => fixedTileA(CANOPY_TILE, x, y),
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
  (x, y) => fixedTile(FIXED_TILES[12], x, y),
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
  (x, y) => fixedTileA(PINE_TILE, x, y),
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
  (x, y) => fixedTileA(BLOSSOM_TILE, x, y),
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
    if (s2 === 16 && y >= 2 && y <= 13) return mul(x > 8 ? [176, 132, 82] : [140, 98, 58], 0.9 + r() * 0.15)
    if (s2 === 17 && y >= 3 && y <= 13) return [80, 54, 32, 255]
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
]
// hand-drawn tiles (tiles.js) take over from the painters above
for (const id of Object.keys(NEW_TILES)) PAINTERS[id] = (x, y) => fixedTileA(NEW_TILES[id], x, y)

/** An axe or shovel, handle from the bottom left, head at the top right. */
function toolSprite(kind, head) {
  const handle = (x, y) => (x + y === 13 || x + y === 14) && y >= 5 && y <= 14 && x >= 0
  const atHead = kind === 'axe'
    ? (x, y) => {
        // a wedge sticking out from the top of the handle, widening to its cutting edge
        const dp = (x - 9.5 + (y - 4.5)) / Math.SQRT2, dh = (x - 9.5 - (y - 4.5)) / Math.SQRT2
        return (dp >= 0 && dp <= 4.6 && Math.abs(dh) <= 1.1 + dp * 0.5) || (dp < 0 && dp >= -1.6 && Math.abs(dh) <= 0.9)
      }
    : (x, y) => Math.abs(x - 11.5) + Math.abs(y - 3.5) <= 2.8
  const filled = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && (handle(x, y) || atHead(x, y))
  return (x, y, r) => {
    if (atHead(x, y)) return mul(head, (atHead(x - 1, y - 1) ? 0.85 : 1.2) + r() * 0.1)
    if (handle(x, y)) return mul((x + y) === 13 ? [150, 104, 60] : [110, 74, 42], 0.9 + r() * 0.15)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (filled(x + dx, y + dy)) return [24, 20, 26, 255]
    return NONE
  }
}

/** A short sword, tip at the top right: blade, a bright edge, a brass guard, a wrapped grip. */
function blade(metal) {
  const kind = (x, y) => {
    if (x < 0 || y < 0 || x > 15 || y > 15) return null
    const s = x + y, d = x - y
    if (y >= 1 && y <= 9 && (s === 15 || s === 16) && x <= 14) return 'B'
    if (y >= 1 && y <= 9 && s === 14 && x >= 5) return 'L'
    if (d === -5 && x >= 3 && x <= 7) return 'G'
    if (s === 15 && y >= 11 && y <= 13) return 'H'
    if ((x === 1 && (y === 13 || y === 14)) || (x === 2 && y === 14)) return 'P'
    return null
  }
  return (x, y, r) => {
    const k = kind(x, y)
    if (k === 'B') return mul(metal, 0.85 + r() * 0.1)
    if (k === 'L') return mul(metal, 1.25)
    if (k === 'G') return mul([206, 164, 72], 0.9 + r() * 0.15)
    if (k === 'H') return mul(y % 2 ? [120, 70, 40] : [80, 46, 30], 1)
    if (k === 'P') return mul(metal, 0.75)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (kind(x + dx, y + dy)) return [24, 20, 26, 255]
    return NONE
  }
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
  // Measured from where the head meets the handle (11, 5): `a` runs along the head (towards
  // bottom-right), `b` along the handle (positive towards the top-right).
  const at = (x, y) => {
    const dx = x + 0.5 - 11, dy = y + 0.5 - 5
    return [(dx + dy) / Math.SQRT2, (dx - dy) / Math.SQRT2]
  }
  const isHead = (x, y) => {
    const [a, b] = at(x, y)
    const mid = 0.6 - a * a * 0.07 // curves back towards the handle at both tips
    return Math.abs(a) <= 6.3 && Math.abs(b - mid) <= 1.35 * (1 - Math.abs(a) / 10)
  }
  const isHandle = (x, y) => {
    const [a, b] = at(x, y)
    return b <= -0.4 && b >= -10.5 && Math.abs(a) <= 0.85
  }
  const filled = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && (isHead(x, y) || isHandle(x, y))
  return (x, y, r) => {
    if (isHead(x, y)) {
      const [, b] = at(x, y)
      return mul(head, 0.8 + (b > 0.6 ? 0.3 : 0) + r() * 0.12) // lighter along the top edge
    }
    if (isHandle(x, y)) return mul([138, 94, 56], 0.85 + r() * 0.2)
    // a dark outline so it reads clearly when small
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (filled(x + dx, y + dy)) return [28, 22, 26, 255]
    return NONE
  }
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
