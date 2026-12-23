// Voxel Valley: crafting recipes, laid out on a grid. A shaped recipe has to match its pattern
// (anywhere in the grid, mirrored or not); a shapeless one just needs the right things in it.
import {
  AIR, MOSS, SOIL, STONE, RUBBLE, PLANKS, PALE_PLANKS, TIMBER, PALE, CHARWOOD, CRYSTAL, SUNSTONE, SUNORE, SAND, GLASS,
  TINTED, CLAY, BRICK, MOSSY_BRICK, STONE_TILES, BASALT, MUD, GRASS, THATCH, CRATE, SHELF, LAMP, GOURD, GLOWSHROOM,
  GLOWGOURD, SNOW, ASH, MIREMOSS, REEDS, GLOOMSILK, FLUFF, CAMPFIRE, COT, CRAFT_TABLE, STICK, ROD, TOOL_IDS,
  CHEST, FURNACE, COAL, SLAB_PLANKS, SLAB_STONE, STAIRS_PLANKS, STAIRS_STONE, POST, PANE, DOOR, LADDER,
  SLAB_PALE, STAIRS_PALE, POST_PALE, GATE_PLANKS, GATE_PALE, TRAPDOOR_PLANKS, TRAPDOOR_PALE, LATTICE, SLAB_BRICK,
  STAIRS_BRICK, SLAB_TILES, STAIRS_TILES, SLAB_BASALT, STAIRS_BASALT, SLAB_MOSSY, STAIRS_MOSSY, WALL_STONE, WALL_BRICK,
  WALL_TILES, WALL_BASALT, WALL_MOSSY, TORCH, LANTERN, STOOL, BENCH, TABLE, CHAIR, SIGN, POLISHED, MARBLE, GRANITE, SLATE, LIMESTONE, SHUTTER, ROPE, SCAFFOLD,
  RUG_CREAM, RUG_RED, RUG_BLUE, RUG_GREEN, THRONE, EMBERBLOOM, SKYBELL,
  SAWBENCH, DYE_IDS, WOOL_IDS, STAINED_IDS, CLAY_TILE_IDS, PLASTER_IDS, GOLDGRAIN, BLOSSOM, FRAME,
  HB, LAMP_IDS, STALK, CANOPY, NEEDLES,
} from './world.js'

const WOOD = [PLANKS, PALE_PLANKS, HB.MUSHROOM_PLANKS, HB.MIRE_PLANKS]
// slabs, stairs, posts, gates and trapdoors keep to one kind of plank, so each wood has its own
const PLAIN = [PLANKS], PALE_WOOD = [PALE_PLANKS]
// what each tier's tool heads are made of
const HEADS = [null, WOOD, [RUBBLE], [CRYSTAL], [SUNSTONE]]

/**
 * Each recipe: { out, n, shape?: string[], key?: {char: ids[]}, list?: ids[][] (shapeless), table?: true (needs 3x3) }.
 * `group` sorts them in the recipe book.
 */
export const RECIPES = []
const shaped = (group, out, n, shape, key) => RECIPES.push({ group, out, n, shape, key })
const shapeless = (group, out, n, list) => RECIPES.push({ group, out, n, list: list.map((x) => (Array.isArray(x) ? x : [x])) })

// --- basics ---
shapeless('Basics', PLANKS, 4, [TIMBER])
shapeless('Basics', PALE_PLANKS, 4, [PALE])
shapeless('Basics', PLANKS, 2, [CHARWOOD])
shaped('Basics', STICK, 4, ['P', 'P'], { P: WOOD })
shaped('Basics', CRAFT_TABLE, 1, ['PP', 'PP'], { P: WOOD })

// --- tools: picks, axes, shovels and blades in four materials ---
const TIER_NAMES = ['', 'Wooden', 'Stone', 'Crystal', 'Sunstone']
for (let t = 1; t <= 4; t++) {
  const [pick, axe, shovel, blade] = TOOL_IDS[t]
  const key = { X: HEADS[t], S: [STICK] }
  const g = `${TIER_NAMES[t]} tools`
  shaped(g, pick, 1, ['XXX', ' S ', ' S '], key)
  shaped(g, axe, 1, ['XX', 'XS', ' S'], key)
  shaped(g, shovel, 1, ['X', 'S', 'S'], key)
  shaped(g, blade, 1, ['X', 'X', 'S'], key)
}
shaped('Wooden tools', ROD, 1, ['  S', ' SR', 'S R'], { S: [STICK], R: [REEDS, GLOOMSILK] })

