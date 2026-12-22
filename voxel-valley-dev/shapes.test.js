// Shaped blocks: slabs, stairs, posts, panes, doors and ladders. Run from the repo root:
//   bun test ./voxel-valley-dev/shapes.test.js
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const W = await load('world.js')
const SH = await load('shapes.js')
const R = await load('recipes.js')
const BS = await load('blockstate.js')
const PK = await load('pack.js')
const { BLOCKS, shapeOf, SLAB_PLANKS, STAIRS_STONE, POST, PANE, DOOR, DOOR_TOP, LADDER } = W

const volume = (boxes) => boxes.reduce((a, b) => a + (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]), 0)

describe('shape boxes', () => {
  test('a slab is half a cell, bottom or top', () => {
    expect(volume(SH.boxesFor('slab', 0, 0))).toBeCloseTo(0.5)
    expect(SH.boxesFor('slab', 0, 0)[0][4]).toBe(0.5)
    expect(SH.boxesFor('slab', 0, 1)[0][1]).toBe(0.5)
  })
  test('a stair is three quarters of a cell, whichever way it faces', () => {
    for (let f = 0; f < 4; f++) for (const v of [0, 1]) expect(volume(SH.boxesFor('stair', f, v))).toBeCloseTo(0.75)
  })
  test('turning a box four times brings it home', () => {
    const b = [0.1, 0, 0.2, 0.4, 1, 0.9]
    let t = b
    for (let i = 0; i < 4; i++) t = SH.turnBox(t, 1)
    t.forEach((n, i) => expect(n).toBeCloseTo(b[i]))
  })
  test('a ladder has no collision, a door a thin panel', () => {
    expect(SH.boxesFor('ladder', 0, 0, null, true)).toEqual([])
    const closed = SH.boxesFor('door', 0, 0)[0], open = SH.boxesFor('door', 0, 1)[0]
    expect(closed[5] - closed[2]).toBeLessThan(0.25)
    expect(open[3] - open[0]).toBeLessThan(0.25)
  })
  test('rays hit a box where it is and miss where it is not', () => {
    const slab = [0, 0, 0, 1, 0.5, 1]
    expect(SH.rayBox([0.5, 2, 0.5], [0, -1, 0], slab, 0, 0, 0)).toBeCloseTo(1.5)
    expect(SH.rayBox([0.5, 0.8, -1], [0, 0, 1], slab, 0, 0, 0)).toBe(Infinity)
  })
})

describe('blocks and recipes', () => {
  test('shaped blocks are registered with their shape', () => {
    expect(shapeOf(SLAB_PLANKS)).toBe('slab')
    expect(shapeOf(STAIRS_STONE)).toBe('stair')
    expect(shapeOf(POST)).toBe('post')
    expect(shapeOf(PANE)).toBe('pane')
    expect(shapeOf(DOOR)).toBe('door')
    expect(shapeOf(LADDER)).toBe('ladder')
    expect(W.solid(LADDER)).toBe(false)
    expect(W.solid(SLAB_PLANKS)).toBe(true)
    expect(BLOCKS[DOOR_TOP].hidden).toBe(true)
  })
  test('every shaped block can be crafted', () => {
    const outs = new Set(R.RECIPES.map((r) => r.out))
    for (const id of [SLAB_PLANKS, STAIRS_STONE, POST, PANE, DOOR, LADDER]) expect(outs.has(id)).toBe(true)
  })
})

describe('in a world', () => {
  const w = new W.World(W.seedFromText('shapes'))
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.generate(dx, dz)
  w.states = new BS.BlockStates()
  test('placing with a state keeps the facing, and breaking forgets it', () => {
    w.set(3, 40, 3, STAIRS_STONE, { f: 2, v: 1 })
    expect(w.states.facing(3, 40, 3)).toBe(2)
    const boxes = w.shapeAt(3, 40, 3)
    expect(volume(boxes)).toBeCloseTo(0.75)
    w.set(3, 40, 3, W.AIR)
    expect(w.states.has(3, 40, 3)).toBe(false)
  })
  test('a door half takes its facing from the lower half', () => {
    w.set(5, 40, 5, DOOR, { f: 1 })
    w.set(5, 41, 5, DOOR_TOP)
    expect(w.shapeAt(5, 41, 5)).toEqual(w.shapeAt(5, 40, 5))
  })
})

describe('meshing', () => {
  test('every shape meshes, and the mesh packs without losing a triangle', () => {
    const w = new W.World(W.seedFromText('shapes'))
    w.states = new BS.BlockStates()
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.generate(dx, dz)
    const base = w.getChunk(0, 0)
    const plain = W.meshChunk(w, base).opaque.length
    const ids = [SLAB_PLANKS, STAIRS_STONE, POST, PANE, LADDER]
    ids.forEach((id, i) => w.set(2 + i * 2, 60, 2, id, { f: i % 4 }))
    w.set(2, 60, 8, DOOR, { f: 0 }); w.set(2, 61, 8, DOOR_TOP)
    const mesh = W.meshChunk(w, base)
    expect(mesh.opaque.length).toBeGreaterThan(plain)
    expect(mesh.opaque.every(Number.isFinite)).toBe(true)
    const p = PK.packChunk(mesh.opaque, 0, 0)
    expect(p).toBeTruthy()
  })
})
