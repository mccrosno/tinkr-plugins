// Voxel Valley: the homestead, kept free of the game so it can be tested alone.
//  - recognising a room (bedroom, kitchen, workshop) and scoring how comfortable it is
//  - scoring a garden
//  - the letters that arrive in the mailbox
import { AIR, H, HB, BLOCKS, solid, plant, COT, BED_HEAD, CRAFT_TABLE, CAMPFIRE, FURNACE, SAWBENCH, CHEST, CRATE, SHELF, GLASS, TINTED,
  STICK, TORCH, LANTERN, LAMP, PLANKS, STONE_TILES, BRICK, FLUFF, CRYSTAL, SUNSTONE, COAL, SWEETBERRY, GOLDGRAIN, FARMLAND, THRONE, STOOL, BENCH, TABLE, CHAIR,
  RUG_CREAM, RUG_RED, RUG_BLUE, RUG_GREEN, PANE, LATTICE, GRASS, DYE_IDS, LAMP_IDS } from './world.js'

const T = new Map()
const tag = (t, ids) => { for (const i of ids) if (i != null) T.set(i, t) }
tag('bed', [COT, BED_HEAD])
tag('kitchen', [HB.OVEN, HB.COOKING_POT, HB.DRYING_RACK, HB.BARREL, CAMPFIRE, HB.COUNTER, HB.CUPBOARD, HB.MILLSTONE])
tag('workshop', [CRAFT_TABLE, HB.ANVIL, HB.LOOM, HB.GRINDSTONE, HB.JEWELLER, HB.TINKER, SAWBENCH, HB.DYE_POT, HB.ALCHEMY, FURNACE, HB.BLAST_FURNACE])
// things that make a room nicer, by sort: [points each, most points the sort can give]
export const COMFORT = {
  bed: [4, 8], seat: [3, 9], table: [4, 8], storage: [3, 9], rug: [3, 9], art: [3, 12], plant: [3, 12], curio: [3, 6],
  curtain: [3, 9], light: [3, 12], hearth: [8, 8], window: [2, 6],
}
const COMFORT_TAGS = {
  seat: [STOOL, BENCH, CHAIR, THRONE], table: [TABLE, HB.COUNTER, HB.DISPLAY_SHELF], storage: [HB.BOOKCASE, HB.CUPBOARD, CHEST, CRATE, SHELF],
  rug: [RUG_CREAM, RUG_RED, RUG_BLUE, RUG_GREEN], art: [HB.PAINTING, HB.MIRROR, HB.BANNER, HB.PLATE, HB.STATUE, HB.DISPLAY_STAND, HB.MOUNT],
  plant: [HB.FLOWER_POT, HB.PLANTER, HB.HANGING_BASKET, HB.TOPIARY, HB.VIVARIUM, HB.AQUARIUM], curio: [HB.CLOCK, HB.GLOBE, HB.MUSICBOX],
  curtain: [HB.CURTAIN], hearth: [HB.HEARTH], window: [GLASS, TINTED, PANE, HB.WINDOW, LATTICE],
  light: [TORCH, LANTERN, LAMP, HB.CANDLE, HB.CHANDELIER, HB.BRAZIER, HB.GLOW_STRING, ...LAMP_IDS],
}
for (const [t, ids] of Object.entries(COMFORT_TAGS)) for (const i of ids) if (i != null && !T.has(i)) T.set(i, t)
// beds and workstations still count towards comfort where it makes sense
export const sortOf = (id) => T.get(id) || null

export const MAX_CELLS = 400
export const TITLES = [[15, 'Bare'], [35, 'Plain'], [55, 'Cosy'], [75, 'Comfortable'], [101, 'Lavish']]
export const titleOf = (comfort) => TITLES.find(([n]) => comfort < n)[1]
export const BONUS = {
  bedroom: 'Sleeping here leaves you rested',
  kitchen: 'Meals eaten here fill you up more',
  workshop: 'Workstations here work half as fast again',
  room: '',
}

/**
 * The room around a cell: the cells you can walk through from there, if they are shut in (walls, a
 * roof and a floor, with no way out under the sky), and what furnishes it. `loaded(x, z)` says whether
 * the land there has been made. Returns null when you are not in a shut room.
 */