// --- light, rest and cooking ---
shaped('Living', CAMPFIRE, 1, [' S ', 'S S', 'TTT'], { S: [STICK], T: [TIMBER, PALE, CHARWOOD] })
shaped('Living', COT, 1, ['FFF', 'PPP'], { F: [FLUFF], P: WOOD })
shaped('Living', LAMP, 2, [' P ', 'PCP', ' P '], { P: WOOD, C: [CRYSTAL] })
shaped('Living', CRATE, 1, ['PPP', 'P P', 'PPP'], { P: WOOD })
// (a crate is the hollow ring of planks, so a chest has a stick for its latch)
shaped('Living', CHEST, 1, ['PPP', 'PSP', 'PPP'], { P: WOOD, S: [STICK] })
shaped('Living', FURNACE, 1, ['RRR', 'R R', 'RRR'], { R: [RUBBLE, STONE] })
shaped('Living', SHELF, 1, ['PPP', 'GGG', 'PPP'], { P: WOOD, G: [GRASS, REEDS] })
shapeless('Living', GLOWGOURD, 1, [GOURD, GLOWSHROOM])

// --- building ---
shaped('Building', STONE, 4, ['RR', 'RR'], { R: [RUBBLE] })
shaped('Building', SLAB_PLANKS, 6, ['PPP'], { P: PLAIN })
shaped('Building', SLAB_STONE, 6, ['SSS'], { S: [STONE] })
shaped('Building', STAIRS_PLANKS, 4, ['P  ', 'PP ', 'PPP'], { P: PLAIN })
shaped('Building', STAIRS_STONE, 4, ['S  ', 'SS ', 'SSS'], { S: [STONE] })
shaped('Building', POST, 3, ['PSP', 'PSP'], { P: PLAIN, S: [STICK] })
shaped('Building', PANE, 8, ['GGG', 'GGG'], { G: [GLASS] })
shaped('Building', DOOR, 1, ['PP', 'PP', 'PP'], { P: WOOD })
shaped('Building', LADDER, 3, ['S S', 'SSS', 'S S'], { S: [STICK] })
shaped('Building', STONE_TILES, 4, ['SS', 'SS'], { S: [STONE] })
shaped('Building', BRICK, 4, ['CC', 'CC'], { C: [CLAY] })
shapeless('Building', MOSSY_BRICK, 1, [BRICK, MOSS])
shapeless('Building', GLASS, 2, [SAND, SAND])
shaped('Building', TINTED, 4, [' G ', 'GCG', ' G '], { G: [GLASS], C: [CRYSTAL] })
shapeless('Building', BASALT, 2, [RUBBLE, MUD])
shaped('Building', THATCH, 2, ['GGG'], { G: [GRASS, REEDS] })
shaped('Building', FLUFF, 1, ['GG', 'GG'], { G: [GRASS] })
shapeless('Building', SUNSTONE, 1, [SUNORE, SUNORE, SUNORE])

// Pale planks get the same pieces as plain planks, and each kind of stone its own slabs, stairs and walls.
shaped('Building', SLAB_PALE, 6, ['PPP'], { P: PALE_WOOD })
shaped('Building', STAIRS_PALE, 4, ['P  ', 'PP ', 'PPP'], { P: PALE_WOOD })
shaped('Building', POST_PALE, 3, ['PSP', 'PSP'], { P: PALE_WOOD, S: [STICK] })
// a fence gate is sticks and planks the other way round to a post
shaped('Building', GATE_PLANKS, 1, ['SPS', 'SPS'], { P: PLAIN, S: [STICK] })
shaped('Building', GATE_PALE, 1, ['SPS', 'SPS'], { P: PALE_WOOD, S: [STICK] })
shaped('Building', TRAPDOOR_PLANKS, 2, ['PPP', 'PPP'], { P: PLAIN })
shaped('Building', TRAPDOOR_PALE, 2, ['PPP', 'PPP'], { P: PALE_WOOD })
shaped('Building', LATTICE, 3, ['SS', 'SS'], { S: [STICK] })
for (const [stone, slab, stairs, wall] of [
  [STONE, SLAB_STONE, STAIRS_STONE, WALL_STONE], [BRICK, SLAB_BRICK, STAIRS_BRICK, WALL_BRICK],
  [STONE_TILES, SLAB_TILES, STAIRS_TILES, WALL_TILES], [BASALT, SLAB_BASALT, STAIRS_BASALT, WALL_BASALT],
  [MOSSY_BRICK, SLAB_MOSSY, STAIRS_MOSSY, WALL_MOSSY],
]) {
  if (slab !== SLAB_STONE) shaped('Building', slab, 6, ['SSS'], { S: [stone] })
  if (stairs !== STAIRS_STONE) shaped('Building', stairs, 4, ['S  ', 'SS ', 'SSS'], { S: [stone] })
  shaped('Building', wall, 6, ['SSS', 'SSS'], { S: [stone] })
}

