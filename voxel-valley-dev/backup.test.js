// Tests for world backup/export/import functionality.
import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = resolve(process.env.VV_DIR || `${import.meta.dir}/../voxel-valley`)
const load = (file) => import(pathToFileURL(`${DIR}/${file}`).href)
const backup = await load('backup.js')

describe('backup', () => {
  test('createBackup creates a valid backup object', () => {
    const entry = { name: 'Test', seed: 'seed', mode: 'survival', created: 123, played: 456 }
    const edits = { 'chunk,0': [0, 1, 2, 3] }
    const playerState = { health: 20 }
    const b = backup.createBackup(entry, edits, playerState)
    expect(b.version).toBe(1)
    expect(b.entry).toEqual(entry)
    expect(b.edits).toEqual(edits)
    expect(b.playerState).toEqual(playerState)
  })

  test('serializeBackup and deserializeBackup round-trip', () => {
    const entry = { name: 'Test', seed: 'seed', mode: 'survival', created: 123, played: 456 }
    const edits = { 'chunk,0': [0, 1, 2, 3] }
    const playerState = { weather: { rain: 0 }, survival: { mode: 'survival' } }
    const b = backup.createBackup(entry, edits, playerState)
    const json = backup.serializeBackup(b)
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeNull()
    expect(result.version).toBe(1)
    expect(result.entry.name).toBe('Test')
    expect(result.entry.seed).toBe('seed')
    expect(result.entry.mode).toBe('survival')
    expect(result.edits['chunk,0']).toEqual([0, 1, 2, 3])
  })

  test('deserializeBackup rejects invalid version', () => {
    const json = JSON.stringify({ version: 2, entry: {} })
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects non-object', () => {
    const json = JSON.stringify([1, 2, 3])
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects invalid entry (missing fields)', () => {
    const json = JSON.stringify({ version: 1, entry: { name: 'Test' } })
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects invalid entry (bad mode)', () => {
    const json = JSON.stringify({
      version: 1,
      entry: { id: '1', name: 'Test', seed: 'seed', mode: 'invalid', created: 123, played: 456 },
    })
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects invalid edits (not an object)', () => {
    const json = JSON.stringify({
      version: 1,
      entry: { id: '1', name: 'Test', seed: 'seed', mode: 'survival', created: 123, played: 456 },
      edits: [1, 2, 3],
    })
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects invalid edits (non-array values)', () => {
    const json = JSON.stringify({
      version: 1,
      entry: { id: '1', name: 'Test', seed: 'seed', mode: 'survival', created: 123, played: 456 },
      edits: { 'chunk,0': 'not-an-array' },
    })
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects edits with odd-length arrays', () => {
    const json = JSON.stringify({
      version: 1,
      entry: { id: '1', name: 'Test', seed: 'seed', mode: 'survival', created: 123, played: 456 },
      edits: { 'chunk,0': [0, 1, 2] },
    })
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects edits with non-finite values', () => {
    const json = JSON.stringify({
      version: 1,
      entry: { id: '1', name: 'Test', seed: 'seed', mode: 'survival', created: 123, played: 456 },
      edits: { 'chunk,0': [0, 1, 2, 'bad'] },
    })
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects oversized edits arrays', () => {
    const json = JSON.stringify({
      version: 1,
      entry: { id: '1', name: 'Test', seed: 'seed', mode: 'survival', created: 123, played: 456 },
      edits: { 'chunk,0': Array(100001).fill(0) },
    })
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects oversized strings', () => {
    const json = JSON.stringify({
      version: 1,
      entry: { id: 'x'.repeat(101), name: 'Test', seed: 'seed', mode: 'survival', created: 123, played: 456 },
    })
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects oversized total text', () => {
    const huge = 'x'.repeat(10000001)
    const result = backup.deserializeBackup(huge)
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects invalid JSON', () => {
    const result = backup.deserializeBackup('not json {')
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects invalid playerState (not object)', () => {
    const json = JSON.stringify({
      version: 1,
      entry: { id: '1', name: 'Test', seed: 'seed', mode: 'survival', created: 123, played: 456 },
      edits: {},
      playerState: [1, 2, 3],
    })
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeTruthy()
  })

  test('deserializeBackup rejects oversized playerState', () => {
    const huge = Object.create(null)
    huge.data = 'x'.repeat(1000001)
    const json = JSON.stringify({
      version: 1,
      entry: { id: '1', name: 'Test', seed: 'seed', mode: 'survival', created: 123, played: 456 },
      edits: {},
      playerState: huge,
    })
    const result = backup.deserializeBackup(json)
    expect(result.error).toBeTruthy()
  })

  test('exportWorld exports a world to backup string', () => {
    const opts = {
      load: (key) => {
        if (key === 'worlds') return [{ id: 'w1', name: 'World 1', seed: 'seed', mode: 'survival', created: 123, played: 456 }]
        if (key === 'save.edits.w1') return { 'chunk,0': [0, 1, 2, 3] }
        if (key === 'save.player.w1') return { weather: { rain: 0 }, survival: { mode: 'survival' } }
        return null
      },
    }
    const result = backup.exportWorld('w1', opts)
    expect(result.backup).toBeTruthy()
    expect(result.error).toBeUndefined()
    const parsed = backup.deserializeBackup(result.backup)
    expect(parsed.error).toBeNull()
    expect(parsed.entry.name).toBe('World 1')
    expect(parsed.entry.seed).toBe('seed')
    expect(parsed.entry.mode).toBe('survival')
  })

  test('exportWorld returns error if world not found', () => {
    const opts = {
      load: (key) => {
        if (key === 'worlds') return [{ id: 'w1', name: 'World 1', seed: 'seed', mode: 'survival', created: 123, played: 456 }]
        return null
      },
    }
    const result = backup.exportWorld('w999', opts)
    expect(result.error).toBeTruthy()
  })

  test('exportWorld returns error if no worlds', () => {
    const opts = {
      load: (key) => null,
    }
    const result = backup.exportWorld('w1', opts)
    expect(result.error).toBeTruthy()
  })

  test('importWorld creates a new world with unique ID', () => {
    const backupText = JSON.stringify({
      version: 1,
      entry: { id: 'old-id', name: 'Imported', seed: 'seed', mode: 'creative', created: 123, played: 456 },
      edits: { 'chunk,0': [0, 1, 2, 3] },
      playerState: {},
    })
    const opts = {
      load: (key) => {
        if (key === 'worlds') return [{ id: 'w1', name: 'World 1', seed: 'seed', mode: 'survival', created: 123, played: 456 }]
        return null
      },
      save: () => {},
    }
    const result = backup.importWorld(backupText, opts)
    expect(result.error).toBeUndefined()
    expect(result.worldId).toBeTruthy()
    expect(result.worldId).not.toBe('old-id')
    expect(result.worldId).not.toBe('w1')
  })

  test('importWorld adds world to worlds list', () => {
    const backupText = JSON.stringify({
      version: 1,
      entry: { id: 'old', name: 'Imported', seed: 'seed', mode: 'survival', created: 123, played: 456 },
      edits: {},
      playerState: {},
    })
    let savedWorlds = null
    const opts = {
      load: (key) => {
        if (key === 'worlds') return [{ id: 'w1', name: 'World 1', seed: 'seed', mode: 'survival', created: 123, played: 456 }]
        return null
      },
      save: (key, value) => {
        if (key === 'worlds') savedWorlds = value
      },
    }
    const result = backup.importWorld(backupText, opts)
    expect(result.error).toBeUndefined()
    expect(savedWorlds).toBeTruthy()
    expect(savedWorlds.length).toBe(2)
    expect(savedWorlds.some((w) => w.id === result.worldId)).toBe(true)
    expect(savedWorlds.some((w) => w.name === 'Imported')).toBe(true)
  })

  test('importWorld rejects invalid backup text', () => {
    const opts = {
      load: (key) => {
        if (key === 'worlds') return []
        return null
      },
      save: () => {},
    }
    const result = backup.importWorld('not json', opts)
    expect(result.error).toBeTruthy()
  })

  test('importWorld handles missing entry.name gracefully', () => {
    const backupText = JSON.stringify({
      version: 1,
      entry: { id: 'old', name: '', seed: 'seed', mode: 'survival', created: 123, played: 456 },
      edits: {},
      playerState: {},
    })
    let savedWorlds = null
    const opts = {
      load: (key) => (key === 'worlds' ? [] : null),
      save: (key, value) => {
        if (key === 'worlds') savedWorlds = value
      },
    }
    const result = backup.importWorld(backupText, opts)
    expect(result.error).toBeUndefined()
    expect(savedWorlds[0].name).toBe('Imported world')
  })

  test('importWorld generates ID if one is not provided', () => {
    const backupText = JSON.stringify({
      version: 1,
      entry: { id: '', name: '', seed: 'seed', mode: 'survival', created: 123, played: 456 },
      edits: {},
      playerState: {},
    })
    let savedWorldIds = new Set()
    const opts = {
      load: (key) => (key === 'worlds' ? [] : null),
      save: (key, value) => {
        if (key === 'worlds') {
          value.forEach((w) => savedWorldIds.add(w.id))
        }
      },
    }
    const result = backup.importWorld(backupText, opts)
    expect(result.error).toBeUndefined()
    expect(result.worldId).toBeTruthy()
    expect(result.worldId).not.toMatch(/^$/)
  })

  test('importWorld never overwrites existing worlds', () => {
    const backupText = JSON.stringify({
      version: 1,
      entry: { id: 'w1', name: 'Conflict', seed: 'seed', mode: 'survival', created: 123, played: 456 },
      edits: {},
      playerState: {},
    })
    let savedWorlds = null
    const opts = {
      load: (key) => {
        if (key === 'worlds') return [{ id: 'w1', name: 'Original', seed: 'seed', mode: 'survival', created: 100, played: 100 }]
        return null
      },
      save: (key, value) => {
        if (key === 'worlds') savedWorlds = value
      },
    }
    const result = backup.importWorld(backupText, opts)
    expect(result.error).toBeUndefined()
    // Verify the new world got a different ID
    const original = savedWorlds.find((w) => w.name === 'Original')
    const imported = savedWorlds.find((w) => w.name === 'Conflict')
    expect(original.id).toBe('w1')
    expect(imported.id).not.toBe('w1')
    expect(imported.id).toBe(result.worldId)
  })
})

