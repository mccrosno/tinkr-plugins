// Voxel Valley: the Valley folk — villagers who wander their village, chat, trade and ask for help.
import {
  solid, hash, FACES, tileUV, GOLDGRAIN, SUNSTONE, GOURD, SAPLING, SWEETBERRY, STONE, CRYSTAL, CLAY, MOSSY_BRICK,
  SUNORE, LAMP, GLOWSHROOM, GLOWGOURD, REEDS, LILY, PALE, GRASS, STONE_TILES, BRICK, BASALT, TINTED, TIMBER, CHARWOOD,
  TROUT, GLOOMSILK, BLOCKS, HB,
} from './world.js'

const NAMES = ['Bram', 'Elsi', 'Tovin', 'Maren', 'Oda', 'Fen', 'Ilsa', 'Rook', 'Wynn', 'Pell', 'Hazel', 'Corin', 'Nessa', 'Dag', 'Lio', 'Sabe', 'Tamsin', 'Garr', 'Willa', 'Quill']

/** What each kind of villager trades (give → get) and asks for. */
export const PROFESSIONS = {
  farmer: {
    title: 'Farmer', robe: 82, hat: true,
    trades: [{ give: [[GOLDGRAIN, 8]], get: [SUNSTONE, 1] }, { give: [[GOURD, 3]], get: [SAPLING, 3] }, { give: [[SWEETBERRY, 4]], get: [GOLDGRAIN, 6] }],
    teaches: [{ id: HB.WATERWHEEL, give: [[GOLDGRAIN, 6]] }],
    wants: [GOLDGRAIN, GOURD, SWEETBERRY, SAPLING],
    lines: ['Fine weather for the grain, isn\'t it?', 'The Lopehorns keep nibbling my gourds.', 'Bring me something from the fields and I\'ll make it worth your while.',
      'Feed a Puffkin two sweetberries and it\'ll follow you anywhere. Good nose for treasure, too.', 'Lopehorns are mad for goldgrain. Dunehoppers too.'],
  },
  mason: {
    title: 'Mason', robe: 83,
    trades: [{ give: [[STONE, 10]], get: [CRYSTAL, 1] }, { give: [[CLAY, 6]], get: [MOSSY_BRICK, 4] }, { give: [[SUNORE, 4]], get: [SUNSTONE, 2] }],
    teaches: [{ id: HB.STATUE, give: [[STONE, 8]] }, { id: HB.FOUNTAIN, give: [[CRYSTAL, 1]] }],
    wants: [STONE_TILES, BRICK, BASALT, STONE],
    lines: ['Good stone is the bones of a good home.', 'They say a forge burns in the Ashlands, and something guards it.', 'Mind the cairns up north: the old folk sealed their treasures in them.',
      'There are old delvings under the hills, with a stone arch over the stair down. Something nests in them now.', 'A blade of plain rubble will do for a start. A crystal one is far better.'],
  },
  lampwright: {
    title: 'Lampwright', robe: 84,
    trades: [{ give: [[CRYSTAL, 2]], get: [LAMP, 3] }, { give: [[GLOWSHROOM, 3]], get: [GLOWGOURD, 1] }, { give: [[SUNSTONE, 1]], get: [LAMP, 4] }, { give: [[GLOOMSILK, 4]], get: [SUNSTONE, 1] }],
    teaches: [{ id: HB.CHANDELIER, give: [[CRYSTAL, 2]] }, { id: HB.MUSICBOX, give: [[GLOOMSILK, 3]] }],
    wants: [GLOWSHROOM, CRYSTAL, GOURD, TINTED, GLOOMSILK],
    lines: ['Wisps can\'t abide lamplight, you know. Keep your home lit.', 'Glowshrooms grow deep in the caves. Mind your step down there.', 'Every village needs a lamp at the well.',
      'Gloomcrawlers shun the light. Bring lamps when you go below.', 'When a crawler rears up and hisses, strike it first and it loses its nerve.'],
  },
  forager: {
    title: 'Forager', robe: 82,
    trades: [{ give: [[TROUT, 3]], get: [CRYSTAL, 1] }, { give: [[REEDS, 6]], get: [LILY, 4] }, { give: [[PALE, 4]], get: [CRYSTAL, 1] }, { give: [[GRASS, 6]], get: [SWEETBERRY, 3] }],
    teaches: [{ id: HB.ALCHEMY, give: [[SWEETBERRY, 6]] }],
    wants: [REEDS, PALE, TIMBER, SWEETBERRY, CHARWOOD, TROUT],
    lines: ['The Mirelands hum with frogs after dark.', 'Sweetberries are best fresh off the bush.', 'I saw skylarks circling over the meadow this morning.',
      'Got a rod? Sticks and reeds make one. Press R to cast.', 'Glowfins only bite after dark. Wait for the real plunge, not the nibbles.', 'Mirefrogs will eat lily pads right out of your hand.'],
  },
}
const PROF_ORDER = ['farmer', 'mason', 'lampwright', 'forager']
const HEIGHT = 1.75, HALF = 0.28

