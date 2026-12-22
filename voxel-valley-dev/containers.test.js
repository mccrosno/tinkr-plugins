// Chests, furnaces and coal: the pure rules in containers.js, the shared inventory screen's clicks,
// and the wiring on a stand-in Game (nothing is drawn). Run from the repo root:
//   bun test ./voxel-valley-dev/containers.test.js
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const W = await load('world.js')
const C = await load('containers.js')
const { Game } = await load('game.js')
const { Survival, BAG_SLOTS, HOTBAR_SLOTS, dropOf, canHarvest } = await load('survival.js')
const { RECIPES, matchRecipe, layout } = await load('recipes.js')
const { Inventory } = await load('inventory.js')
const { Drops } = await load('drops.js')
const backup = await load('backup.js')
const { BlockStates } = await load('blockstate.js')

const { AIR, STONE, SAND, GLASS, PLANKS, STICK, TIMBER, CHARWOOD, VENISON, ROAST, TROUT, GRILLED, CHEST, FURNACE, COAL, COAL_ORE, CRATE, SAPLING, TOOL_IDS, CS } = W
const { F_IN, F_FUEL, F_OUT, SMELT_TIME } = C
const PICK = TOOL_IDS[1][0]

globalThis.document ??= { pointerLockElement: undefined }

const stack = (id, count, wear = 0) => ({ id, count, wear })
const furnace = (input, fuel, out) => {
  const f = C.makeContainer('furnace')
  if (input) f.slots[F_IN] = stack(...input)
  if (fuel) f.slots[F_FUEL] = stack(...fuel)
  if (out) f.slots[F_OUT] = stack(...out)
  return f
}

/** Every item in some slot lists, by id (so moves can be checked for loss or duplication). */
function tally(...lists) {
  const t = {}
  for (const list of lists) for (const s of list) if (s && s.count && s.id) t[s.id] = (t[s.id] || 0) + s.count
  return t
}

describe('blocks, recipes and coal', () => {
  test('the new blocks come after the old ones and the old numbers are unchanged', () => {
    expect([CHEST, FURNACE, COAL_ORE, COAL]).toEqual([84, 85, 86, 87])
    expect(W.ROD).toBe(83)
    expect(W.BLOCKS.length).toBeGreaterThanOrEqual(88)
    expect(W.BLOCKS[COAL].item).toBe(true)
    for (const id of [CHEST, FURNACE, COAL_ORE]) expect(W.BLOCKS[id].item).toBeFalsy()
  })

  test('coal ore gives coal with any pick, and nothing by hand', () => {
    expect(dropOf(COAL_ORE)).toBe(COAL)
    for (let t = 1; t <= 4; t++) expect(canHarvest(COAL_ORE, W.BLOCKS[TOOL_IDS[t][0]].tool)).toBe(true)
    expect(canHarvest(COAL_ORE, null)).toBe(false)
    expect([dropOf(CHEST), dropOf(FURNACE)]).toEqual([CHEST, FURNACE])
  })

  test('coal ore lies underground in ordinary land', () => {
    const w = new W.World(W.seedFromText('valley'))
    let n = 0, top = 0
    for (let cx = 0; cx < 3; cx++) for (let cz = 0; cz < 3; cz++) {
      const { data } = w.generate(cx, cz)
      for (let i = 0; i < data.length; i++) if (data[i] === COAL_ORE) { n++; top = Math.max(top, Math.floor(i / (CS * CS))) }
    }
    expect(n).toBeGreaterThan(100)
    expect(top).toBeLessThan(44)
  })

  test('chest and furnace recipes are found, and the chest is not mistaken for a crate', () => {
    const grid = (shape, key) => shape.join('').split('').map((ch) => (ch === ' ' ? AIR : key[ch]))
    expect(matchRecipe(grid(['PPP', 'PSP', 'PPP'], { P: PLANKS, S: STICK }), 3)?.out).toBe(CHEST)
    expect(matchRecipe(grid(['PPP', 'P P', 'PPP'], { P: PLANKS }), 3)?.out).toBe(CRATE)
    expect(matchRecipe(grid(['RRR', 'R R', 'RRR'], { R: W.RUBBLE }), 3)?.out).toBe(FURNACE)
    expect(matchRecipe(grid(['RRR', 'R R', 'RRR'], { R: STONE }), 3)?.out).toBe(FURNACE)
    for (const out of [CHEST, FURNACE]) {
      const r = RECIPES.find((x) => x.out === out)
      const g = Array(9).fill(AIR)
      for (const [cell, opts] of layout(r, 3)) g[cell] = opts[0]
      expect(matchRecipe(g, 3)?.out).toBe(out)
    }
  })

  test('everything that smelts or burns is a real thing', () => {
    for (const [a, b] of Object.entries(C.SMELTS)) { expect(W.BLOCKS[+a]).toBeDefined(); expect(W.BLOCKS[b]).toBeDefined() }
    for (const [a, t] of Object.entries(C.FUELS)) { expect(W.BLOCKS[+a]).toBeDefined(); expect(t).toBeGreaterThan(0) }
    expect(C.FUELS[COAL]).toBeGreaterThan(C.FUELS[TIMBER])
    expect(C.FUELS[TIMBER]).toBeGreaterThan(C.FUELS[PLANKS])
    expect(C.FUELS[PLANKS]).toBeGreaterThan(C.FUELS[STICK])
  })
})

