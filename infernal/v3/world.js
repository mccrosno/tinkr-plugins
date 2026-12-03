// Infernal v3: the world model. A level is still a text grid (the legend in ../levels.js), plus a
// grid of floor heights and an optional grid of ceiling heights. This module is pure: no DOM, no WebGL,
// so the Node tests and the simulation can use it directly.
//
// Coordinates: x grows east (map column), y grows south (map row), z is up. One cell is 1 unit wide.
// Heights are written as one character per cell, in quarter cells: '0'-'9' then 'a'-'z' (0 to 8.75).

import { parseLevel, T, FLOOR_TEX, CEIL_TEX, WALL_TEX } from '../levels.js'
import { PROPS } from './props.js'

export { T }

const HEIGHT_CH = '0123456789abcdefghijklmnopqrstuvwxyz'
// Tag characters that give an enemy's facing, as a yaw.
export const FACING = { '>': 0, v: Math.PI / 2, '<': Math.PI, '^': -Math.PI / 2 }

/** The height a map character stands for, in cells, or NaN if it isn't a height character. */
export function decodeHeight(ch) {
  const q = HEIGHT_CH.indexOf(ch)
  return q < 0 ? NaN : q / 4
}

/** The character for a height in cells (rounded down to a quarter). */
export function encodeHeight(h) {
  return HEIGHT_CH[Math.max(0, Math.min(35, Math.floor(h * 4 + 1e-6)))]
}

// ---------------------------------------------------------------------------
// The prototype test room, built by painting rectangles so the rows can't drift out of line.

function buildProtoLevel() {
  const W = 32
  const H = 24
  const rows = Array.from({ length: H }, () => Array(W).fill('#'))
  const heights = Array.from({ length: H }, () => Array(W).fill('4'))
  const rect = (grid, x0, y0, x1, y1, ch) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y][x] = ch
  }
  const floor = (x0, y0, x1, y1, ch, h) => {
    rect(rows, x0, y0, x1, y1, ch)
    rect(heights, x0, y0, x1, y1, h)
  }
  const put = (x, y, ch) => (rows[y][x] = ch)

  // Wall materials by area (floors are painted over them below).
  rect(rows, 11, 0, 31, 10, 'M')
  rect(rows, 13, 11, 31, 23, 'B')

  // The start hall, 1.0 high, with a block you have to jump onto.
  floor(1, 1, 10, 10, '.', '4')
  floor(3, 8, 4, 9, '.', '8')
  // Stairs up to platform B (2.0), a two-cell trench at 1.0 to dash or jump across, then platform C.
  for (let i = 0; i < 4; i++) floor(11 + i, 3, 11 + i, 6, '.', '5678'[i])
  floor(15, 1, 22, 8, '.', '8')
  floor(23, 1, 24, 8, '.', '4')
  floor(25, 1, 30, 8, '.', '8')
  // A ledge at 1.0 dropping into a pit at 0.0, with steps out to a corridor.
  floor(3, 11, 6, 11, '.', '4')
  floor(1, 12, 8, 18, '.', '0')
  for (let i = 0; i < 4; i++) floor(9 + i, 15, 9 + i, 16, '.', '1234'[i])
  floor(12, 12, 13, 20, '.', '4')
  // The outdoor yard, with a stepped mound in the middle.
  floor(14, 11, 30, 22, ',', '4')
  floor(19, 14, 24, 19, ',', '5')
  floor(20, 15, 23, 18, ',', '6')

  // Things (each stands on the floor painted under it).
  put(2, 2, 'P')
  put(5, 5, '+')
  put(8, 3, '+')
  put(18, 4, '+')
  put(28, 4, '+')
  put(5, 15, '+')
  put(7, 3, 'c')
  put(4, 8, 'A')
  put(20, 6, 'f')
  put(28, 6, 'H')
  put(4, 16, 'o')
  put(21, 16, 'c')
  put(27, 20, 'f')
  put(16, 13, 'o')
  put(29, 12, 'o')
  put(15, 21, 'l')
  put(29, 21, 'l')
  put(25, 13, 'h')

  return {
    name: 'Prototype room',
    music: 0,
    ambient: 0.45,
    floor: 'tiles',
    ceil: 'panel',
    outdoorFloor: 'dirt',
    angle: 0,
    ceilDefault: 4, // absolute ceiling height where no ceils grid overrides it
    skyWallTop: 6, // how high walls beside outdoor cells reach
    stepTex: '#', // the wall texture for the faces of steps and ledges
    fog: [0.02, 0.01, 0.015], // RGB 0..1
    fogDensity: 0.07,
    rows: rows.map((r) => r.join('')),
    heights: heights.map((r) => r.join('')),
  }
}

