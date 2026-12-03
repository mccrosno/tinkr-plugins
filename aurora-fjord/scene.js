// Paints the landscape on offscreen canvases: one still picture (sky, mountains, lake) and
// two transparent aurora layers that the stylesheet cross-fades. Nothing runs per frame.

import { paintRange } from './mountains.js'
import { homestead } from './homestead.js'
import { H, SHORE, W, canvas, glow, pine, random, rgba, vertical } from './tools.js'

/** A jagged ridge through the given peaks, roughened by splitting each segment again and again. */
function ridge(points, roughness, seed) {
  const next = random(seed)
  let line = points
  let spread = roughness
  for (let pass = 0; pass < 6; pass++) {
    const out = [line[0]]
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1]
      const [bx, by] = line[i]
      out.push([(ax + bx) / 2, (ay + by) / 2 + (next() - 0.5) * spread], line[i])
    }
    line = out
    spread *= 0.52
  }
  return line
}

function silhouette(line) {
  const path = new Path2D()
  path.moveTo(line[0][0], SHORE)
  for (const [x, y] of line) path.lineTo(x, Math.min(y, SHORE))
  path.lineTo(line[line.length - 1][0], SHORE)
  path.closePath()
  return path
}

const FAR = ridge(
  [[-40, 760], [250, 560], [430, 720], [700, 450], [930, 730], [1180, 830], [1420, 660], [1650, 500], [1860, 710], [2120, 530], [2360, 690], [2600, 590]],
  120,
  11,
)
const BEHIND = ridge(
  [[-40, 700], [160, 760], [480, 600], [820, 740], [1060, 690], [1300, 780], [1530, 720], [1900, 610], [2250, 730], [2600, 700]],
  80,
  91,
)
const NEAR = ridge(
  [[-40, 760], [200, 800], [420, 900], [720, 975], [1000, SHORE], [1500, SHORE], [1800, 960], [2080, 880], [2330, 850], [2600, 780]],
  70,
  23,
)

/** The small trees along the far shore, thinning out toward the open middle. */
function treeline(ctx, color) {
  const next = random(57)
  ctx.fillStyle = color
  for (let x = -20; x < W + 20; x += 7 + next() * 9) {
    const edge = Math.min(1, Math.abs(x - 1250) / 900)
    const height = (10 + next() * 46) * (0.2 + edge)
    pine(ctx, x, SHORE + 3, height, height * 0.46, next)
  }
}