describe('furnace', () => {
  test('smelts one thing in SMELT_TIME, lighting one piece of fuel', () => {
    const f = furnace([VENISON, 2], [COAL, 3])
    expect(C.tickFurnace(f, SMELT_TIME - 0.5)).toBe(true) // the coal was lit
    expect(f.slots[F_OUT].count).toBe(0)
    expect(f.slots[F_FUEL].count).toBe(2)
    C.tickFurnace(f, 0.5)
    expect(f.slots[F_OUT]).toEqual(stack(ROAST, 1))
    expect(f.slots[F_IN].count).toBe(1)
    expect(f.progress).toBe(0)
  })

  test('nothing is saved up while idle', () => {
    const f = furnace(null, [COAL, 1])
    C.tickFurnace(f, 500)
    expect([f.burn, f.progress, f.slots[F_FUEL].count]).toEqual([0, 0, 1]) // not lit with nothing to smelt
    f.slots[F_IN] = stack(SAND, 1)
    C.tickFurnace(f, 1)
    expect(f.slots[F_OUT].count).toBe(0)
    expect(f.progress).toBeCloseTo(1)
  })

  test('without fuel nothing moves', () => {
    const f = furnace([SAND, 5])
    C.tickFurnace(f, 100)
    expect([f.progress, f.slots[F_OUT].count, f.slots[F_IN].count]).toEqual([0, 0, 5])
  })

  test('lit fuel burns out even when the input is taken away', () => {
    const f = furnace([SAND, 1], [PLANKS, 3])
    C.tickFurnace(f, 1)
    expect(f.burn).toBeCloseTo(C.FUELS[PLANKS] - 1)
    f.slots[F_IN] = stack(AIR, 0)
    C.tickFurnace(f, 1)
    expect(f.progress).toBe(0)
    C.tickFurnace(f, 100)
    expect(f.burn).toBe(0)
    expect(f.slots[F_FUEL].count).toBe(2) // no more fuel lit for nothing
  })

  test('swapping the input starts the new thing over', () => {
    const f = furnace([SAND, 1], [COAL, 1])
    C.tickFurnace(f, 6)
    f.slots[F_IN] = stack(VENISON, 1)
    C.tickFurnace(f, 6)
    expect(f.slots[F_OUT].count).toBe(0)
    C.tickFurnace(f, 4)
    expect(f.slots[F_OUT]).toEqual(stack(ROAST, 1))
  })

  test('stops when the output is full or holds something else', () => {
    for (const out of [[GLASS, 64], [ROAST, 1]]) {
      const f = furnace([SAND, 3], [COAL, 2], out)
      expect(C.canSmelt(f)).toBe(false)
      C.tickFurnace(f, 100)
      expect([f.slots[F_IN].count, f.slots[F_FUEL].count, f.slots[F_OUT].count]).toEqual([3, 2, out[1]])
    }
  })

  test('things that do not smelt just sit there', () => {
    const f = furnace([STONE, 3], [COAL, 2])
    C.tickFurnace(f, 100)
    expect([f.slots[F_IN].count, f.slots[F_FUEL].count, f.burn]).toEqual([3, 2, 0])
  })

  test('a long jump in time does all the work at once, using exactly the fuel it needs', () => {
    const f = furnace([SAND, 64], [COAL, 9])
    C.tickFurnace(f, 1e6)
    expect(f.slots[F_OUT]).toEqual(stack(GLASS, 64))
    expect(f.slots[F_IN].count).toBe(0)
    expect(f.slots[F_FUEL].count).toBe(1) // 64 × 10 s = 8 coal
    expect(f.burn).toBe(0)
  })

  test('one big tick ends the same as many small ones', () => {
    const make = () => furnace([TROUT, 20], [STICK, 30])
    const a = make(), b = make()
    C.tickFurnace(a, 137)
    for (let i = 0; i < 137 * 20; i++) C.tickFurnace(b, 0.05)
    expect(a.slots).toEqual(b.slots)
    expect(a.burn).toBeCloseTo(b.burn, 3)
    expect(a.progress).toBeCloseTo(b.progress, 3)
    expect(a.slots[F_OUT].id).toBe(GRILLED)
  })

  test('logs smelt to charwood', () => {
    const f = furnace([TIMBER, 1], [COAL, 1])
    C.tickFurnace(f, SMELT_TIME)
    expect(f.slots[F_OUT]).toEqual(stack(CHARWOOD, 1))
  })

  test('which slots take what', () => {
    const f = C.makeContainer('furnace'), ch = C.makeContainer('chest')
    expect(ch.slots.length).toBe(C.CHEST_SLOTS)
    expect(f.slots.length).toBe(3)
    expect(C.accepts(f, F_OUT, SAND)).toBe(false)
    expect(C.accepts(f, F_FUEL, SAND)).toBe(false)
    expect(C.accepts(f, F_FUEL, COAL)).toBe(true)
    expect(C.accepts(f, F_IN, STONE)).toBe(true)
    expect(C.accepts(ch, 5, PICK)).toBe(true)
  })

  test('the screen levels stay between 0 and 1', () => {
    const f = furnace([SAND, 1], [COAL, 1])
    C.tickFurnace(f, 5)
    const l = C.furnaceLevels(f)
    expect(l.fire).toBeCloseTo((80 - 5) / 80)
    expect(l.done).toBeCloseTo(0.5)
    expect(C.furnaceLevels(C.makeContainer('furnace'))).toEqual({ fire: 0, done: 0 })
  })
})

