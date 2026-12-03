// The map checker: can this level be finished, can everything in it be reached, and can you get
// stuck? Pure code, run by the Node tests. It walks the grid the way the player can: steps, jumps,
// drops, and running jumps with a dash over gaps. It proves a level can be completed, not that it's
// any good.

import { parseWorld, isDoorCell, FACING, T } from './world.js'
import { TUNING } from './sim.js'
import { PROPS } from './props.js'

const KEY_CH = { r: 0, b: 1, y: 2 }
const KEY_NAMES = ['red', 'blue', 'yellow']
// Measured with sim.js: a running jump alone clears 4 cells, and with a dash 6 comfortably.
const MAX_GAP = 6
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]]

const thingCell = (w, t) => (t.y | 0) * w.mw + (t.x | 0)
const cellsTagged = (w, tag) => {
  const out = []
  for (let i = 0; i < w.n; i++) if (w.tags[i] === tag) out.push(i)
  return out
}

// The cells you can get to directly from cell c.
export function moves(w, c, open) {
  const x = c % w.mw
  const y = (c / w.mw) | 0
  const from = w.floorH[c]
  const ceil = (i) => (w.outdoor[i] ? Infinity : w.ceilH[i])
  const out = []
  for (const [dx, dy] of DIRS) {
    for (let gap = 0; gap <= MAX_GAP; gap++) {
      const nx = x + dx * (gap + 1)
      const ny = y + dy * (gap + 1)
      if (nx < 0 || ny < 0 || nx >= w.mw || ny >= w.mh) break
      const j = ny * w.mw + nx
      if (!open(j)) break
      const to = w.floorH[j]
      const rise = to - from
      if (gap === 0) {
        // Headroom both where you leave from and where you arrive.
        const need = Math.max(from, to) + TUNING.playerHeight
        const takeoff = rise > TUNING.stepHeight ? to - TUNING.stepHeight + TUNING.playerHeight : from + TUNING.playerHeight
        if (rise <= TUNING.jumpHeight + 1e-6 && ceil(j) >= need - 1e-6 && ceil(c) >= takeoff - 1e-6) out.push(j)
        continue
      }
      // Crossing a gap only matters over cells too low to walk on, with room to jump above them.
      const mid = (y + dy * gap) * w.mw + (x + dx * gap)
      if (!(w.floorH[mid] < from - TUNING.stepHeight) || ceil(mid) < from + 1.8) break
      if (rise <= TUNING.stepHeight + 1e-6 && ceil(j) >= to + TUNING.playerHeight) out.push(j)
    }
  }
  return out
}

// Which cells can be walked on or through, given the keys held and whether secret doors open.
function opener(w, keys, secrets) {
  const blocked = new Uint8Array(w.n)
  for (const t of w.things) if (t.ch === 'o' || t.ch === 'l') blocked[thingCell(w, t)] = 1
  for (const p of w.props) if (PROPS[p.kind].block) blocked[thingCell(w, p)] = 1
  const triggered = new Set(w.triggers.flatMap((t) => (t.do || []).map((a) => a.open)).filter(Boolean))
  return (i) => {
    if (w.tile[i] === T.FLOOR) return !blocked[i]
    if (!isDoorCell(w, i)) return false
    if (w.tagDefs[w.tags[i]]?.closet) return triggered.has(w.tags[i])
    if (w.tile[i] === T.SECRET) return secrets
    return !w.lock[i] || keys[w.lock[i] - 1]
  }
}

function flood(w, start, open) {
  const seen = new Uint8Array(w.n)
  const q = [start]
  seen[start] = 1
  for (let h = 0; h < q.length; h++) {
    for (const j of moves(w, q[h], open)) {
      if (!seen[j]) {
        seen[j] = 1
        q.push(j)
      }
    }
  }
  return seen
}