export const PROTO_LEVEL = buildProtoLevel()

// ---------------------------------------------------------------------------

/**
 * Parses a v3 level: everything ../levels.js parseLevel returns, plus heights, per-cell floor and
 * ceiling textures, and the baked light grid. Throws on a malformed map.
 */
export function parseWorld(def) {
  const m = parseLevel(def)
  const { mw, mh } = m
  const n = mw * mh
  const name = def.name

  const grid = (rows, what) => {
    if (!rows) return null
    if (rows.length !== mh) throw new Error(`${name}: ${what} has ${rows.length} rows, expected ${mh}`)
    rows.forEach((r, y) => {
      if (r.length !== mw) throw new Error(`${name}: ${what} row ${y} is ${r.length} wide, expected ${mw}`)
    })
    return rows
  }
  const hRows = grid(def.heights, 'heights')
  const cRows = grid(def.ceils, 'ceils')

  const floorH = new Float32Array(n)
  const ceilH = new Float32Array(n)
  const ceilDefault = def.ceilDefault ?? 2
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const i = y * mw + x
      if (m.tile[i] === T.WALL || m.tile[i] === T.EXIT) continue
      const f = hRows ? decodeHeight(hRows[y][x]) : 0
      if (Number.isNaN(f)) throw new Error(`${name}: bad height "${hRows[y][x]}" at ${x},${y}`)
      floorH[i] = f
      let c = ceilDefault
      if (cRows && cRows[y][x] !== '.') {
        c = decodeHeight(cRows[y][x])
        if (Number.isNaN(c)) throw new Error(`${name}: bad ceiling "${cRows[y][x]}" at ${x},${y}`)
      }
      if (!m.outdoor[i] && c < f + 1) throw new Error(`${name}: ceiling at ${x},${y} is less than 1 cell above the floor`)
      ceilH[i] = c
    }
  }

  const floorTexDefault = V3_FLOOR_TEX[def.floor] ?? FLOOR_TEX[def.floor] ?? 0
  const outFloorTex = V3_FLOOR_TEX[def.outdoorFloor] ?? FLOOR_TEX[def.outdoorFloor] ?? 4
  const ceilTexDefault = V3_CEIL_TEX[def.ceil] ?? CEIL_TEX[def.ceil] ?? 0
  const floorTex = new Uint8Array(n)
  const ceilTex = new Uint8Array(n)
  const lampCell = new Uint8Array(n)
  for (const l of m.lamps) lampCell[l.y * mw + l.x] = 1
  for (let i = 0; i < n; i++) {
    floorTex[i] = m.outdoor[i] ? outFloorTex : floorTexDefault
    ceilTex[i] = lampCell[i] ? CEIL_TEX.lamp : ceilTexDefault
  }

  const tagRows = grid(def.tags, 'tags')
  const tags = Array.from({ length: n }, (_, i) => {
    const ch = tagRows ? tagRows[(i / mw) | 0][i % mw] : '.'
    return ch === '.' || ch === ' ' ? '' : ch
  })
  // Lava: the cells of any tag group whose tagDefs entry says lava. It hurts to stand in, glows, and
  // enemies walk around it.
  const lava = new Uint8Array(n)
  const lavaDefs = def.tagDefs ?? {}
  for (let i = 0; i < n; i++) {
    if (tags[i] && lavaDefs[tags[i]]?.lava && m.tile[i] === T.FLOOR) {
      lava[i] = 1
      floorTex[i] = LAVA_TEX
    }
  }
  // Step faces: the level's stepTex, unless the cell's tag group names its own (crates in wood, say).
  const stepOf = new Uint8Array(n).fill(wallCode(def.stepTex) ?? 0)
  for (let i = 0; i < n; i++) {
    const s = tags[i] && lavaDefs[tags[i]]?.step
    if (s && wallCode(s) !== undefined) stepOf[i] = wallCode(s)
  }

  // Optional grids (from the level painter) that pick a texture per cell: '.' keeps the default.
  const each = (rows, fn) => {
    if (!grid(rows, 'a texture grid')) return
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) if (rows[y][x] !== '.') fn(y * mw + x, rows[y][x])
  }
  // On a wall cell the grid is the wall's material; on an open cell it's what that room sees on its
  // walls (sideTex), so the two sides of a wall can differ. Free-standing walls and blocks (fixedWall)
  // look the same from everywhere.
  const sideTex = new Int16Array(n).fill(-1)
  const fixedWall = new Uint8Array(n)
  each(def.wallTex, (i, ch) => {
    const code = wallCode(ch)
    if (code === undefined) return
    if (m.tile[i] === T.WALL) m.tex[i] = code
    else if (m.tile[i] !== T.EXIT) sideTex[i] = code
  })
  each(def.fixedWalls, (i) => (fixedWall[i] = 1))
  const floorSet = new Uint8Array(n)
  const ceilSet = new Uint8Array(n)
  each(def.floorTex, (i, ch) => {
    if (FLOOR_CODE[ch] !== undefined && !lava[i]) {
      floorTex[i] = FLOOR_CODE[ch]
      floorSet[i] = 1
    }
  })
  each(def.ceilTex, (i, ch) => {
    if (CEIL_CODE[ch] !== undefined && !lampCell[i]) {
      ceilTex[i] = CEIL_CODE[ch]
      ceilSet[i] = 1
    }
  })
  // A doorway takes the floor and ceiling of a room beside it rather than the level's defaults.
  for (let i = 0; i < n; i++) {
    if (m.tile[i] !== T.DOOR && m.tile[i] !== T.SECRET) continue
    const k = [i - 1, i + 1, i - mw, i + mw].find((j) => j >= 0 && j < n && m.tile[j] === T.FLOOR && (floorSet[j] || ceilSet[j]))
    if (k === undefined) continue
    if (!floorSet[i]) floorTex[i] = floorTex[k]
    if (!ceilSet[i] && !lampCell[i]) ceilTex[i] = ceilTex[k]
  }
  each(def.stepTexMap, (i, ch) => {
    if (wallCode(ch) !== undefined) stepOf[i] = wallCode(ch)
  })
  // A closet (a door only a trigger opens) is a rusty shutter, so it can't be mistaken for a door.
  for (let i = 0; i < n; i++) if (m.tile[i] === T.DOOR && lavaDefs[tags[i]]?.closet) m.tex[i] = CLOSET_TEX

  // Props stand on the floor of their cell.
  const props = (def.props ?? []).filter((p) => PROPS[p.kind]).map((p, k) => {
    const i = (p.y | 0) * mw + (p.x | 0)
    return { ...p, z: floorH[i], phase: k * 1.7 }
  })
  const things = m.things.map((t) => {
    const i = (t.y | 0) * mw + (t.x | 0)
    const face = FACING[tags[i]]
    return { ...t, z: floorH[i], tag: face === undefined ? tags[i] : '', face: face ?? null }
  })
  const si = (m.start.y | 0) * mw + (m.start.x | 0)
  const start = { x: m.start.x, y: m.start.y, z: floorH[si], yaw: ((def.angle || 0) * Math.PI) / 180 }

  const world = {
    name,
    mw,
    mh,
    n,
    tile: m.tile,
    tex: m.tex,
    lock: m.lock,
    outdoor: m.outdoor,
    secretId: m.secretId,
    secretsTotal: m.secretsTotal,
    door: new Float32Array(n), // how far each door is open, 0 to 1
    floorH,
    ceilH,
    floorTex,
    ceilTex,
    lampCell,
    lava,
    stepOf,
    sideTex,
    fixedWall,
    props,
    lamps: m.lamps,
    things,
    tags,
    tagDefs: def.tagDefs ?? {},
    triggers: def.triggers ?? [],
    lockdowns: def.lockdowns ?? [],
    start,
    stepTex: WALL_TEX[def.stepTex] ?? 0,
    skyWallTop: def.skyWallTop ?? ceilDefault + 2,
    fog: def.fog ?? [0, 0, 0],
    fogDensity: def.fogDensity ?? 0.07,
    light: null,
  }
  world.light = bakeLight(world, def.ambient ?? 0.5)
  return world
}