describe('saving containers', () => {
  test('round trip keeps contents, tool wear and furnace state; empty chests are not stored', () => {
    const m = new Map()
    const ch = C.makeContainer('chest')
    ch.slots[0] = stack(STONE, 40)
    ch.slots[26] = stack(PICK, 1, 7)
    const f = furnace([SAND, 3], [COAL, 2])
    C.tickFurnace(f, 4)
    m.set('1,20,-3', ch).set('-5,10,7', f).set('0,0,0', C.makeContainer('chest'))
    const saved = JSON.parse(JSON.stringify(C.saveContainers(m)))
    expect(Object.keys(saved).sort()).toEqual(['-5,10,7', '1,20,-3'])
    const back = C.loadContainers(saved)
    expect(back.get('1,20,-3').slots).toEqual(ch.slots)
    const g = back.get('-5,10,7')
    expect(g.slots).toEqual(f.slots)
    expect(g.progress).toBeCloseTo(4)
    expect(g.burn).toBeCloseTo(76)
    C.tickFurnace(g, 6) // carries on where it was
    expect(g.slots[F_OUT]).toEqual(stack(GLASS, 1))
  })

  test('bad saves are cleaned up, or refused outright when strict', () => {
    const good = { kind: 'chest', slots: Array(27).fill(null) }
    good.slots[0] = [STONE, 5]
    const cases = [
      { 'x,1,2': good }, // bad key
      { '1,2,3': { kind: 'barrel', slots: [] } },
      { '1,2,3': { kind: 'chest', slots: [[STONE, 5]] } }, // wrong size
      { '1,2,3': { ...good, slots: good.slots.map((s, i) => (i === 1 ? [999, 1] : s)) } }, // unknown block
      { '1,2,3': { ...good, slots: good.slots.map((s, i) => (i === 1 ? [STONE, 65] : s)) } }, // over a stack
      { '1,2,3': { ...good, slots: good.slots.map((s, i) => (i === 1 ? [STONE, 1.5] : s)) } },
      { '1,2,3': { ...good, slots: good.slots.map((s, i) => (i === 1 ? [PICK, 1, 9999] : s)) } }, // worn past breaking
      { '1,2,3': { ...good, slots: good.slots.map((s, i) => (i === 1 ? [STONE, 1, 3] : s)) } }, // wear on a block
      { '1,2,3': 'chest' },
      [good],
    ]
    for (const raw of cases) expect(C.loadContainers(raw, true)).toBe(null)
    // leniently, a bad slot is emptied and a bad entry skipped; the good slot survives
    expect(C.loadContainers(cases[3]).get('1,2,3').slots[0]).toEqual(stack(STONE, 5))
    expect(C.loadContainers(cases[0]).size).toBe(0)
    expect(C.loadContainers('nonsense').size).toBe(0)
    expect(C.loadContainers(null).size).toBe(0)
  })

  test('furnace numbers are kept in range', () => {
    const raw = { '0,5,0': { kind: 'furnace', slots: [null, null, null], burn: 1e9, burnMax: -3, progress: 50 } }
    const f = C.loadContainers(raw).get('0,5,0')
    expect([f.burn, f.burnMax]).toEqual([0, 0])
    expect(f.progress).toBeLessThan(SMELT_TIME)
  })

  test('takeAll empties a container and lists what was in it', () => {
    const f = furnace([SAND, 3], [COAL, 2], [GLASS, 4])
    f.burn = 5
    expect(C.takeAll(f)).toEqual([[SAND, 3, 0], [COAL, 2, 0], [GLASS, 4, 0]])
    expect(tally(f.slots)).toEqual({})
    expect(f.burn).toBe(0)
  })
})

