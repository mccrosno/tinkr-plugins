// Voxel Valley: the pictures for the Home stage's blocks. This file only names them (so blocks.js can point at
// each one); homepaint.js draws them. New names go on the END of the list: a tile's number is its place here.
export const HOME_TILE0 = 247

export const HOME_TILE_NAMES = [
  'mushroomPlanks', 'mirePlanks', 'carved', 'cracked', 'mosaic', 'pbasalt', 'sandstone', 'sandSmooth', 'sandCut',
  'tfPlain', 'tfCross', 'tfDiag', 'shingle', 'slateRoof', 'copperRoof', 'gravel', 'cobble', 'boardwalk', 'stepping',
  'bars', 'portcullis', 'bookcase', 'cupboard', 'counterTop', 'counterSide', 'shelfBack',
  'paint0', 'paint1', 'paint2', 'paint3', 'mirror', 'clock', 'globe', 'metal', 'musicbox', 'pot', 'leaf', 'bloom',
  'wax', 'fire', 'glowstring', 'plate', 'statue', 'hearth', 'chimney',
  'lamp0', 'lamp1', 'lamp2', 'lamp3', 'lamp4', 'lamp5', 'lamp6', 'lamp7',
  'lamp8', 'lamp9', 'lamp10', 'lamp11', 'lamp12', 'lamp13', 'lamp14', 'lamp15',
  // workstations: a picture for the sides and one for the top of each
  'anvilSide', 'anvilTop', 'loomSide', 'loomTop', 'dyepotSide', 'dyepotTop', 'potSide', 'potTop', 'ovenSide', 'ovenTop',
  'rackSide', 'rackTop', 'alchemySide', 'alchemyTop', 'grindSide', 'grindTop', 'millSide', 'millTop', 'jewelSide', 'jewelTop',
  'tinkerSide', 'tinkerTop', 'barrelSide', 'barrelTop', 'blastSide', 'blastTop',
  // things made at them
  'flour', 'bread', 'stew', 'cider', 'pickles', 'cheese', 'driedFish', 'jerky', 'bottle', 'potionRed', 'potionGold',
  'ringCrystal', 'amuletSun', 'amuletEmber', 'compass', 'scroll',
  // builder tools
  'brush', 'chisel', 'wand', 'blueprint', 'homestone',
]

/** Tile number by name. */
export const HT = Object.fromEntries(HOME_TILE_NAMES.map((n, i) => [n, HOME_TILE0 + i]))
