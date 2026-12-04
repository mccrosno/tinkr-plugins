// Triangles per chunk column at each level, split into ground, water and trees: bun voxel-valley-dev/lod-breakdown.js
import * as W from '../voxel-valley/world.js'
import { buildTileNow, CELLS } from '../voxel-valley/lod.js'

const w = new W.World(W.seedFromText('valley'))
// 16 spots spread over 2048 x 2048 blocks, so many biomes count
for (let L = 0; L <= 3; L++) {
  let all = 0, bare = 0, water = 0, chunks = 0
  for (let sz = 0; sz < 4; sz++)
    for (let sx = 0; sx < 4; sx++) {
      const tx = Math.floor(((sx - 2) * 512) / (CELLS << L)), tz = Math.floor(((sz - 2) * 512) / (CELLS << L))
      const a = buildTileNow(w, L, tx, tz)
      const b = buildTileNow(w, L, tx, tz, undefined, { trees: false, towers: false })
      all += (a.opaque.length + a.water.length) / 24
      bare += b.opaque.length / 24
      water += b.water.length / 24
      chunks += ((CELLS << L) / 16) ** 2
    }
  console.log(`level ${L}: ${(all / chunks).toFixed(0)} triangles a chunk: ground ${(bare / chunks).toFixed(0)}, water ${(water / chunks).toFixed(0)}, trees and towers ${((all - bare - water) / chunks).toFixed(0)}`)
}
