// The foreground on the right: a snowy point reaching into the lake, with a log cabin,
// snow-laden pines, a woodpile, a lantern and a little jetty. It's painted on a canvas of
// its own so the aurora layers can be cut away around it.

import { canvas, glow, pine, random, rgba, vertical } from './tools.js'

/** Where the smoke leaves the chimney, in picture coordinates. */
/** How far the whole homestead is drawn in from the right edge. */
const INSET = 60
const STACK = { x: 2310, y: 930 }
export const CHIMNEY = { x: STACK.x - INSET, y: STACK.y }

const WARM = '#ffb45e'

function shape(ctx, points, fill) {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
}

function oval(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

/** A pine with snow lying along its branches. */
function snowyPine(ctx, x, base, height, seed, mood) {
  const next = random(seed)
  ctx.fillStyle = '#081523'
  pine(ctx, x, base, height, height * 0.5, next)
  const tiers = 8
  for (let i = 1; i <= tiers; i++) {
    const t = i / (tiers + 0.6)
    const y = base - height + height * t
    const reach = height * 0.25 * t * 0.92
    for (const side of [-1, 1]) {
      ctx.strokeStyle = side > 0 ? 'rgba(205, 225, 250, 0.85)' : rgba(mood.mist, 0.7)
      ctx.lineWidth = Math.max(1.5, height * 0.014 * (0.6 + next()))
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x + side * 2, y - height * 0.045)
      ctx.quadraticCurveTo(x + side * reach * 0.5, y - height * 0.02, x + side * reach * (0.75 + next() * 0.3), y + height * 0.012)
      ctx.stroke()
    }
  }
}

function bank(ctx, mood) {
  const path = new Path2D()
  path.moveTo(1560, 1300)
  path.bezierCurveTo(1660, 1240, 1790, 1232, 1900, 1212)
  path.bezierCurveTo(2040, 1186, 2250, 1215, 2390, 1180)
  path.bezierCurveTo(2470, 1160, 2560, 1140, 2660, 1128)
  path.lineTo(2660, 1460)
  path.lineTo(1930, 1460)
  path.bezierCurveTo(1900, 1385, 1800, 1370, 1700, 1345)
  path.bezierCurveTo(1630, 1332, 1570, 1325, 1560, 1300)
  path.closePath()
  ctx.fillStyle = vertical(ctx, 1150, 1440, [[0, '#a9c0e4'], [0.3, '#5d78a8'], [1, '#101d38']])
  ctx.fill(path)

  ctx.save()
  ctx.clip(path)
  // Drifts: soft light on the crests, blue hollows between them.
  const next = random(611)
  for (let i = 0; i < 46; i++) {
    const x = 1600 + next() * 1000
    const y = 1180 + next() * 240
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(3.5, 1)
    glow(ctx, 0, 0, 14 + next() * 22, i % 2 ? '#cfe0ff' : '#14264a', i % 2 ? 0.22 : 0.3)
    ctx.restore()
  }
  ctx.fillStyle = rgba(mood.mist, 0.12)
  ctx.fill(path)
  // The dark, wet edge where it meets the water.
  ctx.strokeStyle = '#0a1428'
  ctx.lineWidth = 9
  ctx.stroke(path)
  ctx.restore()
}

/** A wall of stacked logs inside the outline given, lit from below by the lamps. */
function logWall(ctx, outline, left, right, top, bottom, light) {
  ctx.save()
  shape(ctx, outline)
  ctx.clip()
  const next = random(left)
  const size = 15
  for (let y = bottom - size; y > top - size; y -= size) {
    const g = vertical(ctx, y, y + size, [
      [0, light ? '#8a5532' : '#593721'],
      [0.35, light ? '#a9683b' : '#6b4228'],
      [1, '#22130d'],
    ])
    ctx.fillStyle = g
    ctx.fillRect(left, y, right - left, size - 0.5)
    ctx.fillStyle = 'rgba(30, 14, 6, 0.35)'
    for (let i = 0; i < 7; i++) ctx.fillRect(left + next() * (right - left), y + 3 + next() * 8, 8 + next() * 30, 1.2)
  }
  ctx.restore()
}

