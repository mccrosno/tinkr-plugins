// Headless checks of the Warden. The rule: nothing hurts without something visible first, so a
// player who reacts to what's on screen should take far less than one who stands still.
const V3 = new URL('../../infernal/v3/', import.meta.url).href
const { createGame } = await import(V3 + 'game.js')
const { LEVELS } = await import(V3 + 'levels.js')

function seeded(s) { return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) }
const DT = 1 / 60
const report = []
const ok = (cond, what) => { report.push(`${cond ? 'PASS' : 'FAIL'} ${what}`); if (!cond) process.exitCode = 1 }

function setup(seed, difficulty = 'normal', hp = 1000) {
  const game = createGame({ levels: LEVELS, settings: () => ({ difficulty, aimAssist: true, mouseSpeed: 6 }), rng: seeded(seed) })
  game.loadLevel(3)
  const G = game.G
  const w = game.boss()
  w.awake = true; w.state = 'chase'; w.cool = 0.5; w.hp = hp
  const p = G.sim.player
  p.x = 15.5; p.y = 21.5; p.z = G.world.floorH[21 * G.world.mw + 15]
  return { game, G, w, p }
}
const face = ({ p, w }) => { p.yaw = Math.atan2(w.y - p.y, w.x - p.x) }

// What a player who watches the screen does: steps out of brands, jumps rings of fire, dashes across
// bolts that are about to hit, and otherwise strafes, turning back now and then.
function dodger(env, t) {
  const { G, p } = env
  face(env)
  const input = { strafe: Math.floor(t / 1.1) % 2 ? 1 : -1 }
  const brand = G.ents.find((e) => e.type === 'brand' && Math.hypot(e.x - p.x, e.y - p.y) < e.radius + 0.4)
  if (brand) {
    // Run straight out of it.
    const a = Math.atan2(p.y - brand.y, p.x - brand.x) - p.yaw
    input.forward = Math.cos(a); input.strafe = Math.sin(a)
  }
  const wave = G.ents.find((e) => e.type === 'wave' && Math.abs(Math.hypot(p.x - e.x, p.y - e.y) - e.r) < 0.9 && Math.hypot(p.x - e.x, p.y - e.y) > e.r)
  if (wave) input.jump = true
  const bolt = G.ents.find((e) => (e.type === 'bolt' || (e.type === 'orb' && !e.reflected)) && Math.hypot(e.x - p.x, e.y - p.y) < (e.type === 'orb' ? 1.8 : 1.4) && (e.vx * (p.x - e.x) + e.vy * (p.y - e.y)) > 0)
  if (bolt && p.dashCharges >= 1) input.dash = true
  // Never step into lava: look 0.8 cells ahead along the way it's going, and turn back if so.
  const fx = Math.cos(p.yaw), fy = Math.sin(p.yaw)
  const mx = fx * (input.forward || 0) - fy * (input.strafe || 0)
  const my = fy * (input.forward || 0) + fx * (input.strafe || 0)
  const ahead = Math.floor(p.y + my * 0.8) * G.world.mw + Math.floor(p.x + mx * 0.8)
  if (G.world.lava[ahead]) { input.forward = -1; input.strafe = input.strafe || 1 }
  if (input.dash && !input.strafe) input.strafe = 1
  return input
}

function run(env, secs, control) {
  const { game, G, w } = env
  let taken = 0
  const states = new Set()
  const msgs = new Set()
  for (let t = 0; t < secs; t += DT) {
    const before = G.p.hp + G.p.armor
    game.step(DT, control ? control(env, t) : {})
    if (G.state === 'dead') G.state = 'play'
    taken += Math.max(0, before - (G.p.hp + G.p.armor))
    G.p.hp = 100; G.p.armor = 0
    states.add(w.state)
    if (G.msgT > 0) msgs.add(G.msg)
    // Keep the hounds out of it: this is about the Warden.
    for (const e of G.ents) if (e.kind === 'hound') { e.state = 'dead'; e.hp = 0 }
    game.drainEvents()
  }
  return { taken, states, msgs }
}

