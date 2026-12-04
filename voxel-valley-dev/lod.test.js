// Far terrain: matches the generated land, draws with the chunk shader's format and winding,
// keeps to its chunk columns, and the planner and manager never leave holes or overlaps.
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const W = await import(pathToFileURL(`${DIR}/world.js`).href)
const LOD = await import(pathToFileURL(`${DIR}/lod.js`).href)
const { CS, SEA, FLOATS, AIR, WATER, ICE, TIMBER, PALE, CHARWOOD, STALK, idx } = W
const { columnAt, treeAt, buildTileNow, planTiles, FarTerrain, tileSize, WATER_TOP, CELLS, pickTexels } = LOD

const world = new W.World(W.seedFromText('far away'))
// chunks spread far apart, so most biomes turn up
const SPOTS = []
for (let i = 0; i < 36; i++) SPOTS.push([((i * 37) % 23) * 9 - 100, ((i * 53) % 29) * 7 - 100])
// places rebuild the land around them and far terrain leaves them out (but for watchtowers), so
// columns they reach are skipped: what a site's `r` covers, and an old delving's stair
const siteList = new Map()
const nearSite = (x, z) => {
  const key = Math.floor(x / 256) + ',' + Math.floor(z / 256)
  if (!siteList.has(key)) siteList.set(key, world.sitesNear(Math.floor(x / 256) * 256 + 128, Math.floor(z / 256) * 256 + 128, 300))
  return siteList.get(key).some((s) => {
    if (s.kind === 'geode') return false // deep underground
    if (s.kind === 'delving') return (x >= s.x - 8 && x <= s.x + 70 && Math.abs(z - s.z) <= 3)
    const r = s.kind === 'tower' ? 4 : W.STRUCTS.find((d) => d.kind === s.kind).r + 4
    return Math.abs(x - s.x) <= r && Math.abs(z - s.z) <= r
  })
}

/** Every triangle of a vertex array: corners, normal, shade. */
function triangles(arr) {
  const out = []
  for (let i = 0; i < arr.length; i += FLOATS * 3) {
    const p = [0, 1, 2].map((k) => [arr[i + k * FLOATS], arr[i + k * FLOATS + 1], arr[i + k * FLOATS + 2]])
    const e1 = p[1].map((c, j) => c - p[0][j]), e2 = p[2].map((c, j) => c - p[0][j])
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    const len = Math.hypot(...n)
    out.push({ p, n: n.map((c) => Math.round(c / len)), area: len / 2, shade: arr[i + 5], at: i })
  }
  return out
}

describe('the ground matches World.generate', () => {
  test('top block, water and ice of every column', () => {
    let checked = 0
    for (const [cx, cz] of SPOTS) {
      const { data } = world.generate(cx, cz)
      for (let z = 0; z < CS; z++)
        for (let x = 0; x < CS; x++) {
          if (nearSite(cx * CS + x, cz * CS + z)) continue
          const c = columnAt(world, cx * CS + x, cz * CS + z)
          const id = data[idx(x, c.h, z)], above = data[idx(x, c.h + 1, z)]
          // a tree puts soil under its trunk, and a dead tree's branch can sit in a lower neighbour's ground
          const trunk = [TIMBER, PALE, CHARWOOD, STALK].includes(above)
          if (!(trunk && id === W.SOIL) && id !== CHARWOOD) expect(id).toBe(c.surface)
          if (c.water) expect(data[idx(x, SEA, z)]).toBe(WATER)
          if (c.ice) expect(data[idx(x, SEA, z)]).toBe(ICE)
          if (!c.water && !c.ice && c.h >= SEA) expect([AIR, WATER].includes(data[idx(x, c.h, z)])).toBe(false)
          checked++
        }
    }
    expect(checked).toBeGreaterThan(5000)
  })

  test('trees stand exactly where World.generate grows them', () => {
    let trees = 0
    for (const [cx, cz] of SPOTS) {
      const { data } = world.getChunk(cx, cz) || world.generate(cx, cz)
      for (let z = 0; z < CS; z++)
        for (let x = 0; x < CS; x++) {
          const wx = cx * CS + x, wz = cz * CS + z
          if (nearSite(wx, wz)) continue
          const h = world.heightAt(wx, wz)
          const t = treeAt(world.seed, wx, wz, h, world.biomeAt(wx, wz))
          const above = data[idx(x, h + 1, z)]
          const wood = [TIMBER, PALE, CHARWOOD, STALK].includes(above)
          // a trunk here exactly when far terrain finds a tree here
          expect(!!t).toBe(wood)
          if (t) trees++
        }
    }
    expect(trees).toBeGreaterThan(20)
  })
})

