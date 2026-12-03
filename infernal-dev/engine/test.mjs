// Engine test for Infernal v0.3. Usage: node test.mjs stub | real
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as FB from './fakebrowser.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const real = path.resolve(here, '../../infernal/extended')
const mode = process.argv[2] || 'stub'
const seed = Number(process.argv[3] || 1)

// Deterministic Math.random
let rs = seed * 2654435761 >>> 0
Math.random = () => {
  rs ^= rs << 13; rs >>>= 0
  rs ^= rs >> 17
  rs ^= rs << 5; rs >>>= 0
  return rs / 4294967296
}

FB.install()
let dir = real
if (mode === 'stub') {
  dir = path.join(here, 'stub')
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir)
  fs.copyFileSync(path.join(real, 'index.js'), path.join(dir, 'index.js'))
  fs.copyFileSync(path.join(real, '..', 'plugin.json'), path.join(dir, 'plugin.json')) // the plugin's manifest, one folder up
  fs.copyFileSync(path.join(real, 'art.js'), path.join(dir, 'art-real.js'))
  for (const f of ['art.js', 'levels.js', 'audio.js', 'sfx.js']) fs.copyFileSync(path.join(here, 'stub-src', f), path.join(dir, f))
} else if (mode === 'hybrid') {
  // The real files, with only levels.js stubbed.
  dir = path.join(here, 'hybrid')
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir)
  for (const f of fs.readdirSync(real)) if (f.endsWith('.js') || f.endsWith('.json')) fs.copyFileSync(path.join(real, f), path.join(dir, f))
  fs.copyFileSync(path.join(here, 'stub-src', 'levels.js'), path.join(dir, 'levels.js'))
}

const results = []
let section = ''
const fails = []
function check(cond, msg) {
  results.push(!!cond)
  if (!cond) fails.push(`[${section}] ${msg}`)
  return !!cond
}
function sec(name) { section = name }

// The game is in infernal/extended; its manifest is the plugin's, one folder up.
const pjPath = fs.existsSync(path.join(dir, 'plugin.json')) ? path.join(dir, 'plugin.json') : path.join(real, '..', 'plugin.json')
const pj = JSON.parse(fs.readFileSync(pjPath, 'utf8'))
const { api, logs, getPanel } = FB.makeApi(pj)
const mod = await import(pathToFileURL(path.join(dir, 'index.js')).href)
const LV = await import(pathToFileURL(path.join(dir, 'levels.js')).href)
mod.activate(api)
const M = FB.mountPanel(getPanel())
const H = M.hook
check(H, 'test hook exposed')

// Record sounds and music calls
const sounds = []
const music = []
const prepared = []
const A = H.audio
{
  const play = A.play.bind(A)
  A.play = (n, d, p) => {
    sounds.push(n)
    if (!Number.isFinite(d) || !Number.isFinite(p)) fails.push(`audio.play(${n}, ${d}, ${p}) non-finite`)
    return play(n, d, p)
  }
  const pm = A.playMusic.bind(A)
  A.playMusic = (i) => { music.push(i); return pm(i) }
  if (typeof A.prepareMusic === 'function') {
    const pr = A.prepareMusic.bind(A)
    A.prepareMusic = (i) => { prepared.push(i); return pr(i) }
  }
}
const played = (n) => sounds.filter((s) => s === n).length
const clearSounds = () => (sounds.length = 0)

const G = () => H.G
const DT = 1 / 60
let god = false
function step(sec, draw = false) {
  const n = Math.round(sec / DT)
  for (let i = 0; i < n; i++) {
    FB.advanceClock(DT * 1000)
    if (god) G().p.hp = 100
    H.update(DT)
    if (draw && i % 6 === 0) H.draw()
  }
}
function stepUntil(fn, max = 5) {
  for (let t = 0; t < max; t += DT) {
    FB.advanceClock(DT * 1000)
    if (god) G().p.hp = 100
    H.update(DT)
    if (fn()) return true
  }
  return false
}
const fullInv = () => ({ hp: 100, armor: 0, bullets: 150, shells: 30, rockets: 20, owned: [true, true, true, true, true], weapon: 2 })
const T = LV.T
const TRAP = T.TRAP ?? 5
const cell = (x, y) => y * G().mw + x
function solidCell(x, y) {
  const g = G()
  if (x < 0 || y < 0 || x >= g.mw || y >= g.mh) return true
  const t = g.tile[cell(x | 0, y | 0)]
  if (t === T.FLOOR) return false
  if (t === T.DOOR || t === T.SECRET || t === TRAP) return g.door[cell(x | 0, y | 0)] < 0.9
  return true
}
function invariants(tag) {
  const g = G()
  const p = g.p
  check(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.a) && Number.isFinite(p.hp), `${tag}: player state finite`)
  check(!solidCell(p.x, p.y), `${tag}: player not inside a wall at ${p.x.toFixed(2)},${p.y.toFixed(2)}`)
  check(p.hp >= 0 && p.hp <= 200, `${tag}: hp in range (${p.hp})`)
  check(p.bullets <= 200 && p.shells <= 50 && p.rockets <= 50 && p.bullets >= 0 && p.shells >= 0 && p.rockets >= 0, `${tag}: ammo in range`)
  for (const e of g.ents) {
    if (!Number.isFinite(e.x) || !Number.isFinite(e.y)) { check(false, `${tag}: ${e.type} position finite`); break }
    if (e.type === 'enemy' && e.state !== 'dead' && solidCell(e.x, e.y)) { check(false, `${tag}: live ${e.kind} inside a wall at ${e.x.toFixed(2)},${e.y.toFixed(2)}`); break }
  }
}
// Load a level and keep only the enemies the test asks for.
function fresh(L, keep = () => false, inv = fullInv()) {
  H.loadLevel(L, inv)
  const g = G()
  g.ents = g.ents.filter((e) => e.type !== 'enemy' || keep(e))
  g.msgT = 0
  return g
}
function place(o, x, y) { o.x = x; o.y = y }
function face(x, y) { const p = G().p; p.a = Math.atan2(y - p.y, x - p.x) }
function enemyAt(ch, x, y, awake = true) {
  const e = G().ents.find((q) => q.type === 'enemy' && q.ch === ch)
  return e
}
function addEnemy(ch, x, y) {
  const e = H.spawnEnemy(ch, x, y, null)
  return e
}
function releaseKeys() { for (const k in H.keys) H.keys[k] = false; FB.fireWindow('mouseup') }

