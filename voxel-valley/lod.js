// Voxel Valley: far terrain. Simplified meshes of the land beyond the loaded chunks, built straight
// from the world's height and biome functions (no chunk is generated), so the view can reach far
// past the full-detail chunks for little cost.
//
// The land is cut into square tiles of 32 x 32 cells. A tile at level L has cells 2^L blocks wide:
// level 0 is exact (one cell per block column, textured like real blocks), levels 1-3 are coarser
// and drawn in flat colours (one texel of each block's picture), which also keeps them from
// shimmering. Tiles form a quadtree: a tile splits into four when the player is close to it.
//
// Every tile's vertices are grouped by chunk column (16 x 16 blocks), and nothing a tile draws
// leaves the column it belongs to, so a column can be skipped exactly where a full-detail chunk is
// drawn instead. Until a chunk is meshed, the far terrain shows in its place.
//
// Player edits are not shown: far terrain is the land as generated.

import {
  CS, SEA, FLOATS, BLOCKS, hash, tileUV, ATLAS_COLS, ATLAS_ROWS,
  STONE, SOIL, SAND, WATER, TIMBER, CANOPY, SNOW, CLAY, NEEDLES, PALE, CAP, STALK, BLOSSOM, GLOWMOSS, MOSS,
  BASALT, ASH, EMBER, CHARWOOD, MUD, MIREMOSS, ICE, PLANKS,
  DESERT, TUNDRA, FOREST, MEADOW, GLOWCAP, BLOSSOMS, ASHLANDS, MIRE,
} from './world.js'

export const CELLS = 32 // cells along a tile's side, at every level
export const LMAX = 3 // the coarsest level: 8-block cells, 256-block tiles
export const tileSize = (L) => CELLS << L
export const tileKey = (L, tx, tz) => L + ':' + tx + ':' + tz
/** Water's surface, the same height the chunk mesher gives the top of the water. */
export const WATER_TOP = SEA + 0.88
const TEXTURED_LEVELS = 1 // levels below this use whole block pictures; the rest flat colours

// ---------- what the ground looks like, copied from World.generate ----------

const F_WATER = 1, F_ICE = 2, F_SNOWY = 4, F_ROCKY = 8

/** The block on top of a column (at y = h), following World.generate. */
export function surfaceBlock(seed, wx, wz, h, biome) {
  if (biome === MIRE) return h <= SEA ? MUD : MIREMOSS
  if (biome === ASHLANDS) return hash(wx, wz, 2, seed + 9) < 0.03 ? EMBER : h >= 36 ? BASALT : ASH
  if (h < SEA) return hash(wx, wz, 2, seed + 9) < 0.3 ? CLAY : SAND
  if (h <= SEA + 1 || biome === DESERT) return SAND
  if (biome === TUNDRA ? h > SEA + 1 : h >= 44 + hash(wx, wz, 0, seed + 5) * 5) return SNOW
  if (h >= 40 && hash(wx, wz, 1, seed + 5) < (h - 40) / 10) return STONE
  return biome === GLOWCAP ? GLOWMOSS : MOSS
}

/**
 * One column as far terrain sees it: ground height h, biome, the block on top, the height of the
 * solid top (ice over the snowy lands' lakes counts), and whether water lies over it.
 */
export function columnAt(world, wx, wz) {
  const h = world.heightAt(wx, wz), biome = world.biomeAt(wx, wz)
  const ice = h < SEA && biome === TUNDRA
  return { h, biome, surface: surfaceBlock(world.seed, wx, wz, h, biome), top: ice ? SEA + 1 : h + 1, water: h < SEA && !ice, ice }
}

// the trees World.generate grows, by kind
const ROUND = 0, PALE_T = 1, BLOSSOM_T = 2, PINE = 3, MIRE_T = 4, DEAD = 5, SHROOM = 6
const TREE_RATE = new Float32Array(8)
TREE_RATE[FOREST] = 0.04; TREE_RATE[TUNDRA] = 0.012; TREE_RATE[MEADOW] = 0.007; TREE_RATE[GLOWCAP] = 0.011
TREE_RATE[BLOSSOMS] = 0.018; TREE_RATE[MIRE] = 0.02; TREE_RATE[ASHLANDS] = 0.01

/** The tree World.generate grows with its trunk at (wx, wz), given that column's ground and biome; null if none. */
export function treeAt(seed, wx, wz, h, biome) {
  const r = hash(wx, wz, 0, seed + 77)
  if (r >= 0.04 || r >= TREE_RATE[biome]) return null
  if (h <= SEA || h >= 46 || (h === SEA + 1 && biome !== MIRE)) return null
  const r2 = hash(wx, wz, 1, seed + 77)
  const kind = biome === MIRE ? MIRE_T : biome === ASHLANDS ? DEAD : biome === GLOWCAP ? SHROOM : biome === BLOSSOMS ? BLOSSOM_T
    : biome === TUNDRA || h >= 40 ? PINE : biome === FOREST && r2 < 0.35 ? PALE_T : ROUND
  return { x: wx, z: wz, h, kind, r: r2 }
}

/**
 * Boxes standing in for a tree: [x0, x1, y0, y1, z0, z1, block, bottom] each. Level 0 follows the
 * tree's layers; level 1 is a trunk and one crown.
 */