// ---------- the inventory screen, without a page ----------

function survival() {
  const s = Object.create(Survival.prototype)
  Object.assign(s, { mode: 'survival', bag: Array.from({ length: BAG_SLOTS }, () => ({ id: AIR, count: 0, wear: 0 })), health: 20, food: 20 })
  s.render = () => {}
  return s
}

function screen(kind) {
  const inv = Object.create(Inventory.prototype)
  const dropped = []
  Object.assign(inv, {
    host: { survival: survival(), changed() {}, dropAtFeet: (id, n, wear) => dropped.push([id, n, wear]) },
    open: true, grid: [], cursor: null, hover: null, size: 0, container: kind ? C.makeContainer(kind) : null, dropped,
  })
  inv.render = () => {}
  inv.el = { hidden: false }
  return inv
}
const L = { button: 0 }, R = { button: 2 }, SHIFT = { button: 0, shiftKey: true }

describe('chest screen', () => {
  test('shift-click moves between the chest and the bag', () => {
    const inv = screen('chest')
    inv.bag[3] = stack(STONE, 20)
    inv.clickSlot(inv.bag, 3, SHIFT)
    expect(inv.box[0]).toEqual(stack(STONE, 20))
    expect(inv.bag[3].count).toBe(0)
    inv.clickSlot(inv.box, 0, SHIFT)
    expect(inv.bag[HOTBAR_SLOTS]).toEqual(stack(STONE, 20)) // into the bag above the hotbar first
    expect(inv.box[0].count).toBe(0)
  })

  test('shift-click into a full chest leaves things where they were', () => {
    const inv = screen('chest')
    for (let i = 0; i < 27; i++) inv.box[i] = stack(SAND, 64)
    inv.bag[0] = stack(STONE, 5)
    inv.clickSlot(inv.bag, 0, SHIFT)
    expect(inv.bag[0]).toEqual(stack(STONE, 5))
  })

  test('number keys swap a chest slot with the hotbar', () => {
    const inv = screen('chest')
    inv.box[4] = stack(SAND, 7)
    inv.bag[2] = stack(STONE, 1)
    inv.hover = { arr: inv.box, i: 4 }
    expect(inv.key({ code: 'Digit3' })).toBe(true)
    expect([inv.box[4], inv.bag[2]]).toEqual([stack(STONE, 1), stack(SAND, 7)])
  })

  test('closing hands back the cursor, dropping what does not fit', () => {
    const inv = screen('chest')
    inv.clickSlot(inv.box, 0, L) // nothing there
    inv.box[0] = stack(PICK, 1, 4)
    inv.clickSlot(inv.box, 0, L)
    for (const s of inv.bag) Object.assign(s, stack(SAND, 64))
    inv.hide()
    expect(inv.dropped).toEqual([[PICK, 1, 4]])
    expect(inv.container).toBe(null)
    expect(inv.open).toBe(false)
  })

  test('random clicking never makes or loses anything', () => {
    for (const kind of ['chest', 'furnace']) {
      const inv = screen(kind)
      let seed = 7
      const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
      const ids = [STONE, SAND, COAL, PLANKS, VENISON, PICK]
      for (let i = 0; i < 20; i++) { const id = ids[i % ids.length]; inv.bag[i] = stack(id, id === PICK ? 1 : 1 + ((i * 13) % 64), id === PICK ? 3 : 0) }
      inv.box[0] = stack(SAND, 10)
      const before = tally(inv.bag, inv.box)
      for (let n = 0; n < 4000; n++) {
        const arr = rnd() < 0.5 ? inv.box : inv.bag
        const i = Math.floor(rnd() * arr.length)
        const r = rnd()
        if (r < 0.1) { inv.hover = { arr, i }; inv.key({ code: `Digit${1 + Math.floor(rnd() * 9)}` }) }
        else inv.clickSlot(arr, i, r < 0.35 ? SHIFT : r < 0.7 ? L : R)
        expect(tally(inv.bag, inv.box, [inv.cursor])).toEqual(before)
      }
      const box = inv.box
      inv.hide()
      expect(tally(inv.bag, box, inv.dropped.map(([id, count]) => ({ id, count })))).toEqual(before)
    }
  })
})

