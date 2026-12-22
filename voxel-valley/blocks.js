// Voxel Valley: every kind of block and item. An entry's position in BLOCKS is its id, which is what
// saved worlds and bags store, so new entries go on the end and none are moved or removed.
// This file holds only data: world.js re-exports it, and everything else still imports from world.js.

import { HT } from './hometiles.js'

export const AIR = 0, MOSS = 1, SOIL = 2, STONE = 3, SAND = 4, WATER = 5, TIMBER = 6, CANOPY = 7,
  PLANKS = 8, BRICK = 9, GLASS = 10, SNOW = 11, LAMP = 12, RUBBLE = 13, CLAY = 14, CRYSTAL = 15,
  GRASS = 16, EMBERBLOOM = 17, SKYBELL = 18, NEEDLES = 19, SPINEPLANT = 20, PALE = 21,
  COT = 22, CAP = 23, STALK = 24, BLOSSOM = 25, GLOWMOSS = 26,
  BASALT = 27, ASH = 28, EMBER = 29, CHARWOOD = 30, MUD = 31, MIREMOSS = 32, REEDS = 33, LILY = 34, ICE = 35,
  STONE_TILES = 36, MOSSY_BRICK = 37, THATCH = 38, PALE_PLANKS = 39, SUNORE = 40, SUNSTONE = 41, GLOWSHROOM = 42,
  GOURD = 43, GLOWGOURD = 44, CRATE = 45, SHELF = 46, TINTED = 47, CACHE = 48, SAPLING = 49,
  GOLDGRAIN = 50, SWEETBERRY = 51, EMBERHEART = 52, FARMLAND = 53,
  GLOOMSILK = 54, TROUT = 55, GLOWFIN = 56, EEL = 57, NEST = 58,
  VENISON = 59, ROAST = 60, GRILLED = 61, FLUFF = 62, CAMPFIRE = 63,
  BED_HEAD = 64, CRAFT_TABLE = 65, STICK = 66, ROD = 83,
  CHEST = 84, FURNACE = 85, COAL_ORE = 86, COAL = 87,
  SLAB_PLANKS = 88, SLAB_STONE = 89, STAIRS_PLANKS = 90, STAIRS_STONE = 91, POST = 92, PANE = 93, DOOR = 94, DOOR_TOP = 95, LADDER = 96,
  SLAB_PALE = 97, STAIRS_PALE = 98, POST_PALE = 99, GATE_PLANKS = 100, GATE_PALE = 101, TRAPDOOR_PLANKS = 102,
  TRAPDOOR_PALE = 103, LATTICE = 104, SLAB_BRICK = 105, STAIRS_BRICK = 106, SLAB_TILES = 107, STAIRS_TILES = 108,
  SLAB_BASALT = 109, STAIRS_BASALT = 110, SLAB_MOSSY = 111, STAIRS_MOSSY = 112, WALL_STONE = 113, WALL_BRICK = 114,
  WALL_TILES = 115, WALL_BASALT = 116, WALL_MOSSY = 117, TORCH = 118, LANTERN = 119, STOOL = 120, BENCH = 121, TABLE = 122, CHAIR = 123, SIGN = 124,
  POLISHED = 125, MARBLE = 126, GRANITE = 127, SLATE = 128, LIMESTONE = 129,
  SHUTTER = 130, ROPE = 131, SCAFFOLD = 132,
  RUG_CREAM = 133, RUG_RED = 134, RUG_BLUE = 135, RUG_GREEN = 136, THRONE = 137, SAWBENCH = 138
/** Tools: [pick, axe, shovel, blade] ids for each tier (1 wood, 2 stone, 3 crystal, 4 sunstone). */
export const TOOL_IDS = [null, [67, 68, 69, 70], [71, 72, 73, 74], [75, 76, 77, 78], [79, 80, 81, 82]]
export const BED = COT

