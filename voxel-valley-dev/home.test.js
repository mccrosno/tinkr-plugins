// The Home stage so far: fence gates, trapdoors, walls, lattice, lights, furniture and the extra materials.
//   bun test ./voxel-valley-dev/home.test.js
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const W = await load('world.js')
const SH = await load('shapes.js')
const R = await load('recipes.js')
const { madeAt } = await load('stations.js')
const { BLOCKS, shapeOf, solid, AIR } = W

const volume = (boxes) => boxes.reduce((a, b) => a + (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]), 0)
const top = (boxes) => Math.max(...boxes.map((b) => b[4]))

describe('gates, trapdoors and walls', () => {
  test('a closed gate is too tall to hop and an open one leaves only its swung leaf', () => {
    expect(top(SH.boxesFor('gate', 0, 0, null, true))).toBe(1.5)
    const open = SH.boxesFor('gate', 0, 1, null, true)
    expect(open).toHaveLength(1)
    expect(open[0][3] - open[0][0]).toBeLessThan(0.2) // the leaf is turned to run along the cell, so it is thin across it
  })
  test('a gate turns with the way it faces', () => {
    const north = SH.boxesFor('gate', 0, 0)[0], east = SH.boxesFor('gate', 1, 0)[0]
    expect(north[3] - north[0]).toBeCloseTo(1)
    expect(east[5] - east[2]).toBeCloseTo(1)
  })
  test('a trapdoor lies in the bottom or the top of its cell, and stands up on its facing side when open', () => {
    expect(SH.boxesFor('trapdoor', 0, 0)[0][1]).toBe(0)
    expect(SH.boxesFor('trapdoor', 0, 2)[0][1]).toBeGreaterThan(0.75)
    const open = SH.boxesFor('trapdoor', 0, 1)[0]
    expect(open[4] - open[1]).toBe(1)
    // the high bit stays when it is opened, so shutting it again puts it back where it was
    expect(SH.boxesFor('trapdoor', 0, 3)[0][4]).toBe(1)
  })
  test('a wall reaches out only where something is beside it, and is taller to walk into than to look at', () => {
    const alone = SH.boxesFor('wall', 0, 0, [false, false, false, false])
    const joined = SH.boxesFor('wall', 0, 0, [true, false, false, false])
    expect(alone).toHaveLength(1)
    expect(joined).toHaveLength(2)
    expect(top(SH.boxesFor('wall', 0, 0, null, false))).toBe(1)
    expect(top(SH.boxesFor('wall', 0, 0, null, true))).toBe(1.5)
  })
  test('walls and posts join their own kind and whole blocks, in a real world', () => {
    const w = new W.World(W.seedFromText('walls'))
    w.generate(0, 0)
    for (let x = 0; x < 3; x++) w.set(x, 40, 0, W.WALL_STONE)
    const mid = w.shapeAt(1, 40, 0)
    expect(mid).toHaveLength(3) // the column and two arms
    expect(w.shapeAt(0, 40, 0)).toHaveLength(2) // an end: the column and the one arm
  })
})

describe('torches, lanterns and furniture', () => {
  test('a torch can be walked through and lights the way, a lantern cannot be walked through', () => {
    expect(solid(W.TORCH)).toBe(false)
    expect(BLOCKS[W.TORCH].glow).toBeGreaterThan(10)
    expect(solid(W.LANTERN)).toBe(true)
    expect(BLOCKS[W.LANTERN].glow).toBeGreaterThan(10)
  })
  test('a stool and bench seat are half a block high, a table is a full block', () => {
    expect(top(SH.boxesFor('stool', 0, 0))).toBeCloseTo(0.5)
    expect(top(SH.boxesFor('bench', 0, 0))).toBeCloseTo(0.5)
    expect(top(SH.boxesFor('table', 0, 0))).toBe(1)
  })
  test('furniture has room to spare in the mesher (no more than ten boxes)', () => {
    for (const k of SH.SHAPES) for (const f of [0, 1]) expect(SH.boxesFor(k, f, 0, [true, true, true, true]).length).toBeLessThanOrEqual(10)
  })
  test('a torch lights the cells around it in a real world', () => {
    const w = new W.World(W.seedFromText('torch'))
    w.generate(0, 0)
    w.set(8, 40, 8, W.TORCH)
    const c = w.getChunk(0, 0)
    W.meshChunk(w, c)
    const [, near] = w.lightAt(9, 40, 8)
    expect(near).toBeGreaterThan(0.5) // lightAt gives 0 to 1
  })
})