describe('meshes', () => {
  const tiles = []
  for (let L = 0; L <= 3; L++)
    for (const [tx, tz] of [[0, 0], [-3, 2], [5, -4]]) tiles.push({ L, tx, tz, mesh: buildTileNow(world, L, tx, tz) })

  test('the chunk format: whole triangles, sky light (less under water), no block light, uvs on the atlas', () => {
    for (const { mesh } of tiles)
      for (const arr of [mesh.opaque, mesh.water]) {
        expect(arr.length % (FLOATS * 3)).toBe(0)
        for (let i = 0; i < arr.length; i += FLOATS) {
          expect(arr[i + 6]).toBeCloseTo(LOD.skyAt(arr[i + 1]), 6)
          expect(arr[i + 7]).toBe(0)
          expect(arr[i + 3] >= 0 && arr[i + 3] <= 1 && arr[i + 4] >= 0 && arr[i + 4] <= 1).toBe(true)
        }
      }
  })

  test('no shade the shader would sway (0.921) and only the chunk mesher\'s shades', () => {
    const allowed = new Set([0.55, 0.68, 0.8, 1, 2].map((v) => Math.fround(v)))
    for (const { mesh } of tiles)
      for (const arr of [mesh.opaque, mesh.water])
        for (let i = 5; i < arr.length; i += FLOATS) {
          expect(arr[i] > 0.9205 && arr[i] < 0.9215).toBe(false)
          expect(allowed.has(arr[i])).toBe(true)
        }
  })

  test('sea floors are as dark as the chunk mesher makes them', () => {
    // a chunk of open water, its neighbours too (light comes in from the sides)
    let cx = 0, cz = 0
    for (let i = 0; i < 4000; i++) {
      cx = ((i * 37) % 101) - 50; cz = ((i * 59) % 103) - 50
      let deep = 0
      for (let z = 0; z < CS; z += 3) for (let x = 0; x < CS; x += 3) if (world.heightAt(cx * CS + x, cz * CS + z) < SEA - 3) deep++
      if (deep >= 20) break
    }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!world.getChunk(cx + dx, cz + dz)) world.generate(cx + dx, cz + dz)
    const m = W.meshChunk(world, world.getChunk(cx, cz))
    let n = 0, diff = 0
    for (const t of triangles(m.opaque)) {
      if (t.n[1] !== 1) continue
      for (let k = 0; k < 3; k++) {
        const y = t.p[k][1]
        if (y >= SEA + 1 || y !== Math.floor(y)) continue
        diff += Math.abs(m.opaque[t.at + k * FLOATS + 6] - LOD.skyAt(y))
        n++
      }
    }
    expect(n).toBeGreaterThan(100)
    expect(diff / n).toBeLessThan(0.05)
  })

  test('water is flat at the chunk water height, and only water waves (fract(y) > 0.5)', () => {
    for (const { mesh } of tiles) {
      for (let i = 1; i < mesh.water.length; i += FLOATS) expect(mesh.water[i]).toBeCloseTo(WATER_TOP, 5)
      for (const t of triangles(mesh.water)) expect(t.n).toEqual([0, 1, 0])
    }
  })

  test('winding is the chunk mesher\'s: counter-clockwise seen from outside', () => {
    // the chunk mesher's top faces have (b - a) x (c - a) pointing up; far terrain uses the same rule
    world.generate(0, 0)
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!world.getChunk(dx, dz)) world.generate(dx, dz)
    const chunk = triangles(W.meshChunk(world, world.getChunk(0, 0)).opaque).filter((t) => t.shade === 1 && t.n[1] !== 0)
    expect(chunk.length).toBeGreaterThan(50)
    for (const t of chunk) expect(t.n[1]).toBe(1)

    // every wall faces away from the column it belongs to: the column behind is at least as high
    const mesh = buildTileNow(world, 0, 1, -2, undefined, { trees: false, towers: false })
    const top = (x, z) => columnAt(world, x, z).top
    let walls = 0, seen = 0
    for (const t of triangles(mesh.opaque)) {
      if (t.n[1] === 1) continue
      expect(t.n[1]).toBe(0) // no faces looking down in bare ground
      const y1 = Math.max(...t.p.map((p) => p[1]))
      const ax = t.n[0] ? 0 : 2
      const plane = t.p[0][ax], along = (Math.min(...t.p.map((p) => p[2 - ax])) + Math.max(...t.p.map((p) => p[2 - ax]))) / 2
      const behind = plane - (t.n[ax] > 0 ? 1 : 0), front = plane - (t.n[ax] > 0 ? 0 : 1)
      const at = (c) => (ax === 0 ? top(c, Math.floor(along)) : top(Math.floor(along), c))
      expect(at(behind)).toBeGreaterThanOrEqual(y1)
      if (at(front) < y1) seen++ // a wall that can be seen, which a wrong winding would hide
      walls++
    }
    expect(walls).toBeGreaterThan(100)
    expect(seen).toBeGreaterThan(50)
  })

  test('level 0 has a top at the exact height over every column', () => {
    const tx = -1, tz = 3
    const mesh = buildTileNow(world, 0, tx, tz, undefined, { trees: false, towers: false })
    const tops = new Map()
    for (const t of triangles(mesh.opaque)) {
      if (t.n[1] !== 1) continue
      const x = Math.min(...t.p.map((p) => p[0])), z = Math.min(...t.p.map((p) => p[2]))
      tops.set(x + ',' + z, t.p[0][1])
    }
    const waterAt = new Set()
    for (const t of triangles(mesh.water)) {
      const xs = t.p.map((p) => p[0]), zs = t.p.map((p) => p[2])
      for (let x = Math.min(...xs); x < Math.max(...xs); x++) for (let z = Math.min(...zs); z < Math.max(...zs); z++) waterAt.add(x + ',' + z)
    }
    const s = tileSize(0)
    for (let z = tz * s; z < tz * s + s; z++)
      for (let x = tx * s; x < tx * s + s; x++) {
        const c = columnAt(world, x, z)
        expect(tops.get(x + ',' + z)).toBe(c.top)
        expect(waterAt.has(x + ',' + z)).toBe(c.water)
      }
  })

  test('nothing leaves its chunk column, trees and towers included', () => {
    for (const { L, tx, tz, mesh } of tiles) {
      const size = tileSize(L), nc = size / CS
      for (let c = 0; c < nc * nc; c++) {
        const x0 = tx * size + (c % nc) * CS, z0 = tz * size + Math.floor(c / nc) * CS
        for (const [arr, o] of [[mesh.opaque, 0], [mesh.water, 2]]) {
          const first = mesh.ranges[c * 4 + o], count = mesh.ranges[c * 4 + o + 1]
          for (let v = first; v < first + count; v++) {
            const x = arr[v * FLOATS], z = arr[v * FLOATS + 2]
            expect(x >= x0 - 1e-4 && x <= x0 + CS + 1e-4 && z >= z0 - 1e-4 && z <= z0 + CS + 1e-4).toBe(true)
          }
        }
      }
      // and the ranges cover the arrays exactly, in order
      let o = 0, w = 0
      for (let c = 0; c < nc * nc; c++) {
        expect(mesh.ranges[c * 4]).toBe(o); o += mesh.ranges[c * 4 + 1]
        expect(mesh.ranges[c * 4 + 2]).toBe(w); w += mesh.ranges[c * 4 + 3]
      }
      expect(o * FLOATS).toBe(mesh.opaque.length)
      expect(w * FLOATS).toBe(mesh.water.length)
    }
  })

  test('a forest gets tree shapes near and raised canopy far, a bare build has none', () => {
    // find a forest
    let fx = 0, fz = 0
    const dry = (x, z) => world.biomeAt(x, z) === W.FOREST && world.heightAt(x, z) > SEA + 2 && world.heightAt(x, z) < 40
    for (let i = 0; i < 2000 && !dry(fx, fz); i++) { fx = ((i * 131) % 97) * 40 - 2000; fz = ((i * 71) % 89) * 40 - 2000 }
    expect(dry(fx, fz)).toBe(true)
    for (const L of [0, 1, 2]) {
      const s = tileSize(L), tx = Math.floor(fx / s), tz = Math.floor(fz / s)
      const a = buildTileNow(world, L, tx, tz), b = buildTileNow(world, L, tx, tz, undefined, { trees: false, towers: false })
      expect(a.opaque.length).toBeGreaterThan(b.opaque.length)
    }
  })
})

