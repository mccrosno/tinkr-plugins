// Voxel Valley: the Ember Warden — a guardian that wakes when you step into its forge in the Ashlands
// (Survival only). Every attack is warned before it lands:
//   - Slam: it lifts both arms and a burning ring marks the ground around it. Get out of the ring
//     (or be in the air) when the arms come down.
//   - Ember volley: its core flares and crackles, then it throws embers where you are. Sidestep them.
// Below half health it gets angrier: shorter warnings, wider volleys.
import { FACES, tileUV, solid } from './world.js'

const MAX_HP = 70
const BODY = 89, FACE = 90, FIRE = 93
const SLAM_R = 4.8

export class Warden {
  constructor(world, sfx) {
    this.world = world
    this.sfx = sfx
    this.boss = null
    this.balls = []
    this.defeated = new Set()
  }

  state() {
    return [...this.defeated]
  }

  restore(list) {
    this.defeated = new Set(Array.isArray(list) ? list : [])
  }

  clear() {
    this.boss = null
    this.balls = []
  }

  get active() {
    return !!this.boss
  }

  /**
   * ctx: { eye, feet, onGround, survival, sites, hurt(n, from, push), shake(s), reward(site), burst(x, y, z, id) }
   * Returns 'woke' | 'calmed' | 'defeated' | 'phase2' | null.
   */
  update(dt, ctx) {
    const { eye, feet } = ctx
    let event = null
    if (!this.boss) {
      if (!ctx.survival) return null
      for (const s of ctx.sites) {
        if (s.kind !== 'forge' || this.defeated.has(`${s.x},${s.z}`)) continue
        if (Math.hypot(feet[0] - s.x - 0.5, feet[2] - s.z - 0.5) < 8 && Math.abs(feet[1] - s.h - 1) < 6) {
          this.boss = {
            site: s, pos: [s.x + 0.5, s.h + 1, s.z - 4.5], yaw: 0, hp: MAX_HP, state: 'rise', t: 2.2,
            cool: 1, walk: 0, flash: 0, phase: 1, slamFx: 0,
          }
          this.sfx.play('roar')
          return 'woke'
        }
      }
      return null
    }
    const b = this.boss
    const s = b.site
    const dx = feet[0] - b.pos[0], dz = feet[2] - b.pos[2]
    const dist = Math.hypot(dx, dz)
    // walking away (or leaving Survival) calms it: it goes back to sleep at full strength
    if (!ctx.survival || Math.hypot(feet[0] - s.x - 0.5, feet[2] - s.z - 0.5) > 24 || Math.abs(feet[1] - s.h) > 14) {
      this.clear()
      return 'calmed'
    }
    b.flash = Math.max(0, b.flash - dt)
    b.slamFx = Math.max(0, b.slamFx - dt)
    b.t -= dt
    const angry = b.phase === 2
    const want = Math.atan2(-dx, -dz)
    const face = (k) => {
      const diff = ((want - b.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI
      b.yaw += diff * Math.min(1, dt * k)
    }
    if (b.state === 'rise') {
      if (b.t <= 0) { b.state = 'stalk'; b.cool = 1 }
    } else if (b.state === 'stalk') {
      face(3)
      b.cool -= dt
      if (dist > 2.8) {
        const sp = angry ? 2.4 : 1.8
        const nx = b.pos[0] - Math.sin(b.yaw) * sp * dt, nz = b.pos[2] - Math.cos(b.yaw) * sp * dt
        // it keeps to its arena
        if (Math.hypot(nx - s.x - 0.5, nz - s.z - 0.5) < 9) { b.pos[0] = nx; b.pos[2] = nz; b.walk += sp * dt * 2.5 }
      }
      if (b.cool <= 0) {
        if (dist < 5.2) { b.state = 'slamUp'; b.t = angry ? 1.0 : 1.3; this.sfx.play('rumble') }
        else { b.state = 'charge'; b.t = angry ? 0.8 : 1.0; this.sfx.play('charge') }
      }
    } else if (b.state === 'slamUp') {
      // the warning: arms up, a burning ring on the ground
      if (b.t <= 0) {
        b.state = 'recover'
        b.t = 0.9
        b.slamFx = 0.5
        ctx.shake(0.5)
        this.sfx.play('slam')
        for (let i = 0; i < 4; i++) ctx.burst(Math.floor(b.pos[0] + (Math.random() - 0.5) * 6), s.h, Math.floor(b.pos[2] + (Math.random() - 0.5) * 6), 27)
        if (dist < SLAM_R && ctx.onGround && feet[1] < s.h + 2.2) ctx.hurt(5, b.pos, 9)
      }
    } else if (b.state === 'charge') {
      face(5)
      if (b.t <= 0) {
        // throw embers at where you are now
        const n = angry ? 5 : 3
        const from = [b.pos[0] - Math.sin(b.yaw) * 0.9, b.pos[1] + 2.3, b.pos[2] - Math.cos(b.yaw) * 0.9]
        const to = [eye[0] - from[0], eye[1] - 0.5 - from[1], eye[2] - from[2]]
        const len = Math.hypot(...to) || 1
        for (let i = 0; i < n; i++) {
          const spread = (i - (n - 1) / 2) * 0.16
          const c = Math.cos(spread), si = Math.sin(spread)
          const dir = [(to[0] * c - to[2] * si) / len, to[1] / len, (to[0] * si + to[2] * c) / len]
          this.balls.push({ pos: from.slice(), vel: dir.map((v) => v * 9.5), life: 4, spin: Math.random() * 6 })
        }
        this.sfx.play('fireball')
        b.state = 'recover'
        b.t = angry ? 0.6 : 0.9
      }
    } else if (b.state === 'recover') {
      face(2)
      if (b.t <= 0) { b.state = 'stalk'; b.cool = angry ? 0.9 : 1.5 }
    } else if (b.state === 'fall') {
      if (b.t <= 0) {
        this.defeated.add(`${s.x},${s.z}`)
        ctx.reward(s, b.pos)
        this.clear()
        return 'defeated'
      }
    }
    if (b.state !== 'fall' && b.phase === 1 && b.hp <= MAX_HP / 2) {
      b.phase = 2
      this.sfx.play('roar')
      event = 'phase2'
    }

    // embers in flight
    for (const f of this.balls) {
      f.life -= dt
      f.spin += dt * 8
      for (let i = 0; i < 3; i++) f.pos[i] += f.vel[i] * dt
      const hitYou = Math.hypot(f.pos[0] - eye[0], (f.pos[1] - (eye[1] - 0.6)) * 0.8, f.pos[2] - eye[2]) < 0.75
      if (hitYou) { ctx.hurt(3, f.pos, 4); f.life = 0 }
      else if (solid(this.world.get(Math.floor(f.pos[0]), Math.floor(f.pos[1]), Math.floor(f.pos[2])))) {
        ctx.burst(Math.floor(f.pos[0]), Math.floor(f.pos[1]), Math.floor(f.pos[2]), 29)
        f.life = 0
      }
    }
    this.balls = this.balls.filter((f) => f.life > 0)
    return event
  }

  /** The player hits it. Returns 'hit' or 'fell'. */
  strike(damage) {
    const b = this.boss
    if (!b || b.state === 'rise' || b.state === 'fall') return null
    b.hp = Math.max(0, b.hp - damage)
    b.flash = 0.15
    if (b.hp <= 0) {
      b.state = 'fall'
      b.t = 1.6
      this.balls = []
      this.sfx.play('wardenfall')
      return 'fell'
    }
    this.sfx.play('wisphit')
    return 'hit'
  }

  hit(o, d, maxT) {
    const b = this.boss
    if (!b) return null
    const lo = [b.pos[0] - 0.8, b.pos[1], b.pos[2] - 0.8], hi = [b.pos[0] + 0.8, b.pos[1] + 3.2, b.pos[2] + 0.8]
    let t0 = 0, t1 = maxT
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return null; continue }
      let a = (lo[i] - o[i]) / d[i], c = (hi[i] - o[i]) / d[i]
      if (a > c) [a, c] = [c, a]
      t0 = Math.max(t0, a)
      t1 = Math.min(t1, c)
    }
    return t0 <= t1 ? { t: t0 } : null
  }

