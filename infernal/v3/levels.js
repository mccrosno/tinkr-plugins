// Infernal Act 1: the four levels. The format is in ACT1.md. Each grid is built by painting
// rectangles, so rows can't drift out of line; check.js proves each level can be finished.

import { encodeHeight } from './world.js'

/** A level being painted: solid rock until floors are carved into it. Heights are in cells. */
function painter(width, height, wall = '#') {
  const grid = (fill) => Array.from({ length: height }, () => Array(width).fill(fill))
  const rows = grid(wall)
  const heights = grid('0')
  const ceils = grid('.')
  const tags = grid('.')
  const each = (x0, y0, x1, y1, fn) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y)
  }
  const isWall = (x, y) => '#BMTRWX'.includes(rows[y][x])
  const api = {
    /** Wall material over an area (do this before carving floors). */
    walls(x0, y0, x1, y1, ch) {
      each(x0, y0, x1, y1, (x, y) => (rows[y][x] = ch))
    },
    /** Open floor: h is the floor height, ch '.', ',' (sky) or '*' (secret), ceil an absolute height. */
    floor(x0, y0, x1, y1, h, ch = '.', ceil = null) {
      each(x0, y0, x1, y1, (x, y) => {
        rows[y][x] = ch
        heights[y][x] = encodeHeight(h)
        ceils[y][x] = ceil === null ? '.' : encodeHeight(ceil)
      })
    },
    /** A solid block inside a room: a pillar or a bunk. */
    block(x0, y0, x1, y1, ch) {
      each(x0, y0, x1, y1, (x, y) => (rows[y][x] = ch))
    },
    door(x, y, h, ch = 'D', tag = null) {
      api.floor(x, y, x, y, h, ch, h + 1.5)
      if (tag) tags[y][x] = tag
    },
    /** A thing on the floor already there; tag names its group, or gives an enemy's facing. */
    put(x, y, ch, tag = null) {
      rows[y][x] = ch
      if (tag) tags[y][x] = tag
    },
    /** Tags the open cells of an area. */
    tag(x0, y0, x1, y1, t) {
      each(x0, y0, x1, y1, (x, y) => {
        if (!isWall(x, y)) tags[y][x] = t
      })
    },
    done(def) {
      const join = (g) => g.map((r) => r.join(''))
      return { ...def, rows: join(rows), heights: join(heights), ceils: join(ceils), tags: join(tags) }
    },
  }
  return api
}

const COMMON = { ceilDefault: 3, skyWallTop: 4.5, stepTex: '#', fog: [0.02, 0.01, 0.015], fogDensity: 0.055, objective: 'exit' }

// ---------------------------------------------------------------------------
// 1-1 Outpost: moving, shooting, low ledges and a keycard. A mess hall, a walled yard, and a stair up
// to the exit where the first fiend waits.

function outpost() {
  const m = painter(34, 25)
  // Start room
  m.floor(1, 2, 7, 8, 1)
  m.put(2, 5, 'P')
  m.put(4, 5, '+')
  m.door(8, 5, 1)
  // Mess hall, with a crate to hop onto and a high ledge along the north
  m.floor(9, 1, 19, 10, 1)
  m.floor(11, 2, 12, 2, 1.5)
  m.floor(15, 1, 19, 3, 2)
  m.put(12, 2, 'h')
  m.put(14, 6, 'c', '>') // looks away from the way in
  m.put(17, 2, 'c', '>')
  m.put(12, 9, 'c', 'n')
  m.put(18, 1, 'w')
  m.put(19, 3, 'a')
  m.put(17, 8, 'o')
  m.put(10, 5, '+')
  m.put(16, 6, '+')
  // Down a corridor to the yard
  m.door(11, 11, 1)
  m.floor(10, 12, 12, 14, 1)
  m.floor(3, 15, 20, 23, 1, ',')
  m.floor(9, 18, 14, 21, 1.25, ',')
  m.floor(10, 19, 13, 20, 1.5, ',')
  m.floor(17, 20, 18, 21, 2, ',') // the keycard sits up here
  m.put(18, 20, 'r', 'k')
  m.put(6, 18, 'c', 'v')
  m.put(18, 16, 'c', '>')
  m.put(12, 22, 'c', 'e')
  m.put(11, 19, 'h')
  m.put(5, 22, 'a')
  m.put(15, 17, 'o')
  m.put(4, 16, 'l')
  // Two closets in the west wall that open when the keycard is taken
  for (const y of [18, 21]) {
    m.floor(1, y, 1, y, 1, '.', 2.5)
    m.door(2, y, 1, 'D', 'q')
    m.put(1, y, 'c', 'g')
  }
  // Secret: past the torch in the yard's south-east corner
  m.walls(21, 19, 25, 24, 'W')
  m.floor(22, 20, 24, 23, 1, '*')
  m.door(21, 22, 1, '%')
  m.put(23, 20, 'v')
  m.put(24, 23, 'A')
  m.put(20, 23, 'l')
  // The red door, a stair, and the exit hall
  m.door(20, 6, 1, '1')
  for (let i = 0; i < 4; i++) m.floor(21 + i, 5, 21 + i, 7, 1.25 + i * 0.25, '.', 4)
  m.floor(25, 2, 31, 11, 2, '.', 4)
  m.put(29, 6, 'f', '<')
  m.put(26, 10, 'H')
  m.put(26, 3, 'a')
  m.put(28, 9, 'o')
  m.put(28, 4, '+')
  m.walls(32, 6, 32, 6, 'X')
  return m.done({
    ...COMMON,
    id: '1-1', name: 'Outpost', music: 0, ambient: 0.5, floor: 'tiles', ceil: 'panel', outdoorFloor: 'dirt', angle: 0,
    par: 240,
    loadout: { bullets: 50, shells: 0, shotgun: false, weapon: 2 },
    intro: 'The outpost stopped answering at dawn. Find the red keycard and get to the lift.',
    tagDefs: { q: { closet: true }, g: { ambush: true }, e: { only: 'easy' }, n: { only: 'normal' } },
    triggers: [{ on: { pickup: 'k' }, do: [{ open: 'q' }, { wake: 'g' }, { message: 'Something stirs behind the west wall.' }] }],
  })
}