// tiles: [top, side, bottom] indexes into the texture atlas
// sound: which noise digging and walking on it makes
export const BLOCKS = [
  { name: 'Air' },
  { name: 'Moss', tiles: [0, 1, 2], sound: 'soft' },
  { name: 'Soil', tiles: [2, 2, 2], sound: 'soft' },
  { name: 'Stone', tiles: [3, 3, 3], sound: 'hard' },
  { name: 'Sand', tiles: [4, 4, 4], sound: 'sand' },
  { name: 'Water', tiles: [5, 5, 5], clear: true, sound: 'water' },
  { name: 'Timber', tiles: [7, 6, 7], sound: 'wood' },
  { name: 'Canopy', tiles: [8, 8, 8], clear: true, sound: 'leaf' },
  { name: 'Planks', tiles: [9, 9, 9], sound: 'wood' },
  { name: 'Brick', tiles: [10, 10, 10], sound: 'hard' },
  { name: 'Glass', tiles: [11, 11, 11], clear: true, sound: 'glass' },
  { name: 'Snow', tiles: [12, 12, 12], sound: 'snow' },
  { name: 'Lamp', tiles: [13, 13, 13], glow: 15, sound: 'glass' },
  { name: 'Rubble', tiles: [14, 14, 14], sound: 'hard' },
  { name: 'Clay', tiles: [15, 15, 15], sound: 'soft' },
  { name: 'Crystal', tiles: [16, 16, 16], glow: 9, sound: 'glass' },
  { name: 'Tall grass', tiles: [17, 17, 17], plant: true, sound: 'leaf' },
  { name: 'Emberbloom', tiles: [18, 18, 18], plant: true, sound: 'leaf' },
  { name: 'Skybell', tiles: [19, 19, 19], plant: true, sound: 'leaf' },
  { name: 'Pine needles', tiles: [20, 20, 20], clear: true, sound: 'leaf' },
  { name: 'Spineplant', tiles: [22, 21, 22], sound: 'leaf' },
  { name: 'Pale timber', tiles: [24, 23, 24], sound: 'wood' },
  { name: 'Bed', tiles: [130, 129, 9], ht: 0.5625, clear: true, sound: 'wood' },
  { name: 'Glowcap', tiles: [34, 34, 36], glow: 11, sound: 'soft' },
  { name: 'Mushroom stalk', tiles: [36, 35, 36], sound: 'soft' },
  { name: 'Blossom', tiles: [37, 37, 37], clear: true, sound: 'leaf' },
  { name: 'Glowmoss', tiles: [41, 42, 2], sound: 'soft' },
  { name: 'Basalt', tiles: [45, 45, 45], sound: 'hard' },
  { name: 'Ash', tiles: [46, 46, 46], sound: 'sand' },
  { name: 'Ember stone', tiles: [47, 47, 47], glow: 12, sound: 'hard' },
  { name: 'Charwood', tiles: [49, 48, 49], sound: 'wood' },
  { name: 'Mud', tiles: [50, 50, 50], sound: 'soft' },
  { name: 'Mire moss', tiles: [51, 52, 50], sound: 'soft' },
  { name: 'Reeds', tiles: [53, 53, 53], plant: true, sound: 'leaf' },
  { name: 'Lily pad', tiles: [54, 54, 54], plant: true, flat: true, sound: 'leaf' },
  { name: 'Ice', tiles: [55, 55, 55], sound: 'glass' },
  { name: 'Stone tiles', tiles: [56, 56, 56], sound: 'hard' },
  { name: 'Mossy brick', tiles: [57, 57, 57], sound: 'hard' },
  { name: 'Thatch', tiles: [58, 58, 58], sound: 'leaf' },
  { name: 'Pale planks', tiles: [59, 59, 59], sound: 'wood' },
  { name: 'Sunstone ore', tiles: [60, 60, 60], sound: 'hard' },
  { name: 'Sunstone', tiles: [61, 61, 61], glow: 14, sound: 'glass' },
  { name: 'Glowshroom', tiles: [62, 62, 62], plant: true, glow: 7, sound: 'leaf' },
  { name: 'Gourd', tiles: [64, 63, 64], sound: 'soft', food: 5 },
  { name: 'Glowgourd', tiles: [64, 65, 64], glow: 13, sound: 'soft' },
  { name: 'Crate', tiles: [66, 66, 66], sound: 'wood' },
  { name: 'Scroll shelf', tiles: [59, 67, 59], sound: 'wood' },
  { name: 'Tinted glass', tiles: [68, 68, 68], clear: true, sound: 'glass' },
  { name: 'Treasure cache', tiles: [69, 70, 70], sound: 'wood' },
  { name: 'Sapling', tiles: [71, 71, 71], plant: true, sound: 'leaf' },
  { name: 'Goldgrain', tiles: [87, 87, 87], plant: true, sound: 'leaf', food: 1 },
  { name: 'Sweetberry bush', tiles: [88, 88, 88], plant: true, sound: 'leaf', food: 3 },
  { name: 'Ember heart', tiles: [91, 91, 91], glow: 15, sound: 'glass' },
  { name: 'Farmland', tiles: [92, 2, 2], sound: 'soft' },
  // items: carried and used, never placed (they draw flat, like plants)
  { name: 'Gloom silk', tiles: [100, 100, 100], item: true, sound: 'leaf' },
  { name: 'Valley trout', tiles: [101, 101, 101], item: true, sound: 'soft', food: 4 },
  { name: 'Glowfin', tiles: [102, 102, 102], item: true, sound: 'soft', food: 8 },
  { name: 'Mire eel', tiles: [103, 103, 103], item: true, sound: 'soft', food: 6 },
  { name: 'Gloom nest', tiles: [104, 104, 104], glow: 6, sound: 'leaf' },
  { name: 'Raw venison', tiles: [110, 110, 110], item: true, sound: 'soft', food: 3 },
  { name: 'Roast venison', tiles: [111, 111, 111], item: true, sound: 'soft', food: 9 },
  { name: 'Grilled fish', tiles: [112, 112, 112], item: true, sound: 'soft', food: 8 },
  { name: 'Fluff', tiles: [109, 109, 109], sound: 'snow' },
  { name: 'Campfire', tiles: [113, 114, 114], glow: 14, clear: true, sound: 'wood' },
  { name: 'Bed', tiles: [128, 129, 9], ht: 0.5625, clear: true, sound: 'wood', drop: COT }, // the head end
  { name: 'Crafting table', tiles: [126, 127, 9], sound: 'wood' },
  { name: 'Stick', tiles: [115, 115, 115], item: true, sound: 'wood' },
  { name: 'Wooden pick', tiles: [116, 116, 116], item: true, sound: 'wood', tool: { kind: 'pick', tier: 1, uses: 60 } },
  { name: 'Wooden axe', tiles: [117, 117, 117], item: true, sound: 'wood', tool: { kind: 'axe', tier: 1, uses: 60 } },
  { name: 'Wooden shovel', tiles: [121, 121, 121], item: true, sound: 'wood', tool: { kind: 'shovel', tier: 1, uses: 60 } },
  { name: 'Wooden blade', tiles: [125, 125, 125], item: true, sound: 'wood', tool: { kind: 'blade', tier: 1, uses: 60 } },
  { name: 'Stone pick', tiles: [39, 39, 39], item: true, sound: 'wood', tool: { kind: 'pick', tier: 2, uses: 132 } },
  { name: 'Stone axe', tiles: [118, 118, 118], item: true, sound: 'wood', tool: { kind: 'axe', tier: 2, uses: 132 } },
  { name: 'Stone shovel', tiles: [122, 122, 122], item: true, sound: 'wood', tool: { kind: 'shovel', tier: 2, uses: 132 } },
  { name: 'Stone blade', tiles: [97, 97, 97], item: true, sound: 'wood', tool: { kind: 'blade', tier: 2, uses: 132 } },
  { name: 'Crystal pick', tiles: [40, 40, 40], item: true, sound: 'wood', tool: { kind: 'pick', tier: 3, uses: 260 } },
  { name: 'Crystal axe', tiles: [119, 119, 119], item: true, sound: 'wood', tool: { kind: 'axe', tier: 3, uses: 260 } },
  { name: 'Crystal shovel', tiles: [123, 123, 123], item: true, sound: 'wood', tool: { kind: 'shovel', tier: 3, uses: 260 } },
  { name: 'Crystal blade', tiles: [98, 98, 98], item: true, sound: 'wood', tool: { kind: 'blade', tier: 3, uses: 260 } },
  { name: 'Sunstone pick', tiles: [72, 72, 72], item: true, sound: 'wood', tool: { kind: 'pick', tier: 4, uses: 900 } },
  { name: 'Sunstone axe', tiles: [120, 120, 120], item: true, sound: 'wood', tool: { kind: 'axe', tier: 4, uses: 900 } },
  { name: 'Sunstone shovel', tiles: [124, 124, 124], item: true, sound: 'wood', tool: { kind: 'shovel', tier: 4, uses: 900 } },
  { name: 'Sunstone blade', tiles: [99, 99, 99], item: true, sound: 'wood', tool: { kind: 'blade', tier: 4, uses: 900 } },
  { name: 'Fishing rod', tiles: [106, 106, 106], item: true, sound: 'wood', tool: { kind: 'rod', tier: 1, uses: 64 } },
  // containers: right-click to open (their contents live in the game's container store, not the block)
  { name: 'Chest', tiles: [131, 132, 131], sound: 'wood' },
  { name: 'Furnace', tiles: [133, 134, 133], sound: 'hard' },
  { name: 'Coal ore', tiles: [135, 135, 135], sound: 'hard' },
  { name: 'Coal', tiles: [136, 136, 136], item: true, sound: 'hard' },
  // shaped blocks: they fill only part of their cell (see shapes.js), so they are `clear` (the faces beside them
  // still show). `stopsLight` keeps daylight from leaking through them; `passable` ones can be walked into.
  { name: 'Plank slab', tiles: [9, 9, 9], shape: 'slab', clear: true, stopsLight: true, sound: 'wood' },
  { name: 'Stone slab', tiles: [3, 3, 3], shape: 'slab', clear: true, stopsLight: true, sound: 'hard' },
  { name: 'Plank stairs', tiles: [9, 9, 9], shape: 'stair', clear: true, stopsLight: true, sound: 'wood' },
  { name: 'Stone stairs', tiles: [3, 3, 3], shape: 'stair', clear: true, stopsLight: true, sound: 'hard' },
  { name: 'Plank post', tiles: [9, 9, 9], shape: 'post', clear: true, icon: 'post', sound: 'wood' },
  { name: 'Glass pane', tiles: [140, 140, 140], shape: 'pane', clear: true, icon: 'flat', sound: 'glass' },
  { name: 'Wooden door', tiles: [9, 137, 9], shape: 'door', clear: true, stopsLight: true, icon: 'flat', iconTile: 1, sound: 'wood' },
  { name: 'Wooden door (top)', tiles: [9, 138, 9], shape: 'door', clear: true, stopsLight: true, hidden: true, drop: AIR, sound: 'wood' },
  { name: 'Ladder', tiles: [139, 139, 139], shape: 'ladder', clear: true, passable: true, icon: 'flat', sound: 'wood' },
  // Home stage: the same shapes in more materials, and the first furniture and lights
  { name: 'Pale plank slab', tiles: [59, 59, 59], shape: 'slab', clear: true, stopsLight: true, sound: 'wood' },
  { name: 'Pale plank stairs', tiles: [59, 59, 59], shape: 'stair', clear: true, stopsLight: true, sound: 'wood' },
  { name: 'Pale plank post', tiles: [59, 59, 59], shape: 'post', clear: true, icon: 'post', sound: 'wood' },
  { name: 'Plank gate', tiles: [143, 143, 143], shape: 'gate', clear: true, icon: 'flat', sound: 'wood' },
  { name: 'Pale plank gate', tiles: [144, 144, 144], shape: 'gate', clear: true, icon: 'flat', sound: 'wood' },
  { name: 'Plank trapdoor', tiles: [145, 145, 145], shape: 'trapdoor', clear: true, stopsLight: true, icon: 'flat', sound: 'wood' },
  { name: 'Pale plank trapdoor', tiles: [146, 146, 146], shape: 'trapdoor', clear: true, stopsLight: true, icon: 'flat', sound: 'wood' },
  { name: 'Wooden lattice', tiles: [147, 147, 147], shape: 'pane', clear: true, icon: 'flat', sound: 'wood' },
  { name: 'Brick slab', tiles: [10, 10, 10], shape: 'slab', clear: true, stopsLight: true, sound: 'hard' },
  { name: 'Brick stairs', tiles: [10, 10, 10], shape: 'stair', clear: true, stopsLight: true, sound: 'hard' },
  { name: 'Stone tile slab', tiles: [56, 56, 56], shape: 'slab', clear: true, stopsLight: true, sound: 'hard' },
  { name: 'Stone tile stairs', tiles: [56, 56, 56], shape: 'stair', clear: true, stopsLight: true, sound: 'hard' },
  { name: 'Basalt slab', tiles: [45, 45, 45], shape: 'slab', clear: true, stopsLight: true, sound: 'hard' },
  { name: 'Basalt stairs', tiles: [45, 45, 45], shape: 'stair', clear: true, stopsLight: true, sound: 'hard' },
  { name: 'Mossy brick slab', tiles: [57, 57, 57], shape: 'slab', clear: true, stopsLight: true, sound: 'hard' },
  { name: 'Mossy brick stairs', tiles: [57, 57, 57], shape: 'stair', clear: true, stopsLight: true, sound: 'hard' },
  { name: 'Stone wall', tiles: [3, 3, 3], shape: 'wall', clear: true, icon: 'boxes', sound: 'hard' },
  { name: 'Brick wall', tiles: [10, 10, 10], shape: 'wall', clear: true, icon: 'boxes', sound: 'hard' },
  { name: 'Stone tile wall', tiles: [56, 56, 56], shape: 'wall', clear: true, icon: 'boxes', sound: 'hard' },
  { name: 'Basalt wall', tiles: [45, 45, 45], shape: 'wall', clear: true, icon: 'boxes', sound: 'hard' },
  { name: 'Mossy brick wall', tiles: [57, 57, 57], shape: 'wall', clear: true, icon: 'boxes', sound: 'hard' },
  // lights you can walk through (`passable`), and furniture
  { name: 'Torch', tiles: [148, 148, 148], shape: 'torch', clear: true, passable: true, glow: 14, icon: 'flat', sound: 'wood' },
  { name: 'Lantern', tiles: [149, 149, 149], shape: 'lantern', clear: true, glow: 15, icon: 'flat', sound: 'glass' },
  { name: 'Plank stool', tiles: [9, 9, 9], shape: 'stool', clear: true, icon: 'boxes', sound: 'wood' },
  { name: 'Plank bench', tiles: [9, 9, 9], shape: 'bench', clear: true, icon: 'boxes', sound: 'wood' },
  { name: 'Plank table', tiles: [9, 9, 9], shape: 'table', clear: true, icon: 'boxes', sound: 'wood' },
  { name: 'Plank chair', tiles: [9, 9, 9], shape: 'chair', clear: true, icon: 'boxes', sound: 'wood' },
  { name: 'Sign', tiles: [150, 150, 150], shape: 'sign', clear: true, icon: 'flat', sound: 'wood' },
  // stones for building (not turned at random like ground blocks, so they may carry a pattern)
  { name: 'Polished stone', tiles: [151, 151, 151], sound: 'hard' },
  { name: 'Marble', tiles: [152, 152, 152], sound: 'hard' },
  { name: 'Granite', tiles: [153, 153, 153], sound: 'hard' },
  { name: 'Slate', tiles: [154, 154, 154], sound: 'hard' },
  { name: 'Limestone', tiles: [155, 155, 155], sound: 'hard' },
  { name: 'Plank shutter', tiles: [156, 156, 156], shape: 'shutter', clear: true, stopsLight: true, icon: 'flat', sound: 'wood' },
  { name: 'Rope', tiles: [157, 157, 157], shape: 'ladder', clear: true, passable: true, icon: 'flat', sound: 'leaf' },
  { name: 'Scaffolding', tiles: [9, 9, 9], shape: 'scaffold', clear: true, passable: true, icon: 'boxes', sound: 'wood' },
  { name: 'Cream rug', tiles: [158, 158, 158], shape: 'rug', clear: true, icon: 'flat', sound: 'soft' },
  { name: 'Red rug', tiles: [159, 159, 159], shape: 'rug', clear: true, icon: 'flat', sound: 'soft' },
  { name: 'Blue rug', tiles: [160, 160, 160], shape: 'rug', clear: true, icon: 'flat', sound: 'soft' },
  { name: 'Green rug', tiles: [161, 161, 161], shape: 'rug', clear: true, icon: 'flat', sound: 'soft' },
  { name: 'Throne', tiles: [162, 163, 163], shape: 'throne', clear: true, icon: 'boxes', sound: 'wood' },
  { name: 'Sawbench', tiles: [164, 165, 165], sound: 'wood' },
]

