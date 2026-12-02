// STUB levels.js for engine tests: follows SPEC-v3 (TRAP, lava, K/N walls, triggers, par).
export const T = { FLOOR: 0, WALL: 1, DOOR: 2, SECRET: 3, EXIT: 4, TRAP: 5 }
export const WALL_TEX = { '#': 0, B: 1, M: 2, T: 3, R: 4, W: 5, K: 11, N: 12 }
export const DOOR_TEX = 6
export const EXIT_TEX = 10
export const FLOOR_TEX = { tiles: 0, grate: 1, wood: 2, rock: 3, dirt: 4, lava: 5 }
export const CEIL_TEX = { panel: 0, rock: 1, lamp: 2 }

const DOOR_LOCK = { D: 0, 1: 1, 2: 2, 3: 3 }
const FLOOR_CH = '.,*~'
const THING_CH = 'PcfuzQolhHaAsSvwrbyGLeEO+'

// The engine test map (26 x 15). See test.mjs for the coordinates it relies on.
export const TEST_ROWS = [
  '##########################',
  '#P.....#..........~~~....#',
  '#..+..l#..........~~~....#',
  '#.hHaA.D..c.......~~~....#',
  '#.sSvw.#..f..u...z.......#',
  '#.rbyG.#....o.....+......#',
  '#.LeEO.#.................#',
  '#......#..o..............#',
  '#......#.................#',
  '###%#####N#####.####1#####',
  '#*****KK........K.......&X',
  '#**+**KK...c....K...Q...N#',
  '#*****KK..f.....K.......N#',
  '#*****KK........K..O....N#',
  'NNNNNNNNNNNNNNNNNNNNNNNNNN',
]
export const TEST_TRIGGERS = [
  { id: 'arena', area: [8, 10, 15, 13], closes: [[15, 9]], spawn: [{ ch: 'c', x: 9, y: 13 }, { ch: 'u', x: 14, y: 13 }], wake: [8, 10, 15, 13], message: 'The arena seals behind you!' },
  { id: 'arenaOut', onClear: 'arena', opens: [[15, 9]], message: 'The way out grinds open.' },
  { id: 'ambush', onPickup: 'G', spawn: [{ ch: 'u', x: 4, y: 7 }], message: 'Something comes for the gun...' },
  { id: 'bossRoom', area: [17, 10, 23, 13], wake: [17, 10, 23, 13], music: 3, message: 'The Warden wakes.' },
  { id: 'bossDead', onKill: 'Q', opens: [[24, 10]], message: 'The exit is open.' },
]

const level = (name, music, par) => ({
  name, music, ambient: 0.5, floor: 'tiles', ceil: 'panel', outdoorFloor: 'dirt', angle: 0, par,
  rows: TEST_ROWS, triggers: TEST_TRIGGERS,
})
export const LEVELS = [level('Test One', 0, 60), level('Test Two', 1, 90), level('Test Three', 2, 120), level('The Maw', 2, 300)]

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
  const hazard = new Uint8Array(n)
  const secretFloor = new Uint8Array(n)
  const lamps = []
  const things = []
  let start = null
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const ch = rows[y][x]
      const i = y * mw + x
      const edge = x === 0 || y === 0 || x === mw - 1 || y === mh - 1
      if (ch in WALL_TEX) { tile[i] = T.WALL; tex[i] = WALL_TEX[ch]; continue }
      if (ch === 'X') { tile[i] = T.EXIT; tex[i] = EXIT_TEX; continue }
      if (edge) throw new Error(`${def.name}: "${ch}" at ${x},${y} is on the edge`)
      if (ch in DOOR_LOCK) { tile[i] = T.DOOR; lock[i] = DOOR_LOCK[ch]; tex[i] = DOOR_TEX + lock[i]; continue }
      if (ch === '%') { tile[i] = T.SECRET; continue }
      if (ch === '&') { tile[i] = T.TRAP; continue }
      let floorCh = ch
      if (THING_CH.includes(ch)) {
        let k = x - 1
        while (k >= 0 && THING_CH.includes(rows[y][k])) k--
        floorCh = k >= 0 && FLOOR_CH.includes(rows[y][k]) ? rows[y][k] : '.'
        if (ch === 'P') start = { x: x + 0.5, y: y + 0.5 }
        else if (ch === '+') lamps.push({ x, y })
        else things.push({ ch, x: x + 0.5, y: y + 0.5 })
      } else if (!FLOOR_CH.includes(ch)) throw new Error(`${def.name}: unknown map character "${ch}" at ${x},${y}`)
      tile[i] = T.FLOOR
      outdoor[i] = floorCh === ',' ? 1 : 0
      hazard[i] = floorCh === '~' ? 1 : 0
      secretFloor[i] = floorCh === '*' ? 1 : 0
    }
  }
  if (!start) throw new Error(`${def.name}: no player start`)
  for (let i = 0; i < n; i++) {
    if (tile[i] !== T.SECRET && tile[i] !== T.TRAP) continue
    const x = i % mw
    const y = (i / mw) | 0
    const near = [x > 0 ? i - 1 : -1, x < mw - 1 ? i + 1 : -1, y > 0 ? i - mw : -1, y < mh - 1 ? i + mw : -1].find((j) => j >= 0 && tile[j] === T.WALL)
    tex[i] = near === undefined ? 0 : tex[near]
  }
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
        if (j >= 0 && j < n && secretFloor[j] && secretId[j] < 0) { secretId[j] = secretsTotal; stack.push(j) }
      }
    }
    secretsTotal++
  }
  const triggers = (def.triggers || []).map((t) => ({ ...t }))
  return { mw, mh, tile, tex, lock, outdoor, hazard, secretId, secretsTotal, lamps, things, start, triggers }
}
