// Infernal v3: what each enemy is, and how it behaves. Pure code; game.js hands it what it may use.
//
// Every attack is telegraphed: there's a wind-up state with its own picture before anything lands.

import { TUNING } from './sim.js'

export const ENEMY = {
  // radius: how wide a target; height; half: room needed to walk; body: how close others can stand;
  // eye: where it looks from; pain: chance to flinch; light: knocked back by the shotgun.
  cultist: { hp: 20, scale: 0.82, radius: 0.2, height: 0.75, half: 0.3, body: 0.3, eye: 0.55, speed: 1.8, pain: 0.7, light: true, drop: { chance: 0.15, ammo: ['mag', 'shells'] }, shard: 5 },
  fiend: { hp: 60, scale: 0.98, radius: 0.24, height: 0.9, half: 0.3, body: 0.3, eye: 0.65, speed: 1.5, pain: 0.35, light: false, drop: { chance: 0.3, ammo: ['shells', 'mag'] }, shard: 5 },
  hound: { hp: 30, scale: 0.7, radius: 0.25, height: 0.55, half: 0.3, body: 0.3, eye: 0.4, speed: 3.8, pain: 0.45, light: true, drop: { chance: 0.15, ammo: ['mag', 'shells'] }, shard: 5 },
  warden: { hp: 1000, scale: 1.6, radius: 0.45, height: 1.45, half: 0.45, body: 0.55, eye: 1.1, speed: 1.1, pain: 0, light: false, drop: null, shard: 0 },
}
export const SIGHT_RANGE = 20
// The Warden's bolts: visible, fast, and a dash passes through them (speed per phase).
const BOLT = { speed: [10, 11, 12], damage: [6, 9] }
// A volley: salvos of a fan of bolts (per phase), the first at you, the rest leading you.
const VOLLEY = { warn: 0.7, gap: 0.35, salvos: [3, 3, 4], fan: [3, 5, 5], spread: (10 * Math.PI) / 180 }
// A rake: a stream of bolts sweeping across an arc, after a warning that shows where it starts.
const RAKE = { warn: 1.1, time: 1.4, shots: 22, arc: (100 * Math.PI) / 180 }
// Brands: rune circles on the floor (how many per phase) that erupt after `fuse` seconds.
const BRAND = { warn: 0.6, fuse: 1.4, count: [0, 3, 5] }
// A stomp's wind-up, and how long before the next one.
const STOMP = { warn: 0.8, cool: 4.5 }
// How long a shield lasts if nobody breaks it.
const SHIELD_TIME = 12

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const angleBetween = (a, b) => {
  let d = a - b
  while (d > Math.PI) d -= 2 * Math.PI
  while (d < -Math.PI) d += 2 * Math.PI
  return Math.abs(d)
}

