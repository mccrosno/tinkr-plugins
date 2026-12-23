// Voxel Valley's Home stage, part two: the blocks for building and furnishing.
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const W = await load('world.js')
const S = await load('shapes.js')
const T = await load('hometiles.js')
const P = await load('homepaint.js')
const R = await load('recipes.js')

describe('home tiles', () => {
  test('there is one painter for every tile name, starting where the older painters end', () => {
    const list = P.homePainters((c, k) => [c[0] * k, c[1] * k, c[2] * k, 255], [0, 0, 0, 0], W.COLORS.map(([, c]) => c))
    expect(list.length).toBe(T.HOME_TILE_NAMES.length)
    expect(W.PAINTER_COUNT).toBe(T.HOME_TILE0 + list.length)
  })
  test('every painter gives a colour for every pixel', () => {
    const list = P.homePainters((c, k) => [c[0] * k, c[1] * k, c[2] * k, 255], [0, 0, 0, 0], W.COLORS.map(([, c]) => c))
    for (const f of list) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const c = f(x, y, () => 0.5, { voronoi: () => [0, 1], spots: [] })
      expect(c.length).toBe(4)
      expect(c.every((v) => Number.isFinite(v))).toBe(true)
    }
  })
})

describe('home shapes', () => {
  const names = Object.entries(W.HB).filter(([, id]) => W.BLOCKS[id].shape).map(([, id]) => id)
  test('every new shaped block has boxes inside (or just over) its cell', () => {
    for (const id of names) {
      const b = W.BLOCKS[id]
      for (const f of [0, 1, 2, 3]) {
        const boxes = S.boxesFor(b.shape, f, 0, null, false)
        expect(boxes.length).toBeGreaterThan(0)
        for (const x of boxes) {
          for (let i = 0; i < 3; i++) { expect(x[i]).toBeGreaterThanOrEqual(-0.001); expect(x[i + 3]).toBeLessThanOrEqual(1.001); expect(x[i + 3]).toBeGreaterThan(x[i]) }
          if (x.length > 6) expect(typeof x[6]).toBe('string')
        }
      }
    }
  })
  test('turning a box keeps its material name', () => {
    expect(S.turnBox([0, 0, 0, 0.5, 1, 0.25, 'leaf'], 1)[6]).toBe('leaf')
  })
  test('a banner draws more boxes with a pattern than plain', () => {
    const plain = S.boxesFor('banner', 0, 5).length
    expect(S.boxesFor('banner', 0, 5 | (2 << 4)).length).toBeGreaterThan(plain)
  })
  test('wall hangings are fixed to walls and the holders are known shapes', () => {
    for (const k of S.WALL_MOUNTED) expect(S.SHAPES).toContain(k)
    for (const k of Object.keys(S.HOLDERS)) expect(S.SHAPES).toContain(k)
  })
  test('each lamp is a different colour and glows', () => {
    expect(new Set(W.LAMP_IDS).size).toBe(16)
    for (const id of W.LAMP_IDS) expect(W.BLOCKS[id].glow).toBeGreaterThan(10)
  })
  test('a crystal lamp is made from a lamp and the dye', () => {
    expect(R.recipesFor(W.LAMP_IDS[5]).length).toBe(1)
  })
  test('mushroom and mire planks work wherever planks do', () => {
    const table = R.recipesFor(W.CRAFT_TABLE)[0]
    expect(table.key.P).toContain(W.HB.MUSHROOM_PLANKS)
    expect(table.key.P).toContain(W.HB.MIRE_PLANKS)
  })
})