/** How far a door has to be open to walk, shoot and see through it. */
export const DOOR_PASSABLE = 0.9

/** The floor texture layer for lava: play.js adds it after the shared floor textures. */
export const LAVA_TEX = 5
/** Floors only v3 has, after the shared ones: play.js adds their textures. */
export const V3_FLOOR_TEX = { lava: LAVA_TEX, ash: 6, concrete: 7, mud: 8 }
/** v3 wall textures follow the shared 11 (walls, doors and the exit switch). */
export const CLOSET_TEX = 11
export const V3_WALL = { c: 12, k: 13, v: 14, g: 15, p: 16, t: 17 }
/** v3 ceilings follow the shared three. */
export const V3_CEIL_TEX = { concrete: 3, beams: 4, pipes: 5 }
// One-character codes for the texture grids.
const FLOOR_CODE = { t: 0, g: 1, w: 2, r: 3, d: 4, a: 6, c: 7, m: 8 }
const CEIL_CODE = { P: 0, R: 1, c: 3, b: 4, i: 5 }
/** A wall material by its character: the shared ones (# B M T R W) or v3's (c k v g p t). */
export const wallCode = (ch) => WALL_TEX[ch] ?? V3_WALL[ch]

/** True for ordinary doors and secret doors, open or not. */
export const isDoorCell = (world, i) => world.tile[i] === T.DOOR || world.tile[i] === T.SECRET

