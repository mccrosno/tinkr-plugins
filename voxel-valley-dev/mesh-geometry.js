// Measures where meshChunk's triangles go, to judge ways of drawing fewer:
//  - plants: two crossed quads, each emitted in both windings because chunks draw with back-face culling
//  - faces looking into sealed pockets: open (non-occluding) cells cut off from the sky and from the
//    edges of the 32 x 32 light region, which no camera outside the pocket can see
//   bun voxel-valley-dev/mesh-geometry.js [viewDistance=6]
import * as W from '../voxel-valley/world.js'

const R = Number(process.argv[2] || 6)
const { CS, H } = W
const M = 8, RX = CS + 2 * M, RZ = RX, LAYER = RX * RZ
const comp = new Int32Array(RX * RZ * H)
const stack = new Int32Array(RX * RZ * H)

let total = 0, plantTris = 0, flatTris = 0, waterTris = 0, sealedTris = 0, chunks = 0
for (const seedText of ['valley', 'abc', '12345', 'mire-and-ash']) {
  const w = new W.World(W.seedFromText(seedText))
  for (let z = -R - 1; z <= R + 1; z++) for (let x = -R - 1; x <= R + 1; x++) w.generate(x, z)
  for (let cz = -R; cz <= R; cz++)
    for (let cx = -R; cx <= R; cx++) {
      if (Math.hypot(cx, cz) > R) continue
      chunks++
      const m = W.meshChunk(w, w.getChunk(cx, cz))
      total += (m.opaque.length + m.water.length) / W.FLOATS / 3
      waterTris += m.water.length / W.FLOATS / 3
      // the region's blocks, as meshChunk sees them
      const ids = new Uint16Array(RX * RZ * H)
      for (let y = 0; y < H; y++)
        for (let rz = 0; rz < RZ; rz++)
          for (let rx = 0; rx < RX; rx++) ids[(y * RZ + rz) * RX + rx] = w.get(cx * CS + rx - M, y, cz * CS + rz - M)
      // flood the open cells; a component is open if it reaches the region's sides or the top
      comp.fill(0)
      const open = [false]
      let ncomp = 0
      for (let s = 0; s < ids.length; s++) {
        if (comp[s] || W.occludes(ids[s])) continue
        let sp = 0, reaches = false
        comp[s] = ++ncomp
        stack[sp++] = s
        while (sp) {
          const i = stack[--sp]
          const rx = i % RX, rz = ((i / RX) | 0) % RZ, y = (i / LAYER) | 0
          if (rx === 0 || rx === RX - 1 || rz === 0 || rz === RZ - 1 || y === H - 1) reaches = true
          const ns = [rx < RX - 1 && i + 1, rx > 0 && i - 1, rz < RZ - 1 && i + RX, rz > 0 && i - RX, y < H - 1 && i + LAYER, y > 0 && i - LAYER]
          for (const n of ns) if (n !== false && !comp[n] && !W.occludes(ids[n])) { comp[n] = ncomp; stack[sp++] = n }
        }
        open[ncomp] = reaches
      }
      // faces meshChunk emits, and which of them look into a sealed pocket
      const data = w.getChunk(cx, cz).data
      for (let y = 0; y < H; y++)
        for (let z = 0; z < CS; z++)
          for (let x = 0; x < CS; x++) {
            const id = data[W.idx(x, y, z)]
            if (id === W.AIR) continue
            const ri = (y * RZ + z + M) * RX + x + M
            if (W.plant(id)) {
              const t = W.BLOCKS[id].flat ? 4 : 8
              if (W.BLOCKS[id].flat) flatTris += t
              else plantTris += t
              if (!open[comp[ri]]) sealedTris += t
              continue
            }
            const ht = W.heightOf(id)
            for (const f of W.FACES) {
              const ny = y + f.n[1]
              const nid = ny < 0 ? W.STONE : ny >= H ? W.AIR : ids[ri + f.n[0] + f.n[2] * RX + f.n[1] * LAYER]
              if (nid !== W.AIR && (W.occludes(nid) || (nid === id && ht === 1)) && !(ht < 1 && f.n[1] === 1)) continue
              if (ny >= 0 && ny < H && !W.occludes(nid)) {
                const c = comp[ri + f.n[0] + f.n[2] * RX + f.n[1] * LAYER]
                if (!open[c]) sealedTris += 2
              }
            }
          }
    }
}
const pc = (n) => `${Math.round(n / chunks)} per chunk, ${(100 * n / total).toFixed(1)}%`
console.log(`${chunks} chunks, ${Math.round(total / chunks)} triangles each`)
console.log(`plants (crossed quads, both windings): ${pc(plantTris)}; the back windings are half of that`)
console.log(`lily pads (both windings): ${pc(flatTris)}`)
console.log(`water: ${pc(waterTris)}`)
console.log(`looking into sealed pockets: ${pc(sealedTris)}`)