for (const [label, hp] of [['phase 1', 1000], ['phase 2', 500], ['phase 3', 250]]) {
  const still = run(setup(11, 'normal', hp), 45, (env) => (face(env), {}))
  const dodge = run(setup(11, 'normal', hp), 45, dodger)
  ok(still.taken > 120, `${label}: standing still for 45 s takes ${still.taken.toFixed(0)} (want > 120)`)
  ok(dodge.taken < still.taken * 0.4, `${label}: a dodger takes ${dodge.taken.toFixed(0)}, under 40% of that`)
  report.push(`     states: ${[...dodge.states].join(', ')}`)
  report.push(`     hints: ${[...dodge.msgs].filter((m) => /!|:/.test(m)).join(' | ')}`)
}

// Every attack shows up: projectiles, rings, brands.
{
  const env = setup(12, 'normal', 500)
  const seen = new Set()
  run(env, 120, (e, t) => { for (const x of env.G.ents) seen.add(x.type); return dodger(e, t) })
  ok(['bolt', 'brand', 'wave'].every((k) => seen.has(k)), `phase 2 shows bolts, brands and rings (${[...seen].join(', ')})`)
}

// Phases call hounds; phase 3 is enraged.
{
  const env = setup(5)
  const { game, G, w } = env
  const base = G.ents.filter((e) => e.kind === 'hound').length
  const hounds = () => G.ents.filter((e) => e.kind === 'hound').length - base
  w.hp = 590
  for (let t = 0; t < 0.3; t += DT) game.step(DT, {})
  ok(hounds() === 3, `phase 2 calls 3 hounds (${hounds()})`)
  w.hp = 290
  for (let t = 0; t < 0.3; t += DT) game.step(DT, {})
  ok(hounds() === 7, `phase 3 calls 4 more (${hounds()})`)
}

// A bot that shoots back (and punches orbs when shielded) can win with the level's ammo.
for (const difficulty of ['easy', 'normal', 'hard']) {
  const env = setup(7, difficulty)
  const { game, G, w, p } = env
  let t = 0, won = false
  for (; t < 300 && !won; t += DT) {
    face(env)
    p.pitch = Math.atan2(w.z + 0.7 - (p.z + 0.66), Math.hypot(w.x - p.x, w.y - p.y))
    let input = { ...dodger(env, t), fire: true }
    if (w.shielded) {
      const orb = G.ents.find((e) => e.type === 'orb' && !e.reflected && Math.hypot(e.x - p.x, e.y - p.y) < 1.3)
      if (G.p.weapon !== 1) game.switchTo(1)
      input.fire = !!orb
      if (orb) p.yaw = Math.atan2(orb.y - p.y, orb.x - p.x)
    } else if (G.p.weapon === 1 && (G.p.shells || G.p.bullets)) game.switchTo(G.p.shells ? 3 : 2)
    const hound = G.ents.find((e) => e.kind === 'hound' && e.state !== 'dead' && Math.hypot(e.x - p.x, e.y - p.y) < 4)
    if (hound && !w.shielded) { p.yaw = Math.atan2(hound.y - p.y, hound.x - p.x); p.pitch = -0.1 }
    if (G.p.bullets < 10 && G.p.shells < 2) {
      const it = G.ents.filter((e) => e.type === 'item' && (e.kind === 'mag' || e.kind === 'shells')).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]
      if (it) { const d = Math.hypot(it.x - p.x, it.y - p.y) || 1, s = Math.min(d, 5 * DT); p.x += (it.x - p.x) / d * s; p.y += (it.y - p.y) / d * s; p.z = G.world.floorH[Math.floor(p.y) * G.world.mw + Math.floor(p.x)]; input = {} }
    }
    game.step(DT, input)
    if (G.state === 'dead') G.state = 'play'
    G.p.hp = 100
    game.drainEvents()
    won = w.state === 'dead'
  }
  ok(won, `${difficulty}: bot kills the Warden in ${t.toFixed(0)} s (hp left ${w.hp})`)
}
console.log(report.join('\n'))
