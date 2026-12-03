/**
 * Turns a level definition into flat grids (index = y * mw + x).
 * Throws on a malformed map or trigger, so a mistake shows up as a load error instead of odd play.
 */
export function parseLevel(def) {
  const rows = def.rows
  const mh = rows.length
  const mw = rows[0].length
  if (mw > MAX_W || mh > MAX_H) throw new Error(`${def.name}: map is ${mw}x${mh}, the largest allowed is ${MAX_W}x${MAX_H}`)
  rows.forEach((row, y) => {
    if (row.length !== mw) throw new Error(`${def.name}: row ${y} is ${row.length} wide, expected ${mw}`)
  })
  const n = mw * mh
  const tile = new Uint8Array(n)
  const tex = new Uint8Array(n)
  const lock = new Uint8Array(n)
  const outdoor = new Uint8Array(n)
  const secretFloor = new Uint8Array(n)
  const hazard = new Uint8Array(n)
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
      if (ch === '&') {
        tile[i] = T.TRAP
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
      hazard[i] = floorCh === '~' ? 1 : 0
    }
  }
  if (!start) throw new Error(`${def.name}: no player start (P)`)

  // Secret doors and trap walls wear the texture of a wall beside them. A run of them
  // (a wide trap) takes it from a neighbour that already has one.
  const disguised = []
  for (let i = 0; i < n; i++) if (tile[i] === T.SECRET || tile[i] === T.TRAP) disguised.push(i)
  disguiseAs(disguised, (j) => tile[j] === T.WALL)

  const triggers = parseTriggers(def, mw, mh, tile, things)

  // A floor cell that an arena trigger closes wears the texture of the wall beside it, ready
  // for when it becomes a closed trap.
  const closing = []
  for (const tr of triggers) for (const [x, y] of tr.closes) closing.push(y * mw + x)
  disguiseAs(closing, (j) => tile[j] === T.WALL)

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

  return { mw, mh, tile, tex, lock, outdoor, secretId, secretsTotal, lamps, things, start, hazard, triggers }

  // Gives each cell in `cells` the texture of a neighbour that `isWall`, or of a neighbour in
  // `cells` that already got one, repeating until nothing changes. Stone if nothing is found.
  function disguiseAs(cells, isWall) {
    const done = new Set()
    let pending = cells.slice()
    while (pending.length) {
      const left = []
      for (const i of pending) {
        const x = i % mw
        const y = (i / mw) | 0
        const beside = [x > 0 ? i - 1 : -1, x < mw - 1 ? i + 1 : -1, y > 0 ? i - mw : -1, y < mh - 1 ? i + mw : -1]
        const near = beside.find((j) => j >= 0 && (isWall(j) || done.has(j)))
        if (near === undefined) left.push(i)
        else {
          tex[i] = tex[near]
          done.add(i)
        }
      }
      if (left.length === pending.length) {
        for (const i of left) tex[i] = 0
        break
      }
      pending = left
    }
  }
}

const CONDITIONS = ['area', 'onPickup', 'onClear', 'onKill']
const EFFECTS = ['opens', 'closes', 'spawn', 'wake', 'message', 'music']

