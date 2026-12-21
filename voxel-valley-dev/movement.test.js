// Getting out of water, the view test and the performance readout.
import { describe, expect, test } from 'bun:test'

const dir = process.env.VV_DIR || '../voxel-valley'
const { Game } = await import(`${dir}/game.js`)
const { AIR, STONE, WATER } = await import(`${dir}/world.js`)
const { Perf, viewPlanes, boxInView } = await import(`${dir}/perf.js`)

/** A pool for x < 1 (surface at y = 3) beside a bank whose top is `bankTop`. */
function pool(bankTop) {
  return {
    get: (x, y) => (y < 0 ? STONE : x >= 1 ? (y < bankTop ? STONE : AIR) : y < 3 ? WATER : AIR),
    getChunk: () => ({}),
  }
}

/** Swim at the bank for a few seconds holding `keys`, and say where you end up. */
function swim(bankTop, keys, world = pool(bankTop)) {
  const g = Object.create(Game.prototype)
  Object.assign(g, {
    world, keys: new Set(keys), survival: { on: false, exert() {} }, mouse: { left: false, right: false }, sfx: { play() {} },
    player: { pos: [0.4, 2.4, 0.5], vel: [0, 0, 0], yaw: -Math.PI / 2, pitch: 0, fly: false, onGround: false },
    walk: 0, stepDist: 0, groundSound: () => 'soft',
  })
  let out = false
  for (let i = 0; i < 180; i++) {
    g.update(1 / 60)
    if (g.player.onGround && g.player.pos[0] > 1) out = true
    if (out) break
  }
  return { out, pos: g.player.pos }
}

describe('getting out of water', () => {
  test('onto a bank level with the water', () => {
    for (const keys of [['KeyW'], ['KeyW', 'Space']]) {
      const r = swim(3, keys)
      expect(r.out).toBe(true)
      expect(r.pos[1]).toBeCloseTo(3, 1)
    }
  })

  test('onto a bank one block above the water', () => {
    const r = swim(4, ['KeyW', 'Space'])
    expect(r.out).toBe(true)
    expect(r.pos[1]).toBeCloseTo(4, 1)
  })

  test('not up a cliff', () => {
    expect(swim(6, ['KeyW', 'Space']).out).toBe(false)
  })

  test('not into a bank with something on top of it', () => {
    const world = pool(3)
    const get = world.get
    world.get = (x, y, z) => (x >= 1 && y === 4 ? STONE : get(x, y, z))
    expect(swim(3, ['KeyW', 'Space'], world).out).toBe(false)
  })
})

describe('the view test', () => {
  // a camera at the origin looking down -z, 90 degrees wide and tall
  const m = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1.0002, -1, 0, 0, -0.20002, 0])
  const planes = viewPlanes(m)
  const box = (x, y, z) => boxInView(planes, x - 1, y - 1, z - 1, x + 1, y + 1, z + 1)

  test('keeps what is ahead and skips what is behind or well to the side', () => {
    expect(box(0, 0, -10)).toBe(true)
    expect(box(0, 0, 10)).toBe(false)
    expect(box(30, 0, -10)).toBe(false)
    expect(box(0, -30, -10)).toBe(false)
  })

  test('keeps a box that only partly shows', () => {
    expect(box(10.5, 0, -10)).toBe(true)
    expect(boxInView(planes, -100, -100, -100, 100, 100, 100)).toBe(true)
  })
})

describe('the performance readout', () => {
  test('averages frames and reports the worst one', () => {
    const p = new Perf()
    p.on = true
    let at = 1000
    for (const gap of [16, 16, 16, 16, 50]) {
      p.end(at, at + 4)
      at += gap
    }
    p.end(at, at + 4)
    const s = p.stats()
    expect(s.worst).toBe(50)
    expect(s.cpu).toBe(4)
    expect(p.report()).toContain('worst 50.0 ms')
  })

  test('costs nothing and records nothing while closed', () => {
    const p = new Perf()
    expect(p.time('x', () => 7)).toBe(7)
    p.count('chunks')
    p.end(0)
    expect(p.stats()).toBe(null)
  })
})

const { FarTerrain } = await import(`${dir}/lod.js`)
const { World, chunkKey } = await import(`${dir}/world.js`)

describe('distant land in the game', () => {
  const game = (opts) => Object.assign(Object.create(Game.prototype), { opts, perf: new Perf(), lod: null, playing: false, world: new World(1), player: { pos: [8, 40, 8] }, atlas: { width: 128, height: 768, data: new Uint8Array(128 * 768 * 4) } })
  const gl = () => {
    const live = new Set()
    const drawn = []
    return { live, drawn, createBuffer: () => { const b = {}; live.add(b); return b }, deleteBuffer: (b) => live.delete(b), bindBuffer() {}, bufferData() {}, drawElements: (m, count, type, offset) => drawn.push([offset, count]) }
  }

  test('is only made when it reaches well past the full detail', () => {
    const g = game({})
    expect(g.farRadius(6)).toBe(32)
    g.opts.farDistance = 0
    expect(g.farRadius(6)).toBe(0)
    g.opts.farDistance = 8
    expect(g.farRadius(6)).toBe(0)
    g.opts.farDistance = 500
    expect(g.farRadius(6)).toBe(48)
  })

  test('builds, draws, and gives its memory back', () => {
    const g = game({ farDistance: 16 })
    g.gl = gl()
    g.bindPacked = () => {}
    g.quadIdx = {}
    g.quadCap = 0
    for (let i = 0; i < 2000; i++) g.updateFar(6)
    expect(g.lod.usage().tiles).toBeGreaterThan(0)
    expect(g.gl.live.size).toBeGreaterThan(0)
    const everything = [[0, 0, 0, 1]]
    g.drawFar({}, 'opaque', new Set(), everything, undefined)
    const all = g.gl.drawn.reduce((s, [, n]) => s + n, 0)
    g.gl.drawn.length = 0
    const near = new Set()
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) near.add(chunkKey(x, z))
    g.drawFar({}, 'opaque', near, everything, undefined)
    expect(g.gl.drawn.reduce((s, [, n]) => s + n, 0)).toBeLessThan(all)
    g.opts.farDistance = 0
    g.updateFar(6)
    expect(g.lod).toBe(null)
    expect(g.gl.live.size).toBe(0)
  })
})

describe('loading', () => {
  test('gives every chunk in view a shape, the ones on the rim too', () => {
    for (const R of [4, 7]) {
      const g = Object.assign(Object.create(Game.prototype), { opts: { renderDistance: R, farDistance: 0 }, perf: new Perf(), gl: null, lod: null, playing: false, unloadTick: 0, world: new World(3), player: { pos: [8, 40, 8] }, remesh: (c) => { c.dirty = false } })
      for (let i = 0; i < 500; i++) {
        g.manageChunks()
        if (i > 20 && !g.waiting) break
      }
      expect(g.waiting).toBe(0)
    }
  })
})
