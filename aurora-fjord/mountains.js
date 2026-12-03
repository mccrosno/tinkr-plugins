// Mountains lit pixel by pixel: moonlit and shadowed faces, gullies, snow that thins out
// with height, a tint of aurora on the snow and mist pooling at the foot.

function hash(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

function noise(x, y) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  let fx = x - ix
  let fy = y - iy
  fx *= fx * (3 - 2 * fx)
  fy *= fy * (3 - 2 * fy)
  const a = hash(ix, iy)
  const b = hash(ix + 1, iy)
  const c = hash(ix, iy + 1)
  const d = hash(ix + 1, iy + 1)
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
}

const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** The ridge's height at every column. */
function heights(line, width) {
  const out = new Float32Array(width)
  let i = 1
  for (let x = 0; x < width; x++) {
    while (i < line.length - 1 && line[i][0] < x) i++
    const [ax, ay] = line[i - 1]
    const [bx, by] = line[i]
    out[x] = ay + (by - ay) * clamp((x - ax) / (bx - ax || 1))
  }
  return out
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {[number, number][]} line  the ridge, left to right
 * @param {object} look  { rock, rockLit, snow, snowLit, glow, mist: hex colors,
 *   snowline: the height snow fades out at, haze: 0 to 1, bottom: where the range ends }
 */
export function paintRange(ctx, line, look) {
  const width = ctx.canvas.width
  const top = heights(line, width)
  const first = Math.floor(top.reduce((a, b) => Math.min(a, b))) - 1
  const height = look.bottom - first
  const layer = document.createElement('canvas')
  layer.width = width
  layer.height = height
  const target = layer.getContext('2d')
  const image = target.createImageData(width, height)
  const data = image.data

  const [rock, rockLit, snow, snowLit, glow, mist] = ['rock', 'rockLit', 'snow', 'snowLit', 'glow', 'mist'].map((k) => rgb(look[k]))
  const at = (x) => top[x < 0 ? 0 : x >= width ? width - 1 : x | 0]

  for (let row = 0; row < height; row++) {
    const y = first + row
    for (let x = 0; x < width; x++) {
      const depth = y - top[x]
      if (depth <= -1) continue
      // Spines run diagonally and wander, so look up the ridge's slope from a warped column.
      const warp = (fbm(x * 0.012, y * 0.014) - 0.5) * Math.min(150, depth * 1.1 + 18)
      const slope = (at(x + warp + 18) - at(x + warp - 18)) / 36
      // Two crossing grains of gullies, slanted rather than straight down.
      const u = x + warp * 0.8
      const gully = fbm((u + y * 0.75) * 0.03, (y - u * 0.3) * 0.009) * 0.5 + fbm((u - y * 0.7) * 0.034, (y + u * 0.3) * 0.01) * 0.5
      const grain = fbm(x * 0.11, y * 0.11)
      // The moon is to the right: ground falling away to the right faces it.
      const light = clamp(smooth(-0.3, 0.35, slope) + (gully - 0.5) * 2.2)

      const altitude = (look.snowline - y) / 220
      const cover = altitude + (gully - 0.5) * 2.6 + (grain - 0.5) * 1.1 - depth * 0.0012
      const snowy = smooth(0.1, 0.34, cover)

      let color = lerp(rock, rockLit, light * (0.45 + grain * 0.8))
      if (snowy > 0) {
        let white = lerp(snow, snowLit, light)
        // The aurora's color falls on the shaded snow.
        white = lerp(white, glow, (1 - light) * 0.24)
        color = lerp(color, white, snowy)
      }
      // A thin bright rim where the moon catches the crest.
      if (depth < 2.5 && light > 0.55) color = lerp(color, snowLit, 0.5)
      color = lerp(color, mist, clamp(smooth(look.bottom - 220, look.bottom, y) * 0.65 + look.haze))

      const i = (row * width + x) * 4
      data[i] = color[0]
      data[i + 1] = color[1]
      data[i + 2] = color[2]
      data[i + 3] = clamp(depth + 1) * 255
    }
  }
  target.putImageData(image, 0, 0)
  ctx.drawImage(layer, 0, first)
}