/** Everywhere reachable from the start, picking up keys on the way. */
function explore(w, secrets) {
  const keys = [false, false, false]
  for (;;) {
    const seen = flood(w, (w.start.y | 0) * w.mw + (w.start.x | 0), opener(w, keys, secrets))
    let found = false
    for (const t of w.things) {
      const k = KEY_CH[t.ch]
      if (k !== undefined && !keys[k] && seen[thingCell(w, t)]) {
        keys[k] = true
        found = true
      }
    }
    if (!found) return { seen, keys }
  }
}

// Every reachable place must still have a way to the goal, or you could get stuck there.
function softLocks(w, reached, goals) {
  const open = opener(w, [true, true, true], true)
  const back = Array.from({ length: w.n }, () => [])
  for (let c = 0; c < w.n; c++) {
    if (!reached[c]) continue
    for (const j of moves(w, c, open)) back[j].push(c)
  }
  const ok = new Uint8Array(w.n)
  const q = goals.filter((g) => reached[g])
  for (const g of q) ok[g] = 1
  for (let h = 0; h < q.length; h++) {
    for (const c of back[q[h]]) {
      if (!ok[c]) {
        ok[c] = 1
        q.push(c)
      }
    }
  }
  const stuck = []
  for (let c = 0; c < w.n; c++) if (reached[c] && !ok[c]) stuck.push(c)
  return stuck
}