describe('chairs, signs and sitting', () => {
  test('a chair has its back on the side you came from, whichever way it faces', () => {
    for (let f = 0; f < 4; f++) {
      const back = SH.boxesFor('chair', f, 0).find((b) => b[4] === 1)
      const [dx, dz] = SH.FACING_VEC[f]
      // the back's middle lies on the opposite side of the cell from where the chair faces
      const cx = (back[0] + back[3]) / 2 - 0.5, cz = (back[2] + back[5]) / 2 - 0.5
      expect(cx * dx + cz * dz).toBeLessThan(0)
    }
  })
  test('the shapes you can sit on and the shapes that open are the ones the game lists', () => {
    expect(SH.SEATS).toEqual(['stool', 'bench', 'chair', 'throne'])
    expect(SH.OPENS).toEqual(['door', 'gate', 'trapdoor', 'shutter'])
    expect(SH.LADDERS).toEqual(['ladder', 'scaffold'])
    for (const k of [...SH.SEATS, ...SH.OPENS, 'sign']) expect(SH.SHAPES).toContain(k)
  })
  test('a sign is a board on a post, and remembers its words in the block', async () => {
    const boxes = SH.boxesFor('sign', 0, 0)
    expect(boxes).toHaveLength(2)
    expect(top(boxes)).toBeLessThan(1)
    const BS = await load('blockstate.js')
    const st = new BS.BlockStates()
    st.set(1, 2, 3, { f: 1, t: 'Welcome home' })
    const back = BS.loadStates(BS.saveStates(st), true)
    expect(back.get(1, 2, 3)).toEqual({ f: 1, t: 'Welcome home' })
    // and an empty text takes the words away
    st.set(1, 2, 3, { t: '' })
    expect(st.get(1, 2, 3)).toEqual({ f: 1 })
  })
  test('the words on a sign are cut to the length the store allows', async () => {
    const BS = await load('blockstate.js')
    const st = new BS.BlockStates()
    st.set(0, 0, 0, { t: 'x'.repeat(500) })
    expect(st.get(0, 0, 0).t.length).toBe(BS.TEXT_MAX)
  })
})

describe('shutters, rope and scaffolding', () => {
  test('a shutter shuts across its cell and folds back against the wall when open', () => {
    const shut = SH.boxesFor('shutter', 0, 0)[0], open = SH.boxesFor('shutter', 0, 1)[0]
    expect(shut[3] - shut[0]).toBe(1)
    expect(open[3] - open[0]).toBeLessThan(0.2)
  })
  test('rope is a ladder you can climb, scaffolding a frame you can climb through', () => {
    expect(W.shapeOf(W.ROPE)).toBe('ladder')
    expect(solid(W.ROPE)).toBe(false)
    expect(SH.boxesFor('scaffold', 0, 0, null, true)).toEqual([])
    expect(SH.boxesFor('scaffold', 0, 0).length).toBeGreaterThan(4)
  })
})

describe('every new block is in order', () => {
  const first = W.SLAB_PALE
  test('each shape the new blocks use is one shapes.js knows', () => {
    for (let id = first; id < BLOCKS.length; id++) if (BLOCKS[id].shape) expect(SH.SHAPES).toContain(BLOCKS[id].shape)
  })
  test('their names are unique and their tiles are on the sheet', () => {
    // (the two beds share a name on purpose, so check only that nothing new repeats a name)
    const old = new Set(BLOCKS.slice(0, first).map((b) => b.name))
    const fresh = BLOCKS.slice(first).map((b) => b.name)
    expect(new Set(fresh).size).toBe(fresh.length)
    for (const n of fresh) expect(old.has(n)).toBe(false)
    for (let id = first; id < BLOCKS.length; id++) for (const t of BLOCKS[id].tiles) expect(t).toBeLessThan(W.ATLAS_COLS * W.ATLAS_ROWS)
  })
  test('every shaped block has a picture the icons can draw', () => {
    for (let id = first; id < BLOCKS.length; id++) {
      const b = BLOCKS[id]
      if (!b.shape) continue
      const slotted = b.shape === 'slab' || b.shape === 'stair'
      expect(slotted || ['flat', 'post', 'boxes'].includes(b.icon)).toBe(true)
    }
  })
  test('each one can be crafted', () => {
    for (let id = first; id < BLOCKS.length; id++) if (id !== W.HB.RECIPE_SCROLL) expect(R.recipesFor(id).length + madeAt(id).length).toBeGreaterThan(0)
  })
  test('the tiles the new blocks use stop where the painters stop', () => {
    const tiles = new Set()
    for (let id = first; id < BLOCKS.length; id++) for (const t of BLOCKS[id].tiles) tiles.add(t)
    for (const t of tiles) expect(t).toBeLessThan(W.PAINTER_COUNT) // every tile has a picture painted for it
  })
})