// ---------------------------------------------------------------------------
// 1-2 Barracks: the shotgun, hounds and the first lockdown.

function barracks() {
  const m = painter(44, 23)
  // Armory, then a tight run where hounds rush the new shotgun
  m.floor(1, 9, 6, 13, 1, '.', 3)
  m.put(2, 11, 'P')
  m.put(4, 11, '+')
  m.put(2, 9, 's')
  m.door(7, 11, 1)
  m.floor(8, 10, 16, 12, 1, '.', 2.5)
  m.put(15, 10, 'd', '<')
  m.put(15, 12, 'd', '<')
  m.put(11, 11, '+')
  m.door(17, 11, 1)
  // Bunk hall with a walkway along the north and a stair up to it
  m.floor(18, 4, 28, 18, 1, '.', 4)
  m.floor(18, 4, 28, 5, 2, '.', 4)
  for (let i = 0; i < 4; i++) m.floor(23 + i, 6, 23 + i, 6, 1.25 + i * 0.25, '.', 4)
  for (const [x, y] of [[20, 9], [24, 9], [20, 14], [24, 14]]) m.block(x, y, x + 1, y, 'W')
  m.put(24, 4, 'c', 'v')
  m.put(22, 11, 'c', '>')
  m.put(27, 15, 'c', '<')
  m.put(19, 4, 'c', 'n')
  m.put(26, 11, 'o')
  m.put(21, 16, 'o')
  m.put(27, 5, 'a')
  m.put(18, 18, 'h')
  m.put(28, 18, 's')
  m.put(22, 8, '+')
  m.put(26, 12, '+')
  // Hounds in closets along the south, let out when you reach the middle
  for (const x of [20, 26]) {
    m.door(x, 19, 1, 'D', 'q')
    m.floor(x, 20, x, 20, 1, '.', 2.5)
    m.put(x, 20, 'd', 'g')
  }
  m.tag(23, 10, 23, 13, 't')
  // Secret: a cracked wall at the west end of the walkway, by the torch
  m.walls(13, 1, 17, 6, 'M')
  m.floor(14, 2, 16, 5, 2, '*', 3.5)
  m.door(17, 4, 2, '%')
  m.put(15, 3, 'v')
  m.put(15, 5, 's')
  m.put(18, 5, 'l')
  // The red keycard, off the south-east corner
  m.door(29, 16, 1)
  m.floor(30, 14, 32, 18, 1, '.', 3)
  m.put(32, 16, 'r')
  m.put(32, 14, 'f', 'v')
  m.put(30, 18, 'H')
  m.put(31, 17, '+')
  // The red door, an antechamber, then the lockdown arena
  m.door(29, 7, 1, '1')
  m.floor(30, 6, 32, 8, 1, '.', 3)
  m.put(31, 6, 'h')
  m.put(31, 8, 's')
  m.door(33, 7, 1, 'D', 'L')
  m.floor(34, 2, 42, 14, 1, '.', 4)
  for (const [x, y] of [[36, 5], [36, 10], [40, 5], [40, 10]]) m.block(x, y, x, y + 1, 'M')
  m.tag(36, 4, 40, 12, 'r')
  for (const [x, y] of [[35, 3], [41, 3], [41, 13], [35, 13]]) m.tag(x, y, x, y, 'x')
  m.put(42, 8, 'H')
  m.put(34, 2, 's')
  m.put(34, 14, 's')
  m.put(38, 8, '+')
  m.door(38, 15, 1, 'D', 'L')
  m.floor(37, 16, 39, 19, 1, '.', 3)
  m.put(37, 17, 'l')
  m.walls(38, 20, 38, 20, 'X')
  const hound = { kind: 'hound', at: 'x' }
  return m.done({
    ...COMMON,
    id: '1-2', name: 'Barracks', music: 0, ambient: 0.42, floor: 'wood', ceil: 'panel', outdoorFloor: 'dirt', angle: 0,
    par: 270,
    loadout: { bullets: 50, shells: 16, shotgun: true, weapon: 3 },
    intro: 'The barracks hounds are loose. The armory left you a shotgun.',
    tagDefs: { q: { closet: true }, g: { ambush: true }, n: { only: 'normal' } },
    triggers: [{ on: { enter: 't' }, do: [{ open: 'q' }, { wake: 'g' }, { message: 'The kennel doors!' }] }],
    lockdowns: [{
      room: 'r', doors: 'L',
      waves: [
        [hound, hound, hound],
        [{ kind: 'cultist', at: 'x' }, { kind: 'cultist', at: 'x' }, hound, hound],
        [{ kind: 'fiend', at: 'x' }, hound, hound],
      ],
    }],
  })
}

