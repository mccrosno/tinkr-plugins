// Voxel Valley: workstations. Each one turns what you put in its input slots into what comes out of its last
// slot: at once (the loom, grindstone) or after a while (the oven, the barrel). Nothing here draws or reads the
// game: containers.js keeps one of these per block, inventory.js shows it and game.js ticks it.
import {
  AIR, HB, PLANKS, PALE_PLANKS, STONE, RUBBLE, CRYSTAL, SUNSTONE, EMBERHEART, STICK, GLASS, BRICK, SAND, COAL, TORCH,
  FLUFF, GLOOMSILK, GOLDGRAIN, SWEETBERRY, GOURD, GLOWSHROOM, VENISON, ROAST, TROUT, EEL, GLOWFIN, GRILLED, REEDS,
  ROPE, RUG_CREAM, WOOL_IDS, STAINED_IDS, CLAY_TILE_IDS, PLASTER_IDS, DYE_IDS, GLOWGOURD,
} from './world.js'
import { stackOf, toolOf } from './survival.js'
import { cleanExtra, CHARMS_MAX } from './itemextra.js'

const FISH = [TROUT, EEL, GLOWFIN]
const PLANK_KINDS = [PLANKS, PALE_PLANKS, HB.MUSHROOM_PLANKS, HB.MIRE_PLANKS]
const r = (time, needs, out) => ({ time, needs: needs.map(([ids, n]) => [Array.isArray(ids) ? ids : [ids], n]), out })

/** What an anvil sets into a tool for each gem: the charm's name. */
export const GEM_CHARMS = { [CRYSTAL]: 'swift', [SUNSTONE]: 'keen', [EMBERHEART]: 'sturdy' }
/** What the charms do, for the tooltips. */
export const CHARM_TEXT = { swift: 'digs faster', keen: 'hits harder', sturdy: 'wears slower' }
/** What each tier of tool is mended with. */
const MENDS = [[], PLANK_KINDS, [STONE, RUBBLE], [CRYSTAL], [SUNSTONE]]