// ---- colours: sixteen dyes, and wool, stained glass, clay tile and plaster in each ----
// Each family's pictures follow the sawbench's (tiles 164 and 165) in the atlas: wool, glass, tile, plaster, dye, sixteen each.
export const COLORS = [
  ['White', [238, 236, 230]], ['Light grey', [170, 172, 178]], ['Grey', [102, 106, 114]], ['Black', [36, 36, 42]],
  ['Brown', [124, 84, 52]], ['Red', [190, 52, 52]], ['Orange', [226, 130, 44]], ['Yellow', [236, 206, 64]],
  ['Lime', [140, 206, 60]], ['Green', [58, 132, 66]], ['Cyan', [48, 160, 168]], ['Light blue', [108, 170, 232]],
  ['Blue', [56, 84, 190]], ['Purple', [130, 66, 180]], ['Magenta', [196, 76, 176]], ['Pink', [238, 150, 176]],
]
export const COLOR_TILE0 = 166
/** Block ids by colour (the same order as COLORS). White wool is Fluff and white stained glass is Glass. */
export const DYE_IDS = [], WOOL_IDS = [FLUFF], STAINED_IDS = [GLASS], CLAY_TILE_IDS = [], PLASTER_IDS = []
COLORS.forEach(([name], i) => {
  const add = (list, entry) => { BLOCKS.push(entry); list[i] = BLOCKS.length - 1 }
  const tile = (family) => COLOR_TILE0 + family * 16 + i
  add(DYE_IDS, { name: `${name} dye`, tiles: [tile(4), tile(4), tile(4)], item: true, sound: 'soft' })
  if (i > 0) add(WOOL_IDS, { name: `${name} wool`, tiles: [tile(0), tile(0), tile(0)], sound: 'snow' })
  if (i > 0) add(STAINED_IDS, { name: `${name} stained glass`, tiles: [tile(1), tile(1), tile(1)], clear: true, sound: 'glass' })
  add(CLAY_TILE_IDS, { name: `${name} clay tile`, tiles: [tile(2), tile(2), tile(2)], sound: 'hard' })
  add(PLASTER_IDS, { name: `${name} plaster`, tiles: [tile(3), tile(3), tile(3)], sound: 'hard' })
})
/** The item frame is added after the colours so none of their numbers move. It holds one thing, shown in it. */
BLOCKS.push({ name: 'Item frame', tiles: [COLOR_TILE0 + 80, COLOR_TILE0 + 80, COLOR_TILE0 + 80], shape: 'frame', clear: true, icon: 'flat', sound: 'wood' })
export const FRAME = BLOCKS.length - 1