function sky(ctx, mood) {
  ctx.fillStyle = vertical(ctx, 0, SHORE, [
    [0, mood.zenith],
    [0.45, mood.sky],
    [0.82, mood.low],
    [1, mood.horizon],
  ])
  ctx.fillRect(0, 0, W, SHORE)

  const next = random(1984)
  // The Milky Way: a soft diagonal band, then a dense dusting of tiny stars inside it.
  ctx.save()
  ctx.translate(W * 0.58, H * 0.22)
  ctx.rotate(-0.5)
  ctx.filter = 'blur(40px)'
  for (let i = 0; i < 70; i++) {
    const x = (next() - 0.5) * 2400
    const y = (next() - 0.5) * 170
    glow(ctx, x, y, 60 + next() * 130, i % 3 ? '#8fa8e8' : '#d9b8e8', 0.05)
  }
  ctx.filter = 'none'
  ctx.fillStyle = '#dfe8ff'
  for (let i = 0; i < 2600; i++) {
    const x = (next() - 0.5) * 2600
    const y = (next() + next() + next() - 1.5) * 190
    ctx.globalAlpha = 0.1 + next() * 0.45
    ctx.fillRect(x, y, 1.3, 1.3)
  }
  ctx.restore()

  const colors = ['#ffffff', '#ffffff', '#ffffff', '#bcd4ff', '#ffe3c2']
  for (let i = 0; i < 900; i++) {
    const x = next() * W
    const y = next() * next() * 0.5 * SHORE + next() * 0.45 * SHORE
    ctx.fillStyle = colors[i % colors.length]
    ctx.globalAlpha = 0.25 + next() * 0.7
    ctx.beginPath()
    ctx.arc(x, y, 0.5 + next() ** 4 * 2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  // A few bright stars with a halo and fine glints.
  for (let i = 0; i < 14; i++) {
    const x = next() * W
    const y = next() * 520
    const size = 10 + next() * 16
    glow(ctx, x, y, size, '#cfe0ff', 0.55)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
    ctx.fillRect(x - size, y - 0.5, size * 2, 1)
    ctx.fillRect(x - 0.5, y - size, 1, size * 2)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(x, y, 1.8, 0, Math.PI * 2)
    ctx.fill()
  }

  // A thin crescent moon.
  const [moon, m] = canvas(160, 160)
  m.fillStyle = '#fdf3d8'
  m.beginPath()
  m.arc(80, 80, 40, 0, Math.PI * 2)
  m.fill()
  m.globalCompositeOperation = 'destination-out'
  m.beginPath()
  m.arc(62, 68, 39, 0, Math.PI * 2)
  m.fill()
  glow(ctx, 2350, 215, 230, '#cfd9f5', 0.24)
  ctx.drawImage(moon, 2270, 135)

  // Light gathering behind the far mountains.
  ctx.save()
  ctx.translate(1230, SHORE - 80)
  ctx.scale(3, 1)
  glow(ctx, 0, 0, 330, mood.dawn, 0.42)
  ctx.restore()
}

function mountains(ctx, mood) {
  const glow = mood.aurora[0]
  paintRange(ctx, BEHIND, {
    rock: mood.farFoot, rockLit: mood.farTop, snow: mood.farTop, snowLit: '#7f9cc4',
    glow, mist: mood.mist, snowline: 800, haze: 0.34, bottom: SHORE,
  })
  paintRange(ctx, FAR, {
    rock: '#0b142b', rockLit: mood.farTop, snow: '#46619a', snowLit: '#eaf4ff',
    glow, mist: mood.mist, snowline: 815, haze: 0, bottom: SHORE,
  })

  // Mist between the ranges.
  ctx.fillStyle = vertical(ctx, 830, SHORE, [[0, rgba(mood.mist, 0)], [1, rgba(mood.mist, 0.42)]])
  ctx.fillRect(0, 830, W, SHORE - 830)

  paintRange(ctx, NEAR, {
    rock: mood.nearFoot, rockLit: mood.nearTop, snow: mood.nearTop, snowLit: '#3d5a82',
    glow, mist: mood.nearFoot, snowline: 960, haze: 0, bottom: SHORE,
  })
  treeline(ctx, mood.trees)
}

function lake(ctx, scene, mood) {
  const depth = H - SHORE
  const [mirror, m] = canvas(W, depth)
  m.translate(0, SHORE)
  m.scale(1, -1)
  m.drawImage(scene, 0, 0)

  // The reflection in thin strips, each nudged sideways, more the nearer the water.
  ctx.fillStyle = mood.water
  ctx.fillRect(0, SHORE, W, depth)
  for (let y = 0; y < depth; y += 3) {
    const t = y / depth
    const shift = Math.sin(y * 0.21) * t * 9 + Math.sin(y * 0.067) * t * 14
    ctx.drawImage(mirror, 0, y, W, 3, shift, SHORE + y, W, 3)
  }
  ctx.fillStyle = vertical(ctx, SHORE, H, [[0, rgba(mood.water, 0.08)], [1, rgba(mood.water, 0.7)]])
  ctx.fillRect(0, SHORE, W, depth)

  const next = random(77)
  for (let i = 0; i < 260; i++) {
    const t = next() ** 1.6
    const length = 20 + t * 180 * next()
    ctx.fillStyle = rgba('#bfe6ff', 0.03 + next() * 0.12)
    ctx.fillRect(next() * W - length / 2, SHORE + 4 + t * (depth - 8), length, 1 + t * 1.5)
  }
}

/** Tall dark pines framing the bottom left corner. */
function foreground(ctx, mood) {
  const next = random(321)
  ctx.fillStyle = mood.front
  for (let i = 0; i < 13; i++) {
    const x = -30 + i * 34 + next() * 30
    const height = (430 - i * 27) * (0.7 + next() * 0.5)
    pine(ctx, x, H + 25, height, height * 0.4, next)
  }
}

function landscape(mood, home) {
  const [el, ctx] = canvas()
  sky(ctx, mood)
  mountains(ctx, mood)
  const [copy, c] = canvas()
  c.drawImage(el, 0, 0)
  lake(ctx, copy, mood)
  ctx.drawImage(home, 0, 0)
  foreground(ctx, mood)
  const edge = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.66)
  edge.addColorStop(0, 'rgba(1, 3, 12, 0)')
  edge.addColorStop(1, 'rgba(1, 3, 12, 0.55)')
  ctx.fillStyle = edge
  ctx.fillRect(0, 0, W, H)
  return el.toDataURL('image/jpeg', 0.92)
}

/**
 * One curtain of aurora: many thin vertical rays hanging along a wandering line, bright at
 * the lower hem and fading upward through two colors.
 */
function curtain(ctx, { base, swing, height, phase, from, to, strength }, mood) {
  const [low, middle, high] = mood.aurora
  const step = 4
  for (let x = from; x < to; x += step) {
    const t = (x - from) / (to - from)
    const fade = Math.sin(Math.PI * t) ** 0.7
    const y = base + Math.sin(x * 0.0031 + phase) * swing + Math.sin(x * 0.0087 + phase * 2.3) * swing * 0.35
    // Overlapping waves of different widths give the folds and fine rays.
    const rays =
      0.55 +
      0.25 * Math.sin(x * 0.021 + phase * 5) +
      0.2 * Math.sin(x * 0.057 + phase * 3) * Math.sin(x * 0.013 + phase)
    const tall = height * (0.55 + 0.45 * Math.sin(x * 0.0063 + phase * 1.7) ** 2) * (0.75 + rays * 0.35)
    const fine = 0.74 + 0.26 * Math.sin(x * 0.19 + Math.sin(x * 0.047 + phase) * 4)
    const alpha = Math.max(0, rays * fine * fade * strength)
    ctx.fillStyle = vertical(ctx, y - tall, y + 22, [
      [0, rgba(high, 0)],
      [0.35, rgba(high, alpha * 0.3)],
      [0.7, rgba(middle, alpha * 0.45)],
      [0.92, rgba(low, alpha)],
      [1, rgba(low, 0)],
    ])
    ctx.fillRect(x, y - tall, step + 1, tall + 22)
    ctx.fillStyle = rgba('#d9fff0', alpha * 0.34)
    ctx.fillRect(x, y + 8, step + 1, 9)
    ctx.fillStyle = rgba(mood.fringe, alpha * 0.36)
    ctx.fillRect(x, y + 19, step + 1, 16)
  }
}

function aurora(mood, home, curtains, ripple) {
  const [rays, r] = canvas()
  r.globalCompositeOperation = 'lighter'
  for (const each of curtains) curtain(r, each, mood)

  const [el, ctx] = canvas()
  ctx.globalCompositeOperation = 'lighter'
  ctx.filter = 'blur(46px)'
  ctx.globalAlpha = 0.9
  ctx.drawImage(rays, 0, 0)
  ctx.filter = 'blur(5px)'
  ctx.globalAlpha = 1
  ctx.drawImage(rays, 0, 0)
  ctx.filter = 'none'
  ctx.globalAlpha = 1

  // Keep the mountains in front of the light.
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = 'rgba(0, 0, 0, 0.9)'
  ctx.fill(silhouette(FAR))
  ctx.fillStyle = '#000'
  ctx.fill(silhouette(NEAR))
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
  ctx.fill(silhouette(BEHIND))
  ctx.fillStyle = '#000'
  treeline(ctx, '#000')
  foreground(ctx, { front: '#000' })

  // Its reflection in the lake, broken by ripples.
  const [above, a] = canvas()
  a.drawImage(el, 0, 0)
  ctx.clearRect(0, SHORE, W, H - SHORE)
  const [water, w] = canvas()
  const depth = H - SHORE
  for (let y = 0; y < depth; y += 4) {
    const t = y / depth
    const shift = Math.sin(y * 0.21 + ripple) * t * 12 + Math.sin(y * 0.067 + ripple) * t * 16
    // Squashed a little less than a true mirror, so more of the sky's color lands in the water.
    w.globalAlpha = 0.7 * (1 - t * 0.55) * ((y + ripple * 4) % 12 === 8 ? 0.78 : 1)
    w.drawImage(above, 0, SHORE - 4 - y * 1.7, W, 4, shift, SHORE + y, W, 4)
  }
  w.globalAlpha = 1
  w.globalCompositeOperation = 'destination-out'
  foreground(w, { front: '#000' })
  ctx.globalCompositeOperation = 'source-over'
  ctx.drawImage(water, 0, 0)
  // The cabin's point of land stands in front of the sky and its reflection.
  ctx.globalCompositeOperation = 'destination-out'
  ctx.drawImage(home, 0, 0)
  return el.toDataURL('image/webp', 0.9)
}

/** The stars that twinkle: their own layer, which the stylesheet fades in and out. */
function twinkles() {
  const [el, ctx] = canvas()
  const next = random(2718)
  for (let i = 0; i < 38; i++) {
    const x = next() * W
    const y = next() * 420
    const size = 5 + next() ** 3 * 12
    glow(ctx, x, y, size, '#d6e6ff', 0.75)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
    ctx.fillRect(x - size, y - 0.6, size * 2, 1.2)
    ctx.fillRect(x - 0.6, y - size, 1.2, size * 2)
  }
  return el.toDataURL('image/webp', 0.9)
}

/**
 * @param {object} mood  colors, from moods.js
 * @returns {{ still: string, stars: string, auroraA: string, auroraB: string }} data URLs
 */
export function paint(mood) {
  const home = homestead(mood)
  return {
    still: landscape(mood, home),
    auroraA: aurora(mood, home, [
      { base: 560, swing: 120, height: 470, phase: 0.6, from: -200, to: 1900, strength: 1 },
      { base: 330, swing: 80, height: 280, phase: 3.9, from: 900, to: 2800, strength: 0.7 },
    ], 0),
    stars: twinkles(),
    auroraB: aurora(mood, home, [
      { base: 520, swing: 140, height: 430, phase: 2.2, from: 100, to: 2300, strength: 0.95 },
      { base: 660, swing: 70, height: 330, phase: 5.1, from: 1200, to: 2750, strength: 0.85 },
    ], 3),
  }
}
