// Voxel Valley: the builder's tools (paint brush, chisel, builder wand, blueprints, undo).
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const W = await load('world.js')
const BU = await load('builder.js')
const { Game } = await load('game.js')
const { Survival, BAG_SLOTS } = await load('survival.js')
const { BlockStates } = await load('blockstate.js')
const { Drops } = await load('drops.js')
const { RECIPES } = await load('recipes.js')
const { HB, AIR, STONE } = W

describe('colour families and the chisel', () => {
  test('the brush steps through sixteen colours and wraps', () => {
    for (const list of BU.COLOUR_FAMILIES) {
      expect(list.length).toBe(16)
      expect(BU.colourOf(list[3]).i).toBe(3)
      expect(BU.recoloured(list[15], 16)).toBe(list[0])
    }
    expect(BU.colourOf(STONE)).toBe(null)
    expect(BU.recoloured(STONE, 4)).toBe(STONE)
  })
  test('every chisel set has real, distinct blocks and no block is in two sets', () => {
    const seen = new Set()
    for (const set of BU.CHISEL_SETS) {
      expect(set.length).toBeGreaterThan(1)
      for (const id of set) { expect(W.BLOCKS[id]).toBeTruthy(); expect(seen.has(id)).toBe(false); seen.add(id) }
    }
  })
  test('the chisel goes round a set both ways, and ignores other blocks', () => {
    const set = BU.CHISEL_SETS[0]
    expect(BU.chiselNext(set[0])).toBe(set[1])
    expect(BU.chiselNext(set[set.length - 1])).toBe(set[0])
    expect(BU.chiselNext(set[0], true)).toBe(set[set.length - 1])
    expect(BU.chiselNext(W.SAND)).toBe(null)
  })
  test('the four tools can be crafted', () => {
    for (const id of [HB.BRUSH, HB.CHISEL, HB.WAND, HB.BLUEPRINT]) expect(RECIPES.some((r) => r.out === id)).toBe(true)
  })
})

describe('copying an area and blueprint text', () => {
  const grid = new Map([['0,0,0', 3], ['1,0,0', 3], ['1,1,0', HB.CURTAIN], ['2,1,2', 8]])
  const get = (x, y, z) => grid.get(`${x},${y},${z}`) ?? 0
  const state = (x, y, z) => (x === 1 && y === 1 ? { f: 2, v: 5, t: 'hi', s: [{ id: 1, count: 1 }] } : null)
  test('copying skips air, keeps facing and variant but not contents, and refuses a huge area', () => {
    const a = BU.copyArea(get, state, [2, 1, 2], [0, 0, 0])
    expect([a.w, a.h, a.d]).toEqual([3, 2, 3])
    expect(a.cells.length).toBe(4)
    const c = a.cells.find((x) => x.id === HB.CURTAIN)
    expect(c.st).toEqual({ f: 2, v: 5, t: 'hi' })
    expect(BU.copyArea(get, state, [0, 0, 0], [100, 100, 100]).error).toBeTruthy()
  })
  test('blueprint text goes there and back unchanged', () => {
    const a = BU.copyArea(get, state, [0, 0, 0], [2, 1, 2])
    const text = BU.encodeBlueprint(a, 'Small hut')
    expect(text.startsWith('VVBP1:')).toBe(true)
    const r = BU.decodeBlueprint(text)
    expect(r.name).toBe('Small hut')
    expect(r.area.cells.length).toBe(a.cells.length)
    expect(r.area.cells.map((c) => [c.x, c.y, c.z, c.id, c.st])).toEqual(a.cells.map((c) => [c.x, c.y, c.z, c.id, c.st]))
  })
  test('damaged or hostile text is refused, not trusted', () => {
    const enc = (o) => 'VVBP1:' + btoa(JSON.stringify(o))
    for (const bad of ['', 'hello', 'VVBP1:!!!', enc({ w: 1, h: 1, d: 1, r: [99999, 1] }), enc({ w: 1, h: 1, d: 1, r: [3, 2] }), enc({ w: 999, h: 1, d: 1, r: [] }), enc({ w: 2, h: 1, d: 1, r: [3, 1] }), enc({ w: 1, h: 1, d: 1, r: [-1, 1] })])
      expect(BU.decodeBlueprint(bad).error).toBeTruthy()
  })
})

describe('undo history', () => {
  test('a group goes back as a whole, newest change first, and only what was recorded in a group', () => {
    const h = new BU.History()
    h.record(0, 0, 0, 1, null) // outside a group: ignored
    h.begin(); h.record(0, 0, 0, 1, null); h.record(0, 0, 0, 2, { f: 1 }); h.end()
    h.begin(); h.end() // empty groups are dropped
    expect(h.size).toBe(1)
    const seen = []
    expect(h.undo((...a) => seen.push(a))).toBe(2)
    expect(seen).toEqual([[0, 0, 0, 2, { f: 1 }], [0, 0, 0, 1, null]])
    expect(h.undo(() => {})).toBe(0)
  })
  test('only the latest groups are kept', () => {
    const h = new BU.History(3)
    for (let i = 0; i < 5; i++) { h.begin(); h.record(i, 0, 0, 1, null); h.end() }
    expect(h.size).toBe(3)
  })
})

