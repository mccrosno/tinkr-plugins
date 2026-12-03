// Voxel Valley: life that's just there to look at — flocks of skylarks circling over the green
// lands by day, and little schools of glimfish in the water.
import { H, WATER, FOREST, MEADOW, BLOSSOMS, MIRE, FACES, tileUV, solid } from './world.js'

const BIRD_TILE = 80, FISH_TILE = 81
const GREEN = [FOREST, MEADOW, BLOSSOMS, MIRE]

export class Ambient {
  constructor(world, sfx) {
    this.world = world
    this.sfx = sfx
    this.flocks = []
    this.fish = []
    this.flockWait = 2
    this.fishWait = 1
  }

  clear() {
    this.flocks = []
    this.fish = []
  }

  get count() {
    return this.fish.length + this.flocks.reduce((n, f) => n + f.birds.length, 0)
  }

  update(dt, eye, { day, biome }) {
    // flocks: up to two, only by day over the green lands
    this.flockWait -= dt
    if (this.flockWait <= 0) {
      this.flockWait = 8
      if (day && GREEN.includes(biome) && this.flocks.length < 2) {
        const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 25
        const cx = eye[0] + Math.cos(a) * d, cz = eye[2] + Math.sin(a) * d
        const ground = this.world.heightAt(Math.floor(cx), Math.floor(cz))
        const n = 4 + Math.floor(Math.random() * 4)
        this.flocks.push({
          cx, cz, y: Math.min(H - 4, Math.max(ground, 24) + 14 + Math.random() * 8),
          r: 8 + Math.random() * 7, w: (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.15),
          drift: [(Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5], a: Math.random() * 6, chirp: 2,
          birds: Array.from({ length: n }, (_, i) => ({ off: (i / n) * Math.PI * 2 + Math.random() * 0.4, dr: (Math.random() - 0.5) * 3, dy: (Math.random() - 0.5) * 2, flap: Math.random() * 6 })),
        })
      }
    }
    for (const f of this.flocks) {
      f.a += f.w * dt
      f.cx += f.drift[0] * dt
      f.cz += f.drift[1] * dt
      const dist = Math.hypot(f.cx - eye[0], f.cz - eye[2])
      f.gone = dist > 110 || !day
      for (const b of f.birds) b.flap += dt * (10 + Math.sin(f.a * 3 + b.off) * 3)
      f.chirp -= dt
      if (f.chirp <= 0) {
        f.chirp = 2 + Math.random() * 5
        if (dist < 45) this.sfx.play('chirp', 1, Math.max(0.2, 1 - dist / 45))
      }
    }
    this.flocks = this.flocks.filter((f) => !f.gone)

    // fish: a few small schools in water near you
    this.fishWait -= dt
    if (this.fishWait <= 0) {
      this.fishWait = 2
      if (this.fish.length < 14) {
        for (let tries = 0; tries < 6; tries++) {
          const x = Math.floor(eye[0] + (Math.random() - 0.5) * 30), z = Math.floor(eye[2] + (Math.random() - 0.5) * 30)
          let y = H - 2
          while (y > 1 && this.world.get(x, y, z) !== WATER) { if (solid(this.world.get(x, y, z))) break; y-- }
          if (this.world.get(x, y, z) !== WATER || this.world.get(x, y - 1, z) !== WATER) continue
          const n = 3 + Math.floor(Math.random() * 3)
          const heading = Math.random() * Math.PI * 2
          for (let i = 0; i < n; i++)
            this.fish.push({ pos: [x + 0.5 + Math.random() - 0.5, y - 0.5 - Math.random() * 0.6, z + 0.5 + Math.random() - 0.5], yaw: heading + (Math.random() - 0.5) * 0.6, speed: 1 + Math.random() * 0.6, wig: Math.random() * 6, turn: 0 })
          break
        }
      }
    }
    for (const fi of this.fish) {
      fi.wig += dt * 9
      fi.turn -= dt
      if (fi.turn <= 0) { fi.turn = 1 + Math.random() * 2; fi.yaw += (Math.random() - 0.5) * 1.4 }
      // flee from you a little
      const dx = fi.pos[0] - eye[0], dz = fi.pos[2] - eye[2]
      const near = Math.hypot(dx, dz) < 3
      const sp = fi.speed * (near ? 2.5 : 1)
      if (near) fi.yaw = Math.atan2(-dx, -dz)
      const nx = fi.pos[0] - Math.sin(fi.yaw) * sp * dt, nz = fi.pos[2] - Math.cos(fi.yaw) * sp * dt
      if (this.world.get(Math.floor(nx), Math.floor(fi.pos[1]), Math.floor(nz)) === WATER) { fi.pos[0] = nx; fi.pos[2] = nz }
      else fi.yaw += Math.PI * (0.6 + Math.random() * 0.4) // turn back at the shore
      if (Math.hypot(dx, dz) > 50 || this.world.get(Math.floor(fi.pos[0]), Math.floor(fi.pos[1]), Math.floor(fi.pos[2])) !== WATER) fi.gone = true
    }
    this.fish = this.fish.filter((f) => !f.gone)
  }

  build(out) {
    for (const f of this.flocks)
      for (const b of f.birds) {
        const ang = f.a + b.off
        const r = f.r + b.dr
        const pos = [f.cx + Math.cos(ang) * r, f.y + b.dy + Math.sin(f.a * 2 + b.off) * 0.6, f.cz + Math.sin(ang) * r]
        // facing along the circle
        const s = Math.sign(f.w)
        const yaw = Math.atan2(Math.sin(ang) * s, -Math.cos(ang) * s)
        const [sk, bl] = this.world.lightAt(Math.floor(pos[0]), Math.floor(pos[1]), Math.floor(pos[2]))
        this.box(out, pos, yaw, [0, 0, 0], [0.18, 0.14, 0.42], BIRD_TILE, sk, bl)
        const flap = Math.sin(b.flap)
        for (const side of [-1, 1]) this.box(out, pos, yaw, [side * 0.3, flap * 0.12 * 1, 0.02], [0.42, 0.03, 0.2], BIRD_TILE, sk, bl)
      }
    for (const fi of this.fish) {
      const [sk, bl] = this.world.lightAt(Math.floor(fi.pos[0]), Math.floor(fi.pos[1]), Math.floor(fi.pos[2]))
      this.box(out, fi.pos, fi.yaw, [0, 0, 0], [0.1, 0.14, 0.32], FISH_TILE, sk, bl)
      this.box(out, fi.pos, fi.yaw, [Math.sin(fi.wig) * 0.04, 0, 0.21], [0.03, 0.14, 0.12], FISH_TILE, sk, bl)
    }
  }

  box(out, c, yaw, off, dims, tile, sk, bl) {
    const t = tileUV(tile)
    const cy = Math.cos(yaw), sy = Math.sin(yaw)
    for (const f of FACES)
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const q = f.corners[k]
        const lx = off[0] + (q.p[0] - 0.5) * dims[0], ly = off[1] + (q.p[1] - 0.5) * dims[1], lz = off[2] + (q.p[2] - 0.5) * dims[2]
        out.push(c[0] + lx * cy + lz * sy, c[1] + ly, c[2] - lx * sy + lz * cy, t.u0 + q.tu * t.du, t.v0 + q.tv * t.dv, f.light, sk, bl)
      }
  }
}
