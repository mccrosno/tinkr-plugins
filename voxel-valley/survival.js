// Voxel Valley: Survival mode — health, food, air, your bag, and the tools you hold.
import { cleanExtra, saveSlot } from './itemextra.js'
import {
  BLOCKS, AIR, MOSS, SOIL, STONE, CANOPY, NEEDLES, GLASS, CRYSTAL, LAMP, BLOSSOM, GLOWMOSS, MIREMOSS, PLANKS,
  STONE_TILES, SUNORE, SUNSTONE, GLOWSHROOM, GOURD, TINTED, CACHE, ICE, plant, GLOOMSILK, NEST, TOOL_IDS, ROD,
  COAL_ORE, COAL, HB,
} from './world.js'

/** The hotbar is the first 9 bag slots; the rest is the inventory above it. */
export const HOTBAR_SLOTS = 9
export const BAG_SLOTS = 36

/** How many of a thing fit in one slot. */
export const stackOf = (id) => (BLOCKS[id]?.tool ? 1 : 64)

/** The tool a block id is, if any: { kind, tier, uses }. */
export const toolOf = (id) => BLOCKS[id]?.tool || null

/** Which tool suits each kind of block. */
const SUITS = { hard: 'pick', glass: 'pick', wood: 'axe', soft: 'shovel', sand: 'shovel', snow: 'shovel', leaf: 'blade' }
/** Seconds to break by hand. */
const HAND = { hard: 5, glass: 0.5, wood: 2.6, soft: 0.8, sand: 0.75, snow: 0.5, leaf: 0.35, water: 0 }
/** How much faster each tier digs what it suits: hand, wood, stone, crystal, sunstone. */
const SPEED = [1, 4, 6, 9, 14]
/** The least pick tier that gets anything out of a block (0 = by hand). */
const NEED_TIER = { [CRYSTAL]: 2, [SUNORE]: 3, [NEST]: 1, [SUNSTONE]: 2 }

/** Seconds to break a block holding `tool` (null for bare hands). */
export function breakTime(id, tool) {
  if (plant(id)) return 0
  const B = BLOCKS[id]
  const sound = B.sound
  const base = id === CRYSTAL ? 7 : id === SUNORE ? 9 : id === NEST ? 6 : id === CACHE ? 0.8 : HAND[sound] ?? 0.9
  const suits = SUITS[sound] || 'pick'
  if (tool && tool.kind === suits) return base / SPEED[tool.tier]
  if (tool && tool.kind === 'blade' && sound === 'leaf') return 0.1
  return base
}

/** Whether breaking a block with this tool gives you anything: stone needs a pick, and ores a good enough one. */
export function canHarvest(id, tool) {
  const B = BLOCKS[id]
  const need = NEED_TIER[id] ?? (B.sound === 'hard' ? 1 : 0)
  if (!need) return true
  return !!tool && tool.kind === 'pick' && tool.tier >= need
}

/** How hard a swing lands with what you hold. */
export function damageOf(tool) {
  if (!tool) return 1
  const base = { blade: [0, 4, 5, 6, 8], axe: [0, 3, 4, 5, 7], pick: [0, 2, 3, 4, 5], shovel: [0, 2, 2, 3, 4] }[tool.kind]
  return base ? base[tool.tier] : 1
}

/** What digging a block gives you (AIR for nothing). Leaves sometimes give a sapling, and a bed gives a bed. */
export function dropOf(id) {
  if (BLOCKS[id].drop != null) return BLOCKS[id].drop
  if (id === MOSS || id === GLOWMOSS || id === MIREMOSS) return SOIL
  if (id === STONE) return 13 // rubble
  if (id === COAL_ORE) return COAL
  if (id === CANOPY || id === NEEDLES || id === BLOSSOM) return Math.random() < 0.12 ? 49 : AIR // 49: sapling
  if (id === GLASS || id === TINTED || id === ICE || id === CACHE || id === NEST) return AIR
  return id
}

/** What a treasure cache holds: a few rolls on this table (sometimes a tool). */
const LOOT = [
  [CRYSTAL, 1, 3, 5], [SUNORE, 1, 3, 4], [LAMP, 1, 2, 3], [PLANKS, 4, 8, 3], [GLOWSHROOM, 1, 3, 3],
  [49, 1, 2, 3], [SUNSTONE, 1, 1, 1], [TINTED, 2, 4, 2], [GOURD, 1, 2, 2], [STONE_TILES, 4, 8, 2], [GLOOMSILK, 1, 2, 2],
  [TOOL_IDS[2][0], 1, 1, 1], [TOOL_IDS[3][3], 1, 1, 0.5], [ROD, 1, 1, 1], [HB.RECIPE_SCROLL, 1, 1, 2],
]
export function rollLoot() {
  const total = LOOT.reduce((n, l) => n + l[3], 0)
  const out = []
  const rolls = 3 + Math.floor(Math.random() * 2)
  for (let i = 0; i < rolls; i++) {
    let p = Math.random() * total
    for (const [id, lo, hi, w] of LOOT) {
      if ((p -= w) > 0) continue
      out.push([id, lo + Math.floor(Math.random() * (hi - lo + 1))])
      break
    }
  }
  return out
}

