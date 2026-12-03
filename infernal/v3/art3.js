// Infernal v3 Act 1 sprites: hound, warden, orb, shield, and shard. All original designs.
// Copied helpers from ../art.js: canvas, ell, poly, lin, rad, star (makeSprite signature same).

import { rgb, hash, fireGlow } from '../art.js'

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

export function ell(g, x, y, rx, ry, col, rot = 0) {
  g.fillStyle = col
  g.beginPath()
  g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2)
  g.fill()
}

export function poly(g, col, ...pts) {
  g.fillStyle = col
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  g.closePath()
  g.fill()
}

export function lin(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1)
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c))
  return gr
}

export function rad(g, x, y, r, stops) {
  const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(0.01, r))
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c))
  return gr
}

function star(g, x, y, outer, inner, col, points = 8) {
  const pts = []
  for (let i = 0; i < points * 2; i++) {
    const r = i & 1 ? inner : outer
    const a = (i / (points * 2)) * Math.PI * 2
    pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r)
  }
  poly(g, col, ...pts)
}

// Draws with `draw` into a size x size canvas, adds a dark outline, and returns the pixels.
export function makeSprite(size, draw, outline = true) {
  const c = canvas(size, size)
  const g = c.getContext('2d')
  g.save()
  g.scale(size / 64, size / 64)
  draw(g)
  g.restore()
  const data = new Uint32Array(g.getImageData(0, 0, size, size).data.buffer.slice(0))
  if (outline) {
    const out = data.slice()
    const dark = rgb(10, 6, 5)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x
        if (data[i] >>> 24 >= 128) continue
        const op = (j) => data[j] >>> 24 >= 128
        if ((x > 0 && op(i - 1)) || (x < size - 1 && op(i + 1)) || (y > 0 && op(i - size)) || (y < size - 1 && op(i + size))) out[i] = dark
      }
    }
    return { s: size, d: out }
  }
  return { s: size, d: data }
}

// ---------------------------------------------------------------------------
// The hound: a lean, sooty hellhound seen from the front as it charges. Bone horns, slit eyes, a
// spiky mane, a heavy jaw full of fangs, and ember cracks across the chest. Its wind-up is easy to
// read: it crouches, its hackles rise, its jaw opens and the embers flare.

const HOUND = {
  dark: '#241816', fur: '#45302a', lite: '#6e4a3c', bone: '#ddd0b0', ember: '#ff6a18',
  hurt: { dark: '#5a3a34', fur: '#8a5e50', lite: '#b88878' },
}

