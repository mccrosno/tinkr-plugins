// Where the full-detail triangles go: caves, directions, and how much merging equal faces would save.
import { World, meshChunk, FLOATS, CS } from '../voxel-valley/world.js'

let quads = 0, dark = 0, merged = 0, mergedColour = 0, bytes = 0, chunks = 0
const dirs = new Map()
for (const seed of [1, 7, 12345]) {
  const w = new World(seed)
  for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) w.generate(x, z)
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) {
    const a = meshChunk(w, w.getChunk(x, z)).opaque
    chunks++
    bytes += a.byteLength
    const planes = new Map(), loose = new Map()
    for (let i = 0; i < a.length; i += 6 * FLOATS) {
      const v = [0, 1, 2, 3, 4, 5].map((k) => a.subarray(i + k * FLOATS, i + k * FLOATS + FLOATS))
      const axis = [0, 1, 2].find((d) => v.every((p) => p[d] === v[0][d]))
      if (axis === undefined) continue // plants
      quads++
      if (v.every((p) => p[6] === 0 && p[7] === 0)) dark++
      const others = [0, 1, 2].filter((d) => d !== axis)
      const at = others.map((d) => Math.floor(Math.min(...v.map((p) => p[d]))))
      const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]]
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]][axis]
      const dir = axis * 2 + (n > 0 ? 1 : 0)
      dirs.set(dir, (dirs.get(dir) || 0) + 1)
      // a face can join its neighbour only if all four corners are lit alike
      const even = v.every((p) => p[5] === v[0][5] && p[6] === v[0][6] && p[7] === v[0][7])
      const tile = Math.floor(Math.min(...v.map((p) => p[3])) * 8) + ',' + Math.floor(Math.min(...v.map((p) => p[4])) * 48)
      const key = dir + ':' + v[0][axis] + ':' + tile + ':' + (even ? v[0].slice(5, 8).join() : 'uneven' + i)
      if (!planes.has(key)) planes.set(key, new Set())
      planes.get(key).add(at.join())
    }
    for (const cells of planes.values()) {
      const left = new Set(cells)
      for (const c of [...left].sort((p, q) => { const [a1, b1] = p.split(',').map(Number), [a2, b2] = q.split(',').map(Number); return b1 - b2 || a1 - a2 })) {
        if (!left.has(c)) continue
        const [i, j] = c.split(',').map(Number)
        let wd = 1
        while (left.has(i + wd + ',' + j)) wd++
        let ht = 1
        grow: for (; ; ht++) { for (let k = 0; k < wd; k++) if (!left.has(i + k + ',' + (j + ht))) break grow }
        for (let y = 0; y < ht; y++) for (let k = 0; k < wd; k++) left.delete(i + k + ',' + (j + y))
        merged++
      }
    }
  }
}
const pct = (n) => (100 * n / quads).toFixed(1) + '%'
console.log(chunks, 'chunks,', Math.round(quads / chunks), 'block faces each,', Math.round(bytes / chunks / 1024), 'KB each')
console.log('faces with no light at all (sealed or deep caves):', pct(dark))
console.log('faces after merging equal neighbours:', pct(merged))
console.log('by direction -x +x -y +y -z +z:', [0, 1, 2, 3, 4, 5].map((d) => pct(dirs.get(d) || 0)).join(' '))
