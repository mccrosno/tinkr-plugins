// Fingerprints world generation, lighting, meshing and the map tiles for many chunks, so that
// speed-ups to world.js can be shown to give byte-identical results.
//   bun voxel-valley-dev/mesh-hash.js record   writes mesh-baseline.json
//   bun voxel-valley-dev/mesh-hash.js check    compares against it (exit 1 on any difference)
// An optional third argument points at another copy of world.js to fingerprint instead.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const BASELINE = new URL('./mesh-baseline.json', import.meta.url)

export async function fingerprint(worldPath = '../voxel-valley/world.js') {
  const W = await import(worldPath.startsWith('.') ? new URL(worldPath, import.meta.url).href : pathToFileURL(worldPath).href)
  const out = {}
  const sha = (arr) => createHash('sha1').update(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength)).digest('hex').slice(0, 16)
  const colors = Array.from({ length: W.ATLAS_COLS * W.ATLAS_ROWS }, (_, t) => [(t * 37) % 256, (t * 91) % 256, (t * 53) % 256])
  let rs = 12345
  const rand = () => ((rs = (Math.imul(rs, 1103515245) + 12345) >>> 0) / 4294967296)

  const record = (label, w, c) => {
    const m = W.meshChunk(w, c)
    out[label] = [sha(c.data), sha(c.light), sha(m.opaque), sha(m.water), sha(W.chunkMap(c, colors)), m.opaque.length, m.water.length].join(' ')
  }
  const around = (w, cx, cz) => { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!w.getChunk(cx + dx, cz + dz)) w.generate(cx + dx, cz + dz) }

  // block ids worth placing: light sources, see-through blocks, plants, low blocks, water, air
  const placeable = [W.AIR, W.AIR, W.AIR, W.LAMP, W.GLASS, W.WATER, W.GRASS, W.LILY, W.COT, W.BED_HEAD, W.CANOPY, W.STONE,
    W.PLANKS, W.CRYSTAL, W.GLOWSHROOM, W.CAMPFIRE, W.TINTED, W.ICE, W.SUNSTONE, W.SAPLING, W.EMBER, W.SNOW]

  for (const seedText of ['valley', 'abc', '12345', 'mire-and-ash']) {
    const seed = W.seedFromText(seedText)
    const w = new W.World(seed)
    const picks = []
    // a couple of chunks of every biome
    const perBiome = new Map()
    for (let cz = -40; cz <= 40; cz += 3)
      for (let cx = -40; cx <= 40; cx += 3) {
        const b = w.biomeAt(cx * W.CS + 8, cz * W.CS + 8)
        const n = perBiome.get(b) || 0
        if (n < 2) { perBiome.set(b, n + 1); picks.push([cx, cz, 'b' + b]) }
      }
    // one of each kind of place
    const kinds = new Set()
    for (const s of w.sitesNear(0, 0, 700)) {
      if (kinds.has(s.kind)) continue
      kinds.add(s.kind)
      picks.push([Math.floor(s.x / W.CS), Math.floor(s.z / W.CS), s.kind])
    }
    picks.push([0, 0, 'origin'])
    for (const [cx, cz, why] of picks) {
      around(w, cx, cz)
      record(`${seedText} ${cx},${cz} ${why}`, w, w.getChunk(cx, cz))
      // a corner chunk of the 3x3, whose far neighbours are missing
      record(`${seedText} ${cx + 1},${cz + 1} ${why} edge`, w, w.getChunk(cx + 1, cz + 1))
    }
    // player edits: in the middle, on the borders, at the top and bottom of the world
    for (const [cx, cz] of picks.slice(0, 8)) {
      for (let e = 0; e < 120; e++) {
        const lx = e % 5 === 0 ? (rand() < 0.5 ? 0 : 15) : Math.floor(rand() * 16)
        const lz = e % 7 === 0 ? (rand() < 0.5 ? 0 : 15) : Math.floor(rand() * 16)
        const y = e % 11 === 0 ? (rand() < 0.5 ? 0 : W.H - 1) : Math.floor(rand() * W.H)
        w.set(cx * W.CS + lx, y, cz * W.CS + lz, placeable[Math.floor(rand() * placeable.length)])
      }
      // dig a shaft from the sky to the bottom and light it
      for (let y = W.H - 1; y >= 0; y--) w.set(cx * W.CS + 7, y, cz * W.CS + 7, y === 3 ? W.LAMP : W.AIR)
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) record(`${seedText} ${cx + dx},${cz + dz} edited-from ${cx},${cz}`, w, w.getChunk(cx + dx, cz + dz))
    }
    // the same edits loaded from a save into a fresh world
    const w2 = new W.World(seed, JSON.parse(JSON.stringify(w.serializeEdits())))
    for (const [cx, cz] of picks.slice(0, 8)) {
      around(w2, cx, cz)
      record(`${seedText} ${cx},${cz} loaded`, w2, w2.getChunk(cx, cz))
    }
  }
  return out
}

if (import.meta.main) {
  const mode = process.argv[2] || 'check'
  const fp = await fingerprint(process.argv[3])
  if (mode === 'record') {
    writeFileSync(BASELINE, JSON.stringify(fp, null, 1))
    console.log(`recorded ${Object.keys(fp).length} chunks`)
  } else {
    const base = JSON.parse(readFileSync(BASELINE, 'utf8'))
    let bad = 0
    for (const k of Object.keys(base)) if (base[k] !== fp[k]) { if (bad++ < 10) console.log('DIFF', k, '\n  was', base[k], '\n  now', fp[k]) }
    for (const k of Object.keys(fp)) if (!(k in base)) { bad++; console.log('NEW', k) }
    console.log(bad ? `${bad} of ${Object.keys(base).length} differ` : `all ${Object.keys(base).length} identical`)
    process.exit(bad ? 1 : 0)
  }
}
