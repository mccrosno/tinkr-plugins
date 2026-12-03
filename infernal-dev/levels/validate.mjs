// Checks every level: parses it, walks it from the start (keys, traps and triggers to a fixed
// point), and reports anything unreachable or misplaced. Prints an ASCII render of each map
// and the ammo/health tally. Exit code 1 if anything fails.
// Run: node validate.mjs [--installed] [--quiet]
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tallyEpisode, describe, floorOf } from './tally.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const file = process.argv.includes('--installed') ? join(here, '..', '..', 'infernal', 'levels.js') : join(here, 'levels.out.js')
const quiet = process.argv.includes('--quiet')
const { LEVELS, parseLevel, T } = await import(pathToFileURL(file).href + '?t=' + Date.now())

const ENEMY = 'cfuzQ'
const KEY_OF = { r: 1, b: 2, y: 3 }
let failures = 0

function check(def, index) {
  const errors = []
  const warn = []
  let m
  try {
    m = parseLevel(def)
  } catch (err) {
    return { errors: [`parse: ${err.message}`], warn }
  }
  const { mw, mh, tile, lock, hazard, triggers } = m
  const rows = def.rows
  const at = (x, y) => y * mw + x
  const block = new Uint8Array(mw * mh) // torches and barrels
  for (const t of m.things) if (t.ch === 'l' || t.ch === 'o') block[at(t.x | 0, t.y | 0)] = 1

  // Every thing, with its cell.
  const things = m.things.map((t) => ({ ch: t.ch, x: t.x | 0, y: t.y | 0, spawned: false }))
  const closesCells = new Set()
  for (const tr of triggers) for (const [x, y] of tr.closes) closesCells.add(at(x, y))

  // Static checks
  for (const t of things) {
    const i = at(t.x, t.y)
    if (tile[i] !== T.FLOOR) errors.push(`${t.ch} at ${t.x},${t.y} is not on floor`)
    if (hazard[i]) errors.push(`${t.ch} at ${t.x},${t.y} stands on lava`)
    if (closesCells.has(i)) errors.push(`${t.ch} at ${t.x},${t.y} stands on a cell an arena closes`)
    if (m.secretId[i] < 0 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => m.secretId[at(t.x + dx, t.y + dy)] >= 0)) {
      errors.push(`${t.ch} at ${t.x},${t.y} borders secret floor but isn't on it (put a * to its left)`)
    }
  }
  for (const l of m.lamps) if (hazard[at(l.x, l.y)]) errors.push(`lamp at ${l.x},${l.y} is on lava`)
  if (hazard[at(m.start.x | 0, m.start.y | 0)]) errors.push('start is on lava')
  for (const tr of triggers) {
    for (const s of tr.spawn) {
      const i = at(s.x, s.y)
      if (hazard[i]) errors.push(`trigger ${tr.id}: spawn at ${s.x},${s.y} is on lava`)
      if (block[i]) errors.push(`trigger ${tr.id}: spawn at ${s.x},${s.y} is on a torch or barrel`)
      if (closesCells.has(i)) errors.push(`trigger ${tr.id}: spawn at ${s.x},${s.y} is on a closing cell`)
      if (things.some((t) => t.x === s.x && t.y === s.y && ENEMY.includes(t.ch))) warn.push(`trigger ${tr.id}: spawn at ${s.x},${s.y} shares a cell with an enemy`)
    }
    if (tr.closes.length) {
      // Some onClear/onKill trigger must list every closed cell in its opens.
      const reopen = triggers.find((o) => (o.onClear || o.onKill) && tr.closes.every(([x, y]) => o.opens.some(([a, b]) => a === x && b === y)))
      if (!reopen) errors.push(`trigger ${tr.id}: nothing reopens the cells it closes`)
      if (!tr.wake && !tr.spawn.length) errors.push(`trigger ${tr.id}: locks an arena but wakes and spawns nothing`)
      if (tr.area) for (const [x, y] of tr.closes) {
        const [x0, y0, x1, y1] = tr.area
        if (x >= x0 && x <= x1 && y >= y0 && y <= y1) errors.push(`trigger ${tr.id}: closes ${x},${y} inside its own area`)
      }
    }
  }
  // Every trap wall must be opened by something.
  for (let i = 0; i < mw * mh; i++) {
    if (tile[i] === T.TRAP && !triggers.some((tr) => tr.opens.some(([x, y]) => at(x, y) === i))) {
      errors.push(`trap wall at ${i % mw},${(i / mw) | 0} is never opened`)
    }
  }
  // Locked doors need their key on the map.
  for (let i = 0; i < mw * mh; i++) {
    if (tile[i] === T.DOOR && lock[i] && !things.some((t) => KEY_OF[t.ch] === lock[i])) {
      errors.push(`locked door at ${i % mw},${(i / mw) | 0} has no key on the map`)
    }
  }

  // Reachability to a fixed point.
  const keys = new Set()
  const opened = new Set()
  const fired = new Set()
  const enemies = () => things.filter((t) => ENEMY.includes(t.ch))
  const passable = (i) => {
    const t = tile[i]
    if (t === T.FLOOR) return !block[i]
    if (t === T.SECRET) return true
    if (t === T.DOOR) return !lock[i] || keys.has(lock[i])
    if (t === T.TRAP) return opened.has(i)
    return false
  }
  const bfs = (from, blocked = new Set()) => {
    const seen = new Uint8Array(mw * mh)
    const q = [from]
    seen[from] = 1
    for (let h = 0; h < q.length; h++) {
      const c = q[h]
      const x = c % mw
      for (const j of [x > 0 ? c - 1 : -1, x < mw - 1 ? c + 1 : -1, c - mw, c + mw]) {
        if (j < 0 || j >= mw * mh || seen[j] || blocked.has(j) || !passable(j)) continue
        seen[j] = 1
        q.push(j)
      }
    }
    return seen
  }
  const start = at(m.start.x | 0, m.start.y | 0)
  let seen
  const inRect = (x, y, r) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]
  const membersOf = (tr) => things.filter((t) => ENEMY.includes(t.ch) && ((t.spawned && t.by === tr.id) || (tr.wake && inRect(t.x, t.y, tr.wake))))
  const order = []
  for (let round = 0; round < 100; round++) {
    seen = bfs(start)
    let changed = false
    for (const t of things) {
      if (KEY_OF[t.ch] && seen[at(t.x, t.y)] && !keys.has(KEY_OF[t.ch])) {
        keys.add(KEY_OF[t.ch])
        changed = true
      }
    }
    for (const tr of triggers) {
      if (fired.has(tr.id)) continue
      let ok = false
      if (tr.area) {
        for (let y = tr.area[1]; y <= tr.area[3] && !ok; y++) for (let x = tr.area[0]; x <= tr.area[2]; x++) if (seen[at(x, y)]) ok = true
      } else if (tr.onPickup) ok = things.some((t) => t.ch === tr.onPickup && seen[at(t.x, t.y)])
      else if (tr.onKill) {
        const list = enemies().filter((t) => t.ch === tr.onKill)
        ok = list.length > 0 && list.every((t) => seen[at(t.x, t.y)])
      } else if (tr.onClear) {
        if (fired.has(tr.onClear)) {
          const src = triggers.find((o) => o.id === tr.onClear)
          ok = membersOf(src).every((t) => seen[at(t.x, t.y)])
        }
      }
      if (!ok) continue
      fired.add(tr.id)
      order.push(tr.id)
      changed = true
      for (const [x, y] of tr.opens) opened.add(at(x, y))
      for (const s of tr.spawn) things.push({ ch: s.ch, x: s.x, y: s.y, spawned: true, by: tr.id })
    }
    if (!changed) break
  }

  for (const tr of triggers) if (!fired.has(tr.id)) errors.push(`trigger ${tr.id} can never fire`)
  const near = (x, y) => [[x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([a, b]) => a >= 0 && b >= 0 && a < mw && b < mh && seen[at(a, b)])
  for (const t of things) {
    if (t.ch === 'l' || t.ch === 'o' ? !near(t.x, t.y) : !seen[at(t.x, t.y)]) errors.push(`${t.spawned ? 'spawned ' : ''}${t.ch} at ${t.x},${t.y} is unreachable`)
  }
  // Every secret patch reachable.
  for (let s = 0; s < m.secretsTotal; s++) {
    let ok = false
    for (let i = 0; i < mw * mh; i++) if (m.secretId[i] === s && seen[i]) ok = true
    if (!ok) errors.push(`secret ${s} is unreachable`)
  }
  // 0.3's rule; 0.2's maps (no par time) are kept as they were, with one secret each.
  if (m.secretsTotal < 2 && typeof def.par === 'number') errors.push(`only ${m.secretsTotal} secrets`)
  // Exit reachable (a reached cell beside an X).
  let exitOk = false
  for (let i = 0; i < mw * mh; i++) {
    if (tile[i] !== T.EXIT) continue
    const x = i % mw
    for (const j of [x > 0 ? i - 1 : -1, x < mw - 1 ? i + 1 : -1, i - mw, i + mw]) if (j >= 0 && j < mw * mh && seen[j]) exitOk = true
  }
  if (!exitOk) errors.push('exit is unreachable')

  // Arena locks: with the closing cells shut, everything the lock wakes or spawns must be
  // reachable from inside, so its onClear can fire and reopen them.
  for (const tr of triggers) {
    if (!tr.closes.length) continue
    const blocked = new Set(tr.closes.map(([x, y]) => at(x, y)))
    let from = -1
    const src = tr.area || tr.wake
    if (src) {
      for (let y = src[1]; y <= src[3] && from < 0; y++) for (let x = src[0]; x <= src[2]; x++) if (seen[at(x, y)] && passable(at(x, y))) { from = at(x, y); break }
    }
    if (from < 0 && tr.spawn.length) from = at(tr.spawn[0].x, tr.spawn[0].y)
    if (from < 0) { warn.push(`trigger ${tr.id}: can't find where it fires to check the lock`); continue }
    // Traps that open later in the fight (by onClear/onKill triggers) are open here already.
    const inside = bfs(from, blocked)
    for (const t of membersOf(tr)) if (!inside[at(t.x, t.y)]) errors.push(`trigger ${tr.id}: ${t.ch} at ${t.x},${t.y} can't be reached from inside the locked arena`)
    // The cells it closes must be on the way in (so the lock actually seals the arena).
    const sealed = !bfs(from, blocked)[start]
    if (!sealed) warn.push(`trigger ${tr.id}: the arena is not sealed; the start is still reachable`)
  }

  // Doors and traps that open into nothing.
  return { errors, warn, m, order, keys }
}