/** The round, sawn ends of the logs at a corner. */
function logEnds(ctx, x, top, bottom) {
  for (let y = bottom - 7.5; y > top + 4; y -= 15) {
    oval(ctx, x, y, 8, 7.4, '#3a2214')
    oval(ctx, x, y, 5.6, 5.2, '#b57b48')
    oval(ctx, x, y, 2.4, 2.2, '#8a5530')
  }
}

function window_(ctx, x, y, width, height) {
  glow(ctx, x + width / 2, y + height / 2, width * 1.7, WARM, 0.42)
  ctx.fillStyle = '#2a170d'
  ctx.fillRect(x - 5, y - 5, width + 10, height + 10)
  ctx.fillStyle = vertical(ctx, y, y + height, [[0, '#fff0bd'], [0.55, '#ffc25c'], [1, '#e8872f']])
  ctx.fillRect(x, y, width, height)
  // Curtains drawn back, and the cross of the frame.
  ctx.fillStyle = 'rgba(170, 62, 38, 0.8)'
  shape(ctx, [[x, y], [x + width * 0.3, y], [x, y + height * 0.8]], ctx.fillStyle)
  shape(ctx, [[x + width, y], [x + width * 0.7, y], [x + width, y + height * 0.8]], ctx.fillStyle)
  ctx.fillStyle = '#3a2214'
  ctx.fillRect(x + width / 2 - 1.5, y, 3, height)
  ctx.fillRect(x, y + height / 2 - 1.5, width, 3)
  // Snow gathered on the sill.
  oval(ctx, x + width / 2, y + height + 6, width / 2 + 8, 4.5, '#dbe8fb')
}

function icicles(ctx, ax, ay, bx, by, seed) {
  const next = random(seed)
  ctx.fillStyle = 'rgba(205, 232, 255, 0.85)'
  for (let t = 0.04; t < 0.97; t += 0.035 + next() * 0.04) {
    const x = ax + (bx - ax) * t
    const y = ay + (by - ay) * t
    shape(ctx, [[x - 2.2, y], [x + 2.2, y], [x, y + 5 + next() * next() * 24]], ctx.fillStyle)
  }
}

/** A thick, rounded blanket of snow along a line. */
function snowRoll(ctx, points, width) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const [offset, color, thickness] of [[4, '#7f9aca', width], [-1, '#c6d8f4', width - 3], [-4, '#eef5ff', width * 0.45]]) {
    ctx.strokeStyle = color
    ctx.lineWidth = thickness
    ctx.beginPath()
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + offset) : ctx.moveTo(x, y + offset)))
    ctx.stroke()
  }
}

function chimney(ctx) {
  const left = STACK.x - 24
  const top = STACK.y + 8
  ctx.fillStyle = '#2b2a31'
  ctx.fillRect(left, top, 48, 130)
  const next = random(88)
  for (let y = top + 6; y < top + 128; y += 11) {
    for (let x = left + 6 + (next() - 0.5) * 6; x < left + 46; x += 15) {
      const tone = ['#6d6a72', '#58545e', '#7d716b', '#4b4a55'][Math.floor(next() * 4)]
      oval(ctx, Math.min(x, left + 41), y, 7 + next() * 2, 5 + next(), tone)
    }
  }
  ctx.fillStyle = '#34323a'
  ctx.fillRect(left - 5, top - 6, 58, 10)
  oval(ctx, STACK.x, top - 8, 30, 6, '#e8f1ff')
  oval(ctx, STACK.x, top - 10, 13, 3.5, '#241a18')
}

