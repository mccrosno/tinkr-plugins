// Infernal v3: the rules of the game. Enemies, weapons, pickups, doors, secrets, triggers, lockdowns,
// checkpoints and the run from level to level. No DOM, WebGL or audio, so Node tests can play whole
// levels. Everything the outside has to react to comes out as events:
//   { type: 'sfx', name, dist, side }        play a sound
//   { type: 'level' }                        another level (or a checkpoint) was loaded
//   { type: 'release' }                      let go of the mouse (death, level end)
//   { type: 'fight', on }                    a lockdown or boss fight started or ended (for the music)
//   { type: 'finished', id, marks, time }    a level was beaten (save it)

import { parseWorld, isWallCell, isDoorCell, DOOR_PASSABLE, T } from './world.js'
import { createSim, stepSim, TUNING } from './sim.js'
import { castWorld, canSee, rayCylinder, direction } from './hit.js'
import { ENEMY, enemyBrains } from './enemies.js'
import { PROPS } from './props.js'

export const DIFFICULTY = {
  easy: { dmg: 0.5, ammo: 2, cool: 1.4, speed: 0.8, fireball: 1, drops: 2 },
  normal: { dmg: 1, ammo: 1, cool: 1, speed: 1, fireball: 1, drops: 1 },
  hard: { dmg: 1.25, ammo: 1, cool: 0.7, speed: 1.15, fireball: 1.15, drops: 1 },
}
export const MAX_BULLETS = 200
export const MAX_SHELLS = 50
export const SCREEN_DELAY = 0.8

const ITEM_KIND = { h: 'vial', H: 'medkit', a: 'mag', A: 'ammobox', s: 'shells', S: 'shotgun', v: 'vest', w: 'bonus', r: 'key_r', b: 'key_b', y: 'key_y' }
const ENEMY_KIND = { c: 'cultist', f: 'fiend', d: 'hound', Z: 'warden' }
const KEY_NAMES = ['red', 'blue', 'yellow']
const BARREL = { radius: 0.18, height: 0.55, body: 0.3 }
const WEAPON = {
  fist: { damage: [10, 20], cool: 0.55, range: 1.4 },
  pistol: { damage: 12, cool: 0.4 },
  shotgun: { damage: 8, pellets: 7, spread: 4, cool: 0.9, knockback: 0.35 },
}
const LAVA = { every: 0.4, damage: 6 }
const SHOTS = new Set(['fireball', 'orb', 'bolt'])
export const BRAND_RADIUS = 1.1
const SUPPLY_TIME = 12 // seconds with no ammo on the floor of a boss fight before more drops in
const PARRY = { window: 0.25, range: 1.5, cone: Math.cos((60 * Math.PI) / 180), speed: 1.5, damage: 2 }
const ASSIST_ANGLE = (20 * Math.PI) / 180
const DEG = Math.PI / 180

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

/** What a level starts you with when it doesn't say. */
export const DEFAULT_LOADOUT = { bullets: 50, shells: 0, shotgun: false, weapon: 2 }

/**
 * @param {{ levels: any[], settings: () => any, rng?: () => number }} options
 * settings() returns { difficulty, aimAssist, mouseSpeed, keyTurnSpeed, invertMouse }.
 */
