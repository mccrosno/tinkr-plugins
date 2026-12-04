// Times generate() and meshChunk() chunk by chunk, cold (first pass, JIT warming up) and warm.
//   bun voxel-valley-dev/mesh-bench.js [viewDistance=6] [worldPath]
import { pathToFileURL } from 'node:url'

const R = Number(process.argv[2] || 6)
const path = process.argv[3]
const W = await import(path ? pathToFileURL(path).href : '../voxel-valley/world.js')

const stats = (a) => {
  const s = [...a].sort((x, y) => x - y)
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]
  return `median ${q(0.5).toFixed(2)}  p95 ${q(0.95).toFixed(2)}  worst ${s.at(-1).toFixed(2)} ms`
}

function pass(seedText) {
  const w = new W.World(W.seedFromText(seedText))
  const list = []
  for (let z = -R - 1; z <= R + 1; z++) for (let x = -R - 1; x <= R + 1; x++) list.push([x, z])
  const gen = [], mesh = []
  for (const [x, z] of list) { const t = performance.now(); w.generate(x, z); gen.push(performance.now() - t) }
  let tris = 0
  for (const [x, z] of list) {
    if (Math.hypot(x, z) > R) continue
    const t = performance.now()
    const m = W.meshChunk(w, w.getChunk(x, z))
    mesh.push(performance.now() - t)
    tris += (m.opaque.length + m.water.length) / W.FLOATS / 3
  }
  return { gen, mesh, tris }
}

const cold = pass('valley')
console.log(`cold  generate: ${stats(cold.gen)}`)
console.log(`cold  mesh:     ${stats(cold.mesh)}`)
const gen = [], mesh = []
let tris = 0
for (const s of ['valley', 'abc', '12345', 'mire-and-ash', 'valley']) { const p = pass(s); gen.push(...p.gen); mesh.push(...p.mesh); tris += p.tris }
console.log(`warm  generate: ${stats(gen)}  (${gen.length} chunks)`)
console.log(`warm  mesh:     ${stats(mesh)}  (${mesh.length} chunks, ${Math.round(tris / mesh.length)} triangles each)`)
// the spikes a player would feel: any single call (either kind) over 5 or 10 ms, which are mostly
// garbage-collection pauses landing on whichever call triggers them
const all = [...gen, ...mesh]
console.log(`warm  calls over 5 ms: ${all.filter((t) => t > 5).length}, over 10 ms: ${all.filter((t) => t > 10).length} (of ${all.length}); total ${all.reduce((a, b) => a + b, 0).toFixed(0)} ms`)