export class Folk {
  constructor(world, sfx) {
    this.world = world
    this.sfx = sfx
    this.list = []
    this.villages = new Set() // village keys that have their folk out
    this.state = {} // per villager: { quest: { want, n }, done }
    this.wait = 0
  }

  clear() {
    this.list = []
    this.villages.clear()
  }

  restore(s) {
    // keep only entries shaped like our own, so a damaged or imported save can't break a chat
    const ok = (v) => v && typeof v === 'object' && !Array.isArray(v) &&
      (!v.quest || (Number.isInteger(v.quest.want) && !!BLOCKS[v.quest.want] && Number.isFinite(v.quest.n)))
    this.state = s && typeof s === 'object' ? Object.fromEntries(Object.entries(s).filter(([, v]) => ok(v))) : {}
  }

  /** The villager's current request, made up the first time it's asked for. */
  quest(v) {
    const st = (this.state[v.id] = this.state[v.id] || { done: 0 })
    if (!st.quest) {
      const prof = PROFESSIONS[v.prof]
      const want = prof.wants[Math.floor(Math.random() * prof.wants.length)]
      st.quest = { want, n: 4 + Math.floor(Math.random() * 3) * 2 + Math.min(st.done, 4) * 2 }
    }
    return st.quest
  }

  /** Marks a request done, so a new one comes next time. */
  finishQuest(v) {
    const st = this.state[v.id]
    st.done = (st.done || 0) + 1
    st.quest = null
  }

  /** A visitor comes to a homestead: stands about near it for a few minutes, and has something to say (and maybe give). */
  visit({ x, y, z, name, prof, comment, gift }) {
    this.list = this.list.filter((v) => !v.visitor)
    this.list.push({
      id: `visitor#${name}`, village: 'home', center: [x + 0.5, z + 0.5], prof, name, pos: [x + 2.5, y + 1.2, z + 0.5], vel: [0, 0, 0], yaw: 0,
      target: null, timer: 0, walk: 0, onGround: false, greeted: 0, visitor: { comment, gift, left: 240 },
    })
  }

  update(dt, { eye, night, sites }) {
    // bring out the folk of villages you come near
    this.wait -= dt
    if (this.wait <= 0) {
      this.wait = 1
      for (const s of sites) {
        if (s.kind !== 'village') continue
        const key = `${s.x},${s.z}`
        if (this.villages.has(key) || Math.hypot(s.x - eye[0], s.z - eye[2]) > 70) continue
        this.villages.add(key)
        for (let i = 0; i < 4; i++) {
          const r = hash(s.x, s.z, i, 1702)
          const prof = PROF_ORDER[i]
          // they start out along the path south of the well
          const px = s.x + 0.5 + (r - 0.5) * 12, pz = s.z + 2.5
          this.list.push({
            id: `${key}#${i}`, village: key, center: [s.x + 0.5, s.z + 3.5], prof,
            name: NAMES[Math.floor(hash(s.x, s.z, i, 1704) * NAMES.length)],
            pos: [px, this.world.heightAt(Math.floor(px), Math.floor(pz)) + 1.2, pz], vel: [0, 0, 0], yaw: r * 6.28,
            target: null, timer: r * 3, walk: 0, onGround: false, greeted: 0,
          })
        }
      }
    }
    for (const v of this.list) {
      const dx = eye[0] - v.pos[0], dz = eye[2] - v.pos[2]
      const dist = Math.hypot(dx, dz)
      if (dist > 120) v.gone = true
      if (v.visitor && (v.visitor.left -= dt) <= 0) v.gone = true
      if (!this.world.getChunk(Math.floor(v.pos[0] / 16), Math.floor(v.pos[2] / 16))) continue
      v.timer -= dt
      v.greeted -= dt
      let speed = 0
      if (dist < 3.5) {
        // stop and face whoever's come to visit
        v.target = null
        v.yaw = turn(v.yaw, Math.atan2(-dx, -dz), dt * 6)
      } else {
        if (!v.target && v.timer <= 0) {
          const range = night ? 4 : 11
          v.target = [v.center[0] + (Math.random() - 0.5) * range * 2, v.center[1] + (Math.random() - 0.5) * range * 2]
        }
        if (v.target) {
          const tx = v.target[0] - v.pos[0], tz = v.target[1] - v.pos[2]
          if (Math.hypot(tx, tz) < 0.6) { v.target = null; v.timer = 2 + Math.random() * 5 }
          else { v.yaw = turn(v.yaw, Math.atan2(-tx, -tz), dt * 5); speed = night ? 0.9 : 1.3 }
        }
      }
      v.vel[0] = -Math.sin(v.yaw) * speed
      v.vel[2] = -Math.cos(v.yaw) * speed
      v.vel[1] = Math.max(v.vel[1] - 24 * dt, -30)
      v.walk += speed * dt * 4
      const wasGround = v.onGround
      v.onGround = false
      for (const a of [0, 2]) {
        const before = v.pos[a]
        v.pos[a] += v.vel[a] * dt
        if (this.blocked(v.pos)) {
          // step up a single block, but never climb walls
          const ahead = [...v.pos]
          ahead[1] = Math.floor(v.pos[1]) + 1.01
          const canStep = !this.blocked(ahead)
          v.pos[a] = before
          if (wasGround && canStep) v.vel[1] = 7
          else if (v.target && Math.random() < 0.05) v.target = null
        }
      }
      const by = v.pos[1]
      v.pos[1] += v.vel[1] * dt
      if (this.blocked(v.pos)) {
        if (v.vel[1] < 0) { v.onGround = true; v.pos[1] = Math.floor(by + 0.001); if (this.blocked(v.pos)) v.pos[1] = by }
        else v.pos[1] = by
        v.vel[1] = 0
      }
      if (v.pos[1] < -10) v.gone = true
    }
    const before = this.list.length
    this.list = this.list.filter((v) => !v.gone)
    if (this.list.length !== before) for (const key of [...this.villages]) if (!this.list.some((v) => v.village === key)) this.villages.delete(key)
  }