describe('furnace screen', () => {
  test('shift-click sends things that smelt on top and fuel underneath', () => {
    const inv = screen('furnace')
    inv.bag[0] = stack(SAND, 10)
    inv.bag[1] = stack(COAL, 4)
    inv.bag[2] = stack(PLANKS, 6)
    inv.clickSlot(inv.bag, 0, SHIFT)
    inv.clickSlot(inv.bag, 1, SHIFT)
    expect(inv.box[F_IN]).toEqual(stack(SAND, 10))
    expect(inv.box[F_FUEL]).toEqual(stack(COAL, 4))
    // planks are only fuel, and the fuel slot holds coal: they move hotbar → bag as usual
    inv.clickSlot(inv.bag, 2, SHIFT)
    expect(inv.box[F_FUEL]).toEqual(stack(COAL, 4))
    expect(inv.bag[HOTBAR_SLOTS]).toEqual(stack(PLANKS, 6))
  })

  test('logs go on top when they can, else into the fire', () => {
    const inv = screen('furnace')
    inv.box[F_IN] = stack(SAND, 1)
    inv.bag[0] = stack(TIMBER, 3)
    inv.clickSlot(inv.bag, 0, SHIFT)
    expect(inv.box[F_FUEL]).toEqual(stack(TIMBER, 3))
  })

  test('the output only gives, and the fuel slot only takes fuel', () => {
    const inv = screen('furnace')
    inv.box[F_OUT] = stack(GLASS, 5)
    inv.cursor = stack(SAND, 3)
    inv.clickSlot(inv.box, F_OUT, L)
    inv.clickSlot(inv.box, F_FUEL, L)
    inv.clickSlot(inv.box, F_FUEL, R)
    expect([inv.box[F_OUT], inv.box[F_FUEL].count, inv.cursor]).toEqual([stack(GLASS, 5), 0, stack(SAND, 3)])
    // holding the same thing, a click adds the output to your hand
    inv.cursor = stack(GLASS, 62)
    inv.clickSlot(inv.box, F_OUT, L)
    expect([inv.cursor.count, inv.box[F_OUT].count]).toEqual([64, 3])
    // a number key can't put sand into the fire either, but can take the output out
    inv.cursor = null
    inv.bag[0] = stack(SAND, 2)
    inv.hover = { arr: inv.box, i: F_FUEL }
    inv.key({ code: 'Digit1' })
    expect(inv.box[F_FUEL].count).toBe(0)
    inv.bag[1] = stack(AIR, 0)
    inv.hover = { arr: inv.box, i: F_OUT }
    inv.key({ code: 'Digit2' })
    expect([inv.bag[1], inv.box[F_OUT].count]).toEqual([stack(GLASS, 3), 0])
    inv.cursor = stack(COAL, 2)
    inv.clickSlot(inv.box, F_FUEL, L)
    expect(inv.box[F_FUEL]).toEqual(stack(COAL, 2))
  })

  test('a live tick redraws only when the slots changed', () => {
    const inv = screen('furnace')
    let renders = 0, levels = 0
    inv.render = () => renders++
    inv.drawLevels = () => levels++
    inv.tick(false)
    inv.tick(true)
    expect([renders, levels]).toEqual([1, 1])
  })
})

