// Voxel Valley's workstations: what each one makes, how long it takes, and that they save and load.
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const W = await load('world.js')
const C = await load('containers.js')
const S = await load('stations.js')
const { Survival } = await load('survival.js')
const { HB } = W

const put = (c, i, id, count = 1, extra = {}) => { c.slots[i] = { id, count, wear: 0, ...extra } }
const station = (kind, ...stacks) => {
  const c = C.makeContainer(kind)
  stacks.forEach(([id, n, extra], i) => put(c, i, id, n, extra))
  return c
}
const out = (c) => c.slots[S.STATIONS[c.kind].ins]

describe('workstations', () => {
  test('every station is a block that opens, and none share a block', () => {
    const blocks = Object.values(S.STATIONS).map((s) => s.block)
    expect(new Set(blocks).size).toBe(blocks.length)
    for (const [kind, st] of Object.entries(S.STATIONS)) {
      expect(C.kindOf(st.block)).toBe(kind)
      expect(C.blockOf(kind)).toBe(st.block)
      expect(C.makeContainer(kind).slots.length).toBe(st.ins + 1)
    }
  })
  test('a loom weaves at once, and keeps going while it has cloth', () => {
    const c = station('loom', [W.FLUFF, 6])
    expect(C.tickStation(c, 0)).toBe(true)
    expect(out(c)).toMatchObject({ id: W.RUG_CREAM, count: 6 })
    expect(c.slots[0].count).toBe(0)
  })
  test('the loom makes banners from fluff and a stick, in either slot order', () => {
    const c = station('loom', [W.STICK, 1], [W.FLUFF, 2])
    C.tickStation(c, 0)
    expect(out(c)).toMatchObject({ id: HB.BANNER, count: 2 })
  })
  test('an oven takes ten seconds per batch and carries the remainder over', () => {
    const c = station('oven', [HB.FLOUR, 4])
    expect(C.tickStation(c, 6)).toBe(false)
    expect(out(c).count || 0).toBe(0)
    expect(C.tickStation(c, 5)).toBe(true)
    expect(out(c)).toMatchObject({ id: HB.BREAD, count: 2 })
    expect(c.slots[0].count).toBe(2)
    C.tickStation(c, 100)
    expect(out(c).count).toBe(4)
  })
  test('changing the ingredients starts the job over', () => {
    const c = station('barrel', [W.SWEETBERRY, 3])
    C.tickStation(c, 20)
    c.slots[0] = { id: W.GOURD, count: 2, wear: 0 }
    C.tickStation(c, 15)
    expect(out(c).count || 0).toBe(0)
    C.tickStation(c, 20)
    expect(out(c)).toMatchObject({ id: HB.CHEESE, count: 1 })
  })
  test('a full output slot of something else holds the job up', () => {
    const c = station('grindstone', [W.RUBBLE, 2])
    put(c, 1, W.STONE, 5)
    expect(C.tickStation(c, 0)).toBe(false)
    expect(c.slots[0].count).toBe(2)
  })
  test('an anvil mends a worn tool with the right material and keeps its charms', () => {
    const pick = W.TOOL_IDS[1][0]
    const c = station('anvil', [pick, 1, { wear: 30, extra: { charms: ['keen'] } }], [W.PLANKS, 2])
    c.slots[0].wear = 30
    C.tickStation(c, 0)
    expect(out(c)).toMatchObject({ id: pick, wear: 0, extra: { charms: ['keen'] } })
    expect(c.slots[1].count).toBe(1)
  })
  test('the wrong material does not mend, but a gem sets a charm', () => {
    const pick = W.TOOL_IDS[2][0]
    const bad = station('anvil', [pick, 1, { wear: 10 }], [W.PLANKS, 1])
    expect(C.tickStation(bad, 0)).toBe(false)
    const good = station('anvil', [pick, 1], [W.CRYSTAL, 1])
    C.tickStation(good, 0)
    expect(out(good).extra.charms).toEqual(['swift'])
  })
  test('a tool takes at most three charms, and not the same one twice', () => {
    const pick = W.TOOL_IDS[2][0]
    const twice = station('anvil', [pick, 1, { extra: { charms: ['swift'] } }], [W.CRYSTAL, 1])
    expect(C.tickStation(twice, 0)).toBe(false)
    const full = station('anvil', [pick, 1, { extra: { charms: ['swift', 'keen', 'sturdy'] } }], [W.EMBERHEART, 1])
    expect(C.tickStation(full, 0)).toBe(false)
  })
  test('a dye pot recolours a whole stack at once', () => {
    const c = station('dyepot', [W.WOOL_IDS[0], 20], [W.DYE_IDS[5], 12])
    C.tickStation(c, 0)
    expect(out(c)).toMatchObject({ id: W.WOOL_IDS[5], count: 12 })
    expect(c.slots[0].count).toBe(8)
    expect(c.slots[1].count).toBe(0)
  })
  test('a dye pot does nothing to a block that is not dyeable or already that colour', () => {
    expect(C.tickStation(station('dyepot', [W.STONE, 4], [W.DYE_IDS[5], 4]), 0)).toBe(false)
    expect(C.tickStation(station('dyepot', [W.WOOL_IDS[5], 4], [W.DYE_IDS[5], 4]), 0)).toBe(false)
  })
  test('an alchemy table makes bottles and then a healing draught', () => {
    const c = station('alchemy', [W.GLASS, 1])
    C.tickStation(c, 0)
    expect(out(c)).toMatchObject({ id: HB.BOTTLE, count: 3 })
    const d = station('alchemy', [HB.BOTTLE, 1], [W.SWEETBERRY, 2], [W.GLOWSHROOM, 1])
    C.tickStation(d, 5)
    expect(out(d).id).toBe(HB.POTION_HEAL)
  })
  test('the outputs of a station can be taken but nothing can be put there', () => {
    const c = C.makeContainer('loom')
    expect(C.accepts(c, 0, W.FLUFF)).toBe(true)
    expect(C.accepts(c, 2, W.FLUFF)).toBe(false)
  })
  test('a blast furnace smelts twice as fast as a furnace', () => {
    const f = C.makeContainer('furnace'), b = C.makeContainer('blast')
    for (const c of [f, b]) { put(c, 0, W.SAND, 8); put(c, 1, W.COAL, 1) }
    C.tickFurnace(f, 20); C.tickFurnace(b, 20)
    expect(f.slots[2].count).toBe(2)
    expect(b.slots[2].count).toBe(4)
  })
  test('stations save and load with their progress and contents', () => {
    const c = station('oven', [HB.FLOUR, 4])
    C.tickStation(c, 4)
    const map = new Map([['1,2,3', c]])
    const back = C.loadContainers(JSON.parse(JSON.stringify(C.saveContainers(map))))
    const r = back.get('1,2,3')
    expect(r.kind).toBe('oven')
    expect(r.slots[0].count).toBe(4)
    expect(r.progress).toBeCloseTo(4, 1)
    expect(C.loadContainers(C.saveContainers(map), true)).not.toBeNull()
  })
  test('a tool with charms survives a save', () => {
    const pick = W.TOOL_IDS[1][0]
    const c = station('anvil'); put(c, 2, pick, 1, { wear: 3, extra: { charms: ['keen'] } })
    const back = C.loadContainers(JSON.parse(JSON.stringify(C.saveContainers(new Map([['0,0,0', c]])))))
    expect(back.get('0,0,0').slots[2].extra.charms).toEqual(['keen'])
  })
})