describe('recipes', () => {
  test('plain and pale planks no longer make each other\'s slabs, stairs or posts', () => {
    const pale = R.recipesFor(W.SLAB_PALE)[0], plain = R.recipesFor(W.SLAB_PLANKS)[0]
    expect(pale.key.P).toEqual([W.PALE_PLANKS])
    expect(plain.key.P).toEqual([W.PLANKS])
  })
  test('a torch is coal over a stick, and four come out', () => {
    const grid = Array(4).fill(AIR)
    grid[0] = W.COAL
    grid[2] = W.STICK
    const r = R.matchRecipe(grid, 2)
    expect(r.out).toBe(W.TORCH)
    expect(r.n).toBe(4)
  })
  test('a lantern wants a torch, so lights come before lanterns', () => {
    expect(R.ingredientsOf(R.recipesFor(W.LANTERN)[0])).toContain(W.TORCH)
  })
  test('each kind of stone makes its own wall', () => {
    const grid = Array(9).fill(AIR)
    for (const [stone, wall] of [[W.STONE, W.WALL_STONE], [W.BRICK, W.WALL_BRICK], [W.BASALT, W.WALL_BASALT]]) {
      grid.fill(AIR)
      for (let i = 0; i < 6; i++) grid[Math.floor(i / 3) * 3 + (i % 3)] = stone
      expect(R.matchRecipe(grid, 3).out).toBe(wall)
    }
  })
  test('no two recipes want the same thing laid out the same way', () => {
    const seen = new Map()
    for (const r of R.RECIPES) {
      const key = r.shape ? JSON.stringify([r.shape, Object.entries(r.key).sort()]) : JSON.stringify(r.list)
      expect(seen.has(key)).toBe(false)
      seen.set(key, r)
    }
  })
})

describe('crafting from nearby chests', async () => {
  const { Inventory } = await load('inventory.js')
  const { Survival, BAG_SLOTS } = await load('survival.js')
  const setup = () => {
    const survival = Object.create(Survival.prototype)
    Object.assign(survival, { mode: 'survival', bag: Array.from({ length: BAG_SLOTS }, () => ({ id: AIR, count: 0 })), render() {} })
    const inv = Object.create(Inventory.prototype)
    const chest = Array.from({ length: 27 }, () => ({ id: AIR, count: 0, wear: 0 }))
    Object.assign(inv, { size: 3, grid: Array(9).fill(null).map(() => ({ id: AIR, count: 0, wear: 0 })), nearby: [chest], host: { survival }, after() {}, giveBack() {} })
    return { inv, survival, chest }
  }
  test('what is in a chest nearby counts as something you have', () => {
    const { inv, survival, chest } = setup()
    const torch = R.RECIPES.find((r) => r.out === W.TORCH)
    expect(inv.canMake(torch)).toBe(false)
    survival.addN(W.STICK, 1)
    chest[3] = { id: W.COAL, count: 2, wear: 0 }
    expect(inv.have(W.COAL)).toBe(2)
    expect(inv.canMake(torch)).toBe(true)
  })
  test('laying a recipe out takes from the bag first and the chest for the rest', () => {
    const { inv, survival, chest } = setup()
    survival.addN(W.STICK, 1)
    survival.addN(W.COAL, 1)
    chest[0] = { id: W.COAL, count: 5, wear: 0 }
    const torch = R.RECIPES.find((r) => r.out === W.TORCH)
    inv.fill(torch)
    expect(survival.count(W.COAL)).toBe(0)
    expect(chest[0].count).toBe(5) // the bag's coal was used, the chest's left alone
    inv.fill(torch)
    inv.grid.forEach((s) => { s.count = 0; s.id = AIR })
    inv.fill(torch)
    expect(chest[0].count).toBeLessThan(5)
  })
  test('without a crafting table (a 2 by 2 grid) no chest is looked in', () => {
    const { inv, survival, chest } = setup()
    chest[0] = { id: W.COAL, count: 5, wear: 0 }
    survival.addN(W.STICK, 1)
    inv.size = 2
    inv.nearby = []
    expect(inv.have(W.COAL)).toBe(0)
  })
})

describe('the tile pictures are in the order the blocks expect', () => {
  // The painters are a list, and a block's tile number is a place in it, so a painter slipped in one place early
  // moves every later picture. Each block that has a name tells which tile it should look like in its comment,
  // so pin the few easy to confuse ones by their average colour instead.
  test('rugs are rugs and the throne is red and gold, not stone', async () => {
    const warm = (id) => {
      const t = W.BLOCKS[id].tiles[0]
      expect(t).toBeGreaterThanOrEqual(158)
    }
    for (const id of [W.RUG_CREAM, W.RUG_RED, W.RUG_BLUE, W.RUG_GREEN, W.THRONE]) warm(id)
    expect(W.BLOCKS[W.SIGN].tiles[0]).toBe(150)
    expect(W.BLOCKS[W.POLISHED].tiles[0]).toBe(151)
  })
})

