// What a tool can remember: a name and charms, kept through saving, dropping and containers.
//   bun test ./voxel-valley-dev/itemextra.test.js
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const W = await load('world.js')
const X = await load('itemextra.js')
const C = await load('containers.js')
const D = await load('drops.js')
const PICK = W.TOOL_IDS[1][0]

describe('cleaning extras', () => {
  test('keeps a good name and charms', () => {
    expect(X.cleanExtra({ name: 'Old Faithful', charms: ['swift', 'keen'] })).toEqual({ name: 'Old Faithful', charms: ['swift', 'keen'] })
  })
  test('drops anything odd', () => {
    expect(X.cleanExtra(null)).toBe(null)
    expect(X.cleanExtra('x')).toBe(null)
    expect(X.cleanExtra([])).toBe(null)
    expect(X.cleanExtra({ name: '   ' })).toBe(null)
    expect(X.cleanExtra({ name: 'a\u0000b\n' })).toEqual({ name: 'ab' })
    expect(X.cleanExtra({ name: 'x'.repeat(100) }).name.length).toBe(X.NAME_MAX)
    expect(X.cleanExtra({ charms: ['BAD', 'a', 'ok', 'ok', 5, 'one', 'two', 'three'] })).toEqual({ charms: ['ok', 'one', 'two'] })
  })
})

describe('saved slots', () => {
  test('a named tool survives a save and load', () => {
    const s = { id: PICK, count: 1, wear: 3, extra: { name: 'Digger' } }
    const back = C.loadSlot(JSON.parse(JSON.stringify(C.saveSlot(s))))
    expect(back).toEqual(s)
  })
  test('plain stacks save exactly as before', () => {
    expect(C.saveSlot({ id: W.STONE, count: 5, wear: 0 })).toEqual([W.STONE, 5])
    expect(C.saveSlot({ id: PICK, count: 1, wear: 2 })).toEqual([PICK, 1, 2])
  })
  test('extras on something that is not a lone tool are refused', () => {
    expect(C.loadSlot([W.STONE, 1, 0, { name: 'x' }])).toBe(null)
    expect(C.loadSlot([PICK, 1, 0, { name: '' }])).toBe(null)
  })
})

describe('drops', () => {
  test('a named tool keeps its name when dropped and saved', () => {
    const d = new D.Drops()
    d.spawn(PICK, 1, 1, 2, 3, null, 0.35, 4, { name: 'Digger' })
    const saved = JSON.parse(JSON.stringify(d.state()))
    const e = new D.Drops()
    e.restore(saved)
    expect(e.list[0].extra).toEqual({ name: 'Digger' })
    expect(e.list[0].wear).toBe(4)
  })
})
