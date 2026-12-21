// The parser that turns a map into grids the game can use. The maps are in v3/levels.js.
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
const THING_CH = 'PcfdZolhHaAsSvwrby+'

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
