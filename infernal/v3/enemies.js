// Infernal v3: what each enemy is, and how it behaves. Pure code; game.js hands it what it may use.
//
// Every attack is telegraphed: there's a wind-up state with its own picture before anything lands.

import { canSee, castWorld } from './hit.js'
import { TUNING } from './sim.js'

export const ENEMY = {
  // radius: how wide a target; height; half: room needed to walk; body: how close others can stand;
  // eye: where it looks from; pain: chance to flinch; light: knocked back by the shotgun.
  cultist: { hp: 20, scale: 0.82, radius: 0.2, height: 0.75, half: 0.3, body: 0.3, eye: 0.55, speed: 1.8, pain: 0.7, light: true, drop: { chance: 0.25, ammo: ['mag', 'shells'] }, shard: 5 },
  fiend: { hp: 60, scale: 0.98, radius: 0.24, height: 0.9, half: 0.3, body: 0.3, eye: 0.65, speed: 1.5, pain: 0.35, light: false, drop: { chance: 0.4, ammo: ['shells', 'mag'] }, shard: 5 },
  hound: { hp: 30, scale: 0.7, radius: 0.25, height: 0.55, half: 0.3, body: 0.3, eye: 0.4, speed: 3.8, pain: 0.45, light: true, drop: { chance: 0.25, ammo: ['mag', 'shells'] }, shard: 5 },
  warden: { hp: 700, scale: 1.6, radius: 0.45, height: 1.45, half: 0.45, body: 0.55, eye: 1.1, speed: 1.1, pain: 0, light: false, drop: null, shard: 0 },
}
export const SIGHT_RANGE = 20
const SWEEP = { warn: 0.8, time: 1.5, shots: 14, arc: (80 * Math.PI) / 180 }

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
        begin(e, 'attack', 0.7)
        e.cool = rand(1.2, 2.6) * diff().cool
        sfxAt('switch', e.x, e.y) // the rifle being readied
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
        begin(e, 'attack', 0.7)
        e.cool = rand(1.2, 2.6) * diff().cool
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
        begin(e, 'attack', 0.45)
        e.cool = rand(0.7, 1.2) * diff().cool
        return
      }
      if (dist <= 0.75 && close) return
      approach(e, info, dt, dist)
    },

    // The Warden: two rifle sweeps, then a shield that only breaks when one of its own orbs is
    // punched back into it. At half health it calls hounds.
    warden(e, info, dt, near) {
      const { dist, p, toPlayer } = near
      const G = game.G
      if (!e.calledHounds && e.hp <= info.hp / 2) callHounds(e)
      switch (e.state) {
        case 'aim':
          e.t -= dt
          if (e.t <= 0) {
            begin(e, 'sweep', SWEEP.time)
            e.shot = 0
            e.dir = rng() < 0.5 ? 1 : -1
            e.aimed = toPlayer
          }
          return
        case 'sweep': {
          e.t -= dt
          const due = Math.min(SWEEP.shots, Math.floor(((SWEEP.time - e.t) / SWEEP.time) * SWEEP.shots) + 1)
          while (e.shot < due) {
            const a = e.aimed + e.dir * SWEEP.arc * (e.shot / (SWEEP.shots - 1) - 0.5)
            e.shot++
            sfxAt('wardenShot', e.x, e.y)
            const z = e.z + info.eye
            const slope = (p.z + 0.5 - z) / Math.max(1, dist)
            const len = Math.hypot(1, slope)
            const d = [Math.cos(a) / len, Math.sin(a) / len, slope / len]
            // A pillar or ledge in the way stops the round.
            const wall = castWorld(G.world, e.x, e.y, z, d, 30)
            const hits = angleBetween(a, toPlayer) < Math.atan(0.35 / Math.max(0.5, dist)) && canSee(G.world, e.x, e.y, z, p.x, p.y, p.z + 0.5)
            if (hits) hurtPlayer(rand(8, 12), e)
            else if (!wall.sky) effect('puff', e.x + d[0] * (wall.t - 0.1), e.y + d[1] * (wall.t - 0.1), z + d[2] * (wall.t - 0.1) - 0.18, 0.25, 0.35, true)
          }
          if (e.t <= 0) {
            e.sweeps = (e.sweeps || 0) + 1
            e.state = 'chase'
            e.cool = 1.2 * diff().cool
          }
          return
        }
        case 'shield':
          e.t -= dt
          if (!e.fired && e.t <= 0.5) begin(e, 'cast', 0.5)
          return
        case 'cast':
          e.t -= dt
          if (e.t <= 0) {
            throwProjectile('orb', e, 4, rand(15, 20), 0.55)
            sfxAt('orbThrow', e.x, e.y)
            begin(e, 'shield', 2 * diff().cool)
          }
          return
        case 'stun':
          e.t -= dt
          if (e.t <= 0) {
            e.state = 'chase'
            e.cool = 0.8
          }
          return
      }
      // chasing: decide what comes next
      if (e.sees && e.cool <= 0) {
        if ((e.sweeps || 0) >= 2) {
          e.shielded = true
          begin(e, 'shield', 1.2)
          sfxAt('shieldHit', e.x, e.y)
          if (!G.toldShield) {
            G.toldShield = true
            message('Its shield! Punch an orb back at it (fist: 1).', 6)
          }
        } else {
          begin(e, 'aim', SWEEP.warn)
          sfxAt('switch', e.x, e.y)
          shake(e.x, e.y, 0.3)
        }
        return
      }
      if (dist > 4 || !e.sees) approach(e, info, dt, dist)
    },
  }

  function callHounds(e) {
    const G = game.G
    e.calledHounds = true
    const spec = G.def.boss
    if (!spec) return
    const spots = []
    for (let i = 0; i < G.world.n; i++) if (G.world.tags[i] === spec.adds) spots.push(i)
    for (let k = 0; k < (spec.hounds ?? 3) && spots.length; k++) {
      const i = spots[k % spots.length]
      const x = (i % G.world.mw) + 0.5
      const y = ((i / G.world.mw) | 0) + 0.5
      G.ents.push(makeEnemy('hound', x, y, G.world.floorH[i], { awake: true, state: 'chase' }))
      G.killsTotal++
      effect('boom', x, y, G.world.floorH[i], 0.4, 0.9, true)
    }
    sfx('houndSight')
    message('The Warden calls its hounds!', 4)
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