// stones for building: each is stone with one more thing worked in
shaped('Building', POLISHED, 4, ['SS', 'SS'], { S: [STONE_TILES] })
shapeless('Building', MARBLE, 2, [STONE, SNOW])
shapeless('Building', GRANITE, 2, [STONE, CLAY])
shapeless('Building', SLATE, 2, [STONE, ASH])
shapeless('Building', LIMESTONE, 2, [STONE, SAND])

shaped('Building', SHUTTER, 2, ['SPS', 'SPS', 'SPS'], { P: WOOD, S: [STICK] })
shaped('Building', ROPE, 2, ['G', 'G', 'G'], { G: [REEDS, GLOOMSILK, GRASS] })
shaped('Building', SCAFFOLD, 2, ['SSS', ' S ', 'S S'], { S: [STICK] })

// --- light and furniture ---
shaped('Living', TORCH, 4, ['C', 'S'], { C: [COAL, CHARWOOD], S: [STICK] })
shaped('Living', LANTERN, 1, [' S ', 'GTG', ' P '], { S: [STICK], G: [GLASS], T: [TORCH], P: WOOD })
shaped('Furniture', STOOL, 2, ['PP', 'SS'], { P: WOOD, S: [STICK] })
shaped('Furniture', BENCH, 2, ['PPP', 'S S'], { P: WOOD, S: [STICK] })
shaped('Furniture', CHAIR, 2, ['P ', 'PP', 'SS'], { P: WOOD, S: [STICK] })
shaped('Furniture', SIGN, 3, ['PPP', 'PPP', ' S '], { P: WOOD, S: [STICK] })
shaped('Furniture', RUG_CREAM, 3, ['FF'], { F: [FLUFF] })
shapeless('Furniture', RUG_RED, 1, [RUG_CREAM, EMBERBLOOM])
shapeless('Furniture', RUG_BLUE, 1, [RUG_CREAM, SKYBELL])
shapeless('Furniture', RUG_GREEN, 1, [RUG_CREAM, GRASS])
shaped('Furniture', THRONE, 1, ['C C', 'PRP', 'PPP'], { C: [CRYSTAL], P: WOOD, R: [RUG_RED] })
shaped('Furniture', FRAME, 1, ['SSS', 'SFS', 'SSS'], { S: [STICK], F: [FLUFF] })
shaped('Furniture', TABLE, 1, ['PPP', 'S S', 'S S'], { P: WOOD, S: [STICK] })

// --- nature ---
shapeless('Nature', MOSS, 1, [SOIL, SOIL, SNOW])
shapeless('Nature', MOSS, 2, [SOIL, SOIL, MIREMOSS])

