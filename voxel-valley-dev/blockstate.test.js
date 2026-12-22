// What one placed block remembers: facing, a small number, text, progress and contents. Saved with the
// world, kept in backups, and dropped when the block changes. Run from the repo root:
//   bun test ./voxel-valley-dev/blockstate.test.js
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const W = await load('world.js')
const S = await load('blockstate.js')
const backup = await load('backup.js')
const { STONE, PLANKS, CHEST, COAL, SAND } = W
const { BlockStates, loadStates, saveStates, facingFromYaw } = S

describe('facing from where you look', () => {
  // the game's forward vector is [-sin(yaw), -cos(yaw)]
  test.each([[0, 0], [-Math.PI / 2, 1], [Math.PI, 2], [Math.PI / 2, 3], [0.3, 0], [-0.3, 0], [-1.2, 1], [3.0, 2]])('yaw %f faces %i', (yaw, want) => {
    expect(facingFromYaw(yaw)).toBe(want)
  })

  test('the four facings point where their names say', () => {
    expect(S.FACING_VEC).toEqual([[0, -1], [1, 0], [0, 1], [-1, 0]])
    for (const yaw of [0.2, 1.4, 2.9, -1.7, 5]) {
      const f = facingFromYaw(yaw)
      const dot = -Math.sin(yaw) * S.FACING_VEC[f][0] + -Math.cos(yaw) * S.FACING_VEC[f][1]
      expect(dot).toBeGreaterThan(0.7)
    }
  })
})

describe('the store', () => {
  test('a block with no entry faces 0 and has no variant', () => {
    const s = new BlockStates()
    expect([s.facing(1, 2, 3), s.variant(1, 2, 3), s.get(1, 2, 3), s.size]).toEqual([0, 0, undefined, 0])
  })

  test('set keeps what is given, merges later changes and reports whether anything changed', () => {
    const s = new BlockStates()
    expect(s.set(1, 2, 3, { f: 2, v: 1 })).toBe(true)
    expect(s.set(1, 2, 3, { f: 2 })).toBe(false)
    expect(s.set(1, 2, 3, { t: 'hello' })).toBe(true)
    expect(s.get(1, 2, 3)).toEqual({ f: 2, v: 1, t: 'hello' })
    expect([s.facing(1, 2, 3), s.variant(1, 2, 3)]).toEqual([2, 1])
  })

  test('zero, empty and null values are removed, and an entry with nothing left goes away', () => {
    const s = new BlockStates()
    s.set(0, 0, 0, { f: 3, v: 5, t: 'x', p: 2 })
    s.set(0, 0, 0, { f: 0, v: null, t: '', p: 0 })
    expect(s.has(0, 0, 0)).toBe(false)
    expect(s.size).toBe(0)
  })

  test('values out of range are refused rather than stored', () => {
    const s = new BlockStates()
    s.set(0, 0, 0, { f: 7, v: 300, p: -4, t: 12, s: 'no' })
    expect(s.size).toBe(0)
    s.set(0, 0, 0, { p: NaN })
    s.set(0, 0, 0, { p: Infinity })
    expect(s.size).toBe(0)
  })

  test('text is cut to its limit', () => {
    const s = new BlockStates()
    s.set(0, 0, 0, { t: 'a'.repeat(500) })
    expect(s.get(0, 0, 0).t.length).toBe(S.TEXT_MAX)
  })

  test('contents keep their stacks and drop empty slots at the ends of a fully empty list', () => {
    const s = new BlockStates()
    s.set(0, 0, 0, { s: [{ id: STONE, count: 3, wear: 0 }, null, { id: COAL, count: 2 }] })
    expect(s.get(0, 0, 0).s[2]).toEqual({ id: COAL, count: 2, wear: 0 })
    s.set(0, 0, 0, { s: [null, null] })
    expect(s.size).toBe(0)
  })

  test('delete removes an entry', () => {
    const s = new BlockStates()
    s.set(4, 5, 6, { f: 1 })
    expect(s.delete(4, 5, 6)).toBe(true)
    expect(s.delete(4, 5, 6)).toBe(false)
  })
})

