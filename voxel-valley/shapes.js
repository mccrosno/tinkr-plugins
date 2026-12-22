// Voxel Valley: blocks that fill only part of their cell. A shape is a list of boxes, each
// [x0, y0, z0, x1, y1, z1] in the cell's own 0 to 1 space, turned to the block's facing. The mesher draws
// them, physics collides with them and aiming picks them, so all three always agree about what is there.
//
// Facing (see blockstate.js) is the way the player was looking when placing the block. With facing 0
// (north, towards -z):
//   slab    the bottom half; variant bit 0 puts it in the top half instead
//   stair   rises towards the facing side (the back half is full height); bit 0 turns it upside down
//   post    a thin column that reaches out to posts and solid blocks beside it
//   pane    a thin sheet that reaches out to panes and solid blocks beside it; alone, it stands across
//           the way you faced so it works as a window
//   door    a thin panel on the facing side of its cell; bit 0 = open, swung to the west side. A door
//           is two blocks tall: the top one reads what the bottom one remembers
//   ladder  a thin board on the facing side (the wall it is fixed to), which you climb
//   gate    a fence gate: a thin leaf across the cell (across the way you faced), bit 0 = open, swung back
//           against its west hinge. Closed, you can't hop it
//   trapdoor  a thin hatch: bit 0 = open (stands up on the facing side), bit 1 = in the top of its cell
//   wall    a thick column that reaches out to walls and solid blocks beside it, like a post but heavier
//   torch   a thin stick with a flame on top; you walk through it
//   lantern a small cage of light
//   stool, bench, chair, table  furniture; a bench runs across the cell (across the way you faced), a chair has
//           its back on the side you came from. Stools, benches and chairs can be sat on
//   shutter a window shutter: a thin leaf on the facing side, bit 0 = open (folded back to the side)
//   scaffold  a climbable open frame (no collision)
//   rug     a flat woven mat; throne a chair with a tall back and arms
//   frame   an item frame on a wall (like a ladder, fixed to the wall it faces); holds one thing in its block state
//   sign    a board on a short post; it remembers its words in the block's text (see blockstate.js)
//
//   Many boxes carry a seventh entry, a name for what the box is made of ('plank', 'leaf', 'fire', 'water', 'metal'...)
//   when it differs from the block's own picture; world.js turns the name into a tile. 'cloth', 'stripe' and
//   'paint' depend on the block's small number: its colour (bits 0 to 3) and banner pattern (bits 4 and 5), or its picture.
//
// This file imports nothing, so anything can use it.

export const SHAPES = ['slab', 'stair', 'post', 'pane', 'door', 'ladder', 'gate', 'trapdoor', 'wall', 'torch', 'lantern', 'stool', 'bench', 'table', 'chair', 'sign', 'shutter', 'scaffold', 'rug', 'throne', 'frame',
  'beam', 'pillar', 'arch', 'window', 'path', 'stepping', 'counter', 'wallshelf', 'curtain', 'banner', 'painting', 'mirror', 'pot', 'planter', 'basket',
  'topiary', 'clock', 'globe', 'vane', 'musicbox', 'statue', 'aquarium', 'vivarium', 'mount', 'stand', 'plate', 'candle', 'chandelier', 'brazier', 'hearth',
  'garland', 'fountain', 'well', 'wheel', 'bridge', 'dock', 'mailbox', 'board', 'petbed', 'bowl']

/** The shapes that open and shut when used (bit 0 of their small number is "open"). */
export const OPENS = ['door', 'gate', 'trapdoor', 'shutter']
/** The shapes you can climb (hold forward or jump inside them). */
export const LADDERS = ['ladder', 'scaffold']
/** The shapes you can sit on (right-click). */
export const SEATS = ['stool', 'bench', 'chair', 'throne']

/** The shapes that reach out to neighbours of their own kind and to solid blocks (see boxesFor's `near`). */
export const JOINS = ['post', 'pane', 'wall']

