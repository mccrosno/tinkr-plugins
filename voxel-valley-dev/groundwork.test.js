// Room for more blocks: two-byte chunk data, a bigger texture sheet, and old saves that still load.
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const W = await import(pathToFileURL(`${DIR}/world.js`).href)
const { STONE, PLANKS, SOIL, CS, H, BLOCKS, ATLAS_COLS, ATLAS_ROWS } = W

const local = (x, y, z) => y * CS * CS + z * CS + x

describe('block storage', () => {
  test('chunk cells hold two bytes', () => {
    const w = new W.World(W.seedFromText('wide'))
    w.generate(0, 0)
    const { data } = w.getChunk(0, 0)
    expect(data).toBeInstanceOf(Uint16Array)
    expect(data.length).toBe(CS * CS * H)
  })

  // the saved format is chunk key -> [cell, block, cell, block, ...], the same as one-byte saves used
  test('a save made before the change loads the same blocks', () => {
    const saved = { '0,0': [local(1, 60, 1), PLANKS, local(2, 61, 3), SOIL, local(5, 62, 5), STONE] }
    const w = new W.World(W.seedFromText('old'), saved)
    w.generate(0, 0)
    expect([w.get(1, 60, 1), w.get(2, 61, 3), w.get(5, 62, 5)]).toEqual([PLANKS, SOIL, STONE])
    expect(w.serializeEdits()).toEqual(saved)
  })

  test('block numbers that do not exist are left out when loading', () => {
    const w = new W.World(W.seedFromText('old'), { '0,0': [local(1, 60, 1), BLOCKS.length + 5] })
    w.generate(0, 0)
    expect(w.get(1, 60, 1)).toBe(0)
  })

  test('the texture sheet has room to grow, and every block tile fits on it', () => {
    expect(ATLAS_COLS * ATLAS_ROWS).toBeGreaterThanOrEqual(384)
    for (const B of BLOCKS) for (const t of B.tiles || []) expect(t).toBeLessThan(ATLAS_COLS * ATLAS_ROWS)
  })
})