/** Station kinds by name. `ins` is how many input slots (the output is the slot after them). */
export const STATIONS = {
  anvil: { block: HB.ANVIL, name: 'Anvil', ins: 2, custom: 'anvil', hint: 'A tool on the left, then what mends it (planks, stone, crystal or sunstone to match the tool) or a gem to set a charm in it' },
  loom: {
    block: HB.LOOM, name: 'Loom', ins: 2, hint: 'Fluff, silk or reeds woven into rugs, curtains, banners and rope',
    recipes: [r(0, [[FLUFF, 2], [STICK, 1]], [HB.BANNER, 2]), r(0, [[FLUFF, 2], [GLOOMSILK, 1]], [HB.CURTAIN, 2]), r(0, [[FLUFF, 2]], [RUG_CREAM, 2]),
      r(0, [[GLOOMSILK, 3]], [ROPE, 4]), r(0, [[REEDS, 3]], [ROPE, 3])],
  },
  dyepot: { block: HB.DYE_POT, name: 'Dye pot', ins: 2, custom: 'dye', hint: 'Wool, stained glass, clay tile or plaster on the left, a dye on the right: the whole stack changes colour' },
  pot: {
    block: HB.COOKING_POT, name: 'Cooking pot', ins: 3, hint: 'Meat or fish with a gourd makes a hearty stew',
    recipes: [r(8, [[[VENISON, ROAST], 1], [GOURD, 1]], [HB.STEW, 1]), r(8, [[FISH, 1], [GOURD, 1]], [HB.STEW, 1]), r(8, [[[VENISON, ROAST], 1], [[GOURD, GLOWGOURD], 1], [GLOWSHROOM, 1]], [HB.STEW, 2])],
  },
  oven: {
    block: HB.OVEN, name: 'Oven', ins: 2, hint: 'Bakes bread from flour, and roasts meat and fish without fuel',
    recipes: [r(10, [[HB.FLOUR, 2]], [HB.BREAD, 2]), r(6, [[VENISON, 1]], [ROAST, 1]), r(6, [[[TROUT, EEL], 1]], [GRILLED, 1])],
  },
  rack: {
    block: HB.DRYING_RACK, name: 'Drying rack', ins: 1, hint: 'Hang fish or meat to dry; it takes a while but keeps',
    recipes: [r(20, [[FISH, 1]], [HB.DRIED_FISH, 1]), r(20, [[VENISON, 1]], [HB.JERKY, 1])],
  },
  alchemy: {
    block: HB.ALCHEMY, name: 'Alchemy table', ins: 3, hint: 'Glass makes bottles; a bottle with berries and mushrooms or grain makes a draught',
    recipes: [r(0, [[GLASS, 1]], [HB.BOTTLE, 3]), r(5, [[HB.BOTTLE, 1], [SWEETBERRY, 2], [GLOWSHROOM, 1]], [HB.POTION_HEAL, 1]), r(5, [[HB.BOTTLE, 1], [GOLDGRAIN, 2], [SWEETBERRY, 1]], [HB.POTION_TONIC, 1])],
  },
  grindstone: {
    block: HB.GRINDSTONE, name: 'Grindstone', ins: 1, salvage: true, hint: 'Grinds rubble to sand, and stone and brick to rubble. Put an old tool in to take it apart for its head',
    recipes: [r(0, [[RUBBLE, 1]], [SAND, 2]), r(0, [[STONE, 1]], [RUBBLE, 2]), r(0, [[BRICK, 1]], [RUBBLE, 2])],
  },
  millstone: { block: HB.MILLSTONE, name: 'Millstone', ins: 1, hint: 'Grinds goldgrain into flour', recipes: [r(3, [[GOLDGRAIN, 1]], [HB.FLOUR, 2])] },
  jeweller: {
    block: HB.JEWELLER, name: "Jeweller's bench", ins: 2, hint: 'A gem and some silk make a charm to carry: it works while it is in your bag',
    recipes: [r(3, [[CRYSTAL, 1], [GLOOMSILK, 1]], [HB.RING_CRYSTAL, 1]), r(3, [[SUNSTONE, 1], [GLOOMSILK, 1]], [HB.AMULET_SUN, 1]), r(3, [[EMBERHEART, 1], [GLOOMSILK, 1]], [HB.AMULET_EMBER, 1])],
  },
  tinker: {
    block: HB.TINKER, name: "Tinker's bench", ins: 3, hint: 'Gadgets and machines: a compass, a music box, a clock, a waterwheel, a weather vane',
    recipes: [r(4, [[CRYSTAL, 1], [STICK, 1], [GLOOMSILK, 1]], [HB.COMPASS, 1]), r(0, [[COAL, 1], [STICK, 2]], [TORCH, 8]),
      r(8, [[PLANK_KINDS, 2], [CRYSTAL, 1], [STICK, 2]], [HB.MUSICBOX, 1]), r(8, [[PLANK_KINDS, 3], [CRYSTAL, 1]], [HB.CLOCK, 1]),
      r(10, [[PLANK_KINDS, 3], [STICK, 3]], [HB.WATERWHEEL, 1]), r(4, [[PLANK_KINDS, 1], [STICK, 3]], [HB.VANE, 1])],
  },
  barrel: {
    block: HB.BARREL, name: 'Barrel', ins: 2, hint: 'Leave berries, gourds and reeds to turn into cider, cheese and pickles (it takes a while)',
    recipes: [r(30, [[SWEETBERRY, 3]], [HB.CIDER, 2]), r(30, [[GOURD, 2]], [HB.CHEESE, 1]), r(30, [[GOURD, 1], [REEDS, 1]], [HB.PICKLES, 2])],
  },
}
export const STATION_OF_BLOCK = Object.fromEntries(Object.entries(STATIONS).map(([k, s]) => [s.block, k]))

const isEmpty = (s) => !s || !s.count || s.id === AIR

/** The slot holding the output of a station. */
export const outSlot = (kind) => STATIONS[kind].ins

/** Whether the output slot can take `out` ({ id, count, wear?, extra? }). */
function fits(slot, out) {
  if (isEmpty(slot)) return true
  if (slot.id !== out.id || slot.extra || out.extra || out.wear || slot.wear) return false
  return slot.count + out.count <= stackOf(out.id)
}

function anvil(c, st) {
  const [tool, mat] = c.slots
  if (isEmpty(tool) || isEmpty(mat) || tool.count !== 1) return null
  const t = toolOf(tool.id)
  if (!t) return null
  if ((tool.wear || 0) > 0 && MENDS[t.tier || 1]?.includes(mat.id)) return { take: [[0, 1], [1, 1]], out: { id: tool.id, count: 1, wear: 0, ...(tool.extra ? { extra: tool.extra } : {}) }, time: 0 }
  const charm = GEM_CHARMS[mat.id]
  const have = tool.extra?.charms || []
  if (!charm || have.includes(charm) || have.length >= CHARMS_MAX) return null
  const extra = cleanExtra({ ...tool.extra, charms: [...have, charm] })
  return { take: [[0, 1], [1, 1]], out: { id: tool.id, count: 1, wear: tool.wear || 0, extra }, time: 0 }
}