// ---- the Home stage: more to build and furnish with. Keys in HB give each block's id by name. ----
export const HB = {}
const hb = (key, entry) => { BLOCKS.push(entry); HB[key] = BLOCKS.length - 1 }
const t3 = (a, b = a, c = b) => [a, b, c]
// structure: bars, portcullis, beams, pillars, arches, window frames
hb('BARS', { name: 'Bars', tiles: t3(HT.bars), shape: 'pane', clear: true, icon: 'flat', sound: 'hard' })
hb('PORTCULLIS', { name: 'Portcullis', tiles: t3(HT.portcullis), shape: 'pane', clear: true, icon: 'flat', sound: 'wood' })
hb('BEAM', { name: 'Timber beam', tiles: t3(6), shape: 'beam', clear: true, icon: 'boxes', sound: 'wood' })
hb('PILLAR', { name: 'Marble pillar', tiles: t3(152), shape: 'pillar', clear: true, icon: 'boxes', sound: 'hard' })
hb('ARCH', { name: 'Limestone arch', tiles: t3(155), shape: 'arch', clear: true, icon: 'boxes', sound: 'hard' })
hb('WINDOW', { name: 'Window frame', tiles: t3(9), shape: 'window', clear: true, icon: 'boxes', sound: 'wood' })
// roofs: a full block, a slab and stairs (the slope) for each
for (const [key, name, tile, sound] of [['SHINGLE', 'Shingle', HT.shingle, 'wood'], ['SLATE_ROOF', 'Slate roof', HT.slateRoof, 'hard'], ['COPPER_ROOF', 'Copper roof', HT.copperRoof, 'hard']]) {
  hb(key, { name, tiles: t3(tile), sound })
  hb(key + '_SLAB', { name: `${name} slab`, tiles: t3(tile), shape: 'slab', clear: true, stopsLight: true, sound })
  hb(key + '_STAIRS', { name: `${name} stairs`, tiles: t3(tile), shape: 'stair', clear: true, stopsLight: true, sound })
}
hb('THATCH_SLAB', { name: 'Thatch slab', tiles: t3(58), shape: 'slab', clear: true, stopsLight: true, sound: 'leaf' })
hb('THATCH_STAIRS', { name: 'Thatch stairs', tiles: t3(58), shape: 'stair', clear: true, stopsLight: true, sound: 'leaf' })
// materials
hb('MUSHROOM_PLANKS', { name: 'Mushroom planks', tiles: t3(HT.mushroomPlanks), sound: 'wood' })
hb('MIRE_PLANKS', { name: 'Mire planks', tiles: t3(HT.mirePlanks), sound: 'wood' })
hb('CARVED', { name: 'Carved stone', tiles: t3(HT.carved), sound: 'hard' })
hb('CRACKED', { name: 'Cracked stone', tiles: t3(HT.cracked), sound: 'hard' })
hb('MOSAIC', { name: 'Mosaic stone', tiles: t3(HT.mosaic), sound: 'hard' })
hb('POLISHED_BASALT', { name: 'Polished basalt', tiles: t3(HT.pbasalt), sound: 'hard' })
hb('SANDSTONE', { name: 'Sandstone', tiles: t3(HT.sandstone), sound: 'hard' })
hb('SANDSTONE_SMOOTH', { name: 'Smooth sandstone', tiles: t3(HT.sandSmooth), sound: 'hard' })
hb('SANDSTONE_CUT', { name: 'Cut sandstone', tiles: t3(HT.sandCut), sound: 'hard' })
hb('TF_PLAIN', { name: 'Timber frame', tiles: t3(HT.tfPlain), sound: 'wood' })
hb('TF_CROSS', { name: 'Cross timber frame', tiles: t3(HT.tfCross), sound: 'wood' })
hb('TF_DIAG', { name: 'Diagonal timber frame', tiles: t3(HT.tfDiag), sound: 'wood' })
hb('GRAVEL_PATH', { name: 'Gravel path', tiles: t3(HT.gravel), shape: 'path', clear: true, icon: 'flat', sound: 'sand' })
hb('COBBLE_PATH', { name: 'Cobble path', tiles: t3(HT.cobble), shape: 'path', clear: true, icon: 'flat', sound: 'hard' })
hb('BOARDWALK', { name: 'Boardwalk', tiles: t3(HT.boardwalk), shape: 'path', clear: true, icon: 'flat', sound: 'wood' })
hb('STEPPING', { name: 'Stepping stones', tiles: t3(HT.stepping), shape: 'stepping', clear: true, icon: 'flat', sound: 'hard' })
// furniture and decoration
hb('BOOKCASE', { name: 'Bookcase', tiles: [9, HT.bookcase, 9], sound: 'wood' })
hb('CUPBOARD', { name: 'Cupboard', tiles: [9, HT.cupboard, 9], sound: 'wood' })
hb('COUNTER', { name: 'Counter', tiles: [HT.counterTop, HT.counterSide, 9], shape: 'counter', clear: true, icon: 'boxes', sound: 'wood' })
hb('DISPLAY_SHELF', { name: 'Display shelf', tiles: t3(HT.shelfBack), shape: 'wallshelf', clear: true, icon: 'flat', sound: 'wood' })
hb('CURTAIN', { name: 'Curtain', tiles: t3(COLOR_TILE0), shape: 'curtain', clear: true, icon: 'flat', sound: 'snow' })
hb('BANNER', { name: 'Banner', tiles: t3(COLOR_TILE0 + 5), shape: 'banner', clear: true, icon: 'flat', sound: 'snow' })
hb('PAINTING', { name: 'Painting', tiles: t3(HT.paint0), shape: 'painting', clear: true, icon: 'flat', sound: 'wood' })
hb('MIRROR', { name: 'Mirror', tiles: t3(HT.mirror), shape: 'mirror', clear: true, icon: 'flat', sound: 'glass' })
hb('FLOWER_POT', { name: 'Flower pot', tiles: t3(HT.pot), shape: 'pot', clear: true, icon: 'boxes', sound: 'hard' })
hb('PLANTER', { name: 'Planter', tiles: t3(9), shape: 'planter', clear: true, icon: 'boxes', sound: 'wood' })
hb('HANGING_BASKET', { name: 'Hanging basket', tiles: t3(157), shape: 'basket', clear: true, icon: 'boxes', sound: 'leaf' })
hb('TOPIARY', { name: 'Topiary', tiles: t3(6), shape: 'topiary', clear: true, icon: 'boxes', sound: 'leaf' })
hb('CLOCK', { name: 'Grandfather clock', tiles: t3(9), shape: 'clock', clear: true, icon: 'boxes', sound: 'wood' })
hb('GLOBE', { name: 'Globe', tiles: t3(9), shape: 'globe', clear: true, icon: 'boxes', sound: 'wood' })
hb('VANE', { name: 'Weather vane', tiles: t3(HT.metal), shape: 'vane', clear: true, icon: 'boxes', sound: 'hard' })
hb('MUSICBOX', { name: 'Music box', tiles: t3(HT.musicbox), shape: 'musicbox', clear: true, icon: 'boxes', sound: 'wood' })
hb('STATUE', { name: 'Statue', tiles: t3(HT.statue), shape: 'statue', clear: true, icon: 'boxes', sound: 'hard' })
hb('AQUARIUM', { name: 'Aquarium', tiles: t3(11), shape: 'aquarium', clear: true, icon: 'boxes', sound: 'glass' })
hb('VIVARIUM', { name: 'Vivarium', tiles: t3(11), shape: 'vivarium', clear: true, icon: 'boxes', sound: 'glass' })
hb('MOUNT', { name: 'Trophy mount', tiles: t3(9), shape: 'mount', clear: true, icon: 'flat', sound: 'wood' })
hb('PLATE', { name: 'Name plate', tiles: t3(HT.plate), shape: 'plate', clear: true, icon: 'flat', sound: 'hard' })
// light and water
hb('CANDLE', { name: 'Candle', tiles: t3(HT.wax), shape: 'candle', clear: true, passable: true, glow: 11, icon: 'boxes', sound: 'soft' })
hb('CHANDELIER', { name: 'Chandelier', tiles: t3(HT.metal), shape: 'chandelier', clear: true, glow: 15, icon: 'boxes', sound: 'hard' })
hb('BRAZIER', { name: 'Brazier', tiles: t3(HT.metal), shape: 'brazier', clear: true, glow: 15, icon: 'boxes', sound: 'hard' })
hb('HEARTH', { name: 'Fireplace', tiles: t3(HT.hearth), shape: 'hearth', clear: true, glow: 14, icon: 'boxes', sound: 'hard' })
hb('CHIMNEY', { name: 'Chimney', tiles: t3(HT.chimney), sound: 'hard' })
hb('GLOW_STRING', { name: 'Glow string', tiles: t3(HT.glowstring), shape: 'garland', clear: true, passable: true, glow: 10, icon: 'flat', sound: 'soft' })
export const LAMP_IDS = []
COLORS.forEach(([name], i) => {
  hb('LAMP' + i, { name: `${name} crystal lamp`, tiles: t3(HT['lamp' + i]), glow: 13, sound: 'glass' })
  LAMP_IDS[i] = BLOCKS.length - 1
})
hb('FOUNTAIN', { name: 'Fountain', tiles: [HT.stepping, 10, 10], shape: 'fountain', clear: true, icon: 'boxes', sound: 'hard' })
hb('WELL', { name: 'Well', tiles: t3(10), shape: 'well', clear: true, icon: 'boxes', sound: 'hard' })
hb('WATERWHEEL', { name: 'Waterwheel', tiles: t3(9), shape: 'wheel', clear: true, icon: 'boxes', sound: 'wood' })
hb('BRIDGE', { name: 'Bridge', tiles: t3(9), shape: 'bridge', clear: true, icon: 'boxes', sound: 'wood' })
hb('DOCK', { name: 'Dock', tiles: t3(HT.boardwalk), shape: 'dock', clear: true, icon: 'boxes', sound: 'wood' })