const MAX_HEALTH = 20
const MAX_AIR = 10
export const MAX_FOOD = 20
/** How fast you get hungry: points of food per second at rest, and extra for effort. */
const HUNGER_REST = 1 / 45

export class Survival {
  constructor(root) {
    this.mode = 'creative'
    this.bag = Array.from({ length: BAG_SLOTS }, () => ({ id: AIR, count: 0 }))
    this.health = MAX_HEALTH
    this.air = MAX_AIR
    this.food = MAX_FOOD
    this.tiredness = 0 // builds up with effort; every 1 costs a point of food
    this.starveTick = 0
    this.calm = 0 // seconds since last hurt, for healing
    this.healTick = 0
    this.drownTick = 0
    this.spawnPoint = null // set by a cot
    this.el = document.createElement('div')
    this.el.className = 'vv-status'
    this.heartsEl = document.createElement('div')
    this.heartsEl.className = 'vv-hearts'
    this.airEl = document.createElement('div')
    this.airEl.className = 'vv-air'
    const row = document.createElement('div')
    row.className = 'vv-hrow'
    this.foodEl = document.createElement('div')
    this.foodEl.className = 'vv-foods'
    this.foodEl.title = 'Food'
    row.append(this.heartsEl, this.foodEl)
    this.el.append(this.airEl, row)
    this.hurtEl = document.createElement('div')
    this.hurtEl.className = 'vv-hurt'
    root.append(this.hurtEl, this.el)
    this.render()
  }

  get on() {
    return this.mode === 'survival'
  }

  state() {
    return { mode: this.mode, bag: this.bag.map(saveSlot), health: this.health, food: Math.round(this.food * 10) / 10, spawn: this.spawnPoint }
  }

  /** The atlas (kept for drawing icons). */
  setAtlas(atlas) {
    this.atlas = atlas
    this.lastKey = null
    this.render()
  }

  restore(s) {
    if (!s) return
    this.mode = s.mode === 'survival' ? 'survival' : 'creative'
    if (Array.isArray(s.bag))
      this.bag = Array.from({ length: BAG_SLOTS }, (_, i) => {
        const [id, count, wear, extra] = Array.isArray(s.bag[i]) ? s.bag[i] : [AIR, 0]
        if (!(Number.isInteger(id) && BLOCKS[id] && count > 0)) return { id: AIR, count: 0, wear: 0 }
        const n = Math.min(stackOf(id), count | 0)
        const keep = n === 1 && BLOCKS[id].tool ? cleanExtra(extra) : null
        return { id, count: n, wear: wear > 0 ? wear | 0 : 0, ...(keep ? { extra: keep } : {}) }
      })
    this.health = Math.max(1, Math.min(MAX_HEALTH, +s.health || MAX_HEALTH))
    this.food = Number.isFinite(+s.food) && s.food != null ? Math.max(0, Math.min(MAX_FOOD, +s.food)) : MAX_FOOD
    // saves from before tools were things you carry: hand over the pick, blade and rod you had
    if (s.pick > 0) this.add(TOOL_IDS[Math.min(4, s.pick + 1)][0])
    if (s.blade > 0) this.add(TOOL_IDS[Math.min(4, s.blade + 1)][3])
    if (s.rod) this.add(ROD)
    this.spawnPoint = Array.isArray(s.spawn) && s.spawn.length === 3 && s.spawn.every(Number.isFinite) ? s.spawn : null
    // these aren't saved: don't carry them over from the world you just left
    this.air = MAX_AIR
    this.tiredness = 0
    this.calm = 0
    this.lastKey = null
    this.render()
  }

  setMode(mode) {
    this.mode = mode
    this.render()
  }

  /** Puts a block in the bag; false if it's full. */
  add(id, wear = 0, extra = null) {
    if (id === AIR) return true
    const max = stackOf(id)
    const slot = (max > 1 && this.bag.find((s) => s.id === id && s.count < max)) || this.bag.find((s) => s.count === 0)
    if (!slot) return false
    if (!slot.count) { slot.wear = wear; if (extra && BLOCKS[id].tool) slot.extra = cleanExtra(extra); else delete slot.extra }
    slot.id = id
    slot.count++
    return true
  }

  /** Wears the tool in a slot by `n` uses. Returns true when that breaks it. */
  wearOut(i, n = 1) {
    const s = this.bag[i], t = toolOf(s?.id)
    if (!t || !this.on) return false
    if (s.extra?.charms?.includes('sturdy') && Math.random() < 0.5) return false
    s.wear = (s.wear || 0) + n
    if (s.wear < t.uses) return false
    s.id = AIR
    s.count = 0
    s.wear = 0
    delete s.extra
    return true
  }

  /** Whether at least one more of a block fits in the bag. */
  hasRoom(id) {
    return this.bag.some((s) => s.count === 0 || (s.id === id && s.count < stackOf(id)))
  }

