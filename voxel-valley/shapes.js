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
//
// This file imports nothing, so anything can use it.

export const SHAPES = ['slab', 'stair', 'post', 'pane', 'door', 'ladder']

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
  return [Math.min(ax, bx), b[1], Math.min(az, bz), Math.max(ax, bx), b[4], Math.max(az, bz)]
}

const FULL_SLAB = [0, 0, 0, 1, 0.5, 1]
const TOP_SLAB = [0, 0.5, 0, 1, 1, 1]
const POST_COLUMN = [0.375, 0, 0.375, 0.625, 1, 0.625]
const PANE_COLUMN = [0.4375, 0, 0.4375, 0.5625, 1, 0.5625]
/** One arm of a post, reaching north: two rails. */
const POST_ARM = [[0.4375, 0.375, 0, 0.5625, 0.5625, 0.375], [0.4375, 0.75, 0, 0.5625, 0.9375, 0.375]]
const POST_ARM_STOP = [0.375, 0, 0, 0.625, 1.5, 0.375]
const PANE_ARM = [0.4375, 0, 0, 0.5625, 1, 0.4375]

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
