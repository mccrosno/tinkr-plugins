// Voxel Valley: items lying in the world — what you dig, what monsters leave, what you throw away.
// They pop out, fall, bob and spin, and fly to you when you walk close (if your bag has room).
import { BLOCKS, CS, WATER, solid, FACES, tileUV } from './world.js'
import { cleanExtra } from './itemextra.js'

const LIFE = 600 // seconds before a dropped item crumbles away
const PICKUP = 2.4 // how close you must be for it to fly to you
const MAX = 400

export class Drops {
  constructor(world, sfx) {
    this.world = world
    this.sfx = sfx
    this.list = []
  }

  clear() {
    this.list = []
  }

  /**
   * Drops `count` of `id` at (x, y, z). `toss` is a direction to throw it in (when you drop
   * something yourself), otherwise it pops out in a random direction. `wait` is how long
   * before it can be picked up.
   */
  spawn(id, count, x, y, z, toss = null, wait = 0.35, wear = 0, extra = null) {
    if (!id || count <= 0 || !BLOCKS[id]) return
    // merge with a matching pile close by instead of making another (tools never pile up)
    const near = !BLOCKS[id].tool && this.list.find((d) => d.id === id && !d.fixed && d.count < 64 && Math.hypot(d.pos[0] - x, d.pos[1] - y, d.pos[2] - z) < 0.8)
    if (near && !toss) { near.count += count; near.age = 0; return }
    const a = Math.random() * Math.PI * 2
    const vel = toss ? [toss[0] * 5, toss[1] * 5 + 2.5, toss[2] * 5] : [Math.cos(a) * 1.8, 3.5 + Math.random() * 1.5, Math.sin(a) * 1.8]
    this.list.push({ id, count, pos: [x, y, z], vel, age: 0, wait, spin: Math.random() * 6, onGround: false, wear, ...(extra ? { extra } : {}) })
    if (this.list.length > MAX) this.list.splice(0, this.list.length - MAX)
  }

  blockedAt(x, y, z) {
    return solid(this.world.get(Math.floor(x), Math.floor(y), Math.floor(z)))
  }

  /**
   * ctx: { feet (player position), canTake: boolean (Survival and alive), take(id, n) -> how many it took }
   * Returns how many items were picked up this frame (for the sound).
   */
  update(dt, ctx) {
    const w = this.world
    let picked = 0
    for (const d of this.list) {
      if (d.fixed) continue // resting somewhere on purpose (food on a campfire)
      d.age += dt
      d.wait -= dt
      d.spin += dt * 1.6
      if (d.age > LIFE) { d.gone = true; continue }
      if (!w.getChunk(Math.floor(d.pos[0] / CS), Math.floor(d.pos[2] / CS))) continue
      // fly towards the player when close
      const dx = ctx.feet[0] - d.pos[0], dy = ctx.feet[1] + 0.8 - d.pos[1], dz = ctx.feet[2] - d.pos[2]
      const dist = Math.hypot(dx, dy, dz)
      if (ctx.canTake && d.wait <= 0 && dist < PICKUP) {
        if (dist < 0.7) {
          const took = ctx.take(d.id, d.count, d.wear || 0, d.extra || null)
          if (took > 0) { d.count -= took; picked += took }
          if (d.count <= 0) { d.gone = true; continue }
        } else if (ctx.hasRoom(d.id)) {
          const k = 9 / dist
          d.vel = [dx * k * 0.9, dy * k * 0.9, dz * k * 0.9]
          for (let i = 0; i < 3; i++) d.pos[i] += d.vel[i] * dt
          continue
        }
      }
      // fall, float in water, slide to a stop
      const inWater = w.get(Math.floor(d.pos[0]), Math.floor(d.pos[1]), Math.floor(d.pos[2])) === WATER
      d.vel[1] = inWater ? Math.min(d.vel[1] + 12 * dt, 1.2) : Math.max(d.vel[1] - 22 * dt, -30)
      const drag = d.onGround ? 0.82 : 0.98
      d.vel[0] *= drag
      d.vel[2] *= drag
      d.onGround = false
      for (const a of [0, 2]) {
        const before = d.pos[a]
        d.pos[a] += d.vel[a] * dt
        if (this.blockedAt(d.pos[0], d.pos[1] + 0.1, d.pos[2])) { d.pos[a] = before; d.vel[a] *= -0.3 }
      }
      d.pos[1] += d.vel[1] * dt
      if (this.blockedAt(d.pos[0], d.pos[1], d.pos[2])) {
        if (d.vel[1] < 0) { d.pos[1] = Math.floor(d.pos[1]) + 1; d.onGround = true }
        else d.pos[1] = Math.floor(d.pos[1]) - 0.01
        d.vel[1] = 0
      }
      // stuck inside a block (one placed on top of it): push it up and out
      if (this.blockedAt(d.pos[0], d.pos[1] + 0.1, d.pos[2])) d.pos[1] = Math.floor(d.pos[1] + 0.1) + 1
      if (d.pos[1] < -20) d.gone = true
    }
    this.list = this.list.filter((d) => !d.gone)
    return picked
  }