/** True if the cell at index i is solid right now (walls, the exit switch, and doors that aren't open). */
export function isWallCell(world, i) {
  const t = world.tile[i]
  if (t === T.FLOOR) return false
  if (t === T.DOOR || t === T.SECRET) return !(world.door && world.door[i] >= DOOR_PASSABLE)
  return true
}

/** The cell index at (x, y), or -1 outside the map. */
export function cellIndex(world, x, y) {
  if (x < 0 || y < 0 || x >= world.mw || y >= world.mh) return -1
  return (y | 0) * world.mw + (x | 0)
}

// ---------------------------------------------------------------------------
// Baked light, as in v0.2: a base level, 0.95 outdoors, and ceiling lamps adding light out to 5 cells
// where they have a line of sight. Torches add a steady 0.4 out to 4 cells (the renderer can flicker them).

function bakeLight(w, ambient) {
  const { mw, mh, n } = w
  const open = (x, y) => {
    const i = cellIndex(w, x, y)
    return i >= 0 && !isWallCell(w, i)
  }
  const losClear = (x0, y0, x1, y1) => {
    const d = Math.hypot(x1 - x0, y1 - y0)
    const steps = Math.ceil(d / 0.25)
    for (let k = 1; k < steps; k++) {
      if (!open(x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps)) return false
    }
    return true
  }
  const light = new Float32Array(n)
  for (let i = 0; i < n; i++) light[i] = w.outdoor[i] ? 0.95 : ambient
  const spread = (cx, cy, radius, strength) => {
    const r = Math.ceil(radius)
    for (let y = Math.max(0, cy - r); y <= Math.min(mh - 1, cy + r); y++) {
      for (let x = Math.max(0, cx - r); x <= Math.min(mw - 1, cx + r); x++) {
        const i = y * mw + x
        if (isWallCell(w, i)) continue
        const d = Math.hypot(x - cx, y - cy)
        if (d > radius || !losClear(cx + 0.5, cy + 0.5, x + 0.5, y + 0.5)) continue
        light[i] += strength * (1 - d / (radius + 0.5))
      }
    }
  }
  for (const l of w.lamps) spread(l.x, l.y, 5, 0.6)
  for (let i = 0; i < n; i++) if (w.lava[i]) spread(i % mw, (i / mw) | 0, 2.5, 0.12)
  for (let i = 0; i < n; i++) if (w.lava[i]) light[i] = Math.max(light[i], 1.15)
  for (const t of w.things) if (t.ch === 'l') spread(t.x | 0, t.y | 0, 4, 0.4)
  for (const p of w.props) {
    const l = PROPS[p.kind].light
    if (l) spread(p.x | 0, p.y | 0, l.radius, l.strength)
  }
  for (let i = 0; i < n; i++) light[i] = Math.min(1.2, light[i])
  return light
}