export function treeBoxes(t, L, out = []) {
  const { x, z, h, r } = t
  const cx = x + 0.5, cz = z + 0.5
  const trunk = (y0, y1, id) => { if (y1 > y0) out.push([x, x + 1, y0, y1, z, z + 1, id, false]) }
  // crowns are listed bottom up; one needs its underside only where it is wider than the one below
  let below = 0
  const crown = (hw, y0, y1, id) => { out.push([cx - hw, cx + hw, y0, y1, cz - hw, cz + hw, id, hw > below]); below = hw }
  const fine = L === 0
  switch (t.kind) {
    case ROUND: {
      const top = h + 4 + Math.floor(r * 3)
      trunk(h + 1, top - 2, TIMBER)
      if (fine) { crown(2.5, top - 2, top, CANOPY); crown(1.5, top, top + 2, CANOPY) } else crown(2.1, top - 2, top + 2, CANOPY)
      break
    }
    case PALE_T: {
      const top = h + 6 + Math.floor(r * 6)
      trunk(h + 1, top - 3, PALE)
      if (fine) { crown(1.5, top - 3, top - 2, CANOPY); crown(2.5, top - 2, top + 1, CANOPY); crown(1.5, top + 1, top + 2, CANOPY) } else crown(2.1, top - 3, top + 2, CANOPY)
      break
    }
    case BLOSSOM_T: {
      const top = h + 4 + Math.floor(r * 3)
      trunk(h + 1, top - 2, PALE)
      if (fine) { crown(2.3, top - 2, top - 1, BLOSSOM); crown(3.2, top - 1, top + 1, BLOSSOM); crown(1.5, top + 1, top + 2, BLOSSOM) } else crown(2.8, top - 2, top + 2, BLOSSOM)
      break
    }
    case PINE: {
      const n = 6 + Math.floor(r * 3), top = h + n, low = top - n + 2
      trunk(h + 1, low, TIMBER)
      if (fine) { crown(2.2, low, top - 1, NEEDLES); crown(1.5, top - 1, top + 1, NEEDLES); crown(0.5, top + 1, top + 3, NEEDLES) } else { crown(1.8, low, top + 1, NEEDLES); crown(0.5, top + 1, top + 3, NEEDLES) }
      break
    }
    case MIRE_T: {
      const top = h + 4 + Math.floor(r * 3)
      trunk(h + 1, top, TIMBER)
      if (fine) { crown(3.3, top, top + 1, CANOPY); crown(1.5, top + 1, top + 2, CANOPY) } else crown(3, top, top + 2, CANOPY)
      break
    }
    case DEAD:
      trunk(h + 1, h + 4 + Math.floor(r * 3), CHARWOOD)
      break
    case SHROOM: {
      const top = h + 4 + Math.floor(r * 4) + 1, R = r > 0.5 ? 3 : 2
      trunk(h + 1, top - 1, STALK)
      if (fine) { crown(R + 0.4, top - 1, top + 1, CAP); crown(R - 0.5, top + 1, top + 2, CAP) } else crown(R + 0.2, top - 1, top + 2, CAP)
      break
    }
  }
  return out
}

/** On the coarse levels a tree becomes a raised patch of its crown: [crown top, crown area, crown block]. */
function treeCrown(t) {
  const { h, r } = t
  switch (t.kind) {
    case ROUND: return [h + 4 + Math.floor(r * 3) + 2, 25, CANOPY]
    case PALE_T: return [h + 6 + Math.floor(r * 6) + 2, 25, CANOPY]
    case BLOSSOM_T: return [h + 4 + Math.floor(r * 3) + 2, 36, BLOSSOM]
    case PINE: return [h + 6 + Math.floor(r * 3) + 3, 20, NEEDLES]
    case MIRE_T: return [h + 4 + Math.floor(r * 3) + 2, 40, CANOPY]
    case DEAD: return [h + 4 + Math.floor(r * 3), 2, CHARWOOD]
    default: return [h + 4 + Math.floor(r * 4) + 3, r > 0.5 ? 49 : 25, CAP]
  }
}

// ---------- textures ----------

const NTILES = ATLAS_COLS * ATLAS_ROWS
const TILE_UV = new Float32Array(NTILES * 4) // u0 v0 u1 v1 of each whole picture
for (let t = 0; t < NTILES; t++) {
  const { u0, v0, du, dv } = tileUV(t)
  TILE_UV.set([u0, v0, u0 + du, v0 + dv], t * 4)
}

/** The middle of each picture: the flat colour used until pickTexels has seen the atlas. */
export function defaultTexels() {
  const out = new Float32Array(NTILES * 2)
  for (let t = 0; t < NTILES; t++) {
    out[t * 2] = (TILE_UV[t * 4] + TILE_UV[t * 4 + 2]) / 2
    out[t * 2 + 1] = (TILE_UV[t * 4 + 1] + TILE_UV[t * 4 + 3]) / 2
  }
  return out
}

/**
 * For every picture on the atlas, the uv of its texel closest to the picture's average colour
 * (ignoring see-through texels), so a flat-coloured face looks like the block from afar.
 * Takes the atlas canvas, or anything with { width, height, data } like ImageData.
 */
export function pickTexels(atlas) {
  const img = atlas.data ? atlas : atlas.getContext('2d').getImageData(0, 0, atlas.width, atlas.height)
  const { width, height, data } = img
  const tw = width / ATLAS_COLS, th = height / ATLAS_ROWS
  const out = defaultTexels()
  for (let t = 0; t < NTILES; t++) {
    const ox = (t % ATLAS_COLS) * tw, oy = Math.floor(t / ATLAS_COLS) * th
    let r = 0, g = 0, b = 0, n = 0
    for (let y = 0; y < th; y++)
      for (let x = 0; x < tw; x++) {
        const i = ((oy + y) * width + ox + x) * 4
        if (data[i + 3] < 128) continue
        r += data[i]; g += data[i + 1]; b += data[i + 2]; n++
      }
    if (!n) continue
    r /= n; g /= n; b /= n
    let best = Infinity
    for (let y = 0; y < th; y++)
      for (let x = 0; x < tw; x++) {
        const i = ((oy + y) * width + ox + x) * 4
        if (data[i + 3] < 128) continue
        const d = (data[i] - r) ** 2 + (data[i + 1] - g) ** 2 + (data[i + 2] - b) ** 2
        if (d < best) { best = d; out[t * 2] = (ox + x + 0.5) / width; out[t * 2 + 1] = (oy + y + 0.5) / height }
      }
  }
  return out
}

