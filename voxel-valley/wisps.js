// Voxel Valley: shade wisps — night spirits in Survival. They always warn before they strike
// (they swell, glow and whine), lamplight burns them away, and three hits dispel them.
import { H, solid, FACES, tileUV } from './world.js'

const MAX = 5
const HALF = 0.3 // half the body's size, for collisions
const WINDUP = 0.9 // seconds of warning before a lunge
const LUNGE = 0.42
const TILE = 38

export class Wisps {
  constructor(world, sfx) {
    this.world = world
    this.sfx = sfx
    this.list = []
    this.timer = 4
  }

  clear() {
    this.list = []
  }

  blocked(pos) {
    const w = this.world
    for (let y = Math.floor(pos[1] - HALF); y <= Math.floor(pos[1] + HALF - 1e-7); y++)
      for (let z = Math.floor(pos[2] - HALF); z <= Math.floor(pos[2] + HALF - 1e-7); z++)
        for (let x = Math.floor(pos[0] - HALF); x <= Math.floor(pos[0] + HALF - 1e-7); x++) if (solid(w.get(x, y, z))) return true
    return false
  }

  move(wp, dt) {
    let bumped = false
    for (let a = 0; a < 3; a++) {
      const before = wp.pos[a]
      wp.pos[a] += wp.vel[a] * dt
      if (this.blocked(wp.pos)) { wp.pos[a] = before; bumped = true }
    }
    return bumped
  }

  trySpawn(eye) {
    const ang = Math.random() * Math.PI * 2, dist = 16 + Math.random() * 10
    const x = Math.floor(eye[0] + Math.cos(ang) * dist), z = Math.floor(eye[2] + Math.sin(ang) * dist)
    let y = H - 2
    while (y > 0 && !solid(this.world.get(x, y, z))) y--
    if (y <= 0) return
    const pos = [x + 0.5, y + 2.5, z + 0.5]
    const [, blk] = this.world.lightAt(x, y + 2, z)
    if (blk > 0.25 || this.blocked(pos)) return
    this.list.push({ pos, vel: [0, 0, 0], state: 'drift', t: 0, hp: 6, flash: 0, fade: 0, phase: Math.random() * 6, dir: [0, 0, 0] })
  }

  /**
   * ctx: { eye, active (Survival at night), hurt(amount, fromPos) }
   * Returns how many wisps were dispelled by the player this frame (for rewards).
   */
  update(dt, ctx) {
    const { eye } = ctx
    if (ctx.active) {
      this.timer -= dt
      if (this.timer <= 0) {
        this.timer = 3 + Math.random() * 3
        if (this.list.length < MAX) this.trySpawn(eye)
      }
    }
    for (const wp of this.list) {
      wp.phase += dt
      wp.flash = Math.max(0, wp.flash - dt)
      const to = [eye[0] - wp.pos[0], eye[1] - 0.4 - wp.pos[1], eye[2] - wp.pos[2]]
      const dist = Math.hypot(...to) || 1
      const [, blk] = this.world.lightAt(Math.floor(wp.pos[0]), Math.floor(wp.pos[1]), Math.floor(wp.pos[2]))

      // daylight or lamplight: burn away
      if (wp.state !== 'fade' && (!ctx.active || blk > 0.45)) { wp.state = 'fade'; wp.t = 1.2; this.sfx.play('wispfade') }
      if (dist > 60) wp.gone = true

      wp.t -= dt
      if (wp.state === 'drift') {
        const speed = 2.3
        for (let i = 0; i < 3; i++) wp.vel[i] += ((to[i] / dist) * speed - wp.vel[i]) * Math.min(1, dt * 2)
        wp.vel[1] += Math.sin(wp.phase * 2.2) * 0.6 * dt * 10
        if (dist < 6.5 && wp.t <= 0) { wp.state = 'windup'; wp.t = WINDUP; this.sfx.play('whine') }
      } else if (wp.state === 'windup') {
        // the warning: it stops, swells and brightens, then strikes where you were at the end
        for (let i = 0; i < 3; i++) wp.vel[i] *= 1 - Math.min(1, dt * 6)
        if (wp.t <= 0) {
          wp.state = 'lunge'
          wp.t = LUNGE
          wp.dir = to.map((v) => v / dist)
          wp.hitDone = false
        }
      } else if (wp.state === 'lunge') {
        for (let i = 0; i < 3; i++) wp.vel[i] = wp.dir[i] * 13
        // hits if it reaches the player's body
        const feetY = eye[1] - 1.62
        const nx = Math.max(Math.abs(wp.pos[0] - eye[0]) - 0.3, 0), nz = Math.max(Math.abs(wp.pos[2] - eye[2]) - 0.3, 0)
        const ny = wp.pos[1] < feetY ? feetY - wp.pos[1] : wp.pos[1] > feetY + 1.8 ? wp.pos[1] - feetY - 1.8 : 0
        if (!wp.hitDone && Math.hypot(nx, ny, nz) < HALF + 0.1) {
          wp.hitDone = true
          ctx.hurt(3, wp.pos)
          wp.state = 'recover'
          wp.t = 1.4
          for (let i = 0; i < 3; i++) wp.vel[i] = -wp.dir[i] * 5
        } else if (wp.t <= 0) { wp.state = 'recover'; wp.t = 1 }
      } else if (wp.state === 'recover') {
        for (let i = 0; i < 3; i++) wp.vel[i] *= 1 - Math.min(1, dt * 1.5)
        if (wp.t <= 0) { wp.state = 'drift'; wp.t = 0.8 }
      } else if (wp.state === 'fade') {
        for (let i = 0; i < 3; i++) wp.vel[i] *= Math.pow(0.9, dt * 60)
        wp.vel[1] = 0.8
        if (wp.t <= 0) wp.gone = true
      }
      // walls stop them, so a closed-in shelter keeps you safe; they rise to get over things
      if (this.move(wp, dt) && wp.state === 'drift') wp.vel[1] = 2.5
    }
    const done = this.list.filter((wp) => wp.gone)
    this.list = this.list.filter((wp) => !wp.gone)
    return done
  }