  /** What to save: piles that are still around. */
  state() {
    // food resting on a fire is saved with the cooking, not here, or it would come back twice
    return this.list.filter((d) => !d.fixed).slice(-200).map((d) => [d.id, d.count, +d.pos[0].toFixed(2), +d.pos[1].toFixed(2), +d.pos[2].toFixed(2), Math.round(d.age), d.wear || 0, ...(d.extra ? [d.extra] : [])])
  }

  restore(s) {
    this.list = []
    if (!Array.isArray(s)) return
    for (const e of s) {
      if (!Array.isArray(e) || e.length < 5 || !Number.isInteger(e[0]) || !BLOCKS[e[0]] || !(e[1] > 0) || !e.slice(2, 5).every(Number.isFinite)) continue
      this.list.push({ id: e[0], count: Math.min(999, e[1] | 0), pos: [e[2], e[3], e[4]], vel: [0, 0, 0], age: +e[5] || 0, wait: 0, spin: Math.random() * 6, onGround: false, wear: +e[6] || 0, ...(BLOCKS[e[0]]?.tool && cleanExtra(e[7]) ? { extra: cleanExtra(e[7]) } : {}) })
    }
  }

  /** Small spinning cubes (or flat sprites for plants and items); a pile of several shows as two or three. */
  build(out) {
    for (const d of this.list) {
      const B = BLOCKS[d.id]
      if (!B?.tiles) continue
      const [sk, bl] = this.world.lightAt(Math.floor(d.pos[0]), Math.floor(d.pos[1] + 0.2), Math.floor(d.pos[2]))
      const bob = Math.sin(d.age * 2.6 + d.spin) * 0.06 + 0.18
      const flat = B.plant || B.item
      // blinks for its last 20 seconds
      if (LIFE - d.age < 20 && Math.floor(d.age * 4) % 2) continue
      const copies = d.count > 16 ? 3 : d.count > 1 ? 2 : 1
      for (let k = 0; k < copies; k++) {
        const off = [k * 0.09, k * 0.07, -k * 0.08]
        const c = [d.pos[0] + off[0], d.pos[1] + bob + off[1], d.pos[2] + off[2]]
        // flat things turn to face you, so they never vanish edge-on
        const face = this.eye ? Math.atan2(this.eye[0] - c[0], this.eye[2] - c[2]) : d.spin
        if (flat) this.sprite(out, c, 0.42, B.tiles[0], face + k * 0.15, sk, bl, B.glow)
        else this.cube(out, c, 0.26, B, d.spin + k * 0.4, sk, bl)
      }
    }
  }

  cube(out, c, s, B, yaw, sk, bl) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw)
    for (const f of FACES) {
      const t = tileUV(B.tiles[f.slot])
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const q = f.corners[k]
        const lx = (q.p[0] - 0.5) * s, ly = (q.p[1] - 0.5) * s, lz = (q.p[2] - 0.5) * s
        out.push(c[0] + lx * cy + lz * sy, c[1] + ly, c[2] - lx * sy + lz * cy, t.u0 + q.tu * t.du, t.v0 + q.tv * t.dv, B.glow ? 2 : f.light, sk, bl)
      }
    }
  }

  sprite(out, c, s, tile, yaw, sk, bl, glow) {
    const t = tileUV(tile)
    const rx = Math.cos(yaw) * s / 2, rz = -Math.sin(yaw) * s / 2
    const quad = [[-1, -1, 0, 1], [1, -1, 1, 1], [1, 1, 1, 0], [-1, 1, 0, 0]]
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [a, b, u, v] = quad[k]
      out.push(c[0] + rx * a, c[1] + b * s / 2, c[2] + rz * a, t.u0 + u * t.du, t.v0 + v * t.dv, glow ? 2 : 0.95, sk, bl)
    }
  }
}