describe('saving and loading', () => {
  const full = () => {
    const s = new BlockStates()
    s.set(1, 20, -3, { f: 1 })
    s.set(2, 20, -3, { f: 3, v: 1 })
    s.set(-5, 30, 9, { t: 'Welcome home', p: 12.5 })
    s.set(7, 8, 9, { s: [{ id: PLANKS, count: 10, wear: 0 }, null, { id: SAND, count: 64, wear: 0 }] })
    return s
  }

  test('what is saved comes back the same', () => {
    const a = full()
    const b = loadStates(JSON.parse(JSON.stringify(saveStates(a))))
    expect(saveStates(b)).toEqual(saveStates(a))
    expect(b.facing(2, 20, -3)).toBe(3)
    expect(b.get(-5, 30, 9)).toEqual({ t: 'Welcome home', p: 12.5 })
    expect(b.get(7, 8, 9).s[2]).toEqual({ id: SAND, count: 64, wear: 0 })
  })

  test('the saved form is small: only the fields that are set, empty slots as null', () => {
    expect(saveStates(full())['7,8,9']).toEqual({ s: [[PLANKS, 10], null, [SAND, 64]] })
    expect(saveStates(full())['1,20,-3']).toEqual({ f: 1 })
  })

  test('nothing saved gives an empty store', () => {
    expect(loadStates(null).size).toBe(0)
    expect(loadStates(undefined).size).toBe(0)
    expect(loadStates({}).size).toBe(0)
  })

  const BAD = [
    ['a key that is not a position', { 'nope': { f: 1 } }],
    ['a facing past 3', { '0,0,0': { f: 4 } }],
    ['an unknown field', { '0,0,0': { f: 1, evil: 1 } }],
    ['text that is not text', { '0,0,0': { t: 5 } }],
    ['a negative progress', { '0,0,0': { p: -1 } }],
    ['contents that are not a list', { '0,0,0': { s: 'x' } }],
    ['a stack of a block that does not exist', { '0,0,0': { s: [[99999, 1]] } }],
    ['a stack too big for its slot', { '0,0,0': { s: [[STONE, 9999]] } }],
    ['too many slots', { '0,0,0': { s: Array(65).fill([STONE, 1]) } }],
    ['an entry that is a list', { '0,0,0': [1, 2] }],
  ]
  test.each(BAD)('%s is left out when loading, and refused for a backup', (_, raw) => {
    expect(loadStates(raw).size).toBe(0)
    expect(loadStates(raw, true)).toBe(null)
  })

  test('good entries survive next to bad ones', () => {
    const s = loadStates({ '1,1,1': { f: 2 }, '2,2,2': { f: 9 }, 'x': {} })
    expect(s.size).toBe(1)
    expect(s.facing(1, 1, 1)).toBe(2)
  })

  test('something that is not an object is refused for a backup', () => {
    expect(loadStates([1, 2], true)).toBe(null)
    expect(loadStates('x', true)).toBe(null)
    expect(loadStates([1, 2]).size).toBe(0)
  })
})

describe('the world', () => {
  const world = () => {
    const w = new W.World(W.seedFromText('mem'))
    w.generate(0, 0)
    w.states = new BlockStates()
    return w
  }

  test('changing a block to another kind drops what it remembered', () => {
    const w = world()
    w.set(3, 40, 3, PLANKS)
    w.states.set(3, 40, 3, { f: 2 })
    w.set(3, 40, 3, STONE)
    expect(w.states.has(3, 40, 3)).toBe(false)
  })

  test('placing the same block again keeps it', () => {
    const w = world()
    w.set(3, 40, 3, PLANKS)
    w.states.set(3, 40, 3, { f: 2 })
    expect(w.set(3, 40, 3, PLANKS)).toBe(null)
    expect(w.states.facing(3, 40, 3)).toBe(2)
  })

  test('touch marks the chunk and its neighbours to mesh again without changing any block', () => {
    const w = world()
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!w.getChunk(dx, dz)) w.generate(dx, dz)
    for (const c of w.chunks.values()) c.dirty = false
    const t = w.touch(3, 40, 3)
    expect(t.now).toBe(w.getChunk(0, 0))
    expect(t.now.dirty).toBe(true)
    expect(t.later.length).toBe(8)
    expect(w.touch(3, -1, 3)).toBe(null)
    expect(w.touch(500, 40, 500)).toBe(null)
  })

  test('a world with no store still works', () => {
    const w = new W.World(W.seedFromText('mem'))
    w.generate(0, 0)
    expect(w.set(3, 40, 3, PLANKS)).not.toBe(null)
  })
})

describe('backups', () => {
  const entry = { name: 'n', seed: 's', mode: 'survival', created: 1, played: 2 }
  const store = () => {
    const saved = { worlds: [{ id: 'w1', ...entry }] }
    return { saved, opts: { load: (k) => saved[k] ?? null, save: (k, v) => { saved[k] = v } } }
  }

  test('a backup carries what blocks remember and the import writes it back', () => {
    const { saved, opts } = store()
    const s = new BlockStates()
    s.set(1, 2, 3, { f: 2, t: 'hi' })
    saved['save.states.w1'] = saveStates(s)
    const out = backup.exportWorld('w1', opts)
    expect(out.error).toBeUndefined()
    const made = backup.importWorld(out.backup, opts)
    expect(saved[`save.states.${made.worldId}`]).toEqual({ '1,2,3': { f: 2, t: 'hi' } })
  })

  test('an old backup with no block memory still imports', () => {
    const { opts } = store()
    const text = JSON.stringify({ version: 1, entry, edits: {}, playerState: {}, containers: {} })
    expect(backup.importWorld(text, opts).error).toBeUndefined()
  })

  test('a backup with block memory that is not valid is refused', () => {
    const { opts } = store()
    const text = JSON.stringify({ version: 1, entry, edits: {}, playerState: {}, containers: {}, states: { '0,0,0': { f: 9 } } })
    expect(backup.importWorld(text, opts).error).toMatch(/block memory/)
  })
})