// o: low (crouch), liftL/liftR (a raised paw), tilt (head knocked aside), mouth (how open),
// hot (wind-up glow), hurt (pain colors), dead (dim eyes and embers), splay (legs flat out),
// headDrop (head lower).
function drawHound(g, o) {
  const c = o.hurt ? { ...HOUND, ...HOUND.hurt } : HOUND
  const low = o.low || 0
  const splay = o.splay || 0
  const ember = o.dead ? '#7a2a10' : o.hot ? '#ffd040' : c.ember
  const eye = o.dead ? '#2a0a08' : o.hurt ? '#ffffff' : o.hot ? '#fff6b0' : '#ffc030'
  const hx = 32 + (o.tilt || 0)
  const hy = 24 + low + (o.headDrop || 0)

  // Tail, curling up behind
  poly(g, c.dark, 42, 42 + low, 54, 26 + low, 57, 28 + low, 46, 44 + low)
  poly(g, ember, 54, 26 + low, 58, 21 + low, 57, 28 + low)

  // Hind legs, seen between the front ones
  poly(g, c.dark, 27 - splay, 48 + low, 31 - splay, 48 + low, 30 - splay * 2, 62, 26 - splay * 2, 62)
  poly(g, c.dark, 37 + splay, 48 + low, 33 + splay, 48 + low, 34 + splay * 2, 62, 38 + splay * 2, 62)
  ell(g, 28 - splay * 2, 62, 3, 1.6, c.dark)
  ell(g, 36 + splay * 2, 62, 3, 1.6, c.dark)

  // Front legs: long, apart, with a paw lifted mid-stride
  const leg = (side, lift) => {
    const m = (x) => (side < 0 ? x : 64 - x)
    const s = side < 0 ? -splay * 3 : splay * 3
    poly(g, c.fur, m(18) + s, 38 + low, m(27) + s, 40 + low, m(25.5) + s * 1.4, 52 + low * 0.5 - lift, m(25) + s * 1.6, 61 - lift, m(19.5) + s * 1.6, 61 - lift, m(19) + s * 1.3, 50 - lift)
    poly(g, c.lite, m(19.5) + s, 40 + low, m(22.5) + s, 40 + low, m(21) + s * 1.3, 52 - lift)
    ell(g, m(22) + s * 1.6, 61.5 - lift, 4.5, 2.4, c.dark)
    for (const dx of [-2.8, 0, 2.8]) poly(g, c.bone, m(22 + dx) + s * 1.6 - 0.9, 62 - lift, m(22 + dx) + s * 1.6 + 0.9, 62 - lift, m(22 + dx) + s * 1.6, 64.5 - lift)
  }
  leg(-1, o.liftL || 0)
  leg(1, o.liftR || 0)

  // Deep, narrow chest
  g.fillStyle = lin(g, 0, 30 + low, 0, 56 + low, [c.fur, c.fur, c.dark])
  g.beginPath()
  g.moveTo(20, 38 + low)
  g.quadraticCurveTo(22, 30 + low, 32, 30 + low)
  g.quadraticCurveTo(42, 30 + low, 44, 38 + low)
  g.quadraticCurveTo(42, 52 + low, 32, 55 + low)
  g.quadraticCurveTo(22, 52 + low, 20, 38 + low)
  g.closePath()
  g.fill()
  // Light catching the left of the chest and a few strands of fur
  poly(g, c.lite, 21, 38 + low, 24, 33 + low, 25, 41 + low, 23, 47 + low)
  g.strokeStyle = c.dark
  g.lineWidth = 0.8
  g.beginPath()
  for (const [x, y] of [[26, 36], [38, 36], [25, 42], [39, 42], [28, 50], [36, 50]]) {
    g.moveTo(x, y + low)
    g.lineTo(x + (x < 32 ? 1 : -1), y + 3 + low)
  }
  g.stroke()
  // Ember cracks down the chest
  g.strokeStyle = ember
  g.lineWidth = 1.3
  g.beginPath()
  g.moveTo(32, 41 + low)
  g.lineTo(30.5, 45 + low)
  g.lineTo(33, 48 + low)
  g.lineTo(31.5, 52 + low)
  g.moveTo(30.5, 45 + low)
  g.lineTo(27, 46 + low)
  g.moveTo(33, 48 + low)
  g.lineTo(36.5, 48.5 + low)
  g.stroke()

  // Mane: a jagged ruff of dark fur behind the head and over the shoulders; it bristles in the wind-up
  const bristle = o.hot ? 4 : 0
  const ruff = []
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * 0.92 + (i / 14) * Math.PI * 1.16
    const r = i % 2 ? 11 : 16 + bristle
    ruff.push(hx + Math.cos(a) * r * 1.15, hy + 4 + Math.sin(a) * r)
  }
  poly(g, o.hot ? '#4a1a10' : c.dark, ...ruff)

  // Horns, curving out and up
  for (const sd of [-1, 1]) {
    poly(g, c.bone, hx + sd * 5, hy - 5, hx + sd * 11, hy - 9, hx + sd * 15, hy - 16, hx + sd * 13, hy - 17, hx + sd * 9, hy - 12, hx + sd * 3, hy - 7)
  }

  // Head: broad skull narrowing to a long muzzle
  ell(g, hx, hy - 1, 9.5, 7.5, c.fur)
  poly(g, c.fur, hx - 9, hy, hx + 9, hy, hx + 5.5, hy + 8, hx - 5.5, hy + 8)
  poly(g, c.lite, hx - 4, hy + 1, hx + 4, hy + 1, hx + 3.5, hy + 9, hx - 3.5, hy + 9)
  // An angry V of a brow between the eyes, and the eyes under it
  poly(g, c.dark, hx - 8, hy - 4.5, hx, hy - 1, hx + 8, hy - 4.5, hx + 8, hy - 3, hx, hy + 0.5, hx - 8, hy - 3)
  poly(g, eye, hx - 7.5, hy - 2.6, hx - 2.5, hy - 0.6, hx - 3.2, hy + 1, hx - 7, hy - 0.8)
  poly(g, eye, hx + 7.5, hy - 2.6, hx + 2.5, hy - 0.6, hx + 3.2, hy + 1, hx + 7, hy - 0.8)
  ell(g, hx, hy + 7.5, 2.6, 1.7, '#100806')

  // Jaw: upper fangs, the maw, the lower jaw with its own fangs
  const m = o.mouth ?? 1.5
  const jy = hy + 9
  poly(g, '#3a0606', hx - 5.5, jy, hx + 5.5, jy, hx + 4.2, jy + m, hx - 4.2, jy + m)
  if (m > 2.5) ell(g, hx, jy + m * 0.55, 2.8, m * 0.3, o.hot ? ember : '#c01818')
  poly(g, c.fur, hx - 5.5, jy + m, hx + 5.5, jy + m, hx + 3.5, jy + 3.5 + m, hx - 3.5, jy + 3.5 + m)
  for (const [dx, len] of [[-4.5, 3.4], [-1.8, 1.6], [1.8, 1.6], [4.5, 3.4]]) {
    poly(g, c.bone, hx + dx - 0.9, jy - 0.2, hx + dx + 0.9, jy - 0.2, hx + dx, jy - 0.2 + Math.min(len, m + 1.4))
    poly(g, c.bone, hx + dx - 0.8, jy + 0.2 + m, hx + dx + 0.8, jy + 0.2 + m, hx + dx, jy + 0.2 + m - Math.min(len * 0.8, m + 0.8))
  }
}