// --- colour: dyes from flowers and minerals, mixed, then wool, glass, clay tile and plaster dyed to match ---
shaped('Building', SAWBENCH, 1, ['B  ', 'PPP', 'P P'], { B: [TOOL_IDS[2][3]], P: WOOD })
{
  const [WHITE, LIGHT_GREY, GREY, BLACK, BROWN, RED, ORANGE, YELLOW, LIME, GREEN, CYAN, LIGHT_BLUE, BLUE, PURPLE, MAGENTA, PINK] = DYE_IDS
  // one thing of the right colour makes two dyes
  for (const [dye, source] of [[WHITE, SNOW], [BLACK, COAL], [BROWN, MUD], [RED, EMBERBLOOM], [YELLOW, GOLDGRAIN], [GREEN, GRASS], [BLUE, SKYBELL], [PINK, BLOSSOM]])
    shapeless('Colour', dye, 2, [source])
  // and two dyes mixed make two more of the colour between
  for (const [dye, a, b] of [[ORANGE, RED, YELLOW], [LIME, GREEN, WHITE], [CYAN, BLUE, GREEN], [LIGHT_BLUE, BLUE, WHITE], [PURPLE, RED, BLUE],
    [MAGENTA, PURPLE, PINK], [GREY, BLACK, WHITE], [LIGHT_GREY, GREY, WHITE]])
    shapeless('Colour', dye, 2, [a, b])
  // the white things: wool is Fluff, glass is Glass, the others are made
  shapeless('Colour', CLAY_TILE_IDS[0], 2, [CLAY, SNOW])
  shapeless('Colour', PLASTER_IDS[0], 2, [CLAY, SAND])
  for (let i = 1; i < 16; i++) {
    // any wool or glass of another colour can be dyed again
    shapeless('Colour', WOOL_IDS[i], 1, [WOOL_IDS, DYE_IDS[i]])
    shapeless('Colour', STAINED_IDS[i], 1, [STAINED_IDS, DYE_IDS[i]])
    shapeless('Colour', CLAY_TILE_IDS[i], 1, [CLAY_TILE_IDS, DYE_IDS[i]])
    shapeless('Colour', PLASTER_IDS[i], 1, [PLASTER_IDS, DYE_IDS[i]])
  }
}

