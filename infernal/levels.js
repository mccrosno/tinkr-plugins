// The three maps of Infernal, and the parser that turns one into grids the game can use.
//
// Legend
//   Walls:  # stone   B brick   M metal   T tech panel   R hell rock   W wood
//   Doors:  D door    1 red-key door   2 blue-key door   3 yellow-key door
//           % secret door (looks like the wall beside it)
//   X       exit switch (a wall you press E on)
//   Floors: . indoor   , outdoor (open sky)   * secret area (counts when you walk in)
//   Things: P player start   c cultist   f fiend   o barrel   l torch   + ceiling lamp
//           h health vial    H medkit    a magazine   A ammo box   s shells   S shotgun
//           v armor vest     w armor bonus   r red key   b blue key   y yellow key
// A thing stands on the same kind of floor as the nearest floor character to its left.

export const T = { FLOOR: 0, WALL: 1, DOOR: 2, SECRET: 3, EXIT: 4 }

// Indexes into the wall textures built in art.js.
export const WALL_TEX = { '#': 0, B: 1, M: 2, T: 3, R: 4, W: 5 }
export const DOOR_TEX = 6 // + lock (0 plain, 1 red, 2 blue, 3 yellow)
export const EXIT_TEX = 10
// Floor and ceiling texture indexes.
export const FLOOR_TEX = { tiles: 0, grate: 1, wood: 2, rock: 3, dirt: 4 }
export const CEIL_TEX = { panel: 0, rock: 1, lamp: 2 }

const DOOR_LOCK = { D: 0, 1: 1, 2: 2, 3: 3 }
const FLOOR_CH = '.,*'
const THING_CH = 'PcfdZolhHaAsSvwrby+' // d (hound) and Z (the Warden) are only on v3's maps

const r = (ch, n) => ch.repeat(n)

