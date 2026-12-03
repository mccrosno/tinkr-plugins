// Voxel Valley: small hopping creatures that wander the land.
import {
  CS, H, WATER, MOSS, SAND, SNOW, GLOWMOSS, MIREMOSS, MUD, ASH, BASALT, DESERT, TUNDRA, FOREST, MEADOW, GLOWCAP, BLOSSOMS,
  ASHLANDS, MIRE, solid, FACES, FLOATS, tileUV, SWEETBERRY, GLOWSHROOM, GOLDGRAIN, LILY, CHARWOOD, VENISON, FLUFF, REEDS,
} from './world.js'

export const SPECIES = [
  { name: 'Puffkin', hp: 6, drops: [[FLUFF, 1, 2]], food: SWEETBERRY, fur: 25, face: 26, biomes: [FOREST, MEADOW, BLOSSOMS], ground: [MOSS], size: 0.62, speed: 2.0, voice: 1 },
  { name: 'Glimmerkit', hp: 6, drops: [[FLUFF, 1, 1], [GLOWSHROOM, 0, 1]], food: GLOWSHROOM, fur: 43, face: 44, biomes: [GLOWCAP], ground: [GLOWMOSS], size: 0.5, speed: 2.6, voice: 1.2 },
  { name: 'Snowmote', hp: 6, drops: [[FLUFF, 1, 2]], food: SWEETBERRY, fur: 27, face: 28, biomes: [TUNDRA], ground: [SNOW], size: 0.52, speed: 2.4, voice: 1.35 },
  { name: 'Dunehopper', hp: 8, drops: [[VENISON, 1, 1]], food: GOLDGRAIN, fur: 29, face: 30, biomes: [DESERT], ground: [SAND], size: 0.58, speed: 2.8, voice: 0.8 },
  { name: 'Mirefrog', hp: 3, drops: [[REEDS, 1, 2]], food: LILY, model: 'frog', fur: 73, face: 74, biomes: [MIRE], ground: [MIREMOSS, MUD], size: 0.5, height: 0.36, speed: 2.4, hop: 6, voice: 1, call: 'croak' },
  { name: 'Cinderbeetle', hp: 10, drops: [[CHARWOOD, 1, 2]], food: CHARWOOD, model: 'beetle', fur: 75, face: 76, biomes: [ASHLANDS], ground: [ASH, BASALT], size: 0.55, height: 0.34, speed: 1.6, hop: 0, voice: 1, call: 'click' },
  { name: 'Lopehorn', hp: 12, drops: [[VENISON, 1, 3]], food: GOLDGRAIN, model: 'deer', fur: 77, face: 78, biomes: [FOREST, MEADOW, TUNDRA], ground: [MOSS, SNOW], size: 0.85, height: 1.3, speed: 3.1, hop: 0, flee: 7, voice: 0.7, call: 'snort', rare: 0.35 },
]

const MAX = 22
const PET_NAMES = ['Pip', 'Bramble', 'Moss', 'Tuft', 'Fig', 'Clover', 'Nib', 'Pebble', 'Sorrel', 'Wick', 'Biscuit', 'Juniper', 'Tansy', 'Burr']
/** How many helpings it takes to win one over. */
const FEEDS = 2

export class Creatures {
  constructor(world, sfx) {
    this.world = world
    this.sfx = sfx
    this.list = []
    this.spawnTimer = 1
  }

  clear() {
    this.list = []
  }

  // ---------- physics ----------