function hound(frame) {
  return makeSprite(96, (g) =>
    drawHound(g, {
      liftL: frame === 'walk0' ? 3 : 0,
      liftR: frame === 'walk1' ? 3 : 0,
      low: frame === 'wind' ? 3 : frame === 'bite' ? 1 : 0,
      mouth: frame === 'bite' ? 7 : frame === 'wind' ? 4.5 : frame === 'pain' ? 3 : 1.5,
      hot: frame === 'wind' || frame === 'bite',
      hurt: frame === 'pain',
      tilt: frame === 'pain' ? 3 : 0,
    }),
  )
}

function houndDeath(n) {
  return makeSprite(96, (g) => {
    if (n === 0) {
      // Rearing back, jaw slack
      g.translate(32, 64)
      g.rotate(-0.25)
      g.translate(-32, -64)
      drawHound(g, { hurt: true, mouth: 5, tilt: -2, headDrop: -2 })
    } else if (n === 1) {
      // Legs giving way
      drawHound(g, { hurt: true, dead: true, low: 8, splay: 2, mouth: 3, headDrop: 4 })
    } else {
      // A smouldering heap on its side
      ell(g, 32, 61, 23, 3.5, '#1a0e0c')
      g.fillStyle = lin(g, 0, 48, 0, 63, [HOUND.lite, HOUND.fur, HOUND.dark])
      g.beginPath()
      g.ellipse(30, 57, 19, 7, 0, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = '#a03a12'
      g.lineWidth = 1.2
      g.beginPath()
      g.moveTo(20, 55)
      g.lineTo(26, 58)
      g.lineTo(31, 55)
      g.lineTo(38, 59)
      g.stroke()
      for (const [x, y] of [[13, 60], [18, 62], [42, 62], [47, 60]]) poly(g, HOUND.dark, x - 2, y - 3, x + 2, y - 3, x + 3, y + 2, x - 3, y + 2)
      ell(g, 49, 55, 7, 5, HOUND.fur)
      poly(g, HOUND.bone, 50, 51, 58, 44, 59, 46, 53, 52)
      poly(g, HOUND.bone, 47, 51, 51, 43, 52, 45, 49, 52)
      poly(g, '#2a0a08', 52, 55, 56, 54.5, 55, 56)
      poly(g, HOUND.bone, 53, 58, 55, 58, 54, 60)
    }
  })
}

// ---------------------------------------------------------------------------
// The warden: giant cultist kin, 1.6 height

function warden(frame) {
  return makeSprite(96, (g) => {
    const pain = frame === 'pain'
    const robeA = pain ? '#8a6a5a' : '#5a4030'
    const robeB = pain ? '#6a4a38' : '#3a2420'
    const step = frame === 'walk1' ? 3 : frame === 'walk0' ? -1 : 0
    const aiming = frame === 'aim' || frame === 'fire'
    const casting = frame === 'cast'

    // Legs and boots (taller than cultist)
    g.fillStyle = '#25231f'
    g.fillRect(23 - step, 48, 8, 14)
    g.fillRect(33 + step, 48, 8, 14)
    g.fillStyle = '#12100e'
    g.fillRect(21 - step, 60, 11, 4)
    g.fillRect(32 + step, 60, 11, 4)

    // Robe
    g.fillStyle = lin(g, 16, 0, 48, 0, [robeB, robeA, robeA, robeB])
    g.beginPath()
    g.moveTo(20, 24)
    g.lineTo(44, 24)
    g.lineTo(50, 54)
    g.lineTo(42, 52)
    g.lineTo(32, 55)
    g.lineTo(22, 52)
    g.lineTo(14, 54)
    g.closePath()
    g.fill()

    // Belt
    g.fillStyle = '#16120f'
    g.fillRect(18, 42, 28, 3)
    g.fillStyle = '#9a8a60'
    g.fillRect(30, 42, 4, 3)

    // Shoulder plates (metal, larger than cultist)
    g.fillStyle = lin(g, 0, 20, 0, 32, ['#c8cad8', '#7c8290', '#4c5460'])
    g.beginPath()
    g.ellipse(20, 26, 8, 5, -0.3, 0, Math.PI * 2)
    g.fill()
    g.beginPath()
    g.ellipse(44, 26, 8, 5, 0.3, 0, Math.PI * 2)
    g.fill()

    g.fillStyle = '#e0e4f0'
    g.fillRect(18, 23, 2.5, 1.5)
    g.fillRect(45.5, 23, 2.5, 1.5)

    // Arms and hands
    if (aiming) {
      // Rifle at viewer
      poly(g, robeA, 22, 28, 28, 25, 34, 36, 28, 40)
      poly(g, robeA, 42, 28, 36, 25, 32, 36, 38, 40)
      g.fillStyle = '#2b2e33'
      g.fillRect(27, 30, 14, 10)
      g.fillStyle = '#4c525a'
      g.fillRect(27, 30, 14, 2.5)
      g.fillStyle = '#5a3a20'
      g.fillRect(36, 37, 6, 7)
      ell(g, 33, 34, 3, 3, '#0a0a0a')
      ell(g, 32.4, 33.2, 1, 1, '#3a3e44')
      if (frame === 'fire') {
        star(g, 33, 34, 14, 5, '#ffb020')
        star(g, 33, 34, 7.5, 3, '#fff4c0')
      }
      // Glow on visor as warning
      if (frame === 'aim') {
        ell(g, 33, 34, 4, 3.5, 'rgba(255,100,50,0.3)')
      }
    } else if (casting) {
      // Both hands raised to throw orb
      poly(g, robeA, 20, 28, 26, 24, 24, 38, 18, 42)
      poly(g, robeA, 44, 28, 38, 24, 40, 38, 46, 42)
      ell(g, 25, 20, 3, 3.5, robeA)
      ell(g, 39, 20, 3, 3.5, robeA)
      ell(g, 25, 20, 1.5, 1.8, '#c8b8a8')
      ell(g, 39, 20, 1.5, 1.8, '#c8b8a8')
    } else {
      // Rifle held across body (like cultist)
      g.save()
      g.translate(32, 38)
      g.rotate(-0.6)
      g.fillStyle = '#5a3a20'
      g.fillRect(-16, -2.5, 11, 5)
      g.fillStyle = '#2b2e33'
      g.fillRect(-6, -3, 26, 5)
      g.fillStyle = '#4c525a'
      g.fillRect(-6, -3, 26, 1.5)
      g.restore()
      poly(g, robeA, 19, 26, 25, 24, 30, 40, 24, 43)
      poly(g, robeA, 45, 26, 39, 24, 36, 40, 42, 43)
      ell(g, 26, 40, 3, 2.5, '#8a6a52')
      ell(g, 40, 36, 3, 2.5, '#8a6a52')
    }

    // Crown/horns at top of head (over the hood)
    const tilt = pain ? 0.3 : 0
    g.save()
    g.translate(32, 15)
    g.rotate(tilt)

    // Hood and face
    g.fillStyle = lin(g, -2, -4, -2, 12, [robeA, robeB])
    g.beginPath()
    g.ellipse(0, 2, 10, 11, 0, 0, Math.PI * 2)
    g.fill()
    poly(g, robeB, -10, 4, 0, -13, 10, 4)
    g.fillStyle = robeA
    g.beginPath()
    g.ellipse(0, 1, 10, 10, 0, Math.PI, Math.PI * 2)
    g.fill()

    // Crown: pointed central spike and two smaller spikes
    g.fillStyle = '#d4af37'
    poly(g, '#d4af37', -1, -16, 1, -16, 0, -24)
    poly(g, '#c89830', -6, -12, -4, -12, -5, -17)
    poly(g, '#c89830', 6, -12, 4, -12, 5, -17)
    g.fillStyle = '#8a7a20'
    poly(g, '#8a7a20', -1, -16, 1, -16, 0, -20)

    // Face
    ell(g, 0, 4, 7, 7, '#0b0807')

    // Visor (glowing)
    g.fillStyle = pain ? '#ffffff' : '#ff3a20'
    g.fillRect(-6, 2, 12, 2.5)
    g.fillStyle = pain ? 'rgba(255,255,255,0.5)' : 'rgba(255,100,60,0.5)'
    g.fillRect(-7, 0, 14, 5)

    g.restore()
  })
}

function wardenDeath(n) {
  return makeSprite(96, (g) => {
    if (n === 0) {
      // Thrown back, crown falling
      g.save()
      g.translate(32, 60)
      g.rotate(0.35)
      g.fillStyle = lin(g, -13, 0, 13, 0, ['#3a2420', '#5a4030', '#3a2420'])
      poly(g, g.fillStyle, -13, -40, 11, -40, 15, 0, -15, 0)
      ell(g, -1, -46, 9, 10, '#3a2420')
      ell(g, -1, -44, 6, 6, '#0b0807')
      g.fillStyle = '#8a1808'
      g.fillRect(-6, -45, 10, 2.5)
      ell(g, 3, -26, 6, 7, '#9a2010')
      g.restore()
      // Crown floating
      g.fillStyle = '#d4af37'
      poly(g, '#d4af37', 48, 12, 50, 12, 49, 4)
      poly(g, '#c89830', 44, 16, 46, 16, 45, 10)
    } else if (n === 1) {
      // Collapsed on knees
      ell(g, 32, 61, 20, 3.5, '#5a0a08')
      g.fillStyle = lin(g, 14, 0, 50, 0, ['#3a2420', '#5a4030', '#3a2420'])
      poly(g, g.fillStyle, 16, 62, 22, 44, 42, 46, 50, 62)
      ell(g, 31, 43, 8, 7, '#3a2420')
      ell(g, 31, 44, 5, 4, '#0b0807')
      ell(g, 34, 52, 5, 3.5, '#9a2010')
    } else {
      // Dead on ground
      ell(g, 32, 61, 26, 3.5, '#5a0a08')
      ell(g, 20, 60, 9, 2.5, '#7a1810')
      g.fillStyle = lin(g, 10, 0, 50, 0, ['#3a2420', '#5a4030', '#3a2420'])
      poly(g, g.fillStyle, 12, 58, 46, 55, 50, 63, 12, 63)
      ell(g, 50, 59, 7, 5, '#3a2420')
      ell(g, 51, 59, 4, 2.5, '#0b0807')
      g.fillStyle = '#2b2e33'
      g.fillRect(4, 59, 11, 2.5)
      g.fillStyle = '#5a3a20'
      g.fillRect(0, 59, 4, 3)
    }
  })
}

// ---------------------------------------------------------------------------
// Orbs: the Warden's projectile (slow and glowing), and the punched-back version

function orb(frame) {
  return makeSprite(64, (g) => {
    const isBack = frame === 'orbback0' || frame === 'orbback1'
    const isBright = frame === 'orb1' || frame === 'orbback1'

    if (isBack) {
      // Punched-back orb: green energy ball
      const core = isBright ? '#20ff40' : '#10d030'
      const outer = isBright ? '#40ff60' : '#20e040'

      // Outer glow
      g.fillStyle = outer
      ell(g, 32, 32, 16, 16, outer)

      // Core
      g.fillStyle = lin(g, 24, 24, 40, 40, [core, outer])
      ell(g, 32, 32, 10, 10, g.fillStyle)

      // Bright spot
      ell(g, 30, 30, 2.5, 2.5, '#ffffff')
    } else {
      // Original orb: violet with crackling spikes
      const core = isBright ? '#b040ff' : '#8020cc'
      const outer = isBright ? '#d070ff' : '#a040ee'

      // Outer glow (dimmer)
      g.fillStyle = 'rgba(160, 64, 255, 0.4)'
      ell(g, 32, 32, 18, 18, 'rgba(160, 64, 255, 0.4)')

      // Core
      g.fillStyle = lin(g, 24, 24, 40, 40, [core, outer])
      ell(g, 32, 32, 11, 11, g.fillStyle)

      // Crackling spikes around the orb
      g.strokeStyle = isBright ? '#ff80ff' : '#c060ff'
      g.lineWidth = 1.2
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        const baseLen = 7
        const len = baseLen + (isBright ? 1.5 : 0.5)
        const x1 = 32 + Math.cos(a) * 11
        const y1 = 32 + Math.sin(a) * 11
        const x2 = 32 + Math.cos(a) * (11 + len)
        const y2 = 32 + Math.sin(a) * (11 + len)
        g.beginPath()
        g.moveTo(x1, y1)
        g.lineTo(x2, y2)
        g.stroke()
      }

      // Inner bright spot
      ell(g, 30, 30, 2, 2, isBright ? '#ffffff' : '#e0c0ff')
    }
  }, false)
}

