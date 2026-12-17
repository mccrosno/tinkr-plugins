// Voxel Valley: what the graphics card is given. The mesh builders write six vertices of eight
// floats per face (192 bytes). Here each face becomes four corners of 16 bytes, drawn through a
// shared list of indices, and a chunk's faces are sorted so whole groups the camera can't see are
// never sent.
//
// One corner: int16 x, y, z (steps of `scale` from the mesh's origin), int16 shade code,
// uint16 u, v, uint8 sky light, block light, and two spare bytes.

import { FLOATS } from './world.js'

export const STRIDE = 16
export const NEAR_SCALE = 1 / 256 // a chunk: positions within 128 blocks of its corner
export const FAR_SCALE = 1 / 64 // a distant tile: within 512 blocks
const SWAY = 255 // the shade code of a swaying plant top (a shade of 0.921)
const QUAD = 6 * FLOATS

// groups of faces by the way they look, in the order they're stored; OTHER is the slanted plants
export const UP = 0, DOWN = 1, WEST = 2, EAST = 3, NORTH = 4, SOUTH = 5, OTHER = 6
const GROUPS = 7
/** For each direction group: which axis it faces along, and which way. */
const AXIS = [1, 1, 0, 0, 2, 2], SIGN = [1, -1, -1, 1, -1, 1]

export const shadeCode = (s) => (Math.abs(s - 0.921) < 0.0004 ? SWAY : Math.round(s * 100))
export const shadeOfCode = (c) => (c === SWAY ? 0.921 : c / 100)

const same = (a, i, j) => {
  for (let k = 0; k < 5; k++) if (a[i + k] !== a[j + k]) return false
  return true
}

/** The four corners (float offsets) of the two triangles starting at `i`, wound as they were. */
function corners(a, i, out) {
  const v1 = i + FLOATS, v2 = i + 2 * FLOATS, v3 = i + 3 * FLOATS, v4 = i + 4 * FLOATS, v5 = i + 5 * FLOATS
  if (same(a, i, v3) && same(a, v2, v4)) { out[0] = i; out[1] = v1; out[2] = v2; out[3] = v5 }
  else if (same(a, i, v3) && same(a, v1, v5)) { out[0] = i; out[1] = v4; out[2] = v5; out[3] = v2 } // a plant's back
  else throw new Error('two triangles that are not one face')
  return out
}

function writeCorner(a, f, i16, u16, u8, at, ox, oy, oz, inv) {
  const s = at >> 1
  i16[s] = Math.round((a[f] - ox) * inv)
  i16[s + 1] = Math.round((a[f + 1] - oy) * inv)
  i16[s + 2] = Math.round((a[f + 2] - oz) * inv)
  i16[s + 3] = shadeCode(a[f + 5])
  u16[s + 4] = Math.round(a[f + 3] * 65535)
  u16[s + 5] = Math.round(a[f + 4] * 65535)
  u8[at + 12] = Math.round(a[f + 6] * 255)
  u8[at + 13] = Math.round(a[f + 7] * 255)
}

/** Packs faces keeping their order, so face n starts at index 6n, as it started at vertex 6n. */
export function packQuads(floats, ox, oy, oz, scale, order) {
  const n = floats.length / QUAD
  const data = new ArrayBuffer(n * 4 * STRIDE)
  const i16 = new Int16Array(data), u16 = new Uint16Array(data), u8 = new Uint8Array(data)
  const c = [0, 0, 0, 0]
  const inv = 1 / scale
  for (let q = 0; q < n; q++) {
    corners(floats, (order ? order[q] : q) * QUAD, c)
    for (let k = 0; k < 4; k++) writeCorner(floats, c[k], i16, u16, u8, (q * 4 + k) * STRIDE, ox, oy, oz, inv)
  }
  return new Uint8Array(data)
}

/**
 * Packs a chunk's solid faces, grouped by direction, the lit ones before the ones no light reaches.
 * Returns { data, runs, planes }: runs[g] is [first index, count] for g = dark * 7 + direction;
 * planes[direction] is the plane the camera must be beyond to see any face of that direction.
 */
export function packChunk(floats, ox, oz) {
  const n = floats.length / QUAD
  const group = new Uint8Array(n)
  const sizes = new Int32Array(GROUPS * 2)
  const planes = [Infinity, -Infinity, -Infinity, Infinity, -Infinity, Infinity]
  const c = [0, 0, 0, 0]
  for (let q = 0; q < n; q++) {
    corners(floats, q * QUAD, c)
    const [a, b, d, e] = c
    let dir = OTHER
    for (let axis = 0; axis < 3; axis++) {
      const at = floats[a + axis]
      if (floats[b + axis] !== at || floats[d + axis] !== at || floats[e + axis] !== at) continue
      // which way it faces, from the winding: the cross product's part along the axis
      const i = (axis + 1) % 3, j = (axis + 2) % 3
      const up = (floats[b + i] - floats[a + i]) * (floats[d + j] - floats[a + j]) - (floats[b + j] - floats[a + j]) * (floats[d + i] - floats[a + i]) > 0
      dir = axis === 1 ? (up ? UP : DOWN) : axis === 0 ? (up ? EAST : WEST) : up ? SOUTH : NORTH
      planes[dir] = SIGN[dir] > 0 ? Math.min(planes[dir], at) : Math.max(planes[dir], at)
      break
    }
    let light = 0
    for (let k = 0; k < 4; k++) light += floats[c[k] + 6] + floats[c[k] + 7]
    group[q] = (light === 0 ? GROUPS : 0) + dir
    sizes[group[q]]++
  }
  const next = new Int32Array(GROUPS * 2)
  const runs = []
  for (let g = 0, first = 0; g < GROUPS * 2; g++) {
    next[g] = first
    runs.push([first * 6, sizes[g] * 6])
    first += sizes[g]
  }
  const order = new Int32Array(n)
  for (let q = 0; q < n; q++) order[next[group[q]]++] = q
  return { data: packQuads(floats, ox, 0, oz, NEAR_SCALE, order), runs, planes }
}

/** Which parts of a packed chunk to draw from `eye`: a list of [first index, count], joined where they touch. */
export function visibleRuns(mesh, eye, dark, out = []) {
  out.length = 0
  let end = -1
  for (let g = 0; g < (dark ? GROUPS * 2 : GROUPS); g++) {
    const [first, count] = mesh.runs[g]
    if (!count) continue
    const dir = g % GROUPS
    // a face only shows to someone on the side it looks toward
    if (dir !== OTHER && (eye[AXIS[dir]] - mesh.planes[dir]) * SIGN[dir] <= 0) continue
    if (first === end) out[out.length - 1][1] += count
    else out.push([first, count])
    end = first + count
  }
  return out
}

/** The shared indices for `n` faces: two triangles over each four corners. */
export function quadIndices(n) {
  const a = new Uint32Array(n * 6)
  for (let q = 0; q < n; q++) {
    const i = q * 6, v = q * 4
    a[i] = v; a[i + 1] = v + 1; a[i + 2] = v + 2
    a[i + 3] = v; a[i + 4] = v + 2; a[i + 5] = v + 3
  }
  return a
}