  /** The nearest wisp along a ray, within maxT. */
  hit(o, d, maxT) {
    let best = null
    for (const wp of this.list) {
      if (wp.state === 'fade') continue
      const r = HALF + 0.12
      let t0 = 0, t1 = maxT
      for (let i = 0; i < 3; i++) {
        const lo = wp.pos[i] - r, hi = wp.pos[i] + r
        if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo || o[i] > hi) { t0 = Infinity; break } continue }
        let a = (lo - o[i]) / d[i], b = (hi - o[i]) / d[i]
        if (a > b) [a, b] = [b, a]
        t0 = Math.max(t0, a)
        t1 = Math.min(t1, b)
      }
      if (t0 <= t1 && (!best || t0 < best.t)) best = { wp, t: t0 }
    }
    return best
  }

  /** The player hits a wisp. Returns true when that dispels it. */
  strike(wp, from, dmg = 1) {
    wp.hp -= dmg
    wp.flash = 0.2
    const away = [wp.pos[0] - from[0], wp.pos[1] - from[1], wp.pos[2] - from[2]]
    const len = Math.hypot(...away) || 1
    for (let i = 0; i < 3; i++) wp.vel[i] = (away[i] / len) * 9
    wp.state = 'recover'
    wp.t = 0.9
    if (wp.hp <= 0) {
      wp.gone = true
      wp.dispelled = true
      this.list = this.list.filter((x) => x !== wp)
      this.sfx.play('wispdie')
      return true
    }
    this.sfx.play('wisphit')
    return false
  }

  /** Appends the wisps' triangles to `out` (they glow, so they're drawn at full brightness). */
  build(out) {
    for (const wp of this.list) {
      const wind = wp.state === 'windup' ? 1 - wp.t / WINDUP : 0
      const pulse = 1 + wind * 0.45 + Math.sin(wp.phase * (wind ? 30 : 4)) * (wind ? 0.08 : 0.04)
      const fade = wp.state === 'fade' ? Math.max(0, wp.t / 1.2) : 1
      const size = 0.56 * pulse * fade
      // shade over 1.5 glows at (shade - 1): dim at rest, bright while winding up, white when hit
      const shade = wp.flash > 0 ? 2.5 : 1.6 + wind * 0.6
      this.box(out, wp.pos, size, wp.phase * 1.5, shade)
      // two motes circling it
      for (let k = 0; k < 2; k++) {
        const a = wp.phase * 3 + k * Math.PI
        this.box(out, [wp.pos[0] + Math.cos(a) * 0.5 * pulse, wp.pos[1] + Math.sin(wp.phase * 2 + k) * 0.2, wp.pos[2] + Math.sin(a) * 0.5 * pulse], 0.13 * fade, a, shade)
      }
    }
  }

  box(out, c, size, yaw, shade) {
    const t = tileUV(TILE)
    const cy = Math.cos(yaw), sy = Math.sin(yaw)
    for (const f of FACES)
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const q = f.corners[k]
        const lx = (q.p[0] - 0.5) * size, ly = (q.p[1] - 0.5) * size, lz = (q.p[2] - 0.5) * size
        out.push(c[0] + lx * cy + lz * sy, c[1] + ly, c[2] - lx * sy + lz * cy, t.u0 + q.tu * t.du, t.v0 + q.tv * t.dv, shade, 1, 0)
      }
  }
}