/** Returns a list of what's wrong with a level; an empty list means it passes. */
export function checkLevel(def) {
  let w
  try {
    w = parseWorld(def)
  } catch (err) {
    return [err.message]
  }
  const problems = []
  const where = (i) => `${i % w.mw},${(i / w.mw) | 0}`
  const all = explore(w, true)
  const main = explore(w, false)

  // --- The goal
  let goals = []
  const warden = w.things.find((t) => t.ch === 'Z')
  if (def.objective === 'boss') {
    if (!warden) problems.push('a boss level needs a Warden (Z)')
    if (w.tile.includes(T.EXIT)) problems.push('a boss level has no exit switch')
    if (warden) {
      goals = [thingCell(w, warden)]
      if (!main.seen[goals[0]]) problems.push('the Warden can\'t be reached')
    }
  } else {
    for (let i = 0; i < w.n; i++) {
      if (w.tile[i] !== T.EXIT) continue
      goals.push(...[i - 1, i + 1, i - w.mw, i + w.mw].filter((j) => j >= 0 && j < w.n && w.tile[j] === T.FLOOR))
    }
    if (!w.tile.includes(T.EXIT)) problems.push('there is no exit switch')
    else if (!goals.some((g) => all.seen[g])) problems.push('the exit switch can\'t be reached')
    else if (!goals.some((g) => main.seen[g])) problems.push('the way to the exit goes through a secret')
  }

  // --- Keys and things
  for (let i = 0; i < w.n; i++) {
    const k = w.lock[i] - 1
    if (w.tile[i] === T.DOOR && k >= 0 && !all.keys[k]) {
      problems.push(`there's a ${KEY_NAMES[k]} door but its key can't be reached`)
      break
    }
  }
  for (const t of w.things) {
    if (t.ch === 'o' || t.ch === 'l') continue
    if (!all.seen[thingCell(w, t)]) problems.push(`"${t.ch}" at ${t.x | 0},${t.y | 0} can't be reached`)
  }

  // --- The parser gives a thing the floor of the character to its left, so one at the left edge of a
  // sky or secret area would quietly become an indoor tile.
  for (const t of w.things) {
    const i = thingCell(w, t)
    const right = def.rows[t.y | 0][(t.x | 0) + 1]
    if (!w.outdoor[i] && w.secretId[i] < 0 && (right === ',' || right === '*')) problems.push(`"${t.ch}" at ${where(i)} is at the left edge of ${right === ',' ? 'open sky' : 'a secret'}`)
  }

  // --- Doors sit between two walls
  for (let i = 0; i < w.n; i++) {
    if (!isDoorCell(w, i)) continue
    const wall = (j) => w.tile[j] === T.WALL
    if (!((wall(i - 1) && wall(i + 1)) || (wall(i - w.mw) && wall(i + w.mw)))) problems.push(`the door at ${where(i)} isn't set between two walls`)
  }

  // --- Secrets
  if (w.secretsTotal !== 1) problems.push(`expected exactly one secret, found ${w.secretsTotal}`)
  else if (!w.secretId.some((id, i) => id === 0 && all.seen[i])) problems.push('the secret can\'t be reached')
  else if (w.secretId.some((id, i) => id === 0 && main.seen[i])) problems.push('the secret can be walked into without finding its door')

  // --- Tags
  const used = new Set()
  const use = (tag) => tag !== undefined && used.add(tag)
  for (const t of w.triggers) {
    use(t.on.enter)
    use(t.on.pickup)
    use(t.on.cleared)
    for (const a of t.do || []) {
      use(a.open)
      use(a.wake)
    }
  }
  for (const l of w.lockdowns) {
    use(l.room)
    use(l.doors)
    for (const wave of l.waves) for (const spawn of wave) use(spawn.at)
  }
  use(def.boss?.adds)
  const onMap = new Set(w.tags.filter((t) => t && !(t in FACING)))
  for (const tag of used) if (!onMap.has(tag)) problems.push(`tag "${tag}" is used but isn't on the map`)
  for (const tag of onMap) if (!used.has(tag) && !w.tagDefs[tag]) problems.push(`tag "${tag}" is on the map but nothing uses it`)

  // --- Triggers need something to set them off
  for (const t of w.triggers) {
    const { pickup, cleared, enter } = t.on
    if (pickup !== undefined && !w.things.some((o) => o.tag === pickup && !'cfdZol'.includes(o.ch))) problems.push(`no item is tagged "${pickup}"`)
    if (cleared !== undefined && !w.things.some((o) => o.tag === cleared && 'cfdZ'.includes(o.ch))) problems.push(`no enemy is tagged "${cleared}"`)
    if (enter !== undefined && !cellsTagged(w, enter).some((i) => all.seen[i])) problems.push(`the player can't step on "${enter}"`)
  }

  // --- Lockdowns: with its doors shut there's no way out, and enemies appear inside
  for (const l of w.lockdowns) {
    const doors = cellsTagged(w, l.doors).filter((i) => isDoorCell(w, i))
    const room = cellsTagged(w, l.room)
    if (!doors.length) problems.push(`lockdown doors "${l.doors}" are not on any door`)
    if (!room.length) continue
    const shut = new Set(doors)
    const open = opener(w, [true, true, true], false)
    const inside = flood(w, room[0], (i) => !shut.has(i) && open(i))
    // Another door still open to you means there's a way out.
    const leaks = inside.some((v, i) => v && isDoorCell(w, i))
    if (leaks || inside[(w.start.y | 0) * w.mw + (w.start.x | 0)]) problems.push(`lockdown room "${l.room}" doesn't seal`)
    for (const i of room) if (!inside[i]) problems.push(`lockdown room cell ${where(i)} is outside the sealed room`)
    for (const d of doors) if ([d - 1, d + 1, d - w.mw, d + w.mw].some((j) => w.tags[j] === l.room)) problems.push(`lockdown room "${l.room}" reaches into the doorway at ${where(d)}`)
    for (const wave of l.waves) {
      for (const spawn of wave) {
        if (cellsTagged(w, spawn.at).some((i) => !inside[i] || w.tile[i] !== T.FLOOR)) problems.push(`spawn spot "${spawn.at}" is not open floor inside the room`)
      }
    }
  }
  if (def.boss?.adds) {
    for (const i of cellsTagged(w, def.boss.adds)) if (w.tile[i] !== T.FLOOR || !main.seen[i]) problems.push(`boss spawn spot ${where(i)} is not reachable floor`)
  }

  // --- Soft locks
  const stuck = softLocks(w, all.seen, goals)
  if (goals.length && stuck.length) problems.push(`you can get stuck at ${stuck.slice(0, 4).map(where).join(' ')}${stuck.length > 4 ? ` and ${stuck.length - 4} more` : ''}`)

  return [...new Set(problems)]
}
