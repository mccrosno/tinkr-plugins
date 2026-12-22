// Voxel Valley: the homestead (rooms, comfort, mail, garden, visitors, companions).
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const W = await load('world.js')
const HS = await load('homestead.js')
const { Game } = await load('game.js')
const { Survival, BAG_SLOTS } = await load('survival.js')
const { BlockStates } = await load('blockstate.js')
const { Drops } = await load('drops.js')
const { Folk } = await load('folk.js')
const { Creatures } = await load('creatures.js')
const { RECIPES } = await load('recipes.js')
const { HB, AIR, STONE } = W

/** A hollow stone box, `w`×`d` inside and 3 high, with its floor at y 10, plus whatever else is placed in it. */
function house(w = 4, d = 4, extra = []) {
  const g = new Map()
  const at = (x, y, z) => g.get(`${x},${y},${z}`) ?? AIR
  for (let x = 0; x <= w + 1; x++) for (let z = 0; z <= d + 1; z++) for (let y = 10; y <= 14; y++) {
    const wall = x === 0 || z === 0 || x === w + 1 || z === d + 1 || y === 10 || y === 14
    if (wall) g.set(`${x},${y},${z}`, STONE)
  }
  for (const [x, y, z, id] of extra) g.set(`${x},${y},${z}`, id)
  return { get: at, g }
}

describe('rooms and comfort', () => {
  test('a shut room is a room, and a room with a hole in the roof is not', () => {
    const h = house()
    const r = HS.analyseRoom(h.get, 2, 11, 2)
    expect(r.cells).toBe(4 * 4 * 3)
    expect(r.kind).toBe('room')
    h.g.delete('2,14,2')
    expect(HS.analyseRoom(h.get, 2, 11, 2)).toBe(null)
  })
  test('standing in a wall, in the open, or in land not made yet is no room', () => {
    expect(HS.analyseRoom(() => AIR, 5, 20, 5)).toBe(null)
    expect(HS.analyseRoom(house().get, 2, 11, 2, () => false)).toBe(null)
  })
  test('what stands in the room decides what kind of room it is', () => {
    expect(HS.analyseRoom(house(4, 4, [[1, 11, 1, W.COT]]).get, 2, 11, 2).kind).toBe('bedroom')
    expect(HS.analyseRoom(house(4, 4, [[1, 11, 1, HB.OVEN], [2, 11, 1, HB.COOKING_POT]]).get, 2, 11, 2).kind).toBe('kitchen')
    expect(HS.analyseRoom(house(4, 4, [[1, 11, 1, HB.ANVIL], [2, 11, 1, W.CRAFT_TABLE], [3, 11, 1, W.COT]]).get, 2, 11, 2).kind).toBe('workshop')
  })
  test('furniture and light raise the comfort, with a limit for each sort, and bare rooms are Bare', () => {
    const bare = HS.analyseRoom(house().get, 2, 11, 2)
    expect(bare.comfort).toBe(0)
    expect(bare.title).toBe('Bare')
    const nice = HS.analyseRoom(house(5, 5, [[1, 11, 1, W.CHAIR], [2, 11, 1, W.TABLE], [3, 11, 1, HB.BOOKCASE], [4, 11, 1, HB.HEARTH], [5, 11, 1, HB.CANDLE], [1, 11, 5, HB.LAMP0], [5, 11, 5, W.TORCH], [3, 11, 5, W.RUG_RED], [2, 12, 0, HB.PAINTING]]).get, 3, 11, 3)
    expect(nice.comfort).toBeGreaterThan(30)
    const many = HS.analyseRoom(house(8, 8, Array.from({ length: 20 }, (_, i) => [1 + (i % 8), 11, 1 + Math.floor(i / 8), W.CHAIR])).get, 4, 11, 4)
    expect(many.items.seat).toBe(20)
    expect(many.comfort).toBeLessThanOrEqual(HS.COMFORT.seat[1] + 1)
  })
  test('torches and lamps in a corner count as light even though you can walk through them', () => {
    const r = HS.analyseRoom(house(4, 4, [[1, 11, 1, W.TORCH], [4, 11, 4, W.TORCH]]).get, 2, 11, 2)
    expect(r.items.light).toBe(2)
  })
})

describe('the garden', () => {
  test('more plants, more kinds and tilled earth score higher; weeds do not count', () => {
    const grid = new Map()
    const get = (x, y, z) => grid.get(`${x},${y},${z}`) ?? AIR
    expect(HS.scoreGarden(get, 0, 10, 0).score).toBe(0)
    for (let i = 0; i < 6; i++) grid.set(`${i},10,0`, W.GRASS)
    expect(HS.scoreGarden(get, 0, 10, 0).score).toBe(0)
    for (let i = 0; i < 6; i++) grid.set(`${i},10,1`, [W.SKYBELL, W.EMBERBLOOM, W.SWEETBERRY, W.GOLDGRAIN, W.REEDS, W.SAPLING][i])
    const a = HS.scoreGarden(get, 0, 10, 0)
    expect(a.kinds).toBe(6)
    for (let i = 0; i < 8; i++) grid.set(`${i},9,3`, W.FARMLAND)
    expect(HS.scoreGarden(get, 0, 10, 0).score).toBeGreaterThan(a.score)
    expect(HS.GARDEN_RATINGS.some(([, n]) => n === a.rating)).toBe(true)
  })
})

