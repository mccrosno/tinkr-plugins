// Rays through the height grid: what a shot hits, and whether one point can see another. Pure code.

import { isWallCell } from './world.js'

/** The unit direction for a yaw and pitch. */
export function direction(yaw, pitch) {
  const c = Math.cos(pitch)
  return [Math.cos(yaw) * c, Math.sin(yaw) * c, Math.sin(pitch)]
}

/**
 * Follows a ray from (x, y, z) along the unit vector d until it meets a wall, floor, ceiling or
 * closed door. Returns { t, sky, cell }: the distance travelled, whether it left into open sky (so
 * there's nothing to mark), and the solid cell it ran into, or -1.
 */
export function castWorld(w, x, y, z, d, maxDist = 64, onCell = null) {
  const [dx, dy, dz] = d
  let cx = Math.floor(x)
  let cy = Math.floor(y)
  const stepX = dx < 0 ? -1 : 1
  const stepY = dy < 0 ? -1 : 1
  const deltaX = dx === 0 ? Infinity : Math.abs(1 / dx)
  const deltaY = dy === 0 ? Infinity : Math.abs(1 / dy)
  let nextX = dx === 0 ? Infinity : (dx < 0 ? x - cx : cx + 1 - x) * deltaX
  let nextY = dy === 0 ? Infinity : (dy < 0 ? y - cy : cy + 1 - y) * deltaY
  let t0 = 0
  for (let i = 0; i < 256; i++) {
    if (cx < 0 || cy < 0 || cx >= w.mw || cy >= w.mh) return { t: t0, sky: false, cell: -1 }
    const c = cy * w.mw + cx
    const outdoor = !!w.outdoor[c]
    const zIn = z + dz * t0
    if (isWallCell(w, c)) {
      if (onCell) onCell(c)
      // Above the walls around open ground there is only sky.
      return { t: t0, sky: zIn > w.skyWallTop, cell: c }
    }
    if (onCell) onCell(c)
    const floor = w.floorH[c]
    const ceil = outdoor ? Infinity : w.ceilH[c]
    // Entering below the floor or above the ceiling means it ran into the face of a step or lintel.
    if (zIn < floor - 1e-6 || zIn > ceil + 1e-6) return { t: t0, sky: false, cell: -1 }
    const t1 = Math.min(nextX, nextY, maxDist)
    const zOut = z + dz * t1
    if (zOut < floor) return { t: (floor - z) / dz, sky: false, cell: -1 }
    if (zOut > ceil) return { t: (ceil - z) / dz, sky: false, cell: -1 }
    if (t1 >= maxDist) return { t: maxDist, sky: true, cell: -1 }
    t0 = t1
    if (nextX < nextY) {
      nextX += deltaX
      cx += stepX
    } else {
      nextY += deltaY
      cy += stepY
    }
  }
  return { t: maxDist, sky: true, cell: -1 }
}

/** True if nothing solid is between the two points. */
export function canSee(w, ax, ay, az, bx, by, bz) {
  const dx = bx - ax
  const dy = by - ay
  const dz = bz - az
  const len = Math.hypot(dx, dy, dz)
  if (len < 1e-6) return true
  return castWorld(w, ax, ay, az, [dx / len, dy / len, dz / len], len).t >= len - 1e-3
}

/**
 * Where a ray first enters an upright cylinder standing at (cx, cy, base), or Infinity.
 * `radius` and `height` are the cylinder's size.
 */
export function rayCylinder(x, y, z, d, cx, cy, base, radius, height) {
  const [dx, dy, dz] = d
  const ox = x - cx
  const oy = y - cy
  const a = dx * dx + dy * dy
  if (a < 1e-9) return Infinity
  const b = ox * dx + oy * dy
  const disc = b * b - a * (ox * ox + oy * oy - radius * radius)
  if (disc < 0) return Infinity
  const root = Math.sqrt(disc)
  let t0 = (-b - root) / a
  let t1 = (-b + root) / a
  // Cut that span down to the part that is also between the bottom and the top.
  if (Math.abs(dz) < 1e-9) {
    if (z < base || z > base + height) return Infinity
  } else {
    const za = (base - z) / dz
    const zb = (base + height - z) / dz
    t0 = Math.max(t0, Math.min(za, zb))
    t1 = Math.min(t1, Math.max(za, zb))
  }
  if (t1 < t0 || t1 < 0) return Infinity
  return Math.max(0, t0)
}