describe('the tools in the game', () => {
  /** A Game over a real World (one chunk) with real block memory, aimed at the block at 0,0,0 from above. */
  function make(mode, held) {
    const g = Object.create(Game.prototype)
    const world = new W.World(W.seedFromText('b'), null)
    world.generate?.(0, 0)
    const s = Object.create(Survival.prototype)
    Object.assign(s, { mode, bag: Array.from({ length: BAG_SLOTS }, () => ({ id: AIR, count: 0 })), health: 20, food: 20, air: 10, tiredness: 0, calm: 0, spawnPoint: null })
    s.render = () => {}
    const log = []
    Object.assign(g, {
      log, survival: s, slot: 0, hotbar: [held, 0, 0, 0, 0, 0, 0, 0, 0], world, states: new BlockStates(), keys: new Set(), editsDirty: false,
      hist: new BU.History(), clip: null, wandA: null, sfx: { play() {} }, journal: { add() {} }, fishing: { active: false }, mouse: {}, player: { pos: [0, 55, 0], yaw: 0, pitch: 0, vel: [0, 0, 0] },
      drops: Object.assign(Object.create(Drops.prototype), { list: [] }),
      warden: { hit: () => null }, crawlers: { hit: () => null }, folk: { hit: () => null }, wisps: { hit: () => null }, creatures: { hit: () => null },
      flash: (t) => log.push(t), drawHotbar() {}, remesh() {}, burstParticles() {},
    })
    world.states = g.states
    world.recorder = (x, y, z, o, os) => g.hist.record(x, y, z, o, os)
    if (mode === 'survival') s.bag[0] = { id: held, count: 3 }
    return g
  }
  const aim = (g, x, y, z) => { g.raycast = () => ({ x, y, z, px: x, py: y + 1, pz: z, id: g.world.get(x, y, z) }) }
  const Y = 50

  test('the chisel changes a block to its next style and keeps which way it faces', () => {
    const g = make('creative', HB.CHISEL)
    g.world.set(1, Y, 1, W.STAIRS_STONE, { f: 2 })
    aim(g, 1, Y, 1)
    g.act('place')
    expect(g.world.get(1, Y, 1)).toBe(W.STAIRS_BRICK)
    expect(g.states.facing(1, Y, 1)).toBe(2)
  })
  test('the brush cycles a colour; a dye with a brush in the bag repaints and is used up', () => {
    const g = make('creative', HB.BRUSH)
    g.world.set(1, Y, 1, W.WOOL_IDS[0])
    aim(g, 1, Y, 1)
    g.act('place')
    expect(g.world.get(1, Y, 1)).toBe(W.WOOL_IDS[1])
    const s = make('survival', W.DYE_IDS[5])
    s.world.set(1, Y, 1, W.PLASTER_IDS[0]); aim(s, 1, Y, 1)
    s.act('place')
    expect(s.world.get(1, Y, 1)).toBe(W.PLASTER_IDS[0]) // no brush yet
    s.survival.bag[1] = { id: HB.BRUSH, count: 1 }
    s.act('place')
    expect(s.world.get(1, Y, 1)).toBe(W.PLASTER_IDS[5])
    expect(s.survival.bag[0].count).toBe(2)
  })
  test('the wand copies two corners, pastes elsewhere, and Ctrl+Z takes the paste back', () => {
    const g = make('creative', HB.WAND)
    for (let x = 0; x < 3; x++) g.world.set(x, Y, 0, STONE)
    g.world.set(1, Y + 1, 0, HB.CURTAIN, { f: 3, v: 4 })
    aim(g, 0, Y, 0); g.act('place')
    expect(g.wandA).toEqual([0, Y, 0])
    aim(g, 2, Y + 1, 0); g.act('place')
    expect(g.clip.cells.length).toBe(4)
    g.raycast = () => ({ x: 5, y: Y - 1, z: 5, px: 5, py: Y, pz: 5, id: STONE })
    g.act('place')
    expect(g.world.get(7, Y, 5)).toBe(STONE)
    expect(g.world.get(6, Y + 1, 5)).toBe(HB.CURTAIN)
    expect(g.states.facing(6, Y + 1, 5)).toBe(3)
    g.undo()
    expect(g.world.get(7, Y, 5)).toBe(AIR)
    expect(g.world.get(6, Y + 1, 5)).toBe(AIR)
    expect(g.states.has(6, Y + 1, 5)).toBe(false)
    g.act('dig')
    expect(g.clip).toBe(null)
  })
  test('undo takes back a placed block and a dug one, in order', () => {
    const g = make('creative', STONE)
    aim(g, 3, Y - 1, 3)
    g.raycast = () => ({ x: 3, y: Y - 1, z: 3, px: 3, py: Y, pz: 3, id: AIR })
    g.act('place')
    expect(g.world.get(3, Y, 3)).toBe(STONE)
    g.raycast = () => ({ x: 3, y: Y, z: 3, px: 3, py: Y + 1, pz: 3, id: STONE })
    g.act('dig')
    expect(g.world.get(3, Y, 3)).toBe(AIR)
    g.undo(); expect(g.world.get(3, Y, 3)).toBe(STONE)
    g.undo(); expect(g.world.get(3, Y, 3)).toBe(AIR)
    g.undo(); expect(g.log.at(-1)).toBe('Nothing to undo')
  })
})