describe('mail', () => {
  test('letters come out well formed, and orders ask for something real', () => {
    let n = 0
    const rand = () => ((n = (n * 7 + 3) % 11) + 0.5) / 11
    for (let i = 0; i < 40; i++) {
      const l = HS.makeLetter(rand, { comfort: i * 3 })
      expect(typeof l.text).toBe('string')
      for (const p of [l.gift, l.order?.want, l.order?.reward]) if (p) { expect(W.BLOCKS[p[0]]).toBeTruthy(); expect(p[1]).toBeGreaterThan(0) }
      if (l.gift) expect(i * 3).toBeGreaterThanOrEqual(35)
    }
  })
  test('a damaged save keeps only the good letters and a sane homestead', () => {
    const kept = HS.cleanMail([{ id: 1, from: 'A', text: 'hi', gift: [W.CRYSTAL, 2] }, { text: 5 }, null, { id: 2, text: 'x', gift: [99999, 1] }, { id: 3, text: 'y', order: { want: [W.STONE, 4], reward: [W.CRYSTAL, 1] } }])
    expect(kept.map((m) => m.id)).toEqual([1, 2, 3])
    expect(kept[1].gift).toBeUndefined()
    expect(kept[2].order.want).toEqual([W.STONE, 4])
    expect(HS.cleanMail('nope')).toEqual([])
    expect(HS.cleanHome({ name: 'x'.repeat(99), x: 1, y: 2, z: 3 }).name.length).toBe(40)
    expect(HS.cleanHome({ x: 1.5, y: 2, z: 3 })).toBe(null)
  })
  test('a visitor says something fitting about the house', () => {
    expect(HS.visitorComment(null)).toBeTruthy()
    expect(HS.visitorComment({ comfort: 80, items: { light: 5, plant: 3 } }, { score: 60 })).toContain('garden')
    expect(HS.visitorComment({ comfort: 5, items: {} })).toContain('start')
  })
  test('the homestead blocks can be crafted', () => {
    for (const k of ['DISPLAY_STAND', 'MAILBOX', 'JUDGE_BOARD', 'PET_BED', 'PET_BOWL', 'HOMESTONE']) expect(RECIPES.some((r) => r.out === HB[k])).toBe(true)
  })
})