// ---------------------------------------------------------------------------
// Shield: lattice over the Warden (mostly transparent)

// A dome of diagonal lattice with a bright rim, centered on the sprite. The two frames slide the
// lattice so it shimmers. (makeSprite's coordinates run 0 to 64 whatever the size.)
function shield(shift) {
  return makeSprite(96, (g) => {
    const dome = () => {
      g.beginPath()
      g.ellipse(32, 33, 27, 30, 0, 0, Math.PI * 2)
    }
    g.save()
    dome()
    g.clip()
    g.strokeStyle = '#40f0ff'
    g.lineWidth = 0.7
    for (let k = -70; k <= 70; k += 9) {
      g.beginPath()
      g.moveTo(k + shift, 0)
      g.lineTo(k + shift + 64, 64)
      g.moveTo(k - shift + 64, 0)
      g.lineTo(k - shift, 64)
      g.stroke()
    }
    g.restore()
    g.strokeStyle = '#c0ffff'
    g.lineWidth = 1.5
    dome()
    g.stroke()
  }, false)
}

// ---------------------------------------------------------------------------
// The Warden's bolt: a small white-hot slug in a red glow, unlike the orange fireball and violet orb.
function boltSprite(bright) {
  return makeSprite(64, (g) => {
    ell(g, 32, 32, 13, 13, bright ? '#ff3020' : '#e01810')
    ell(g, 32, 32, 8, 8, bright ? '#ffd060' : '#ffb040')
    ell(g, 32, 32, 4, 4, '#ffffff')
  })
}