// --- the Home stage: roofs, stonework, paths, furniture and light ---
{
  const H = HB
  const [, , , , , , ORANGE] = DYE_IDS
  const STONES = [STONE, STONE_TILES, POLISHED, MARBLE, GRANITE, SLATE, LIMESTONE, BRICK, BASALT]
  // structure
  shaped('Building', H.BARS, 6, ['B B', 'BBB'], { B: [BASALT] })
  shaped('Building', H.PORTCULLIS, 1, ['BPB', 'PBP', 'BPB'], { B: [H.BARS], P: WOOD })
  shaped('Building', H.BEAM, 2, ['T', 'T'], { T: [TIMBER, PALE, CHARWOOD] })
  shaped('Building', H.PILLAR, 2, ['M', 'M', 'M'], { M: [MARBLE, POLISHED, LIMESTONE, STONE_TILES] })
  shaped('Building', H.ARCH, 2, ['SSS', 'S S'], { S: [LIMESTONE, STONE_TILES, BRICK, MARBLE] })
  shaped('Building', H.WINDOW, 2, ['SSS', 'S S', 'SSS'], { S: [STICK] })
  // roofs: a block, then its slab and the stairs that make the slope
  shaped('Building', H.SHINGLE, 4, ['PP', 'CC'], { P: WOOD, C: [CLAY] })
  shaped('Building', H.SLATE_ROOF, 4, ['SS', 'SS'], { S: [SLATE] })
  shaped('Building', H.COPPER_ROOF, 4, ['CO', 'OC'], { C: [CLAY], O: [ORANGE] })
  for (const [block, slab, stairs] of [[H.SHINGLE, H.SHINGLE_SLAB, H.SHINGLE_STAIRS], [H.SLATE_ROOF, H.SLATE_ROOF_SLAB, H.SLATE_ROOF_STAIRS],
    [H.COPPER_ROOF, H.COPPER_ROOF_SLAB, H.COPPER_ROOF_STAIRS], [THATCH, H.THATCH_SLAB, H.THATCH_STAIRS]]) {
    shaped('Building', slab, 6, ['SSS'], { S: [block] })
    shaped('Building', stairs, 4, ['S  ', 'SS ', 'SSS'], { S: [block] })
  }
  // materials
  shapeless('Building', H.MUSHROOM_PLANKS, 4, [STALK])
  shapeless('Building', H.MIRE_PLANKS, 4, [REEDS, REEDS, REEDS, MUD])
  shaped('Building', H.CARVED, 2, ['S', 'S'], { S: [STONE_TILES] })
  shapeless('Building', H.CRACKED, 2, [STONE_TILES, RUBBLE])
  shaped('Building', H.MOSAIC, 4, ['AB', 'BA'], { A: [MARBLE], B: [SLATE] })
  shaped('Building', H.POLISHED_BASALT, 4, ['BB', 'BB'], { B: [BASALT] })
  shaped('Building', H.SANDSTONE, 2, ['SS', 'SS'], { S: [SAND] })
  shaped('Building', H.SANDSTONE_SMOOTH, 2, ['S', 'S'], { S: [H.SANDSTONE] })
  shaped('Building', H.SANDSTONE_CUT, 4, ['SS', 'SS'], { S: [H.SANDSTONE] })
  shapeless('Building', H.TF_PLAIN, 2, [PLASTER_IDS, STICK, STICK])
  shapeless('Building', H.TF_CROSS, 1, [H.TF_PLAIN, STICK])
  shapeless('Building', H.TF_DIAG, 1, [H.TF_PLAIN, STICK, STICK])
  shapeless('Building', H.GRAVEL_PATH, 3, [RUBBLE, SAND])
  shaped('Building', H.COBBLE_PATH, 4, ['SS'], { S: [STONE] })
  shaped('Building', H.BOARDWALK, 2, ['PP'], { P: WOOD })
  shapeless('Building', H.STEPPING, 3, [STONE])
  // furniture and decoration
  shaped('Furniture', H.BOOKCASE, 2, ['PPP', 'HHH', 'PPP'], { P: WOOD, H: [SHELF] })
  shaped('Furniture', H.CUPBOARD, 1, ['PPP', 'PDP', 'PPP'], { P: WOOD, D: [DOOR] })
  shaped('Furniture', H.COUNTER, 2, ['SSS', 'PPP'], { S: [POLISHED, SLATE, MARBLE, GRANITE, LIMESTONE], P: WOOD })
  shaped('Furniture', H.DISPLAY_SHELF, 2, ['PPP', 'S S', 'PPP'], { P: WOOD, S: [STICK] })
  shaped('Furniture', H.CURTAIN, 2, ['FF', 'FF'], { F: [FLUFF] })
  shaped('Furniture', H.BANNER, 2, ['FFF', 'FFF', ' S '], { F: [FLUFF], S: [STICK] })
  shaped('Furniture', H.PAINTING, 1, ['SSS', 'SDS', 'SSS'], { S: [STICK], D: DYE_IDS })
  shaped('Furniture', H.MIRROR, 1, ['SSS', 'SGS', 'SSS'], { S: [STICK], G: [GLASS] })
  shaped('Furniture', H.FLOWER_POT, 3, ['C C', ' C '], { C: [CLAY] })
  shaped('Furniture', H.PLANTER, 2, ['C C', 'CCC'], { C: [CLAY] })
  shaped('Furniture', H.HANGING_BASKET, 1, [' R ', 'G G', ' G '], { R: [ROPE], G: [GRASS, REEDS] })
  shaped('Furniture', H.TOPIARY, 1, [' C ', 'CCC', ' S '], { C: [CANOPY, NEEDLES], S: [STICK] })
  shaped('Furniture', H.CLOCK, 1, ['PPP', 'PCP', 'PPP'], { P: WOOD, C: [CRYSTAL] })
  shaped('Furniture', H.GLOBE, 1, [' G ', 'GBG', ' P '], { G: [GLASS], B: [SKYBELL], P: WOOD })
  shaped('Furniture', H.VANE, 1, ['SP', 'S ', 'S '], { S: [STICK], P: WOOD })
  shaped('Furniture', H.MUSICBOX, 1, ['PPP', 'SCS', 'PPP'], { P: WOOD, S: [STICK], C: [CRYSTAL] })
  shaped('Furniture', H.STATUE, 1, ['SSS', ' S ', 'SSS'], { S: [POLISHED, MARBLE, LIMESTONE, GRANITE] })
  shaped('Furniture', H.AQUARIUM, 1, ['GGG', 'G G', 'GGG'], { G: [GLASS] })
  shaped('Furniture', H.VIVARIUM, 1, ['GGG', 'GMG', 'GGG'], { G: [GLASS], M: [MOSS] })
  shaped('Furniture', H.MOUNT, 1, ['PPP', 'PFP', ' S '], { P: WOOD, F: [FLUFF], S: [STICK] })
  shapeless('Furniture', H.PLATE, 1, [SIGN, STONE])
  // light and water
  shapeless('Living', H.CANDLE, 2, [FLUFF, COAL])
  shaped('Living', H.CHANDELIER, 1, [' R ', 'CCC', 'S S'], { R: [ROPE], C: [H.CANDLE], S: [STICK] })
  shaped('Living', H.BRAZIER, 1, ['BBB', ' C ', 'S S'], { B: [BASALT], C: [COAL], S: [STICK] })
  shaped('Living', H.HEARTH, 1, ['BBB', 'B B', 'BCB'], { B: [BRICK], C: [COAL] })
  shaped('Building', H.CHIMNEY, 2, ['B B', 'B B', 'B B'], { B: [BRICK] })
  shaped('Living', H.GLOW_STRING, 3, ['CRC'], { C: [CRYSTAL], R: [ROPE] })
  for (let i = 0; i < 16; i++) shapeless('Colour', LAMP_IDS[i], 1, [LAMP, DYE_IDS[i]])
  shaped('Building', H.FOUNTAIN, 1, ['S S', 'SCS', 'SSS'], { S: [STONE_TILES, POLISHED], C: [CRYSTAL] })
  shaped('Building', H.WELL, 1, ['BBB', 'B B', 'BBB'], { B: [BRICK] })
  shaped('Building', H.WATERWHEEL, 1, ['PSP', 'SPS', 'PSP'], { P: WOOD, S: [STICK] })
  shaped('Building', H.BRIDGE, 2, ['S S', 'PPP'], { S: [STICK], P: WOOD })
  shaped('Building', H.DOCK, 2, ['P P', 'PPP'], { P: WOOD })
  // workstations
  shaped('Workstations', H.ANVIL, 1, ['BBB', ' B ', 'BBB'], { B: [BASALT] })
  shaped('Workstations', H.LOOM, 1, ['SSS', 'PFP', 'P P'], { S: [STICK], P: WOOD, F: [FLUFF] })
  shaped('Workstations', H.DYE_POT, 1, ['B B', 'BDB', 'BBB'], { B: [BASALT], D: DYE_IDS })
  shaped('Workstations', H.COOKING_POT, 1, ['B B', 'BCB', 'BBB'], { B: [BASALT], C: [COAL] })
  shaped('Workstations', H.OVEN, 1, ['BBB', 'BFB', 'BBB'], { B: [BRICK], F: [FURNACE] })
  shaped('Workstations', H.BLAST_FURNACE, 1, ['BBB', 'BFB', 'BBB'], { B: [BASALT], F: [FURNACE] })
  shaped('Workstations', H.DRYING_RACK, 1, ['SSS', 'PPP', 'S S'], { S: [STICK], P: WOOD })
  shaped('Workstations', H.ALCHEMY, 1, ['GCG', 'PPP', 'P P'], { G: [GLASS], C: [CRYSTAL], P: WOOD })
  shaped('Workstations', H.GRINDSTONE, 1, ['SS', 'PP'], { S: [STONE], P: WOOD })
  shaped('Workstations', H.MILLSTONE, 1, ['SSS', 'SCS', 'SSS'], { S: [STONE_TILES], C: [STICK] })
  shaped('Workstations', H.JEWELLER, 1, ['C  ', 'PPP', 'P P'], { C: [CRYSTAL], P: WOOD })
  shaped('Workstations', H.TINKER, 1, ['S  ', 'PPP', 'P P'], { S: [STICK], P: WOOD })
  shaped('Workstations', H.BARREL, 1, ['P P', 'P P', 'PPP'], { P: WOOD })
  // builder tools
  shaped('Workstations', H.BRUSH, 1, ['F', 'S', 'S'], { F: [FLUFF], S: [STICK] })
  shaped('Workstations', H.CHISEL, 1, ['C', 'S'], { C: [CRYSTAL], S: [STICK] })
  shaped('Workstations', H.WAND, 1, ['  C', ' S ', 'S  '], { C: [CRYSTAL], S: [STICK] })
  // homestead
  shaped('Building', H.DISPLAY_STAND, 1, ['SPS', ' P '], { S: [STICK], P: WOOD })
  shaped('Building', H.MAILBOX, 1, ['PPP', 'P P', ' S '], { P: WOOD, S: [STICK] })
  shaped('Building', H.JUDGE_BOARD, 1, ['PPP', 'PSP', ' S '], { P: WOOD, S: [STICK] })
  shaped('Building', H.PET_BED, 1, ['F F', 'PPP'], { F: [FLUFF], P: WOOD })
  shaped('Building', H.PET_BOWL, 1, ['S S', ' S '], { S: [STONE_TILES, POLISHED] })
  shaped('Building', H.HOMESTONE, 1, ['SCS', 'SSS'], { S: [STONE_TILES, POLISHED], C: [CRYSTAL] })
  shaped('Workstations', H.BLUEPRINT, 1, ['FS', 'FS'], { F: [FLUFF], S: [STICK] })
}