/** Shapes fixed to the wall on their facing side, like a ladder. */
export const WALL_MOUNTED = ['ladder', 'frame', 'curtain', 'banner', 'painting', 'mirror', 'mount', 'plate', 'wallshelf']
/** Shapes that show one thing from your bag (kept in the block's contents) and the box it is drawn in. */
export const HOLDERS = {
  frame: [0.25, 0.25, 0.0625, 0.75, 0.75, 0.09375],
  mount: [0.1875, 0.1875, 0.0625, 0.8125, 0.8125, 0.09375],
  aquarium: [0.25, 0.3125, 0.46875, 0.75, 0.8125, 0.53125],
  vivarium: [0.25, 0.1875, 0.46875, 0.75, 0.6875, 0.53125],
  stand: [0.25, 0.5, 0.46875, 0.75, 1, 0.53125],
  bowl: [0.3125, 0.125, 0.46875, 0.6875, 0.1875, 0.53125],
}
/** Shapes that carry words (written on like a sign). */
export const WRITABLE = ['sign', 'plate']

/** What the four facings look along, as [dx, dz]: north (-z), east (+x), south (+z), west (-x). */
export const FACING_VEC = [[0, -1], [1, 0], [0, 1], [-1, 0]]

/** A box turned by `f` quarter turns clockwise (seen from above) about the middle of the cell. */
export function turnBox(b, f) {
  if (!f) return b
  const pt = (x, z) => {
    let dx = x - 0.5, dz = z - 0.5
    for (let i = 0; i < f; i++) [dx, dz] = [-dz, dx]
    return [dx + 0.5, dz + 0.5]
  }
  const [ax, az] = pt(b[0], b[2]), [bx, bz] = pt(b[3], b[5])
  const out = [Math.min(ax, bx), b[1], Math.min(az, bz), Math.max(ax, bx), b[4], Math.max(az, bz)]
  if (b.length > 6) out.push(b[6])
  return out
}

const FULL_SLAB = [0, 0, 0, 1, 0.5, 1]
const TOP_SLAB = [0, 0.5, 0, 1, 1, 1]
const POST_COLUMN = [0.375, 0, 0.375, 0.625, 1, 0.625]
const PANE_COLUMN = [0.4375, 0, 0.4375, 0.5625, 1, 0.5625]
/** One arm of a post, reaching north: two rails. */
const POST_ARM = [[0.4375, 0.375, 0, 0.5625, 0.5625, 0.375], [0.4375, 0.75, 0, 0.5625, 0.9375, 0.375]]
const POST_ARM_STOP = [0.375, 0, 0, 0.625, 1.5, 0.375]
const PANE_ARM = [0.4375, 0, 0, 0.5625, 1, 0.4375]
const WALL_COLUMN = [0.25, 0, 0.25, 0.75, 1, 0.75]
const WALL_ARM = [0.3125, 0, 0, 0.6875, 0.875, 0.25]
const WALL_ARM_STOP = [0.25, 0, 0, 0.75, 1.5, 0.25]
const GATE_SHUT = [0, 0, 0.4375, 1, 1, 0.5625]
const GATE_OPEN = [0, 0, 0, 0.125, 1, 0.5625]

/** Where the four legs of a stool stand, as [x, z] of each one's corner. */
const LEGS = [[0.1875, 0.1875], [0.6875, 0.1875], [0.1875, 0.6875], [0.6875, 0.6875]]

const CHAIR_LEGS = [[0.125, 0.125], [0.75, 0.125], [0.125, 0.75], [0.75, 0.75]]
const TABLE_LEGS = [[0.0625, 0.0625], [0.8125, 0.0625], [0.0625, 0.8125], [0.8125, 0.8125]]

/**
 * The boxes of a shaped block. `f` is its facing (0 to 3), `v` its small number, and `near` says
 * whether something to the north, east, south and west joins on (posts and panes). With `collision`
 * the boxes are the ones that stop you walking through, which is none for a ladder and a taller
 * column for a post (you can't hop a fence).
 */