// ---------- vertices ----------

// shades as the chunk mesher gives them (top, x sides, z sides, bottom); glowing blocks use 2.
// None of these is near 0.921, which makes the shader sway a vertex like a plant's top.
const SH_TOP = 1, SH_X = 0.8, SH_Z = 0.68, SH_BOTTOM = 0.55, SH_GLOW = 2

/**
 * Sky light at height y. In the open it is full; water takes 3 of 15 away for each block the light
 * passes through, as the chunk lighting does, so sea floors darken with depth the same way.
 * Everything far terrain shows below SEA + 1 lies under water (or under ice, out of sight).
 */
export const skyAt = (y) => (y >= SEA + 1 ? 1 : Math.max(0, 15 - 3 * (SEA + 1 - y)) / 15)

class Out {
  constructor() { this.a = new Float32Array(1 << 15); this.n = 0 }
  room(k) {
    if (this.n + k <= this.a.length) return
    let len = this.a.length * 2
    while (len < this.n + k) len *= 2
    const b = new Float32Array(len)
    b.set(this.a.subarray(0, this.n))
    this.a = b
  }
  get verts() { return this.n / FLOATS }
  /** Four corners counter-clockwise from the front, as two triangles. */
  quad(x0, y0, z0, u0, v0, x1, y1, z1, u1, v1, x2, y2, z2, u2, v2, x3, y3, z3, u3, v3, s) {
    this.room(6 * FLOATS)
    const a = this.a
    let n = this.n
    const put = (x, y, z, u, v) => { a[n] = x; a[n + 1] = y; a[n + 2] = z; a[n + 3] = u; a[n + 4] = v; a[n + 5] = s; a[n + 6] = skyAt(y); a[n + 7] = 0; n += FLOATS }
    put(x0, y0, z0, u0, v0); put(x1, y1, z1, u1, v1); put(x2, y2, z2, u2, v2)
    put(x0, y0, z0, u0, v0); put(x2, y2, z2, u2, v2); put(x3, y3, z3, u3, v3)
    this.n = n
  }
  // uv = [u at the low end, v at the top/low z, u at the high end, v at the bottom/high z]
  top(x0, z0, x1, z1, y, uv, s) {
    this.quad(x0, y, z0, uv[0], uv[1], x0, y, z1, uv[0], uv[3], x1, y, z1, uv[2], uv[3], x1, y, z0, uv[2], uv[1], s)
  }
  bottom(x0, z0, x1, z1, y, uv, s) {
    this.quad(x0, y, z0, uv[0], uv[1], x1, y, z0, uv[2], uv[1], x1, y, z1, uv[2], uv[3], x0, y, z1, uv[0], uv[3], s)
  }
  /** A face across x = X, facing +x (dir 1) or -x (dir -1). */
  sideX(X, dir, z0, z1, y0, y1, uv, s) {
    if (dir > 0) this.quad(X, y0, z0, uv[0], uv[3], X, y1, z0, uv[0], uv[1], X, y1, z1, uv[2], uv[1], X, y0, z1, uv[2], uv[3], s)
    else this.quad(X, y0, z0, uv[0], uv[3], X, y0, z1, uv[2], uv[3], X, y1, z1, uv[2], uv[1], X, y1, z0, uv[0], uv[1], s)
  }
  /** A face across z = Z, facing +z (dir 1) or -z (dir -1). */
  sideZ(Z, dir, x0, x1, y0, y1, uv, s) {
    if (dir > 0) this.quad(x0, y0, Z, uv[0], uv[3], x1, y0, Z, uv[2], uv[3], x1, y1, Z, uv[2], uv[1], x0, y1, Z, uv[0], uv[1], s)
    else this.quad(x0, y0, Z, uv[0], uv[3], x0, y1, Z, uv[0], uv[1], x1, y1, Z, uv[2], uv[1], x1, y0, Z, uv[2], uv[3], s)
  }
  out() { return this.a.slice(0, this.n) }
}
// working buffers are kept between builds, so building doesn't keep making garbage
const POOL = []
const takeOut = () => { const o = POOL.pop() || new Out(); o.n = 0; return o }

// ---------- building one tile ----------

/**
 * Builds a tile's meshes a little at a time: a generator that yields often (every few hundred
 * microseconds) and finally returns { opaque, water, ranges }. ranges holds, for each chunk column
 * of the tile in row order (z, then x), [first, count] into opaque then [first, count] into water,
 * in vertices.
 */