  /** Adds up to `n` of a block; returns how many fitted. */
  addN(id, n) {
    let k = 0
    while (k < n && this.add(id)) k++
    return k
  }

  /** Whether a charm item (a ring or amulet, see blocks.js) is anywhere in the bag: it works while you carry it. */
  charmed(name) {
    return this.bag.some((s) => s.count && BLOCKS[s.id]?.charm === name)
  }

  /** Effort makes you hungry: sprinting, jumping, digging, fighting. */
  exert(amount) {
    if (!this.on) return
    this.tiredness += amount * (this.charmed('hunger') ? 0.6 : 1) * (this.rested > 0 ? 0.8 : 1)
    while (this.tiredness >= 1) { this.tiredness -= 1; this.food = Math.max(0, this.food - 1) }
  }

  /** Eating fills you up. */
  feed(points) {
    this.food = Math.min(MAX_FOOD, this.food + points)
    this.lastKey = null
    this.render()
  }

  get hungry() {
    return this.food < MAX_FOOD
  }

  /** Too hungry to sprint. */
  get faint() {
    return this.food <= 6
  }

  /** How many of a block are in the bag, across all slots. */
  count(id) {
    return this.bag.reduce((n, s) => n + (s.id === id ? s.count : 0), 0)
  }

  remove(id, n) {
    let left = n
    for (const s of this.bag) {
      if (s.id !== id || !left) continue
      const k = Math.min(left, s.count)
      s.count -= k
      left -= k
      if (!s.count) s.id = AIR
    }
  }

  take(i) {
    const s = this.bag[i]
    if (!s || s.count <= 0) return false
    s.count--
    if (!s.count) s.id = AIR
    return true
  }

  hurt(n) {
    if (!this.on || n <= 0) return
    this.health = Math.max(0, this.health - n)
    this.calm = 0
    this.hurtEl.classList.remove('vv-flash')
    void this.hurtEl.offsetWidth
    this.hurtEl.classList.add('vv-flash')
    this.render()
  }

  /** Returns true when health has run out. */
  tick(dt, headUnderwater) {
    if (!this.on) return false
    if (headUnderwater) {
      this.air = Math.max(0, this.air - dt * (this.charmed('breath') ? 0.5 : 1))
      if (this.air <= 0) {
        this.drownTick -= dt
        if (this.drownTick <= 0) { this.drownTick = 1; this.hurt(2) }
      }
    } else {
      this.air = Math.min(MAX_AIR, this.air + dt * 4)
      this.drownTick = 0
    }
    this.calm += dt
    this.exert(HUNGER_REST * dt)
    // you heal only when well fed, and healing uses up food
    if (this.calm > 4 && this.health < MAX_HEALTH && this.food >= (this.charmed('mending') ? 9 : 14)) {
      this.healTick -= dt
      if (this.healTick <= 0) { this.healTick = 2.5; this.health++; this.exert(0.6) }
    }
    // starving: it hurts, down to half a heart (it won't kill you on its own)
    if (this.food <= 0 && this.health > 1) {
      this.starveTick -= dt
      if (this.starveTick <= 0) { this.starveTick = 4; this.hurt(1) }
    }
    this.render()
    return this.health <= 0
  }

  heal(n) {
    this.health = Math.min(MAX_HEALTH, this.health + n)
    this.render()
  }

  get hurtAtAll() {
    return this.health < MAX_HEALTH
  }

  revive() {
    this.health = MAX_HEALTH
    this.air = MAX_AIR
    this.food = Math.max(this.food, 14)
    this.calm = 0
    this.render()
  }

  render() {
    this.el.hidden = !this.on
    if (!this.on) return
    const key = `${this.health}|${Math.ceil(this.air)}|${Math.ceil(this.food)}`
    if (key === this.lastKey) return
    this.lastKey = key
    this.heartsEl.replaceChildren(
      ...Array.from({ length: MAX_HEALTH / 2 }, (_, i) => {
        const s = document.createElement('span')
        const v = this.health - i * 2
        s.className = 'vv-heart ' + (v >= 2 ? 'vv-full' : v === 1 ? 'vv-half' : 'vv-empty')
        return s
      }),
    )
    this.foodEl.replaceChildren(
      ...Array.from({ length: MAX_FOOD / 2 }, (_, i) => {
        const s = document.createElement('span')
        const v = Math.ceil(this.food) - (MAX_FOOD / 2 - 1 - i) * 2 // fills from the right
        s.className = 'vv-food ' + (v >= 2 ? 'vv-full' : v === 1 ? 'vv-half' : 'vv-empty')
        return s
      }),
    )
    this.foodEl.classList.toggle('vv-low', this.food <= 6)
    const showAir = this.air < MAX_AIR
    this.airEl.replaceChildren(
      ...(showAir
        ? Array.from({ length: MAX_AIR }, (_, i) => {
            const s = document.createElement('span')
            s.className = 'vv-bubble' + (i < Math.ceil(this.air) ? '' : ' vv-gone')
            return s
          })
        : []),
    )
  }
}
