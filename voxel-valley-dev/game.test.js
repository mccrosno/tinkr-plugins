// Voxel Valley's tests, for the parts that need no browser. Run from the repo root:
//   bun test ./voxel-valley-dev/
// The game's methods are called on stand-in objects, so nothing is drawn or played.
// To test another copy of the plugin, set VV_DIR to its folder.
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const W = await load('world.js')
const { Game } = await load('game.js')
const { Survival, rollLoot, BAG_SLOTS } = await load('survival.js')
const { RECIPES, matchRecipe, layout } = await load('recipes.js')
const { Inventory } = await load('inventory.js')
const { Drops } = await load('drops.js')
const { PROFESSIONS } = await load('folk.js')

const { AIR, STONE, SOIL, PLANKS, COT, BED_HEAD, CRAFT_TABLE, CAMPFIRE, VENISON, ROD, CRYSTAL, SAPLING, TIMBER, CS } = W

/** A bag and body without a page. */
function survival(mode = 'survival') {
  const s = Object.create(Survival.prototype)
  Object.assign(s, { mode, bag: Array.from({ length: BAG_SLOTS }, () => ({ id: AIR, count: 0 })), health: 20, food: 20, air: 10, tiredness: 0, calm: 0, spawnPoint: null })
  s.render = () => {}
  return s
}

/** A world made of only the cells you set. */
function cells(entries = []) {
  const map = new Map(entries.map(([x, y, z, id]) => [`${x},${y},${z}`, id]))
  return {
    map,
    get: (x, y, z) => map.get(`${x},${y},${z}`) ?? AIR,
    set: (x, y, z, id) => { map.set(`${x},${y},${z}`, id); return { now: {} } },
    getChunk: () => ({}),
  }
}

/** A Game with the screen, sound and input taken away. */
function game(extra = {}) {
  const g = Object.create(Game.prototype)
  const log = []
  Object.assign(g, {
    log, survival: survival(), slot: 0, hotbar: [STONE, SOIL, 0, 0, 0, 0, 0, 0, 0], world: cells(), beds: new Map(), cooking: [], saplings: new Map(), time: 0,
    particles: [], mouse: { left: false, right: false, repeat: 0 }, player: { pos: [0, 0, 0], yaw: 0, pitch: 0, vel: [0, 0, 0] },
    sfx: { play() {}, setRain() {}, tickBoss() {} }, journal: { add() {}, toast() {} }, fishing: { active: false },
    drops: Object.assign(Object.create(Drops.prototype), { list: [] }),
    warden: { hit: () => null }, crawlers: { hit: () => null }, folk: { hit: () => null }, wisps: { hit: () => null }, creatures: { hit: () => null },
    flash: (t) => log.push(t), drawHotbar() {}, remesh() {}, burstParticles() {},
  }, extra)
  return g
}

/** A game looking at one block. */
function aimingAt(id, held, extra) {
  const g = game(extra)
  g.world = cells([[0, 0, 0, id]])
  g.raycast = () => ({ x: 0, y: 0, z: 0, px: 0, py: 1, pz: 0, id })
  if (held) g.survival.bag[0] = { id: held, count: 3 }
  return g
}

describe('right click', () => {
  test('raw food on a campfire cooks instead of being eaten', () => {
    for (const food of [20, 5]) {
      const g = aimingAt(CAMPFIRE, VENISON)
      g.survival.food = food
      g.act('place')
      expect(g.cooking.length).toBe(1)
      expect(g.eating).toBeFalsy()
      expect(g.survival.bag[0].count).toBe(2)
    }
  })

  test('holding food does not block a bed or a crafting table', () => {
    let slept = 0, opened = 0
    const bed = aimingAt(COT, VENISON, { useCot: () => slept++ })
    bed.survival.food = 5
    bed.act('place')
    const table = aimingAt(CRAFT_TABLE, VENISON, { openInventory: () => opened++ })
    table.survival.food = 5
    table.act('place')
    expect([slept, opened]).toEqual([1, 1])
  })

  test('food is still eaten when aimed at an ordinary block', () => {
    const g = aimingAt(STONE, VENISON)
    g.survival.food = 5
    g.act('place')
    expect(g.eating).toBeTruthy()
  })
})