export function* buildTile(world, L, tx, tz, texels = DEFAULT_TEXELS, opts = {}) {
  const s = 1 << L, n = CELLS, size = n * s
  const X0 = tx * size, Z0 = tz * size
  const seed = world.seed
  const textured = L < TEXTURED_LEVELS
  const seams = L === 0 || !!opts.seams // skirts on every chunk column's edges, not just the tile's
  const boxTrees = L <= 1 && opts.trees !== false
  const raiseTrees = L >= 2 && opts.trees !== false
  const B = L === 0 ? 4 : L === 1 ? 2 : 1 // border cells sampled around the tile
  const W = n + 2 * B
  const off = s >> 1 // cells are sampled at their middle column
  const hS = new Int16Array(W * W), bS = new Uint8Array(W * W), surfS = new Uint8Array(W * W)
  const topS = new Int16Array(W * W), fS = new Uint8Array(W * W)
  // height and biome share their climate noise when the world lets them
  const shared = typeof world.heightWith === 'function' && typeof world.biomeWith === 'function' && typeof world.climate === 'function'
  for (let j = 0; j < W; j++) {
    const wz = Z0 + (j - B) * s + off
    for (let i = 0; i < W; i++) {
      const wx = X0 + (i - B) * s + off
      let h, biome
      if (shared) { const c = world.climate(wx, wz); h = world.heightWith(wx, wz, c); biome = world.biomeWith(wx, wz, c) }
      else { h = world.heightAt(wx, wz); biome = world.biomeAt(wx, wz) }
      const k = j * W + i
      const surf = surfaceBlock(seed, wx, wz, h, biome)
      const ice = h < SEA && biome === TUNDRA
      hS[k] = h; bS[k] = biome; surfS[k] = surf
      topS[k] = ice ? SEA + 1 : h + 1
      fS[k] = (h < SEA && !ice ? F_WATER : 0) | (ice ? F_ICE : 0) | (surf === SNOW || (biome === TUNDRA && h > SEA + 1) ? F_SNOWY : 0) | (surf === STONE ? F_ROCKY : 0)
    }
    if ((j & 3) === 3) yield
  }
  // snowy and rocky change what lies under the top block too
  const snowyAt = (k) => (fS[k] & F_SNOWY) !== 0

  // trees, at the same columns World.generate puts them; ground and biome come from the cell they stand in
  const trees = []
  const crownTop = new Int16Array(W * W), crownArea = new Float32Array(W * W), crownId = new Uint8Array(W * W)
  if (boxTrees || raiseTrees) {
    const m = boxTrees ? 4 : 0
    for (let wz = Z0 - m; wz < Z0 + size + m; wz++) {
      for (let wx = X0 - m; wx < X0 + size + m; wx++) {
        if (hash(wx, wz, 0, seed + 77) >= 0.04) continue
        const i = Math.floor((wx - X0) / s) + B, j = Math.floor((wz - Z0) / s) + B
        const k = j * W + i
        const t = treeAt(seed, wx, wz, hS[k], bS[k])
        if (!t) continue
        if (boxTrees) { trees.push(t); continue }
        const [top, area, id] = treeCrown(t)
        crownArea[k] += area
        if (top > crownTop[k]) { crownTop[k] = top; crownId[k] = id }
      }
      if ((wz & 7) === 7) yield
    }
    if (raiseTrees) {
      const need = 0.5 * s * s
      for (let k = 0; k < W * W; k++) if (crownArea[k] < need || crownTop[k] <= topS[k]) crownTop[k] = 0
    }
  }
  const topOf = (k) => (crownTop[k] > topS[k] ? crownTop[k] : topS[k])

  // the chunk columns each tree and tower reaches into
  const nc = size / CS
  const cx0 = X0 / CS, cz0 = Z0 / CS
  const pieces = Array.from({ length: nc * nc }, () => [])
  const addBox = (b) => {
    const a0 = Math.max(cx0, Math.floor(b[0] / CS)), a1 = Math.min(cx0 + nc - 1, Math.floor((b[1] - 1e-6) / CS))
    const c0 = Math.max(cz0, Math.floor(b[4] / CS)), c1 = Math.min(cz0 + nc - 1, Math.floor((b[5] - 1e-6) / CS))
    for (let cz = c0; cz <= c1; cz++) for (let cx = a0; cx <= a1; cx++) pieces[(cz - cz0) * nc + cx - cx0].push(b)
  }
  const tmp = []
  for (const t of trees) { tmp.length = 0; for (const b of treeBoxes(t, L, tmp)) addBox(b) }
  if (opts.towers !== false) {
    const R = 80 // World's tower regions
    for (let rz = Math.floor((Z0 - 4) / R); rz <= Math.floor((Z0 + size + 4) / R); rz++)
      for (let rx = Math.floor((X0 - 4) / R); rx <= Math.floor((X0 + size + 4) / R); rx++) {
        const t = world.towerAt(rx, rz)
        if (t) addBox([t.x - 3, t.x + 4, L === 0 ? t.h - 3 : t.h - 1 - 2 * s, t.h + t.height + 1, t.z - 3, t.z + 4, STONE, false, PLANKS])
      }
  }

  const opaque = takeOut(), water = takeOut()
  const ranges = new Int32Array(nc * nc * 4)
  const m = CS / s // cells along a chunk column
  const pad = 2 + 2 * s // how far skirts reach below the lower side
  const flatUV = [0, 0, 0, 0]
  const uvFor = (tile, flat) => {
    if (!flat) return TILE_UV.subarray(tile * 4, tile * 4 + 4)
    flatUV[0] = flatUV[2] = texels[tile * 2]
    flatUV[1] = flatUV[3] = texels[tile * 2 + 1]
    return flatUV
  }
  const shadeOf = (id, sh) => (BLOCKS[id].glow ? SH_GLOW : sh)

  // the bands of block down a cell, top first: [block, from y, to y] (water is left out)
  const bands = []
  const bandsOf = (k) => {
    bands.length = 0
    const h = hS[k], biome = bS[k], f = fS[k]
    if (crownTop[k]) bands.push(crownId[k], topS[k], crownTop[k])
    if (f & F_ICE) bands.push(ICE, SEA, SEA + 1)
    bands.push(surfS[k], h, h + 1)
    if (biome === ASHLANDS) bands.push(BASALT, h - 6, h)
    else if (biome === MIRE) bands.push(MUD, h - 3, h)
    else {
      const sandy = h <= SEA + 1 || biome === DESERT || h < SEA
      bands.push(sandy ? SAND : snowyAt(k) || f & F_ROCKY ? STONE : SOIL, h - 3, h)
      if (biome === DESERT) bands.push(CLAY, h - 7, h - 3)
    }
    bands.push(STONE, -64, bands[bands.length - 2])
    return bands
  }

  const bandAt = (k, y) => {
    const bs = bandsOf(k)
    for (let b = 0; b < bs.length; b += 3) if (y >= bs[b + 1] && y < bs[b + 2]) return bs[b]
    return STONE
  }
  const face = (id, axis, plane, dir, a0, a1, y0, y1, flat) => {
    const uv = uvFor(BLOCKS[id].tiles[1], flat), sh = shadeOf(id, axis ? SH_Z : SH_X)
    if (axis) opaque.sideZ(plane, dir, a0, a1, y0, y1, uv, sh); else opaque.sideX(plane, dir, a0, a1, y0, y1, uv, sh)
  }
  // a wall of a cell from y0 to y1, made of its bands: whole pictures one block at a time, flat
  // colours one quad a band, and on the coarse levels just the top block's colour over the
  // rest's (at most two quads)
  const wall = (k, axis, plane, dir, a0, a1, y0, y1) => {
    if (y1 <= y0) return
    if (L >= 2) {
      const cut = Math.max(y0, y1 - s)
      face(bandAt(k, y1 - 1), axis, plane, dir, a0, a1, cut, y1, true)
      if (cut > y0) face(bandAt(k, cut - 1), axis, plane, dir, a0, a1, y0, cut, true)
      return
    }
    const bs = bandsOf(k)
    for (let b = 0; b < bs.length; b += 3) {
      const lo = Math.max(y0, bs[b + 1]), hi = Math.min(y1, bs[b + 2])
      if (hi <= lo) continue
      if (!textured) face(bs[b], axis, plane, dir, a0, a1, lo, hi, true)
      else for (let y = lo; y < hi; y++) face(bs[b], axis, plane, dir, a0, a1, y, y + 1, false)
    }
  }
  // what a wall of this cell looks like, so equal neighbours along a line can share one quad
  const sig = (k) => ((((topS[k] * 128 + crownTop[k]) * 128 + crownId[k]) * 128 + surfS[k]) * 8 + bS[k]) * 16 + fS[k]

  const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]]
  const keys = new Float64Array(m * m), used = new Uint8Array(m * m)
  for (let ccz = 0; ccz < nc; ccz++) {
    for (let ccx = 0; ccx < nc; ccx++) {
      const col = ccz * nc + ccx
      const oFirst = opaque.verts, wFirst = water.verts
      const ci0 = B + ccx * m, cj0 = B + ccz * m // first cell of this column in the sample grid
      const wx0 = X0 + ccx * CS, wz0 = Z0 + ccz * CS

      // tops: whole pictures one cell at a time, flat colours merged into rectangles
      const topTile = (k) => BLOCKS[crownTop[k] ? crownId[k] : fS[k] & F_ICE ? ICE : surfS[k]].tiles[0]
      const topId = (k) => (crownTop[k] ? crownId[k] : fS[k] & F_ICE ? ICE : surfS[k])
      for (const pass of [0, 1]) {
        // pass 0: ground; pass 1: water
        const out = pass ? water : opaque
        if (textured && !pass) {
          for (let j = 0; j < m; j++)
            for (let i = 0; i < m; i++) {
              const k = (cj0 + j) * W + ci0 + i
              const x = wx0 + i * s, z = wz0 + j * s
              out.top(x, z, x + s, z + s, topOf(k), uvFor(topTile(k), false), shadeOf(topId(k), SH_TOP))
            }
          continue
        }
        for (let j = 0; j < m; j++)
          for (let i = 0; i < m; i++) {
            const k = (cj0 + j) * W + ci0 + i
            keys[j * m + i] = pass ? (fS[k] & F_WATER ? 1 : -1) : topOf(k) * 4096 + topTile(k) * 2 + (BLOCKS[topId(k)].glow ? 1 : 0)
          }
        used.fill(0)
        for (let j = 0; j < m; j++)
          for (let i = 0; i < m; i++) {
            const key = keys[j * m + i]
            if (used[j * m + i] || key < 0) continue
            let w = 1
            while (i + w < m && !used[j * m + i + w] && keys[j * m + i + w] === key) w++
            let d = 1
            grow: while (j + d < m) {
              for (let q = 0; q < w; q++) if (used[(j + d) * m + i + q] || keys[(j + d) * m + i + q] !== key) break grow
              d++
            }
            for (let jj = 0; jj < d; jj++) for (let q = 0; q < w; q++) used[(j + jj) * m + i + q] = 1
            const x = wx0 + i * s, z = wz0 + j * s
            if (pass) out.top(x, z, x + w * s, z + d * s, WATER_TOP, uvFor(BLOCKS[WATER].tiles[0], true), SH_TOP)
            else {
              const k = (cj0 + j) * W + ci0 + i
              out.top(x, z, x + w * s, z + d * s, topOf(k), uvFor(topTile(k), true), shadeOf(topId(k), SH_TOP))
            }
          }
      }
      if (textured) yield

      // walls down to lower neighbours; at the column's edges (where a full-detail chunk or
      // another level may stand next to it), skirts reaching below the lower side. Flat-coloured
      // walls that match along a line become one quad.
      for (const [dx, dz] of DIRS4) {
        const axis = dx ? 0 : 1, dir = dx || dz
        for (let line = 0; line < m; line++) {
          let run = null
          for (let q = 0; q <= m; q++) {
            let k = -1, top = 0, lo = 0, edge = false
            if (q < m) {
              const i = dx ? line : q, j = dx ? q : line
              k = (cj0 + j) * W + ci0 + i
              top = topOf(k)
              const nt = topOf(k + dz * W + dx)
              // the column's edge needs a skirt where a chunk may stand in for the neighbour column
              // (level 0 and placeholders), and always at the tile's own edge (another level)
              const ii = ccx * m + i + dx, jj = ccz * m + j + dz
              edge = dx ? i + dx < 0 || i + dx >= m : j + dz < 0 || j + dz >= m
              if (edge && !seams) edge = ii < 0 || ii >= n || jj < 0 || jj >= n
              lo = Math.min(nt, top)
              if (!edge && nt >= top) k = -1
            }
            if (run && k >= 0 && !textured && run.top === top && run.lo === lo && run.edge === edge && run.sig === sig(k)) { run.n++; continue }
            if (run) {
              const plane = (dx ? wx0 : wz0) + (run.line + (dir > 0 ? 1 : 0)) * s
              const a0 = (dx ? wz0 : wx0) + run.q * s, a1 = a0 + run.n * s
              wall(run.k, axis, plane, dir, a0, a1, run.lo, run.top)
              if (run.edge) face(bandAt(run.k, run.lo - 1), axis, plane, dir, a0, a1, run.lo - pad, run.lo, true)
            }
            run = k >= 0 ? { k, line, q, n: 1, top, lo, edge, sig: sig(k) } : null
          }
        }
        if (textured) yield // whole-picture walls are the slow part
      }

      // trees and towers, cut to this column so none of it reaches into a neighbour
      for (const b of pieces[col]) {
        const x0 = Math.max(b[0], wx0), x1 = Math.min(b[1], wx0 + CS)
        const z0 = Math.max(b[4], wz0), z1 = Math.min(b[5], wz0 + CS)
        if (x1 <= x0 || z1 <= z0) continue
        const [, , y0, y1, , , id, bottom, topBlock] = b
        const side = uvFor(BLOCKS[id].tiles[1], true).slice()
        const sx = shadeOf(id, SH_X), sz = shadeOf(id, SH_Z)
        opaque.top(x0, z0, x1, z1, y1, uvFor(BLOCKS[topBlock ?? id].tiles[0], true), shadeOf(id, SH_TOP))
        if (bottom) opaque.bottom(x0, z0, x1, z1, y0, uvFor(BLOCKS[id].tiles[2], true), shadeOf(id, SH_BOTTOM))
        opaque.sideX(x1, 1, z0, z1, y0, y1, side, sx)
        opaque.sideX(x0, -1, z0, z1, y0, y1, side, sx)
        opaque.sideZ(z1, 1, x0, x1, y0, y1, side, sz)
        opaque.sideZ(z0, -1, x0, x1, y0, y1, side, sz)
      }

      ranges[col * 4] = oFirst
      ranges[col * 4 + 1] = opaque.verts - oFirst
      ranges[col * 4 + 2] = wFirst
      ranges[col * 4 + 3] = water.verts - wFirst
      yield
    }
  }
  const mesh = { opaque: opaque.out(), water: water.out(), ranges }
  if (POOL.length < 4) POOL.push(opaque, water)
  return mesh
}
const DEFAULT_TEXELS = defaultTexels()