  get hpFraction() {
    return this.boss ? this.boss.hp / MAX_HP : 0
  }

  build(out) {
    const b = this.boss
    if (b) {
      const rise = b.state === 'rise' ? Math.min(1, 1 - b.t / 2.2) : 1
      const sink = b.state === 'fall' ? Math.max(0, b.t / 1.6) : 1
      const lift = (rise - 1) * 3.2 - (1 - sink) * 2
      const p = [b.pos[0], b.pos[1] + lift, b.pos[2]]
      const charging = b.state === 'charge'
      const up = b.state === 'slamUp' ? 1 - Math.max(0, b.t) / (b.phase === 2 ? 1.0 : 1.3) : 0
      const glow = b.flash > 0 ? 2.6 : charging ? 2.2 : 1.35 + up * 0.7 // its veins and eyes brighten with each warning
      const swing = Math.sin(b.walk) * 0.25
      const B = (c, d, tile, front = tile, shade = 1) => box(out, p, b.yaw, c, d, tile, front, shade)
      B([-0.38, 0.6, swing], [0.5, 1.2, 0.5], BODY, BODY, glow)
      B([0.38, 0.6, -swing], [0.5, 1.2, 0.5], BODY, BODY, glow)
      B([0, 1.8, 0], [1.4, 1.2, 0.8], BODY, BODY, glow)
      B([0, 2.75, -0.05], [0.8, 0.7, 0.75], BODY, FACE, glow)
      // arms: hanging, or raised high before a slam
      for (const side of [-1, 1]) {
        if (up > 0) B([side * 0.95, 2.4 + up * 0.9, -0.1], [0.45, 1.3, 0.45], BODY, BODY, 2 + up * 0.4)
        else B([side * 0.95, 1.6, -swing * side], [0.45, 1.3, 0.45], BODY, BODY, glow)
      }
      // the warning ring on the ground, pulsing as the slam comes
      if (up > 0) {
        const segs = 28
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * Math.PI * 2
          const r = SLAM_R * (0.97 + Math.sin(up * 20 + i) * 0.03)
          flat(out, [b.pos[0] + Math.cos(a) * r, b.site.h + 1.04, b.pos[2] + Math.sin(a) * r], 0.5, FIRE, 2 + up * 0.5)
        }
      }
      if (b.slamFx > 0) {
        const r = SLAM_R * (1 - b.slamFx * 1.6)
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2
          flat(out, [b.pos[0] + Math.cos(a) * r, b.site.h + 1.06, b.pos[2] + Math.sin(a) * r], 0.7, FIRE, 2.3)
        }
      }
    }
    for (const f of this.balls) box(out, f.pos, f.spin, [0, 0, 0], [0.42, 0.42, 0.42], FIRE, FIRE, 2.4)
  }
}

