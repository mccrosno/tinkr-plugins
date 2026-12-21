// Infernal Act 1: the four levels. The format is read by world.js. Each grid is built by painting
// rectangles, so rows can't drift out of line; check.js proves each level can be finished.

import { encodeHeight } from './world.js'

/** A level being painted: solid rock until floors are carved into it. Heights are in cells. */
function painter(width, height, wall = '#') {
  const grid = (fill) => Array.from({ length: height }, () => Array(width).fill(fill))
  const rows = grid(wall)
  const heights = grid('0')
  const ceils = grid('.')
  const tags = grid('.')
  const wallTex = grid('.')
  const floorTex = grid('.')
  const ceilTex = grid('.')
  const stepTex = grid('.')
  const fixed = grid('.') // free-standing walls and blocks keep their own material from every side
  const props = []
  const each = (x0, y0, x1, y1, fn) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y)
  }
  const isWall = (x, y) => '#BMTRWX'.includes(rows[y][x])
  const api = {
    /** Wall material over an area (do this before carving floors). */
    walls(x0, y0, x1, y1, ch) {
      each(x0, y0, x1, y1, (x, y) => {
        rows[y][x] = ch
        wallTex[y][x] = '.' // a material set here wins over an earlier wtex
        fixed[y][x] = '1'
      })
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
      each(x0, y0, x1, y1, (x, y) => {
        rows[y][x] = ch
        wallTex[y][x] = '.'
        fixed[y][x] = '1'
      })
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
    /**
     * Wall material over an area, v3's included: # B M T R W or c(oncrete) k (corrugated) v (cave)
     * g (cult stone) p (pipes) t (tile). On wall cells it's the wall's material; on open cells it's what
     * the room sees on the walls around it, so a wall between two rooms can look different from each.
     */
    wtex(x0, y0, x1, y1, ch) {
      each(x0, y0, x1, y1, (x, y) => {
        if ('#BMTRW'.includes(ch) && isWall(x, y) && rows[y][x] !== 'X') rows[y][x] = ch
        wallTex[y][x] = ch
      })
    },
    /** Floor texture: t(iles) g(rate) w(ood) r(ock) d(irt) a(sh) c(oncrete) m(ud). */
    ftex(x0, y0, x1, y1, ch) {
      each(x0, y0, x1, y1, (x, y) => (floorTex[y][x] = ch))
    },
    /** Ceiling texture: P(anel) R(ock) c(oncrete) b(eams) i (pipes). */
    ctex(x0, y0, x1, y1, ch) {
      each(x0, y0, x1, y1, (x, y) => (ceilTex[y][x] = ch))
    },
    /** The texture on the faces of steps and ledges rising to these cells. */
    stex(x0, y0, x1, y1, ch) {
      each(x0, y0, x1, y1, (x, y) => (stepTex[y][x] = ch))
    },
    /** A scenery prop (see props.js) in the middle of a cell, or at x.5 offsets given. */
    prop(x, y, kind) {
      props.push({ kind, x: Number.isInteger(x) ? x + 0.5 : x, y: Number.isInteger(y) ? y + 0.5 : y })
    },
    done(def) {
      const join = (g) => g.map((r) => r.join(''))
      return { ...def, rows: join(rows), heights: join(heights), ceils: join(ceils), tags: join(tags), wallTex: join(wallTex), floorTex: join(floorTex), ceilTex: join(ceilTex), stepTexMap: join(stepTex), fixedWalls: join(fixed), props }
    },
  }
  return api
}

const COMMON = { ceilDefault: 3, skyWallTop: 4.5, stepTex: '#', fog: [0.02, 0.01, 0.015], fogDensity: 0.055, objective: 'exit' }

// ---------------------------------------------------------------------------
// 1-1 Outpost. Act 1 is "Breach": a remote outpost over a rift in the red badlands, which the cult took
// at dawn. You come up the road to the gate, cross the yard under the watchtower, search the command
// building for the red keycard, and reach the lift through the courtyard where the ritual began.
// The motor pool off the yard is optional, with the secret up on its shelves.