/**
 * Recipes that have to be found before you can use them (see the recipe scroll and the villagers). Any
 * recipe not listed is known from the start. They are keyed by what they make.
 */
export const SECRET = [HB.ALCHEMY, HB.JEWELLER, HB.TINKER, HB.BLAST_FURNACE, HB.MUSICBOX, HB.CHANDELIER, HB.FOUNTAIN, HB.STATUE, THRONE,
  HB.PORTCULLIS, HB.WATERWHEEL, HB.CLOCK]
/** Whether you can use a recipe, given the set of ids you have learned (leave it out to mean "everything"). */
export const isKnown = (r, known) => !known || !SECRET.includes(r.out) || known.has(r.out)

/** The smallest grid a recipe fits in (2 or 3). */
export function recipeSize(r) {
  if (r.shape) return Math.max(r.shape.length, ...r.shape.map((row) => row.length)) <= 2 ? 2 : 3
  return r.list.length <= 4 ? 2 : 3
}

/** The recipe matching a grid (`ids`, row by row, `size` wide), or null. */
export function matchRecipe(ids, size, known) {
  const cells = []
  for (let i = 0; i < ids.length; i++) if (ids[i] !== AIR) cells.push(i)
  if (!cells.length) return null
  const xs = cells.map((i) => i % size), ys = cells.map((i) => Math.floor(i / size))
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const w = x1 - x0 + 1, h = y1 - y0 + 1
  const at = (x, y) => ids[(y0 + y) * size + x0 + x]
  for (const r of RECIPES) {
    if (!isKnown(r, known)) continue
    if (r.shape) {
      const rh = r.shape.length, rw = Math.max(...r.shape.map((row) => row.length))
      if (rw !== w || rh !== h) continue
      for (const mirror of [false, true]) {
        let ok = true
        for (let y = 0; y < h && ok; y++)
          for (let x = 0; x < w && ok; x++) {
            const ch = r.shape[y][mirror ? w - 1 - x : x] || ' '
            const id = at(x, y)
            ok = ch === ' ' ? id === AIR : !!r.key[ch]?.includes(id)
          }
        if (ok) return r
      }
    } else {
      const have = cells.map((i) => ids[i])
      if (have.length !== r.list.length) continue
      const left = r.list.slice()
      let ok = true
      for (const id of have) {
        const k = left.findIndex((opts) => opts.includes(id))
        if (k < 0) { ok = false; break }
        left.splice(k, 1)
      }
      if (ok) return r
    }
  }
  return null
}