function cabin(ctx) {
  // Soft ground shadow.
  ctx.save()
  ctx.translate(2210, 1205)
  ctx.scale(6, 1)
  glow(ctx, 0, 0, 38, '#050b18', 0.7)
  ctx.restore()

  // The long side, receding to the right.
  logWall(ctx, [[2220, 1205], [2220, 1085], [2392, 1090], [2392, 1188]], 2220, 2392, 1085, 1205, false)
  window_(ctx, 2278, 1118, 34, 38)
  window_(ctx, 2338, 1116, 28, 36)
  logEnds(ctx, 2390, 1090, 1188)

  // The side of the roof, deep in snow.
  chimney(ctx)
  const roof = [[2130, 984], [2300, 998], [2418, 1096], [2236, 1096]]
  // The chimney stands behind the roof's crest line, so the roof covers its foot only.
  ctx.save()
  shape(ctx, [[2130, 1030], [2300, 1042], [2418, 1096], [2236, 1096]])
  ctx.clip()
  shape(ctx, roof, vertical(ctx, 990, 1100, [[0, '#dbe8fc'], [1, '#6f89ba']]))
  ctx.restore()
  shape(ctx, [[2130, 984], [2282, 996], [2300, 1042], [2162, 1034]], vertical(ctx, 984, 1044, [[0, '#f0f6ff'], [1, '#c3d5f2']]))
  shape(ctx, [[2300, 1042], [2282, 996], [2288, 997], [2330, 1030], [2334, 1060]], '#aac0e6')
  snowRoll(ctx, [[2236, 1094], [2300, 1097], [2360, 1093], [2416, 1096]], 13)
  icicles(ctx, 2240, 1100, 2414, 1101, 17)

  // The gable end facing us.
  const front = [[2040, 1205], [2040, 1090], [2135, 1004], [2230, 1090], [2230, 1205]]
  logWall(ctx, front, 2040, 2230, 1000, 1205, true)
  logEnds(ctx, 2041, 1090, 1205)
  logEnds(ctx, 2229, 1090, 1205)

  // A round window up in the gable.
  glow(ctx, 2135, 1060, 46, WARM, 0.45)
  oval(ctx, 2135, 1060, 17, 17, '#2a170d')
  oval(ctx, 2135, 1060, 12.5, 12.5, '#ffd176')
  ctx.fillStyle = '#3a2214'
  ctx.fillRect(2133.8, 1047, 2.4, 26)
  ctx.fillRect(2122, 1058.8, 26, 2.4)

  // Door with a lit pane and a wreath.
  ctx.fillStyle = '#25140c'
  ctx.fillRect(2112, 1129, 46, 76)
  ctx.fillStyle = '#7a3524'
  ctx.fillRect(2117, 1134, 36, 71)
  ctx.fillStyle = 'rgba(20, 8, 4, 0.4)'
  for (const x of [2126, 2135, 2144]) ctx.fillRect(x, 1134, 1.5, 71)
  ctx.strokeStyle = '#2f6b45'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(2135, 1153, 9, 0, Math.PI * 2)
  ctx.stroke()
  oval(ctx, 2135, 1162, 3, 3, '#d2453a')
  oval(ctx, 2146, 1174, 2.5, 2.5, '#ffd27a')

  window_(ctx, 2060, 1135, 34, 36)
  window_(ctx, 2176, 1135, 34, 36)

  // Roof boards and their snow.
  ctx.strokeStyle = '#24140d'
  ctx.lineWidth = 13
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(2016, 1104)
  ctx.lineTo(2135, 996)
  ctx.lineTo(2254, 1104)
  ctx.stroke()
  snowRoll(ctx, [[2016, 1093], [2060, 1054], [2135, 986], [2210, 1054], [2254, 1093]], 18)
  icicles(ctx, 2024, 1106, 2070, 1065, 5)
  icicles(ctx, 2200, 1065, 2246, 1106, 6)

  // Stone step and a lantern by the door.
  ctx.fillStyle = '#4a4650'
  ctx.fillRect(2104, 1204, 62, 8)
  oval(ctx, 2135, 1204, 32, 3, '#e2edfd')
  glow(ctx, 2167, 1143, 55, WARM, 0.7)
  ctx.fillStyle = '#1c1210'
  ctx.fillRect(2162, 1134, 10, 18)
  ctx.fillStyle = '#fff2c4'
  ctx.fillRect(2164, 1137, 6, 11)
}