H.setFocused(true)

// ---------------------------------------------------------------------------
sec('mount')
for (const [w, h] of [[640, 400], [320, 400], [960, 200], [960, 400]]) {
  FB.resizeAll(w, h)
  H.draw()
  check(H.W >= 160 && H.W <= 480, `canvas width ${H.W} for ${w}x${h}`)
}
check(FB.stats.wheelListeners === 1, 'wheel listener added once, non-passive')
let t0 = performance.now()
{
  // Render cost at 480 wide
  const start = process.hrtime.bigint()
  for (let i = 0; i < 60; i++) H.draw()
  const ms = Number(process.hrtime.bigint() - start) / 1e6 / 60
  console.log(`render: ${ms.toFixed(2)} ms/frame at ${H.W}x200`)
}

// Find the engine test level (stub: every level; real: appended if the real parser accepts it).
let TL = -1
if (mode === 'stub' || mode === 'hybrid') TL = 0
else {
  const stubLv = await import(pathToFileURL(path.join(here, 'stub-src', 'levels.js')).href)
  try {
    const def = { name: 'Engine Test', music: 0, ambient: 0.5, floor: 'tiles', ceil: 'panel', outdoorFloor: 'dirt', angle: 0, par: 60, rows: stubLv.TEST_ROWS, triggers: stubLv.TEST_TRIGGERS }
    const m = LV.parseLevel(def)
    const okHazard = m.hazard instanceof Uint8Array && m.hazard.some((v) => v)
    const okTrig = Array.isArray(m.triggers) && m.triggers.length === stubLv.TEST_TRIGGERS.length
    const okTrap = m.tile.some((t) => t === TRAP)
    console.log(`real parseLevel on the engine test map: hazard ${okHazard}, triggers ${okTrig}, TRAP ${okTrap}`)
    if (!okHazard || !okTrig || !okTrap) fails.push('[real levels.js] parseLevel does not yet return hazard/triggers/TRAP per spec for the test map')
    LV.LEVELS.push(def)
    TL = LV.LEVELS.length - 1
  } catch (err) {
    fails.push(`[real levels.js] parseLevel rejects the spec test map: ${err.message}`)
  }
}

