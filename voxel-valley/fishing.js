// Voxel Valley: fishing. Cast the bobber onto water (R), wait, ignore the little nibbles, and reel in
// (R or a click) the moment it plunges under with a splash. Too early scares the fish; too late and it's gone.
import { WATER, solid, FACES, tileUV } from './world.js'

const BOBBER = 105
const BITE_WINDOW = 1.1

export class Fishing {
  constructor(world, sfx) {
    this.world = world
    this.sfx = sfx
    this.b = null // the bobber, while the line is out
  }

  get active() {
    return !!this.b
  }

  /** Whether a fish is on the hook right now. */
  get biting() {
    return this.b?.phase === 'bite'
  }

  cancel() {
    this.b = null
  }

  cast(eye, fwd) {
    this.b = {
      pos: [eye[0] + fwd[0] * 0.8, eye[1] + fwd[1] * 0.8 - 0.1, eye[2] + fwd[2] * 0.8],
      vel: [fwd[0] * 13, fwd[1] * 13 + 3.5, fwd[2] * 13],
      phase: 'fly', t: 2.5, bob: 0, dip: 0, nibbles: 0,
    }
    this.sfx.play('cast')
  }

  /** Reels in. Returns 'catch' with a fish on, 'early' if it was too soon, or '' otherwise. */
  reel() {
    const b = this.b
    this.b = null
    if (!b) return ''
    this.sfx.play('reel')
    if (b.phase === 'bite') return 'catch'
    if (b.phase === 'wait' || b.phase === 'nibble') return 'early'
    return ''
  }

  /** Returns 'bite' when a fish takes the hook, 'escaped' when one gets away, 'dry' when the cast missed the water. */
  update(dt, eye) {
    const b = this.b
    if (!b) return ''
    const w = this.world
    if (Math.hypot(b.pos[0] - eye[0], b.pos[2] - eye[2]) > 24) { this.b = null; return 'far' }
    b.t -= dt
    b.bob += dt
    b.dip = Math.max(0, b.dip - dt * 3)
    if (b.phase === 'fly') {
      b.vel[1] -= 20 * dt
      for (let a = 0; a < 3; a++) b.pos[a] += b.vel[a] * dt
      const cell = w.get(Math.floor(b.pos[0]), Math.floor(b.pos[1]), Math.floor(b.pos[2]))
      if (cell === WATER) {
        // settle on the surface
        let y = Math.floor(b.pos[1])
        while (w.get(Math.floor(b.pos[0]), y + 1, Math.floor(b.pos[2])) === WATER) y++
        b.surface = y + 0.92
        b.pos[1] = b.surface
        b.phase = 'wait'
        b.t = 3 + Math.random() * 8
        b.nibbles = Math.floor(Math.random() * 3)
        this.sfx.play('plip', 1, 0.8)
      } else if (solid(cell) || b.t <= 0) {
        this.b = null
        return 'dry'
      }
      return ''
    }
    b.pos[1] = b.surface + Math.sin(b.bob * 2.4) * 0.03 - b.dip * (b.phase === 'bite' ? 0.32 : 0.12)
    if (b.phase === 'wait' && b.t <= 0) {
      if (b.nibbles > 0) {
        // a nibble: a little twitch to test your nerve
        b.nibbles--
        b.phase = 'nibble'
        b.t = 0.45
        b.dip = 1
        this.sfx.play('plip', 1.3, 0.6)
      } else {
        b.phase = 'bite'
        b.t = BITE_WINDOW
        b.dip = 1
        this.sfx.play('bite')
        return 'bite'
      }
    } else if (b.phase === 'nibble' && b.t <= 0) {
      b.phase = 'wait'
      b.t = 1 + Math.random() * 3
    } else if (b.phase === 'bite') {
      b.dip = Math.max(b.dip, 0.8) // held under while it pulls
      if (b.t <= 0) {
        b.phase = 'wait'
        b.t = 3 + Math.random() * 6
        b.nibbles = Math.floor(Math.random() * 2)
        return 'escaped'
      }
    }
    return ''
  }

  /** The bobber's triangles. */
  build(out) {
    const b = this.b
    if (!b) return
    const t = tileUV(BOBBER)
    const s = 0.2
    for (const f of FACES)
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const q = f.corners[k]
        out.push(b.pos[0] + (q.p[0] - 0.5) * s, b.pos[1] + (q.p[1] - 0.5) * s * 1.2, b.pos[2] + (q.p[2] - 0.5) * s,
          t.u0 + q.tu * t.du, t.v0 + q.tv * t.dv, f.light, 1, 0.4)
      }
  }

  /** Line segments (x y z pairs) from the rod tip to the bobber, sagging in the middle. */
  line(tip) {
    const b = this.b
    if (!b) return null
    const pts = []
    const N = 10
    const span = Math.hypot(b.pos[0] - tip[0], b.pos[2] - tip[2])
    const sag = b.phase === 'fly' ? 0.1 : b.phase === 'bite' ? 0.05 : Math.min(1.6, span * 0.12)
    for (let i = 0; i <= N; i++) {
      const u = i / N
      pts.push([tip[0] + (b.pos[0] - tip[0]) * u, tip[1] + (b.pos[1] - tip[1]) * u - Math.sin(u * Math.PI) * sag, tip[2] + (b.pos[2] - tip[2]) * u])
    }
    const out = []
    for (let i = 0; i < N; i++) out.push(...pts[i], ...pts[i + 1])
    return new Float32Array(out)
  }
}