function woodpile(ctx) {
  const next = random(45)
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 6 - row; i++) {
      const x = 2408 + i * 17 + row * 8.5
      const y = 1182 - row * 14
      oval(ctx, x, y, 8.5, 8, '#2e1b10')
      oval(ctx, x, y, 6, 5.5, next() > 0.5 ? '#a06c40' : '#87572f')
      oval(ctx, x, y, 2, 2, '#5f3c20')
    }
  }
  snowRoll(ctx, [[2424, 1134], [2450, 1128], [2478, 1135]], 9)
}

/** Warm light spilling from the windows and door onto the snow. */
function spill(ctx) {
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  for (const [x, y, radius, alpha] of [[2135, 1232, 62, 0.55], [2074, 1226, 34, 0.35], [2192, 1226, 34, 0.4], [2308, 1218, 36, 0.3]]) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1.9, 0.6)
    glow(ctx, 0, 0, radius, WARM, alpha)
    ctx.restore()
  }
  ctx.restore()
}

/** Footprints from the door down to a jetty with a lantern on its last post. */
function jetty(ctx) {
  const next = random(12)
  for (let i = 0; i < 22; i++) {
    const t = i / 21
    const x = 2135 - t * 365 + Math.sin(t * 5) * 28 + (i % 2) * 9
    const y = 1224 + t * 52 + (i % 2) * 5
    oval(ctx, x, y, 4.5 + t * 2, 2 + t, `rgba(18, 34, 66, ${0.42 + next() * 0.2})`)
  }
  // Light on the water around the lantern.
  for (let i = 0; i < 13; i++) {
    const width = 10 + next() * 26
    ctx.fillStyle = rgba('#ffbe6e', 0.55 * (1 - i / 13))
    ctx.fillRect(1578 - width / 2 + (next() - 0.5) * 14, 1304 + i * 7, width, 2.5)
  }
  shape(ctx, [[1566, 1280], [1760, 1262], [1772, 1278], [1574, 1298]], '#4a2e1c')
  ctx.strokeStyle = '#25160d'
  ctx.lineWidth = 2
  for (let x = 1582; x < 1760; x += 15) {
    const t = (x - 1566) / 200
    ctx.beginPath()
    ctx.moveTo(x, 1280 - t * 18)
    ctx.lineTo(x + 9, 1297 - t * 19)
    ctx.stroke()
  }
  ctx.fillStyle = '#24150d'
  for (const [x, y] of [[1574, 1297], [1650, 1290], [1726, 1283]]) ctx.fillRect(x, y, 7, 22)
  ctx.fillRect(1568, 1240, 6, 42)
  glow(ctx, 1571, 1236, 46, WARM, 0.75)
  oval(ctx, 1571, 1237, 4.5, 6, '#fff0bd')
}

/** @returns {HTMLCanvasElement} everything in the near right, on a clear background */
export function homestead(mood) {
  const [el, ctx] = canvas()
  ctx.translate(-INSET, 0)
  // Pines behind the cabin.
  for (const [x, base, height, seed] of [
    [1975, 1205, 150, 3], [2012, 1200, 232, 4], [2395, 1180, 270, 5], [2460, 1170, 380, 6], [2345, 1182, 175, 7], [2530, 1160, 300, 8],
  ]) {
    snowyPine(ctx, x, base, height, seed, mood)
  }
  bank(ctx, mood)
  spill(ctx)
  jetty(ctx)
  cabin(ctx)
  woodpile(ctx)
  // Pines in front, at the edge of the picture.
  for (const [x, base, height, seed] of [[2520, 1330, 300, 9], [2450, 1400, 190, 10], [2610, 1460, 420, 14]]) {
    snowyPine(ctx, x, base, height, seed, mood)
  }
  return el
}