// ---------------------------------------------------------------------------
sec('random play')
{
  const keysList = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'Space', 'KeyE', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Tab']
  const nLevels = LV.LEVELS.length
  for (let L = 0; L < nLevels; L++) {
    for (const diffName of ['normal', 'hard', 'easy']) {
      H.cfg.difficulty = diffName
      H.loadLevel(L, fullInv())
      M.canvas.dispatch('mousedown', { button: 0 })
      for (let f = 0; f < 2500; f++) {
        if (Math.random() < 0.08) {
          const k = keysList[(Math.random() * keysList.length) | 0]
          const down = Math.random() < 0.6
          if (down) H.input.onKeyDown({ code: k, repeat: false, preventDefault() {}, stopPropagation() {} })
          else H.input.onKeyUp({ code: k, preventDefault() {} })
        }
        if (Math.random() < 0.3) H.input.onMouseMove({ movementX: (Math.random() - 0.5) * 60 })
        if (Math.random() < 0.01) H.input.onWheel({ deltaY: Math.random() < 0.5 ? 100 : -100, preventDefault() {} })
        if (Math.random() < 0.02) H.input.onMouseDown({ button: 0 })
        if (Math.random() < 0.02) FB.fireWindow('mouseup')
        // Mostly keep the player alive so the level gets explored; sometimes let death happen.
        if (G().state === 'play' && G().p.hp < 30 && Math.random() < 0.97) G().p.hp = 100
        // Occasionally teleport the player to a random open cell to reach the triggers.
        if (Math.random() < 0.004 && G().state === 'play') {
          const g = G()
          for (let k = 0; k < 20; k++) {
            const x = 1 + ((Math.random() * (g.mw - 2)) | 0)
            const y = 1 + ((Math.random() * (g.mh - 2)) | 0)
            if (g.tile[y * g.mw + x] === T.FLOOR && !g.blockCell[y * g.mw + x]) { place(g.p, x + 0.5, y + 0.5); break }
          }
        }
        if (Math.random() < 0.002) for (const e of G().ents) if (e.type === 'enemy' && Math.random() < 0.3) H.hurtEnemy(e, 50)
        FB.advanceClock(DT * 1000)
        H.update(DT)
        if (f % 5 === 0) H.draw()
        if (G().state !== 'play' && G().stateT > 1 && G().index === L) {
          if (G().state === 'dead') H.advance()
          else H.loadLevel(L, fullInv())
        }
        if (f % 250 === 0) invariants(`L${L} ${diffName} f${f}`)
        if (G().index !== L) H.loadLevel(L, fullInv())
      }
      releaseKeys()
    }
  }
  H.cfg.difficulty = 'normal'
  const fired = G().fired ? G().fired.size : 0
  console.log(`random play done; last level fired ${fired} triggers`)
}