// A brand: one of the rune stones that ring a circle on the floor before it erupts.
function brandSprite(bright) {
  return makeSprite(64, (g) => {
    poly(g, bright ? '#ff4030' : '#b01818', 32, 10, 42, 40, 32, 58, 22, 40)
    poly(g, bright ? '#ffe080' : '#ff7040', 32, 22, 37, 40, 32, 50, 27, 40)
  })
}

// Shard: a health/armor shard on the ground (small)

function shard() {
  return makeSprite(64, (g) => {
    // Sharp crystal shape
    g.fillStyle = lin(g, 20, 20, 44, 44, ['#ffeb3b', '#ffc107', '#ff9800'])
    poly(g, g.fillStyle, 32, 16, 44, 32, 32, 48, 20, 32)

    // Inner glow
    g.fillStyle = '#fffde7'
    poly(g, '#fffde7', 32, 20, 40, 32, 32, 44, 24, 32)

    // Bright spot
    ell(g, 30, 28, 2, 2.5, '#ffffff')
  }, false)
}

// ---------------------------------------------------------------------------
// Apply a subtle secret variant to a wall texture

export function secretVariant(pixels, seed) {
  const out = new Uint32Array(pixels.length)
  out.set(pixels)

  // Pick ONE feature type based on seed: 0=crack, 1=scorch, 2=brick
  const featureType = seed % 3

  // Create a subtle, findable difference with ONE readable feature
  let pixelsChanged = 0

  if (featureType === 0) {
    // Jagged crack: a diagonal line with noise
    const startX = 10 + (seed * 7) % 20
    const startY = 10 + (seed * 11) % 20
    for (let len = 0; len < 30; len++) {
      const x = startX + len + (hash(len, seed, 100) - 0.5) * 2
      const y = startY + len * 0.6 + (hash(len, seed, 101) - 0.5) * 2
      const xi = Math.round(x)
      const yi = Math.round(y)
      if (xi < 0 || xi >= 64 || yi < 0 || yi >= 64) continue
      const i = yi * 64 + xi
      const p = pixels[i]
      if ((p >>> 24) < 32) continue
      // Darken for crack
      const darken = 0.5
      const r = ((p & 0xff) * darken) | 0
      const g = (((p >> 8) & 0xff) * darken) | 0
      const b = (((p >> 16) & 0xff) * darken) | 0
      const a = (p >>> 24)
      out[i] = (a << 24) | (b << 16) | (g << 8) | r
      pixelsChanged++
    }
  } else if (featureType === 1) {
    // Scorch mark: a cluster of darkening
    const cx = 20 + (seed * 13) % 24
    const cy = 20 + (seed * 17) % 24
    for (let dy = -8; dy <= 8; dy++) {
      for (let dx = -8; dx <= 8; dx++) {
        const dist = Math.sqrt(dx * dx + dy * dy)
        const noiseVal = hash(cx + dx, cy + dy, seed)
        // Only apply to pixels within distance, with noise creating organic shape
        if (dist > 8 || noiseVal < 0.4) continue
        const x = cx + dx
        const y = cy + dy
        if (x < 0 || x >= 64 || y < 0 || y >= 64) continue
        const i = y * 64 + x
        const p = pixels[i]
        if ((p >>> 24) < 32) continue
        // Reddish darkening for scorch
        const strength = (1 - dist / 8) * (0.3 + noiseVal * 0.3)
        const r = Math.min(255, ((p & 0xff) * (1 - strength * 0.4)) + strength * 60) | 0
        const g = ((p >> 8) & 0xff) * (1 - strength * 0.5) | 0
        const b = ((p >> 16) & 0xff) * (1 - strength * 0.6) | 0
        const a = (p >>> 24)
        out[i] = (a << 24) | (b << 16) | (g << 8) | r
        pixelsChanged++
      }
    }
  } else {
    // Slipped brick edge: a subtle horizontal line with brightening
    const y = 15 + (seed * 19) % 34
    for (let x = 10; x < 54; x++) {
      const noiseVal = hash(x, y, seed)
      if (noiseVal < 0.3) continue
      const i = y * 64 + x
      const p = pixels[i]
      if ((p >>> 24) < 32) continue
      // Slight brightening for brick edge
      const brighten = 1 + (noiseVal - 0.3) * 0.2
      const r = Math.min(255, ((p & 0xff) * brighten)) | 0
      const g = Math.min(255, (((p >> 8) & 0xff) * brighten)) | 0
      const b = Math.min(255, (((p >> 16) & 0xff) * brighten)) | 0
      const a = (p >>> 24)
      out[i] = (a << 24) | (b << 16) | (g << 8) | r
      pixelsChanged++
    }
  }

  return out
}