export const LEVELS = [
  {
    name: 'Outpost',
    music: 0,
    ambient: 0.5,
    floor: 'tiles',
    ceil: 'panel',
    outdoorFloor: 'dirt',
    angle: 0,
    rows: [
      r('#', 32),
      '#' + '.......' + '######' + 'M' + '...+.......+....' + 'M',
      '#' + '...+...' + '######' + 'M' + '..o.......c.....' + 'M',
      '#' + '.a.....' + 'D' + '.....' + 'D' + '....M...M...M...' + 'M',
      '#' + '.P.....' + '######' + 'M' + '.........w....c.' + 'M',
      '#' + '.......' + '######' + 'M' + '..c.............' + 'M',
      '#' + '.......' + '######' + 'M' + '....M...M...M...' + 'M',
      '####D###' + '######' + 'M' + 'o.......+....o..' + 'M',
      '#' + '...c...' + '######' + 'M' + '...........c....' + 'M',
      '#' + '.......' + '######' + 'M' + 'a.............h.' + 'M',
      '#' + '.S.....' + '######' + 'M' + 'MMMMMMM' + 'D' + 'MMMMMMMMM',
      '#' + '.....s.' + '#######' + ',,,,,,,,,,,,,,,,' + '#',
      '#' + '.......' + '#######' + ',,f,,,,,,,,,,,,,' + '#',
      '#' + '...h...' + '#######' + ',,,,,,o,,,,,,,,,' + '#',
      '####%###' + '######' + '#' + ',,,,,,,,,,c,,,,,' + '#',
      '#' + '**v*H*' + '#' + '......' + '#' + ',,,,,,,,,,,,,,,,' + '#',
      '#' + '******' + '#' + '..f...' + '#' + ',,,,H,,,,,,,,f,,' + '#',
      '#' + '***+**' + '#' + '......' + '#' + ',,,,,,,,,,,,,,,,' + '#',
      '########' + '......' + '#' + ',,,,,,,,,,,,o,,,' + '#',
      '########' + '......' + '1' + ',,,,,c,,,,,,,,,,' + '#',
      '#######X' + '......' + '#' + ',,,,,,,,,,,,,,,,' + '#',
      '########' + '..+...' + '#' + ',s,,,,,,,,,,,,r,' + '#',
      '########' + '......' + '#' + ',,,,,,,,,,,,,,,,' + '#',
      r('#', 32),
    ],
  },
  {
    name: 'Foundry',
    music: 1,
    ambient: 0.45,
    floor: 'grate',
    ceil: 'panel',
    outdoorFloor: 'dirt',
    angle: 0,
    rows: [
      r('B', 32),
      'B' + '..+...' + 'B' + '.....+.........+.......' + 'B',
      'B' + '......' + 'B' + '..c.........o.......c..' + 'B',
      'B' + '.P....' + 'D' + '......................a' + 'B',
      'B' + '...a..' + 'B' + '.......f...............' + 'B',
      'B' + '......' + 'B' + '...h.......c...........' + 'B',
      'BBB' + 'D' + r('B', 11) + 'D' + r('B', 16),
      'B' + '......' + 'B' + '...+........+...' + 'M' + '..+...' + 'B',
      'B' + '..c...' + 'B' + '................' + 'M' + '..f...' + 'B',
      'B' + '......' + 'B' + '...T....T...T...' + 'M' + '......' + 'B',
      'B' + '.s....' + 'B' + '......c.........' + 'M' + '....H.' + 'B',
      'B' + '......' + 'D' + '.o............c.' + '2' + '...y..' + 'B',
      'B' + '....c.' + 'B' + '........f.......' + 'M' + '......' + 'B',
      'B' + '......' + 'B' + '.......A........' + 'M' + '.a....' + 'B',
      'B' + '.h....' + 'B' + '...T....T...T...' + 'M' + '......' + 'B',
      'B' + '......' + 'B' + '..w.........o...' + 'M' + '......' + 'B',
      'B' + '...s..' + 'B' + '....+.......+...' + 'M' + '......' + 'B',
      r('B', 11) + '3' + r('B', 8) + 'D' + r('B', 11),
      'B' + '.....+.....+..' + 'B' + ',,,,,,,,,' + 'R' + '*v**A' + 'B',
      'B' + '..c.........f.' + 'B' + ',,f,,,,,,' + 'R' + '**+**' + 'B',
      'B' + '..............' + 'B' + ',,,,,,,,,' + 'RRR%RR' + 'B',
      'B' + '......o.......' + 'B' + ',,,,,,o,,,,,c,,' + 'B',
      'B' + '...H..........' + 'B' + ',,c,,,,,s,,,,,,' + 'B',
      'B' + '..........c...' + 'B' + ',,,,,,,,,,,f,,,' + 'B',
      'B' + '..............' + 'B' + ',,,,b,,,,,,,,,,' + 'B',
      r('B', 5) + 'X' + r('B', 26),
    ],
  },
  {
    name: 'Hell Gate',
    music: 2,
    ambient: 0.4,
    floor: 'rock',
    ceil: 'rock',
    outdoorFloor: 'rock',
    angle: 90,
    rows: [
      r('R', 32),
      'R' + '..+...' + 'R' + '***' + r('R', 21),
      'R' + '......' + 'R' + '*H*' + r('R', 21),
      'R' + '.P....' + '%' + '*v*' + r('R', 21),
      'R' + '..a...' + 'R' + '*A*' + r('R', 21),
      'R' + '......' + 'R' + '*+*' + r('R', 21),
      'RRR' + 'D' + r('R', 28),
      'R' + ',,,,,,,,,,,,,,,,,,,,,,' + 'M' + '..+....' + 'R',
      'R' + ',,,c,,,,,,,,,,,,f,,,,,' + 'M' + '.......' + 'R',
      'R' + ',,,,,,RR,,,,,,,RR,,,,,' + 'M' + '.c.....' + 'R',
      'R' + ',o,,,,RR,,,c,,,RR,,,o,' + 'M' + '.....s.' + 'R',
      'R' + ',,,,,,,,,,,,,,,,,,,,,,' + 'M' + '....f..' + 'R',
      'R' + ',,,f,,,,,,,s,,,,,,,,,,' + 'D' + '.......' + 'R',
      'R' + ',,,,,,,,,,,,,,,,,,,,,,' + 'M' + '...r...' + 'R',
      'R' + ',,,,,,RR,,,,,,,RR,,,,,' + 'M' + '.......' + 'R',
      'R' + ',,,,,,RR,,,f,,,RR,,c,,' + 'M' + '.a...c.' + 'R',
      'R' + ',,H,,,,,,,,,,,,,,,,o,,' + 'M' + '.......' + 'R',
      'R' + ',,,,,c,,,,,,,,,,,,,,,,' + 'M' + '..+....' + 'R',
      r('R', 15) + '1' + r('R', 16),
      r('R', 8) + '...+........+...' + r('R', 8),
      r('R', 8) + '..c..........c..' + r('R', 8),
      r('R', 8) + '....l......l....' + r('R', 8),
      r('R', 8) + '......f.........' + r('R', 8),
      r('R', 8) + '................' + r('R', 8),
      r('R', 8) + '....l......l....' + r('R', 8),
      r('R', 15) + 'X' + r('R', 16),
    ],
  },
]