function outpost() {
  const m = painter(56, 38)
  m.wtex(0, 0, 55, 37, 'c')

  // The road outside the wire: you start here, by the guard who didn't make it back
  m.floor(2, 31, 16, 36, 1, ',')
  m.ftex(2, 31, 16, 36, 'd')
  m.put(5, 34, 'P')
  m.prop(3, 32, 'deadtree')
  m.prop(15, 35, 'deadtree')
  m.prop(12, 32, 'lamppost')
  m.prop(7, 32, 'barricade')
  m.prop(8.3, 33.4, 'blood')
  m.prop(8.4, 33.5, 'corpse')
  m.prop(13, 35, 'boulder')

  // The gate, and the yard inside it
  m.door(9, 30, 1)
  m.floor(2, 18, 24, 29, 1, ',')
  m.ftex(2, 18, 24, 29, 'd')
  m.ftex(9, 18, 12, 29, 'c') // the concrete drive up to the command building
  for (const [x, y] of [[5, 24], [6, 24], [7, 24], [14, 21], [15, 21], [16, 21]]) m.prop(x, y, 'sandbags')
  m.put(6, 23, 'c', 'v')
  m.put(15, 20, 'c', 'v')
  m.put(4, 19, 'c', '>')
  m.put(22, 27, 'c', 'n')
  for (const [x, y] of [[3, 20], [23, 28], [13, 25]]) m.prop(x, y, 'lamppost')
  m.prop(10.6, 27.4, 'blood')
  m.prop(10.5, 27.5, 'corpse')
  m.prop(17, 26, 'corpse')
  m.put(22, 19, 'o')
  m.put(23, 19, 'o')
  m.put(3, 28, 'a')
  m.put(17, 28, 'h')
  // The watchtower: a sniper, a lookout's torch, and crates to climb
  m.floor(19, 20, 21, 22, 3, ',')
  m.stex(19, 20, 21, 22, 'c')
  m.floor(17, 21, 17, 21, 1.75, ',')
  m.floor(18, 21, 18, 21, 2.5, ',')
  m.stex(17, 21, 18, 21, 'W')
  m.put(21, 20, 'c', '<')
  m.put(20, 21, 'w')
  m.put(19, 22, 'l')

  // The command building: a corridor, three rooms north, the infirmary and lobby south
  m.door(12, 17, 1)
  m.floor(3, 9, 24, 10, 1, '.', 3)
  m.ftex(3, 9, 24, 10, 't')
  m.floor(9, 12, 15, 16, 1, '.', 3) // lobby
  m.floor(11, 11, 13, 11, 1, '.', 3)
  m.prop(10, 13, 'table')
  m.prop(14, 13, 'locker')
  m.prop(15, 16, 'locker')
  m.prop(9, 16, 'terminal')
  m.put(12, 14, '+')
  m.put(14, 15, 'c', '^')
  // the mess room
  m.door(6, 8, 1)
  m.floor(3, 3, 9, 7, 1, '.', 3)
  m.ftex(3, 3, 9, 7, 'w')
  for (const [x, y] of [[4, 4], [4, 6], [8, 4], [8, 6]]) m.prop(x, y, 'table')
  m.prop(6, 3, 'locker')
  m.put(6, 5, '+')
  m.put(7, 7, 'c', '^')
  m.put(3, 7, 'h')
  // the comms room, where the cult left the keycard in a ring of candles
  m.door(14, 8, 1)
  m.floor(11, 3, 17, 7, 1, '.', 3)
  for (const x of [12, 14, 16]) m.prop(x, 3, 'terminal')
  m.prop(17, 7, 'generator')
  m.put(14, 5, 'r', 'k')
  for (const [x, y] of [[13.2, 5.5], [14.8, 5.5], [14, 4.4], [14, 6.6]]) m.prop(x, y, 'candles')
  m.prop(12.3, 6.6, 'blood')
  m.prop(12.4, 6.7, 'corpse')
  m.put(14, 4, '+')
  m.put(11, 4, 'c', 'v')
  // the commander's office
  m.door(21, 8, 1)
  m.floor(19, 3, 23, 7, 1, '.', 3)
  m.ftex(19, 3, 23, 7, 'w')
  m.prop(21, 4, 'table')
  m.prop(23, 3, 'locker')
  m.prop(19, 7, 'banner') // they've hung their colours in here already
  m.put(23, 6, 'H')
  m.put(22, 6, 'c', '<')
  // the infirmary
  m.door(5, 11, 1)
  m.floor(3, 12, 7, 16, 1, '.', 3)
  for (const [x, y] of [[3, 13], [3, 15], [7, 13], [7, 15]]) m.prop(x, y, 'table')
  m.prop(5, 14, 'blood')
  m.prop(4.8, 15.4, 'corpse')
  m.put(5, 13, '+')
  m.put(6, 16, 'h')
  // storage shutters in the corridor's south wall: they roll up when the keycard is taken
  for (const x of [18, 21]) {
    m.door(x, 11, 1, 'D', 'q')
    m.floor(x, 12, x, 12, 1, '.', 2.5)
    m.put(x, 12, 'c', 'g')
  }
  m.put(6, 9, '+')
  m.put(18, 10, '+')

  // The red door at the end of the corridor, out to the courtyard
  m.door(25, 9, 1, '1')
  m.floor(26, 9, 26, 9, 1, '.', 3)

  // The ritual courtyard: an altar, banners, stakes and a ring of candles round a blood pool
  m.floor(27, 3, 44, 17, 1, ',')
  m.ftex(27, 3, 44, 17, 'a')
  m.floor(33, 3, 37, 4, 1.5, ',')
  m.stex(33, 3, 37, 4, 'g')
  m.prop(35, 3, 'banner')
  m.prop(33, 3, 'brazier')
  m.prop(37, 3, 'brazier')
  for (const [x, y] of [[29, 5], [42, 5], [29, 15], [42, 15]]) m.prop(x, y, 'banner')
  for (const [x, y] of [[31, 7], [39, 7], [31, 13], [39, 13]]) m.prop(x, y, 'stake')
  m.prop(35, 10, 'blood')
  for (let k = 0; k < 8; k++) m.prop(35.5 + Math.cos((k / 8) * Math.PI * 2) * 2.2, 10.5 + Math.sin((k / 8) * Math.PI * 2) * 2.2, 'candles')
  m.prop(35, 6, 'skulls')
  m.prop(28, 16, 'skulls')
  m.tag(27, 8, 28, 11, 'z')
  m.put(35, 9, 'f', 'j')
  m.put(30, 11, 'c', 'j')
  m.put(41, 9, 'c', 'j')
  m.put(39, 16, 'c', '<')
  m.put(43, 4, 'o')
  m.put(43, 16, 'a')
  m.put(28, 4, 'H')

  // The lift house: the way down to the barracks
  m.floor(45, 9, 45, 9, 1, '.', 3)
  m.door(46, 9, 1)
  m.wtex(46, 6, 53, 13, 'M')
  m.floor(47, 7, 52, 12, 1, '.', 3.5)
  m.ftex(45, 9, 52, 12, 'g')
  m.ftex(47, 7, 52, 8, 'g')
  m.ctex(47, 7, 52, 12, 'i')
  m.prop(47, 7, 'pipes')
  m.prop(52, 12, 'generator')
  m.prop(47, 12, 'sandbags')
  m.put(50, 10, '+')
  m.walls(53, 9, 53, 9, 'X')

  // The motor pool: a tin garage off the yard, crates, a generator and barrels
  m.door(25, 24, 1)
  m.floor(26, 20, 38, 28, 1, '.', 4.5)
  m.wtex(25, 19, 39, 29, 'k')
  m.ftex(26, 20, 38, 28, 'c')
  m.ctex(26, 20, 38, 28, 'b')
  m.floor(28, 21, 29, 22, 2, '.', 4.5)
  m.floor(32, 26, 33, 27, 1.75, '.', 4.5)
  m.stex(28, 21, 33, 27, 'W')
  m.prop(31, 21, 'generator')
  m.prop(35, 21, 'pipes')
  for (const [x, y] of [[30, 25], [31, 25], [30, 26]]) m.put(x, y, 'o')
  m.prop(27, 27, 'table')
  m.prop(34, 24, 'corpse')
  m.put(29, 23, '+')
  m.put(34, 23, '+')
  m.put(28, 21, 'c', 'v')
  m.put(36, 27, 'c', '^')
  m.put(33, 20, 'c', 'n')
  m.put(27, 20, 's')
  // Secret: crates stacked like stairs up to the high shelf on the east wall, and a loose vent there
  m.floor(36, 24, 36, 24, 1.75, '.', 4.5)
  m.floor(37, 24, 37, 24, 2.5, '.', 4.5)
  m.floor(38, 21, 38, 24, 2.5, '.', 4.5)
  m.stex(36, 21, 38, 24, 'W')
  m.door(39, 22, 2.5, '%')
  m.floor(40, 21, 42, 23, 2.5, '*', 4)
  m.wtex(39, 20, 43, 24, 'k')
  m.put(41, 21, 'v')
  m.put(42, 23, 'a')
  // and the back door into the courtyard, behind the same red lock
  m.door(33, 19, 1, '1')
  m.floor(33, 18, 33, 18, 1, ',')

  return m.done({
    ...COMMON,
    id: '1-1', name: 'Outpost', music: 0, ambient: 0.45, floor: 'tiles', ceil: 'panel', outdoorFloor: 'dirt', angle: -60,
    stepTex: '#', par: 330,
    loadout: { bullets: 40, shells: 0, shotgun: false, weapon: 2 },
    intro: 'The outpost stopped answering at dawn. Get through the gate, find the red keycard, and take the lift down.',
    tagDefs: { q: { closet: true }, g: { ambush: true }, j: { ambush: true }, e: { only: 'easy' }, n: { only: 'normal' } },
    triggers: [
      { on: { pickup: 'k' }, do: [{ open: 'q' }, { wake: 'g' }, { message: 'The storage shutters roll up!' }] },
      { on: { enter: 'z' }, do: [{ wake: 'j' }, { message: 'They were in the middle of something.' }] },
    ],
  })
}