  blocked(pos) {
    for (let y = Math.floor(pos[1]); y <= Math.floor(pos[1] + HEIGHT - 1e-6); y++)
      for (let z = Math.floor(pos[2] - HALF); z <= Math.floor(pos[2] + HALF - 1e-6); z++)
        for (let x = Math.floor(pos[0] - HALF); x <= Math.floor(pos[0] + HALF - 1e-6); x++) if (solid(this.world.get(x, y, z))) return true
    return false
  }

  /** Someone close by to greet (once in a while), for a passing hello. */
  greeter(eye) {
    for (const v of this.list) {
      if (v.greeted > 0) continue
      if (Math.hypot(eye[0] - v.pos[0], eye[2] - v.pos[2]) < 4) { v.greeted = 40; return v }
    }
    return null
  }

  hit(o, d, maxT) {
    let best = null
    for (const v of this.list) {
      const lo = [v.pos[0] - 0.35, v.pos[1], v.pos[2] - 0.35], hi = [v.pos[0] + 0.35, v.pos[1] + HEIGHT + 0.1, v.pos[2] + 0.35]
      let t0 = 0, t1 = maxT
      for (let i = 0; i < 3; i++) {
        if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) { t0 = Infinity; break } continue }
        let a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i]
        if (a > b) [a, b] = [b, a]
        t0 = Math.max(t0, a)
        t1 = Math.min(t1, b)
      }
      if (t0 <= t1 && (!best || t0 < best.t)) best = { v, t: t0 }
    }
    return best
  }

  build(out) {
    for (const v of this.list) {
      const prof = PROFESSIONS[v.prof]
      const [sk, bl] = this.world.lightAt(Math.floor(v.pos[0]), Math.floor(v.pos[1] + 1), Math.floor(v.pos[2]))
      const swing = Math.sin(v.walk) * 0.12
      const B = (c, d, tile, front = tile, top = tile) => box(out, v.pos, v.yaw, c, d, tile, front, top, sk, bl)
      // legs, body, arms, head
      B([-0.12, 0.38, swing], [0.2, 0.76, 0.22], 94)
      B([0.12, 0.38, -swing], [0.2, 0.76, 0.22], 94)
      B([0, 1.08, 0], [0.56, 0.68, 0.32], prof.robe)
      B([-0.37, 1.08, -swing * 0.8], [0.17, 0.62, 0.18], prof.robe)
      B([0.37, 1.08, swing * 0.8], [0.17, 0.62, 0.18], prof.robe)
      B([0, 1.62, 0], [0.42, 0.42, 0.42], 94, 85, 94)
      if (prof.hat) {
        B([0, 1.86, 0], [0.7, 0.06, 0.7], 86)
        B([0, 1.94, 0], [0.36, 0.14, 0.36], 86)
      }
    }
  }
}

function turn(from, to, k) {
  const diff = ((to - from + Math.PI * 3) % (Math.PI * 2)) - Math.PI
  return from + diff * Math.min(1, k)
}

/** A box turned to `yaw` (front faces -z): `front` on the face, `top` on top, `tile` elsewhere. */
function box(out, c, yaw, center, dims, tile, front, top, sk, bl) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw)
  for (let fi = 0; fi < FACES.length; fi++) {
    const f = FACES[fi]
    const t = tileUV(fi === 5 ? front : fi === 2 ? top : tile)
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const q = f.corners[k]
      const lx = center[0] + (q.p[0] - 0.5) * dims[0], ly = center[1] + (q.p[1] - 0.5) * dims[1], lz = center[2] + (q.p[2] - 0.5) * dims[2]
      out.push(c[0] + lx * cy + lz * sy, c[1] + ly, c[2] - lx * sy + lz * cy, t.u0 + q.tu * t.du, t.v0 + q.tv * t.dv, f.light, sk, bl)
    }
  }
}