export function enemyBrains(game) {
  const { rng, rand, diff, sfx, sfxAt, message, effect, shake, sees, moveEnemy, nextCell, wake, hurtPlayer, throwProjectile, makeEnemy } = game

  // Walks toward the player along the flow field.
  function approach(e, info, dt, dist) {
    const G = game.G
    const p = G.sim.player
    let tx = p.x
    let ty = p.y
    if (!(e.sees && dist < 3 && Math.abs(p.z - e.z) <= TUNING.stepHeight)) {
      const nc = nextCell(e)
      if (nc >= 0) {
        tx = (nc % G.world.mw) + 0.5
        ty = ((nc / G.world.mw) | 0) + 0.5
      }
    }
    const mx = tx - e.x
    const my = ty - e.y
    const ml = Math.hypot(mx, my) || 1
    const sp = info.speed * diff().speed * dt
    const ox = e.x
    const oy = e.y
    moveEnemy(e, e.x + (mx / ml) * sp, e.y + (my / ml) * sp)
    if (e.x !== ox || e.y !== oy) e.walk += dt * info.speed * 3
  }

  function begin(e, state, t) {
    e.state = state
    e.t = t
    e.fired = false
  }

  const kinds = {
    cultist(e, info, dt, near) {
      const { dist, p } = near
      if (e.state === 'attack') {
        e.t -= dt
        if (!e.fired && e.t <= 0.25) {
          e.fired = true
          sfxAt('cultistShot', e.x, e.y)
          // Moving makes you harder to hit, and dashing much harder.
          const moving = Math.min(1, Math.hypot(p.vx, p.vy) / TUNING.runSpeed)
          const chance = clamp(0.9 - dist * 0.06, 0.2, 0.85) * (p.dashing > 0 ? 0.35 : 1 - 0.4 * moving)
          if (sees(e, info.eye, p, 0.5) && rng() < chance) hurtPlayer(rand(4, 10), e)
        }
        if (e.t <= 0) e.state = 'chase'
        return
      }
      if (e.sees && e.cool <= 0 && dist < 14) {
        begin(e, 'attack', 0.9)
        e.cool = rand(1.2, 2.6) * diff().cool
        sfxAt('rifleCharge', e.x, e.y) // the rifle charging: 0.65 s to get out of its line
        return
      }
      if (dist <= 2.2 && Math.abs(p.z - e.z) < 0.8) return
      approach(e, info, dt, dist)
    },

    fiend(e, info, dt, near) {
      const { dist, p } = near
      const reachable = dist < 1.5 && Math.abs(p.z - e.z) < 0.8
      if (e.state === 'attack') {
        e.t -= dt
        if (!e.fired && e.t <= 0.25) {
          e.fired = true
          if (reachable) {
            sfxAt('claw', e.x, e.y)
            hurtPlayer(rand(8, 16), e)
          } else {
            throwProjectile('fireball', e, 6, rand(10, 20), 0.45)
            sfxAt('fireballThrow', e.x, e.y)
          }
        }
        if (e.t <= 0) e.state = 'chase'
        return
      }
      if (e.sees && e.cool <= 0 && dist < 16) {
        begin(e, 'attack', 0.9)
        e.cool = rand(1.2, 2.6) * diff().cool
        sfxAt(reachable ? 'growl' : 'fireCharge', e.x, e.y)
        return
      }
      if (dist <= 0.9 && Math.abs(p.z - e.z) < 0.8) return
      approach(e, info, dt, dist)
    },

    hound(e, info, dt, near) {
      const { dist, p } = near
      const close = Math.abs(p.z - e.z) < 0.6
      if (e.state === 'attack') {
        e.t -= dt
        if (!e.fired && e.t <= 0.12) {
          e.fired = true
          sfxAt('bite', e.x, e.y)
          // Dashing away during the wind-up gets you out of reach.
          if (dist < 1.2 && close) hurtPlayer(rand(8, 14), e)
        }
        if (e.t <= 0) e.state = 'chase'
        return
      }
      if (e.cool <= 0 && dist < 1.1 && close) {
        begin(e, 'attack', 0.6)
        sfxAt('growl', e.x, e.y)
        e.cool = rand(0.7, 1.2) * diff().cool
        return
      }
      if (dist <= 0.75 && close) return
      approach(e, info, dt, dist)
    },

    // The Warden fights in three phases: above 60% health, above 30%, then enraged. Nothing it does
    // hurts without warning first, and each attack has its own answer:
    //   volley  red glow on the raised rifle, then fans of bolts you can see: strafe between them
    //   rake    a dotted line on the floor shows where a stream of bolts will start sweeping, while a
    //           white glow builds: dash through it (dashing passes through bolts) or get behind a pillar
    //   stomp   orange glow at its feet and a roar, then a ring of fire along the ground: jump it
    //   brands  (phase 2 on) rune circles on the floor that pulse faster and faster, then erupt: move
    //   shield  after a few attacks; it throws orbs, and only an orb punched back breaks it
    // Each new phase calls hounds.
    warden(e, info, dt, near) {
      const { dist, p, toPlayer } = near
      const G = game.G
      const phase = e.hp > info.hp * 0.6 ? 1 : e.hp > info.hp * 0.3 ? 2 : 3
      if (phase > (e.phase || 1)) enterPhase(e, phase)
      const pace = (phase === 3 ? 0.7 : phase === 2 ? 0.85 : 1) * diff().cool
      e.stompCool = (e.stompCool || 0) - dt
      // A shield nobody breaks drops by itself after a while (without the stun a break earns).
      if (e.shielded && (e.state === 'shield' || e.state === 'cast')) {
        e.shieldT -= dt
        if (e.shieldT <= 0) {
          e.shielded = false
          e.state = 'chase'
          e.cool = 0.8 * pace
          sfxAt('shieldHit', e.x, e.y)
          return
        }
      }
      switch (e.state) {
        case 'aim':
          e.t -= dt
          if (e.t <= 0) {
            begin(e, 'volley', VOLLEY.gap * VOLLEY.salvos[phase - 1])
            e.shot = 0
          }
          return
        case 'volley': {
          e.t -= dt
          const salvos = VOLLEY.salvos[phase - 1]
          const due = Math.min(salvos, Math.floor((VOLLEY.gap * salvos - e.t) / VOLLEY.gap) + 1)
          while (e.shot < due) {
            // The first salvo goes where you are, the rest where you're heading.
            const lead = e.shot === 0 ? 0 : 0.55
            const fan = VOLLEY.fan[phase - 1]
            for (let k = 0; k < fan; k++) bolt(e, phase, (k - (fan - 1) / 2) * VOLLEY.spread, lead)
            sfxAt('wardenShot', e.x, e.y)
            e.shot++
          }
          if (e.t <= 0) endAttack(e, pace)
          return
        }
        case 'rakeWarn':
          e.t -= dt
          if (e.t <= 0) {
            begin(e, 'rake', RAKE.time)
            e.shot = 0
          }
          return
        case 'rake': {
          e.t -= dt
          const due = Math.min(RAKE.shots, Math.floor(((RAKE.time - e.t) / RAKE.time) * RAKE.shots) + 1)
          while (e.shot < due) {
            const u = e.shot / (RAKE.shots - 1)
            bolt(e, phase, 0, 0, e.aimed + e.dir * RAKE.arc * (u - 0.5))
            if (e.shot % 2 === 0) sfxAt('wardenShot', e.x, e.y)
            e.shot++
          }
          if (e.t <= 0) endAttack(e, pace)
          return
        }
        case 'stomp':
          e.t -= dt
          if (e.t <= 0) {
            game.shockwave(e, rand(16, 22))
            e.stomps--
            if (e.stomps > 0) begin(e, 'stomp', 0.5)
            else if (e.shielded) begin(e, 'shield', 1.2 * pace)
            else endAttack(e, pace)
          }
          return
        case 'brand':
          e.t -= dt
          if (e.t <= 0) {
            // One under you and the rest around you, never overlapping much.
            const n = BRAND.count[phase - 1]
            const spots = [[p.x, p.y]]
            for (let tries = 0; spots.length < n && tries < 40; tries++) {
              const a = rng() * Math.PI * 2
              const r = rand(1.8, 4)
              const x = p.x + Math.cos(a) * r
              const y = p.y + Math.sin(a) * r
              if (spots.every(([sx, sy]) => Math.hypot(sx - x, sy - y) > 1.8)) spots.push([x, y])
            }
            for (const [x, y] of spots) game.brand(x, y, BRAND.fuse * (phase === 3 ? 0.85 : 1), rand(16, 22))
            endAttack(e, pace * 0.6)
          }
          return
        case 'shield':
          e.t -= dt
          if (e.t <= 0) {
            if (dist < 4 && e.stompCool <= 0 && phase >= 2) return startStomp(e, phase)
            begin(e, 'cast', 0.6)
          }
          return
        case 'cast':
          e.t -= dt
          if (e.t <= 0) {
            // A fan from phase 2: the middle orb comes at you, the others close off the sides.
            const speed = phase === 3 ? 5 : 4
            game.throwProjectile('orb', e, speed, rand(15, 20), 0.55)
            if (phase >= 2) for (const turn of [-0.4, 0.4]) game.throwProjectile('orb', e, speed, rand(10, 14), 0.55, turn)
            sfxAt('orbThrow', e.x, e.y)
            begin(e, 'shield', 1.8 * pace)
          }
          return
        case 'stun':
          e.t -= dt
          if (e.t <= 0) {
            e.state = 'chase'
            e.cool = 0.6
          }
          return
      }
      // Chasing: decide what comes next.
      if (dist < 3 && e.stompCool <= 0 && Math.abs(p.z - e.z) < 1) return startStomp(e, phase)
      if (e.sees && e.cool <= 0) {
        if ((e.volleys || 0) >= (phase === 3 ? 3 : 4)) {
          e.shielded = true
          e.shieldT = SHIELD_TIME
          e.volleys = 0
          begin(e, 'shield', 1.2)
          sfxAt('shieldHit', e.x, e.y)
          tell('shield', 'Its shield! Punch an orb back at it (fist: 1).')
          return
        }
        const pool = phase === 1 ? ['volley', 'volley', 'rake'] : ['volley', 'rake', 'brand', 'brand', 'stomp']
        let next = pool[(rng() * pool.length) | 0]
        if (next === e.last && next === e.last2) next = next === 'volley' ? 'rake' : 'volley'
        if (next === 'stomp' && e.stompCool > 0) next = 'volley'
        e.last2 = e.last
        e.last = next
        if (next === 'volley') {
          begin(e, 'aim', VOLLEY.warn)
          sfxAt('switch', e.x, e.y)
          tell('volley', 'Bolts! Strafe between them.')
        } else if (next === 'rake') {
          begin(e, 'rakeWarn', RAKE.warn)
          e.dir = rng() < 0.5 ? 1 : -1
          e.aimed = toPlayer
          sfxAt('wardenSight', e.x, e.y)
          tell('rake', 'It will rake the floor from the marked line: dash through (Shift) or hide.')
        } else if (next === 'brand') {
          begin(e, 'brand', BRAND.warn)
          sfxAt('orbThrow', e.x, e.y)
          tell('brand', 'Runes on the floor! Get out of the circles.')
        } else startStomp(e, phase)
        return
      }
      if (dist > 4 || !e.sees) approach(e, phase === 3 ? { ...info, speed: info.speed * 1.5 } : info, dt, dist)
    },
  }

  // Shows a hint the first time each attack is used.
  function tell(what, text) {
    const G = game.G
    G.told = G.told || {}
    if (G.told[what]) return
    G.told[what] = true
    message(text, 5)
  }

  // A bolt from the Warden's rifle: `turn` off the aim, `lead` how far ahead of a runner it aims, or
  // straight along `angle` when given (the rake).
  function bolt(e, phase, turn, lead, angle = null) {
    const p = game.G.sim.player
    if (angle !== null) turn = angle - Math.atan2(p.y - e.y, p.x - e.x)
    game.throwProjectile('bolt', e, BOLT.speed[phase - 1], rand(BOLT.damage[0], BOLT.damage[1]), 1.1, turn, lead)
  }

  function endAttack(e, pace) {
    e.volleys = (e.volleys || 0) + 1
    e.state = 'chase'
    e.cool = pace
  }

  function startStomp(e, phase) {
    begin(e, 'stomp', STOMP.warn)
    e.stomps = phase === 3 ? 2 : 1
    e.stompCool = STOMP.cool
    sfxAt('wardenPain', e.x, e.y)
    shake(e.x, e.y, 0.2)
    tell('stomp', 'It stomps! Jump over the ring of fire (Space).')
  }

  function enterPhase(e, phase) {
    e.phase = phase
    const spec = game.G.def.boss
    callHounds(spec ? (spec.hounds ?? 3) + (phase === 3 ? 1 : 0) : 0)
    if (phase === 3) {
      message('The Warden is enraged!', 4)
      sfx('wardenSight')
    } else message('The Warden calls its hounds!', 4)
  }

  function callHounds(count) {
    const G = game.G
    const spec = G.def.boss
    if (!spec || !count) return
    const spots = []
    for (let i = 0; i < G.world.n; i++) if (G.world.tags[i] === spec.adds) spots.push(i)
    for (let k = 0; k < count && spots.length; k++) {
      const i = spots[k % spots.length]
      // A second hound on the same spot stands a little to the side.
      const off = k >= spots.length ? 0.3 : 0
      const x = (i % G.world.mw) + 0.5 + off
      const y = ((i / G.world.mw) | 0) + 0.5
      G.ents.push(makeEnemy('hound', x, y, G.world.floorH[i], { awake: true, state: 'chase' }))
      G.killsTotal++
      effect('boom', x, y, G.world.floorH[i], 0.4, 0.9, true)
    }
    sfx('houndSight')
  }

  function update(e, dt) {
    const G = game.G
    const info = ENEMY[e.kind]
    const p = G.sim.player
    const dist = Math.hypot(p.x - e.x, p.y - e.y) || 0.001
    const toPlayer = Math.atan2(p.y - e.y, p.x - e.x)
    e.losT -= dt
    if (e.losT <= 0) {
      e.losT = 0.25
      e.sees = G.state === 'play' && dist < SIGHT_RANGE && sees(e, info.eye, p, 0.6)
    }
    if (!e.awake) {
      // Idle enemies see only in front of them (half a circle), so you can sneak up behind one.
      if (!e.dormant && e.sees && angleBetween(toPlayer, e.face) <= Math.PI / 2) wake(e)
      return
    }
    if (e.state === 'pain') {
      e.t -= dt
      if (e.t <= 0) e.state = 'chase'
      return
    }
    if (G.state !== 'play') return
    if (e.state === 'chase') e.cool -= dt
    kinds[e.kind](e, info, dt, { dist, p, toPlayer })
  }

  return { update }
}