/** Builds a tile in one go (tests and benchmarks). */
export function buildTileNow(world, L, tx, tz, texels, opts) {
  const g = buildTile(world, L, tx, tz, texels, opts)
  for (;;) { const r = g.next(); if (r.done) return r.value }
}

// ---------- which tiles, at which level ----------

const rectDist = (px, pz, x0, z0, size) => Math.hypot(Math.max(x0 - px, 0, px - x0 - size), Math.max(z0 - pz, 0, pz - z0 - size))
const rectFar = (px, pz, x0, z0, size) => Math.hypot(Math.max(Math.abs(px - x0), Math.abs(px - x0 - size)), Math.max(Math.abs(pz - z0), Math.abs(pz - z0 - size)))

/**
 * Which tiles should exist with the player at (px, pz), as a quadtree: a tile splits into four
 * while the player is closer than `detail` times its size, and always within a chunk and a half
 * of the full-detail chunks, so the ring around them is exact. Tiles wholly inside the
 * full-detail area are only placeholders while chunks load, so they stop at level 1 or 2.
 * Pass the previous plan as `prev` for hysteresis: a decision only flips once the player is
 * `hysteresis` blocks past where it was made.
 * Returns { tiles: Map key -> { key, L, tx, tz, x0, z0, size, d, seams }, split: Set of split keys }.
 * Placeholder keys end in '+'.
 */