// ---------------------------------------------------------------------------
// 1-2 Barracks: the quarters under the outpost. The base's guard dogs have turned into hounds. You
// fight through the checkpoint, take the shotgun from the armory (the kennels open), get the red
// keycard from the officers' wing past the mess hall, and hold out in the parade hall.

function barracks() {
  const m = painter(56, 40)
  m.wtex(0, 0, 55, 39, 'c')

  // The lift down from the outpost, and the checkpoint corridor
  m.wtex(1, 16, 8, 23, 'M')
  m.floor(2, 17, 7, 22, 1, '.', 3.5)
  m.ftex(2, 17, 7, 22, 'g')
  m.ctex(2, 17, 7, 22, 'i')
  m.put(4, 19, 'P')
  m.put(5, 20, '+')
  m.prop(2, 17, 'pipes')
  m.door(8, 19, 1)
  m.floor(9, 18, 20, 20, 1, '.', 3)
  m.ftex(9, 18, 20, 20, 'c')
  for (const [x, y] of [[13, 18], [13, 20]]) m.prop(x, y, 'sandbags')
  m.prop(10.5, 19.6, 'corpse')
  m.prop(10.6, 19.5, 'blood')
  m.put(12, 19, '+')
  m.put(18, 19, 'd', '<')
  m.put(17, 18, 'c', '>') // faces away; you can get the drop on him

  // The central hall: everything opens off it
  m.floor(21, 12, 27, 26, 1, '.', 3.5)
  m.ftex(21, 12, 27, 26, 'c')
  m.prop(21, 12, 'terminal')
  m.prop(27, 25, 'locker')
  m.prop(21, 26, 'generator')
  m.prop(23.5, 22.5, 'blood')
  m.put(24, 15, '+')
  m.put(24, 23, '+')
  m.put(26, 13, 'c', 'v')
  m.put(22, 24, 'a')

  // The mess hall, with the kitchen behind a counter at its west end
  m.door(24, 11, 1)
  m.floor(16, 2, 34, 10, 1, '.', 4)
  m.ftex(16, 2, 34, 10, 'w')
  m.ctex(16, 2, 34, 10, 'b')
  m.wtex(15, 1, 20, 11, 't')
  m.ftex(16, 2, 19, 10, 't')
  m.floor(20, 2, 20, 5, 1.75, '.', 4)
  m.floor(20, 7, 20, 10, 1.75, '.', 4)
  m.stex(20, 2, 20, 10, 'W')
  m.prop(17, 2, 'crucible') // the kitchen's stockpot, still on the fire
  m.prop(16, 6, 'locker')
  m.prop(18, 10, 'table')
  for (const x of [23, 27, 31]) for (const y of [4, 8]) m.prop(x, y, 'table')
  m.prop(25.4, 6.6, 'corpse')
  m.prop(29.5, 3.4, 'corpse')
  m.prop(29.6, 3.5, 'blood')
  for (const [x, y] of [[18, 5], [25, 3], [25, 9], [31, 6]]) m.put(x, y, '+')
  m.put(22, 6, 'c', '>')
  m.put(29, 6, 'c', '<')
  m.put(33, 3, 'c', 'v')
  m.put(18, 8, 'c', 'n')
  m.put(33, 9, 'h')

  // The officers' wing, through the mess hall's east door: the red keycard is on the major's desk
  m.door(35, 6, 1)
  m.floor(36, 6, 37, 6, 1, '.', 3)
  m.floor(38, 2, 48, 10, 1, '.', 3.5)
  m.ftex(38, 2, 48, 10, 'w')
  m.ctex(38, 2, 48, 10, 'b')
  m.wtex(37, 1, 49, 11, '#')
  m.floor(44, 3, 47, 5, 1.5, '.', 3.5)
  m.stex(44, 3, 47, 5, 'W')
  m.prop(45, 3, 'table')
  m.put(46, 4, 'r')
  m.prop(47, 3, 'banner')
  m.prop(38, 2, 'locker')
  m.prop(40, 10, 'table')
  m.prop(42, 7, 'candles')
  m.prop(41.5, 7.5, 'blood')
  m.put(43, 6, '+')
  m.put(39, 8, '+')
  m.put(45, 8, 'f', '<')
  m.put(40, 4, 'c', '>')
  m.put(48, 10, 'H')

  // The dormitory: rows of bunks and lockers
  m.door(24, 27, 1)
  m.floor(16, 28, 34, 37, 1, '.', 3.5)
  m.ftex(16, 28, 34, 37, 'w')
  // bunks: waist-high wooden frames you can hop onto or duck behind
  for (const x of [18, 22, 26, 30]) {
    m.floor(x, 29, x + 1, 30, 1.6, '.', 3.5)
    m.floor(x, 35, x + 1, 36, 1.6, '.', 3.5)
    m.stex(x, 29, x + 1, 30, 'W')
    m.stex(x, 35, x + 1, 36, 'W')
  }
  for (const x of [17, 21, 25, 29, 33]) m.prop(x, 32, 'locker')
  m.prop(20.4, 33.4, 'corpse')
  m.prop(31.5, 30.5, 'blood')
  m.put(24, 30, '+')
  m.put(24, 35, '+')
  m.put(31, 33, 'c', '<')
  m.put(19, 34, 'd', '2')
  m.put(28, 31, 'c', '^')
  m.put(33, 37, 'a')
  // The showers, off the dorm: a cracked tile at the far end hides a stash
  m.door(15, 33, 1)
  m.floor(9, 30, 14, 36, 1, '.', 3)
  m.wtex(8, 29, 15, 37, 't')
  m.ftex(9, 30, 14, 36, 't')
  m.prop(12.5, 33.5, 'blood')
  m.put(11, 33, '+')
  m.put(10, 31, 'h')
  m.door(8, 33, 1, '%')
  m.floor(5, 32, 7, 34, 1, '*', 2.5)
  m.wtex(4, 31, 8, 35, 't')
  m.put(6, 32, 'v')
  m.put(6, 34, 'a')

  // The armory: the shotgun is on the rack platform; the kennel cages are in its walls
  m.door(28, 19, 1)
  m.wtex(28, 14, 37, 24, 'M')
  m.floor(29, 15, 36, 23, 1, '.', 3.5)
  m.ftex(29, 15, 36, 23, 'g')
  m.floor(33, 18, 35, 20, 1.5, '.', 3.5)
  m.stex(33, 18, 35, 20, 'M')
  m.put(34, 19, 'S', 'k')
  for (const [x, y] of [[29, 15], [31, 15], [36, 15], [29, 23], [36, 23]]) m.prop(x, y, 'locker')
  m.put(32, 19, '+')
  for (const [x, cy] of [[30, 13], [33, 13]]) {
    m.door(x, 14, 1, 'D', 'q')
    m.floor(x, cy, x, cy, 1, '.', 2.5)
    m.put(x, cy, 'd', 'g')
  }
  m.door(32, 24, 1, 'D', 'q')
  m.floor(32, 25, 32, 25, 1, '.', 2.5)
  m.put(32, 25, 'd', 'g')

  // The red door, out of the armory's east wall, into the parade hall
  m.door(37, 19, 1, '1')
  m.floor(38, 19, 38, 19, 1, '.', 3)
  m.put(38, 19, 's')
  m.door(39, 19, 1, 'D', 'L')
  m.floor(40, 13, 51, 27, 1, '.', 4.5)
  m.ftex(40, 13, 51, 27, 'c')
  m.floor(52, 13, 52, 27, 2, '.', 4.5) // the officers' balcony
  m.stex(52, 13, 52, 27, '#')
  for (const [x, y] of [[43, 16], [43, 23], [48, 16], [48, 23]]) m.block(x, y, x, y + 1, 'B')
  for (const [x, y] of [[40, 13], [51, 13], [40, 27]]) m.prop(x, y, 'banner')
  m.prop(45.5, 20.5, 'blood')
  m.prop(41, 20, 'sandbags')
  m.tag(42, 15, 50, 25, 'r')
  for (const [x, y] of [[41, 14], [50, 14], [41, 26], [50, 26]]) m.tag(x, y, x, y, 'x')
  for (const y of [15, 20, 25]) m.tag(52, y, 52, y, 'y')
  m.put(52, 13, 's')
  m.put(46, 15, '+')
  m.put(46, 25, '+')
  m.put(51, 20, 'h')
  // and out the south side to the freight lift
  m.door(46, 28, 1, 'D', 'L')
  m.floor(46, 29, 46, 31, 1, '.', 3)
  m.wtex(42, 31, 50, 38, 'M')
  m.floor(43, 32, 49, 37, 1, '.', 3.5)
  m.ftex(43, 32, 49, 37, 'g')
  m.ctex(43, 32, 49, 37, 'i')
  m.prop(43, 37, 'pipes')
  m.prop(49, 32, 'generator')
  m.put(46, 34, '+')
  m.put(48, 36, 'l')
  m.walls(50, 35, 50, 35, 'X')

  const hound = { kind: 'hound', at: 'x' }
  return m.done({
    ...COMMON,
    id: '1-2', name: 'Barracks', music: 0, ambient: 0.4, floor: 'wood', ceil: 'concrete', outdoorFloor: 'dirt', angle: 0,
    stepTex: '#', par: 360,
    loadout: { bullets: 50, shells: 0, shotgun: false, weapon: 2 },
    intro: 'The base dogs have turned into something else. The armory is past the central hall.',
    tagDefs: { q: { closet: true }, g: { ambush: true }, n: { only: 'normal' }, 2: { only: 'normal' } },
    triggers: [{ on: { pickup: 'k' }, do: [{ open: 'q' }, { wake: 'g' }, { message: 'The kennel cages!' }] }],
    lockdowns: [{
      room: 'r', doors: 'L',
      waves: [
        [hound, hound, hound, hound],
        [{ kind: 'cultist', at: 'y' }, { kind: 'cultist', at: 'y' }, hound, hound],
        [{ kind: 'fiend', at: 'x' }, { kind: 'cultist', at: 'y' }, { kind: 'cultist', at: 'y' }, hound],
      ],
    }],
  })
}

