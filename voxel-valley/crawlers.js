// Voxel Valley: gloomcrawlers — many-legged things that live in the dark underground (Survival only).
// They prowl towards you and always warn before they pounce: they rear up on their legs, their eyes
// blaze and they hiss. A hit during that wind-up knocks them out of it. Lamplight sends them back
// into the ground, and gloom nests in the old delvings keep breeding more until they're broken.
import { CS, H, AIR, solid, FACES, tileUV } from './world.js'

const MAX = 6
const HALF = 0.42 // half the body's width, for collisions
const HEIGHT = 0.6
const WINDUP = 0.8
const MAX_HP = 12
const SHELL = 95, FACE = 96

export class Crawlers {
  constructor(world, sfx) {
    this.world = world
    this.sfx = sfx
    this.list = []
    this.timer = 3
    this.nestTimer = 2
  }

  clear() {
    this.list = []
  }

  /** Dark enough for them: no lamp nearby, and either no sky above or night outside. */
  dark(x, y, z) {
    const [sk, bl] = this.world.lightAt(x, y, z)
    return bl < 0.3 && (sk < 0.3 || this.night)
  }

  blocked(pos) {
    const w = this.world
    for (let y = Math.floor(pos[1]); y <= Math.floor(pos[1] + HEIGHT - 1e-7); y++)
      for (let z = Math.floor(pos[2] - HALF); z <= Math.floor(pos[2] + HALF - 1e-7); z++)
        for (let x = Math.floor(pos[0] - HALF); x <= Math.floor(pos[0] + HALF - 1e-7); x++) if (solid(w.get(x, y, z))) return true
    return false
  }

  moveAxis(c, axis, amount) {
    const before = c.pos[axis]
    c.pos[axis] += amount
    if (!this.blocked(c.pos)) return false
    c.pos[axis] = before
    return true
  }

  /** A floor cell in the dark near (x, y, z), searching down then up a little. */
  floorNear(x, y, z) {
    const w = this.world
    if (!w.getChunk(Math.floor(x / CS), Math.floor(z / CS))) return null
    for (let dy = 3; dy >= -8; dy--) {
      const yy = y + dy
      if (yy < 1 || yy >= H - 2) continue
      if (w.get(x, yy, z) === AIR && w.get(x, yy + 1, z) === AIR && solid(w.get(x, yy - 1, z)) && this.dark(x, yy, z)) return yy
    }
    return null
  }

  spawnAt(x, y, z) {
    if (this.list.length >= MAX) return false
    const c = {
      pos: [x + 0.5, y, z + 0.5], vel: [0, 0, 0], yaw: Math.random() * 6.28, state: 'prowl', t: 0.5 + Math.random(),
      hp: MAX_HP, flash: 0, onGround: false, walk: Math.random() * 6, cool: 1 + Math.random(), wander: Math.random() * 6.28,
      rise: 0, chitter: 2 + Math.random() * 5,
    }
    if (this.blocked(c.pos)) return false
    this.list.push(c)
    return true
  }

  trySpawn(eye) {
    const ang = Math.random() * Math.PI * 2, dist = 9 + Math.random() * 14
    const x = Math.floor(eye[0] + Math.cos(ang) * dist), z = Math.floor(eye[2] + Math.sin(ang) * dist)
    const y = this.floorNear(x, Math.floor(eye[1] - 1), z)
    if (y != null) this.spawnAt(x, y, z)
  }