describe('the planner', () => {
  const opts = { near: 6, far: 24 }
  const covers = (t, x, z) => x >= t.x0 && x < t.x0 + t.size && z >= t.z0 && z < t.z0 + t.size

  test('tiles never overlap and cover every chunk column out to the far radius', () => {
    for (const [px, pz] of [[0.5, 0.5], [1234.2, -987.6], [-77, 300]]) {
      const { tiles } = planTiles(px, pz, opts)
      const list = [...tiles.values()]
      const pcx = Math.floor(px / CS), pcz = Math.floor(pz / CS)
      for (let cz = pcz - opts.far; cz <= pcz + opts.far; cz++)
        for (let cx = pcx - opts.far; cx <= pcx + opts.far; cx++) {
          const x = cx * CS + 8, z = cz * CS + 8
          const n = list.filter((t) => covers(t, x, z)).length
          if (Math.hypot(x - px, z - pz) < opts.far * CS - CS) expect(n).toBe(1)
          else expect(n).toBeLessThanOrEqual(1)
        }
    }
  })

  test('every chunk the game may draw, and the ring round them, is exact (level 0) or a placeholder', () => {
    const px = 100.5, pz = -40.5
    const { tiles } = planTiles(px, pz, opts)
    const list = [...tiles.values()]
    const pcx = Math.floor(px / CS), pcz = Math.floor(pz / CS)
    for (let dz = -opts.near - 2; dz <= opts.near + 2; dz++)
      for (let dx = -opts.near - 2; dx <= opts.near + 2; dx++) {
        if (Math.hypot(dx, dz) > opts.near + 1.5) continue
        const t = list.find((q) => covers(q, (pcx + dx) * CS + 8, (pcz + dz) * CS + 8))
        expect(t.L === 0 || t.seams).toBe(true)
        // only columns well inside the near area may be placeholders
        if (t.L > 0) expect(Math.hypot(dx, dz)).toBeLessThan(opts.near)
      }
  })

  test('coarser with distance', () => {
    const { tiles } = planTiles(0, 0, { near: 6, far: 48 })
    const dist = (x0, z0, size) => Math.hypot(Math.max(x0, 0, -x0 - size), Math.max(z0, 0, -z0 - size))
    for (const t of tiles.values()) {
      // a tile left whole is far enough for its size (placeholders aside)
      if (t.L >= 1 && !t.seams) expect(t.d).toBeGreaterThanOrEqual(Math.max(2 * tileSize(t.L), 7.5 * CS) - 1e-9)
      // a tile was split out of its parent because the parent was too close
      if (t.L < 3) {
        const ps = tileSize(t.L + 1)
        expect(dist(Math.floor(t.tx / 2) * ps, Math.floor(t.tz / 2) * ps, ps)).toBeLessThan(Math.max(2 * ps, 7.5 * CS))
      }
    }
    const levels = new Set([...tiles.values()].map((t) => t.L))
    expect([...levels].sort()).toEqual([0, 1, 2, 3])
  })

  test('hysteresis: going back and forth over a few blocks changes nothing', () => {
    let plan = null
    // walk in, so every decision was made on the way
    for (let x = 0; x <= 300; x += 1) plan = planTiles(x + 0.5, 0.5, opts, plan)
    const keys = (p) => [...p.tiles.keys()].sort().join(' ')
    const at300 = keys(plan)
    for (let i = 0; i < 5; i++) {
      for (let x = 300; x >= 285; x--) { const next = planTiles(x + 0.5, 0.5, opts, plan); expect(keys(next)).toBe(at300); plan = next }
      for (let x = 285; x <= 300; x++) { const next = planTiles(x + 0.5, 0.5, opts, plan); expect(keys(next)).toBe(at300); plan = next }
    }
  })
})