  blocked(c, pos) {
    const hw = c.sp.size * 0.45, h = c.sp.height ?? c.sp.size * 0.9
    const x0 = Math.floor(pos[0] - hw), x1 = Math.floor(pos[0] + hw - 1e-7)
    const y0 = Math.floor(pos[1]), y1 = Math.floor(pos[1] + h - 1e-7)
    const z0 = Math.floor(pos[2] - hw), z1 = Math.floor(pos[2] + hw - 1e-7)
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) if (solid(this.world.get(x, y, z))) return true
    return false
  }

  moveAxis(c, axis, amount) {
    const before = c.pos[axis]
    c.pos[axis] += amount
    if (!this.blocked(c, c.pos)) return false
    c.pos[axis] = before
    return true
  }

  // ---------- life ----------

  surfaceAt(x, z) {
    const w = this.world
    if (!w.getChunk(Math.floor(x / CS), Math.floor(z / CS))) return null
    for (let y = H - 2; y > 0; y--) {
      const id = w.get(x, y, z)
      if (id === WATER) return null
      if (solid(id)) return solid(w.get(x, y + 1, z)) || solid(w.get(x, y + 2, z)) ? null : { y: y + 1, ground: id }
    }
    return null
  }

  trySpawn(eye) {
    const ang = Math.random() * Math.PI * 2, dist = 14 + Math.random() * 26
    const x = Math.floor(eye[0] + Math.cos(ang) * dist), z = Math.floor(eye[2] + Math.sin(ang) * dist)
    const s = this.surfaceAt(x, z)
    if (!s) return
    const biome = this.world.biomeAt(x, z)
    // several kinds can share a land: pick one, the rarer ones less often
    const fits = SPECIES.filter((k) => k.biomes.includes(biome) && k.ground.includes(s.ground))
    if (!fits.length) return
    const total = fits.reduce((n, k) => n + (k.rare ?? 1), 0)
    let pickAt = Math.random() * total
    const sp = fits.find((k) => (pickAt -= k.rare ?? 1) <= 0) || fits[0]
    if (!sp) return
    const group = 1 + Math.floor(Math.random() * 3)
    for (let i = 0; i < group && this.list.length < MAX; i++) {
      const c = this.make(sp, [x + 0.5 + (Math.random() - 0.5) * 2, s.y, z + 0.5 + (Math.random() - 0.5) * 2])
      if (!this.blocked(c, c.pos)) this.list.push(c)
    }
  }

  /** The tamed companion, if there is one. */
  get pet() {
    return this.list.find((c) => c.tame) || null
  }

  /**
   * Offer food to a creature. Returns 'wrong' (not what it likes), 'fed' (it liked it, more to go),
   * or 'tamed'. A new companion replaces the old one, which goes back to the wild.
   */
  feed(c, id) {
    if (c.tame) { c.squash = 0.25; c.happy = 1.5; this.sfx.play('purr', c.sp.voice); return 'fed' }
    if (id !== c.sp.food) return 'wrong'
    c.fed = (c.fed || 0) + 1
    c.mode = 'look'
    c.timer = 3
    c.happy = 1.5
    c.squash = 0.25
    this.sfx.play('purr', c.sp.voice * c.pitch)
    if (c.fed < FEEDS) return 'fed'
    for (const o of this.list) if (o.tame) o.tame = null
    c.tame = { name: PET_NAMES[Math.floor(Math.random() * PET_NAMES.length)] }
    return 'tamed'
  }

  /** What to save about the companion. */
  petState() {
    const c = this.pet
    return c ? { sp: SPECIES.indexOf(c.sp), name: c.tame.name } : null
  }

  /** Brings a saved companion back beside the player, once the ground there has loaded. Returns true when done. */
  restorePet(state, feet) {
    const sp = SPECIES[state?.sp]
    if (!sp) return true
    const s = this.surfaceAt(Math.floor(feet[0] + 1.5), Math.floor(feet[2] + 1.5))
    if (!s) return false
    const c = this.make(sp, [Math.floor(feet[0] + 1.5) + 0.5, s.y, Math.floor(feet[2] + 1.5) + 0.5])
    c.tame = { name: String(state.name || 'Pip').slice(0, 20) }
    this.list.push(c)
    return true
  }

  make(sp, pos) {
    return {
      sp, pos, vel: [0, 0, 0], yaw: Math.random() * Math.PI * 2, dir: 0, mode: 'idle', timer: Math.random() * 2,
      onGround: false, hop: 0, squash: 0, blink: Math.random() * 4, pitch: 0.9 + Math.random() * 0.25, walk: 0,
      callIn: 3 + Math.random() * 8, happy: 0, hp: sp.hp ?? 4, flash: 0,
    }
  }

  /** A tame creature's mind: trot after you, or lead you to treasure it has smelled. */
  steerPet(c, eye, dist, dx, dz) {
    if (dist > 30 || Math.abs(c.pos[1] - eye[1]) > 14) {
      // fell far behind: catch up
      const s = this.surfaceAt(Math.floor(eye[0] - 1.5), Math.floor(eye[2] - 1.5))
      if (s && Math.abs(s.y - (eye[1] - 1.62)) < 4) { c.pos = [Math.floor(eye[0] - 1.5) + 0.5, s.y, Math.floor(eye[2] - 1.5) + 0.5]; c.vel = [0, 0, 0] }
      return
    }
    const goal = c.sniff && dist < 22 ? c.sniff : null
    if (goal) {
      const gx = goal[0] + 0.5 - c.pos[0], gz = goal[2] + 0.5 - c.pos[2]
      if (Math.hypot(gx, gz) > 1.6) { c.mode = 'walk'; c.dir = Math.atan2(-gx, -gz); c.timer = 0.4 }
      else { c.mode = 'look'; c.timer = 0.5; c.pointing = true }
      return
    }
    c.pointing = false
    if (dist > 3.5) { c.mode = 'walk'; c.dir = Math.atan2(dx, dz); c.timer = 0.4; c.hurry = dist > 7 }
    else if (c.mode === 'walk') { c.mode = 'look'; c.timer = 1 + Math.random() * 2 }
  }

  update(dt, eye, despawnDist) {
    this.spawnTimer -= dt
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.6
      if (this.list.length < MAX) this.trySpawn(eye)
    }
    const w = this.world
    for (const c of this.list) {
      const dx = c.pos[0] - eye[0], dz = c.pos[2] - eye[2]
      const dist = Math.hypot(dx, dz)
      c.far = !c.tame && (dist > despawnDist || c.pos[1] < -10)
      if (c.tame && c.pos[1] < -10) c.pos[1] = eye[1]
      // a companion left behind in ground that's no longer loaded still catches up with you
      if (c.tame && (dist > 30 || Math.abs(c.pos[1] - eye[1]) > 14)) this.steerPet(c, eye, dist, dx, dz)
      if (!w.getChunk(Math.floor(c.pos[0] / CS), Math.floor(c.pos[2] / CS))) continue
      c.happy = Math.max(0, (c.happy || 0) - dt)

      // decide what to do
      c.timer -= dt
      if (c.tame) this.steerPet(c, eye, dist, dx, dz)
      else if (dist < (c.sp.flee ?? 2.2) && !c.fed && c.mode !== 'flee' && Math.abs(c.pos[1] - (eye[1] - 1.6)) < 2) {
        c.mode = 'flee'; c.timer = 1.6; c.dir = Math.atan2(-dx, -dz) // facing away from the player
      }
      if (c.timer <= 0) {
        if (c.mode === 'walk' || c.mode === 'flee') { c.mode = 'idle'; c.timer = 1 + Math.random() * 3 }
        else if (dist < 9 && Math.random() < 0.35) { c.mode = 'look'; c.timer = 1.5 + Math.random() * 2 }
        else { c.mode = 'walk'; c.timer = 1.5 + Math.random() * 3; c.dir = Math.random() * Math.PI * 2 }
      }
      // turn towards where it's going, or to look at the player
      let want = c.yaw
      if (c.mode === 'walk' || c.mode === 'flee') want = c.dir
      else if (c.mode === 'look') want = Math.atan2(dx, dz)
      let diff = ((want - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI
      c.yaw += diff * Math.min(1, dt * 6)

      // move in little hops
      const moving = c.mode === 'walk' || c.mode === 'flee'
      const speed = moving ? c.sp.speed * (c.mode === 'flee' ? 1.9 : c.tame && c.hurry ? 1.7 : 1) : 0
      const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw)
      const inWater = w.get(Math.floor(c.pos[0]), Math.floor(c.pos[1] + 0.2), Math.floor(c.pos[2])) === WATER
      if (c.onGround || inWater) {
        c.vel[0] = fx * speed
        c.vel[2] = fz * speed
      }
      c.hop -= dt
      if (inWater) {
        c.vel[1] = Math.min(c.vel[1] + 18 * dt, 2)
      } else {
        c.vel[1] = Math.max(c.vel[1] - 22 * dt, -30)
        if (moving && c.onGround && c.hop <= 0 && c.sp.hop !== 0) { c.vel[1] = c.sp.hop ?? 4.6; c.hop = c.sp.hop > 5 ? 0.6 : 0.25 }
      }

      const wasGround = c.onGround
      c.onGround = false
      if (this.moveAxis(c, 0, c.vel[0] * dt) | this.moveAxis(c, 2, c.vel[2] * dt)) {
        // bumped into something: jump over it, or try another way
        if (wasGround) c.vel[1] = 7.2
        if (Math.random() < 0.02) c.dir += Math.PI / 2
      }
      if (this.moveAxis(c, 1, c.vel[1] * dt)) {
        if (c.vel[1] < 0) {
          c.onGround = true
          if (!wasGround && c.vel[1] < -4) c.squash = -0.25
          // settle on the block top
          c.pos[1] = Math.floor(c.pos[1] + 0.001)
          if (this.blocked(c, c.pos)) c.pos[1] += 1
        }
        c.vel[1] = 0
      }
      const target = c.onGround ? 0 : Math.max(-0.15, Math.min(0.2, c.vel[1] * 0.03))
      c.squash += (target - c.squash) * Math.min(1, dt * 10)
      c.blink -= dt
      c.walk += Math.hypot(c.vel[0], c.vel[2]) * dt * 3
      // frogs croak and beetles click now and then, when you're near enough to hear
      if (c.sp.call && c.sp.call !== 'snort' && dist < 18) {
        c.callIn -= dt
        if (c.callIn <= 0) { c.callIn = 4 + Math.random() * 9; this.sfx.play(c.sp.call, c.sp.voice * c.pitch, Math.max(0.15, 1 - dist / 18)) }
      }
      if (c.blink < -0.12) c.blink = 2 + Math.random() * 4
    }
    this.list = this.list.filter((c) => !c.far)
  }

  /** The nearest creature along a ray, within maxT. */
  hit(o, d, maxT) {
    let best = null
    for (const c of this.list) {
      const hw = c.sp.size * 0.5, h = c.sp.height ?? c.sp.size
      const lo = [c.pos[0] - hw, c.pos[1], c.pos[2] - hw], hi = [c.pos[0] + hw, c.pos[1] + h, c.pos[2] + hw]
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

  /** Hit a creature. Returns its drops when that brings it down, otherwise null (it runs). */
  hurt(c, from, dmg) {
    if (c.tame) { this.poke(c, from); return null }
    c.hp -= dmg
    c.flash = 0.2
    if (c.hp > 0) { this.poke(c, from); return null }
    this.list = this.list.filter((o) => o !== c)
    this.sfx.play('squeak', c.sp.voice * c.pitch * 0.7)
    const out = []
    for (const [id, lo, hi] of c.sp.drops || []) {
      const n = lo + Math.floor(Math.random() * (hi - lo + 1))
      if (n > 0) out.push([id, n])
    }
    return out
  }

  /** Startle a creature: it squeaks and bounds away from `from`. */
  poke(c, from) {
    if (c.tame) { c.squash = 0.25; c.vel[1] = 4; this.sfx.play(c.sp.call || 'squeak', c.sp.voice * c.pitch); return }
    c.mode = 'flee'
    c.timer = 2.5
    c.dir = Math.atan2(c.pos[0] - from[0], c.pos[2] - from[2]) + Math.PI
    c.vel[1] = 6.5
    c.squash = 0.25
    this.sfx.play(c.sp.call || 'squeak', c.sp.voice * c.pitch)
  }

  // ---------- drawing ----------

  /** Appends the creatures' triangles (FLOATS per vertex) to `out`, a plain array. */
  build(out) {
    for (const c of this.list) {
      const s = c.sp.size
      const [sk, bl] = this.world.lightAt(Math.floor(c.pos[0]), Math.floor(c.pos[1] + 0.3), Math.floor(c.pos[2]))
      const sy = 1 + c.squash, sxz = 1 - c.squash * 0.5
      const bodyH = s * 0.8 * sy, bodyW = s * sxz
      const faceTile = c.blink < 0 ? c.sp.fur : c.sp.face
      // a little heart over its head when it's pleased, or pointing out treasure
      if (c.happy > 0 || c.pointing) {
        const hy = (c.sp.height ?? s) + 0.45 + Math.sin(c.walk + performance.now() / 180) * 0.06
        // turned to face whoever's looking
        const toward = this.eye ? Math.atan2(this.eye[0] - c.pos[0], this.eye[2] - c.pos[2]) : c.yaw
        this.box(out, { pos: c.pos, yaw: toward }, [0, hy, 0], [0.32, 0.32, 0.01], 107, 107, 1, 1)
      }
      // a red ribbon marks your companion: round the neck of a Lopehorn, round the middle of the rest
      if (c.tame) {
        const m = c.sp.model
        if (m === 'deer') {
          const legH = s * 0.62, bodyH = s * 0.48
          this.box(out, c, [0, legH + bodyH / 2 + bodyH * 0.42, -s * 1.05 * 0.45], [s * 0.27, 0.09, s * 0.27], 108, 108, sk, bl)
        } else if (m === 'frog') this.box(out, c, [0, s * 0.38, 0], [s * 1.14, 0.08, s * 1.09], 108, 108, sk, bl)
        else if (m === 'beetle') this.box(out, c, [0, 0.06 + s * 0.27, 0.05], [s * 0.99, 0.08, s * 1.29], 108, 108, sk, bl)
        else this.box(out, c, [0, s * 0.8 * (1 + c.squash) * 0.6, 0], [s * (1 - c.squash * 0.5) + 0.03, 0.08, s * (1 - c.squash * 0.5) + 0.03], 108, 108, sk, bl)
      }
      if (c.sp.model === 'frog') { this.frog(out, c, s, sk, bl, faceTile); continue }
      if (c.sp.model === 'beetle') { this.beetle(out, c, s, sk, bl); continue }
      if (c.sp.model === 'deer') { this.deer(out, c, s, sk, bl, faceTile); continue }
      // body
      this.box(out, c, [0, bodyH / 2, 0], [bodyW, bodyH, bodyW], c.sp.fur, faceTile, sk, bl)
      // ears
      const earW = s * 0.16, earH = s * 0.32
      for (const side of [-1, 1])
        this.box(out, c, [side * bodyW * 0.28, bodyH + earH / 2 - 0.02, bodyW * 0.1], [earW, earH, earW], c.sp.fur, c.sp.fur, sk, bl)
      // tail
      this.box(out, c, [0, bodyH * 0.35, bodyW * 0.55], [s * 0.18, s * 0.18, s * 0.14], c.sp.fur, c.sp.fur, sk, bl)
    }
  }

  /** Wide and low, big eyes on top, folded back legs that kick out mid-hop. */
  frog(out, c, s, sk, bl, faceTile) {
    const fur = c.sp.fur
    const kick = c.onGround ? 0 : 0.18
    const sy = 1 + c.squash
    const bodyH = s * 0.55 * sy
    this.box(out, c, [0, bodyH / 2 + 0.02, 0], [s * 1.1, bodyH, s * 1.05], fur, faceTile, sk, bl)
    // eye bumps
    for (const side of [-1, 1]) this.box(out, c, [side * s * 0.3, bodyH + s * 0.08, -s * 0.35], [s * 0.3, s * 0.22, s * 0.28], fur, faceTile, sk, bl)
    // back legs
    for (const side of [-1, 1]) this.box(out, c, [side * s * 0.58, s * 0.12, s * 0.3 + kick], [s * 0.28, s * 0.24, s * 0.6 + kick], fur, fur, sk, bl)
  }

  /** A low shell on six little legs, with feelers. */
  beetle(out, c, s, sk, bl) {
    const shell = c.sp.fur
    const legY = 0.06, h = s * 0.5
    this.box(out, c, [0, legY + h / 2, 0.05], [s * 0.95, h, s * 1.25], shell, shell, sk, bl)
    this.box(out, c, [0, legY + h * 0.4, -s * 0.68], [s * 0.6, h * 0.7, s * 0.3], c.sp.face, c.sp.face, sk, bl)
    const step = Math.sin(c.walk * 2) * 0.05
    for (let i = -1; i <= 1; i++)
      for (const side of [-1, 1]) this.box(out, c, [side * s * 0.55, legY * 0.6, i * s * 0.4 + step * side * (i % 2 ? 1 : -1)], [s * 0.28, 0.05, 0.06], c.sp.face, c.sp.face, sk, bl)
    for (const side of [-1, 1]) this.box(out, c, [side * s * 0.18, legY + h * 0.75, -s * 0.95], [0.04, 0.04, s * 0.4], c.sp.face, c.sp.face, sk, bl)
  }

  /** Tall and slender: four legs that stride, a neck and head held high, branching antlers. */
  deer(out, c, s, sk, bl, faceTile) {
    const fur = c.sp.fur
    const legH = s * 0.62, bodyH = s * 0.48, bodyL = s * 1.05, bodyW = s * 0.48
    const stride = Math.sin(c.walk) * 0.18 * Math.min(1, Math.hypot(c.vel[0], c.vel[2]) / 2)
    const bodyY = legH + bodyH / 2
    this.box(out, c, [0, bodyY, 0], [bodyW, bodyH, bodyL], fur, fur, sk, bl)
    for (const [lx, lz, ph] of [[-1, -1, 1], [1, -1, -1], [-1, 1, -1], [1, 1, 1]])
      this.box(out, c, [lx * bodyW * 0.32, legH / 2, lz * bodyL * 0.38 + stride * ph], [s * 0.13, legH, s * 0.13], fur, fur, sk, bl)
    // neck and head
    this.box(out, c, [0, bodyY + bodyH * 0.55, -bodyL * 0.45], [s * 0.2, s * 0.42, s * 0.2], fur, fur, sk, bl)
    const headY = bodyY + bodyH * 0.55 + s * 0.28
    this.box(out, c, [0, headY, -bodyL * 0.58], [s * 0.3, s * 0.28, s * 0.36], fur, faceTile, sk, bl)
    // antlers: a beam each side with a tine
    for (const side of [-1, 1]) {
      this.box(out, c, [side * s * 0.14, headY + s * 0.24, -bodyL * 0.55], [0.05, s * 0.3, 0.05], 79, 79, sk, bl)
      this.box(out, c, [side * s * 0.22, headY + s * 0.4, -bodyL * 0.55], [s * 0.2, 0.05, 0.05], 79, 79, sk, bl)
      this.box(out, c, [side * s * 0.3, headY + s * 0.5, -bodyL * 0.6], [0.05, s * 0.2, 0.05], 79, 79, sk, bl)
    }
    this.box(out, c, [0, bodyY + bodyH * 0.2, bodyL * 0.52], [s * 0.12, s * 0.16, s * 0.08], 77, 77, sk, bl)
  }

  box(out, c, center, dims, tile, frontTile, sk, bl) {
    const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw)
    for (let fi = 0; fi < FACES.length; fi++) {
      const f = FACES[fi]
      const t = tileUV(fi === 5 ? frontTile : tile)
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const q = f.corners[k]
        const lx = center[0] + (q.p[0] - 0.5) * dims[0]
        const ly = center[1] + (q.p[1] - 0.5) * dims[1]
        const lz = center[2] + (q.p[2] - 0.5) * dims[2]
        // turn to face along yaw (forward is -z), then place in the world
        out.push(
          c.pos[0] + lx * cy + lz * sy, c.pos[1] + ly, c.pos[2] - lx * sy + lz * cy,
          t.u0 + q.tu * t.du, t.v0 + q.tv * t.dv, f.light * 0.95, sk, bl,
        )
      }
    }
    void FLOATS
  }
}
