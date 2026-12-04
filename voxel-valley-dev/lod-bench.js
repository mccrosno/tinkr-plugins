// Measures far terrain against full detail without a browser: bun voxel-valley-dev/lod-bench.js [near] [far...]
import * as W from '../voxel-valley/world.js'
import { FarTerrain, buildTile, planTiles, CELLS } from '../voxel-valley/lod.js'

const near = Number(process.argv[2] || 6)
const fars = process.argv.length > 3 ? process.argv.slice(3).map(Number) : [32, 48]
const seed = W.seedFromText('valley')
const MB = (b) => (b / 1048576).toFixed(1) + ' MB'

// full detail: triangles per chunk from a sample of real chunks
const R = 6
let fullTris = 0, sampled = 0, genMs = 0, meshMs = 0
{
  const w = new W.World(seed)
  for (let z = -R; z <= R; z += 2)
    for (let x = -R; x <= R; x += 2) {
      // spread out over a wide area so the average covers many biomes
      const cx = x * 4, cz = z * 4
      let t = performance.now()
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!w.getChunk(cx + dx, cz + dz)) w.generate(cx + dx, cz + dz)
      genMs += (performance.now() - t) / 9
      t = performance.now()
      const m = W.meshChunk(w, w.getChunk(cx, cz))
      meshMs += performance.now() - t
      fullTris += (m.opaque.length + m.water.length) / W.FLOATS / 3
      sampled++
    }
}
const perChunk = fullTris / sampled
console.log(`full detail: ${Math.round(perChunk)} triangles a chunk (average of ${sampled}), generate ${(genMs / sampled).toFixed(2)} ms + mesh ${(meshMs / sampled).toFixed(2)} ms a chunk`)

// warm up the JIT so the first level's timings are fair
{ const w = new W.World(seed); for (let L = 0; L <= 3; L++) { const g = buildTile(w, L, 5, 5); while (!g.next().done); } }

for (const far of fars) {
  const world = new W.World(seed)
  const lod = new FarTerrain(world, { near, far })
  const t0 = performance.now()
  const times = []
  for (;;) {
    const f0 = performance.now()
    const more = lod.update(0.5, 0.5, 3)
    times.push(performance.now() - f0)
    if (!more) break
  }
  const total = performance.now() - t0
  const u = lod.usage()
  const chunks = Math.PI * far * far
  const nearChunks = Math.PI * near * near
  const first = times[0], rest = times.slice(1).sort((a, b) => a - b)
  console.log(`\nfar ${far}, near ${near}: ${u.tiles} tiles (by level ${u.byLevel.join('/')}), all built in ${total.toFixed(0)} ms over ${times.length} frames with a 3 ms budget`)
  console.log(`  frame times: first ${first.toFixed(1)} ms (plans everything), then median ${rest[rest.length >> 1].toFixed(2)}, 95% ${rest[Math.floor(rest.length * 0.95)].toFixed(2)}, worst ${rest.at(-1).toFixed(2)} ms`)
  for (let L = 0; L < 4; L++) if (lod.stats.builtByLevel[L]) console.log(`  level ${L} (cells of ${1 << L}, tiles of ${(CELLS << L) / 16} chunks): ${(lod.stats.buildMs[L] / lod.stats.builtByLevel[L]).toFixed(2)} ms a tile`)
  // what is drawn with the full-detail chunks in place: leave out every column within the near radius
  const isNear = (cx, cz) => Math.hypot(cx, cz) <= near
  let drawnTris = 0, calls = 0, facing = 0
  for (const pass of ['opaque', 'water']) for (const [, , n] of lod.drawList(pass, isNear)) { drawnTris += n / 3; calls++ }
  // looking one way, with the chunks' behind-the-camera test
  const view = { eye: [0.5, 40, 0.5], fwd: [0, -0.2, -0.98], maxDist: far * 16 }
  for (const pass of ['opaque', 'water']) for (const [, , n] of lod.drawList(pass, isNear, view)) facing += n / 3
  console.log(`  held: ${Math.round(u.triangles).toLocaleString()} triangles, ${MB(u.bytes)} (placeholders under the near chunks included)`)
  console.log(`  drawn with ${Math.round(nearChunks)} near chunks in place: ${Math.round(drawnTris).toLocaleString()} far triangles in ${calls} draw calls, ${MB(drawnTris * 3 * 32)}; facing one way ${Math.round(facing).toLocaleString()}`)
  console.log(`  full detail out to ${far}: ~${Math.round(chunks)} chunks, ~${Math.round(chunks * perChunk).toLocaleString()} triangles, ~${MB(chunks * perChunk * 3 * 32)}, ~${((chunks * (genMs + meshMs)) / sampled / 1000).toFixed(1)} s to generate and mesh`)
}
