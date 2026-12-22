// Recipe book lookups: groups, search, and what uses an item. Run: bun test ./voxel-valley-dev/recipebook.test.js
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const W = await load('world.js')
const R = await load('recipes.js')
const names = (id) => W.BLOCKS[id].name

describe('recipe book', () => {
  test('groups come out in order, once each', () => {
    const g = R.recipeGroups()
    expect(g.length).toBeGreaterThan(1)
    expect(new Set(g).size).toBe(g.length)
    expect(g).toContain('Building')
  })
  test('searching by what a recipe makes', () => {
    const found = R.searchRecipes({ query: 'ladder' }, names)
    expect(found.length).toBeGreaterThan(0)
    expect(found.every((r) => names(r.out).toLowerCase().includes('ladder'))).toBe(true)
    expect(R.searchRecipes({ query: '' }, names).length).toBe(R.RECIPES.length)
    expect(R.searchRecipes({ query: 'zzzz' }, names)).toEqual([])
  })
  test('what uses something', () => {
    const uses = R.usesOf(W.STICK)
    expect(uses.some((r) => r.out === W.LADDER)).toBe(true)
    expect(uses.every((r) => R.ingredientsOf(r).includes(W.STICK))).toBe(true)
    expect(R.searchRecipes({ query: 'stick', mode: 'uses' }, names).some((r) => r.out === W.LADDER)).toBe(true)
  })
  test('a group filter keeps only that group', () => {
    const only = R.searchRecipes({ group: 'Building' }, names)
    expect(only.length).toBeGreaterThan(0)
    expect(only.every((r) => r.group === 'Building')).toBe(true)
  })
  test('recipesFor finds how to make a thing', () => {
    expect(R.recipesFor(W.DOOR).length).toBe(1)
  })
})