/** Where each ingredient goes to lay a recipe out in a grid of `size`: [[cell, acceptable ids]...]. */
export function layout(r, size) {
  const out = []
  if (r.shape) {
    r.shape.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ' ') out.push([y * size + x, r.key[ch]]) }))
  } else {
    r.list.forEach((opts, i) => out.push([Math.floor(i / 2) * size + (i % 2), opts]))
  }
  return out
}

/** Every id a recipe asks for, once each. */
export function ingredientsOf(r) {
  const ids = new Set()
  if (r.shape) for (const opts of Object.values(r.key)) for (const id of opts) ids.add(id)
  else for (const opts of r.list) for (const id of opts) ids.add(id)
  return [...ids]
}

/** The recipe groups, in the order they first appear. */
export function recipeGroups() {
  return [...new Set(RECIPES.map((r) => r.group))]
}

/** Recipes that make `id`. */
export const recipesFor = (id) => RECIPES.filter((r) => r.out === id)

/** Recipes that use `id` as an ingredient: "what is this good for?". */
export const usesOf = (id) => RECIPES.filter((r) => ingredientsOf(r).includes(id))

/**
 * The recipes to show in the book. `names(id)` gives a block's name. `query` is matched anywhere in a
 * name, ignoring case; `mode` 'makes' looks at what a recipe produces, 'uses' at what it needs;
 * `group` limits to one group ('' for all).
 */
export function searchRecipes({ query = '', mode = 'makes', group = '' }, names, known) {
  const q = query.trim().toLowerCase()
  return RECIPES.filter((r) => {
    if (!isKnown(r, known)) return false
    if (group && r.group !== group) return false
    if (!q) return true
    const ids = mode === 'uses' ? ingredientsOf(r) : [r.out]
    return ids.some((id) => names(id).toLowerCase().includes(q))
  })
}