// ---------------------------------------------------------------------------
// 1-3 Foundry: the smelter the outpost guards. The freight lift opens on the ore dock; past it the
// smelting hall's pits are molten (jump and dash the gaps), the foreman's office holds the blue
// keycard, the casting floor the yellow one, and the yellow door lets you out onto the gate road.
// Falling in a pit costs a burn and a walk back up the stairs, never the run.

function foundry() {
  const m = painter(60, 30, 'B')
  m.ctex(0, 0, 59, 29, 'i')

  // The freight lift from the barracks
  m.wtex(1, 13, 7, 19, 'M')
  m.floor(2, 14, 6, 18, 2, '.', 5)
  m.ftex(2, 14, 6, 18, 'g')
  m.put(3, 16, 'P')
  m.put(4, 16, '+')
  m.prop(2, 14, 'pipes')
  m.door(7, 16, 2)

  // The ore dock: heaps of ore, crates, barrels, a generator
  m.floor(8, 10, 18, 22, 2, '.', 6)
  m.ftex(8, 10, 18, 22, 'c')
  m.wtex(7, 9, 19, 23, 'k')
  for (const [x, y] of [[9, 20], [10, 21], [12, 21], [17, 11]]) m.prop(x, y, 'boulder')
  m.floor(9, 11, 10, 12, 2.75, '.', 6)
  m.floor(15, 20, 16, 21, 2.75, '.', 6)
  m.stex(9, 11, 16, 21, 'W')
  m.prop(17, 16, 'generator')
  m.prop(13, 10, 'pipes')
  for (const [x, y] of [[11, 14], [12, 14]]) m.put(x, y, 'o')
  m.prop(14.5, 17.5, 'blood')
  m.prop(14.4, 17.6, 'corpse')
  m.put(13, 13, '+')
  m.put(13, 19, '+')
  m.put(12, 12, 'c', '>')
  m.put(17, 21, 'c', '^')
  m.put(16, 13, 'c', 'n')
  m.put(9, 22, 'h')
  m.door(19, 14, 2)

  // The smelting hall: a west ledge, a molten pit you dash across, the middle catwalk, a second
  // molten pit with a bridge at its south end, and the east floor
  m.floor(20, 6, 22, 21, 2, '.', 6)
  m.floor(23, 6, 27, 22, 0.5, '.', 6)
  m.floor(28, 6, 30, 22, 2, '.', 6)
  m.floor(31, 6, 35, 19, 0.5, '.', 6)
  m.floor(31, 20, 35, 22, 2, '.', 6)
  m.floor(36, 6, 39, 22, 2, '.', 6)
  m.ftex(20, 6, 39, 22, 'g')
  m.stex(20, 6, 39, 22, 'M')
  // Stairs out of the pits; both pits are molten except a cool rim that leads to them
  for (const [x, y, h] of [[23, 22, 0.75], [22, 22, 1], [21, 22, 1.25], [20, 22, 1.5], [20, 21, 1.75]]) m.floor(x, y, x, y, h, '.', 6)
  for (const [x, y, h] of [[31, 6, 0.75], [30, 6, 1], [30, 7, 1.25], [30, 8, 1.5], [30, 9, 1.75]]) m.floor(x, y, x, y, h, '.', 6)
  m.tag(24, 6, 27, 21, 'm')
  m.tag(32, 7, 35, 19, 'm')
  m.tag(22, 12, 22, 16, 't')
  for (const [x, y] of [[25, 9], [25, 16], [33, 11], [34, 17]]) m.prop(x, y, 'chains')
  for (const [x, y] of [[37, 7], [38, 21]]) m.prop(x, y, 'crucible')
  m.prop(20, 6, 'pipes')
  m.prop(39, 14, 'pipes')
  m.put(29, 11, 'f', '<')
  m.put(29, 17, 'c', '<')
  m.put(38, 12, 'f', '<')
  m.put(37, 18, 'c', '^')
  m.put(38, 16, 'c', 'n')
  m.put(31, 14, 'a')
  m.put(29, 21, 's')
  for (const [x, y] of [[21, 8], [29, 14], [37, 14]]) m.put(x, y, '+')
  m.put(26, 20, 'l')
  m.put(34, 8, 'l')
  // Secret: the control room off the north end of the middle catwalk, by the torch
  m.walls(26, 1, 30, 5, 'M')
  m.floor(27, 2, 29, 4, 2, '*', 3.5)
  m.door(28, 5, 2, '%')
  m.prop(27, 2, 'terminal')
  m.put(28, 2, 'v')
  m.put(29, 3, 'a')
  m.put(29, 6, 'l')

  // The foreman's office, north-east: the blue keycard
  m.door(40, 8, 2)
  m.floor(41, 6, 46, 11, 2, '.', 4)
  m.ftex(41, 6, 46, 11, 'w')
  m.ctex(41, 6, 46, 11, 'b')
  m.wtex(40, 5, 47, 12, '#')
  m.prop(43, 7, 'table')
  m.prop(46, 6, 'locker')
  m.prop(41, 11, 'terminal')
  m.prop(44.5, 9.5, 'blood')
  m.put(45, 11, 'b')
  m.put(44, 8, '+')
  m.put(42, 9, 'c', '>')
  m.put(46, 9, 'c', '<')
  m.put(41, 6, 's')

  // The casting floor, behind the blue door: a lava channel to jump, and the yellow keycard at the
  // far end of the catwalk
  m.door(40, 18, 2, '2')
  m.floor(41, 14, 52, 22, 2, '.', 6)
  m.ftex(41, 14, 52, 22, 'g')
  m.floor(41, 19, 52, 20, 1.75, '.', 6)
  m.tag(41, 19, 52, 20, 'm')
  for (let i = 0; i < 3; i++) m.floor(41 + i, 23, 41 + i, 23, 2.25 + i * 0.25, '.', 6)
  m.floor(44, 23, 52, 24, 3, '.', 6)
  m.stex(41, 14, 52, 24, 'M')
  m.block(45, 16, 46, 17, 'M')
  m.block(49, 16, 50, 17, 'M')
  for (const [x, y] of [[42, 15], [51, 21]]) m.prop(x, y, 'crucible')
  for (const [x, y] of [[44, 19.5], [48, 19.5]]) m.prop(x, y, 'chains')
  m.prop(47, 22, 'table') // a casting mould
  m.put(52, 24, 'y', 'k')
  m.put(48, 23, 'f', '<')
  m.put(51, 15, 'f', '<')
  m.put(47, 21, 'c', '^')
  m.put(47, 15, 'o')
  m.put(44, 17, 'o')
  m.put(42, 22, 's')
  m.put(52, 21, 'H')
  m.put(43, 18, '+')
  m.put(50, 18, '+')
  // Hounds come out of the east wall when the yellow card is taken
  for (const y of [15, 22]) {
    m.door(53, y, 2, 'D', 'q')
    m.floor(54, y, 54, y, 2, '.', 3.5)
    m.put(54, y, 'd', 'g')
  }

  // The yellow door out onto the gate road: the cult has marked the way
  m.door(47, 8, 2, '3')
  m.floor(48, 4, 57, 12, 2, ',')
  m.ftex(48, 4, 57, 12, 'a')
  m.wtex(47, 3, 58, 13, 'R')
  for (const [x, y] of [[50, 5], [50, 11], [55, 5], [55, 11]]) m.prop(x, y, 'stake')
  m.prop(53, 4, 'banner')
  m.prop(53, 12, 'banner')
  m.prop(49, 12, 'deadtree')
  m.prop(56, 6, 'skulls')
  m.prop(51.5, 8.5, 'corpse')
  m.put(54, 8, 'f', '<')
  m.put(52, 6, 'c', 'v')
  m.walls(58, 8, 58, 8, 'X')

  return m.done({
    ...COMMON,
    id: '1-3', name: 'Foundry', music: 1, ambient: 0.4, floor: 'grate', ceil: 'panel', outdoorFloor: 'dirt', angle: 0,
    stepTex: 'M', par: 420, skyWallTop: 5,
    loadout: { bullets: 50, shells: 10, shotgun: true, weapon: 2 },
    intro: 'The foundry still burns. Two keycards stand between you and the gate road.',
    tagDefs: { q: { closet: true }, g: { ambush: true }, n: { only: 'normal' }, m: { lava: true } },
    triggers: [
      { on: { enter: 't' }, do: [{ message: 'Molten pit! Jump, then dash across (Shift). Punch fireballs back with the fist.' }] },
      { on: { pickup: 'k' }, do: [{ open: 'q' }, { wake: 'g' }, { checkpoint: true }] },
    ],
  })
}