// ---------------------------------------------------------------------------
// 1-3 Foundry: dashing across gaps, catwalks at several heights and punching fireballs back. Falling
// in a pit costs a walk back up the stairs, never the run.

function foundry() {
  const m = painter(44, 27, 'B')
  m.floor(1, 12, 6, 16, 2, '.', 4)
  m.put(2, 14, 'P')
  m.put(4, 14, '+')
  m.put(2, 12, 's')
  m.door(7, 14, 2)
  // West ledge, a five-cell gap that takes a dash, the middle catwalk, a second pit with a bridge
  m.floor(8, 6, 10, 21, 2, '.', 6)
  m.floor(11, 6, 15, 22, 0.5, '.', 6)
  m.floor(16, 6, 18, 22, 2, '.', 6)
  m.floor(19, 6, 23, 19, 0.5, '.', 6)
  m.floor(19, 20, 23, 22, 2, '.', 6)
  m.floor(24, 6, 27, 22, 2, '.', 6)
  // Stairs out of the first pit, back up to the west ledge
  for (const [x, y, h] of [[11, 22, 0.75], [10, 22, 1], [9, 22, 1.25], [8, 22, 1.5], [8, 21, 1.75]]) m.floor(x, y, x, y, h, '.', 6)
  // Stairs out of the second pit, up to the middle catwalk. They stay clear of the first pit, or you
  // could climb onto them from there and skip the dash.
  for (const [x, y, h] of [[19, 6, 0.75], [18, 6, 1], [18, 7, 1.25], [18, 8, 1.5], [18, 9, 1.75]]) m.floor(x, y, x, y, h, '.', 6)
  m.tag(10, 12, 10, 16, 't')
  m.put(17, 11, 'f', '<')
  m.put(17, 17, 'c', '<')
  m.put(26, 12, 'f', '<')
  m.put(25, 21, 'c', '^')
  m.put(26, 16, 'c', 'n')
  m.put(13, 12, 'h')
  m.put(21, 14, 'a')
  m.put(17, 21, 's')
  m.put(25, 7, 'h')
  m.put(9, 8, '+')
  m.put(17, 14, '+')
  m.put(25, 14, '+')
  m.put(14, 20, 'l')
  m.put(22, 8, 'l')
  // Secret: in the north wall of the first pit, beside the torch
  m.walls(11, 1, 15, 5, 'M')
  m.floor(12, 2, 14, 4, 0.5, '*', 2.5)
  m.door(13, 5, 0.5, '%')
  m.put(13, 2, 'v')
  m.put(14, 3, 'A')
  m.put(14, 6, 'l')
  // Blue keycard room, north-east; the yellow door beyond it leads out
  m.door(28, 8, 2)
  m.floor(29, 6, 34, 11, 2, '.', 4)
  m.put(33, 11, 'b')
  m.put(32, 7, 'c', '<')
  m.put(31, 10, 'c', 'v')
  m.put(34, 6, 'o')
  m.put(30, 6, 's')
  m.put(31, 8, '+')
  m.door(35, 8, 2, '3')
  m.floor(36, 6, 41, 10, 2, '.', 4)
  m.put(39, 7, 'f', '<')
  m.put(38, 10, 'H')
  m.put(38, 8, '+')
  m.walls(42, 8, 42, 8, 'X')
  // The blue door: the casting floor, with a catwalk and the yellow keycard at its far end
  m.door(28, 18, 2, '2')
  m.floor(29, 14, 40, 22, 2, '.', 6)
  for (let i = 0; i < 3; i++) m.floor(29 + i, 23, 29 + i, 23, 2.25 + i * 0.25, '.', 6)
  m.floor(32, 23, 40, 24, 3, '.', 6)
  m.block(33, 17, 34, 18, 'M')
  m.block(37, 17, 38, 18, 'M')
  m.put(40, 24, 'y', 'k')
  m.put(36, 23, 'f', '<')
  m.put(39, 15, 'f', '<')
  m.put(35, 20, 'c', '<')
  m.put(35, 15, 'o')
  m.put(31, 16, 's')
  m.put(40, 21, 'H')
  m.put(29, 14, 'a')
  m.put(31, 20, '+')
  m.put(38, 20, '+')
  // Hounds come out of the east wall when the yellow card is taken
  for (const y of [15, 20]) {
    m.door(41, y, 2, 'D', 'q')
    m.floor(42, y, 42, y, 2, '.', 3.5)
    m.put(42, y, 'd', 'g')
  }
  return m.done({
    ...COMMON,
    id: '1-3', name: 'Foundry', music: 1, ambient: 0.42, floor: 'grate', ceil: 'panel', outdoorFloor: 'dirt', angle: 0,
    stepTex: 'M', par: 330,
    loadout: { bullets: 60, shells: 16, shotgun: true, weapon: 2 },
    intro: 'The foundry still burns. Two keycards stand between you and the gate road.',
    tagDefs: { q: { closet: true }, g: { ambush: true }, n: { only: 'normal' } },
    triggers: [
      { on: { enter: 't' }, do: [{ message: 'Jump, then dash across (Shift). Punch fireballs back with the fist.' }] },
      { on: { pickup: 'k' }, do: [{ open: 'q' }, { wake: 'g' }, { checkpoint: true }] },
    ],
  })
}