  /**
   * ctx: { eye, feet, active (Survival), nests: [[x, y, z]...] still standing nearby, hurt(n, from, push) }
   * Returns the crawlers that died this frame (for their drops).
   */
  update(dt, ctx) {
    const { eye } = ctx
    const w = this.world
    this.night = !!ctx.night
    if (ctx.active) {
      // they come out of the dark around you now and then...
      this.timer -= dt
      if (this.timer <= 0) {
        this.timer = this.night ? 3 + Math.random() * 4 : 5 + Math.random() * 6
        if (this.list.length < (this.night ? 5 : 3) && this.dark(Math.floor(eye[0]), Math.floor(eye[1]), Math.floor(eye[2]))) this.trySpawn(eye)
      }
      // ...and keep crawling out of a nest until it's broken
      this.nestTimer -= dt
      if (this.nestTimer <= 0 && ctx.nests.length && this.list.length < 4) {
        this.nestTimer = 4 + Math.random() * 3
        const n = ctx.nests[Math.floor(Math.random() * ctx.nests.length)]
        const x = n[0] + Math.round((Math.random() - 0.5) * 6), z = n[2] + Math.round((Math.random() - 0.5) * 6)
        const y = this.floorNear(x, n[1], z)
        if (y != null && this.spawnAt(x, y, z)) this.sfx.play('chitter', 0.9, 0.5)
      }
    }
    const dead = []
    for (const c of this.list) {
      c.flash = Math.max(0, c.flash - dt)
      c.t -= dt
      c.cool -= dt
      const dx = eye[0] - c.pos[0], dz = eye[2] - c.pos[2]
      const dist = Math.hypot(dx, dz)
      const dy = ctx.feet[1] - c.pos[1]
      if (dist > 48 || c.pos[1] < -5 || !ctx.active) c.gone = true
      if (!w.getChunk(Math.floor(c.pos[0] / CS), Math.floor(c.pos[2] / CS))) continue
      // light hurts them: they dig back down into the ground
      const [sk, bl] = w.lightAt(Math.floor(c.pos[0]), Math.floor(c.pos[1] + 0.3), Math.floor(c.pos[2]))
      // lamplight, or the morning sun on the open ground
      if (c.state !== 'burrow' && (bl > 0.5 || (!this.night && sk > 0.5))) { c.state = 'burrow'; c.t = 0.9; this.sfx.play('hiss', 1.3, 0.5) }

      let speed = 0, want = c.yaw
      if (c.state === 'prowl') {
        const hunting = dist < 22 && Math.abs(dy) < 6
        if (hunting) { want = Math.atan2(-dx, -dz); speed = dist > 2 ? 2.7 : 0 }
        else {
          if (c.t <= 0) { c.t = 1.5 + Math.random() * 2; c.wander = Math.random() * 6.28 }
          want = c.wander
          speed = 1.2
        }
        if (hunting && dist < 5 && Math.abs(dy) < 2.5 && c.onGround && c.cool <= 0) {
          c.state = 'windup'
          c.t = WINDUP
          this.sfx.play('hiss', 1, 1)
        }
      } else if (c.state === 'windup') {
        // the warning: it stops, rears up and its eyes blaze, then leaps at where you are
        want = Math.atan2(-dx, -dz)
        if (c.t <= 0) {
          c.state = 'leap'
          c.t = 0.9
          c.hitDone = false
          const len = dist || 1
          c.vel[0] = (dx / len) * Math.min(10, 3 + dist * 1.6)
          c.vel[2] = (dz / len) * Math.min(10, 3 + dist * 1.6)
          c.vel[1] = 6.2 + Math.max(0, Math.min(3, dy * 1.5))
          c.onGround = false
          this.sfx.play('leap', 1, 0.9)
        }
      } else if (c.state === 'leap') {
        // bites if it reaches you while in the air
        const nx = Math.max(Math.abs(c.pos[0] - eye[0]) - 0.3 - HALF, 0), nz = Math.max(Math.abs(c.pos[2] - eye[2]) - 0.3 - HALF, 0)
        const ny = c.pos[1] + HEIGHT < ctx.feet[1] ? ctx.feet[1] - c.pos[1] - HEIGHT : c.pos[1] > ctx.feet[1] + 1.8 ? c.pos[1] - ctx.feet[1] - 1.8 : 0
        if (!c.hitDone && Math.hypot(nx, ny, nz) < 0.15) {
          c.hitDone = true
          ctx.hurt(2, c.pos, 6)
          c.vel[0] *= -0.4
          c.vel[2] *= -0.4
        }
        if ((c.onGround && c.t < 0.75) || c.t <= 0) { c.state = 'recover'; c.t = 0.9; c.cool = 1.2 + Math.random() }
      } else if (c.state === 'recover') {
        if (c.t <= 0) { c.state = 'prowl'; c.t = 1 }
      } else if (c.state === 'burrow') {
        c.pos[1] -= dt * 0.8
        if (c.t <= 0) c.gone = true
        continue
      }
      c.rise += ((c.state === 'windup' ? 1 : 0) - c.rise) * Math.min(1, dt * 10)

      let diff = ((want - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI
      c.yaw += diff * Math.min(1, dt * 8)
      if (c.state !== 'leap' && c.onGround) {
        c.vel[0] = -Math.sin(c.yaw) * speed
        c.vel[2] = -Math.cos(c.yaw) * speed
      }
      c.vel[1] = Math.max(c.vel[1] - 22 * dt, -30)
      const wasGround = c.onGround
      c.onGround = false
      if ((this.moveAxis(c, 0, c.vel[0] * dt) | this.moveAxis(c, 2, c.vel[2] * dt)) && wasGround && c.state === 'prowl') c.vel[1] = 6.8 // scramble up a step
      if (this.moveAxis(c, 1, c.vel[1] * dt)) {
        if (c.vel[1] < 0) {
          c.onGround = true
          c.pos[1] = Math.floor(c.pos[1] + 0.001)
          if (this.blocked(c.pos)) c.pos[1] += 1
        }
        c.vel[1] = 0
      }
      c.walk += Math.hypot(c.vel[0], c.vel[2]) * dt * 4
      // a dry chittering now and then, so you hear them before you see them
      c.chitter -= dt
      if (c.chitter <= 0) { c.chitter = 3 + Math.random() * 6; if (dist < 20) this.sfx.play('chitter', 1, Math.max(0.2, 1 - dist / 20)) }
    }
    for (const c of this.list) if (c.hp <= 0) dead.push(c)
    this.list = this.list.filter((c) => !c.gone && c.hp > 0)
    return dead
  }

  /** The nearest crawler along a ray, within maxT. */
  hit(o, d, maxT) {
    let best = null
    for (const c of this.list) {
      if (c.state === 'burrow') continue
      const lo = [c.pos[0] - HALF - 0.1, c.pos[1], c.pos[2] - HALF - 0.1], hi = [c.pos[0] + HALF + 0.1, c.pos[1] + HEIGHT + 0.3, c.pos[2] + HALF + 0.1]
      let t0 = 0, t1 = maxT
      for (let i = 0; i < 3; i++) {
        if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) { t0 = Infinity; break } continue }
        let a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i]
        if (a > b) [a, b] = [b, a]
        t0 = Math.max(t0, a)
        t1 = Math.min(t1, b)
      }
      if (t0 <= t1 && (!best || t0 < best.t)) best = { c, t: t0 }
    }
    return best
  }

  /** The player strikes one. Returns true when that kills it. */
  strike(c, from, dmg) {
    c.hp -= dmg
    c.flash = 0.18
    const away = [c.pos[0] - from[0], c.pos[2] - from[2]]
    const len = Math.hypot(...away) || 1
    c.vel[0] = (away[0] / len) * 7
    c.vel[2] = (away[1] / len) * 7
    c.vel[1] = 4.5
    c.onGround = false
    // a hit knocks it out of its wind-up
    if (c.state === 'windup' || c.state === 'leap') { c.state = 'recover'; c.t = 0.7; c.cool = 1.4 }
    if (c.hp <= 0) { this.sfx.play('crawlerdie'); return true }
    this.sfx.play('crawlerhit')
    return false
  }

  // ---------- drawing ----------

  build(out) {
    for (const c of this.list) {
      const [sk0, bl] = this.world.lightAt(Math.floor(c.pos[0]), Math.floor(c.pos[1] + 0.3), Math.floor(c.pos[2]))
      // never quite invisible: a faint outline of a shape in the dark
      const sk = Math.max(sk0, 0.18)
      const shade = c.flash > 0 ? 2.4 : 0.95
      const lift = 0.12 + c.rise * 0.32
      const shake = c.rise > 0.5 ? (Math.random() - 0.5) * 0.04 : 0
      const B = (center, dims, tile, front, sh = shade) => this.box(out, c, center, dims, tile, front, sk, bl, sh)
      // body and head
      B([shake, lift + 0.2, 0.08], [0.78, 0.36, 0.9], SHELL, SHELL)
      B([shake, lift + 0.2 + c.rise * 0.12, -0.48], [0.5, 0.3, 0.26], SHELL, FACE)
      // eyes: always a dim glow, blazing during the wind-up
      const eyeGlow = c.flash > 0 ? 2.6 : 1.7 + c.rise * 0.9
      B([shake, lift + 0.24 + c.rise * 0.12, -0.62], [0.36, 0.14, 0.02], FACE, FACE, eyeGlow)
      // eight legs that skitter
      for (let i = 0; i < 4; i++)
        for (const side of [-1, 1]) {
          const ph = Math.sin(c.walk * 2 + i * 1.6 + (side > 0 ? Math.PI : 0)) * 0.08
          const z = -0.3 + i * 0.22 + ph
          B([side * 0.52, lift + 0.12, z], [0.34, 0.06, 0.07], SHELL, SHELL)
          B([side * 0.7, (lift + 0.12) / 2, z], [0.06, lift + 0.14, 0.07], SHELL, SHELL)
        }
    }
  }

  box(out, c, center, dims, tile, frontTile, sk, bl, shade) {
    const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw)
    for (let fi = 0; fi < FACES.length; fi++) {
      const f = FACES[fi]
      const t = tileUV(fi === 5 ? frontTile : tile)
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const q = f.corners[k]
        const lx = center[0] + (q.p[0] - 0.5) * dims[0], ly = center[1] + (q.p[1] - 0.5) * dims[1], lz = center[2] + (q.p[2] - 0.5) * dims[2]
        out.push(c.pos[0] + lx * cy + lz * sy, c.pos[1] + ly, c.pos[2] - lx * sy + lz * cy, t.u0 + q.tu * t.du, t.v0 + q.tv * t.dv, shade > 1.5 ? shade : f.light * shade, sk, bl)
      }
    }
  }
}