// ---------------------------------------------------------------------------
if (TL >= 0) {
  sec('hound lunge')
  {
    // Stand still: bitten
    let g = fresh(TL)
    place(g.p, 15.5, 7.5); g.p.a = -Math.PI / 2
    let h = addEnemy('u', 15.5, 4.5); h.cool = 0; h.losT = 0
    check(stepUntil(() => h.state === 'wind', 1), 'hound winds up within 3.5 units')
    const hp0 = g.p.hp
    clearSounds()
    check(stepUntil(() => h.state === 'lunge', 0.5), 'hound lunges after the wind-up')
    const lx = h.lx, ly = h.ly
    check(played('houndLunge') === 1, 'houndLunge sound')
    let same = true
    stepUntil(() => { if (h.state === 'lunge' && (h.lx !== lx || h.ly !== ly)) same = false; return h.state !== 'lunge' }, 1)
    check(same, 'lunge direction is committed')
    check(g.p.hp < hp0 && hp0 - g.p.hp >= 12 && hp0 - g.p.hp <= 20, `bite does 12-20 (took ${hp0 - g.p.hp})`)
    check(played('houndBite') === 1, 'houndBite sound')
    check(Math.abs(h.cool - 1.2) < 0.05, `1.2 s cooldown after a lunge (${h.cool})`)

    // Sidestep: run sideways as soon as it winds up: no bite during that lunge
    g = fresh(TL)
    place(g.p, 15.5, 7.5); g.p.a = -Math.PI / 2
    h = addEnemy('u', 15.5, 4.5); h.cool = 0; h.losT = 0
    stepUntil(() => h.state === 'wind', 1)
    const hp1 = g.p.hp
    H.keys.KeyD = true; H.keys.ShiftLeft = true
    stepUntil(() => h.state === 'lunge', 0.5)
    stepUntil(() => h.state !== 'lunge', 1)
    releaseKeys()
    check(g.p.hp === hp1, `sidestepping dodges the lunge (hp ${hp1} -> ${g.p.hp})`)

    // Pathing: from room A through the door to room B, around a corner
    g = fresh(TL)
    g.door[cell(7, 3)] = 1
    place(g.p, 12.5, 1.5)
    h = addEnemy('u', 2.5, 7.5)
    let best = 99, stuckFor = 0, lastX = h.x, lastY = h.y
    for (let t = 0; t < 6; t += DT) {
      g.p.hp = 100
      FB.advanceClock(DT * 1000); H.update(DT)
      best = Math.min(best, Math.hypot(h.x - g.p.x, h.y - g.p.y))
      if (h.state === 'chase' && Math.hypot(h.x - lastX, h.y - lastY) < 1e-4 && Math.hypot(h.x - g.p.x, h.y - g.p.y) > 1) stuckFor += DT
      lastX = h.x; lastY = h.y
    }
    check(best < 1.2, `hound finds its way through the door (closest ${best.toFixed(2)})`)
    check(stuckFor < 0.5, `hound doesn't get stuck on walls (${stuckFor.toFixed(2)} s still)`)
  }

  sec('brute')
  {
    let g = fresh(TL)
    place(g.p, 10.5, 7.5); face(16.5, 7.5)
    let b = addEnemy('z', 16.5, 7.5); b.cool = 0; b.losT = 0
    clearSounds()
    const hp0 = g.p.hp
    stepUntil(() => g.ents.some((e) => e.type === 'proj' && e.kind === 'slag'), 2)
    const nSlag = g.ents.filter((e) => e.type === 'proj' && e.kind === 'slag').length
    check(nSlag === 1 || nSlag === 3, `brute fires 1 or 3 slag bolts (${nSlag})`)
    check(played('bruteFire') >= 1, 'bruteFire sound')
    check(Math.abs(b.cool - 3) <= 0.51, `brute cooldown 2.5-3.5 (${b.cool.toFixed(2)})`)
    stepUntil(() => played('slagHit') > 0, 3)
    check(played('slagHit') > 0, 'slag bursts (slagHit)')
    const took = hp0 - g.p.hp
    check(took >= 25 && took <= 35 + 15 * 2, `slag direct hit hurts 25-35 (+splash from fan) (took ${took})`)
    check(G().hurtDir !== null && Math.abs(G().hurtDir) < 0.3, `slag from ahead gives hurtDir near 0 (${G().hurtDir})`)
    // Stomp
    g = fresh(TL)
    place(g.p, 10.5, 7.5)
    b = addEnemy('z', 11.7, 7.5); b.cool = 0; b.losT = 0
    clearSounds()
    const hp1 = g.p.hp
    stepUntil(() => played('bruteStomp') > 0, 2)
    check(played('bruteStomp') === 1, 'brute stomps up close')
    check(hp1 - g.p.hp >= 20 && hp1 - g.p.hp <= 30, `stomp does 20-30 (${hp1 - g.p.hp})`)
    // Armor: 220 hp
    check(b.maxHp === 220 && b.hp === 220, 'brute has 220 hp')
  }

  sec('boss')
  {
    god = true
    let g = fresh(TL)
    place(g.p, 18.5, 12.5); face(21.5, 11.5)
    let q = addEnemy('Q', 21.5, 11.5); q.cool = 0; q.losT = 0
    check(g.boss === q || g.boss, 'G.boss is set')
    g.boss = q
    clearSounds()
    stepUntil(() => g.ents.filter((e) => e.type === 'proj').length > 0, 2)
    check(g.ents.filter((e) => e.type === 'proj' && e.kind === 'fireball').length === 5, `phase 1 fan: 5 fireballs (${g.ents.filter((e) => e.type === 'proj').length})`)
    check(played('bossCast') >= 1, 'bossCast sound')
    // next attack is a slam
    g.p.hp = 100
    place(g.p, 19.5, 11.5)
    q.cool = 0
    const hpS = () => g.p.hp
    stepUntil(() => played('bossSlam') > 0, 4)
    check(played('bossSlam') === 1, 'boss alternates to a slam')
    check(g.ents.filter((e) => e.type === 'fx' && e.kind === 'shock').length === 1, 'slam spawns the shock ring fx')
    check(g.shake > 0, 'slam shakes the view')
    H.draw()
    // phase 2
    q.hp = 900
    clearSounds()
    step(0.05)
    check(q.phase === 2, 'boss enters phase 2 at <=50%')
    g.ents = g.ents.filter((e) => e.type !== 'proj')
    q.cool = 0; q.state = 'chase'
    const houndsBefore = g.ents.filter((e) => e.kind === 'hound' && e.state !== 'dead').length
    stepUntil(() => played('bossSummon') > 0, 4)
    step(0.05)
    const houndsAfter = g.ents.filter((e) => e.kind === 'hound' && e.state !== 'dead').length
    check(houndsAfter - houndsBefore === 2, `boss summons 2 hounds (${houndsBefore} -> ${houndsAfter})`)
    check(played('teleport') >= 1 && g.ents.some((e) => e.type === 'fx' && e.kind === 'tele'), 'summoned hounds teleport in')
    check(g.ents.filter((e) => e.kind === 'hound').every((e) => e.awake), 'summoned hounds are awake')
    // Max 4 alive
    for (let i = 0; i < 4; i++) {
      q.summonT = 0; q.cool = 0; q.state = 'chase'; g.p.hp = 100
      stepUntil(() => q.state === 'attack' && q.atk === 'summon' && q.fired, 3)
      step(0.6)
    }
    check(g.ents.filter((e) => e.kind === 'hound' && e.state !== 'dead').length <= 4, 'no more than 4 hounds alive')
    // 7-fireball fan
    for (const e of g.ents) if (e.kind === 'hound') H.hurtEnemy(e, 999)
    g.ents = g.ents.filter((e) => e.type !== 'proj')
    q.summonT = 99; q.nextSlam = false; q.cool = 0; q.state = 'chase'; g.p.hp = 100
    place(g.p, 18.5, 12.5)
    stepUntil(() => g.ents.some((e) => e.type === 'proj'), 3)
    check(g.ents.filter((e) => e.type === 'proj' && e.kind === 'fireball').length === 7, `phase 2 fan: 7 fireballs (${g.ents.filter((e) => e.type === 'proj').length})`)
    // Boss bar drawn while awake
    const bars = globalThis.__ART_LOG ? globalThis.__ART_LOG.bossBar : -1
    H.draw()
    if (globalThis.__ART_LOG) check(globalThis.__ART_LOG.bossBar > bars, 'boss bar drawn while the boss is awake')
    // Death opens the exit through onKill
    g.p.hp = 100
    H.hurtEnemy(q, 5000)
    check(q.state === 'dead', 'boss dies')
    step(0.4)
    check(g.fired.has('bossDead'), 'onKill Q trigger fires')
    step(1)
    check(g.tile[cell(24, 10)] === T.FLOOR, 'the exit trap opened and became floor')
    const bars2 = globalThis.__ART_LOG ? globalThis.__ART_LOG.bossBar : 0
    H.draw()
    if (globalThis.__ART_LOG) check(globalThis.__ART_LOG.bossBar === bars2, 'no boss bar after death')
    // Death frames
    step(1)
    H.draw()
    god = false
  }

  sec('boss room trigger and music')
  {
    let g = fresh(TL, (e) => e.kind === 'boss')
    const q = g.ents.find((e) => e.kind === 'boss')
    music.length = 0
    place(g.p, 18.5, 10.5)
    step(0.1)
    check(g.fired.has('bossRoom'), 'area trigger fires on entering')
    check(q && q.awake, 'wake rectangle wakes the boss')
    if (mode !== 'real') check(music.includes(3), 'trigger switches to music 3')
    check(prepared.length > 0 || typeof A.prepareMusic !== 'function', 'prepareMusic called at load')
  }

  sec('rockets')
  {
    let g = fresh(TL)
    // Self-damage near a wall
    place(g.p, 8.7, 7.5); g.p.a = Math.PI
    H.switchTo(5); step(0.4)
    check(g.p.weapon === 5, 'switched to launcher')
    const r0 = g.p.rockets
    clearSounds()
    H.fire()
    check(g.p.rockets === r0 - 1, 'a rocket used')
    check(played('launcher') === 1, 'launcher sound')
    stepUntil(() => played('rocketHit') > 0, 1)
    check(played('rocketHit') === 1, 'rocket explodes on the wall')
    const self = 100 - g.p.hp
    check(self > 15 && self <= 45, `self-damage at half (took ${self})`)
    // Point blank at a wall
    g = fresh(TL)
    place(g.p, 8.3, 7.5); g.p.a = Math.PI
    g.p.weapon = 5
    H.fire()
    check(100 - g.p.hp >= 30 && 100 - g.p.hp <= 45, `point-blank rocket hurts ~43 (took ${100 - g.p.hp})`)
    // Direct hit and splash on enemies, sets off a barrel
    g = fresh(TL)
    place(g.p, 13.5, 8.5); face(13.5, 4.5)
    g.p.weapon = 5
    const f1 = addEnemy('f', 13.5, 6.0); f1.awake = false; f1.state = 'idle'
    clearSounds()
    H.fire()
    stepUntil(() => played('rocketHit') > 0, 1)
    check(f1.state === 'dead', `rocket direct hit + splash kills a fiend (hp ${f1.hp})`)
    step(0.5)
    check(played('barrel') >= 1, 'the explosion sets off the barrel nearby')
    // Splash needs LOS: enemy behind a wall survives
    g = fresh(TL)
    place(g.p, 10.5, 8.5); g.p.a = Math.PI
    g.p.weapon = 5
    const hidden = addEnemy('c', 6.5, 8.5) // in room A, behind the wall at x=7
    hidden.awake = false; hidden.state = 'idle'
    H.fire()
    stepUntil(() => played('rocketHit') > 0, 1)
    step(0.1)
    check(hidden.state !== 'dead' && hidden.hp === 20, 'no splash through walls')
  }

  sec('arena lock')
  {
    let g = fresh(TL, (e) => e.y > 10) // keep the arena's own enemies
    clearSounds()
    g.p.hp = 100
    place(g.p, 15.5, 10.1)
    step(DT)
    check(g.fired.has('arena'), 'arena trigger fires')
    const gi = cell(15, 9)
    check(g.tile[gi] === TRAP, 'closes cell becomes a TRAP')
    check(played('arenaLock') === 1, 'arenaLock sound')
    check(g.ents.filter((e) => e.type === 'fx' && e.kind === 'tele').length >= 2, 'teleport fx for spawns')
    step(0.4)
    check(g.door[gi] >= 0.9 && !solidCell(15.5, 9.5), 'closing waits while the player stands in the cell')
    place(g.p, 15.5, 11.5)
    step(0.5)
    check(g.door[gi] === 0 && solidCell(15.5, 9.5), 'trap shut once clear')
    check(played('trapDoor') >= 1, 'trapDoor sound on closing')
    const group = g.groups.get('arena')
    check(group && group.length === 4, `arena group: 2 spawned + 2 woken (${group && group.length})`)
    check(group.every((e) => e.awake), 'arena enemies awake')
    // Kill all but one: not clear yet
    group.slice(1).forEach((e) => H.hurtEnemy(e, 999))
    step(0.4)
    check(!g.fired.has('arenaOut'), 'onClear waits for every enemy')
    clearSounds()
    H.hurtEnemy(group[0], 999)
    step(0.3)
    check(g.fired.has('arenaOut'), 'onClear fires when the arena is clear')
    check(played('arenaClear') === 1, 'arenaClear sound')
    step(1)
    check(g.tile[gi] === T.FLOOR, 'arena exit is floor again')
    // Backing out of a pending lock: it waits until you come back in (no locking you out of the arena)
    g = fresh(TL, (e) => e.y > 10)
    place(g.p, 15.5, 10.1)
    step(DT)
    place(g.p, 15.5, 7.5)
    step(0.6)
    check(G().door[cell(15, 9)] >= 0.9, 'lock waits while you are outside the arena')
    place(g.p, 14.5, 11.5)
    step(0.6)
    check(G().door[cell(15, 9)] === 0, 'and shuts once you are back inside')
    // A monster standing in the doorway delays the lock too
    g = fresh(TL)
    const m = addEnemy('f', 15.5, 9.5); m.awake = false; m.state = 'idle'
    place(g.p, 15.5, 12.5)
    H.fireTrigger(g.triggers.find((t) => t.id === 'arena'))
    step(0.5)
    check(G().door[cell(15, 9)] >= 0.9, 'closing waits for a monster in the doorway')
    place(m, 15.5, 8.4)
    step(0.6)
    check(G().door[cell(15, 9)] === 0, 'and closes after it leaves')
    invariants('arena')
    // Automap with closed and open traps
    g.automap = true
    H.draw()
    g.automap = false
  }

  sec('pickups and triggers')
  {
    let g = fresh(TL)
    g.p.owned = [true, true, false, false, false]
    g.p.weapon = 2
    const n0 = g.ents.filter((e) => e.type === 'enemy').length
    place(g.p, 5.5, 5.5)
    step(0.1)
    check(g.p.owned[3], 'picked up the chaingun')
    check(g.fired.has('ambush'), 'onPickup trigger fires')
    check(g.ents.filter((e) => e.type === 'enemy').length === n0 + 1, 'onPickup spawns a hound')
    step(0.4)
    check(g.p.weapon === 4, 'switched to the chaingun on pickup')
    // Orb and drain
    g = fresh(TL)
    g.p.hp = 100
    clearSounds()
    place(g.p, 5.5, 6.5)
    step(DT)
    check(g.p.hp === 200, `orb gives +100 up to 200 (${g.p.hp})`)
    check(played('orbPickup') === 1, 'orbPickup sound')
    place(g.p, 3.5, 7.5)
    step(10)
    check(g.p.hp >= 189 && g.p.hp <= 191, `health over 100 drains 1/s (${g.p.hp})`)
    // Rockets cap
    g = fresh(TL)
    g.p.rockets = 48
    place(g.p, 4.5, 6.5) // E rocketbox
    step(DT)
    check(g.p.rockets === 50, `rockets capped at 50 (${g.p.rockets})`)
    place(g.p, 3.5, 6.5) // e rocket: full, stays
    step(DT)
    check(g.ents.some((e) => e.type === 'item' && e.kind === 'rocket'), 'single rocket left when full')
    // Launcher pickup
    g.p.owned[4] = false
    g.p.rockets = 0
    place(g.p, 2.5, 6.5)
    step(DT)
    check(g.p.owned[4] && g.p.rockets === 2, 'launcher gives weapon 5 and 2 rockets')
  }

  sec('chaingun')
  {
    let g = fresh(TL)
    place(g.p, 10.5, 8.5); g.p.a = 0
    H.switchTo(4); step(0.4)
    check(g.p.weapon === 4, 'switched to chaingun')
    const b0 = g.p.bullets
    clearSounds()
    H.keys.Space = true
    step(0.2)
    check(g.p.bullets === b0, 'no shot during the 0.25 s spin-up')
    check(played('chaingunSpin') === 1, 'chaingunSpin sound')
    step(1.05)
    const shots = b0 - g.p.bullets
    check(shots >= 9 && shots <= 12, `about 10 shots a second after spin-up (${shots})`)
    check(played('chaingun') === shots, `one chaingun sound per shot (${played('chaingun')})`)
    H.draw()
    H.keys.Space = false
    step(0.6)
    check(g.spinUp === 0, 'spin winds down after release')
    // Empty: switches by preference 3, 4, 2, 1 and never to the launcher
    g = fresh(TL)
    g.p.weapon = 3; g.p.shells = 0; g.p.bullets = 10; g.p.rockets = 10
    H.fire(); step(0.4)
    check(g.p.weapon === 4, `empty shotgun -> chaingun (${g.p.weapon})`)
    g.p.bullets = 0; g.p.shells = 0; g.p.weapon = 4; g.spinUp = 1
    H.keys.Space = true; step(0.05); H.keys.Space = false; step(0.4)
    check(g.p.weapon === 1, `no ammo but rockets -> fist, never the launcher (${g.p.weapon})`)
    g.p.weapon = 5; g.p.rockets = 0; g.p.shells = 5
    H.fire(); step(0.4)
    check(g.p.weapon === 3, `empty launcher -> shotgun (${g.p.weapon})`)
  }

  sec('wheel')
  {
    let g = fresh(TL)
    g.p.weapon = 2
    const seq = []
    for (let i = 0; i < 5; i++) {
      FB.advanceClock(200)
      H.input.onWheel({ deltaY: 100, preventDefault() {} })
      step(0.35)
      seq.push(g.p.weapon)
    }
    check(seq.join('') === '34512', `wheel down cycles owned weapons (${seq.join('')})`)
    g.p.owned = [true, true, false, true, false]
    FB.advanceClock(200)
    H.input.onWheel({ deltaY: -100, preventDefault() {} }); step(0.35)
    check(g.p.weapon === 1, `wheel up from 2 -> 1 (${g.p.weapon})`)
    FB.advanceClock(200)
    H.input.onWheel({ deltaY: -100, preventDefault() {} }); step(0.35)
    check(g.p.weapon === 4, `wheel up from 1 skips unowned -> 4 (${g.p.weapon})`)
    // Ignored outside play
    H.openMenu()
    FB.advanceClock(200)
    H.input.onWheel({ deltaY: 100, preventDefault() {} })
    check(g.switchT < 0, 'wheel ignored with the menu open')
    FB.advanceClock(300)
    H.closeMenu()
    // Digits 4 and 5
    g.p.owned = [true, true, true, true, true]
    H.input.onKeyDown({ code: 'Digit5', repeat: false, preventDefault() {}, stopPropagation() {} })
    step(0.35)
    check(g.p.weapon === 5, 'Digit5 selects the launcher')
    H.input.onKeyDown({ code: 'Digit4', repeat: false, preventDefault() {}, stopPropagation() {} })
    step(0.35)
    check(g.p.weapon === 4, 'Digit4 selects the chaingun')
    releaseKeys()
  }

  sec('lava')
  {
    let g = fresh(TL)
    g.p.hp = 100; g.p.armor = 0
    clearSounds()
    place(g.p, 19.5, 2.5)
    step(2.02)
    check(100 - g.p.hp === 32, `lava: 8 per 0.5 s (took ${100 - g.p.hp} in 2 s)`)
    check(played('lavaHurt') === 4, `lavaHurt sound (${played('lavaHurt')})`)
    check(g.hurtDir === null, 'lava has no hit direction')
    check(H.light[cell(17, 2)] > H.light[cell(10, 8)], 'lava lights the cells near it')
    // Monsters path around lava
    g = fresh(TL)
    place(g.p, 21.5, 2.5)
    const f = addEnemy('f', 16.5, 2.5); f.cool = 99
    let onLava = false
    for (let t = 0; t < 6; t += DT) {
      g.p.hp = 100; f.cool = 99
      FB.advanceClock(DT * 1000); H.update(DT)
      if (g.hazard[cell(f.x | 0, f.y | 0)]) onLava = true
    }
    check(!onLava, 'monsters never step onto lava')
    check(Math.hypot(f.x - g.p.x, f.y - g.p.y) < 3, `and still reach you around it (${Math.hypot(f.x - g.p.x, f.y - g.p.y).toFixed(2)})`)
    check(g.flow[cell(19, 2)] === -1, 'flow field skips lava')
  }

  sec('traps')
  {
    let g = fresh(TL)
    place(g.p, 23.5, 10.5); g.p.a = 0
    clearSounds()
    H.use()
    check(played('grunt') === 1, 'use on a trap grunts')
    step(0.5)
    check(g.door[cell(24, 10)] === 0, 'trap stays shut')
  }

  sec('damage direction')
  {
    let g = fresh(TL)
    place(g.p, 10.5, 6.5); g.p.a = 0
    const cases = [[10.5, 8.5, Math.PI / 2], [10.5, 4.5, -Math.PI / 2], [13.5, 6.5, 0], [8.5, 6.5, Math.PI]]
    for (const [x, y, want] of cases) {
      g.p.hp = 100
      H.hurtPlayer(5, x, y)
      const d = Math.abs(Math.atan2(Math.sin(g.hurtDir - want), Math.cos(g.hurtDir - want)))
      check(d < 0.01, `hurtDir for a hit from ${x},${y}: ${g.hurtDir.toFixed(2)} want ${want.toFixed(2)}`)
      check(g.hurtDirT === 1, 'hurtDirT starts at 1')
      H.draw()
      step(0.3, true)
    }
    if (globalThis.__ART_LOG && globalThis.__ART_LOG.lastBar) check('hurtDir' in globalThis.__ART_LOG.lastBar && 'rockets' in globalThis.__ART_LOG.lastBar, 'status bar gets hurtDir and rockets')
    step(1.5)
    check(g.hurtDirT === 0, 'hurtDirT fades out')
  }

  sec('difficulty')
  {
    H.cfg.difficulty = 'easy'
    let g = fresh(TL)
    place(g.p, 10.5, 7.5); face(16.5, 7.5)
    const b = addEnemy('z', 16.5, 7.5); b.cool = 0; b.losT = 0
    stepUntil(() => b.state === 'attack', 2)
    check(b.cool >= 2.5 * 1.4 - 0.01 && b.cool <= 3.5 * 1.4 + 0.01, `easy scales brute cooldown (${b.cool.toFixed(2)})`)
    g.p.hp = 100; g.p.armor = 0
    H.hurtPlayer(20, 11, 7.5)
    check(g.p.hp === 90, `easy halves damage (${g.p.hp})`)
    H.cfg.difficulty = 'normal'
  }
}