describe('charms you carry', () => {
  const bag = (...ids) => {
    const s = Object.create(Survival.prototype)
    Object.assign(s, { bag: [...ids.map((id) => ({ id, count: 1, wear: 0 })), { id: W.AIR, count: 0 }] })
    return s
  }
  test('a ring or amulet works while it is in the bag, and only then', () => {
    expect(bag(HB.RING_CRYSTAL).charmed('breath')).toBe(true)
    expect(bag(HB.RING_CRYSTAL).charmed('hunger')).toBe(false)
    expect(bag(W.STONE).charmed('breath')).toBe(false)
  })
})

describe('finding recipes, pinning and luck', async () => {
  const R = await load('recipes.js')
  const X = await load('itemextra.js')
  test('a secret recipe does not work until it is known', () => {
    const r = R.RECIPES.find((x) => x.out === HB.ALCHEMY)
    const grid = R.layout(r, 3).reduce((g, [cell, opts]) => { g[cell] = opts[0]; return g }, Array(9).fill(W.AIR))
    expect(R.matchRecipe(grid, 3)).toBe(r) // no list of learned recipes: everything works
    expect(R.matchRecipe(grid, 3, new Set())).toBeNull()
    expect(R.matchRecipe(grid, 3, new Set([HB.ALCHEMY]))).toBe(r)
  })
  test('the book hides secret recipes until they are learned', () => {
    const names = (id) => W.BLOCKS[id].name
    const none = R.searchRecipes({ query: 'alchemy' }, names, new Set())
    expect(none.length).toBe(0)
    expect(R.searchRecipes({ query: 'alchemy' }, names, new Set([HB.ALCHEMY])).length).toBe(1)
    expect(R.searchRecipes({ query: 'alchemy' }, names).length).toBe(1)
  })
  test('every secret recipe really exists, and villagers teach only secret ones', async () => {
    for (const id of R.SECRET) expect(R.recipesFor(id).length).toBeGreaterThan(0)
    const { PROFESSIONS } = await load('folk.js')
    for (const p of Object.values(PROFESSIONS)) for (const t of p.teaches || []) expect(R.SECRET).toContain(t.id)
  })
  test('about one craft in ten is a masterwork: a tool with a charm, or an extra item', () => {
    expect(X.masterwork(true, 'Stone pick', 0.5)).toBeNull()
    const t = X.masterwork(true, 'Stone pick', 0.05)
    expect(t.extra.name).toBe('Fine stone pick')
    expect(t.extra.charms.length).toBe(1)
    expect(X.masterwork(false, 'Bread', 0.05)).toEqual({ bonus: 1 })
  })
  test('the recipe scroll is in the treasure table', async () => {
    const { rollLoot } = await load('survival.js')
    let seen = false
    for (let i = 0; i < 4000 && !seen; i++) seen = rollLoot().some(([id]) => id === HB.RECIPE_SCROLL)
    expect(seen).toBe(true)
  })
})

describe('salvage', () => {
  test('a grindstone takes old tools apart into their heads', () => {
    const pick = W.TOOL_IDS[2][0]
    const c = station('grindstone', [pick, 1, { wear: 5 }])
    C.tickStation(c, 0)
    expect(out(c).id).toBe(W.RUBBLE)
    expect(out(c).count).toBeGreaterThanOrEqual(1)
  })
})