export function planTiles(px, pz, { near, far, detail = 2, hysteresis = 24 }, prev) {
  const nearB = (near + 1.5) * CS, innerB = near * CS, farB = Math.max(far, near + 2) * CS
  const tiles = new Map(), split = new Set()
  const pt = prev?.tiles, ps = prev?.split
  const had = (L, tx, tz) => {
    if (!prev) return false
    const key = tileKey(L, tx, tz)
    if (pt.has(key) || pt.has(key + '+') || ps.has(key)) return true
    for (let l = L + 1; l <= LMAX; l++) { tx >>= 1; tz >>= 1; if (pt.has(tileKey(l, tx, tz)) || pt.has(tileKey(l, tx, tz) + '+')) return true }
    return false
  }
  const visit = (L, tx, tz) => {
    const size = tileSize(L), x0 = tx * size, z0 = tz * size
    const d = rectDist(px, pz, x0, z0, size)
    if (d >= farB + (had(L, tx, tz) ? hysteresis : 0)) return
    let key = tileKey(L, tx, tz)
    let seams = L === 0
    if (L > 0) {
      const wasSplit = !!ps && ps.has(key)
      const thr = Math.max(detail * size, nearB) + (wasSplit ? hysteresis : 0)
      const dmax = rectFar(px, pz, x0, z0, size)
      const inner = L <= 2 && dmax < innerB - (wasSplit ? hysteresis : 0)
      if (d < thr && !inner) {
        split.add(key)
        for (let k = 0; k < 4; k++) visit(L - 1, tx * 2 + (k & 1), tz * 2 + (k >> 1))
        return
      }
      // kept coarse only because it lies under the full-detail chunks: a placeholder, which
      // needs skirts round every chunk column. Its key differs, as its mesh does.
      if (d < thr) { seams = true; key += '+' }
    }
    tiles.set(key, { key, L, tx, tz, x0, z0, size, d, seams })
  }
  const S = tileSize(LMAX), r = farB + hysteresis
  for (let tz = Math.floor((pz - r) / S); tz <= Math.floor((pz + r) / S); tz++)
    for (let tx = Math.floor((px - r) / S); tx <= Math.floor((px + r) / S); tx++) visit(LMAX, tx, tz)
  return { tiles, split }
}