describe('middle click', () => {
  test('swaps a block from deep in the bag into the selected hotbar slot', () => {
    const g = aimingAt(STONE, PLANKS)
    g.survival.bag[20] = { id: STONE, count: 7 }
    g.act('pick')
    expect(g.slot).toBe(0)
    expect(g.survival.bag[0]).toEqual({ id: STONE, count: 7 })
    expect(g.survival.bag[20].id).toBe(PLANKS)
  })

  test('picking the head of a bed gives the bed', () => {
    const g = aimingAt(BED_HEAD)
    g.survival.mode = 'creative'
    g.act('pick')
    expect(g.hotbar[0]).toBe(COT)
  })
})

describe('beds', () => {
  // two beds side by side, pointing opposite ways
  const twoBeds = () => cells([[0, 1, 0, COT], [1, 1, 0, BED_HEAD], [0, 1, 1, BED_HEAD], [1, 1, 1, COT]])

  test('breaking one takes its own other half', () => {
    const g = game({ world: twoBeds() })
    g.beds.set('0,1,1', '1,1,1').set('1,1,1', '0,1,1')
    g.beds.set('0,1,0', '1,1,0').set('1,1,0', '0,1,0')
    g.breakBed({ x: 0, y: 1, z: 0 })
    expect(g.world.get(1, 1, 0)).toBe(AIR)
    expect(g.world.get(0, 1, 1)).toBe(BED_HEAD)
  })

  test('an unrecorded bed takes the half that nothing else claims', () => {
    // foot, head, foot, head in a row: the second head belongs to the second foot
    const g = game({ world: cells([[0, 1, 0, COT], [1, 1, 0, BED_HEAD], [2, 1, 0, COT], [3, 1, 0, BED_HEAD]]) })
    g.breakBed({ x: 1, y: 1, z: 0 })
    expect(g.world.get(0, 1, 0)).toBe(AIR)
    expect(g.world.get(2, 1, 0)).toBe(COT)
  })

  test('breaking your bed clears the wake-up point', () => {
    const g = game({ world: twoBeds() })
    g.survival.spawnPoint = [0.5, 2, 0.5]
    g.breakBed({ x: 0, y: 1, z: 0 })
    expect(g.survival.spawnPoint).toBe(null)
  })
})

describe('saving', () => {
  test('food on a fire survives a save and is not also a pickup', () => {
    const g = game({ world: cells([[0, 0, 0, CAMPFIRE]]) })
    g.layOnFire(0, 0, 0, 0.3, 0.3, VENISON, 3)
    expect(g.drops.state()).toEqual([])
    const again = game()
    again.restoreCooking([[0, 0, 0, 0.3, 0.3, VENISON, 3]])
    expect(again.cooking[0].t).toBe(3)
    expect(again.drops.list.length).toBe(1)
  })

  test('food waits while its land is not loaded', () => {
    const g = game()
    g.layOnFire(0, 0, 0, 0.3, 0.3, VENISON, 1)
    g.world.getChunk = () => null
    g.tickCooking(1)
    expect(g.cooking.length).toBe(1)
    expect(g.cooking[0].t).toBe(1)
  })

  test('air and tiredness do not carry into another world', () => {
    const s = survival()
    Object.assign(s, { air: 1, tiredness: 0.9, add: () => true })
    s.restore({ mode: 'survival', health: 7, food: 9 })
    expect([s.health, s.food, s.air, s.tiredness]).toEqual([7, 9, 10, 0])
  })

  test('closing the plugin hands back the crafting grid before saving', () => {
    const order = []
    const g = game({
      inv: { hide: () => order.push('hide') }, save: () => order.push('save'),
      ro: { disconnect() {} }, io: { disconnect() {} }, disposers: [], map: { dispose() {} }, root: { remove() {} }, canvas: {},
    })
    g.sfx.dispose = () => {}
    g.journal.dispose = () => {}
    globalThis.document ??= { pointerLockElement: undefined }
    g.dispose()
    expect(order).toEqual(['hide', 'save'])
  })

  test('world edits come back after saving', () => {
    const a = new W.World(W.seedFromText('valley'))
    a.generate(0, 0)
    a.set(1, 60, 1, PLANKS)
    const b = new W.World(W.seedFromText('valley'), a.serializeEdits())
    b.generate(0, 0)
    expect(b.get(1, 60, 1)).toBe(PLANKS)
  })
})