export function analyseRoom(get, x, y, z, loaded = () => true) {
  if (solid(get(x, y, z))) y++
  if (solid(get(x, y, z))) return null
  const y0 = y
  const seen = new Set([`${x},${y},${z}`])
  const stack = [[x, y, z]]
  const sees = new Map() // everything in or touching the room, once per position
  const note = (cx, cy, cz) => { const id = get(cx, cy, cz); if (id !== AIR) sees.set(`${cx},${cy},${cz}`, id) }
  while (stack.length) {
    const [cx, cy, cz] = stack.pop()
    note(cx, cy, cz)
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) {
      const nx = cx + dx, ny = cy + dy, nz = cz + dz
      if (ny < 0 || ny >= H || ny > y0 + 7 || ny < y0 - 3 || !loaded(nx, nz)) return null
      const k = `${nx},${ny},${nz}`
      if (seen.has(k)) continue
      const id = get(nx, ny, nz)
      if (solid(id)) { note(nx, ny, nz); continue }
      seen.add(k)
      if (seen.size > MAX_CELLS) return null
      stack.push([nx, ny, nz])
    }
  }
  const counts = {}
  const items = {}
  for (const id of sees.values()) {
    const t = T.get(id)
    if (t) counts[t] = (counts[t] || 0) + 1
    if (BLOCKS[id]?.glow > 0 && !COMFORT_TAGS.light.includes(id)) counts.light = (counts.light || 0) + 0 // other glowing blocks do not count
  }
  for (const [t, n] of Object.entries(counts)) items[t] = n
  let comfort = 0
  for (const [t, [each, most]] of Object.entries(COMFORT)) comfort += Math.min(most, (items[t] || 0) * each)
  const cells = seen.size
  if (cells < 6) comfort *= 0.5
  else if (cells > 200) comfort *= 0.8
  comfort = Math.max(0, Math.min(100, Math.round(comfort)))
  const groups = [['bedroom', items.bed || 0], ['kitchen', items.kitchen || 0], ['workshop', items.workshop || 0]]
  let kind = 'room', best = 0
  for (const [k, n] of groups) if (n > best) { best = n; kind = k }
  const title = titleOf(comfort)
  return { cells, items, kind, comfort, title, label: `${title} ${kind === 'room' ? 'room' : kind}`, bonus: BONUS[kind] }
}

// ---------- the garden ----------
export const GARDEN_RATINGS = [[10, 'Bare plot'], [30, 'Sprouting'], [50, 'Tidy'], [70, 'Lovely'], [101, 'Prize garden']]
const TIDY = [HB.GRAVEL_PATH, HB.COBBLE_PATH, HB.STEPPING, HB.FLOWER_POT, HB.PLANTER, HB.TOPIARY, HB.FOUNTAIN, HB.WELL, HB.BRIDGE]
/** A score of 0 to 100 for the planting within `r` blocks of a cell: how many plants, how many kinds, tilled earth, paths and ponds. */
export function scoreGarden(get, cx, cy, cz, r = 8) {
  const kinds = new Set()
  let plants = 0, farm = 0, tidy = 0
  for (let x = cx - r; x <= cx + r; x++)
    for (let z = cz - r; z <= cz + r; z++)
      for (let y = Math.max(0, cy - 3); y <= Math.min(H - 1, cy + 3); y++) {
        const id = get(x, y, z)
        if (id === AIR) continue
        if (id === FARMLAND) farm++
        else if (TIDY.includes(id)) tidy++
        else if (plant(id) && id !== GRASS && !BLOCKS[id].item) { plants++; kinds.add(id) }
      }
  const score = Math.round(Math.min(100, kinds.size * 9 + Math.min(plants, 40) * 1.2 + Math.min(farm, 30) * 0.6 + Math.min(tidy, 10) * 2))
  return { score, plants, kinds: kinds.size, farm, tidy, rating: GARDEN_RATINGS.find(([n]) => score < n)[1] }
}

