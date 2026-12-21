// Packed meshes: nothing lost in the squeeze, and nothing visible left out.
import { describe, expect, test } from 'bun:test'

const dir = process.env.VV_DIR || '../voxel-valley'
const { World, meshChunk, FLOATS, CS } = await import(`${dir}/world.js`)
const { STRIDE, NEAR_SCALE, FAR_SCALE, shadeOfCode, packChunk, packQuads, visibleRuns, quadIndices } = await import(`${dir}/pack.js`)
const { buildTileNow } = await import(`${dir}/lod.js`)

const QUAD = 6 * FLOATS

/** The six vertices of face q of packed data, read back as the shader would. */
function unpack(data, q, ox, oz, scale) {
  const view = new DataView(data.buffer)
  const idx = quadIndices(q + 1).subarray(q * 6)
  return [...idx].map((v) => {
    const at = v * STRIDE
    return [
      ox + view.getInt16(at, true) * scale, view.getInt16(at + 2, true) * scale, oz + view.getInt16(at + 4, true) * scale,
      view.getUint16(at + 8, true) / 65535, view.getUint16(at + 10, true) / 65535,
      shadeOfCode(view.getInt16(at + 6, true)), view.getUint8(at + 12) / 255, view.getUint8(at + 13) / 255,
    ]
  })
}

/** How far off each number may be after the squeeze. */
const SLACK = [1 / 400, 1 / 400, 1 / 400, 1e-4, 1e-4, 0.006, 0.003, 0.003]
/** Whether two triangles are the same one, wound the same way. */
const sameTri = (p, q) => [0, 1, 2].some((r) => [0, 1, 2].every((i) => p[i].every((n, k) => Math.abs(n - q[(i + r) % 3][k]) <= SLACK[k])))
const tris = (v) => [v.slice(0, 3), v.slice(3, 6)]
const sameFace = (p, q) => {
  const [a, b] = tris(p), [c, d] = tris(q)
  return (sameTri(a, c) && sameTri(b, d)) || (sameTri(a, d) && sameTri(b, c))
}
const floatsFace = (a, q) => Array.from({ length: 6 }, (_, k) => [...a.subarray(q * QUAD + k * FLOATS, q * QUAD + (k + 1) * FLOATS)])
/** The block a face sits in, to find its twin without trying every other face. */
const where = (f) => [0, 1, 2].map((i) => Math.round(f.reduce((s, v) => s + v[i], 0) / 6 * 4)).join()

const world = new World(7)
for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) world.generate(x, z)
const chunks = []
for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) chunks.push({ x, z, mesh: meshChunk(world, world.getChunk(x, z)) })

describe('packing', () => {
  test('keeps every face of a chunk, with the same shape, picture, shade and light', () => {
    for (const { x, z, mesh } of chunks.slice(0, 6)) {
      const a = mesh.opaque, n = a.length / QUAD
      const p = packChunk(a, x * CS, z * CS)
      expect(p.data.length).toBe(n * 4 * STRIDE)
      const left = new Map()
      for (let q = 0; q < n; q++) {
        const f = unpack(p.data, q, x * CS, z * CS, NEAR_SCALE)
        if (!left.has(where(f))) left.set(where(f), [])
        left.get(where(f)).push(f)
      }
      let lost = 0
      for (let q = 0; q < n; q++) {
        const f = floatsFace(a, q)
        const list = left.get(where(f)) || []
        const i = list.findIndex((g) => sameFace(f, g))
        if (i < 0) lost++
        else list.splice(i, 1)
      }
      expect(lost).toBe(0)
      expect(p.runs.reduce((s, r) => s + r[1], 0)).toBe(n * 6)
    }
  })

  test('never leaves out a face that looks toward the camera', () => {
    const eyes = [[8, 60, 8], [-20, 33, 5], [40, 30, 40], [3, 12, 9], [8, 40, -50]]
    for (const { x, z, mesh } of chunks.slice(0, 8)) {
      const p = packChunk(mesh.opaque, x * CS, z * CS)
      const total = mesh.opaque.length / QUAD
      for (const eye of eyes) {
        const drawn = new Set()
        for (const [first, count] of visibleRuns(p, eye, true)) for (let i = first; i < first + count; i += 6) drawn.add(i / 6)
        for (let q = 0; q < total; q++) {
          if (drawn.has(q)) continue
          const [a, b, c] = unpack(p.data, q, x * CS, z * CS, NEAR_SCALE)
          const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
          const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
          const toward = normal[0] * (eye[0] - a[0]) + normal[1] * (eye[1] - a[1]) + normal[2] * (eye[2] - a[2])
          expect(toward).toBeLessThanOrEqual(1e-6)
        }
      }
    }
  })

  test('leaves out unlit faces only when asked, and joins neighbouring runs', () => {
    let lit = 0, all = 0
    for (const { x, z, mesh } of chunks) {
      const p = packChunk(mesh.opaque, x * CS, z * CS)
      const eye = [x * CS + 8, 70, z * CS + 8]
      for (const [, n] of visibleRuns(p, eye, false)) lit += n
      const runs = visibleRuns(p, eye, true)
      for (const [, n] of runs) all += n
      for (let i = 1; i < runs.length; i++) expect(runs[i][0]).toBeGreaterThan(runs[i - 1][0] + runs[i - 1][1])
    }
    expect(lit).toBeLessThan(all)
  })

  test('keeps distant tiles in order, inside the reach of their small numbers', () => {
    for (const [L, tx, tz] of [[0, 3, -2], [3, -2, 1]]) {
      const mesh = buildTileNow(world, L, tx, tz)
      const size = 32 << L, a = mesh.opaque, n = a.length / QUAD
      const data = packQuads(a, tx * size, 0, tz * size, FAR_SCALE)
      for (let q = 0; q < n; q += 37) {
        const back = unpack(data, q, tx * size, tz * size, FAR_SCALE)
        for (let k = 0; k < 6; k++) {
          const want = a.subarray(q * QUAD + k * FLOATS, q * QUAD + k * FLOATS + 3)
          // the same vertices, possibly starting from another corner
          expect(back.some((v) => Math.abs(v[0] - want[0]) < 0.02 && Math.abs(v[1] - want[1]) < 0.02 && Math.abs(v[2] - want[2]) < 0.02)).toBe(true)
        }
      }
    }
  })
})
