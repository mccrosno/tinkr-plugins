// Generation, lighting, meshing and the map tiles must give exactly the recorded bytes.
// If a change to world.js is meant to change them, re-record: bun voxel-valley-dev/mesh-hash.js record
import { test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { fingerprint } from './mesh-hash.js'

test('chunks, light and meshes match mesh-baseline.json byte for byte', async () => {
  const base = JSON.parse(readFileSync(new URL('./mesh-baseline.json', import.meta.url), 'utf8'))
  const now = await fingerprint()
  const differ = Object.keys(base).filter((k) => base[k] !== now[k])
  expect(Object.keys(now).length).toBe(Object.keys(base).length)
  expect(differ).toEqual([])
}, 30000)