// ---------- the game around them ----------

/** A world made of only the cells you set, with every chunk loaded unless told otherwise. */
function cells(entries = []) {
  const map = new Map(entries.map(([x, y, z, id]) => [`${x},${y},${z}`, id]))
  const w = {
    map, loaded: true,
    get: (x, y, z) => map.get(`${x},${y},${z}`) ?? AIR,
    set: (x, y, z, id) => { map.set(`${x},${y},${z}`, id); return { now: {} } },
    getChunk: () => (w.loaded ? {} : null),
  }
  return w
}

function game(extra = {}) {
  const g = Object.create(Game.prototype)
  const log = []
  const saved = {}
  Object.assign(g, {
    log, saved, survival: survival(), slot: 0, hotbar: [STONE, 0, 0, 0, 0, 0, 0, 0, 0], world: cells(), beds: new Map(), cooking: [], saplings: new Map(), time: 0,
    containers: new Map(), states: new BlockStates(), lastSavedStates: '{}', particles: [], mouse: { left: false, right: false, repeat: 0 }, keys: new Set(), player: { pos: [0, 0, 0], yaw: 0, pitch: 0, vel: [0, 0, 0], fly: false },
    sfx: { play() {} }, journal: { add() {}, toast() {}, state: () => ({}) }, fishing: { active: false },
    drops: Object.assign(Object.create(Drops.prototype), { list: [] }),
    warden: { hit: () => null, state: () => [] }, crawlers: { hit: () => null }, folk: { hit: () => null, state: {} }, wisps: { hit: () => null }, creatures: { hit: () => null, petState: () => null },
    weather: { state: () => ({}) }, root: { focus() {} }, canvas: {}, paletteEl: { hidden: true }, playing: true, paletteOpen: false, fallbackLook: true,
    opts: { save: (k, v) => { saved[k] = v }, load: (k) => saved[k] ?? null },
    flash: (t) => log.push(t), drawHotbar() {}, remesh() {}, burstParticles() {}, burstSmoke() {}, saveAtPause() {},
  }, extra)
  g.inv = screen(null)
  g.inv.host.survival = g.survival
  g.inv.open = false
  return g
}
const droppedTally = (g) => tally(g.drops.list)

