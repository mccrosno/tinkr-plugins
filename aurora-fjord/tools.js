// Small drawing helpers shared by the painters.

export const W = 2560
export const H = 1440
export const SHORE = 1010

/** A repeatable random sequence, so the landscape is the same every time. */
export function random(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

export function canvas(width = W, height = H) {
  const el = document.createElement('canvas')
  el.width = width
  el.height = height
  return [el, el.getContext('2d')]
}

export const rgba = (hex, a) => {
  const v = parseInt(hex.slice(1), 16)
  return `rgba(${v >> 16}, ${(v >> 8) & 255}, ${v & 255}, ${a})`
}

export function vertical(ctx, top, bottom, stops) {
  const g = ctx.createLinearGradient(0, top, 0, bottom)
  for (const [at, color] of stops) g.addColorStop(at, color)
  return g
}

export function glow(ctx, x, y, radius, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, rgba(color, alpha))
  g.addColorStop(1, rgba(color, 0))
  ctx.fillStyle = g
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

export function pine(ctx, x, base, height, width, next) {
  ctx.beginPath()
  ctx.moveTo(x, base - height)
  const tiers = 9
  const side = (direction, i) => {
    const t = i / tiers
    const reach = (width / 2) * t * (0.8 + next() * 0.4)
    ctx.lineTo(x + direction * reach, base - height + height * t)
    ctx.lineTo(x + direction * reach * 0.4, base - height + height * (t - 0.02))
  }
  for (let i = 1; i <= tiers; i++) side(1, i)
  ctx.lineTo(x, base)
  for (let i = tiers; i >= 1; i--) side(-1, i)
  ctx.closePath()
  ctx.fill()
}