// ---------- the mailbox ----------
export const MAIL_MAX = 12
const SENDERS = ['Odalys', 'Brann', 'Mirelle', 'Tobias', 'Wren', 'Edda', 'Corin', 'Sabel', 'Perrin', 'Hale']
const NOTES = [
  'I walked by your place at dusk and the windows were glowing. It looked lovely.',
  'We were talking about your house at the well today. Keep going.',
  'The valley feels friendlier with another chimney smoking. Thank you for staying.',
  'I hope the nights are quiet by your hearth. Here is a little something.',
  'Somebody left a note at the village board praising your garden. I thought you should know.',
]
// what folk ask for, and what they give back
const ORDERS = [
  { want: [PLANKS, 8], reward: [CRYSTAL, 1], text: 'We are mending the footbridge and need planks.' },
  { want: [STONE_TILES, 6], reward: [SUNSTONE, 1], text: 'Our hearth wall is crumbling. Could you spare some stone tiles?' },
  { want: [GLASS, 4], reward: [CRYSTAL, 2], text: 'A storm broke our windows. Glass, if you can.' },
  { want: [TORCH, 6], reward: [COAL, 6], text: 'The cellar is pitch black. Torches, please.' },
  { want: [FLUFF, 6], reward: [DYE_IDS[1], 3], text: 'The loom is empty and the nights are cold. Fluff, please.' },
  { want: [SWEETBERRY, 6], reward: [GOLDGRAIN, 6], text: 'The children want a berry pie. Sweetberries?' },
  { want: [BRICK, 8], reward: [SUNSTONE, 1], text: 'We are building a bread oven and need bricks.' },
]
const GIFTS = [[GOLDGRAIN, 4], [SWEETBERRY, 6], [COAL, 8], [STICK, 12], [CRYSTAL, 1], [FLUFF, 4]]

/** A new letter. `rand` is a function giving 0 to 1 (pass Math.random). Which kinds can come depends on how comfortable the home is. */
export function makeLetter(rand, ctx = {}) {
  const pick = (a) => a[Math.floor(rand() * a.length) % a.length]
  const from = pick(SENDERS)
  const r = rand()
  const home = ctx.name ? ` at ${ctx.name}` : ''
  if (r < 0.4) { const o = pick(ORDERS); return { from, text: o.text, order: { want: [...o.want], reward: [...o.reward] } } }
  if (r < 0.7 && (ctx.comfort || 0) >= 35) { const g = pick(GIFTS); return { from, text: `${pick(NOTES)} (Written${home || ' by the well'}.)`, gift: [...g] } }
  return { from, text: pick(NOTES) }
}

/** What a visitor says about the house, from what the best room is like. */
export function visitorComment(room, garden) {
  if (!room) return 'What a view. You really live out here?'
  const bits = []
  bits.push(room.comfort >= 75 ? 'This is the loveliest home in the valley.' : room.comfort >= 55 ? 'What a comfortable house.' : room.comfort >= 35 ? 'Cosy, this.' : 'It is a start. Some more furniture would help.')
  if (room.items.light >= 4) bits.push('I do like all the lamplight.')
  if (room.items.plant >= 2) bits.push('And the plants. Lovely.')
  if (garden && garden.score >= 50) bits.push('Your garden is the talk of the village.')
  return bits.join(' ')
}

// ---------- saving ----------
const pair = (v) => Array.isArray(v) && v.length === 2 && Number.isInteger(v[0]) && !!BLOCKS[v[0]] && Number.isInteger(v[1]) && v[1] > 0 && v[1] <= 64
/** Letters from a save, keeping only the well-formed ones. */
export function cleanMail(list) {
  if (!Array.isArray(list)) return []
  const out = []
  for (const m of list.slice(-MAIL_MAX)) {
    if (!m || typeof m !== 'object' || typeof m.text !== 'string') continue
    const l = { id: Number.isInteger(m.id) ? m.id : out.length + 1, from: String(m.from || 'Someone').slice(0, 30), text: m.text.slice(0, 200) }
    if (pair(m.gift)) l.gift = [m.gift[0], m.gift[1]]
    if (m.order && pair(m.order.want) && pair(m.order.reward)) l.order = { want: [...m.order.want], reward: [...m.order.reward] }
    out.push(l)
  }
  return out
}
/** A homestead from a save: { name, x, y, z } or null. */
export function cleanHome(h) {
  if (!h || typeof h !== 'object' || ![h.x, h.y, h.z].every(Number.isInteger)) return null
  return { name: String(h.name || 'Homestead').slice(0, 40), x: h.x, y: h.y, z: h.z }
}
export { SENDERS }