export function boxesFor(shape, f = 0, v = 0, near = null, collision = false) {
  const turn = (b) => turnBox(b, f)
  switch (shape) {
    case 'slab':
      return [v & 1 ? TOP_SLAB : FULL_SLAB]
    case 'stair':
      return v & 1
        ? [TOP_SLAB, turn([0, 0, 0, 1, 0.5, 0.5])]
        : [FULL_SLAB, turn([0, 0.5, 0, 1, 1, 0.5])]
    case 'post': {
      if (collision) {
        const out = [[POST_COLUMN[0], 0, POST_COLUMN[2], POST_COLUMN[3], 1.5, POST_COLUMN[5]]]
        for (let i = 0; i < 4; i++) if (near && near[i]) out.push(turnBox(POST_ARM_STOP, i))
        return out
      }
      const out = [POST_COLUMN]
      for (let i = 0; i < 4; i++) if (near && near[i]) for (const rail of POST_ARM) out.push(turnBox(rail, i))
      return out
    }
    case 'pane': {
      const n = near || [false, false, false, false]
      const any = n.some(Boolean)
      // alone, it spans across the way it faces: east-west when facing north or south
      const arms = any ? n : f % 2 === 0 ? [false, true, false, true] : [true, false, true, false]
      const out = [PANE_COLUMN]
      for (let i = 0; i < 4; i++) if (arms[i]) out.push(turnBox(PANE_ARM, i))
      return out
    }
    case 'door':
      return [turn(v & 1 ? [0, 0, 0, 0.1875, 1, 1] : [0, 0, 0, 1, 1, 0.1875])]
    case 'ladder':
      return collision ? [] : [turn([0, 0, 0, 1, 1, 0.125])]
    case 'gate':
      // closed it is as good as a fence (too tall to hop); open, only the swung leaf is left
      if (v & 1) return [turn(GATE_OPEN)]
      return [turn(collision ? [0, 0, 0.4375, 1, 1.5, 0.5625] : GATE_SHUT)]
    case 'trapdoor':
      if (v & 1) return [turn([0, 0, 0, 1, 1, 0.1875])]
      return [v & 2 ? [0, 0.8125, 0, 1, 1, 1] : [0, 0, 0, 1, 0.1875, 1]]
    case 'wall': {
      // with no neighbours at all (an icon, the hand) it is drawn with an arm each way along its length
      const n = near || [false, true, false, true]
      const out = [WALL_COLUMN]
      for (let i = 0; i < 4; i++) if (n[i]) out.push(turnBox(collision ? WALL_ARM_STOP : WALL_ARM, i))
      if (collision) out[0] = [WALL_COLUMN[0], 0, WALL_COLUMN[2], WALL_COLUMN[3], 1.5, WALL_COLUMN[5]]
      return out
    }
    case 'torch':
      return [[0.4375, 0, 0.4375, 0.5625, 0.8125, 0.5625]]
    case 'lantern':
      return [[0.3125, 0, 0.3125, 0.6875, 0.5625, 0.6875], [0.4375, 0.5625, 0.4375, 0.5625, 0.8125, 0.5625]]
    case 'stool':
      return [[0.125, 0.3125, 0.125, 0.875, 0.5, 0.875], ...LEGS.map(([x, z]) => [x, 0, z, x + 0.125, 0.3125, z + 0.125])]
    case 'bench':
      return [turn([0, 0.3125, 0.25, 1, 0.5, 0.75]), turn([0.0625, 0, 0.3125, 0.1875, 0.3125, 0.6875]), turn([0.8125, 0, 0.3125, 0.9375, 0.3125, 0.6875])]
    case 'chair':
      // the back stands on the +z side with facing 0, so whoever sits looks the way the chair faces
      return [[0.125, 0.3125, 0.125, 0.875, 0.4375, 0.875], turn([0.125, 0.4375, 0.75, 0.875, 1.0, 0.875]),
        ...CHAIR_LEGS.map(([x, z]) => [x, 0, z, x + 0.125, 0.3125, z + 0.125])]
    case 'sign':
      return [[0.4375, 0, 0.4375, 0.5625, 0.4375, 0.5625], turn([0.0625, 0.4375, 0.4375, 0.9375, 0.875, 0.5625])]
    case 'shutter':
      // a window shutter: a thin leaf on the facing side, swung back against the wall when open
      return [turn(v & 1 ? [0, 0, 0, 0.125, 1, 0.5] : [0, 0, 0, 1, 1, 0.125])]
    case 'scaffold':
      // four corner posts and a rim top and bottom; nothing to collide with, you climb through it
      return collision ? [] : [[0, 0, 0, 0.125, 1, 0.125], [0.875, 0, 0, 1, 1, 0.125], [0, 0, 0.875, 0.125, 1, 1], [0.875, 0, 0.875, 1, 1, 1],
        [0, 0.875, 0, 1, 1, 0.125], [0, 0.875, 0.875, 1, 1, 1], [0, 0.875, 0.125, 0.125, 1, 0.875], [0.875, 0.875, 0.125, 1, 1, 0.875]]
    case 'rug':
      // a woven mat as thick as a thumbnail; you walk over it
      return [[0, 0, 0, 1, 0.0625, 1]]
    case 'throne':
      // a chair with a tall back and arms
      return [[0.125, 0.3125, 0.125, 0.875, 0.4375, 0.875], turn([0.0625, 0.4375, 0.75, 0.9375, 1, 0.9375]),
        turn([0.0625, 0.4375, 0.125, 0.1875, 0.6875, 0.75]), turn([0.8125, 0.4375, 0.125, 0.9375, 0.6875, 0.75]),
        ...CHAIR_LEGS.map(([x, z]) => [x, 0, z, x + 0.125, 0.3125, z + 0.125])]
    case 'frame':
      // a picture frame against the wall on its facing side; the item in it is drawn by the mesher
      return [turn([0.0625, 0.0625, 0, 0.9375, 0.9375, 0.0625])]
    case 'beam':
      // a ceiling beam running the way it faces
      return [turn([0.25, 0.625, 0, 0.75, 1, 1])]
    case 'pillar':
      return [[0.0625, 0, 0.0625, 0.9375, 0.125, 0.9375], [0.1875, 0.125, 0.1875, 0.8125, 0.875, 0.8125], [0.0625, 0.875, 0.0625, 0.9375, 1, 0.9375]]
    case 'arch':
      return [turn([0, 0, 0.25, 0.25, 1, 0.75]), turn([0.75, 0, 0.25, 1, 1, 0.75]), turn([0, 0.75, 0.25, 1, 1, 0.75]),
        turn([0.25, 0.5625, 0.25, 0.375, 0.75, 0.75]), turn([0.625, 0.5625, 0.25, 0.75, 0.75, 0.75])]
    case 'window':
      return [turn([0, 0, 0.375, 1, 0.125, 0.625]), turn([0, 0.875, 0.375, 1, 1, 0.625]), turn([0, 0.125, 0.375, 0.125, 0.875, 0.625]),
        turn([0.875, 0.125, 0.375, 1, 0.875, 0.625]), turn([0.4375, 0.125, 0.4375, 0.5625, 0.875, 0.5625]), turn([0.125, 0.4375, 0.4375, 0.875, 0.5625, 0.5625])]
    case 'path':
      return [[0, 0, 0, 1, 0.125, 1]]
    case 'stepping':
      return [[0.0625, 0, 0.0625, 0.4375, 0.0625, 0.4375], [0.5625, 0, 0.25, 0.9375, 0.0625, 0.625], [0.1875, 0, 0.5625, 0.5, 0.0625, 0.9375]]
    case 'counter':
      return [turn([0, 0, 0.0625, 1, 0.8125, 1]), turn([0, 0.8125, 0, 1, 0.9375, 1])]
    case 'wallshelf':
      return [turn([0, 0.1875, 0, 1, 0.8125, 0.0625]), turn([0, 0.1875, 0, 1, 0.25, 0.375, 'plank']), turn([0, 0.5, 0, 1, 0.5625, 0.375, 'plank']), turn([0, 0.8125, 0, 1, 0.875, 0.375, 'plank'])]
    case 'curtain':
      return [turn([0, 0, 0, 1, 1, 0.0625, 'cloth']), turn([0, 0.9375, 0, 1, 1, 0.125, 'plank'])]
    case 'banner': {
      const out = [turn([0.0625, 0.9375, 0, 0.9375, 1, 0.125, 'plank']), turn([0.1875, 0, 0, 0.8125, 0.9375, 0.0625, 'cloth'])]
      const pat = (v >> 4) & 3
      const s = (b) => out.push(turn([...b, 'stripe']))
      if (pat === 1 || pat === 2) s([0.4375, 0.0625, 0.0625, 0.5625, 0.9375, 0.078125])
      if (pat === 2) s([0.1875, 0.4375, 0.0625, 0.8125, 0.5625, 0.078125])
      if (pat === 3) for (const b of [[0.1875, 0.0625, 0.0625, 0.8125, 0.125, 0.078125], [0.1875, 0.8125, 0.0625, 0.8125, 0.875, 0.078125], [0.1875, 0.0625, 0.0625, 0.25, 0.875, 0.078125], [0.75, 0.0625, 0.0625, 0.8125, 0.875, 0.078125]]) s(b)
      return out
    }
    case 'painting':
      return [turn([0.0625, 0.0625, 0, 0.9375, 0.9375, 0.0625, 'paint'])]
    case 'mirror':
      return [turn([0.0625, 0.0625, 0, 0.9375, 0.9375, 0.0625])]
    case 'pot':
      return [[0.3125, 0, 0.3125, 0.6875, 0.375, 0.6875], [0.375, 0.375, 0.375, 0.625, 0.75, 0.625, 'bloom']]
    case 'planter':
      return [turn([0.0625, 0, 0.25, 0.9375, 0.375, 0.75]), turn([0.125, 0.375, 0.3125, 0.875, 0.5625, 0.6875, 'bloom'])]
    case 'basket':
      return [[0.46875, 0.5, 0.46875, 0.53125, 1, 0.53125, 'metal'], [0.25, 0.25, 0.25, 0.75, 0.5, 0.75], [0.3125, 0.5, 0.3125, 0.6875, 0.6875, 0.6875, 'bloom']]
    case 'topiary':
      return [[0.3125, 0, 0.3125, 0.6875, 0.1875, 0.6875, 'pot'], [0.4375, 0.1875, 0.4375, 0.5625, 0.3125, 0.5625], [0.1875, 0.3125, 0.1875, 0.8125, 0.9375, 0.8125, 'leaf']]
    case 'clock':
      return [turn([0.1875, 0, 0.25, 0.8125, 1, 0.75]), turn([0.3125, 0.55, 0.75, 0.6875, 0.9, 0.78125, 'clock'])]
    case 'globe':
      return [[0.3125, 0, 0.3125, 0.6875, 0.0625, 0.6875], [0.4375, 0.0625, 0.4375, 0.5625, 0.3125, 0.5625], [0.25, 0.3125, 0.25, 0.75, 0.8125, 0.75, 'globe']]
    case 'vane':
      return [[0.46875, 0, 0.46875, 0.53125, 0.8125, 0.53125], turn([0.0625, 0.75, 0.46875, 0.9375, 0.8125, 0.53125]), turn([0.84375, 0.6875, 0.4375, 0.9375, 0.875, 0.5625])]
    case 'musicbox':
      return [turn([0.1875, 0, 0.25, 0.8125, 0.375, 0.75]), turn([0.1875, 0.375, 0.25, 0.8125, 0.4375, 0.75, 'plank']), turn([0.8125, 0.1875, 0.4375, 0.9375, 0.25, 0.5625, 'metal'])]
    case 'statue':
      return [[0.1875, 0, 0.1875, 0.8125, 0.25, 0.8125, 'plank'], [0.3125, 0.25, 0.375, 0.6875, 0.5, 0.625], [0.3125, 0.5, 0.3125, 0.6875, 0.8125, 0.6875], [0.375, 0.8125, 0.375, 0.625, 1, 0.625]]
    case 'aquarium':
      return [[0, 0, 0, 1, 0.0625, 1, 'plank'], [0.0625, 0.0625, 0.0625, 0.9375, 0.875, 0.9375], [0.125, 0.0625, 0.125, 0.875, 0.7, 0.875, 'water'], [0, 0.875, 0, 1, 0.9375, 1, 'plank']]
    case 'vivarium':
      return [[0, 0, 0, 1, 0.0625, 1, 'plank'], [0.0625, 0.0625, 0.0625, 0.9375, 0.875, 0.9375], [0.125, 0.0625, 0.125, 0.875, 0.25, 0.875, 'soil'],
        [0.1875, 0.25, 0.1875, 0.375, 0.6, 0.375, 'leaf'], [0.55, 0.25, 0.5, 0.8, 0.5, 0.75, 'bloom'], [0, 0.875, 0, 1, 0.9375, 1, 'plank']]
    case 'mount':
      return [turn([0.125, 0.1875, 0, 0.875, 0.8125, 0.0625])]
    case 'stand':
      return [[0.25, 0, 0.25, 0.75, 0.0625, 0.75, 'plank'], [0.4375, 0.0625, 0.4375, 0.5625, 0.4375, 0.5625, 'plank'], [0.1875, 0.4375, 0.4375, 0.8125, 0.5, 0.5625, 'plank']]
    case 'mailbox':
      return [[0.4375, 0, 0.4375, 0.5625, 0.6, 0.5625, 'plank'], [0.2, 0.6, 0.25, 0.8, 0.9, 0.75, 'metal'], [0.75, 0.7, 0.3, 0.8, 0.95, 0.4, 'bloom']]
    case 'board':
      return [[0.0625, 0, 0.4375, 0.1875, 0.9, 0.5625, 'plank'], [0.8125, 0, 0.4375, 0.9375, 0.9, 0.5625, 'plank'], [0.0625, 0.45, 0.4375, 0.9375, 0.95, 0.5625, 'plank'], [0.125, 0.5, 0.40625, 0.875, 0.9, 0.4375, 'bloom']]
    case 'petbed':
      return [[0.0625, 0, 0.0625, 0.9375, 0.1875, 0.9375, 'plank'], [0.125, 0.1875, 0.125, 0.875, 0.28, 0.875, 'cloth']]
    case 'bowl':
      return [[0.25, 0, 0.25, 0.75, 0.0625, 0.75, 'metal'], [0.1875, 0.0625, 0.1875, 0.8125, 0.25, 0.8125, 'pot']]
    case 'plate':
      return [turn([0.15625, 0.375, 0, 0.84375, 0.625, 0.03125])]
    case 'candle':
      return [[0.4375, 0, 0.4375, 0.5625, 0.3125, 0.5625], [0.46875, 0.3125, 0.46875, 0.53125, 0.4375, 0.53125, 'fire']]
    case 'chandelier':
      return [[0.46875, 0.6875, 0.46875, 0.53125, 1, 0.53125, 'metal'], [0.125, 0.5625, 0.125, 0.875, 0.6875, 0.875],
        [0.15625, 0.6875, 0.15625, 0.25, 0.8125, 0.25, 'wax'], [0.75, 0.6875, 0.15625, 0.84375, 0.8125, 0.25, 'wax'],
        [0.15625, 0.6875, 0.75, 0.25, 0.8125, 0.84375, 'wax'], [0.75, 0.6875, 0.75, 0.84375, 0.8125, 0.84375, 'wax']]
    case 'brazier':
      return [[0.4375, 0, 0.4375, 0.5625, 0.375, 0.5625], [0.1875, 0.375, 0.1875, 0.8125, 0.5, 0.8125], [0.25, 0.5, 0.25, 0.75, 0.6875, 0.75, 'fire']]
    case 'hearth':
      return [turn([0, 0, 0.6875, 1, 1, 1]), turn([0, 0, 0, 0.1875, 1, 0.6875]), turn([0.8125, 0, 0, 1, 1, 0.6875]), turn([0.1875, 0.75, 0, 0.8125, 1, 0.6875]),
        turn([0.1875, 0, 0, 0.8125, 0.0625, 0.6875]), turn([0.3125, 0.0625, 0.3125, 0.6875, 0.4375, 0.625, 'fire'])]
    case 'garland':
      return [turn([0, 0.75, 0.4375, 1, 0.9375, 0.5625])]
    case 'fountain':
      return [[0.0625, 0, 0.0625, 0.9375, 0.125, 0.9375], [0.0625, 0.125, 0.0625, 0.9375, 0.375, 0.1875], [0.0625, 0.125, 0.8125, 0.9375, 0.375, 0.9375],
        [0.0625, 0.125, 0.1875, 0.1875, 0.375, 0.8125], [0.8125, 0.125, 0.1875, 0.9375, 0.375, 0.8125], [0.1875, 0.125, 0.1875, 0.8125, 0.3125, 0.8125, 'water'],
        [0.4375, 0.3125, 0.4375, 0.5625, 0.75, 0.5625, 'stone'], [0.3125, 0.75, 0.3125, 0.6875, 0.875, 0.6875, 'stone'], [0.4375, 0.875, 0.4375, 0.5625, 1, 0.5625, 'water']]
    case 'well':
      return [[0.125, 0, 0.125, 0.875, 0.625, 0.25], [0.125, 0, 0.75, 0.875, 0.625, 0.875], [0.125, 0, 0.25, 0.25, 0.625, 0.75], [0.75, 0, 0.25, 0.875, 0.625, 0.75],
        [0.25, 0.3125, 0.25, 0.75, 0.4375, 0.75, 'water'], turn([0.125, 0.625, 0.125, 0.1875, 1, 0.1875, 'plank']), turn([0.8125, 0.625, 0.125, 0.875, 1, 0.1875, 'plank']),
        turn([0.0625, 0.9375, 0.0625, 0.9375, 1, 0.25, 'plank'])]
    case 'wheel':
      return [turn([0.4375, 0.4375, 0.25, 0.5625, 0.5625, 0.75]), turn([0, 0.4375, 0.375, 1, 0.5625, 0.625]), turn([0.4375, 0, 0.375, 0.5625, 1, 0.625]),
        turn([0, 0.375, 0.25, 0.125, 0.625, 0.75]), turn([0.875, 0.375, 0.25, 1, 0.625, 0.75]), turn([0.375, 0, 0.25, 0.625, 0.125, 0.75]), turn([0.375, 0.875, 0.25, 0.625, 1, 0.75])]
    case 'bridge':
      return [turn([0, 0.5, 0, 1, 0.625, 1]), turn([0, 0.625, 0, 0.0625, 0.875, 1]), turn([0.9375, 0.625, 0, 1, 0.875, 1])]
    case 'dock':
      return [turn([0, 0.6875, 0, 1, 0.8125, 1]), [0, 0, 0, 0.125, 0.6875, 0.125, 'plank'], [0.875, 0, 0, 1, 0.6875, 0.125, 'plank'], [0, 0, 0.875, 0.125, 0.6875, 1, 'plank'], [0.875, 0, 0.875, 1, 0.6875, 1, 'plank']]
    case 'table':
      return [[0, 0.8125, 0, 1, 1, 1], ...TABLE_LEGS.map(([x, z]) => [x, 0, z, x + 0.125, 0.8125, z + 0.125])]
    default:
      return []
  }
}

/** Whether two boxes (each in the same space) overlap, touching not counting. */
export const boxesOverlap = (a, b) =>
  a[0] < b[3] && a[3] > b[0] && a[1] < b[4] && a[4] > b[1] && a[2] < b[5] && a[5] > b[2]

/**
 * Where a ray from `o` along `d` first enters a box that sits in the cell at (cx, cy, cz): the distance
 * along the ray, or Infinity for a miss. A ray that starts inside the box hits at 0.
 */
export function rayBox(o, d, b, cx, cy, cz) {
  let t0 = 0, t1 = Infinity
  for (let i = 0; i < 3; i++) {
    const c = i === 0 ? cx : i === 1 ? cy : cz
    const lo = b[i] + c, hi = b[i + 3] + c
    if (d[i] === 0) {
      if (o[i] < lo || o[i] > hi) return Infinity
      continue
    }
    let a = (lo - o[i]) / d[i], z = (hi - o[i]) / d[i]
    if (a > z) [a, z] = [z, a]
    if (a > t0) t0 = a
    if (z < t1) t1 = z
    if (t0 > t1) return Infinity
  }
  return t0
}