const overlaps = (a, b) => a.x0 < b.x0 + b.size && b.x0 < a.x0 + a.size && a.z0 < b.z0 + b.size && b.z0 < a.z0 + a.size

// ---------- the manager ----------

/**
 * Keeps the far terrain around the player: plans tiles, builds them within a time budget,
 * swaps them in without gaps (an old tile stays until everything replacing it is built),
 * and says which ranges to draw.
 */
export class FarTerrain {
  /**
   * opts: near (the full-detail radius in chunks), far (in chunks), detail (2), hysteresis (24 blocks),
   * gl (optional: buffers are then made and deleted here), keepArrays (keep the vertex arrays after upload).
   */
  constructor(world, opts = {}) {
    this.world = world
    this.near = opts.near ?? 6
    this.far = opts.far ?? 32
    this.detail = opts.detail ?? 2
    this.hysteresis = opts.hysteresis ?? 24
    this.gl = opts.gl || null
    this.pack = opts.pack || null // (vertices, tile) -> what to upload instead; vertex numbers keep their meaning
    this.keepArrays = opts.keepArrays ?? !this.gl
    this.texels = DEFAULT_TEXELS
    this.tiles = new Map() // key -> tile (built, building or waiting)
    this.shown = new Set() // keys drawn now; never overlapping
    this.plan = null
    this.planAt = null
    this.queue = []
    this.building = null
    this.stats = { built: 0, buildMs: [0, 0, 0, 0], builtByLevel: [0, 0, 0, 0] }
  }

  /** Flat colours from the atlas. Call before the first update; later it rebuilds everything. */
  setAtlas(atlas) {
    this.texels = pickTexels(atlas)
    this.reset()
  }

  setRadii(near, far) {
    if (near === this.near && far === this.far) return
    this.near = near
    this.far = far
    this.planAt = null
  }

  /** Plans around (px, pz) and builds for up to budgetMs. Returns true while work is left. */
  update(px, pz, budgetMs = 3) {
    const start = performance.now()
    // plan again after every 4 blocks walked (about half a millisecond; the hysteresis is far wider)
    if (!this.planAt || Math.hypot(px - this.planAt[0], pz - this.planAt[1]) >= 4) {
      this.planAt = [px, pz]
      this.plan = planTiles(px, pz, { near: this.near, far: this.far, detail: this.detail, hysteresis: this.hysteresis }, this.plan)
      for (const [key, t] of this.plan.tiles) if (!this.tiles.has(key)) this.tiles.set(key, { ...t, built: false, gen: null })
      this.px = px
      this.pz = pz
      this.queue = [...this.plan.tiles.values()].filter((t) => !this.tiles.get(t.key).built)
        .map((t) => this.tiles.get(t.key))
      for (const t of this.queue) t.d = rectDist(px, pz, t.x0, t.z0, t.size)
      this.queue.sort((a, b) => a.d - b.d)
      this.reconcile()
    }
    this.px = px
    this.pz = pz
    let changed = false
    for (let first = true; first || performance.now() - start + Math.min(this.stepMs || 0, budgetMs / 2) <= budgetMs; first = false) {
      const t = this.building || this.queue.find((q) => !q.built && this.plan.tiles.has(q.key))
      if (!t) break
      this.building = t
      if (!t.gen) { t.gen = buildTile(this.world, t.L, t.tx, t.tz, this.texels, { seams: t.seams }); t.ms = 0 }
      // step until the budget would be passed, judging by the slowest step seen lately
      const t0 = performance.now()
      let r
      for (;;) {
        const s0 = performance.now()
        r = t.gen.next()
        const now = performance.now()
        this.stepMs = Math.max((this.stepMs || 0.5) * 0.9, now - s0)
        if (r.done || now - start + Math.min(this.stepMs, budgetMs / 2) > budgetMs) break
      }
      t.ms += performance.now() - t0
      if (!r.done) break
      this.finish(t, r.value)
      this.building = null
      changed = true
    }
    if (changed) { this.queue = this.queue.filter((q) => !q.built); this.reconcile() }
    return !!(this.building || this.queue.length)
  }