describe('backups that must not break a world', () => {
  const load = async (f) => import(new URL(`../voxel-valley/${f}`, import.meta.url).href)
  const text = (over) => JSON.stringify({ version: 1, entry: { name: 'n', seed: 's', mode: 'survival', created: 1, played: 1 }, edits: {}, playerState: {}, ...over })

  test('block numbers and cells outside the world are refused', async () => {
    const { deserializeBackup } = await load('backup.js')
    for (const pair of [[0, -1], [-1, 1], [0, 1.5], [0, 100000], [10000000, 1]])
      expect(deserializeBackup(text({ edits: { '0,0': pair } })).error).toBeTruthy()
  })

  test('damaged villager entries are dropped on load', async () => {
    const { Folk } = await load('folk.js')
    const folk = Object.create(Folk.prototype)
    folk.restore({ a: 1, b: { quest: { want: 9999, n: 1 } }, c: { done: 2 } })
    expect(Object.keys(folk.state)).toEqual(['c'])
  })

  test('a very large world still backs up and imports', async () => {
    const { exportWorld, importWorld } = await load('backup.js')
    const edits = {}
    for (let c = 0; c < 60; c++) edits[`${c},0`] = Array.from({ length: 16000 }, (_, i) => (i % 2 ? 4 : i / 2))
    const store = { worlds: [{ id: 'a', name: 'x'.repeat(300), seed: 's', mode: 'survival', created: 1, played: 1 }], 'save.edits.a': edits }
    const opts = { load: (k) => store[k], save: (k, v) => { store[k] = v } }
    const made = exportWorld('a', opts)
    expect(made.error).toBeUndefined()
    expect(importWorld(made.backup, opts).worldId).toBeTruthy()
  })
})