// Checks a level's triggers and returns copies with rectangles ordered (x0 <= x1, y0 <= y1)
// and every effect list present (empty when unused). Throws with the trigger's id on a mistake.
function parseTriggers(def, mw, mh, tile, things) {
  const list = def.triggers ?? []
  if (!Array.isArray(list)) throw new Error(`${def.name}: triggers must be an array`)
  const ids = new Set()
  for (const tr of list) {
    if (!tr || typeof tr.id !== 'string' || !tr.id) throw new Error(`${def.name}: every trigger needs a string id`)
    if (ids.has(tr.id)) throw new Error(`${def.name}: two triggers are called "${tr.id}"`)
    ids.add(tr.id)
  }
  const placed = new Set(things.map((t) => t.ch))
  const spawned = new Set()
  for (const tr of list) for (const s of tr.spawn ?? []) spawned.add(s && s.ch)
  const closable = new Set()
  for (const tr of list) {
    for (const c of tr.closes ?? []) if (Array.isArray(c)) closable.add(`${c[0]},${c[1]}`)
  }

  return list.map((tr) => {
    const where = `${def.name}: trigger "${tr.id}"`
    for (const k of Object.keys(tr)) {
      if (k !== 'id' && !CONDITIONS.includes(k) && !EFFECTS.includes(k)) throw new Error(`${where} has an unknown field "${k}"`)
    }
    const conds = CONDITIONS.filter((k) => tr[k] !== undefined)
    if (conds.length !== 1) {
      throw new Error(`${where} needs exactly one condition (${CONDITIONS.join(', ')}), it has ${conds.length ? conds.join(' and ') : 'none'}`)
    }
    const cell = (c, what) => {
      if (!Array.isArray(c) || c.length !== 2 || !Number.isInteger(c[0]) || !Number.isInteger(c[1])) {
        throw new Error(`${where}: ${what} cell ${JSON.stringify(c)} must be [x, y] with whole numbers`)
      }
      const [x, y] = c
      if (x < 0 || y < 0 || x >= mw || y >= mh) throw new Error(`${where}: ${what} cell ${x},${y} is outside the ${mw}x${mh} map`)
      return [x, y]
    }
    const rect = (r, what) => {
      if (!Array.isArray(r) || r.length !== 4) throw new Error(`${where}: ${what} must be [x0, y0, x1, y1]`)
      const [x0, y0] = cell([r[0], r[1]], what)
      const [x1, y1] = cell([r[2], r[3]], what)
      return [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)]
    }
    const out = { id: tr.id }
    if (tr.area !== undefined) out.area = rect(tr.area, 'area')
    if (tr.onPickup !== undefined) {
      if (typeof tr.onPickup !== 'string' || !ITEM_CH.includes(tr.onPickup) || tr.onPickup.length !== 1) {
        throw new Error(`${where}: onPickup "${tr.onPickup}" is not an item character (${ITEM_CH})`)
      }
      if (!placed.has(tr.onPickup)) throw new Error(`${where}: onPickup "${tr.onPickup}" is not on the map`)
      out.onPickup = tr.onPickup
    }
    if (tr.onClear !== undefined) {
      const other = list.find((o) => o.id === tr.onClear)
      if (!other) throw new Error(`${where}: onClear names "${tr.onClear}", which is not a trigger in this level`)
      if (other === tr) throw new Error(`${where}: onClear can't name itself`)
      if (!other.spawn?.length && !other.wake) throw new Error(`${where}: onClear names "${tr.onClear}", which spawns and wakes nothing`)
      out.onClear = tr.onClear
    }
    if (tr.onKill !== undefined) {
      if (typeof tr.onKill !== 'string' || tr.onKill.length !== 1 || !ENEMY_CH.includes(tr.onKill)) {
        throw new Error(`${where}: onKill "${tr.onKill}" is not an enemy character (${ENEMY_CH})`)
      }
      if (!placed.has(tr.onKill) && !spawned.has(tr.onKill)) throw new Error(`${where}: onKill "${tr.onKill}": no such enemy in this level`)
      out.onKill = tr.onKill
    }

    const cells = (v, what) => {
      if (v === undefined) return []
      if (!Array.isArray(v)) throw new Error(`${where}: ${what} must be a list of [x, y] cells`)
      return v.map((c) => cell(c, what))
    }
    out.opens = cells(tr.opens, 'opens').map(([x, y]) => {
      const t = tile[y * mw + x]
      if (t !== T.TRAP && t !== T.DOOR && t !== T.SECRET && !closable.has(`${x},${y}`)) {
        throw new Error(`${where}: opens ${x},${y}, which is not a trap, door or secret door (or a cell some trigger closes)`)
      }
      return [x, y]
    })
    out.closes = cells(tr.closes, 'closes').map(([x, y]) => {
      if (tile[y * mw + x] !== T.FLOOR) throw new Error(`${where}: closes ${x},${y}, which is not floor`)
      return [x, y]
    })
    if (tr.spawn !== undefined && !Array.isArray(tr.spawn)) throw new Error(`${where}: spawn must be a list`)
    out.spawn = (tr.spawn ?? []).map((s) => {
      if (!s || typeof s.ch !== 'string' || s.ch.length !== 1 || !ENEMY_CH.includes(s.ch)) {
        throw new Error(`${where}: spawn "${s && s.ch}" is not an enemy character (${ENEMY_CH})`)
      }
      const [x, y] = cell([s.x, s.y], 'spawn')
      if (tile[y * mw + x] !== T.FLOOR) throw new Error(`${where}: spawn ${s.ch} at ${x},${y} is not on floor`)
      return { ch: s.ch, x, y }
    })
    if (tr.wake !== undefined) out.wake = rect(tr.wake, 'wake')
    if (tr.message !== undefined) {
      if (typeof tr.message !== 'string') throw new Error(`${where}: message must be text`)
      out.message = tr.message
    }
    if (tr.music !== undefined) {
      if (!Number.isInteger(tr.music) || tr.music < 0) throw new Error(`${where}: music must be a track number`)
      out.music = tr.music
    }
    return out
  })
}