function box(out, c, yaw, center, dims, tile, front, shade = 1) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw)
  for (let fi = 0; fi < FACES.length; fi++) {
    const f = FACES[fi]
    const t = tileUV(fi === 5 ? front : tile)
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const q = f.corners[k]
      const lx = center[0] + (q.p[0] - 0.5) * dims[0], ly = center[1] + (q.p[1] - 0.5) * dims[1], lz = center[2] + (q.p[2] - 0.5) * dims[2]
      // shade over 1.5 glows; under it the box is lit like the world
      out.push(c[0] + lx * cy + lz * sy, c[1] + ly, c[2] - lx * sy + lz * cy, t.u0 + q.tu * t.du, t.v0 + q.tv * t.dv, shade > 1.5 ? shade : f.light * shade, 1, 0.6)
    }
  }
}

/** A small glowing square lying on the ground. */
function flat(out, c, size, tile, shade) {
  const t = tileUV(tile), h = size / 2
  const pts = [[-h, -h], [h, -h], [h, h], [-h, h]]
  for (const order of [[0, 1, 2, 0, 2, 3], [0, 2, 1, 0, 3, 2]])
    for (const k of order) out.push(c[0] + pts[k][0], c[1], c[2] + pts[k][1], t.u0 + (k === 1 || k === 2 ? t.du : 0), t.v0 + (k >= 2 ? t.dv : 0), shade, 1, 0)
}