// ---------------------------------------------------------------------------
// 1-4 Hell Gate: a short way in, then the Warden's court. Pillars to hide behind, a raised ring in
// the middle and room to circle.

function hellGate() {
  const m = painter(32, 30, 'R')
  m.floor(13, 25, 18, 28, 1, '.', 3)
  m.put(15, 27, 'P')
  m.put(13, 25, 'H')
  m.put(18, 25, 's')
  m.put(18, 28, 'a')
  m.put(16, 26, '+')
  m.door(15, 24, 1)
  m.floor(3, 2, 28, 23, 1, ',')
  m.floor(10, 7, 21, 18, 1.25, ',')
  m.floor(11, 8, 20, 17, 1.5, ',')
  for (const [x, y] of [[7, 5], [23, 5], [7, 12], [23, 12], [7, 19], [23, 19]]) m.block(x, y, x + 1, y + 1, 'M')
  for (const [x, y] of [[12, 5], [19, 5], [12, 20], [19, 20]]) m.block(x, y, x, y, 'M')
  m.put(16, 11, 'Z', 'v')
  for (const [x, y] of [[4, 3], [27, 3], [15, 3]]) m.tag(x, y, x, y, 'h')
  m.put(4, 12, 's')
  m.put(28, 12, 's')
  m.put(4, 22, 'H')
  m.put(28, 22, 'A')
  m.put(28, 2, 'H')
  m.put(4, 2, 's')
  m.put(15, 2, 'a')
  m.put(5, 9, 'o')
  m.put(26, 16, 'o')
  for (const [x, y] of [[10, 6], [21, 6], [10, 19], [21, 19]]) m.put(x, y, 'l')
  // Secret: west of the way in, beside the torch
  m.walls(8, 25, 12, 29, 'W')
  m.floor(9, 26, 11, 28, 1, '*', 3)
  m.door(12, 27, 1, '%')
  m.put(10, 27, 'v')
  m.put(10, 26, 's')
  m.put(10, 28, 'A')
  m.put(13, 28, 'l')
  return m.done({
    ...COMMON,
    id: '1-4', name: 'Hell Gate', music: 2, ambient: 0.4, floor: 'rock', ceil: 'rock', outdoorFloor: 'rock', angle: -90,
    stepTex: 'R', skyWallTop: 5, fog: [0.07, 0.012, 0.008], fogDensity: 0.04, objective: 'boss', par: 240,
    loadout: { bullets: 90, shells: 24, shotgun: true, weapon: 3 },
    intro: 'The Warden holds the gate.',
    boss: { adds: 'h', hounds: 3 },
  })
}

export const LEVELS = [outpost(), barracks(), foundry(), hellGate()]