// ---------------------------------------------------------------------------
// Export all sprites

export function buildAct1Sprites() {
  return {
    hound_walk0: hound('walk0'),
    hound_walk1: hound('walk1'),
    hound_wind: hound('wind'),
    hound_bite: hound('bite'),
    hound_pain: hound('pain'),
    hound_die0: houndDeath(0),
    hound_die1: houndDeath(1),
    hound_die2: houndDeath(2),

    warden_walk0: warden('walk0'),
    warden_walk1: warden('walk1'),
    warden_aim: warden('aim'),
    warden_fire: warden('fire'),
    warden_cast: warden('cast'),
    warden_pain: warden('pain'),
    warden_die0: wardenDeath(0),
    warden_die1: wardenDeath(1),
    warden_die2: wardenDeath(2),

    orb0: orb('orb0'),
    orb1: orb('orb1'),
    orbback0: orb('orbback0'),
    orbback1: orb('orbback1'),

    shield0: shield(0),
    shield1: shield(4),

    shard: shard(),

    bolt0: boltSprite(false),
    bolt1: boltSprite(true),
    brand0: brandSprite(false),
    brand1: brandSprite(true),
  }
}

// ---------------------------------------------------------------------------
// Lava: molten orange with dark crust plates drifting on it, tiling every 64 pixels.

