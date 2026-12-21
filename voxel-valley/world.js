// Voxel Valley: blocks, procedural textures, terrain generation, lighting and chunk meshing.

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
  (x, y, r) => (r() < 0.06 ? mul([170, 140, 118], 0.9 + r() * 0.2) : mul([128, 82, 62], 0.82 + r() * 0.3)),
  // 3 stone
  (x, y, r, t) => {
    const band = Math.sin(y * 0.85 + t.wave[x] * 1.4) * 0.07
    if (t.crack(x, y)) return mul([86, 92, 104], 1)
    return mul([128, 134, 148], 0.9 + band + r() * 0.12)
  },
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
  (x, y, r, t) => {
    const [cell, edge] = t.voronoi(x, y)
    if (edge < 1) return mul([78, 82, 92], 1)
    return mul([118, 124, 136], 0.85 + cell * 0.25 + r() * 0.08)
  },
  // 15 clay
  (x, y, r) => mul([198, 128, 110], 0.92 + Math.sin(y * 1.3) * 0.04 + r() * 0.06),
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
  (x, y, r, t) => {
    if (t.marks(x, y)) return mul([54, 50, 56], 1)
    return mul([226, 220, 206], 0.9 + r() * 0.1)
  },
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
  (x, y, r) => (r() < 0.07 ? mul([150, 255, 226], 0.9 + r() * 0.1) : mul([44, 96, 100], 0.85 + r() * 0.25)),
  // 42 glowmoss side
  (x, y, r, t) => (y < 2 + t.drip[x] ? mul([44, 96, 100], 0.85 + r() * 0.25) : PAINTERS[2](x, y, r)),
  // 43-44 glimmerkit fur and face
  fur([176, 146, 232], [136, 104, 204]),
  face([176, 146, 232], [32, 20, 64], [255, 200, 246]),
  // 45 basalt: dark columns
  (x, y, r, t) => (x % 5 === 0 || (y + t.drip[x] * 3) % 9 === 0 ? mul([36, 34, 40], 1) : mul([64, 62, 70], 0.85 + r() * 0.22)),
  // 46 ash
  (x, y, r) => (r() < 0.07 ? mul([70, 66, 66], 1) : mul([132, 128, 126], 0.86 + r() * 0.2)),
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
  (x, y, r) => (r() < 0.05 ? mul([140, 118, 100], 1) : mul(r() < 0.3 ? [74, 52, 40] : [92, 66, 50], 0.9 + r() * 0.15)),
  // 51 mire moss top
  (x, y, r) => (r() < 0.12 ? mul([120, 150, 84], 0.9 + r() * 0.2) : mul([78, 108, 66], 0.85 + r() * 0.25)),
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
  (x, y, r, t) => (t.crack(x, y) || (x + y * 2) % 13 === 0 ? mul([236, 248, 255], 1) : mul([168, 210, 238], 0.93 + r() * 0.08)),
  // 56 stone tiles: a grid of slabs, each a slightly different shade
  (x, y, r) => {
    if (x % 8 === 0 || y % 8 === 0) return mul([96, 100, 112], 1)
    const k = [0.95, 1.05, 1, 0.92][(x >> 3) + ((y >> 3) << 1)]
    return mul([150, 154, 166], k * (0.95 + r() * 0.08))
  },
  // 57 mossy brick
  (x, y, r, t) => (r() < 0.25 + (y < 6 ? 0.25 : 0) && t.spots(x, y) ? mul([84, 150, 96], 0.85 + r() * 0.25) : PAINTERS[10](x, y, r)),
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