describe('the manager', () => {
  const coverage = (lod) => {
    const shown = [...lod.shown].map((k) => lod.tiles.get(k))
    for (let a = 0; a < shown.length; a++)
      for (let b = a + 1; b < shown.length; b++) {
        const A = shown[a], B = shown[b]
        const overlap = A.x0 < B.x0 + B.size && B.x0 < A.x0 + A.size && A.z0 < B.z0 + B.size && B.z0 < A.z0 + A.size
        expect(overlap).toBe(false)
      }
    const set = new Set()
    for (const t of shown) for (let z = t.z0; z < t.z0 + t.size; z += CS) for (let x = t.x0; x < t.x0 + t.size; x += CS) set.add(x / CS + ',' + z / CS)
    return set
  }

  test('builds everything planned within budget, then shows exactly the plan', () => {
    const lod = new FarTerrain(new W.World(W.seedFromText('budget')), { near: 4, far: 12 })
    let frames = 0
    while (lod.update(0.5, 0.5, 2)) frames++
    expect(frames).toBeGreaterThan(3) // it really was spread out
    expect([...lod.shown].sort()).toEqual([...lod.plan.tiles.keys()].sort())
    coverage(lod)
    // and nothing gets rebuilt while standing still
    const built = lod.stats.built
    for (let i = 0; i < 20; i++) lod.update(0.7, 0.3, 2)
    expect(lod.stats.built).toBe(built)
  })

  test('walking: no overlap ever, and ground once shown stays shown until it is past the far edge', () => {
    const lod = new FarTerrain(new W.World(W.seedFromText('walk')), { near: 4, far: 10 })
    while (lod.update(0.5, 0.5, 50));
    let before = coverage(lod)
    let x = 0.5, z = 0.5
    for (let f = 0; f < 400; f++) {
      // fast, so tiles go out of date faster than they build
      x += 3.1; z += f % 100 < 50 ? 1.3 : -2.2
      lod.update(x, z, 1)
      const now = coverage(lod)
      const pcx = Math.floor(x / CS), pcz = Math.floor(z / CS)
      for (const k of before) {
        const [cx, cz] = k.split(',').map(Number)
        if (Math.hypot(cx - pcx, cz - pcz) < 10 - 1) expect(now.has(k)).toBe(true)
      }
      before = now
    }
    // what is left is freed: no more tiles held than planned plus those being swapped
    while (lod.update(x, z, 50));
    expect(lod.tiles.size).toBe(lod.plan.tiles.size)
  })

  test('draw lists leave out the columns full-detail chunks draw, and keep the rest', () => {
    const lod = new FarTerrain(new W.World(W.seedFromText('draw')), { near: 4, far: 10 })
    while (lod.update(8.5, 8.5, 50));
    const isNear = (cx, cz) => Math.hypot(cx, cz) <= 4
    const all = (pass, near) => {
      let verts = 0
      for (const [t, first, count] of lod.drawList(pass, near)) {
        const arr = pass === 'water' ? t.water : t.opaque
        verts += count
        if (!near) continue
        // the middle of each triangle, nudged back from its face (a wall on a column's edge
        // belongs to the column behind it), lies in a column no chunk draws
        for (const tri of triangles(arr.subarray(first * FLOATS, (first + count) * FLOATS))) {
          const mx = (tri.p[0][0] + tri.p[1][0] + tri.p[2][0]) / 3 - tri.n[0] * 0.01
          const mz = (tri.p[0][2] + tri.p[1][2] + tri.p[2][2]) / 3 - tri.n[2] * 0.01
          expect(near(Math.floor(mx / CS), Math.floor(mz / CS))).toBe(false)
        }
      }
      return verts
    }
    const full = all('opaque', null), cut = all('opaque', isNear)
    expect(cut).toBeLessThan(full)
    // everything left out lies in near columns: count it column by column
    let nearVerts = 0
    for (const key of lod.shown) {
      const t = lod.tiles.get(key), nc = t.size / CS
      for (let c = 0; c < nc * nc; c++) if (isNear(t.x0 / CS + (c % nc), t.z0 / CS + Math.floor(c / nc))) nearVerts += t.ranges[c * 4 + 1]
    }
    expect(full - cut).toBe(nearVerts)
  })

  test('with a gl, buffers are made once per built tile and all deleted again', () => {
    let live = 0, made = 0
    const gl = {
      ARRAY_BUFFER: 1, STATIC_DRAW: 2, TRIANGLES: 4,
      createBuffer: () => { live++; made++; return {} }, deleteBuffer: () => { live-- },
      bindBuffer() {}, bufferData() {}, drawArrays() {},
    }
    const lod = new FarTerrain(new W.World(W.seedFromText('gl')), { near: 3, far: 8, gl })
    while (lod.update(0.5, 0.5, 50));
    expect(live).toBeGreaterThan(0)
    expect(live).toBeLessThanOrEqual(2 * lod.tiles.size)
    // walking away swaps tiles; the old ones' buffers go
    for (let i = 0; i < 60; i++) lod.update(0.5 + i * 8, 0.5, 50)
    while (lod.update(480.5, 0.5, 50));
    let expected = 0
    for (const t of lod.tiles.values()) expected += (t.buf ? 1 : 0) + (t.wbuf ? 1 : 0)
    expect(live).toBe(expected)
    let calls = 0
    lod.draw({ ...gl, drawArrays: () => calls++ }, () => {}, 'opaque', () => false)
    expect(calls).toBeGreaterThan(0)
    lod.dispose()
    expect(live).toBe(0)
    expect(made).toBeGreaterThan(expected)
  })
})