  finish(t, mesh) {
    t.gen = null
    t.built = true
    t.ranges = mesh.ranges
    t.overts = mesh.opaque.length / FLOATS
    t.wverts = mesh.water.length / FLOATS
    t.bytes = (mesh.opaque.length + mesh.water.length) * 4
    this.stats.built++
    this.stats.buildMs[t.L] += t.ms
    this.stats.builtByLevel[t.L]++
    const gl = this.gl
    if (gl) {
      t.bytes = 0
      const up = (arr) => {
        if (!arr.length) return null
        const data = this.pack ? this.pack(arr, t) : arr
        t.bytes += data.byteLength
        const b = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, b)
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
        return b
      }
      t.buf = up(mesh.opaque)
      t.wbuf = up(mesh.water)
    }
    if (this.keepArrays) { t.opaque = mesh.opaque; t.water = mesh.water }
  }

  /** Shows built tiles of the plan once nothing they replace still has unbuilt parts; frees the rest. */
  reconcile() {
    const want = this.plan.tiles
    const shownTiles = () => [...this.shown].map((k) => this.tiles.get(k))
    const ready = (o) => {
      // everything planned over this old tile is built
      for (const t of want.values()) if (overlaps(t, o) && !this.tiles.get(t.key).built) return false
      return true
    }
    for (const t of want.values()) {
      const tile = this.tiles.get(t.key)
      if (!tile.built || this.shown.has(t.key)) continue
      const olds = shownTiles().filter((o) => overlaps(o, tile))
      if (!olds.every(ready)) continue
      for (const o of olds) this.shown.delete(o.key)
      this.shown.add(t.key)
      for (const o of olds) for (const w of want.values()) if (overlaps(w, o)) this.shown.add(w.key)
    }
    // old tiles nothing planned covers any more (left the far edge)
    for (const o of shownTiles()) if (!want.has(o.key) && ![...want.values()].some((w) => overlaps(w, o))) this.shown.delete(o.key)
    for (const [key, t] of this.tiles) if (!want.has(key) && !this.shown.has(key)) this.free(t)
  }

  free(t) {
    this.tiles.delete(t.key)
    if (this.building === t) this.building = null
    t.gen = null
    if (this.gl) { if (t.buf) this.gl.deleteBuffer(t.buf); if (t.wbuf) this.gl.deleteBuffer(t.wbuf) }
    t.buf = t.wbuf = t.opaque = t.water = null
  }

  reset() {
    for (const t of [...this.tiles.values()]) this.free(t)
    this.shown.clear()
    this.plan = null
    this.planAt = null
    this.queue = []
  }

  dispose() { this.reset() }

  /**
   * What to draw for one pass ('opaque' or 'water'): [tile, first, count] runs. isNear(cx, cz)
   * says whether that chunk is drawn in full detail this frame; those columns are left out.
   * view (optional): { eye, fwd, maxDist } skips tiles behind the camera (the same test the
   * chunks use) and past maxDist.
   */
  drawList(pass, isNear, view) {
    const out = []
    const water = pass === 'water'
    const pcx = Math.floor((this.px ?? 0) / CS), pcz = Math.floor((this.pz ?? 0) / CS)
    const reach = this.near + 2
    for (const key of this.shown) {
      const t = this.tiles.get(key)
      if (!t || !t.ranges) continue
      if ((water ? t.wverts : t.overts) === 0) continue
      if (view && culled(t, view)) continue
      const nc = t.size / CS, cx0 = t.x0 / CS, cz0 = t.z0 / CS
      const r = t.ranges, o = water ? 2 : 0
      const touches = isNear && cx0 <= pcx + reach && cx0 + nc > pcx - reach && cz0 <= pcz + reach && cz0 + nc > pcz - reach
      if (!touches) { out.push([t, 0, water ? t.wverts : t.overts]); continue }
      let first = -1, end = -1
      for (let c = 0; c < nc * nc; c++) {
        const cx = cx0 + (c % nc), cz = cz0 + Math.floor(c / nc)
        const f = r[c * 4 + o], n = r[c * 4 + o + 1]
        if (!n) continue
        if (isNear(cx, cz)) continue
        if (f === end) end = f + n
        else { if (end > first) out.push([t, first, end - first]); first = f; end = f + n }
      }
      if (end > first) out.push([t, first, end - first])
    }
    return out
  }

  /** Draws a pass with the chunk shader already set up. bind(buffer) points the attributes at a buffer. */
  draw(gl, bind, pass, isNear, view) {
    let last = null
    for (const [t, first, count] of this.drawList(pass, isNear, view)) {
      const buf = pass === 'water' ? t.wbuf : t.buf
      if (!buf) continue
      if (buf !== last) { bind(buf); last = buf }
      gl.drawArrays(gl.TRIANGLES, first, count)
    }
  }

  /** Tiles, vertices and bytes now held, by level. */
  usage() {
    const u = { tiles: 0, shown: this.shown.size, triangles: 0, bytes: 0, byLevel: [0, 0, 0, 0] }
    for (const t of this.tiles.values()) {
      if (!t.built) continue
      u.tiles++
      u.byLevel[t.L]++
      u.triangles += (t.overts + t.wverts) / 3
      u.bytes += t.bytes
    }
    return u
  }
}

/** Whether a tile is wholly behind the camera (each corner fails the chunks' facing test) or too far. */
function culled(t, { eye, fwd, maxDist }) {
  if (maxDist && rectDist(eye[0], eye[2], t.x0, t.z0, t.size) > maxDist) return true
  if (!fwd) return false
  const lim = -0.35 - Math.abs(fwd[1]) * 0.6
  for (const [x, z] of [[t.x0, t.z0], [t.x0 + t.size, t.z0], [t.x0, t.z0 + t.size], [t.x0 + t.size, t.z0 + t.size]]) {
    const dx = x - eye[0], dz = z - eye[2], d = Math.hypot(dx, dz)
    if (d < 1e-3 || (dx * fwd[0] + dz * fwd[2]) / d >= lim) return false
  }
  // the player can stand inside a tile whose corners are all behind
  return !(eye[0] >= t.x0 && eye[0] <= t.x0 + t.size && eye[2] >= t.z0 && eye[2] <= t.z0 + t.size)
}