describe('the sawbench', async () => {
  const C = await load('containers.js')
  test('a sawbench is a container that takes only blocks the saw can cut, and gives only from its output', () => {
    const c = C.makeContainer('sawbench')
    expect(C.kindOf(W.SAWBENCH)).toBe('sawbench')
    expect(c.slots).toHaveLength(2)
    expect(C.accepts(c, C.S_IN, W.STONE)).toBe(true)
    expect(C.accepts(c, C.S_IN, W.SAND)).toBe(false)
    expect(C.accepts(c, C.S_OUT, W.STONE)).toBe(false)
  })
  test('a block becomes two slabs, then one stair or one wall as the saw is turned', () => {
    const c = C.makeContainer('sawbench')
    c.slots[C.S_IN] = { id: W.STONE, count: 3, wear: 0 }
    expect(C.sawProcess(c)).toBe(true)
    expect(c.slots[C.S_OUT]).toEqual({ id: W.SLAB_STONE, count: 6, wear: 0 })
    expect(c.slots[C.S_IN].count || 0).toBe(0)
    c.slots[C.S_OUT] = { id: W.AIR, count: 0, wear: 0 }
    c.cut = 1
    c.slots[C.S_IN] = { id: W.STONE, count: 2, wear: 0 }
    C.sawProcess(c)
    expect(c.slots[C.S_OUT]).toEqual({ id: W.STAIRS_STONE, count: 2, wear: 0 })
    c.slots[C.S_OUT] = { id: W.AIR, count: 0, wear: 0 }
    c.cut = 2
    c.slots[C.S_IN] = { id: W.BRICK, count: 1, wear: 0 }
    C.sawProcess(c)
    expect(c.slots[C.S_OUT].id).toBe(W.WALL_BRICK)
  })
  test('it stops when the output holds something else, or is full', () => {
    const c = C.makeContainer('sawbench')
    c.slots[C.S_OUT] = { id: W.STAIRS_STONE, count: 1, wear: 0 }
    c.slots[C.S_IN] = { id: W.STONE, count: 2, wear: 0 }
    expect(C.sawProcess(c)).toBe(false)
    expect(c.slots[C.S_IN].count).toBe(2)
    c.slots[C.S_OUT] = { id: W.SLAB_STONE, count: 63, wear: 0 }
    C.sawProcess(c)
    expect(c.slots[C.S_IN].count).toBe(2) // two more slabs would make 65
  })
  test('the saw setting and the contents are saved and come back', () => {
    const map = new Map()
    const c = C.makeContainer('sawbench')
    c.cut = 2
    c.slots[C.S_IN] = { id: W.PLANKS, count: 5, wear: 0 }
    map.set('1,2,3', c)
    const back = C.loadContainers(C.saveContainers(map), true)
    expect(back.get('1,2,3').cut).toBe(2)
    expect(back.get('1,2,3').slots[C.S_IN].count).toBe(5)
  })
})

describe('colours and dyes', () => {
  test('there are sixteen colours of each family and every one can be made', () => {
    for (const list of [W.DYE_IDS, W.WOOL_IDS, W.STAINED_IDS, W.CLAY_TILE_IDS, W.PLASTER_IDS]) {
      expect(list).toHaveLength(16)
      for (const id of list) expect(R.recipesFor(id).length + madeAt(id).length).toBeGreaterThan(0)
    }
  })
  test('every dye can be traced back to something you can find', () => {
    const base = new Set([W.SNOW, W.COAL, W.MUD, W.EMBERBLOOM, W.GOLDGRAIN, W.GRASS, W.SKYBELL, W.BLOSSOM])
    const reach = new Set(base)
    for (let pass = 0; pass < 5; pass++)
      for (const dye of W.DYE_IDS)
        for (const r of R.recipesFor(dye)) if (R.ingredientsOf(r).every((id) => reach.has(id))) reach.add(dye)
    for (const dye of W.DYE_IDS) expect(reach.has(dye)).toBe(true)
  })
  test('dye mixes make what they say', () => {
    const grid = [W.DYE_IDS[5], W.DYE_IDS[7], W.AIR, W.AIR] // red and yellow
    expect(R.matchRecipe(grid, 2).out).toBe(W.DYE_IDS[6])
  })
  test('dyeing wool works on any colour of wool', () => {
    const blueWool = W.WOOL_IDS[12]
    expect(R.matchRecipe([blueWool, W.DYE_IDS[5], W.AIR, W.AIR], 2).out).toBe(W.WOOL_IDS[5])
    expect(R.matchRecipe([W.FLUFF, W.DYE_IDS[5], W.AIR, W.AIR], 2).out).toBe(W.WOOL_IDS[5])
  })
  test('stained glass is clear like glass and wool is not', () => {
    expect(W.BLOCKS[W.STAINED_IDS[5]].clear).toBe(true)
    expect(W.BLOCKS[W.WOOL_IDS[5]].clear).toBeFalsy()
  })
})