// ---- workstations, and what they make ----
const station = (key, name, side, top, extra = {}) => hb(key, { name, tiles: [HT[top], HT[side], HT[side]], sound: 'wood', ...extra })
station('ANVIL', 'Anvil', 'anvilSide', 'anvilTop', { sound: 'hard' })
station('LOOM', 'Loom', 'loomSide', 'loomTop')
station('DYE_POT', 'Dye pot', 'dyepotSide', 'dyepotTop', { sound: 'hard' })
station('COOKING_POT', 'Cooking pot', 'potSide', 'potTop', { sound: 'hard' })
station('OVEN', 'Oven', 'ovenSide', 'ovenTop', { sound: 'hard' })
station('DRYING_RACK', 'Drying rack', 'rackSide', 'rackTop')
station('ALCHEMY', 'Alchemy table', 'alchemySide', 'alchemyTop')
station('GRINDSTONE', 'Grindstone', 'grindSide', 'grindTop', { sound: 'hard' })
station('MILLSTONE', 'Millstone', 'millSide', 'millTop', { sound: 'hard' })
station('JEWELLER', "Jeweller's bench", 'jewelSide', 'jewelTop')
station('TINKER', "Tinker's bench", 'tinkerSide', 'tinkerTop')
station('BARREL', 'Barrel', 'barrelSide', 'barrelTop')
station('BLAST_FURNACE', 'Blast furnace', 'blastSide', 'blastTop', { sound: 'hard' })
const thing = (key, name, tile, extra = {}) => hb(key, { name, tiles: t3(HT[tile]), item: true, sound: 'soft', ...extra })
thing('FLOUR', 'Flour', 'flour')
thing('BREAD', 'Bread', 'bread', { food: 8 })
thing('STEW', 'Hearty stew', 'stew', { food: 12 })
thing('CIDER', 'Cider', 'cider', { food: 4, heal: 3 })
thing('PICKLES', 'Pickles', 'pickles', { food: 5 })
thing('CHEESE', 'Cheese', 'cheese', { food: 7 })
thing('DRIED_FISH', 'Dried fish', 'driedFish', { food: 6 })
thing('JERKY', 'Jerky', 'jerky', { food: 7 })
thing('BOTTLE', 'Glass bottle', 'bottle', { sound: 'glass' })
thing('POTION_HEAL', 'Healing draught', 'potionRed', { food: 1, heal: 14, sound: 'glass' })
thing('POTION_TONIC', 'Stamina tonic', 'potionGold', { food: 12, sound: 'glass' })
thing('RING_CRYSTAL', 'Crystal ring', 'ringCrystal', { charm: 'breath' })
thing('AMULET_SUN', 'Sunstone amulet', 'amuletSun', { charm: 'hunger' })
thing('AMULET_EMBER', 'Ember amulet', 'amuletEmber', { charm: 'mending' })
thing('COMPASS', 'Compass', 'compass', { charm: 'compass' })
thing('RECIPE_SCROLL', 'Recipe scroll', 'scroll', { sound: 'leaf' })
thing('BRUSH', 'Paint brush', 'brush')
thing('CHISEL', 'Chisel', 'chisel')
thing('WAND', 'Builder wand', 'wand')
thing('BLUEPRINT', 'Blueprint book', 'blueprint', { sound: 'leaf' })
// homestead: a stand for weapons and relics, a mailbox, a judge's board, a bed and bowl for a companion, and a stone that names the homestead
hb('DISPLAY_STAND', { name: 'Display stand', tiles: t3(8), shape: 'stand', clear: true, icon: 'boxes', sound: 'wood' })
hb('MAILBOX', { name: 'Mailbox', tiles: t3(8), shape: 'mailbox', clear: true, icon: 'boxes', sound: 'wood' })
hb('JUDGE_BOARD', { name: "Garden judge's board", tiles: t3(8), shape: 'board', clear: true, icon: 'boxes', sound: 'wood' })
hb('PET_BED', { name: 'Companion bed', tiles: t3(8), shape: 'petbed', clear: true, icon: 'boxes', sound: 'soft' })
hb('PET_BOWL', { name: 'Companion bowl', tiles: t3(8), shape: 'bowl', clear: true, icon: 'boxes', sound: 'hard' })
hb('HOMESTONE', { name: 'Homestead stone', tiles: t3(HT.homestone), sound: 'hard' })