describe('chests and furnaces in the game', () => {
  test('right-click opens a chest in Survival, and only says why in Creative', () => {
    const g = game({ world: cells([[0, 0, 0, CHEST]]) })
    g.raycast = () => ({ x: 0, y: 0, z: 0, px: 0, py: 1, pz: 0, id: CHEST })
    g.survival.bag[0] = stack(VENISON, 3) // holding food doesn't get in the way
    g.survival.food = 5
    g.act('place')
    expect(g.paletteOpen).toBe(true)
    expect(g.inv.open).toBe(true)
    expect(g.inv.container).toBe(g.containers.get('0,0,0'))
    expect(g.eating).toBeFalsy()
    const c = game({ world: cells([[0, 0, 0, FURNACE]]) })
    c.survival.mode = 'creative'
    c.raycast = () => ({ x: 0, y: 0, z: 0, px: 0, py: 1, pz: 0, id: FURNACE })
    c.act('place')
    expect(c.inv.open).toBe(false)
    expect(c.log[0]).toMatch(/furnace is for Survival/)
  })

  test('breaking a chest spills everything in it', () => {
    const g = game({ world: cells([[2, 5, 2, CHEST]]) })
    const c = g.containerAt(2, 5, 2)
    c.slots[0] = stack(STONE, 64)
    c.slots[1] = stack(PICK, 1, 9)
    c.slots[26] = stack(COAL, 3)
    g.dig({ x: 2, y: 5, z: 2, id: CHEST })
    expect(g.containers.size).toBe(0)
    expect(droppedTally(g)).toEqual({ [CHEST]: 1, [STONE]: 64, [PICK]: 1, [COAL]: 3 })
    expect(g.drops.list.find((d) => d.id === PICK).wear).toBe(9)
  })

  test('breaking it in Creative, or without a pick, still spills it', () => {
    const g = game({ world: cells([[0, 0, 0, FURNACE]]) })
    g.survival.mode = 'creative'
    g.containerAt(0, 0, 0).slots[F_OUT] = stack(GLASS, 5)
    g.dig({ x: 0, y: 0, z: 0, id: FURNACE })
    expect(droppedTally(g)).toEqual({ [GLASS]: 5 })
    const h = game({ world: cells([[0, 0, 0, FURNACE]]) })
    h.containerAt(0, 0, 0).slots[F_IN] = stack(SAND, 5)
    h.dig({ x: 0, y: 0, z: 0, id: FURNACE }, false)
    expect(droppedTally(h)).toEqual({ [SAND]: 5 })
  })

  test('a block overwritten by anything else (a tree, say) spills its container', () => {
    const g = game({ world: cells([[0, 1, 0, CHEST]]) })
    g.containerAt(0, 1, 0).slots[3] = stack(SAND, 9)
    g.world.set(0, 1, 0, TIMBER)
    g.tickContainers(0.05)
    expect(g.containers.size).toBe(0)
    expect(droppedTally(g)).toEqual({ [SAND]: 9 })
  })

  test('a container in land that is not loaded is left alone, and its furnace waits', () => {
    const g = game({ world: cells([[0, 1, 0, FURNACE]]) })
    const f = g.containerAt(0, 1, 0)
    f.slots[F_IN] = stack(SAND, 2)
    f.slots[F_FUEL] = stack(COAL, 1)
    g.world.loaded = false
    for (let i = 0; i < 400; i++) g.tickContainers(0.05)
    expect(g.containers.size).toBe(1)
    expect(f.slots[F_OUT].count).toBe(0)
    g.world.loaded = true
    for (let i = 0; i < 400; i++) g.tickContainers(0.05)
    expect(f.slots[F_OUT]).toEqual(stack(GLASS, 2))
  })

  test('a furnace works with its screen closed, and an open screen is told every frame', () => {
    const g = game({ world: cells([[0, 1, 0, FURNACE]]) })
    const f = g.containerAt(0, 1, 0)
    f.slots[F_IN] = stack(SAND, 1)
    f.slots[F_FUEL] = stack(COAL, 1)
    for (let i = 0; i < 100; i++) g.tickContainers(0.05)
    expect(f.progress).toBeCloseTo(5)
    const ticks = []
    g.openContainer(0, 1, 0)
    g.inv.tick = (changed) => ticks.push(changed)
    for (let i = 0; i < 100; i++) g.tickContainers(0.05)
    expect(ticks.length).toBe(100)
    expect(ticks.filter(Boolean).length).toBe(1) // the glass came out
    expect(f.slots[F_OUT]).toEqual(stack(GLASS, 1))
  })

  test('if its block goes while the screen is open, the screen closes and your hand goes back to your bag', () => {
    const g = game({ world: cells([[0, 1, 0, CHEST]]) })
    g.openContainer(0, 1, 0)
    g.inv.box[0] = stack(SAND, 10)
    g.inv.clickSlot(g.inv.box, 0, R) // half in hand
    g.world.set(0, 1, 0, AIR)
    g.tickContainers(0.05)
    expect([g.inv.open, g.paletteOpen]).toEqual([false, false])
    expect(g.survival.count(SAND)).toBe(5)
    expect(droppedTally(g)).toEqual({ [SAND]: 5 })
  })

  test('a container of the wrong kind for its block is spilled, not reused', () => {
    const g = game({ world: cells([[0, 1, 0, FURNACE]]) })
    const old = C.makeContainer('chest')
    old.slots[0] = stack(STONE, 3)
    g.containers.set('0,1,0', old)
    expect(g.containerAt(0, 1, 0).kind).toBe('furnace')
    expect(droppedTally(g)).toEqual({ [STONE]: 3 })
  })

  test('contents are saved with the world and only rewritten when they change', () => {
    const g = game({ world: Object.assign(cells([[0, 1, 0, CHEST]]), { serializeEdits: () => ({}) }), editsDirty: false, seedText: 'w1', lastSavedContainers: '{}' })
    g.containerAt(0, 1, 0).slots[0] = stack(STONE, 3)
    g.save()
    expect(C.loadContainers(g.saved['save.containers.w1']).get('0,1,0').slots[0]).toEqual(stack(STONE, 3))
    let writes = 0
    const before = g.opts.save
    g.opts.save = (k, v) => { if (k.startsWith('save.containers')) writes++; before(k, v) }
    g.save()
    expect(writes).toBe(0)
  })

  test('resetting or deleting a world clears its containers', () => {
    const g = game({ worldId: 'cur', worlds: [{ id: 'cur' }, { id: 'a' }, { id: 'b' }], saveWorldList() {} })
    g.saved['save.containers.a'] = { x: 1 }
    g.saved['save.containers.b'] = { x: 1 }
    g.resetWorld('a')
    g.deleteWorld('b')
    expect('save.containers.a' in g.saved && g.saved['save.containers.a']).toBe(null)
    expect(g.saved['save.containers.b']).toBe(null)
  })

  test('switching worlds hands back the cursor before saving', () => {
    const order = []
    const g = game({ worldId: 'a', save: () => order.push('save'), loadWorld: () => order.push('load') })
    g.inv.hide = () => order.push('hide')
    g.switchWorld('b')
    expect(order).toEqual(['hide', 'save', 'load'])
  })
})