// ---------------------------------------------------------------------------
sec('death restart')
{
  H.loadLevel(0, { ...fullInv(), hp: 20 })
  check(H.episode.entry.hp === 20, 'entry hp 20')
  H.hurtPlayer(500, G().p.x + 1, G().p.y)
  check(G().state === 'dead', 'dead')
  H.draw()
  step(1)
  H.advance()
  check(G().state === 'play' && G().p.hp === 50, `restart with at least 50 (${G().p.hp})`)
  H.loadLevel(0, { ...fullInv(), hp: 80 })
  H.hurtPlayer(500)
  step(1)
  H.advance()
  check(G().p.hp === 80, `restart with entry hp when above 50 (${G().p.hp})`)
}

sec('episode')
{
  H.newGame()
  const n = LV.LEVELS.length - (mode === 'real' && TL >= 0 ? 1 : 0)
  if (mode === 'real' && TL >= 0) LV.LEVELS.pop()
  prepared.length = 0
  let reachedVictory = false
  for (let i = 0; i < n; i++) {
    check(G().index === i, `on level ${i}`)
    H.finishLevel()
    H.draw()
    if (i < n - 1) {
      check(G().state === 'intermission', `intermission after level ${i}`)
      step(1, true)
      H.advance()
    } else {
      check(G().state === 'victory', `victory after level ${i}`)
      reachedVictory = G().state === 'victory'
      step(1, true)
    }
  }
  check(reachedVictory, `victory after ${n} levels`)
  if (typeof A.prepareMusic === 'function') check(prepared.length >= n - 2, `prepareMusic called for next levels (${prepared.join(',')})`)
  H.advance()
  check(G().index === 0 && G().state === 'play', 'new game after victory')
  console.log(`episode: ${n} levels, prepared tracks: ${prepared.join(',') || '(none)'}`)
}