export function lavaNoise(x, y, cell, seed) {
  const n = 64 / cell
  const fx = x / cell
  const fy = y / cell
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const sx = (fx - x0) * (fx - x0) * (3 - 2 * (fx - x0))
  const sy = (fy - y0) * (fy - y0) * (3 - 2 * (fy - y0))
  const w = (v) => ((v % n) + n) % n
  const a = hash(w(x0), w(y0), seed)
  const b = hash(w(x0 + 1), w(y0), seed)
  const c = hash(w(x0), w(y0 + 1), seed)
  const d = hash(w(x0 + 1), w(y0 + 1), seed)
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
}

export function lavaTexture() {
  const t = new Uint32Array(64 * 64)
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const f = lavaNoise(x, y, 16, 301) * 0.55 + lavaNoise(x, y, 8, 302) * 0.3 + lavaNoise(x, y, 4, 303) * 0.15
      // Bright where the noise is low (the cracks between plates), dark crust where it's high.
      const heat = Math.max(0, Math.min(1, (0.62 - f) * 3.2))
      const crust = 1 - heat
      const r = 255 * heat + 70 * crust
      const g = 40 + 190 * heat * heat + 18 * crust
      const b = 10 + 60 * Math.pow(heat, 4) + 10 * crust
      t[y * 64 + x] = rgb(r | 0, Math.min(255, g) | 0, Math.min(255, b) | 0)
    }
  }
  return t
}

// Ash: dark cracked basalt for hell's floors. Unlike the shared rock floor it has no glowing veins,
// so lava is the only thing on the ground that glows.
export function ashTexture() {
  const t = new Uint32Array(64 * 64)
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const f = lavaNoise(x, y, 16, 311) * 0.5 + lavaNoise(x, y, 8, 312) * 0.3 + lavaNoise(x, y, 4, 313) * 0.2
      const crack = Math.abs(lavaNoise(x, y, 16, 314) - 0.5) < 0.025
      const k = crack ? 0.35 : 0.55 + 0.6 * f
      t[y * 64 + x] = rgb((58 * k) | 0, (40 * k) | 0, (38 * k) | 0)
    }
  }
  return t
}