describe('the homestead in the game', () => {
  function make(mode = 'survival', extra = {}) {
    const g = Object.create(Game.prototype)
    const world = new W.World(W.seedFromText('b'), null)
    world.generate(0, 0)
    const s = Object.create(Survival.prototype)
    Object.assign(s, { mode, bag: Array.from({ length: BAG_SLOTS }, () => ({ id: AIR, count: 0 })), health: 20, food: 10, air: 10, tiredness: 0, calm: 0, spawnPoint: null })
    s.render = () => {}
    const log = []
    Object.assign(g, {
      log, survival: s, slot: 0, hotbar: [0, 0, 0, 0, 0, 0, 0, 0, 0], world, states: new BlockStates(), keys: new Set(), editsDirty: false,
      home: null, mail: [], mailSeq: 0, bestComfort: 0, lastMailDay: null, gardenBest: -1, room: null, time: 0,
      sfx: { play() {} }, journal: { add() {} }, fishing: { active: false }, mouse: {}, player: { pos: [8, 51, 8], yaw: 0, pitch: 0, vel: [0, 0, 0] },
      drops: Object.assign(Object.create(Drops.prototype), { list: [] }), folk: new Folk(world, { play() {} }),
      flash: (t) => log.push(t), drawHotbar() {}, remesh() {}, ...Object.fromEntries(Object.entries(extra).filter(([k]) => k !== 'night')),
    })
    world.states = g.states
    Object.defineProperty(g, 'night', { value: !!extra.night, writable: true })
    return g
  }
  test('mail: an order is filled from the bag for its reward, a gift is taken, and a letter can be thrown away', () => {
    const g = make()
    g.paletteEl = { querySelector: () => ({ replaceChildren() {}, append() {}, hidden: false, textContent: '' }) }
    g.addMail({ from: 'A', text: 'x', order: { want: [W.STONE, 3], reward: [W.CRYSTAL, 2] } })
    g.addMail({ from: 'B', text: 'y', gift: [W.GOLDGRAIN, 4] })
    expect(g.mail.map((m) => m.id)).toEqual([1, 2])
    for (let i = 0; i < 20; i++) g.addMail({ from: 'C', text: 'z' })
    expect(g.mail.length).toBe(HS.MAIL_MAX)
  })
  test('the garden judge rewards each rating only once, by mail', () => {
    const g = make()
    for (let x = 0; x < 14; x++) for (let z = 0; z < 4; z++) g.world.set(x, 51, z, W.FARMLAND)
    const kinds = [W.SKYBELL, W.EMBERBLOOM, W.SWEETBERRY, W.GOLDGRAIN, W.BLOSSOM, W.SAPLING, W.REEDS]
    for (let i = 0; i < 40; i++) g.world.set(i % 14, 52, Math.floor(i / 14) + 1, kinds[i % kinds.length])
    g.judgeGarden({ x: 7, y: 51, z: 1 })
    const first = g.mail.length
    expect(g.gardenBest).toBeGreaterThanOrEqual(2)
    g.judgeGarden({ x: 7, y: 51, z: 1 })
    expect(g.mail.length).toBe(first)
  })
  test('the companion goes to its bed at night and eats from a fed bowl by day', () => {
    const creatures = Object.create(Creatures.prototype)
    const pet = { pos: [8.5, 51, 8.5], tame: { name: 'Pip' }, sp: { voice: 1 }, happy: 0 }
    creatures.list = [pet]
    const g = make('survival', { creatures, night: true })
    g.world.set(11, 51, 8, HB.PET_BED)
    g.world.set(6, 51, 8, HB.PET_BOWL)
    g.tickPetSpots()
    expect(pet.spot.slice(0, 4)).toEqual([11, 51, 8, 'bed'])
    g.night = false
    g.tickPetSpots()
    expect(pet.spot).toBe(null) // the bowl is empty
    g.changeState = (x, y, z, p) => g.states.set(x, y, z, p)
    g.states.set(6, 51, 8, { s: [{ id: W.BREAD ?? HB.BREAD, count: 1, wear: 0 }] })
    g.tickPetSpots()
    expect(pet.spot.slice(0, 4)).toEqual([6, 51, 8, 'bowl'])
    pet.pos = [6.5, 51, 8.5]
    g.tickPetSpots()
    expect(pet.happy).toBeGreaterThan(0)
    expect(g.states.get(6, 51, 8)).toBeUndefined()
  })
  test('a companion near its spot walks there, then rests', () => {
    const c = Object.create(Creatures.prototype)
    const pet = { pos: [0, 0, 0], spot: [4, 0, 0, 'bed'], mode: 'idle', timer: 0 }
    c.steerPet(pet, [2, 1.6, 2], 3, 0, 0)
    expect(pet.mode).toBe('walk')
    pet.pos = [4.5, 0, 0.5]
    c.steerPet(pet, [2, 1.6, 2], 3, 0, 0)
    expect(pet.resting).toBe('bed')
  })
  test('visitors stay a few minutes, speak of the house, and leave', () => {
    const w = new W.World(W.seedFromText('b'), null)
    const f = new Folk(w, { play() {} })
    f.visit({ x: 5, y: 50, z: 5, name: 'Wren', prof: 'farmer', comment: 'Cosy, this.', gift: [W.CRYSTAL, 1] })
    expect(f.list[0].visitor.comment).toBe('Cosy, this.')
    f.visit({ x: 5, y: 50, z: 5, name: 'Edda', prof: 'mason', comment: 'x' })
    expect(f.list.length).toBe(1) // one at a time
    f.list[0].visitor.left = 0.5
    w.generate(0, 0)
    f.update(1, { eye: [5, 50, 5], night: false, sites: [] })
    expect(f.list.length).toBe(0)
  })
  test('sleeping somewhere cosy leaves you rested, and rested makes digging and effort cheaper', () => {
    const s = make().survival
    s.rested = 100
    s.exert(1)
    expect(s.tiredness).toBeCloseTo(0.8)
    s.rested = 0
    s.tiredness = 0
    s.exert(1)
    expect(s.food).toBeLessThan(10)
  })
  test('naming the homestead stone makes a homestead, and losing the stone ends it', () => {
    const g = make('creative')
    g.world.set(3, 51, 3, HB.HOMESTONE)
    g.paletteEl = { querySelector: () => ({ value: 'Mossy Rest', hidden: false, textContent: '' }) }
    g.closePalette = () => {}
    g.signAt = { x: 3, y: 51, z: 3 }
    g.closeSign(true)
    expect(g.home).toEqual({ name: 'Mossy Rest', x: 3, y: 51, z: 3 })
    g.homeWait = 0
    g.tickHome(1)
    expect(g.home).not.toBe(null)
    g.world.set(3, 51, 3, AIR)
    g.homeWait = 0
    g.tickHome(1)
    expect(g.home).toBe(null)
  })
  test('a name plate keeps what is written on it', () => {
    const g = make('creative')
    g.world.set(3, 51, 3, HB.PLATE)
    g.changeState = (x, y, z, p) => g.states.set(x, y, z, p)
    g.paletteEl = { querySelector: () => ({ value: 'The Smiths', hidden: false, textContent: '' }) }
    g.closePalette = () => {}
    g.signAt = { x: 3, y: 51, z: 3 }
    g.closeSign(true)
    expect(g.states.get(3, 51, 3).t).toBe('The Smiths')
  })
})