sec('menu')
{
  H.openMenu()
  for (let i = 0; i < 12; i++) { H.menuKey('ArrowDown'); H.menuKey('ArrowRight'); H.menuKey('ArrowLeft') }
  FB.advanceClock(400)
  H.closeMenu()
  H.draw()
}

sec('reduced motion')
{
  api._reduced = true
  // remount isn't needed for the draw paths: flip via a fresh mount
  const M2 = FB.mountPanel(getPanel())
  M2.hook.setFocused(true)
  M2.hook.loadLevel(TL >= 0 && mode === 'stub' ? 0 : 0, fullInv())
  M2.hook.G.shake = 1
  M2.hook.hurtPlayer(10, M2.hook.G.p.x + 1, M2.hook.G.p.y)
  for (let i = 0; i < 30; i++) { M2.hook.update(DT); M2.hook.draw() }
  M2.dispose()
}

sec('dispose')
{
  const before = FB.listenerCount()
  M.dispose()
  check(FB.listenerCount() < before, 'window/document listeners removed')
}

// ---------------------------------------------------------------------------
if (FB.stats.nonFinite.length) fails.push(`[canvas] non-finite drawing args: ${FB.stats.nonFinite.slice(0, 5).join(' | ')}`)
if (globalThis.__ART_LOG && globalThis.__ART_LOG.errors.length) fails.push(`[art stub] bad args: ${globalThis.__ART_LOG.errors.slice(0, 8).join(' | ')}`)
if (globalThis.__AUDIO_LOG && globalThis.__AUDIO_LOG.errors.length) fails.push(`[audio stub] bad calls: ${globalThis.__AUDIO_LOG.errors.slice(0, 8).join(' | ')}`)
if (logs.error.length) fails.push(`[api.log.error] ${logs.error.slice(0, 5).join(' | ')}`)

console.log(`\n${mode}: ${results.filter(Boolean).length}/${results.length} checks passed`)
if (logs.warn.length) console.log(`warnings logged (${logs.warn.length}):\n  ${[...new Set(logs.warn)].join('\n  ')}`)
if (fails.length) {
  console.log(`\nFAILURES (${fails.length}):`)
  for (const f of fails) console.log('  ' + f)
  process.exitCode = 1
}