export function createGame({ levels, settings, rng = Math.random }) {
  let events = []
  let G = null
  let checkpoint = null
  let run = null
  const rand = (a, b) => a + rng() * (b - a)
  const diff = () => DIFFICULTY[settings().difficulty] || DIFFICULTY.normal

  // --- Sound and messages ---------------------------------------------------------
  const sfx = (name) => events.push({ type: 'sfx', name, dist: 0, side: 0 })
  function sfxAt(name, x, y) {
    const p = G.sim.player
    const dx = x - p.x
    const dy = y - p.y
    const dist = Math.hypot(dx, dy)
    // Positive to the right of where the player faces.
    const side = dist > 0.01 ? (-Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dy) / dist : 0
    events.push({ type: 'sfx', name, dist, side })
  }
  function message(text, t = 2.5) {
    G.msg = text
    G.msgT = t
  }

  // --- Levels -----------------------------------------------------------------------
  let nextId = 1
  function makeEnemy(kind, x, y, z, extra = {}) {
    const info = ENEMY[kind]
    return {
      id: nextId++, type: 'enemy', kind, x, y, z, hp: info.hp, scale: info.scale,
      state: 'idle', t: 0, cool: rand(0.6, 1.6), walk: 0, awake: false, sees: false, losT: rng() * 0.3,
      fired: false, dieT: 0, hit: 0, face: 0, tag: '', dormant: false, wave: '', ...extra,
    }
  }

  // Which way an enemy without a facing tag looks: down the longest open line.
  function longestOpen(world, x, y) {
    let best = 0
    let bestN = -1
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const hit = castWorld(world, x, y, world.floorH[cellIn(world, x, y)] + 0.5, [Math.cos(yaw), Math.sin(yaw), 0], 30)
      if (hit.t > bestN) {
        bestN = hit.t
        best = yaw
      }
    }
    return best
  }

  function makeThing(world, t) {
    const tagDef = world.tagDefs[t.tag] || {}
    const kind = ENEMY_KIND[t.ch]
    if (kind) return makeEnemy(kind, t.x, t.y, t.z, { tag: t.tag, dormant: !!tagDef.ambush, face: t.face ?? longestOpen(world, t.x, t.y) })
    const base = { x: t.x, y: t.y, z: t.z, tag: t.tag }
    if (t.ch === 'o') return { ...base, type: 'barrel', hp: 20, fuse: -1, scale: 0.6 }
    if (t.ch === 'l') return { ...base, type: 'torch', scale: 0.75, phase: rng() * 10 }
    return { ...base, type: 'item', kind: ITEM_KIND[t.ch], scale: 0.5 }
  }

  // Things marked for some difficulties only.
  function wanted(world, t) {
    const only = world.tagDefs[t.tag]?.only
    if (!only) return true
    return (settings().difficulty === 'easy') === (only === 'easy')
  }

  function loadLevel(index) {
    const def = levels[index]
    const world = parseWorld(def)
    const ents = world.things.filter((t) => wanted(world, t)).map((t) => makeThing(world, t))
    for (const p of world.props) {
      const info = PROPS[p.kind]
      const z = info.hang ? (world.outdoor[cellIn(world, p.x, p.y)] ? world.skyWallTop : world.ceilH[cellIn(world, p.x, p.y)]) - info.scale : p.z
      ents.push({ type: 'prop', kind: p.kind, x: p.x, y: p.y, z, scale: info.scale, phase: p.phase, tag: '' })
    }
    const blockCell = new Uint8Array(world.n)
    for (const e of ents) if (e.type === 'barrel' || e.type === 'torch' || (e.type === 'prop' && PROPS[e.kind].block)) blockCell[cellIn(world, e.x, e.y)] = 1
    const kit = { ...DEFAULT_LOADOUT, ...def.loadout }
    const inWaves = world.lockdowns.reduce((sum, l) => sum + l.waves.reduce((s, w) => s + w.length, 0), 0)
    G = {
      index, def, world, sim: createSim(world), ents, blockCell,
      p: { hp: 100, armor: 0, bullets: kit.bullets, shells: kit.shells, owned: [true, true, !!kit.shotgun], weapon: kit.weapon, keys: [false, false, false] },
      opening: new Set(), closing: new Set(), sealed: new Set(), seen: new Uint8Array(world.n),
      triggers: world.triggers.map(() => false),
      lockdowns: world.lockdowns.map(() => ({ state: 'waiting', wave: 0, pause: 0 })),
      state: 'play', stateT: 0, time: 0,
      kills: 0, killsTotal: ents.filter((e) => e.type === 'enemy').length + inWaves,
      items: 0, itemsTotal: ents.filter((e) => e.type === 'item').length,
      secretsFound: new Set(), marks: null,
      msg: def.intro || def.name, msgT: def.intro ? 7 : 4,
      hurt: 0, hurtFrom: [], bonus: 0, shake: 0, fireCool: 0, flash: 0, atk: 9, bob: 0, moveAmt: 0, parryT: 0,
      switchT: -1, pending: kit.weapon, lastWeapon: 1, automap: false,
      flow: new Int16Array(world.n).fill(-1), flowT: 0, flowCell: -1, seenT: 0,
      fight: false, bossT: 0, toldShield: false, lavaT: 0.15, toldLava: false,
    }
    attach()
    markSeen()
    saveCheckpoint(false)
    events.push({ type: 'level' }, { type: 'fight', on: false })
  }

  const attach = () => (G.sim.player.blocker = (x, y) => bodyInWay(G.sim.player, x, y, TUNING.playerRadius))

  // --- Checkpoints --------------------------------------------------------------------
  function saveCheckpoint(announce = true) {
    const { x, y, z, yaw, pitch } = G.sim.player
    checkpoint = structuredClone({
      body: { x, y, z, yaw, pitch },
      p: G.p,
      // Shots in the air and effects aren't worth keeping.
      ents: G.ents.filter((e) => e.type !== 'fx' && !SHOTS.has(e.type) && e.type !== 'wave' && e.type !== 'brand'),
      door: G.world.door, opening: G.opening, closing: G.closing, sealed: G.sealed, seen: G.seen,
      blockCell: G.blockCell, triggers: G.triggers, lockdowns: G.lockdowns, secretsFound: G.secretsFound,
      kills: G.kills, killsTotal: G.killsTotal, items: G.items, toldShield: G.toldShield,
    })
    if (announce) {
      message('Checkpoint.')
      sfx('checkpoint')
    }
  }

  /** Back to the last checkpoint with what you had there, topped up so it can't be hopeless. */
  function restoreCheckpoint() {
    const c = structuredClone(checkpoint)
    const { world } = G
    world.door.set(c.door)
    const sim = createSim(world)
    Object.assign(sim.player, c.body)
    // The level, its map and the clock carry on; everything else is as it was.
    Object.assign(G, {
      sim, p: c.p, ents: c.ents, opening: c.opening, closing: c.closing, sealed: c.sealed, seen: c.seen,
      blockCell: c.blockCell, triggers: c.triggers, lockdowns: c.lockdowns, secretsFound: c.secretsFound,
      kills: c.kills, killsTotal: c.killsTotal, items: c.items, toldShield: c.toldShield,
      state: 'play', stateT: 0, hurt: 0, hurtFrom: [], bonus: 0, shake: 0, fireCool: 0, flash: 0, atk: 9,
      parryT: 0, switchT: -1, pending: c.p.weapon, automap: false, flowT: 0, flowCell: -1, bossT: 0, fight: false,
    })
    attach()
    const p = G.p
    p.hp = Math.max(50, p.hp)
    p.bullets = Math.max(MAX_BULLETS / 4, p.bullets)
    if (p.owned[2]) p.shells = Math.max(Math.ceil(MAX_SHELLS / 4), p.shells)
    // Whatever was mid-attack starts over, with a moment's grace.
    for (const e of G.ents) {
      if (e.type !== 'enemy' || e.state === 'dead') continue
      e.state = e.awake ? 'chase' : 'idle'
      if (e.kind === 'warden') Object.assign(e, { volleys: 0, hist: [], stompCool: 0 })
      e.cool = 1.5
    }
    message('Back to the checkpoint.')
    events.push({ type: 'level' }, { type: 'fight', on: false })
  }

  function newGame(index = 0) {
    run = { totalTime: 0, totalKills: 0, totalKillsMax: 0, marks: 0 }
    loadLevel(index)
  }
  const restartLevel = () => loadLevel(G.index)

  function finishLevel() {
    G.state = levels[G.index + 1] ? 'intermission' : 'victory'
    G.stateT = 0
    G.automap = false
    G.marks = {
      par: G.time <= (G.def.par ?? Infinity),
      kills: G.kills >= G.killsTotal,
      secret: G.secretsFound.size >= G.world.secretsTotal,
    }
    run.totalTime += G.time
    run.totalKills += G.kills
    run.totalKillsMax += G.killsTotal
    run.marks += Object.values(G.marks).filter(Boolean).length
    events.push({ type: 'finished', id: G.def.id, marks: G.marks, time: G.time }, { type: 'release' }, { type: 'fight', on: false })
  }

  /** Moves on from the death, intermission and victory screens. Returns true if it did. */
  function advance() {
    if (G.state === 'play' || G.stateT < SCREEN_DELAY) return false
    if (G.state === 'dead') restoreCheckpoint()
    else if (G.state === 'intermission') loadLevel(G.index + 1)
    else newGame()
    sfx('menuSelect')
    return true
  }

  // --- Map queries --------------------------------------------------------------------
  function cellIn(world, x, y) {
    return Math.floor(y) * world.mw + Math.floor(x)
  }
  const cellOf = (x, y) => cellIn(G.world, x, y)
  const inMap = (x, y) => x >= 0 && y >= 0 && x < G.world.mw && y < G.world.mh
  const sees = (a, az, b, bz) => canSee(G.world, a.x, a.y, a.z + az, b.x, b.y, b.z + bz)

  const isBody = (b) => (b.type === 'enemy' && b.state !== 'dead') || (b.type === 'barrel' && b.hp > 0) || b.type === 'torch' || (b.type === 'prop' && PROPS[b.kind].block > 0)
  const heightOf = (b) => (b.type === 'enemy' ? ENEMY[b.kind].height : b.type === 'barrel' ? BARREL.height : b.type === 'prop' ? PROPS[b.kind].height : b === G.sim.player ? TUNING.playerHeight : 0.75)
  const widthOf = (b) => (b === G.sim.player ? 0.25 : b.type === 'enemy' ? ENEMY[b.kind].body : b.type === 'prop' ? PROPS[b.kind].block : 0.3)

  // Bodies only block movement that brings two of them closer, so nothing gets stuck. Something
  // entirely above or below (a jump over a barrel) isn't in the way.
  function bodyInWay(self, x, y, r) {
    const player = G.sim.player
    const hits = (b) => {
      if (b === self) return false
      const near = r + widthOf(b)
      const dNew = Math.hypot(x - b.x, y - b.y)
      if (dNew >= near || dNew >= Math.hypot(self.x - b.x, self.y - b.y)) return false
      return self.z < b.z + heightOf(b) && b.z < self.z + heightOf(self)
    }
    if (self !== player && hits(player)) return true
    for (const b of G.ents) if (isBody(b) && hits(b)) return true
    return false
  }

  // The floor under an enemy-sized square at (x, y), or null if it can't stand there from height z.
  function footing(x, y, z, height, half) {
    const w = G.world
    let floor = -Infinity
    for (let c = 0; c < 4; c++) {
      const cx = c & 1 ? x + half : x - half
      const cy = c & 2 ? y + half : y - half
      if (!inMap(cx, cy)) return null
      const i = cellOf(cx, cy)
      if (isWallCell(w, i)) return null
      if (w.floorH[i] - z > TUNING.stepHeight + 1e-6) return null
      if (!w.outdoor[i] && w.ceilH[i] - Math.max(z, w.floorH[i]) < height - 1e-6) return null
      if (w.floorH[i] > floor) floor = w.floorH[i]
    }
    return floor
  }

  function moveEnemy(e, nx, ny) {
    const { height, half } = ENEMY[e.kind]
    for (const [x, y] of [[nx, e.y], [null, ny]]) {
      const tx = x === null ? e.x : x
      const floor = footing(tx, y, e.z, height, half)
      if (floor === null || bodyInWay(e, tx, y, widthOf(e))) continue
      e.x = tx
      e.y = y
      if (floor > e.z) e.z = floor // steps up at once; drops are handled by falling
    }
  }

  function fall(e, dt) {
    const floor = footing(e.x, e.y, e.z, 0, ENEMY[e.kind].half)
    if (floor !== null && e.z > floor) e.z = Math.max(floor, e.z - 6 * dt)
  }

  // --- Pathfinding (a flow field of steps to the player) -------------------------------
  function passable(i) {
    if (G.world.tile[i] === T.FLOOR) return !G.blockCell[i] && !G.world.lava[i]
    return isDoorCell(G.world, i) && G.world.door[i] >= DOOR_PASSABLE
  }
  // Enemies climb steps and drop off ledges, but don't jump.
  const canWalk = (from, to) => G.world.floorH[to] - G.world.floorH[from] <= TUNING.stepHeight + 1e-6
  const neighbours = (i) => {
    const { mw, mh } = G.world
    const x = i % mw
    const y = (i / mw) | 0
    return [x > 0 ? i - 1 : -1, x < mw - 1 ? i + 1 : -1, y > 0 ? i - mw : -1, y < mh - 1 ? i + mw : -1]
  }

  function buildFlow() {
    const f = G.flow
    f.fill(-1)
    const start = cellOf(G.sim.player.x, G.sim.player.y)
    G.flowCell = start
    const q = [start]
    f[start] = 0
    for (let h = 0; h < q.length; h++) {
      const c = q[h]
      for (const j of neighbours(c)) {
        // The search runs outward from the player, so an enemy will walk from j to c.
        if (j < 0 || f[j] >= 0 || !passable(j) || !canWalk(j, c)) continue
        f[j] = f[c] + 1
        q.push(j)
      }
    }
  }

  // The next cell toward the player, or -1.
  function nextCell(e) {
    const { mw } = G.world
    const c = cellOf(e.x, e.y)
    const f = G.flow
    if (f[c] < 0) return -1
    const x = c % mw
    const y = (c / mw) | 0
    let best = -1
    let bestD = f[c]
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue
        const nx = x + dx
        const ny = y + dy
        if (!inMap(nx, ny)) continue
        const j = ny * mw + nx
        if (f[j] < 0 || f[j] >= bestD || !passable(j) || !canWalk(c, j)) continue
        if (dx && dy && (!passable(y * mw + nx) || !passable(ny * mw + x))) continue
        best = j
        bestD = f[j]
      }
    }
    return best
  }

  // Gunfire travels through open space (not walls or closed doors), up to 30 cells.
  function noiseAlert() {
    const w = G.world
    const reach = new Int16Array(w.n).fill(-1)
    const start = cellOf(G.sim.player.x, G.sim.player.y)
    const q = [start]
    reach[start] = 0
    for (let h = 0; h < q.length; h++) {
      const c = q[h]
      if (reach[c] >= 30) continue
      for (const j of neighbours(c)) {
        if (j < 0 || reach[j] >= 0) continue
        if (w.tile[j] === T.FLOOR || (isDoorCell(w, j) && w.door[j] >= 0.5)) {
          reach[j] = reach[c] + 1
          q.push(j)
        }
      }
    }
    for (const e of G.ents) {
      if (e.type === 'enemy' && !e.awake && !e.dormant && e.state !== 'dead' && reach[cellOf(e.x, e.y)] >= 0) wake(e)
    }
  }

  // The automap shows what the player has had in view: a fan of rays across the screen.
  function markSeen() {
    const p = G.sim.player
    const z = p.z + TUNING.playerEyeHeight
    const mark = (c) => (G.seen[c] = 1)
    for (let i = 0; i <= 96; i++) {
      const a = p.yaw + (i / 96 - 0.5) * 110 * DEG
      castWorld(G.world, p.x, p.y, z, [Math.cos(a), Math.sin(a), 0], 40, mark)
    }
  }

  // --- Damage -----------------------------------------------------------------------
  /** from = { x, y } shows where it came from; scaled false keeps it the same on every difficulty. */
  function hurtPlayer(dmg, from = null, scaled = true) {
    if (G.state !== 'play') return
    const p = G.p
    dmg = Math.round(dmg * (scaled ? diff().dmg : 1))
    const saved = Math.min(p.armor, Math.floor(dmg / 3))
    p.armor -= saved
    p.hp = Math.max(0, p.hp - (dmg - saved))
    G.hurt = Math.min(1, G.hurt + 0.5)
    const me = G.sim.player
    if (from && Math.hypot(from.x - me.x, from.y - me.y) > 0.1) G.hurtFrom.push({ angle: Math.atan2(from.y - me.y, from.x - me.x), t: 1 })
    if (p.hp <= 0) {
      G.state = 'dead'
      G.stateT = 0
      G.automap = false
      sfx('playerDeath')
      events.push({ type: 'release' }, { type: 'fight', on: false })
      G.fight = false
    } else sfx('playerPain')
  }

  function wake(e) {
    if (e.state === 'dead') return
    e.dormant = false
    if (e.awake) return
    e.awake = true
    if (e.state === 'idle') e.state = 'chase'
    sfxAt(`${e.kind}Sight`, e.x, e.y)
  }

  const dropItem = (kind, x, y, z, extra) => G.ents.push({ type: 'item', kind, x, y, z, scale: 0.45, tag: '', dropped: true, ...extra })

  // Tougher enemies have a better chance at rarer ammo. Never based on what you're short of.
  function dropLoot(e, byFist) {
    const info = ENEMY[e.kind]
    const z = footing(e.x, e.y, e.z, 0, 0.1) ?? e.z
    if (byFist) dropItem('mag', e.x + 0.15, e.y, z, { amount: 5 })
    else if (info.drop && rng() < info.drop.chance * diff().drops) {
      let kind = info.drop.ammo[(rng() * info.drop.ammo.length) | 0]
      if (kind === 'shells' && !G.p.owned[2]) kind = 'mag'
      dropItem(kind, e.x + 0.15, e.y, z, { amount: kind === 'shells' ? 4 : 10 })
    }
    const me = G.sim.player
    if (info.shard && Math.hypot(e.x - me.x, e.y - me.y) <= 3) dropItem('shard', e.x - 0.15, e.y, z, { amount: info.shard, life: 3, scale: 0.3 })
  }

  /** how = { fist, reflected } */
  function hurtEnemy(e, dmg, how = {}) {
    if (e.state === 'dead') return
    if (e.shielded) {
      sfxAt('shieldHit', e.x, e.y)
      return
    }
    e.hp -= dmg
    e.hit = 0.08
    e.dormant = false
    if (!e.awake) {
      e.awake = true
      e.state = 'chase'
    }
    if (e.hp <= 0) {
      e.hp = 0
      e.state = 'dead'
      e.dieT = 0
      G.kills++
      sfxAt(`${e.kind}Death`, e.x, e.y)
      dropLoot(e, how.fist)
    } else if (rng() < ENEMY[e.kind].pain) {
      e.state = 'pain'
      e.t = 0.25
      sfxAt(`${e.kind}Pain`, e.x, e.y)
    }
  }

  function hurtBarrel(b, dmg) {
    if (b.hp <= 0) return
    b.hp -= dmg
    if (b.hp <= 0) b.fuse = 0.22
  }

  const effect = (kind, x, y, z, dur, scale, bright) => G.ents.push({ type: 'fx', kind, x, y, z, t: 0, dur, scale, bright })
  const shake = (x, y, strength) => {
    const me = G.sim.player
    G.shake = Math.max(G.shake, strength * clamp(1 - Math.hypot(x - me.x, y - me.y) / 8, 0, 1))
  }

  function explode(b) {
    effect('boom', b.x, b.y, b.z + 0.05, 0.5, 1.1, true)
    G.blockCell[cellOf(b.x, b.y)] = 0
    b.remove = true
    sfxAt('barrel', b.x, b.y)
    shake(b.x, b.y, 1)
    const from = { x: b.x, y: b.y, z: b.z }
    const hit = (o, mid) => {
      const d = Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z)
      if (d >= 3 || !sees(from, 0.4, o, mid)) return 0
      return Math.round(110 * (1 - d / 3))
    }
    const pd = hit(G.sim.player, 0.5)
    if (pd > 0) hurtPlayer(pd, b, false) // barrels hurt the same on every difficulty
    for (const e of G.ents) {
      if (e === b) continue
      if (e.type === 'enemy' && e.state !== 'dead') {
        const d = hit(e, 0.4)
        if (d > 0) hurtEnemy(e, d)
      } else if (e.type === 'barrel' && e.hp > 0) {
        const d = hit(e, 0.3)
        if (d > 0) hurtBarrel(e, d)
      }
    }
  }

  // --- Weapons ------------------------------------------------------------------------
  const targets = () => G.ents.filter((e) => (e.type === 'enemy' && e.state !== 'dead') || (e.type === 'barrel' && e.hp > 0))
  const bodyOf = (e) => (e.type === 'barrel' ? BARREL : ENEMY[e.kind])
  const eyeOfPlayer = () => {
    const p = G.sim.player
    return [p.x, p.y, p.z + TUNING.playerEyeHeight]
  }

  // The first thing along a ray, in front of whatever wall is behind it.
  function trace(yaw, pitch, maxDist) {
    const [x, y, z] = eyeOfPlayer()
    const d = direction(yaw, pitch)
    const wall = castWorld(G.world, x, y, z, d, 64)
    let best = null
    let bestT = Math.min(wall.t, maxDist)
    for (const e of targets()) {
      const b = bodyOf(e)
      const t = rayCylinder(x, y, z, d, e.x, e.y, e.z, b.radius, b.height)
      if (t < bestT) {
        best = e
        bestT = t
      }
    }
    return { e: best, t: best ? bestT : wall.t, wall, d, x, y, z }
  }

  /**
   * Vertical aim assist: if something is straight ahead left to right but the shot would pass over or
   * under it, returns the pitch that reaches it (when that's within 20 degrees). Never turns the aim.
   */
  function assistedPitch(yaw, pitch, maxDist) {
    if (settings().aimAssist === false || trace(yaw, pitch, maxDist).e) return pitch
    const [x, y, z] = eyeOfPlayer()
    const flat = [Math.cos(yaw), Math.sin(yaw), 0]
    let best = pitch
    let bestDist = maxDist
    for (const e of targets()) {
      const b = bodyOf(e)
      const t = rayCylinder(x, y, 0, flat, e.x, e.y, -1, b.radius, 2) // sideways only
      if (t >= bestDist) continue
      const mid = e.z + b.height / 2
      const angle = Math.atan2(mid - z, Math.hypot(e.x - x, e.y - y))
      if (Math.abs(angle - pitch) > ASSIST_ANGLE || !canSee(G.world, x, y, z, e.x, e.y, mid)) continue
      best = angle
      bestDist = t
    }
    return best
  }

  const bestWeapon = (p) => (p.owned[2] && p.shells > 0 ? 3 : p.bullets > 0 ? 2 : 1)

  function switchTo(w) {
    const p = G.p
    if (!p.owned[w - 1]) return
    if (G.switchT >= 0) {
      G.pending = w
      return
    }
    if (w === p.weapon) return
    G.pending = w
    G.switchT = 0
  }

  /** The mouse wheel: the next weapon you own, up or down. */
  function cycleWeapon(dir) {
    const p = G.p
    let w = G.switchT >= 0 ? G.pending : p.weapon
    for (let i = 0; i < p.owned.length; i++) {
      w = ((w - 1 + dir + p.owned.length) % p.owned.length) + 1
      if (p.owned[w - 1]) return switchTo(w)
    }
  }

  function fire() {
    const p = G.p
    if (G.fireCool > 0 || G.state !== 'play' || G.switchT >= 0) return
    if ((p.weapon === 2 && p.bullets <= 0) || (p.weapon === 3 && p.shells <= 0)) {
      const b = bestWeapon(p)
      if (b !== p.weapon) switchTo(b)
      G.fireCool = 0.2
      return
    }
    const { yaw, pitch } = G.sim.player
    G.atk = 0
    if (p.weapon === 1) {
      const w = WEAPON.fist
      G.fireCool = w.cool
      G.parryT = PARRY.window
      const parried = parry()
      const t = trace(yaw, assistedPitch(yaw, pitch, w.range), w.range)
      if (t.e) {
        const dmg = rand(...w.damage)
        if (t.e.type === 'barrel') hurtBarrel(t.e, dmg)
        else hurtEnemy(t.e, dmg, { fist: true })
        sfx('punch')
      } else if (!parried) sfx('fistSwing')
      return // the fist doesn't wake anything
    }
    const hits = new Map()
    const aim = assistedPitch(yaw, pitch, 64)
    let knocked = false
    const shot = (spread, dmg) => {
      const t = trace(yaw + rand(-1, 1) * spread * DEG, aim + rand(-1, 1) * spread * 0.5 * DEG, 64)
      const at = Math.max(0.3, t.t - 0.08)
      const mark = (kind, bright) => effect(kind, t.x + t.d[0] * at, t.y + t.d[1] * at, t.z + t.d[2] * at - 0.18, 0.3, 0.35, bright)
      if (t.e) {
        hits.set(t.e, (hits.get(t.e) || 0) + dmg)
        if (t.e.type === 'enemy' && !t.e.shielded) mark('blood', false)
        else mark('puff', true)
      } else if (!t.wall.sky && t.wall.t < 40) {
        mark('puff', true)
        // A secret door sounds hollow.
        const c = t.wall.cell
        if (!knocked && c >= 0 && G.world.tile[c] === T.SECRET && !isCloset(c)) {
          knocked = true
          sfxAt('knock', (c % G.world.mw) + 0.5, ((c / G.world.mw) | 0) + 0.5)
        }
      }
    }
    if (p.weapon === 2) {
      p.bullets--
      G.fireCool = WEAPON.pistol.cool
      sfx('pistol')
      shot(0, WEAPON.pistol.damage)
    } else {
      const w = WEAPON.shotgun
      p.shells--
      G.fireCool = w.cool
      sfx('shotgun')
      for (let i = 0; i < w.pellets; i++) shot(w.spread, w.damage)
    }
    // One hit per target, so one blast makes one pain sound.
    for (const [e, dmg] of hits) {
      if (e.type === 'barrel') hurtBarrel(e, dmg)
      else {
        hurtEnemy(e, dmg)
        if (p.weapon === 3 && ENEMY[e.kind].light && e.state !== 'dead') {
          const me = G.sim.player
          const d = Math.hypot(e.x - me.x, e.y - me.y) || 1
          if (d < 5) moveEnemy(e, e.x + ((e.x - me.x) / d) * WEAPON.shotgun.knockback, e.y + ((e.y - me.y) / d) * WEAPON.shotgun.knockback)
        }
      }
    }
    G.flash = 0.07
    noiseAlert()
  }

  // --- Projectiles ----------------------------------------------------------------------
  /**
   * kind 'fireball', 'orb' or 'bolt', thrown by an enemy at the player's chest from `height` above its
   * feet, turned aside by `turn` radians. lead (0 to 1) aims that much of the way toward where a
   * player who keeps moving the same way will be when it arrives.
   */
  function throwProjectile(kind, owner, speed, damage, height, turn = 0, lead = 0) {
    const p = G.sim.player
    const sp0 = speed * diff().fireball
    const ahead = lead * (Math.hypot(p.x - owner.x, p.y - owner.y) / sp0)
    const ax = p.x + p.vx * ahead - owner.x
    const ay = p.y + p.vy * ahead - owner.y
    const dx = ax * Math.cos(turn) - ay * Math.sin(turn)
    const dy = ax * Math.sin(turn) + ay * Math.cos(turn)
    const dist = Math.hypot(dx, dy) || 0.001
    const sp = speed * diff().fireball
    const z = owner.z + height
    const out = ENEMY[owner.kind].body + 0.1
    const flight = Math.max(0.05, (dist - out) / sp)
    G.ents.push({
      type: kind, owner: owner.id, damage, reflected: false,
      x: owner.x + (dx / dist) * out, y: owner.y + (dy / dist) * out, z,
      vx: (dx / dist) * sp, vy: (dy / dist) * sp, vz: (p.z + 0.45 - z) / flight, life: 8, scale: kind === 'orb' ? 0.4 : kind === 'bolt' ? 0.3 : 0.35,
    })
  }

  // Punches any projectile that's about to arrive back at whoever threw it.
  function parry() {
    const me = G.sim.player
    let any = false
    for (const s of G.ents) {
      if ((s.type !== 'fireball' && s.type !== 'orb') || s.reflected || s.remove) continue
      const dx = s.x - me.x
      const dy = s.y - me.y
      const d = Math.hypot(dx, dy)
      if (d > PARRY.range || s.z < me.z - 0.4 || s.z > me.z + TUNING.playerHeight + 0.6) continue
      if (d > 0.3 && (dx * Math.cos(me.yaw) + dy * Math.sin(me.yaw)) / d < PARRY.cone) continue
      const speed = Math.hypot(s.vx, s.vy) * PARRY.speed
      const owner = G.ents.find((e) => e.id === s.owner && e.state !== 'dead')
      let tx = Math.cos(me.yaw)
      let ty = Math.sin(me.yaw)
      let vz = Math.tan(me.pitch) * speed
      if (owner) {
        const ox = owner.x - s.x
        const oy = owner.y - s.y
        const od = Math.hypot(ox, oy) || 1
        tx = ox / od
        ty = oy / od
        vz = ((owner.z + ENEMY[owner.kind].height / 2 - s.z) / od) * speed
      }
      Object.assign(s, { vx: tx * speed, vy: ty * speed, vz, reflected: true, damage: s.damage * PARRY.damage, life: 6 })
      any = true
    }
    if (any) {
      G.parryT = 0
      G.bonus = 0.5
      sfx('parry')
    }
    return any
  }

  function updateProjectile(s, dt) {
    const p = G.sim.player
    const w = G.world
    s.life -= dt
    const burst = () => {
      s.remove = true
      sfxAt('fireballHit', s.x, s.y)
      effect('boom', s.x - s.vx * 0.02, s.y - s.vy * 0.02, s.z - 0.3, 0.35, 0.6, true)
    }
    // Small steps, so a fast returned shot can't pass through what it was sent at.
    const steps = Math.max(1, Math.ceil((Math.hypot(s.vx, s.vy) * dt) / 0.15))
    for (let k = 0; k < steps && !s.remove; k++) {
      s.x += (s.vx * dt) / steps
      s.y += (s.vy * dt) / steps
      s.z += (s.vz * dt) / steps
      if (s.reflected) {
        const e = G.ents.find((o) => o.type === 'enemy' && o.state !== 'dead' && Math.hypot(s.x - o.x, s.y - o.y) < ENEMY[o.kind].radius + 0.2 && s.z > o.z - 0.2 && s.z < o.z + ENEMY[o.kind].height + 0.2)
        if (e) {
          if (e.shielded && s.type === 'orb') breakShield(e)
          else hurtEnemy(e, s.damage, { reflected: true })
          return burst()
        }
      } else if (G.state === 'play' && Math.hypot(s.x - p.x, s.y - p.y) < (s.type === 'bolt' ? 0.32 : 0.4) && s.z > p.z - 0.2 && s.z < p.z + TUNING.playerHeight + 0.2) {
        // A dash carries you through bolts unharmed.
        if (s.type === 'bolt' && p.dashing > 0) continue
        hurtPlayer(s.damage, { x: s.x - s.vx, y: s.y - s.vy })
        return burst()
      }
      const b = G.ents.find((o) => o.type === 'barrel' && o.hp > 0 && Math.hypot(s.x - o.x, s.y - o.y) < 0.4 && s.z < o.z + 0.8)
      if (b) {
        hurtBarrel(b, 20)
        return burst()
      }
      const i = inMap(s.x, s.y) ? cellOf(s.x, s.y) : -1
      if (i < 0 || isWallCell(w, i) || s.z < w.floorH[i] || (!w.outdoor[i] && s.z > w.ceilH[i])) return burst()
    }
    if (s.life <= 0) burst()
  }

  // A ring of fire along the ground from the Warden's stomp. It hurts once as it passes, unless
  // you're in the air or something solid stands between you and where it started.
  function shockwave(owner, damage) {
    G.ents.push({ type: 'wave', x: owner.x, y: owner.y, z: owner.z, r: ENEMY[owner.kind].body, speed: 6.5 * diff().fireball, max: 14, damage, done: false })
    sfxAt('slam', owner.x, owner.y)
    shake(owner.x, owner.y, 0.8)
    effect('boom', owner.x, owner.y, owner.z, 0.4, 1.1, true)
  }

  function updateWave(s, dt) {
    const before = s.r
    s.r += s.speed * dt
    if (s.r >= s.max) s.remove = true
    const p = G.sim.player
    if (s.done || G.state !== 'play' || !inMap(p.x, p.y)) return
    const d = Math.hypot(p.x - s.x, p.y - s.y)
    if (d < before - 0.15 || d > s.r + 0.15) return
    s.done = true
    const lift = p.z - G.world.floorH[cellOf(p.x, p.y)]
    if (lift < 0.35 && canSee(G.world, s.x, s.y, s.z + 0.3, p.x, p.y, p.z + 0.3)) {
      hurtPlayer(s.damage, s)
      G.shake = Math.max(G.shake, 0.6)
    }
  }

  // A rune circle on the floor that erupts after `fuse` seconds, hurting anyone still inside.
  function brand(x, y, fuse, damage) {
    const i = inMap(x, y) ? cellOf(x, y) : -1
    if (i < 0 || isWallCell(G.world, i)) return
    G.ents.push({ type: 'brand', x, y, z: G.world.floorH[i], t: 0, fuse, damage, radius: BRAND_RADIUS })
  }

  function updateBrand(s, dt) {
    s.t += dt
    if (s.t < s.fuse) return
    s.remove = true
    sfxAt('barrel', s.x, s.y)
    for (let k = 0; k < 3; k++) effect('boom', s.x + (rng() - 0.5) * 0.8, s.y + (rng() - 0.5) * 0.8, s.z, 0.45, 0.8, true)
    shake(s.x, s.y, 0.4)
    const p = G.sim.player
    if (G.state === 'play' && Math.hypot(p.x - s.x, p.y - s.y) < s.radius + 0.15 && p.z - s.z < 1.6) hurtPlayer(s.damage, s)
  }

  function breakShield(e) {
    e.shielded = false
    e.state = 'stun'
    e.t = 2.5
    e.volleys = 0
    sfxAt('shieldBreak', e.x, e.y)
    message('The shield breaks!')
  }

  // --- Using things -------------------------------------------------------------------
  function isCloset(i) {
    return !!G.world.tagDefs[G.world.tags[i]]?.closet
  }

  function openDoor(i, sound) {
    if (G.world.door[i] >= 1 || G.opening.has(i)) return
    G.closing.delete(i)
    G.opening.add(i)
    if (sound) sfxAt('door', (i % G.world.mw) + 0.5, ((i / G.world.mw) | 0) + 0.5)
  }

  function use() {
    if (G.state !== 'play') return
    const p = G.sim.player
    const w = G.world
    const dx = Math.cos(p.yaw)
    const dy = Math.sin(p.yaw)
    for (let d = 0.3; d <= 1.6; d += 0.1) {
      const x = p.x + dx * d
      const y = p.y + dy * d
      if (!inMap(x, y)) return
      const i = cellOf(x, y)
      const t = w.tile[i]
      if (t === T.FLOOR) continue
      if (isDoorCell(w, i)) {
        if (w.door[i] >= DOOR_PASSABLE) continue
        if (G.sealed.has(i)) {
          message('The door is sealed.')
          sfx('grunt')
          return
        }
        if (isCloset(i)) return sfx('grunt')
        const lock = w.lock[i]
        if (lock && !G.p.keys[lock - 1]) {
          message(`You need the ${KEY_NAMES[lock - 1]} keycard`)
          sfx('grunt')
          return
        }
        openDoor(i, true)
        return
      }
      if (t === T.EXIT) {
        sfx('switch')
        finishLevel()
        return
      }
      sfx('grunt')
      return
    }
  }

  // --- Triggers and lockdowns ------------------------------------------------------------
  const cellsTagged = (tag) => {
    const out = []
    for (let i = 0; i < G.world.n; i++) if (G.world.tags[i] === tag) out.push(i)
    return out
  }
  const enemiesTagged = (tag) => G.ents.filter((e) => e.type === 'enemy' && e.tag === tag)

  function runActions(actions) {
    for (const a of actions) {
      if (a.open) cellsTagged(a.open).filter((i) => isDoorCell(G.world, i)).forEach((i) => openDoor(i, true))
      else if (a.wake) enemiesTagged(a.wake).forEach(wake)
      else if (a.message) message(a.message, 4)
      else if (a.checkpoint) saveCheckpoint()
    }
  }

  function checkTriggers(picked) {
    const here = G.world.tags[cellOf(G.sim.player.x, G.sim.player.y)]
    G.world.triggers.forEach((t, n) => {
      if (G.triggers[n]) return
      const on = t.on
      let fired = false
      if (on.enter !== undefined) fired = here === on.enter
      else if (on.pickup !== undefined) fired = picked.includes(on.pickup)
      else if (on.cleared !== undefined) {
        const group = enemiesTagged(on.cleared)
        fired = group.length > 0 && group.every((e) => e.state === 'dead')
      }
      if (!fired) return
      G.triggers[n] = true
      runActions(t.do)
    })
  }

  function spawnWave(n) {
    const l = G.world.lockdowns[n]
    const s = G.lockdowns[n]
    const used = {}
    for (const entry of l.waves[s.wave]) {
      const spots = cellsTagged(entry.at)
      if (!spots.length) continue
      const k = used[entry.at] || 0
      used[entry.at] = k + 1
      const i = spots[k % spots.length]
      const x = (i % G.world.mw) + 0.5
      const y = ((i / G.world.mw) | 0) + 0.5
      const e = makeEnemy(entry.kind, x, y, G.world.floorH[i], { awake: true, state: 'chase', wave: `${n}:${s.wave}`, cool: rand(0.8, 1.8) })
      G.ents.push(e)
      effect('boom', x, y, G.world.floorH[i], 0.4, 0.9, true)
      sfxAt(`${entry.kind}Sight`, x, y)
    }
  }

  function updateLockdowns(dt) {
    const p = G.sim.player
    const here = G.world.tags[cellOf(p.x, p.y)]
    G.world.lockdowns.forEach((l, n) => {
      const s = G.lockdowns[n]
      if (s.state === 'waiting' && here === l.room) {
        saveCheckpoint(false) // before anything changes, so dying replays the whole lockdown
        s.state = 'active'
        s.wave = 0
        s.pause = 1
        for (const i of cellsTagged(l.doors).filter((c) => isDoorCell(G.world, c))) {
          G.opening.delete(i)
          G.closing.add(i)
          G.sealed.add(i)
        }
        sfx('slam')
        message('Lockdown!')
        return
      }
      if (s.state !== 'active') return
      if (s.pause > 0) {
        s.pause -= dt
        if (s.pause <= 0) spawnWave(n)
        return
      }
      if (G.ents.some((e) => e.type === 'enemy' && e.wave === `${n}:${s.wave}` && e.state !== 'dead')) return
      if (s.wave + 1 < l.waves.length) {
        s.wave++
        s.pause = 0.8
      } else {
        s.state = 'done'
        for (const i of cellsTagged(l.doors)) {
          if (!isDoorCell(G.world, i)) continue
          G.sealed.delete(i)
          openDoor(i, true)
        }
        message('The doors open.')
      }
    })
  }

  // A door doesn't close on anyone standing in it.
  const occupied = (i) => {
    const x = (i % G.world.mw) + 0.5
    const y = ((i / G.world.mw) | 0) + 0.5
    const near = (b, r) => Math.abs(b.x - x) < 0.5 + r && Math.abs(b.y - y) < 0.5 + r
    return near(G.sim.player, 0.25) || G.ents.some((e) => e.type === 'enemy' && e.state !== 'dead' && near(e, ENEMY[e.kind].half))
  }

  function moveDoors(dt) {
    for (const i of G.opening) {
      G.world.door[i] = Math.min(1, G.world.door[i] + dt * 1.6)
      if (G.world.door[i] >= 1) G.opening.delete(i)
    }
    for (const i of G.closing) {
      if (occupied(i)) continue
      G.world.door[i] = Math.max(0, G.world.door[i] - dt * 3)
      if (G.world.door[i] <= 0) G.closing.delete(i)
    }
  }

  // --- Pickups --------------------------------------------------------------------------
  function pickup(e) {
    const p = G.p
    const D = diff()
    let took = true
    let gotAmmo = 0
    switch (e.kind) {
      case 'vial':
        if (p.hp >= 100) return false
        p.hp = Math.min(100, p.hp + 10)
        message('Picked up a health vial.')
        break
      case 'medkit':
        if (p.hp >= 100) return false
        p.hp = Math.min(100, p.hp + 25)
        message('Picked up a medkit.')
        break
      case 'shard':
        if (p.hp >= 100) return false
        p.hp = Math.min(100, p.hp + e.amount)
        sfx('shard')
        took = false
        break
      case 'mag':
      case 'ammobox': {
        if (p.bullets >= MAX_BULLETS) return false
        const n = e.amount ?? (e.kind === 'mag' ? 10 : 50) * D.ammo
        p.bullets = Math.min(MAX_BULLETS, p.bullets + n)
        message(e.kind === 'mag' ? `Picked up ${n} bullets.` : 'Picked up a box of ammo.')
        gotAmmo = 2
        break
      }
      case 'shells': {
        if (p.shells >= MAX_SHELLS) return false
        const n = e.amount ?? 4 * D.ammo
        p.shells = Math.min(MAX_SHELLS, p.shells + n)
        message(`Picked up ${n} shells.`)
        gotAmmo = 3
        break
      }
      case 'shotgun':
        p.owned[2] = true
        p.shells = Math.min(MAX_SHELLS, p.shells + 8 * D.ammo)
        message('You got the shotgun!')
        sfx('weaponPickup')
        switchTo(3)
        took = false
        break
      case 'vest':
        if (p.armor >= 100) return false
        p.armor = 100
        message('Picked up an armor vest.')
        break
      case 'bonus':
        p.armor = Math.min(200, p.armor + 10)
        message('Picked up an armor bonus.')
        break
      case 'key_r':
      case 'key_b':
      case 'key_y': {
        const k = { key_r: 0, key_b: 1, key_y: 2 }[e.kind]
        p.keys[k] = true
        message(`Picked up the ${KEY_NAMES[k]} keycard.`)
        break
      }
    }
    if (took) sfx('pickup')
    if (gotAmmo && p.weapon === 1 && p.owned[gotAmmo - 1]) switchTo(gotAmmo)
    e.remove = true
    if (!e.dropped) G.items++
    G.bonus = Math.max(G.bonus, 0.6)
    return true
  }

  // --- Enemies --------------------------------------------------------------------------
  // enemies.js decides what each kind does; this is what it may use.
  const brains = enemyBrains({
    get G() {
      return G
    },
    rng, rand, diff, sfx, sfxAt, message, effect, shake, sees, moveEnemy, nextCell, wake, hurtPlayer, throwProjectile, makeEnemy, shockwave, brand,
  })

  // --- What the screen says to do ---------------------------------------------------------
  function objective() {
    const n = G.lockdowns.findIndex((s) => s.state === 'active')
    if (n >= 0) return `Survive: wave ${G.lockdowns[n].wave + 1}/${G.world.lockdowns[n].waves.length}`
    if (G.def.objective === 'boss') return 'Defeat the Warden'
    if (G.ents.some((e) => e.type === 'item' && e.kind.startsWith('key_'))) return 'Find the keycard'
    return 'Reach the exit switch'
  }

  const boss = () => G.ents.find((e) => e.type === 'enemy' && e.kind === 'warden')

  // So the boss fight can't be lost to an empty gun: whenever no ammo is lying around, some drops in
  // at one of the hound spots after a while.
  function resupply(dt) {
    const spec = G.def.boss
    if (!spec) return
    if (G.ents.some((e) => e.type === 'item' && (e.kind === 'mag' || e.kind === 'shells' || e.kind === 'ammobox'))) {
      G.supplyT = SUPPLY_TIME
      return
    }
    G.supplyT = (G.supplyT ?? SUPPLY_TIME) - dt
    if (G.supplyT > 0) return
    G.supplyT = SUPPLY_TIME
    const spots = []
    for (let i = 0; i < G.world.n; i++) if (G.world.tags[i] === spec.adds) spots.push(i)
    if (!spots.length) return
    const i = spots[(rng() * spots.length) | 0]
    const x = (i % G.world.mw) + 0.5
    const y = ((i / G.world.mw) | 0) + 0.5
    const z = G.world.floorH[i]
    dropItem('mag', x - 0.2, y, z, { amount: 20 })
    if (G.p.owned[2]) dropItem('shells', x + 0.2, y, z, { amount: 6 })
    effect('boom', x, y, z, 0.4, 0.7, true)
    sfxAt('weaponPickup', x, y)
  }

  // --- One step ---------------------------------------------------------------------------
  /**
   * Advances by dt seconds. input is stepSim's input (movement, looking, jump, dash) plus
   * fire (held), use (pressed), weapon (1-3 pressed, else 0), cycle (-1, 0, 1), last and map (pressed).
   */
  function step(dt, input) {
    const playing = G.state === 'play'
    const body = G.sim.player
    G.stateT += dt
    if (playing) G.time += dt

    if (playing) {
      const moved = stepSim(G.sim, dt, { ...input, settings: settings() })
      for (const name of moved) if (name !== 'step') sfx(name)
      if (moved.includes('land')) G.shake = Math.max(G.shake, 0.35)
      if (input.use) use()
      if (G.state !== 'play') return
      if (input.weapon) switchTo(input.weapon)
      if (input.cycle) cycleWeapon(input.cycle)
      if (input.last) switchTo(G.lastWeapon)
      if (input.map) G.automap = !G.automap
      if (input.fire) fire()
      if (G.parryT > 0) {
        G.parryT -= dt
        parry()
      }
      const walking = !!(input.forward || input.strafe) && body.onGround
      if (walking) G.bob += dt * 11
      G.moveAmt += ((walking ? 1 : 0) - G.moveAmt) * Math.min(1, dt * 8)

      // Lava burns while your feet are in it.
      const here = cellOf(body.x, body.y)
      if (G.world.lava[here] && body.z - G.world.floorH[here] < 0.05) {
        G.lavaT -= dt
        if (G.lavaT <= 0) {
          G.lavaT = LAVA.every
          sfx('fireballHit')
          hurtPlayer(LAVA.damage)
          if (G.state !== 'play') return
          if (!G.toldLava) {
            G.toldLava = true
            message('Lava! Get out of it.', 3)
          }
        }
      } else G.lavaT = Math.min(G.lavaT, 0.15)

      const sid = G.world.secretId[here]
      if (sid >= 0 && !G.secretsFound.has(sid)) {
        G.secretsFound.add(sid)
        message('You found a secret area!')
        sfx('secret')
      }
    } else {
      G.moveAmt = Math.max(0, G.moveAmt - dt * 4)
    }

    // Weapon switching: lower, swap, raise.
    if (G.switchT >= 0) {
      const before = G.switchT
      G.switchT += dt
      if (before < 0.15 && G.switchT >= 0.15 && G.p.weapon !== G.pending) {
        G.lastWeapon = G.p.weapon
        G.p.weapon = G.pending
      }
      if (G.switchT >= 0.3) {
        G.switchT = -1
        if (G.pending !== G.p.weapon) switchTo(G.pending)
      }
    }

    G.fireCool = Math.max(0, G.fireCool - dt)
    G.atk += dt
    G.flash = Math.max(0, G.flash - dt)
    G.hurt = Math.max(0, G.hurt - dt * 1.5)
    G.bonus = Math.max(0, G.bonus - dt * 2)
    G.shake = Math.max(0, G.shake - dt * 2.5)
    G.msgT = Math.max(0, G.msgT - dt)
    for (const h of G.hurtFrom) h.t -= dt
    G.hurtFrom = G.hurtFrom.filter((h) => h.t > 0)

    moveDoors(dt)

    G.flowT -= dt
    if (G.flowT <= 0 || cellOf(body.x, body.y) !== G.flowCell) {
      G.flowT = 0.5
      buildFlow()
    }
    G.seenT -= dt
    if (G.seenT <= 0) {
      G.seenT = 0.1
      markSeen()
    }

    const picked = []
    // Things added during this step (shots, drops) get their first update next time.
    for (const e of G.ents.slice()) {
      if (e.type === 'enemy') {
        e.hit = Math.max(0, e.hit - dt)
        fall(e, dt)
        if (e.state === 'dead') e.dieT += dt
        else brains.update(e, dt)
      } else if (SHOTS.has(e.type)) updateProjectile(e, dt)
      else if (e.type === 'wave') updateWave(e, dt)
      else if (e.type === 'brand') updateBrand(e, dt)
      else if (e.type === 'barrel') {
        if (e.fuse >= 0) {
          e.fuse -= dt
          if (e.fuse < 0 && !e.remove) explode(e)
        }
      } else if (e.type === 'fx') {
        e.t += dt
        if (e.t >= e.dur) e.remove = true
      } else if (e.type === 'item') {
        if (e.life !== undefined) {
          e.life -= dt
          if (e.life <= 0) e.remove = true
        }
        if (!e.remove && G.state === 'play' && Math.hypot(e.x - body.x, e.y - body.y) < 0.6 && Math.abs(e.z - body.z) < 0.8) {
          if (pickup(e) && e.tag) picked.push(e.tag)
        }
      }
    }
    if (G.ents.some((e) => e.remove)) G.ents = G.ents.filter((e) => !e.remove)

    if (G.state !== 'play') return
    checkTriggers(picked)
    updateLockdowns(dt)

    const warden = boss()
    if (warden && warden.state === 'dead') {
      G.bossT += dt
      if (G.bossT > 2.5) return finishLevel()
    } else if (warden && warden.awake) resupply(dt)
    const fight = G.lockdowns.some((s) => s.state === 'active') || !!(warden && warden.awake && warden.state !== 'dead')
    if (fight !== G.fight) {
      G.fight = fight
      events.push({ type: 'fight', on: fight })
    }
  }

  const game = {
    get G() {
      return G
    },
    get run() {
      return run
    },
    levels,
    step, newGame, loadLevel, restartLevel, restoreCheckpoint, saveCheckpoint, advance, finishLevel,
    fire, use, switchTo, cycleWeapon, hurtPlayer, hurtEnemy, explode, assistedPitch, trace, objective, boss,
    /** The events since the last call. */
    drainEvents() {
      const out = events
      events = []
      return out
    },
  }
  newGame()
  return game
}