// ---------------------------------------------------------------------------
// 1-4 Hell Gate: a short way in, then the Warden's court. Pillars to hide behind, a raised ring in
// the middle and room to circle.

function hellGate() {
  const m = painter(34, 56, 'R')
  m.wtex(0, 0, 33, 55, 'v')

  // The end of the gate road: a canyon mouth under the red sky, the cult's stakes along it
  m.floor(21, 44, 31, 54, 1, ',')
  m.ftex(21, 44, 31, 54, 'a')
  m.put(27, 52, 'P')
  for (const [x, y] of [[23, 45], [29, 45], [23, 53], [30, 50]]) m.prop(x, y, 'stake')
  m.prop(31, 54, 'deadtree')
  m.prop(25, 47, 'skulls')
  m.prop(28.4, 48.5, 'corpse')
  m.prop(22, 50, 'brazier')
  m.put(30, 47, 'a')
  m.put(26, 45, 'c', 'v')

  // The excavation: a tunnel the cult dug, propped with timber, where the miners were left
  m.floor(9, 48, 20, 50, 1, '.', 3)
  m.floor(6, 40, 8, 50, 1, '.', 3)
  m.ftex(6, 40, 20, 50, 'm')
  m.ctex(6, 40, 20, 50, 'b')
  for (const [x, y] of [[17, 48], [12, 50], [7, 45]]) m.prop(x, y, 'chains')
  m.prop(14.5, 49.4, 'corpse')
  m.prop(14.6, 49.5, 'blood')
  m.prop(7.4, 43.4, 'corpse')
  m.prop(10, 48, 'candles')
  m.prop(8, 41, 'candles')
  m.prop(19, 50, 'boulder')
  m.put(16, 49, 'l')
  m.put(6, 47, 'l')
  m.put(11, 49, 'd', '>')
  m.put(7, 42, 'c', 'v')
  m.put(9, 50, 'h')

  // The cult's camp: a cavern split by a lava stream, two bridges over it
  m.floor(6, 30, 27, 39, 1, '.', 4.5)
  m.ftex(6, 30, 27, 39, 'm')
  m.ctex(6, 30, 27, 39, 'R')
  for (let x = 6; x <= 27; x++) {
    if (x === 10 || x === 11 || x === 22 || x === 23) continue
    m.floor(x, 35, x, 35, 0.5, '.', 4.5)
    m.tag(x, 35, x, 35, 'm')
  }
  for (const [x, y] of [[8, 31], [25, 31], [8, 38], [25, 38]]) m.prop(x, y, 'brazier')
  for (const [x, y] of [[14, 30], [19, 30]]) m.prop(x, y, 'banner')
  m.prop(16, 33, 'table')
  m.prop(16.5, 32, 'candles')
  m.prop(13, 38, 'skulls')
  m.prop(20, 37, 'stake')
  m.prop(26, 34, 'boulder')
  m.prop(9.5, 36.5, 'blood')
  m.put(12, 32, 'c', 'v')
  m.put(21, 33, 'c', 'v')
  m.put(24, 37, 'c', '<')
  m.put(17, 37, 'd', '<')
  m.put(14, 36, 'd', '<')
  m.put(17, 31, 'f', 'v')
  m.put(27, 39, 's')
  m.put(6, 30, 'a')
  m.put(27, 30, 'h')

  // The gate hall: a checkpoint and supplies before the Warden
  m.door(15, 29, 1)
  m.floor(13, 25, 18, 28, 1, '.', 3)
  m.wtex(12, 24, 19, 29, 'g')
  m.ftex(13, 25, 18, 28, 'a')
  m.tag(13, 25, 18, 28, 'K')
  m.put(18, 25, 's')
  m.put(13, 25, 'H')
  m.put(18, 28, 'a')
  m.put(16, 26, '+')
  m.prop(13, 27, 'candles')
  m.door(15, 24, 1)

  // The Warden's court: pillars around a raised ring, a lava moat with a bridge on each side
  m.floor(3, 2, 28, 23, 1, ',')
  m.wtex(2, 1, 29, 24, 'g')
  m.floor(10, 7, 21, 18, 1.25, ',')
  m.floor(11, 8, 20, 17, 1.5, ',')
  m.stex(10, 7, 21, 18, 'g')
  for (const [x, y] of [[7, 5], [23, 5], [7, 12], [23, 12], [7, 19], [23, 19]]) m.block(x, y, x + 1, y + 1, 'M')
  for (const [x, y] of [[12, 5], [19, 5], [12, 20], [19, 20]]) m.block(x, y, x, y, 'M')
  const bridge = (x, y) => (x === 9 || x === 22 ? y === 12 || y === 13 : x === 15 || x === 16)
  for (let y = 6; y <= 19; y++) {
    for (let x = 9; x <= 22; x++) {
      if ((x !== 9 && x !== 22 && y !== 6 && y !== 19) || bridge(x, y)) continue
      m.floor(x, y, x, y, 0.75, ',')
      m.tag(x, y, x, y, 'm')
    }
  }
  m.put(16, 11, 'Z', 'v')
  for (const [x, y] of [[4, 3], [27, 3], [15, 3]]) m.tag(x, y, x, y, 'h')
  for (const [x, y] of [[3, 2], [28, 2], [3, 23], [28, 23]]) m.prop(x, y, 'brazier')
  for (const [x, y] of [[6, 5], [25, 5], [6, 20], [25, 20]]) m.prop(x, y, 'banner')
  for (const [x, y] of [[4, 8], [27, 8], [4, 17], [27, 17]]) m.prop(x, y, 'stake')
  m.prop(15.5, 12.5, 'skulls')
  m.prop(10, 3, 'skulls')
  m.put(4, 12, 's')
  m.put(28, 12, 's')
  m.put(4, 22, 'H')
  m.put(28, 22, 'a')
  m.put(15, 2, 'a')
  m.put(5, 9, 'o')
  m.put(26, 16, 'o')
  for (const [x, y] of [[10, 6], [21, 6], [10, 19], [21, 19]]) m.put(x, y, 'l')

  // Secret: a short dead-end passage west of the gate hall, lit by a lamp, with a cracked wall at its end
  m.floor(10, 27, 12, 27, 1, '.', 2.5)
  m.put(11, 27, '+')
  m.walls(5, 25, 8, 29, 'W')
  m.floor(6, 26, 8, 28, 1, '*', 3)
  m.door(9, 27, 1, '%')
  m.put(7, 27, 'v')
  m.put(7, 26, 's')
  m.put(8, 28, 'a')

  return m.done({
    ...COMMON,
    id: '1-4', name: 'Hell Gate', music: 2, ambient: 0.38, floor: 'ash', ceil: 'rock', outdoorFloor: 'ash', angle: 180,
    stepTex: 'v', skyWallTop: 5, fog: [0.07, 0.012, 0.008], fogDensity: 0.04, objective: 'boss', par: 420,
    loadout: { bullets: 70, shells: 20, shotgun: true, weapon: 3 },
    intro: 'The gate road ends at their diggings. The Warden waits beyond the camp.',
    boss: { adds: 'h', hounds: 3 },
    tagDefs: { m: { lava: true } },
    triggers: [{ on: { enter: 'K' }, do: [{ checkpoint: true }, { message: 'The Warden is beyond this door.' }] }],
  })
}

export const LEVELS = [outpost(), barracks(), foundry(), hellGate()]