function render(def) {
  const w = def.rows[0].length
  let tens = '    '
  let ones = '    '
  for (let x = 0; x < w; x++) {
    tens += x % 10 === 0 ? String((x / 10) | 0) : ' '
    ones += String(x % 10)
  }
  const out = [tens, ones]
  def.rows.forEach((r, y) => out.push(String(y).padStart(3) + ' ' + r))
  return out.join('\n')
}

const plain = tallyEpisode(LEVELS, false)
const secret = tallyEpisode(LEVELS, true)
LEVELS.forEach((def, i) => {
  const r = check(def, i)
  console.log(`\n=== ${i} ${def.name} ${def.rows[0].length}x${def.rows.length} ${typeof def.par === 'number' ? `par ${def.par}s` : '(0.2 map)'} ===`)
  if (!quiet) console.log(render(def))
  for (const line of describe(plain[i], secret[i])) console.log('  ' + line)
  if (r.order) console.log('  triggers fire in order: ' + r.order.join(', '))
  if (r.m) console.log(`  secrets: ${r.m.secretsTotal}, lamps: ${r.m.lamps.length}, things: ${r.m.things.length}, triggers: ${r.m.triggers.length}`)
  for (const w of r.warn) console.log('  WARN ' + w)
  for (const e of r.errors) console.log('  FAIL ' + e)
  if (!r.errors.length) console.log('  OK')
  failures += r.errors.length
})

