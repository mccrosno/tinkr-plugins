// The shared creature data and body physics. Run: bun test ./voxel-valley-dev/mobs.test.js
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const W = await load('world.js')
const M = await load('mobs.js')
const Cr = await load('creatures.js')

describe('species data', () => {
  test('creatures.js uses the same table', () => expect(Cr.SPECIES).toBe(M.SPECIES))
  test('every species has what it needs and sensible defaults', () => {
    for (const s of M.SPECIES) {
      expect(s.hp).toBeGreaterThan(0)
      expect(s.biomes.length).toBeGreaterThan(0)
      expect(s.ground.length).toBeGreaterThan(0)
      expect(W.BLOCKS[s.fur]).toBeDefined()
      for (const [id, lo, hi] of s.drops) { expect(W.BLOCKS[id]).toBeDefined(); expect(hi).toBeGreaterThanOrEqual(lo) }
    }
  })
  test('a new animal is one entry, and a bad one is refused', () => {
    const m = M.defineMob({ name: 'Test', fur: 1, face: 2, biomes: [W.FOREST], ground: [W.MOSS] })
    expect(m.hp).toBe(4)
    expect(m.speed).toBe(2)
    expect(() => M.defineMob({ name: 'Bad', fur: 1, face: 2, biomes: [], ground: [W.MOSS] })).toThrow()
    expect(() => M.defineMob({ name: 'Bad' })).toThrow()
  })
  test('species can be found by name', () => {
    expect(M.speciesNamed('Puffkin')?.name).toBe('Puffkin')
    expect(M.speciesNamed('Nope')).toBe(null)
  })
})

describe('body physics', () => {
  const w = new W.World(W.seedFromText('mobs'))
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.generate(dx, dz)
  test('a body in solid ground is blocked, one in the air is not, and a stopped move is undone', () => {
    w.set(4, 58, 4, W.STONE)
    expect(M.bodyBlocked(w, [4.5, 58, 4.5], 0.2, 0.5)).toBe(true)
    expect(M.bodyBlocked(w, [4.5, 60, 4.5], 0.2, 0.5)).toBe(false)
    const pos = [3.5, 58, 4.5]
    expect(M.moveBody(w, pos, 0, 1, 0.2, 0.5)).toBe(true)
    expect(pos[0]).toBe(3.5)
    expect(M.moveBody(w, pos, 0, -1, 0.2, 0.5)).toBe(false)
    expect(pos[0]).toBe(2.5)
  })
})
