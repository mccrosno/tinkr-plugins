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

function ell(g, x, y, rx, ry, col, rot = 0) {
  g.fillStyle = col
  g.beginPath()
  g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2)
  g.fill()
}

function poly(g, col, ...pts) {
  g.fillStyle = col
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  g.closePath()
  g.fill()
}

function lin(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1)
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c))
  return gr
}

function rad(g, x, y, r, stops) {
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
function makeSprite(size, draw, outline = true) {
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
// The hound: four-legged beast, low profile, seen from the front

function hound(frame) {
  return makeSprite(96, (g) => {
    const pain = frame === 'pain'
    const furA = pain ? '#d47a5a' : '#c04a2a'
    const furB = pain ? '#a85a3a' : '#8a2810'
    const eye = pain ? '#ffffff' : '#ff8030'
    const bite = frame === 'bite'
    const wind = frame === 'wind'
    const crouch = wind ? 2 : 0
    const step = frame === 'walk1' ? 3 : frame === 'walk0' ? -3 : 0

    // Wide hunched shoulders/back with spines
    g.fillStyle = lin(g, 18, 32, 46, 42, [furA, furA, furB])
    g.beginPath()
    g.moveTo(16, 48)
    g.quadraticCurveTo(20, 36, 28, 32)
    g.quadraticCurveTo(32, 28, 36, 32)
    g.quadraticCurveTo(44, 36, 48, 48)
    g.quadraticCurveTo(44, 50, 32, 50)
    g.quadraticCurveTo(20, 50, 16, 48)
    g.closePath()
    g.fill()

    // Spines along back (5 of them)
    for (let i = 0; i < 5; i++) {
      const x = 20 + i * 5.2
      const baseY = 32 + (i === 2 ? -2 : 0)
      ell(g, x, baseY - 3 - crouch * 0.5, 1.5, 3, furB)
    }

    // Front left leg, spread and clawed
    poly(g, furA, 20 - step, 50, 22 - step, 50, 24 - step, 60, 20 - step, 64)
    poly(g, '#c08860', 18 - step, 64, 20 - step, 60, 22 - step, 64)

    // Front right leg, spread and clawed
    poly(g, furA, 44 + step, 50, 42 + step, 50, 40 + step, 60, 44 + step, 64)
    poly(g, '#c08860', 46 + step, 64, 44 + step, 60, 42 + step, 64)

    // Back legs
    poly(g, furB, 25 - step * 0.5, 48, 27 - step * 0.5, 48, 28 - step * 0.5, 58, 25 - step * 0.5, 62)
    poly(g, furB, 39 + step * 0.5, 48, 37 + step * 0.5, 48, 36 + step * 0.5, 58, 39 + step * 0.5, 62)

    // Head, low and forward
    g.fillStyle = lin(g, 20, 24, 36, 32, [furA, furB])
    g.beginPath()
    g.ellipse(28, 34, 11, 10, 0.2, 0, Math.PI * 2)
    g.fill()

    // Ears back/pinned
    poly(g, furB, 22, 28, 18, 18, 24, 22)
    poly(g, furB, 34, 28, 38, 18, 32, 22)

    // Snout extended forward, big jaw
    const snoutDrop = bite ? 2 : 0
    poly(g, furA, 28, 38, 36, 38 + snoutDrop, 38, 44 + snoutDrop, 32, 46 + snoutDrop, 26, 44 + snoutDrop)

    // Teeth on bite
    if (bite) {
      g.fillStyle = '#ffffff'
      for (let i = 0; i < 4; i++) {
        poly(g, '#ffffff', 27 + i * 2.2, 44, 28 + i * 2.2, 44, 27.5 + i * 2.2, 46)
      }
      ell(g, 32, 46, 2, 1.5, '#ff4040')
    }

    // Eyes (red/ember)
    ell(g, 26, 32, 1.8, 2.2, eye)
    ell(g, 34, 32, 1.8, 2.2, eye)
    g.fillStyle = '#1a0a00'
    ell(g, 26, 32, 0.6, 0.8, '#1a0a00')
    ell(g, 34, 32, 0.6, 0.8, '#1a0a00')

    // Wind-up: glowing aura
    if (wind) {
      g.fillStyle = 'rgba(255,100,30,0.3)'
      ell(g, 32, 38, 10, 8, 'rgba(255,100,30,0.3)')
      g.strokeStyle = '#ff6020'
      g.lineWidth = 1
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const x = 32 + Math.cos(a) * 9
        const y = 38 + Math.sin(a) * 7
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.5)
        g.stroke()
      }
    }
  })
}

function houndDeath(n) {
  return makeSprite(96, (g) => {
    const furA = '#8a3a20'
    const furB = '#5a1a08'
    if (n === 0) {
      // Thrown back, legs up
      g.save()
      g.translate(32, 60)
      g.rotate(0.4)
      g.fillStyle = lin(g, -12, 0, 12, 0, [furB, furA, furB])
      poly(g, g.fillStyle, -14, -32, 12, -32, 14, 0, -12, 0)
      ell(g, 0, -38, 10, 8, furB)
      ell(g, -1, -36, 4, 4, '#1a0a00')
      ell(g, 3, -36, 1.5, 1.5, '#1a0a00')
      g.restore()
    } else if (n === 1) {
      // Collapsed, curled up
      ell(g, 32, 61, 18, 3, furB)
      g.fillStyle = lin(g, 16, 0, 48, 0, [furB, furA, furB])
      poly(g, g.fillStyle, 18, 62, 24, 46, 40, 48, 48, 62)
      ell(g, 30, 44, 7, 6, furB)
      ell(g, 30, 45, 3, 3, '#1a0a00')
    } else {
      // Sprawled on side
      ell(g, 32, 61, 22, 3, furB)
      g.fillStyle = lin(g, 12, 0, 50, 0, [furB, furA, furB])
      poly(g, g.fillStyle, 14, 60, 48, 56, 50, 64, 14, 64)
      ell(g, 48, 58, 6, 4, furB)
      ell(g, 49, 59, 2.5, 2, '#1a0a00')
      g.fillStyle = '#5a1a08'
      g.fillRect(10, 59, 6, 2)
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
  }
}