test('pickTexels takes the solid texel nearest each picture\'s average colour', () => {
  const tw = 16, width = W.ATLAS_COLS * tw, height = W.ATLAS_ROWS * tw
  const data = new Uint8ClampedArray(width * height * 4)
  // picture 3: left half see-through red, right half dark and light grey with one mid grey texel
  const ox = 3 * tw
  for (let y = 0; y < tw; y++)
    for (let x = 0; x < tw; x++) {
      const i = (y * width + ox + x) * 4
      if (x < 8) { data[i] = 255; data[i + 3] = 0; continue }
      const v = (x + y) % 2 ? 40 : 200
      data[i] = data[i + 1] = data[i + 2] = v
      data[i + 3] = 255
    }
  const mid = ((5 * width) + ox + 12) * 4
  data[mid] = data[mid + 1] = data[mid + 2] = 121
  const t = pickTexels({ width, height, data })
  expect(t[6]).toBeCloseTo((ox + 12.5) / width, 6)
  expect(t[7]).toBeCloseTo(5.5 / height, 6)
})

test('CELLS and the level sizes line up with chunks', () => {
  for (let L = 0; L <= LOD.LMAX; L++) {
    expect(tileSize(L) % CS).toBe(0)
    expect(CS % (1 << L)).toBe(0)
  }
  expect(CELLS).toBe(32)
})
