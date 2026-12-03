// Voxel Valley: rain and snow that come and go.
import { H, AIR, DESERT, TUNDRA, plant } from './world.js'

const DROPS = 900
const RADIUS = 22

export class Weather {
  constructor() {
    this.amount = 0 // 0 clear .. 1 full storm, eased towards `target`
    this.target = 0
    this.timer = 90 + Math.random() * 120
    this.kind = 'rain'
    this.drops = []
    this.tops = new Map()
    this.topsAge = 0
  }

  /** Saved with the player so a storm survives a reload. */
  state() {
    return { amount: +this.amount.toFixed(2), target: this.target, timer: Math.round(this.timer) }
  }

  restore(s) {
    if (!s) return
    this.amount = +s.amount || 0
    this.target = +s.target || 0
    this.timer = +s.timer || 60
  }

  columnTop(world, x, z) {
    const key = x * 73856093 ^ z * 19349663
    let t = this.tops.get(key)
    if (t !== undefined) return t
    t = 0
    for (let y = H - 1; y >= 0; y--) {
      const id = world.get(x, y, z)
      if (id !== AIR && !plant(id)) { t = y + 1; break }
    }
    this.tops.set(key, t)
    return t
  }

  respawn(d, world, eye, fresh) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * RADIUS
    d.x = eye[0] + Math.cos(a) * r
    d.z = eye[2] + Math.sin(a) * r
    d.y = fresh ? eye[1] - 8 + Math.random() * 26 : eye[1] + 10 + Math.random() * 10
    d.top = this.columnTop(world, Math.floor(d.x), Math.floor(d.z))
    d.phase = Math.random() * 6.28
    d.speed = 0.85 + Math.random() * 0.3
  }

  /** biome: where the player is; returns how stormy it looks there (0..1). */
  update(dt, world, eye, biome) {
    this.timer -= dt
    if (this.timer <= 0) {
      if (this.target > 0) { this.target = 0; this.timer = 150 + Math.random() * 240 }
      else { this.target = 0.6 + Math.random() * 0.4; this.timer = 70 + Math.random() * 150 }
    }
    this.amount += Math.sign(this.target - this.amount) * Math.min(Math.abs(this.target - this.amount), dt * 0.08)

    this.kind = biome === DESERT ? 'none' : biome === TUNDRA || eye[1] > 46 ? 'snow' : 'rain'
    const want = this.kind === 'none' ? 0 : Math.floor(DROPS * this.amount)

    this.topsAge += dt
    if (this.topsAge > 2) { this.topsAge = 0; this.tops.clear() }

    while (this.drops.length < want) {
      const d = {}
      this.respawn(d, world, eye, true)
      this.drops.push(d)
    }
    if (this.drops.length > want) this.drops.length = want

    const snow = this.kind === 'snow'
    for (const d of this.drops) {
      d.y -= (snow ? 2.2 : 17) * d.speed * dt
      if (snow) { d.phase += dt; d.x += Math.sin(d.phase) * 0.6 * dt; d.z += Math.cos(d.phase * 0.7) * 0.4 * dt }
      else d.x += 1.2 * dt
      const far = Math.abs(d.x - eye[0]) > RADIUS || Math.abs(d.z - eye[2]) > RADIUS
      if (d.y < d.top || d.y < eye[1] - 14 || far) this.respawn(d, world, eye, false)
    }
    return this.kind === 'none' ? this.amount * 0.4 : this.amount
  }

  /** Line segments (x, y, z pairs) for the falling drops. */
  lines() {
    const snow = this.kind === 'snow'
    const out = new Float32Array(this.drops.length * 6)
    let n = 0
    for (const d of this.drops) {
      const len = snow ? 0.09 : 0.55
      out[n++] = d.x; out[n++] = d.y; out[n++] = d.z
      out[n++] = d.x - (snow ? 0.04 : 0.07); out[n++] = d.y + len; out[n++] = d.z
    }
    return out
  }
}