describe('saplings', () => {
  const grow = (extra) => {
    const world = cells([[0, 9, 0, STONE], [0, 10, 0, SAPLING], ...extra])
    Object.assign(world, { biomeAt: () => W.MEADOW })
    for (const f of ['roundTree']) world[f] = W.World.prototype[f]
    world.seed = 1
    const g = game({ world, time: 1000 })
    g.saplings.set('0,10,0', 0)
    g.growSaplings()
    return g
  }

  test('does not grow through a roof, and tries again later', () => {
    const g = grow([[0, 12, 0, PLANKS]])
    expect(g.world.get(0, 12, 0)).toBe(PLANKS)
    expect(g.world.get(0, 10, 0)).toBe(SAPLING)
    expect(g.saplings.has('0,10,0')).toBe(true)
  })

  test('grows with room and leaves the ground as it was', () => {
    const g = grow([])
    expect(g.world.get(0, 10, 0)).toBe(TIMBER)
    expect(g.world.get(0, 9, 0)).toBe(STONE)
    expect(g.saplings.size).toBe(0)
  })
})

describe('crafting, bag and drops', () => {
  test('every recipe matches its own layout', () => {
    for (const r of RECIPES) {
      const grid = Array(9).fill(AIR)
      for (const [cell, opts] of layout(r, 3)) grid[cell] = opts[0]
      expect(matchRecipe(grid, 3)?.out).toBe(r.out)
    }
  })

  test('the bag stacks to 64 and says when it is full', () => {
    const s = survival()
    expect(s.addN(STONE, 70)).toBe(70)
    expect([s.bag[0].count, s.bag[1].count]).toEqual([64, 6])
    for (const slot of s.bag) Object.assign(slot, { id: SOIL, count: 64 })
    expect(s.add(CRYSTAL)).toBe(false)
  })

  test('rewards that do not fit are dropped, not lost', () => {
    const g = game()
    for (const slot of g.survival.bag) Object.assign(slot, { id: SOIL, count: 64 })
    g.give([[CRYSTAL, 3]])
    expect(g.drops.list.reduce((n, d) => n + d.count, 0)).toBe(3)
  })

  test('the recipe book knows what you can make', () => {
    const inv = Object.create(Inventory.prototype)
    Object.assign(inv, { size: 3, grid: [], host: { survival: survival() } })
    const rod = RECIPES.find((r) => r.out === ROD)
    expect(inv.canMake(rod)).toBe(false)
    inv.host.survival.addN(W.STICK, 3)
    inv.host.survival.addN(W.REEDS, 2)
    expect(inv.canMake(rod)).toBe(true)
  })

  test('cache loot is made of real blocks', () => {
    for (let i = 0; i < 50; i++) for (const [id, n] of rollLoot()) { expect(W.BLOCKS[id]).toBeDefined(); expect(n).toBeGreaterThan(0) }
  })

  test('villagers describe recipes that exist', () => {
    const lines = Object.values(PROFESSIONS).flatMap((p) => p.lines).join(' ')
    expect(lines).not.toMatch(/Reeds and planks|silk binds/i)
  })

  test('the world generates the same ground for the same seed', () => {
    const make = () => { const w = new W.World(W.seedFromText('abc')); w.generate(2, -1); return w.getChunk(2, -1).data }
    const a = make()
    expect(a.length).toBe(CS * CS * W.H)
    expect(Buffer.from(a).equals(Buffer.from(make()))).toBe(true)
  })
})

describe('autosave', () => {
  const saver = (extra) => {
    let saves = 0
    const g = game({ inv: { holding: false }, playing: true, ...extra })
    g.save = () => saves++
    return { g, count: () => saves }
  }

  test('saves during play once the last save is old enough', () => {
    const recent = saver({ savedAt: performance.now() })
    recent.g.autosave()
    const old = saver({ savedAt: performance.now() - 16000 })
    old.g.autosave()
    expect([recent.count(), old.count()]).toEqual([0, 1])
  })

  test('saves every time while paused', () => {
    const s = saver({ playing: false, savedAt: performance.now() })
    s.g.autosave()
    expect(s.count()).toBe(1)
  })

  test('waits while a stack is out of the bag', () => {
    const s = saver({ inv: { holding: true }, savedAt: performance.now() - 16000 })
    s.g.autosave()
    expect(s.count()).toBe(0)
  })

  test('the inventory is holding something only with a stack on the cursor or in the grid', () => {
    const held = (state) => Object.assign(Object.create(Inventory.prototype), { open: true, grid: [], cursor: null }, state).holding
    const stack = { id: STONE, count: 1 }
    expect([held({}), held({ grid: [{ id: AIR, count: 0 }] }), held({ cursor: stack }), held({ grid: [stack] })]).toEqual([false, false, true, true])
  })
})