// Parser error handling: malformed triggers must throw clear errors.
const base = LEVELS[0]
const bad = [
  ['unknown condition', { id: 'x', onSight: 'c' }],
  ['two conditions', { id: 'x', area: [1, 1, 2, 2], onKill: 'c' }],
  ['no condition', { id: 'x', opens: [] }],
  ['cell out of bounds', { id: 'x', area: [1, 1, 99, 2] }],
  ['opens a wall', { id: 'x', area: [1, 1, 2, 2], opens: [[0, 0]] }],
  ['closes a wall', { id: 'x', area: [1, 1, 2, 2], closes: [[0, 0]] }],
  ['unknown spawn char', { id: 'x', area: [1, 1, 2, 2], spawn: [{ ch: 'k', x: 3, y: 5 }] }],
  ['spawn in a wall', { id: 'x', area: [1, 1, 2, 2], spawn: [{ ch: 'c', x: 0, y: 0 }] }],
  ['onClear of unknown id', { id: 'x', onClear: 'nope' }],
  ['onPickup not an item', { id: 'x', onPickup: 'c' }],
  ['typo field', { id: 'x', area: [1, 1, 2, 2], open: [[1, 1]] }],
]
console.log('\n=== parser error checks ===')
for (const [what, tr] of bad) {
  try {
    parseLevel({ ...base, triggers: [tr] })
    console.log(`  FAIL ${what}: no error`)
    failures++
  } catch (err) {
    console.log(`  ok   ${what}: ${err.message}`)
  }
}
// Old-style levels without triggers still parse.
try {
  const r = parseLevel({ name: 'tiny', rows: ['#####', '#P.~#', '#####'] })
  console.log(`  ok   level without triggers parses (triggers ${r.triggers.length}, hazard ${[...r.hazard].join('')})`)
} catch (err) {
  console.log('  FAIL level without triggers: ' + err.message)
  failures++
}
console.log(failures ? `\n${failures} problem(s)` : '\nAll levels pass.')
process.exit(failures ? 1 : 0)