/**
 * Turns a level definition into flat grids (index = y * mw + x).
 * Throws on a malformed map, so a mistake shows up as a load error instead of odd play.
 */
export function parseLevel(def) {
  const rows = def.rows
  const mh = rows.length
  const mw = rows[0].length
  rows.forEach((row, y) => {
    if (row.length !== mw) throw new Error(`${def.name}: row ${y} is ${row.length} wide, expected ${mw}`)
  })
  const n = mw * mh
  const tile = new Uint8Array(n)
  const tex = new Uint8Array(n)
  const lock = new Uint8Array(n)
  const outdoor = new Uint8Array(n)
  const secretFloor = new Uint8Array(n)
  const lamps = []
  const things = []
  let start = null

  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const ch = rows[y][x]
      const i = y * mw + x
      const edge = x === 0 || y === 0 || x === mw - 1 || y === mh - 1
      if (ch in WALL_TEX) {
        tile[i] = T.WALL
        tex[i] = WALL_TEX[ch]
        continue
      }
      if (ch === 'X') {
        tile[i] = T.EXIT
        tex[i] = EXIT_TEX
        continue
      }
      if (edge) throw new Error(`${def.name}: "${ch}" at ${x},${y} is on the edge, which must be wall`)
      if (ch in DOOR_LOCK) {
        tile[i] = T.DOOR
        lock[i] = DOOR_LOCK[ch]
        tex[i] = DOOR_TEX + lock[i]
        continue
      }
      if (ch === '%') {
        tile[i] = T.SECRET
        continue
      }
      let floorCh = ch
      if (THING_CH.includes(ch)) {
        let k = x - 1
        while (k >= 0 && THING_CH.includes(rows[y][k])) k--
        floorCh = k >= 0 && FLOOR_CH.includes(rows[y][k]) ? rows[y][k] : '.'
        if (ch === 'P') start = { x: x + 0.5, y: y + 0.5 }
        else if (ch === '+') lamps.push({ x, y })
        else things.push({ ch, x: x + 0.5, y: y + 0.5 })
      } else if (!FLOOR_CH.includes(ch)) {
        throw new Error(`${def.name}: unknown map character "${ch}" at ${x},${y}`)
      }
      tile[i] = T.FLOOR
      outdoor[i] = floorCh === ',' ? 1 : 0
      secretFloor[i] = floorCh === '*' ? 1 : 0
    }
  }
  if (!start) throw new Error(`${def.name}: no player start (P)`)

  // A secret door wears the texture of a wall beside it.
  for (let i = 0; i < n; i++) {
    if (tile[i] !== T.SECRET) continue
    const x = i % mw
    const y = (i / mw) | 0
    const beside = [x > 0 ? i - 1 : -1, x < mw - 1 ? i + 1 : -1, y > 0 ? i - mw : -1, y < mh - 1 ? i + mw : -1]
    const near = beside.find((j) => j >= 0 && tile[j] === T.WALL)
    tex[i] = near === undefined ? 0 : tex[near]
  }

  // Each connected patch of secret floor is one secret.
  const secretId = new Int16Array(n).fill(-1)
  let secretsTotal = 0
  for (let i = 0; i < n; i++) {
    if (!secretFloor[i] || secretId[i] >= 0) continue
    const stack = [i]
    secretId[i] = secretsTotal
    while (stack.length) {
      const c = stack.pop()
      const cx = c % mw
      for (const j of [cx > 0 ? c - 1 : -1, cx < mw - 1 ? c + 1 : -1, c - mw, c + mw]) {
        if (j >= 0 && j < n && secretFloor[j] && secretId[j] < 0) {
          secretId[j] = secretsTotal
          stack.push(j)
        }
      }
    }
    secretsTotal++
  }

  return { mw, mh, tile, tex, lock, outdoor, secretId, secretsTotal, lamps, things, start }
}
