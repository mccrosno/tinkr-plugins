// Measures world generation and mesh building without a browser: bun voxel-valley-dev/bench.js
import * as W from '../voxel-valley/world.js'

const R = Number(process.argv[2] || 6)
const w = new W.World(W.seedFromText('valley'))
const list = []
for (let z = -R - 1; z <= R + 1; z++) for (let x = -R - 1; x <= R + 1; x++) list.push([x, z])
let t = performance.now()
for (const [x, z] of list) w.generate(x, z)
const gen = (performance.now() - t) / list.length
let verts = 0, water = 0, meshed = 0
const times = []
for (const [x, z] of list) {
  if (Math.hypot(x, z) > R) continue
  t = performance.now()
  const m = W.meshChunk(w, w.getChunk(x, z))
  times.push(performance.now() - t)
  verts += m.opaque.length / W.FLOATS
  water += m.water.length / W.FLOATS
  meshed++
}
times.sort((a, b) => a - b)
console.log(`view distance ${R}: ${meshed} chunks drawn`)
console.log(`generate: ${gen.toFixed(2)} ms/chunk`)
console.log(`mesh: median ${times[times.length >> 1].toFixed(2)} ms, worst ${times.at(-1).toFixed(2)} ms`)
console.log(`triangles: ${Math.round((verts + water) / 3).toLocaleString()} (${Math.round((verts + water) / 3 / meshed)} per chunk, water ${Math.round(water / 3).toLocaleString()})`)
console.log(`vertex memory: ${((verts + water) * W.FLOATS * 4 / 1048576).toFixed(1)} MB`)