describe('item frames', async () => {
  const { BlockStates } = await load('blockstate.js')
  const frame = (held, mode) => {
    const g = aimingAt(W.FRAME, held)
    g.states = new BlockStates()
    g.changeState = (x, y, z, patch) => g.states.set(x, y, z, patch)
    g.editsDirty = false
    if (mode === 'creative') { g.survival.mode = 'creative'; g.hotbar[0] = held }
    return g
  }
  test('holding something and right-clicking puts one of it in the frame', () => {
    const g = frame(W.TORCH)
    g.act('place')
    expect(g.frameItem(0, 0, 0)).toBe(W.TORCH)
    expect(g.survival.bag[0].count).toBe(2)
  })
  test('a second thing swaps with the first, which goes back to your bag', () => {
    const g = frame(W.TORCH)
    g.act('place')
    g.survival.bag[1] = { id: W.LANTERN, count: 1 }
    g.slot = 1
    g.act('place')
    expect(g.frameItem(0, 0, 0)).toBe(W.LANTERN)
    expect(g.survival.count(W.TORCH)).toBe(3)
  })
  test('empty hands take the thing out', () => {
    const g = frame(W.TORCH)
    g.act('place')
    g.survival.bag[0] = { id: W.AIR, count: 0 }
    g.act('place')
    expect(g.frameItem(0, 0, 0)).toBe(W.AIR)
    expect(g.survival.count(W.TORCH)).toBe(1) // the two left in the bag were swapped for air in the test; the framed one came back
  })
  test('in Creative, holding what is already shown empties the frame', () => {
    const g = frame(W.TORCH, 'creative')
    g.act('place')
    expect(g.frameItem(0, 0, 0)).toBe(W.TORCH)
    g.act('place')
    expect(g.frameItem(0, 0, 0)).toBe(W.AIR)
  })
})

describe('Home decor: cloth, paintings, statues, holders', async () => {
  const { BlockStates } = await load('blockstate.js')
  const make = (id, held, extra = {}) => {
    const g = aimingAt(id, held)
    g.states = new BlockStates()
    g.changeState = (x, y, z, patch) => g.states.set(x, y, z, patch)
    g.flash = () => {}
    g.drawHotbar = () => {}
    g.journal = { seen: { critters: new Set(extra.met || []) } }
    return g
  }
  test('a banner cycles its pattern, and a dye colours it (using one up)', () => {
    const g = make(W.HB.BANNER)
    g.act('place')
    expect((g.states.variant(0, 0, 0) >> 4) & 3).toBe(1)
    g.survival.bag[0] = { id: W.DYE_IDS[5], count: 2 }
    g.act('place')
    expect(g.states.variant(0, 0, 0) & 15).toBe(5)
    expect(g.survival.bag[0].count).toBe(1)
  })
  test('a curtain steps through colours', () => {
    const g = make(W.HB.CURTAIN)
    g.act('place'); g.act('place')
    expect(g.states.variant(0, 0, 0) & 15).toBe(2)
  })
  test('a painting cycles through its four pictures and wraps', () => {
    const g = make(W.HB.PAINTING)
    for (let i = 0; i < 4; i++) g.act('place')
    expect(g.states.variant(0, 0, 0) & 3).toBe(0)
    g.act('place')
    expect(g.states.variant(0, 0, 0) & 3).toBe(1)
  })
  test('a statue shows the creatures you have met, one after another', () => {
    const g = make(W.HB.STATUE, null, { met: ['Wisp', 'Warden'] })
    g.act('place')
    expect(g.states.get(0, 0, 0).t).toBe('Statue of the Wisp')
    g.act('place')
    expect(g.states.get(0, 0, 0).t).toBe('Statue of the Warden')
    g.act('place')
    expect(g.states.get(0, 0, 0)?.t).toBeFalsy()
  })
  test('an aquarium takes only fish, a vivarium only living things', () => {
    const a = make(W.HB.AQUARIUM, W.TORCH)
    a.act('place')
    expect(a.frameItem(0, 0, 0)).toBe(W.AIR)
    const f = make(W.HB.AQUARIUM, W.TROUT)
    f.act('place')
    expect(f.frameItem(0, 0, 0)).toBe(W.TROUT)
    const v = make(W.HB.VIVARIUM, W.SKYBELL)
    v.act('place')
    expect(v.frameItem(0, 0, 0)).toBe(W.SKYBELL)
  })
  test('a name plate is written on like a sign', () => {
    let opened = null
    const g = make(W.HB.PLATE)
    g.openSign = (h) => { opened = h }
    g.act('place')
    expect(opened).toBeTruthy()
  })
})