describe('backups with containers', () => {
  const entry = { id: 'w1', name: 'World 1', seed: 'seed', mode: 'survival', created: 1, played: 2 }
  const chest = () => { const s = Array(27).fill(null); s[0] = [STONE, 12]; s[1] = [PICK, 1, 5]; return { '3,20,-4': { kind: 'chest', slots: s } } }

  test('export carries the containers and import restores them under the new world', () => {
    const store = { worlds: [entry], 'save.edits.w1': {}, 'save.player.w1': { a: 1 }, 'save.containers.w1': chest() }
    const out = backup.exportWorld('w1', { load: (k) => store[k] ?? null })
    expect(JSON.parse(out.backup).containers).toEqual(chest())
    const saved = {}
    const r = backup.importWorld(out.backup, { load: (k) => (k === 'worlds' ? [entry] : null), save: (k, v) => { saved[k] = v } })
    expect(r.error).toBeUndefined()
    expect(saved[`save.containers.${r.worldId}`]).toEqual(chest())
  })

  test('a backup from before containers still imports, with none', () => {
    const text = JSON.stringify({ version: 1, entry, edits: {}, playerState: { a: 1 } })
    const parsed = backup.deserializeBackup(text)
    expect(parsed.error).toBeNull()
    expect(parsed.containers).toEqual({})
    const saved = {}
    const r = backup.importWorld(text, { load: () => [], save: (k, v) => { saved[k] = v } })
    expect(r.error).toBeUndefined()
    expect(Object.keys(saved).some((k) => k.startsWith('save.containers'))).toBe(false)
  })

  test('broken containers in a backup are refused', () => {
    for (const containers of [[1], { '1,2,3': { kind: 'chest', slots: [] } }, { '1,2,3': { kind: 'chest', slots: Array(27).fill([STONE, 999]) } }]) {
      const r = backup.deserializeBackup(JSON.stringify({ version: 1, entry, edits: {}, playerState: {}, containers }))
      expect(r.error).toBeTruthy()
    }
  })

  test('export tidies a damaged save rather than producing a backup that will not import', () => {
    const bad = { ...chest(), 'oops': 5 }
    const out = backup.exportWorld('w1', { load: (k) => (k === 'worlds' ? [entry] : k === 'save.containers.w1' ? bad : null) })
    expect(backup.deserializeBackup(out.backup).containers).toEqual(chest())
  })
})