function dye(c, st) {
  const [block, d] = c.slots
  if (isEmpty(block) || isEmpty(d)) return null
  const colour = DYE_IDS.indexOf(d.id)
  if (colour < 0) return null
  const family = [WOOL_IDS, STAINED_IDS, CLAY_TILE_IDS, PLASTER_IDS].find((f) => f.includes(block.id))
  if (!family || family[colour] === block.id) return null
  const out = c.slots[st.ins]
  const room = isEmpty(out) ? stackOf(family[colour]) : out.id === family[colour] && !out.extra ? stackOf(out.id) - out.count : 0
  const n = Math.min(block.count, d.count, room)
  return n > 0 ? { take: [[0, n], [1, n]], out: { id: family[colour], count: n }, time: 0 } : null
}

/** What a tool is worth taken apart: the head's material by tier, and how many of it by kind of tool. */
const SALVAGE_HEAD = [null, PLANKS, RUBBLE, CRYSTAL, SUNSTONE]
const SALVAGE_COUNT = { pick: 2, axe: 2, shovel: 1, blade: 1 }

function salvage(c) {
  const tool = c.slots[0]
  const t = !isEmpty(tool) && tool.count === 1 ? toolOf(tool.id) : null
  if (!t) return null
  if (t.kind === 'rod') return { take: [[0, 1]], out: { id: STICK, count: 2 }, time: 0 }
  const head = SALVAGE_HEAD[t.tier], n = SALVAGE_COUNT[t.kind]
  return head && n ? { take: [[0, 1]], out: { id: head, count: n }, time: 0 } : null
}

/** What a station would make right now, as { take: [[slot, n]...], out, time }, or null. */
export function stationMatch(c) {
  const st = STATIONS[c.kind]
  if (!st) return null
  let m = null
  if (st.custom === 'anvil') m = anvil(c, st)
  else if (st.custom === 'dye') m = dye(c, st)
  else if (st.salvage && salvage(c)) m = salvage(c)
  else {
    for (const rec of st.recipes) {
      const used = new Set(), take = []
      const ok = rec.needs.every(([ids, n]) => {
        const i = c.slots.findIndex((s, k) => k < st.ins && !used.has(k) && !isEmpty(s) && ids.includes(s.id) && s.count >= n)
        if (i < 0) return false
        used.add(i); take.push([i, n])
        return true
      })
      if (ok) { m = { take, out: { id: rec.out[0], count: rec.out[1] }, time: rec.time }; break }
    }
  }
  return m && fits(c.slots[st.ins], m.out) ? m : null
}

function craft(c, m) {
  const st = STATIONS[c.kind]
  for (const [i, n] of m.take) {
    c.slots[i].count -= n
    if (c.slots[i].count <= 0) c.slots[i] = { id: AIR, count: 0, wear: 0 }
  }
  const out = c.slots[st.ins]
  if (isEmpty(out)) c.slots[st.ins] = { id: m.out.id, count: m.out.count, wear: m.out.wear || 0, ...(m.out.extra ? { extra: m.out.extra } : {}) }
  else out.count += m.out.count
}

/**
 * Runs a station for `dt` seconds (0 just does whatever is instant). Progress builds only while what is
 * in it makes something and there is room for it, and starts over when the ingredients change.
 * Returns true if any slot changed.
 */
export function tickStation(c, dt = 0) {
  let changed = false
  for (let guard = 0; guard < 500; guard++) {
    const m = stationMatch(c)
    if (!m) { c.progress = 0; c.making = null; break }
    const key = `${m.out.id}:${m.take.map((t) => c.slots[t[0]].id).join(',')}`
    if (c.making !== key) { c.making = key; c.progress = 0 }
    if (m.time > 0) {
      const need = m.time - c.progress
      if (dt < need - 1e-9) { c.progress += dt; break }
      dt -= need
    }
    craft(c, m)
    c.progress = 0
    c.making = null
    changed = true
    if (m.time > 0 && dt <= 1e-9) break
  }
  return changed
}

/** How far along the current job is (0 to 1), and how long the whole job takes. */
export function stationProgress(c) {
  const m = stationMatch(c)
  return m && m.time > 0 ? Math.min(1, (c.progress || 0) / m.time) : 0
}

/** Whether a player may put `id` in slot `i` (the output only gives). */
export const stationAccepts = (c, i) => i < STATIONS[c.kind].ins

/** The kinds of station that make `id` (so an item with no crafting recipe can say where it comes from). */
export const madeAt = (id) => Object.entries(STATIONS).filter(([, st]) => st.recipes?.some((rec) => rec.out[0] === id)).map(([k]) => k)
