// Infernal's graphics: textures, sky, sprites, weapons, the status bar, fonts and the logo.
// Everything is generated here from code. Nothing is copied from any existing game.

// ---------------------------------------------------------------------------
// Pixels and noise

export const rgb = (r, g, b) => (0xff000000 | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

export function hash(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967295
}

// Value noise that tiles every 64 pixels. `cell` is the lattice spacing (a divisor of 64).
function vnoise(x, y, cell, seed) {
  const n = 64 / cell
  const fx = x / cell
  const fy = y / cell
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const tx = fx - x0
  const ty = fy - y0
  const sx = tx * tx * (3 - 2 * tx)
  const sy = ty * ty * (3 - 2 * ty)
  const w = (v) => ((v % n) + n) % n
  const a = hash(w(x0), w(y0), seed)
  const b = hash(w(x0 + 1), w(y0), seed)
  const c = hash(w(x0), w(y0 + 1), seed)
  const d = hash(w(x0 + 1), w(y0 + 1), seed)
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
}

function fbm(x, y, seed) {
  return vnoise(x, y, 16, seed) * 0.5 + vnoise(x, y, 8, seed + 1) * 0.3 + vnoise(x, y, 4, seed + 2) * 0.2
}

function makeTex(fn) {
  const t = new Uint32Array(64 * 64)
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const c = fn(x, y)
      t[y * 64 + x] = rgb(clamp(c[0] | 0, 0, 255), clamp(c[1] | 0, 0, 255), clamp(c[2] | 0, 0, 255))
    }
  }
  return t
}

const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k]

// ---------------------------------------------------------------------------
// Wall, door, floor and ceiling textures

function stoneTex() {
  return makeTex((x, y) => {
    const row = y >> 4
    const off = (row & 1) * 16
    const lx = (x + off) & 31
    const ly = y & 15
    const bx = ((x + off) & 63) >> 5
    if (lx === 0 || ly === 0) return [30, 28, 27]
    const base = 92 + 34 * hash(bx, row, 1)
    let k = 0.78 + 0.42 * fbm(x, y, 3)
    if (ly === 1 || lx === 1) k *= 1.32 // lit top and left bevel
    else if (ly === 15 || lx === 31) k *= 0.58 // shaded bottom and right
    else if (ly === 2 || lx === 2) k *= 1.12
    const crack = Math.abs(vnoise(x, y, 8, 40 + bx + row * 2) - 0.5) < 0.018 && hash(bx, row, 41) > 0.35
    if (crack) k *= 0.45
    return [base * k, base * 0.96 * k, base * 0.88 * k]
  })
}

function brickTex() {
  return makeTex((x, y) => {
    const row = y >> 3
    const off = (row & 1) * 8
    const lx = (x + off) & 15
    const ly = y & 7
    const bx = ((x + off) & 63) >> 4
    if (ly === 0 || lx === 0) return [44, 38, 34]
    let k = (0.72 + 0.38 * hash(bx, row, 3)) * (0.82 + 0.3 * fbm(x, y, 4))
    if (ly === 1 || lx === 1) k *= 0.62 // shadow under the mortar's lip: recessed joints
    if (ly === 7) k *= 1.15
    return [148 * k, 56 * k, 38 * k]
  })
}

function metalTex() {
  return makeTex((x, y) => {
    const sx = x & 31
    const sy = y & 31
    if (sx === 0 || sy === 0) return [26, 28, 31]
    if (sx === 1 || sy === 1) return [136, 142, 152]
    if (sx === 31 || sy === 31) return [52, 55, 60]
    for (const [rx, ry] of [[5, 5], [26, 5], [5, 26], [26, 26]]) {
      const d = (sx - rx) ** 2 + (sy - ry) ** 2
      if (d <= 3) return d === 0 ? [196, 200, 208] : sx < rx || sy < ry ? [160, 165, 172] : [48, 50, 54]
    }
    const n = 0.86 + 0.2 * fbm(x, y, 5)
    const rust = fbm(x + 13, y + 7, 6)
    const scratch = hash(x - y, 0, 6) > 0.965 ? 16 : 0
    let c = [90 * n + scratch, 96 * n + scratch, 106 * n + scratch]
    if (rust > 0.62) {
      const r = clamp((rust - 0.62) * 5, 0, 1)
      c = [c[0] * (1 - r) + 120 * r * n, c[1] * (1 - r) + 62 * r * n, c[2] * (1 - r) + 30 * r * n]
    }
    if (sy > 26 && rust > 0.5 && hash(x, 0, 9) > 0.6) c = mul(c, 0.8) // rust streaks below
    return c
  })
}

function techTex() {
  return makeTex((x, y) => {
    const n = 0.88 + 0.16 * hash(x, y, 12)
    if (x === 0 || y === 0) return [22, 24, 28]
    if (x === 63 || y === 63) return [40, 44, 50]
    // A little screen
    if (x >= 10 && x <= 37 && y >= 8 && y <= 25) {
      if (x === 10 || x === 37 || y === 8 || y === 25) return [18, 20, 22]
      const line = (y & 1 ? 0.7 : 1) * (0.8 + 0.4 * hash(x >> 2, y, 13))
      const graph = Math.abs(y - (17 + Math.round(Math.sin(x * 0.5) * 4))) < 1
      return graph ? [140, 255, 150] : [20 * line, 110 * line, 60 * line]
    }
    // LEDs
    if (y >= 12 && y <= 14) {
      for (const [lx, col] of [[44, [255, 40, 30]], [49, [40, 255, 80]], [54, [255, 190, 40]]]) {
        if (x >= lx && x <= lx + 2) return x === lx + 1 && y === 13 ? [255, 255, 220] : col
      }
    }
    // Vent
    if (x >= 10 && x <= 53 && y >= 36 && y <= 55) {
      if (x === 10 || x === 53 || y === 36 || y === 55) return [30, 33, 37]
      return (y - 36) % 4 < 2 ? [16, 17, 19] : [96 * n, 102 * n, 110 * n]
    }
    if (y === 31 || y === 32) return y === 31 ? [40, 44, 50] : [130, 140, 150]
    return [74 * n, 80 * n, 90 * n]
  })
}

function hellRockTex() {
  return makeTex((x, y) => {
    const f = fbm(x, y, 20)
    const v = Math.abs(vnoise(x, y, 16, 22) - 0.5) + Math.abs(vnoise(x, y, 8, 23) - 0.5) * 0.4
    if (v < 0.045) {
      const k = 1 - v / 0.045
      return [200 + 55 * k, 70 + 130 * k, 10 + 40 * k]
    }
    const k = 0.5 + 0.7 * f
    const glow = v < 0.09 ? (0.09 - v) * 9 : 0
    return [70 * k + 120 * glow, 34 * k + 30 * glow, 26 * k]
  })
}

function woodTex() {
  return makeTex((x, y) => {
    const plank = x >> 4
    const lx = x & 15
    if (lx === 0) return [28, 18, 10]
    const grain = Math.sin((x + vnoise(x, y, 8, 30 + plank) * 10) * 1.6 + plank * 2) * 0.5 + 0.5
    let k = (0.7 + 0.25 * hash(plank, 0, 31)) * (0.8 + 0.25 * grain)
    if (lx === 1) k *= 1.2
    if (lx === 15) k *= 0.7
    if ((y + plank * 23) % 64 === 0) return [36, 24, 14]
    const knot = (lx - 8) ** 2 + ((y + plank * 17) % 64 - 30) ** 2
    if (hash(plank, 1, 32) > 0.5 && knot < 6) k *= 0.55
    return [128 * k, 82 * k, 46 * k]
  })
}

// lock: 0 plain with hazard stripes, 1 red, 2 blue, 3 yellow
function doorTex(lock) {
  const band = [null, [210, 40, 30], [40, 90, 230], [230, 200, 40]][lock]
  return makeTex((x, y) => {
    if (x < 3 || x > 60) return x === 2 || x === 61 ? [100, 104, 110] : [42, 44, 48]
    if (y < 2 || y > 61) return [42, 44, 48]
    const n = 0.86 + 0.18 * fbm(x, y, 7)
    if (y >= 26 && y <= 37) {
      if (y === 26 || y === 37) return [26, 26, 28]
      if (!band) return ((x + y) >> 3) & 1 ? [214, 176, 34] : [26, 26, 26]
      const glow = x >= 26 && x <= 37 ? 1.25 : 1
      return mul(band, n * glow)
    }
    const groove = (x & 7) === 3 ? 0.55 : (x & 7) === 4 ? 1.15 : 1
    const rivet = (y === 6 || y === 57) && (x & 7) === 7
    if (rivet) return [180, 184, 190]
    return [78 * n * groove, 80 * n * groove, 88 * n * groove]
  })
}

function exitTex() {
  return makeTex((x, y) => {
    const n = 0.88 + 0.16 * fbm(x, y, 8)
    if (x < 2 || x > 61 || y < 2 || y > 61) return [32, 34, 38]
    // Green lights along the top
    if (y >= 6 && y <= 10) {
      for (let i = 0; i < 4; i++) {
        const lx = 12 + i * 12
        if (x >= lx && x <= lx + 4) return y === 8 && x === lx + 2 ? [220, 255, 220] : [30, 230, 90]
      }
    }
    // Lever slot
    if (x >= 26 && x <= 37 && y >= 16 && y <= 54) {
      if (x === 26 || x === 37 || y === 16 || y === 54) return [20, 20, 22]
      if (x >= 30 && x <= 33 && y >= 20 && y <= 36) return x === 30 ? [210, 214, 220] : [150, 154, 160]
      if (y >= 18 && y <= 24 && x >= 28 && x <= 35) return x === 28 ? [255, 120, 100] : [210, 40, 30]
      return [12, 12, 14]
    }
    if (y >= 46 && y <= 50 && ((x >= 8 && x <= 22) || (x >= 41 && x <= 55))) return (x >> 1) & 1 ? [30, 200, 80] : [10, 50, 24]
    return [96 * n, 100 * n, 108 * n]
  })
}

function tileFloor() {
  return makeTex((x, y) => {
    const lx = x & 15
    const ly = y & 15
    if (lx === 0 || ly === 0) return [30, 28, 26]
    const t = hash(x >> 4, y >> 4, 50)
    let k = (0.75 + 0.25 * t) * (0.85 + 0.25 * fbm(x, y, 51))
    if (lx === 1 || ly === 1) k *= 1.15
    const stain = fbm(x + 30, y + 11, 52) > 0.66 ? 0.72 : 1
    return [92 * k * stain, 86 * k * stain, 76 * k * stain]
  })
}

function grateFloor() {
  return makeTex((x, y) => {
    const lx = x & 7
    const ly = y & 7
    if ((x & 31) === 0 || (y & 31) === 0) return [70, 72, 76]
    if (lx === 0 || ly === 0) {
      const n = 0.85 + 0.2 * hash(x, y, 53)
      return [100 * n, 102 * n, 108 * n]
    }
    if (lx === 1 || ly === 1) return [52, 54, 58]
    const glow = fbm(x, y, 54)
    return [18 + 30 * glow, 12 + 10 * glow, 8]
  })
}

function woodFloor() {
  return makeTex((x, y) => {
    const row = y >> 3
    const ly = y & 7
    const off = hash(row, 0, 55) * 64
    const bx = (((x + off) | 0) & 63) >> 5
    if (ly === 0 || (((x + off) | 0) & 31) === 0) return [30, 20, 12]
    const grain = Math.sin((y + vnoise(x, y, 16, 56) * 6) * 2.2) * 0.5 + 0.5
    const k = (0.7 + 0.3 * hash(bx, row, 57)) * (0.82 + 0.2 * grain)
    return [118 * k, 76 * k, 42 * k]
  })
}

function rockFloor() {
  return makeTex((x, y) => {
    const f = fbm(x, y, 58)
    const v = Math.abs(vnoise(x, y, 16, 59) - 0.5)
    if (v < 0.03) return [190, 80, 20]
    const k = 0.45 + 0.7 * f
    return [82 * k, 46 * k, 36 * k]
  })
}

function dirtFloor() {
  return makeTex((x, y) => {
    const f = fbm(x, y, 60)
    const pebble = hash(x, y, 61) > 0.97 ? 1.35 : 1
    const k = (0.55 + 0.6 * f) * pebble
    return [96 * k, 68 * k, 44 * k]
  })
}

function panelCeil() {
  return makeTex((x, y) => {
    const lx = x & 31
    const ly = y & 31
    if (lx === 0 || ly === 0) return [22, 22, 26]
    if (lx === 1 || ly === 1) return [70, 70, 78]
    const n = 0.82 + 0.25 * fbm(x, y, 62)
    const hole = (lx & 3) === 2 && (ly & 3) === 2 ? 0.55 : 1
    return [56 * n * hole, 56 * n * hole, 62 * n * hole]
  })
}

function rockCeil() {
  return makeTex((x, y) => {
    const f = fbm(x, y, 63)
    const k = 0.4 + 0.6 * f
    return [58 * k, 36 * k, 32 * k]
  })
}

function lampCeil() {
  return makeTex((x, y) => {
    const dx = x - 31.5
    const dy = y - 31.5
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) {
      if (Math.abs(dx) > 17.5 || Math.abs(dy) > 17.5) return [90, 90, 96]
      const k = 1 - (dx * dx + dy * dy) / 1200
      if ((x & 7) === 0 || (y & 7) === 0) return [180, 176, 150]
      return [235 + 20 * k, 225 + 25 * k, 180 + 40 * k]
    }
    const n = 0.82 + 0.25 * fbm(x, y, 64)
    return [56 * n, 56 * n, 62 * n]
  })
}

export function buildTextures() {
  const walls = [stoneTex(), brickTex(), metalTex(), techTex(), hellRockTex(), woodTex()]
  for (let l = 0; l < 4; l++) walls.push(doorTex(l))
  walls.push(exitTex())
  return {
    walls, // indexed by levels.js WALL_TEX / DOOR_TEX / EXIT_TEX
    floors: [tileFloor(), grateFloor(), woodFloor(), rockFloor(), dirtFloor()],
    ceils: [panelCeil(), rockCeil(), lampCeil()],
    sky: buildSky(),
    skyline: buildSkyline(),
    clouds: buildClouds(), // 64x64
  }
}

// A 256x100 red-orange sky panorama with streaky clouds and two mountain ranges.
export const SKY_W = 256
export const SKY_H = 100
// The row where a mountain ridge starts in column x. Tiles across SKY_W.
function ridge(x, seed, base, amp) {
  let h = 0
  for (let o = 0; o < 4; o++) {
    const cell = 64 >> o
    const n = SKY_W / cell
    const fx = x / cell
    const x0 = Math.floor(fx)
    const t = fx - x0
    const s = t * t * (3 - 2 * t)
    const a = hash(x0 % n, 0, seed + o)
    const b = hash((x0 + 1) % n, 0, seed + o)
    h += (a + (b - a) * s) * amp / (1 << o)
  }
  return base - h
}

// v3 draws its sky in layers, so it needs the mountains on their own (see-through above the ridges)...
function buildSkyline() {
  const d = new Uint32Array(SKY_W * SKY_H)
  for (let x = 0; x < SKY_W; x++) {
    const far = ridge(x, 70, 92, 34)
    const near = ridge(x, 80, 104, 30)
    for (let y = 0; y < SKY_H; y++) {
      if (y > near) {
        const k = 0.4 + 0.12 * hash(x, y, 74)
        d[y * SKY_W + x] = rgb(40 * k, 14 * k, 12 * k)
      } else if (y > far) {
        const k = 0.55 + 0.15 * hash(x, y, 73)
        d[y * SKY_W + x] = rgb(70 * k, 24 * k, 22 * k)
      }
    }
  }
  return d
}

// ...and the clouds as gray noise that tiles in both directions.
function buildClouds() {
  return makeTex((x, y) => {
    const v = fbm(x, y, 71) * 255
    return [v, v, v]
  })
}

function buildSky() {
  const d = new Uint32Array(SKY_W * SKY_H)
  for (let x = 0; x < SKY_W; x++) {
    const far = ridge(x, 70, 92, 34)
    const near = ridge(x, 80, 104, 30)
    for (let y = 0; y < SKY_H; y++) {
      const t = y / SKY_H
      let r = 70 + 185 * t
      let g = 8 + 95 * t * t
      let b = 14 + 14 * t
      const streak = vnoise(x & 63, (y * 4) & 63, 16, 71 + (x >> 6)) * vnoise((x * 2) & 63, y & 63, 32, 72)
      if (streak > 0.35) {
        const k = (streak - 0.35) * 1.6
        r += 60 * k
        g += 30 * k
        b += 10 * k
      }
      if (y > far) {
        const k = 0.55 + 0.15 * hash(x, y, 73)
        r = 70 * k; g = 24 * k; b = 22 * k
      }
      if (y > near) {
        const k = 0.4 + 0.12 * hash(x, y, 74)
        r = 40 * k; g = 14 * k; b = 12 * k
      }
      d[y * SKY_W + x] = rgb(clamp(r | 0, 0, 255), clamp(g | 0, 0, 255), clamp(b | 0, 0, 255))
    }
  }
  return d
}

// ---------------------------------------------------------------------------
// Canvas drawing helpers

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

export function fireGlow(g, x, y, r) {
  g.fillStyle = rad(g, x, y, r, ['#fff8d0', '#ffc030', 'rgba(255,80,0,0.95)', 'rgba(200,0,0,0)'])
  g.beginPath()
  g.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2)
  g.fill()
}

// Draws with `draw` into a size x size canvas (coordinates 0..64 scaled to size),
// adds a dark outline around the shape, and returns the pixels.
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
// The cultist: a hooded figure in a robe, with a glowing red visor, a rifle and a shoulder pad.

function cultist(frame) {
  return makeSprite(96, (g) => {
    const pain = frame === 'pain'
    const robeA = pain ? '#7a5a4a' : '#4a3426'
    const robeB = pain ? '#5a4034' : '#2c1f16'
    const step = frame === 'walk1' ? 3 : frame === 'walk0' ? -1 : 0
    const aiming = frame === 'aim' || frame === 'fire'
    // Legs and boots
    g.fillStyle = '#25231f'
    g.fillRect(25 - step, 50, 6, 12)
    g.fillRect(33 + step, 50, 6, 12)
    g.fillStyle = '#12100e'
    g.fillRect(23 - step, 60, 9, 4)
    g.fillRect(32 + step, 60, 9, 4)
    // Robe
    g.fillStyle = lin(g, 18, 0, 46, 0, [robeB, robeA, robeA, robeB])
    g.beginPath()
    g.moveTo(22, 21); g.lineTo(42, 21); g.lineTo(47, 55); g.lineTo(40, 53); g.lineTo(32, 56); g.lineTo(24, 53); g.lineTo(17, 55)
    g.closePath(); g.fill()
    poly(g, robeB, 31, 24, 33, 24, 35, 54, 29, 54)
    // Belt
    g.fillStyle = '#16120f'
    g.fillRect(19, 38, 26, 3)
    g.fillStyle = '#9a8a60'
    g.fillRect(30, 38, 4, 3)
    // Shoulder pad (metal) on the left shoulder
    g.fillStyle = lin(g, 0, 20, 0, 28, ['#b8bec8', '#6c727c', '#3c4048'])
    g.beginPath(); g.ellipse(22, 24, 6.5, 4.5, -0.3, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#d0d4dc'
    g.fillRect(20, 22, 2, 1)
    if (aiming) {
      // Rifle pointing at the viewer: a stock, a body and the muzzle seen end-on.
      poly(g, robeA, 22, 26, 28, 24, 33, 33, 27, 36)
      poly(g, robeA, 42, 24, 37, 24, 34, 33, 40, 35)
      g.fillStyle = '#2b2e33'
      g.fillRect(27, 28, 12, 9)
      g.fillStyle = '#4c525a'
      g.fillRect(27, 28, 12, 2)
      g.fillStyle = '#5a3a20'
      g.fillRect(36, 34, 5, 6)
      ell(g, 33, 32, 2.6, 2.6, '#0a0a0a')
      ell(g, 32.4, 31.4, 0.8, 0.8, '#3a3e44')
      if (frame === 'fire') {
        star(g, 33, 32, 12, 4, '#ffb020')
        star(g, 33, 32, 6.5, 2.5, '#fff4c0')
      }
    } else {
      // Rifle held across the body
      g.save()
      g.translate(32, 36)
      g.rotate(-0.6)
      g.fillStyle = '#5a3a20'
      g.fillRect(-14, -2, 9, 4)
      g.fillStyle = '#2b2e33'
      g.fillRect(-6, -2.5, 22, 4)
      g.fillStyle = '#4c525a'
      g.fillRect(-6, -2.5, 22, 1)
      g.restore()
      poly(g, robeA, 20, 24, 26, 23, 30, 37, 24, 39)
      poly(g, robeA, 44, 24, 38, 23, 36, 35, 42, 37)
      ell(g, 27, 37, 2.6, 2.2, '#8a6a52')
      ell(g, 39, 35, 2.6, 2.2, '#8a6a52')
    }
    // Hood and face
    const tilt = pain ? 0.25 : 0
    g.save()
    g.translate(32, 15)
    g.rotate(tilt)
    g.fillStyle = rad(g, -2, -3, 12, [robeA, robeB])
    g.beginPath(); g.ellipse(0, 0, 9, 10, 0, 0, Math.PI * 2); g.fill()
    poly(g, robeB, -9, 2, 0, -12, 9, 2)
    g.fillStyle = robeA
    g.beginPath(); g.ellipse(0, -1, 9, 9, 0, Math.PI, Math.PI * 2); g.fill()
    ell(g, 0, 2, 6, 6.5, '#0b0807')
    // The visor glows
    g.fillStyle = pain ? '#ffffff' : '#ff2a10'
    g.fillRect(-5, 0, 10, 2)
    g.fillStyle = pain ? 'rgba(255,255,255,0.4)' : 'rgba(255,80,40,0.45)'
    g.fillRect(-6, -1, 12, 4)
    g.restore()
  })
}

function cultistDeath(n) {
  return makeSprite(96, (g) => {
    if (n === 0) {
      // Thrown back, visor flickering out
      g.save()
      g.translate(32, 60)
      g.rotate(0.35)
      g.fillStyle = lin(g, -12, 0, 12, 0, ['#2c1f16', '#4a3426', '#2c1f16'])
      poly(g, g.fillStyle, -12, -36, 10, -36, 14, 0, -14, 0)
      ell(g, -1, -42, 8, 9, '#2c1f16')
      ell(g, -1, -40, 5, 5.5, '#0b0807')
      g.fillStyle = '#7a1408'
      g.fillRect(-5, -41, 9, 2)
      ell(g, 2, -24, 5, 6, '#9a1010')
      g.restore()
    } else if (n === 1) {
      ell(g, 34, 61, 20, 3.5, '#5a0a08')
      g.fillStyle = lin(g, 14, 0, 50, 0, ['#2c1f16', '#4a3426', '#2c1f16'])
      poly(g, g.fillStyle, 16, 62, 22, 44, 42, 46, 50, 62)
      ell(g, 31, 43, 7, 6, '#2c1f16')
      ell(g, 31, 44, 4, 3.5, '#0b0807')
      ell(g, 34, 52, 4, 3, '#9a1010')
    } else {
      ell(g, 32, 61, 26, 3.5, '#5a0a08')
      ell(g, 20, 60, 8, 2, '#7a1010')
      g.fillStyle = lin(g, 10, 0, 50, 0, ['#2c1f16', '#4a3426', '#2c1f16'])
      poly(g, g.fillStyle, 12, 58, 46, 55, 50, 63, 12, 63)
      ell(g, 50, 59, 6, 4, '#2c1f16')
      ell(g, 51, 59, 3, 2, '#0b0807')
      g.fillStyle = '#2b2e33'
      g.fillRect(4, 59, 10, 2)
      g.fillStyle = '#5a3a20'
      g.fillRect(0, 59, 4, 3)
    }
  })
}

// ---------------------------------------------------------------------------
// The fiend: crimson and muscular, with bone horns, a glowing ember crack in its chest and a tail.

function fiend(frame) {
  return makeSprite(96, (g) => {
    const pain = frame === 'pain'
    const skinA = pain ? '#e88870' : '#b02a1c'
    const skinB = pain ? '#a85848' : '#5a1008'
    const bone = '#eadfc4'
    const boneD = '#9a8a6a'
    const step = frame === 'walk1' ? 3 : frame === 'walk0' ? -2 : 0
    // Tail
    g.strokeStyle = skinB
    g.lineWidth = 3
    g.beginPath(); g.moveTo(40, 46); g.quadraticCurveTo(56, 50, 54, 38); g.stroke()
    poly(g, bone, 52, 39, 57, 34, 55, 41)
    // Legs (digitigrade) with claws
    poly(g, skinB, 22 - step, 42, 31 - step, 42, 30 - step, 52, 27 - step, 62, 21 - step, 62, 23 - step, 52)
    poly(g, skinB, 33 + step, 42, 42 + step, 42, 41 + step, 52, 43 + step, 62, 37 + step, 62, 34 + step, 52)
    poly(g, bone, 19 - step, 64, 21 - step, 60, 24 - step, 64)
    poly(g, bone, 24 - step, 64, 26 - step, 60, 28 - step, 64)
    poly(g, bone, 36 + step, 64, 38 + step, 60, 41 + step, 64)
    poly(g, bone, 41 + step, 64, 43 + step, 60, 45 + step, 64)
    // Torso
    g.fillStyle = rad(g, 28, 30, 18, [skinA, skinA, skinB])
    g.beginPath(); g.ellipse(32, 34, 14, 12, 0, 0, Math.PI * 2); g.fill()
    // Muscles
    g.strokeStyle = skinB
    g.lineWidth = 0.8
    g.beginPath(); g.moveTo(32, 25); g.lineTo(32, 44); g.moveTo(24, 31); g.quadraticCurveTo(32, 35, 40, 31); g.stroke()
    // The ember crack
    g.strokeStyle = pain ? '#ffffff' : '#ffb030'
    g.lineWidth = 1.6
    g.beginPath(); g.moveTo(29, 29); g.lineTo(33, 33); g.lineTo(30, 37); g.lineTo(34, 42); g.stroke()
    g.strokeStyle = 'rgba(255,90,0,0.5)'
    g.lineWidth = 3.5
    g.stroke()
    // Shoulders with bone spurs
    poly(g, bone, 17, 27, 12, 19, 22, 25)
    poly(g, bone, 47, 27, 52, 19, 42, 25)
    const throwing = frame === 'throw'
    const winding = frame === 'wind'
    if (winding) {
      poly(g, skinA, 18, 30, 25, 27, 26, 9, 19, 9)
      poly(g, skinA, 46, 30, 39, 27, 38, 9, 45, 9)
      fireGlow(g, 32, 7, 9)
    } else if (throwing) {
      poly(g, skinA, 18, 30, 25, 27, 22, 44, 15, 46)
      poly(g, skinA, 46, 28, 39, 27, 32, 38, 38, 42)
      ell(g, 34, 39, 4, 3.5, skinA)
      poly(g, bone, 30, 41, 32, 44, 34, 41)
    } else {
      const sw = frame === 'walk1' ? -3 : 3
      poly(g, skinA, 19, 28, 25, 32, 18 + sw, 50, 12 + sw, 48)
      poly(g, skinA, 45, 28, 39, 32, 46 - sw, 50, 52 - sw, 48)
      poly(g, bone, 11 + sw, 48, 13 + sw, 54, 16 + sw, 49)
      poly(g, bone, 53 - sw, 48, 51 - sw, 54, 48 - sw, 49)
    }
    // Head
    g.fillStyle = rad(g, 30, 16, 10, [skinA, skinB])
    g.beginPath(); g.ellipse(32, 19, 8.5, 8, 0, 0, Math.PI * 2); g.fill()
    // Horns curve outward and up
    g.fillStyle = lin(g, 0, 14, 0, 0, [boneD, bone])
    g.beginPath(); g.moveTo(26, 14); g.quadraticCurveTo(16, 10, 17, 0); g.quadraticCurveTo(21, 8, 29, 11); g.closePath(); g.fill()
    g.beginPath(); g.moveTo(38, 14); g.quadraticCurveTo(48, 10, 47, 0); g.quadraticCurveTo(43, 8, 35, 11); g.closePath(); g.fill()
    // Brow, eyes and mouth
    poly(g, skinB, 25, 15, 39, 15, 37, 17, 27, 17)
    g.fillStyle = pain ? '#ffffff' : '#ffe040'
    g.fillRect(27, 17, 3, 2)
    g.fillRect(34, 17, 3, 2)
    g.fillStyle = '#1a0604'
    const open = throwing || pain
    g.fillRect(28, 22, 8, open ? 4 : 2.5)
    g.fillStyle = '#fff'
    for (const tx of [28.5, 30.5, 32.5, 34.5]) {
      poly(g, '#f4eedc', tx, 22, tx + 1, 22, tx + 0.5, 23.4)
    }
    if (open) ell(g, 32, 25, 2.5, 1, '#c03018')
  })
}

function fiendDeath(n) {
  return makeSprite(96, (g) => {
    if (n === 0) {
      g.save()
      g.translate(32, 62)
      g.rotate(-0.3)
      g.fillStyle = rad(g, -2, -28, 16, ['#b02a1c', '#5a1008'])
      g.beginPath(); g.ellipse(0, -26, 13, 13, 0, 0, Math.PI * 2); g.fill()
      ell(g, 0, -44, 8, 7, '#7a1a10')
      poly(g, '#eadfc4', -6, -48, -14, -60, -3, -50)
      poly(g, '#eadfc4', 6, -48, 14, -60, 3, -50)
      ell(g, 0, -24, 4, 6, '#ff8020')
      poly(g, '#5a1008', -8, -14, 8, -14, 10, 0, -10, 0)
      g.restore()
    } else if (n === 1) {
      ell(g, 32, 61, 22, 4, '#4a0805')
      g.fillStyle = rad(g, 30, 50, 16, ['#a02818', '#4a0c06'])
      g.beginPath(); g.ellipse(32, 54, 16, 9, 0, 0, Math.PI * 2); g.fill()
      ell(g, 32, 52, 3, 2.5, '#ff7018')
      ell(g, 46, 49, 6, 5, '#7a1a10')
      poly(g, '#eadfc4', 48, 45, 56, 36, 51, 47)
    } else {
      ell(g, 32, 61, 27, 3.5, '#4a0805')
      ell(g, 30, 59, 17, 4.5, '#7a2016')
      ell(g, 30, 58, 2, 1, '#802008')
      ell(g, 46, 58, 6, 3.5, '#a02818')
      poly(g, '#eadfc4', 47, 56, 56, 50, 50, 58)
      poly(g, '#eadfc4', 14, 58, 6, 54, 12, 60)
    }
  })
}

// ---------------------------------------------------------------------------
// Items, props and effects (64px)

function key(color, bright) {
  return makeSprite(64, (g) => {
    const [a, b] = { r: ['#ff3a2a', '#901810'], b: ['#3a7aff', '#102a90'], y: ['#ffe040', '#9a7a10'] }[color]
    g.fillStyle = lin(g, 0, 44, 0, 62, [bright ? a : b, b])
    g.fillRect(24, 44, 16, 19)
    g.fillStyle = '#e0e0e0'
    g.fillRect(27, 47, 10, 3)
    g.fillStyle = '#202020'
    g.fillRect(27, 53, 10, 1)
    g.fillRect(27, 56, 7, 1)
    if (bright) {
      g.fillStyle = 'rgba(255,255,255,0.7)'
      g.fillRect(25, 45, 2, 6)
    }
  })
}

function buildItems() {
  return {
    vial: makeSprite(64, (g) => {
      g.fillStyle = rad(g, 29, 52, 11, ['#9ac8ff', '#2a62e0', '#102a80'])
      g.beginPath(); g.arc(32, 54, 9, 0, Math.PI * 2); g.fill()
      g.fillStyle = lin(g, 29, 0, 35, 0, ['#5a8aff', '#2a5ad7'])
      g.fillRect(29, 38, 6, 10)
      g.fillStyle = '#8a5a2b'
      g.fillRect(28, 35, 8, 4)
      g.fillStyle = 'rgba(255,255,255,0.8)'
      g.fillRect(28, 50, 2, 4)
    }),
    medkit: makeSprite(64, (g) => {
      g.fillStyle = lin(g, 0, 40, 0, 63, ['#ffffff', '#c8c8c8', '#8a8a8a'])
      g.fillRect(14, 42, 36, 21)
      g.fillStyle = '#20a040'
      g.fillRect(14, 47, 36, 3)
      g.fillStyle = '#20c040'
      g.fillRect(29, 51, 6, 11)
      g.fillRect(26, 54, 12, 5)
      g.fillStyle = '#9a9a9a'
      g.fillRect(26, 39, 12, 3)
    }),
    mag: makeSprite(64, (g) => {
      g.fillStyle = lin(g, 26, 0, 38, 0, ['#3a3e44', '#6a7078', '#2a2e34'])
      poly(g, g.fillStyle, 27, 42, 37, 42, 39, 63, 29, 63)
      g.fillStyle = '#d4a73a'
      g.fillRect(29, 38, 6, 4)
      g.fillStyle = '#b07a30'
      g.fillRect(30, 36, 4, 2)
    }),
    ammobox: makeSprite(64, (g) => {
      g.fillStyle = lin(g, 0, 42, 0, 63, ['#7b8b40', '#4d5a24'])
      g.fillRect(10, 42, 44, 21)
      g.fillStyle = '#3a4418'
      g.fillRect(10, 47, 44, 2)
      g.fillStyle = '#e8d080'
      g.fillRect(16, 53, 14, 4)
      for (let i = 0; i < 8; i++) {
        g.fillStyle = '#d4a73a'
        g.fillRect(13 + i * 5, 34, 3, 8)
        g.fillStyle = '#b07a30'
        g.fillRect(13 + i * 5, 32, 3, 3)
      }
    }),
    shells: makeSprite(64, (g) => {
      for (let i = 0; i < 4; i++) {
        const x = 18 + i * 7
        g.fillStyle = lin(g, x, 0, x + 6, 0, ['#e04040', '#a01818'])
        g.fillRect(x, 46, 6, 13)
        g.fillStyle = lin(g, x, 0, x + 6, 0, ['#f0d060', '#a07820'])
        g.fillRect(x, 58, 6, 5)
      }
    }),
    shotgun: makeSprite(64, (g) => {
      poly(g, '#6b4325', 4, 54, 20, 51, 22, 59, 6, 63)
      g.fillStyle = lin(g, 0, 50, 0, 55, ['#5a5e66', '#1e2024'])
      g.fillRect(20, 50, 40, 5)
      g.fillStyle = '#7a5030'
      g.fillRect(34, 55, 14, 4)
      g.fillStyle = '#9a6a40'
      g.fillRect(34, 55, 14, 1)
    }),
    vest: makeSprite(64, (g) => {
      g.fillStyle = lin(g, 16, 0, 48, 0, ['#3a424c', '#6a7682', '#3a424c'])
      g.beginPath()
      g.moveTo(18, 34); g.lineTo(26, 32); g.lineTo(32, 38); g.lineTo(38, 32); g.lineTo(46, 34)
      g.lineTo(48, 63); g.lineTo(16, 63); g.closePath(); g.fill()
      g.fillStyle = '#ff8a20'
      g.fillRect(17, 45, 30, 3)
      g.fillRect(17, 56, 30, 2)
      g.fillStyle = '#20242a'
      g.fillRect(31, 40, 2, 23)
    }),
    bonus: makeSprite(64, (g) => {
      g.fillStyle = lin(g, 22, 40, 42, 62, ['#ffffff', '#b8c0c8', '#6a7078'])
      g.beginPath()
      g.moveTo(32, 42); g.lineTo(43, 46); g.lineTo(41, 56); g.lineTo(32, 63); g.lineTo(23, 56); g.lineTo(21, 46)
      g.closePath(); g.fill()
      g.fillStyle = '#4a5058'
      g.fillRect(31, 46, 2, 12)
      g.fillRect(27, 50, 10, 2)
    }),
    key_r: key('r', true), key_r_dim: key('r', false),
    key_b: key('b', true), key_b_dim: key('b', false),
    key_y: key('y', true), key_y_dim: key('y', false),
    barrel: makeSprite(64, (g) => {
      g.fillStyle = lin(g, 18, 0, 46, 0, ['#3a2a1a', '#8a5a30', '#6a4020', '#2a1a10'])
      g.fillRect(19, 26, 26, 37)
      ell(g, 32, 26, 13, 3, '#2a1e14')
      ell(g, 32, 26, 9, 1.8, '#5a8a20')
      g.fillStyle = '#e8c020'
      g.fillRect(19, 40, 26, 7)
      g.fillStyle = '#1a1a1a'
      for (let i = 0; i < 4; i++) poly(g, '#1a1a1a', 20 + i * 7, 47, 24 + i * 7, 40, 27 + i * 7, 40, 23 + i * 7, 47)
      g.fillStyle = '#2a1e14'
      g.fillRect(19, 33, 26, 1)
      g.fillRect(19, 55, 26, 1)
      g.fillStyle = 'rgba(160,80,30,0.8)'
      g.fillRect(36, 50, 3, 8)
    }),
    torch0: torch(0),
    torch1: torch(1),
  }
}

function torch(f) {
  return makeSprite(64, (g) => {
    g.fillStyle = lin(g, 29, 0, 35, 0, ['#3a3e44', '#7a8088', '#2a2e34'])
    g.fillRect(29, 24, 6, 39)
    g.fillStyle = '#2a2e34'
    g.fillRect(25, 22, 14, 4)
    g.fillRect(26, 60, 12, 3)
    const s = f ? 1 : -1
    g.fillStyle = rad(g, 32, 16, 12, ['#fff8d0', '#ffc030', '#ff5010', 'rgba(200,0,0,0)'])
    g.beginPath()
    g.moveTo(25, 22)
    g.quadraticCurveTo(24 + s * 2, 12, 32 + s * 3, 2)
    g.quadraticCurveTo(36 - s, 12, 39, 22)
    g.closePath(); g.fill()
    ell(g, 32, 18, 3, 4, '#fffbe0')
  }, false)
}

function buildEffects() {
  const fx = {}
  fx.puff0 = makeSprite(64, (g) => { star(g, 32, 32, 7, 3, '#ffe080'); ell(g, 32, 32, 2.5, 2.5, '#fff') }, false)
  fx.puff1 = makeSprite(64, (g) => { ell(g, 32, 30, 6, 6, 'rgba(180,170,160,0.9)'); ell(g, 30, 28, 3, 3, '#ddd') }, false)
  fx.puff2 = makeSprite(64, (g) => { ell(g, 32, 26, 4, 4, 'rgba(140,130,120,0.8)') }, false)
  fx.blood0 = makeSprite(64, (g) => { ell(g, 32, 32, 5, 5, '#c01010'); ell(g, 27, 29, 2, 2, '#a00808'); ell(g, 37, 35, 2, 2, '#a00808') }, false)
  fx.blood1 = makeSprite(64, (g) => { ell(g, 32, 36, 4, 3, '#8a0808'); ell(g, 28, 40, 1.5, 1.5, '#700606'); ell(g, 36, 41, 1.5, 1.5, '#700606') }, false)
  for (let i = 0; i < 4; i++) {
    const r = [14, 24, 28, 22][i]
    fx['boom' + i] = makeSprite(64, (g) => {
      if (i < 3) fireGlow(g, 32, 32, r)
      if (i >= 2) {
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + i
          ell(g, 32 + Math.cos(a) * r * 0.6, 32 + Math.sin(a) * r * 0.6, r * 0.32, r * 0.32, i === 3 ? 'rgba(60,50,45,0.9)' : 'rgba(120,40,10,0.9)')
        }
      }
      if (i === 0) ell(g, 32, 32, 6, 6, '#ffffff')
    }, false)
  }
  fx.fireball0 = makeSprite(64, (g) => fireGlow(g, 32, 32, 30), false)
  fx.fireball1 = makeSprite(64, (g) => { fireGlow(g, 33, 31, 27); ell(g, 33, 31, 6, 6, '#fffbe0') }, false)
  return fx
}

export function buildSprites() {
  const s = {
    cultist_walk0: cultist('walk0'),
    cultist_walk1: cultist('walk1'),
    cultist_aim: cultist('aim'),
    cultist_fire: cultist('fire'),
    cultist_pain: cultist('pain'),
    cultist_die0: cultistDeath(0),
    cultist_die1: cultistDeath(1),
    cultist_die2: cultistDeath(2),
    fiend_walk0: fiend('walk0'),
    fiend_walk1: fiend('walk1'),
    fiend_wind: fiend('wind'),
    fiend_throw: fiend('throw'),
    fiend_pain: fiend('pain'),
    fiend_die0: fiendDeath(0),
    fiend_die1: fiendDeath(1),
    fiend_die2: fiendDeath(2),
  }
  return Object.assign(s, buildItems(), buildEffects())
}

// ---------------------------------------------------------------------------
// Weapons, drawn on the weapon layer. (cx, by) is the bottom center; u is one unit.

function shapeAt(g, cx, by, u, col, pts) {
  g.fillStyle = col
  g.beginPath()
  g.moveTo(cx + pts[0] * u, by + pts[1] * u)
  for (let i = 2; i < pts.length; i += 2) g.lineTo(cx + pts[i] * u, by + pts[i + 1] * u)
  g.closePath()
  g.fill()
}

// punch: 0 resting, 1 fully extended
export function drawFist(g, cx, by, u, punch) {
  const p = Math.sin(clamp(punch, 0, 1) * Math.PI)
  const x = cx + (14 - p * 22) * u
  const y = by - p * 30 * u
  const s = u * (1 + p * 0.25)
  g.fillStyle = lin(g, x - 20 * s, 0, x + 20 * s, 0, ['#8a5a40', '#c98e6b', '#a06a4a'])
  g.fillRect(x - 12 * s, y - 26 * s, 26 * s, 30 * s) // forearm
  g.fillStyle = '#e8e0cc' // bandage wraps
  for (let i = 0; i < 3; i++) g.fillRect(x - 12 * s, y - (22 - i * 8) * s, 26 * s, 3 * s)
  g.fillStyle = lin(g, x, y - 52 * s, x, y - 24 * s, ['#e0a888', '#b87a58'])
  g.fillRect(x - 15 * s, y - 50 * s, 32 * s, 26 * s) // fist
  g.fillStyle = '#e8e0cc'
  g.fillRect(x - 15 * s, y - 50 * s, 32 * s, 6 * s)
  g.fillStyle = '#7a4a30'
  for (let i = 1; i < 4; i++) g.fillRect(x + (-15 + i * 8) * s, y - 44 * s, 1 * s, 12 * s)
  g.fillStyle = '#c08060'
  g.fillRect(x - 18 * s, y - 40 * s, 6 * s, 14 * s) // thumb
}

// slide: 0 at rest, 1 pulled back
export function drawPistol(g, cx, by, u, slide) {
  g.fillStyle = lin(g, cx - 16 * u, 0, cx + 16 * u, 0, ['#9a6a4a', '#c98e6b', '#a06a4a'])
  g.fillRect(cx - 14 * u, by - 28 * u, 28 * u, 30 * u)
  shapeAt(g, cx, by, u, '#2a2d32', [-7, -40, 7, -40, 8, -22, -8, -22]) // grip and frame
  const sy = slide * 6 * u
  g.fillStyle = lin(g, cx - 8 * u, 0, cx + 8 * u, 0, ['#3a3e44', '#6a7078', '#3a3e44'])
  g.fillRect(cx - 7 * u, by - 60 * u + sy, 14 * u, 22 * u) // slide
  g.fillStyle = '#8a9098'
  g.fillRect(cx - 7 * u, by - 60 * u + sy, 14 * u, 2 * u)
  g.fillStyle = '#16181b'
  g.fillRect(cx - 2.5 * u, by - 61 * u + sy, 5 * u, 4 * u)
  g.fillStyle = '#ff4020'
  g.fillRect(cx - 0.5 * u, by - 62 * u + sy, 1 * u, 1 * u)
  g.fillStyle = '#b77c5a'
  g.fillRect(cx - 14 * u, by - 30 * u, 8 * u, 10 * u)
}

// pump: 0 at rest, 1 pulled back
export function drawShotgun(g, cx, by, u, pump) {
  shapeAt(g, cx, by, u, '#202226', [-6, -74, 6, -74, 14, -8, -14, -8])
  shapeAt(g, cx, by, u, '#50545a', [-6, -74, -2, -74, -5, -8, -14, -8])
  shapeAt(g, cx, by, u, '#0c0c0e', [-4, -75, 4, -75, 4, -71, -4, -71])
  const py = pump * 10
  shapeAt(g, cx, by, u, '#6b4325', [-15, -48 + py, 15, -48 + py, 20, -28 + py, -20, -28 + py])
  shapeAt(g, cx, by, u, '#8a5a34', [-15, -48 + py, 15, -48 + py, 16, -44 + py, -16, -44 + py])
  g.fillStyle = '#4e301a'
  for (let i = 0; i < 4; i++) g.fillRect(cx - 14 * u, by + (-42 + py + i * 4) * u, 28 * u, 1 * u)
  shapeAt(g, cx, by, u, '#c98e6b', [-24, -40 + py, -12, -44 + py, -10, -28 + py, -26, -24 + py])
  shapeAt(g, cx, by, u, '#c98e6b', [8, -4, 26, -12, 30, 2, 10, 2])
}

export function drawFlash(g, x, y, r) {
  g.fillStyle = rad(g, x, y, r, ['#fffbe0', '#ffc030', 'rgba(255,90,0,0.6)', 'rgba(255,60,0,0)'])
  g.fillRect(x - r, y - r, r * 2, r * 2)
  g.fillStyle = '#fffbe0'
  star(g, x, y, r * 0.55, r * 0.2, '#fff4c0', 6)
}

// ---------------------------------------------------------------------------
// Pixel fonts

// Glyphs as rows separated by spaces: 3x5 for text, 5x7 for the status bar's big digits.
const SMALL_ROWS = {
  A: '.#. #.# ### #.# #.#', B: '##. #.# ##. #.# ##.', C: '.## #.. #.. #.. .##', D: '##. #.# #.# #.# ##.',
  E: '### #.. ##. #.. ###', F: '### #.. ##. #.. #..', G: '.## #.. #.# #.# .##', H: '#.# #.# ### #.# #.#',
  I: '### .#. .#. .#. ###', J: '..# ..# ..# #.# .#.', K: '#.# #.# ##. #.# #.#', L: '#.. #.. #.. #.. ###',
  M: '#.# ### ### #.# #.#', N: '##. #.# #.# #.# #.#', O: '.#. #.# #.# #.# .#.', P: '##. #.# ##. #.. #..',
  Q: '.#. #.# #.# ##. .##', R: '##. #.# ##. #.# #.#', S: '.## #.. .#. ..# ##.', T: '### .#. .#. .#. .#.',
  U: '#.# #.# #.# #.# ###', V: '#.# #.# #.# #.# .#.', W: '#.# #.# ### ### #.#', X: '#.# #.# .#. #.# #.#',
  Y: '#.# #.# .#. .#. .#.', Z: '### ..# .#. #.. ###',
  0: '### #.# #.# #.# ###', 1: '.#. ##. .#. .#. ###', 2: '##. ..# .#. #.. ###', 3: '##. ..# .#. ..# ##.',
  4: '#.# #.# ### ..# ..#', 5: '### #.. ##. ..# ##.', 6: '.## #.. ### #.# ###', 7: '### ..# .#. .#. .#.',
  8: '### #.# ### #.# ###', 9: '### #.# ### ..# ##.',
  '.': '... ... ... ... .#.', ',': '... ... ... .#. #..', '!': '.#. .#. .#. ... .#.', '?': '##. ..# .#. ... .#.',
  ':': '... .#. ... .#. ...', '/': '..# ..# .#. #.. #..', '%': '#.# ..# .#. #.. #.#', '-': '... ... ### ... ...',
  '+': '... .#. ### .#. ...', "'": '.#. .#. ... ... ...', '(': '.#. #.. #.. #.. .#.', ')': '.#. ..# ..# ..# .#.',
  '>': '#.. .#. ..# .#. #..', '<': '..# .#. #.. .#. ..#', '=': '... ### ... ### ...', ' ': '... ... ... ... ...',
}
const BIG_ROWS = {
  0: '.###. #...# #..## #.#.# ##..# #...# .###.', 1: '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.',
  2: '.###. #...# ....# ..##. .#... #.... #####', 3: '####. ....# ....# .###. ....# ....# ####.',
  4: '...#. ..##. .#.#. #..#. ##### ...#. ...#.', 5: '##### #.... ####. ....# ....# #...# .###.',
  6: '..##. .#... #.... ####. #...# #...# .###.', 7: '##### ....# ...#. ..#.. .#... .#... .#...',
  8: '.###. #...# #...# .###. #...# #...# .###.', 9: '.###. #...# #...# .#### ....# ...#. .##..',
  '%': '##..# ##..# ...#. ..#.. .#... #..## #..##', '-': '..... ..... ..... ##### ..... ..... .....',
}
const SMALL = {}
for (const k in SMALL_ROWS) SMALL[k] = SMALL_ROWS[k].replace(/ /g, '')
const BIG = {}
for (const k in BIG_ROWS) BIG[k] = BIG_ROWS[k].replace(/ /g, '')

/** Draws text in the 3x5 font. Returns the width drawn. Lowercase is drawn as uppercase. */
export function smallText(g, str, x, y, color, scale = 1, shadow = true) {
  str = String(str).toUpperCase()
  const draw = (ox, oy, col) => {
    g.fillStyle = col
    for (let i = 0; i < str.length; i++) {
      const gl = SMALL[str[i]] || SMALL['?']
      for (let p = 0; p < 15; p++) {
        if (gl[p] === '#') g.fillRect(ox + (i * 4 + (p % 3)) * scale, oy + ((p / 3) | 0) * scale, scale, scale)
      }
    }
  }
  if (shadow) draw(x + scale, y + scale, '#000')
  draw(x, y, color)
  return str.length * 4 * scale
}
export const smallWidth = (str, scale = 1) => String(str).length * 4 * scale - scale

/** Draws digits in the 5x7 font with a lit top and dark bottom. */
export function bigText(g, str, x, y, color, dark, scale = 1) {
  str = String(str)
  for (let i = 0; i < str.length; i++) {
    const gl = BIG[str[i]]
    if (!gl) continue
    for (let p = 0; p < 35; p++) {
      if (gl[p] !== '#') continue
      const row = (p / 5) | 0
      const px = x + (i * 6 + (p % 5)) * scale
      const py = y + row * scale
      g.fillStyle = '#000'
      g.fillRect(px + scale, py + scale, scale, scale)
      g.fillStyle = row >= 5 ? dark : color
      g.fillRect(px, py, scale, scale)
    }
  }
}
export const bigWidth = (str, scale = 1) => String(str).length * 6 * scale - scale

// ---------------------------------------------------------------------------
// The status bar: a 320x32 steel panel.

export const BAR_W = 320
export const BAR_H = 32
// Below BAR_W the bar switches to a compact two-row layout, drawn 1:1 at the canvas's own width
// (never scaled down), so the 3x5 labels keep whole pixels.
export const COMPACT_H = 46
export const COMPACT_W = 160

let barBase = null
// Only the latest compact size is kept, so dragging a panel's width doesn't pile up canvases.
let compactBase = null
function steelPanel(w, h) {
  const c = canvas(w, h)
  const g = c.getContext('2d')
  const img = g.createImageData(w, h)
  const d = new Uint32Array(img.data.buffer)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = 0.82 + 0.18 * hash(x >> 1, y, 90) + 0.08 * Math.sin(x * 0.7 + hash(0, y, 91) * 6)
      let k = n
      if (y === 0) k = 1.5
      else if (y === 1) k = 1.2
      else if (y === h - 1) k = 0.4
      d[y * w + x] = rgb(70 * k, 72 * k, 78 * k)
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

const BOXES = { ammo: [2, 42], health: [46, 58], arms: [106, 38], face: [146, 30], armor: [178, 58], keys: [238, 16], table: [256, 62] }

function inset(g, x, w, y = 3, h = 27) {
  g.fillStyle = '#1a1b1e'
  g.fillRect(x, y, w, h)
  g.fillStyle = '#0c0c0e'
  g.fillRect(x, y, w, 1)
  g.fillRect(x, y, 1, h)
  g.fillStyle = '#8a8e96'
  g.fillRect(x, y + h - 1, w, 1)
  g.fillRect(x + w - 1, y, 1, h)
}

/**
 * Draws the status bar into `g` at 0,0 (320x32).
 * st: { ammo, hp, armor, weapon, owned[3], keys[3], bullets, shells, maxBullets, maxShells,
 *       hurt (0..1), time (seconds), dead }
 */
export function drawStatusBar(g, st, width = BAR_W) {
  if (width < BAR_W) return drawCompactBar(g, st, width)
  if (!barBase) barBase = steelPanel(BAR_W, BAR_H)
  g.drawImage(barBase, 0, 0)
  for (const k in BOXES) inset(g, BOXES[k][0], BOXES[k][1])
  const label = (str, box) => {
    const [x, w] = BOXES[box]
    smallText(g, str, x + ((w - smallWidth(str)) >> 1), 23, '#a89c88', 1, false)
  }
  const number = (str, box, color = '#e8302a', dark = '#8a1010') => {
    const [x, w] = BOXES[box]
    bigText(g, str, x + ((w - bigWidth(str, 2)) >> 1), 5, color, dark, 2)
  }
  number(st.ammo === null ? '' : String(st.ammo), 'ammo')
  label('AMMO', 'ammo')
  number(`${st.hp}%`, 'health')
  label('HEALTH', 'health')
  number(`${st.armor}%`, 'armor', st.armor > 100 ? '#40a0ff' : '#e8302a', st.armor > 100 ? '#104090' : '#8a1010')
  label('ARMOR', 'armor')

  // ARMS grid
  {
    const [x] = BOXES.arms
    for (let i = 0; i < 3; i++) {
      const col = st.weapon === i + 1 ? '#ffd040' : st.owned[i] ? '#c8bca8' : '#3d3834'
      smallText(g, String(i + 1), x + 7 + i * 10, 8, col, 2, false)
    }
    label('ARMS', 'arms')
  }

  // Keys
  {
    const [x] = BOXES.keys
    const cols = ['#ff3a2a', '#3a7aff', '#ffe040']
    for (let i = 0; i < 3; i++) {
      g.fillStyle = '#0c0c0e'
      g.fillRect(x + 3, 6 + i * 8, 10, 6)
      if (st.keys[i]) {
        g.fillStyle = cols[i]
        g.fillRect(x + 4, 7 + i * 8, 8, 4)
        g.fillStyle = '#fff'
        g.fillRect(x + 5, 8 + i * 8, 3, 1)
      }
    }
  }

  // Ammo table
  {
    const [x] = BOXES.table
    const row = (name, have, max, y, on) => {
      smallText(g, name, x + 3, y, on ? '#ffd040' : '#a89c88', 1, false)
      smallText(g, `${have}/${max}`, x + 22, y, on ? '#ffd040' : '#c8bca8', 1, false)
    }
    row('BUL', st.bullets, st.maxBullets, 7, st.weapon === 2)
    row('SHL', st.shells, st.maxShells, 15, st.weapon === 3)
  }

  // Helmet
  drawHelmet(g, BOXES.face[0] + 15, 17, st)
}

const visorColor = (st) => (st.dead ? [40, 10, 8] : st.hp > 60 ? [40, 230, 90] : st.hp > 25 ? [240, 210, 40] : [240, 50, 30])

/**
 * The narrow layout, COMPACT_W wide at its widest and centered in `width`: a row of three
 * big numbers on top, and a row of keys, ARMS, a visor lamp and the ammo table below.
 */
function drawCompactBar(g, st, width) {
  const h = COMPACT_H
  if (!compactBase || compactBase.width !== width) compactBase = steelPanel(width, h)
  g.drawImage(compactBase, 0, 0)
  const ox = (width - COMPACT_W) >> 1
  const A = { y: 3, h: 24 }
  const B = { y: 28, h: 16 }
  const top = { ammo: [2, 44], health: [48, 56], armor: [106, 52] }
  const low = { keys: [2, 24], arms: [28, 30], lamp: [60, 16], table: [78, 80] }
  for (const k in top) inset(g, ox + top[k][0], top[k][1], A.y, A.h)
  for (const k in low) inset(g, ox + low[k][0], low[k][1], B.y, B.h)

  const number = (str, box, color = '#e8302a', dark = '#8a1010') => {
    const [x, w] = top[box]
    bigText(g, str, ox + x + ((w - bigWidth(str, 2)) >> 1), A.y + 1, color, dark, 2)
  }
  // Lighter than the full bar's labels, which read poorly at this size.
  const label = (str, box) => {
    const [x, w] = top[box]
    smallText(g, str, ox + x + ((w - smallWidth(str)) >> 1), A.y + 17, '#c4b8a2', 1, false)
  }
  number(st.ammo === null ? '' : String(st.ammo), 'ammo')
  label('AMMO', 'ammo')
  number(`${st.hp}%`, 'health')
  label('HEALTH', 'health')
  number(`${st.armor}%`, 'armor', st.armor > 100 ? '#40a0ff' : '#e8302a', st.armor > 100 ? '#104090' : '#8a1010')
  label('ARMOR', 'armor')

  // Keys: three small cards side by side.
  {
    const x = ox + low.keys[0]
    const cols = ['#ff3a2a', '#3a7aff', '#ffe040']
    for (let i = 0; i < 3; i++) {
      g.fillStyle = '#0c0c0e'
      g.fillRect(x + 3 + i * 7, B.y + 4, 6, 8)
      if (st.keys[i]) {
        g.fillStyle = cols[i]
        g.fillRect(x + 4 + i * 7, B.y + 5, 4, 6)
      }
    }
  }
  // Weapon slots
  {
    const x = ox + low.arms[0]
    for (let i = 0; i < 3; i++) {
      const col = st.weapon === i + 1 ? '#ffd040' : st.owned[i] ? '#c8bca8' : '#4a4540'
      smallText(g, String(i + 1), x + 5 + i * 8, B.y + 5, col, 1, false)
    }
  }
  // Visor lamp, standing in for the helmet: its visor color, white when hit.
  {
    const x = ox + low.lamp[0]
    const v = visorColor(st)
    const hit = st.hurt > 0.2 && !st.dead
    const pulse = st.hp < 25 && !st.dead ? 0.5 + 0.5 * Math.sin(st.time * (st.hp < 10 ? 14 : 8)) : 1
    const k = hit ? 1 : pulse
    g.fillStyle = hit ? '#ffffff' : `rgb(${(v[0] * k) | 0},${(v[1] * k) | 0},${(v[2] * k) | 0})`
    g.fillRect(x + 3, B.y + 5, low.lamp[1] - 6, 6)
  }
  // Ammo table
  {
    const x = ox + low.table[0]
    const row = (name, have, max, y, on) => {
      smallText(g, name, x + 3, y, on ? '#ffd040' : '#c4b8a2', 1, false)
      smallText(g, `${have}/${max}`, x + 18, y, on ? '#ffd040' : '#c8bca8', 1, false)
    }
    row('BUL', st.bullets, st.maxBullets, B.y + 3, st.weapon === 2)
    row('SHL', st.shells, st.maxShells, B.y + 9, st.weapon === 3)
  }
}

function drawHelmet(g, cx, cy, st) {
  const hp = st.hp
  const pulse = hp < 25 && !st.dead ? 0.5 + 0.5 * Math.sin(st.time * (hp < 10 ? 14 : 8)) : 1
  g.fillStyle = lin(g, cx - 11, 0, cx + 11, 0, ['#4a5058', '#a8b0ba', '#5a6068'])
  g.beginPath()
  g.moveTo(cx - 11, cy + 9)
  g.lineTo(cx - 11, cy - 2)
  g.quadraticCurveTo(cx - 11, cy - 13, cx, cy - 13)
  g.quadraticCurveTo(cx + 11, cy - 13, cx + 11, cy - 2)
  g.lineTo(cx + 11, cy + 9)
  g.closePath()
  g.fill()
  g.fillStyle = '#2a2e34'
  g.fillRect(cx - 1, cy - 13, 2, 5)
  let visor = hp > 60 ? [40, 230, 90] : hp > 25 ? [240, 210, 40] : [240, 50, 30]
  if (st.dead) visor = [40, 10, 8]
  const hit = st.hurt > 0.2 && !st.dead
  const k = hit ? 1 : pulse
  g.fillStyle = hit ? '#ffffff' : `rgb(${(visor[0] * k) | 0},${(visor[1] * k) | 0},${(visor[2] * k) | 0})`
  g.fillRect(cx - 9, cy - 4, 18, 6)
  g.fillStyle = 'rgba(255,255,255,0.5)'
  g.fillRect(cx - 8, cy - 4, 5, 1)
  g.fillStyle = '#1a1c20'
  g.fillRect(cx - 7, cy + 4, 14, 1)
  g.fillRect(cx - 7, cy + 6, 14, 1)
  if (st.dead) {
    g.strokeStyle = '#0a0a0a'
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(cx - 2, cy - 12); g.lineTo(cx + 1, cy - 6); g.lineTo(cx - 3, cy - 1); g.lineTo(cx + 2, cy + 5); g.lineTo(cx, cy + 9)
    g.stroke()
  }
}

// ---------------------------------------------------------------------------
// The flaming INFERNAL logo, drawn from text.

let logoCache = null
function logoBase(w) {
  if (logoCache && logoCache.w === w) return logoCache
  const h = Math.ceil(w * 0.3)
  const c = canvas(w, h)
  const g = c.getContext('2d')
  const size = Math.floor(w / 5.2)
  g.font = `900 ${size}px Impact, "Arial Black", sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  const y = h - Math.floor(h * 0.12)
  g.lineJoin = 'round'
  g.lineWidth = Math.max(2, size / 7)
  g.strokeStyle = '#1a0402'
  g.strokeText('INFERNAL', w / 2, y)
  g.fillStyle = lin(g, 0, y - size * 0.8, 0, y, ['#fff4a0', '#ffb020', '#ff4a10', '#8a0a04'])
  g.fillText('INFERNAL', w / 2, y)
  logoCache = { w, h, c, top: y - size * 0.75 }
  return logoCache
}

/** Draws the logo centered at x, with its top at y, `w` wide, with flames moving by time `t`. */
export function drawLogo(g, x, y, w, t, still) {
  w = Math.max(40, Math.floor(w))
  const L = logoBase(w)
  const left = x - w / 2
  // Flames licking up from the letters
  const n = 18
  for (let i = 0; i < n; i++) {
    const fx = left + (w * (i + 0.5)) / n
    const flick = still ? 0.6 : 0.5 + 0.5 * Math.sin(t * (5 + (i % 4)) + i * 1.7)
    const fh = (w / 14) * (0.6 + 0.8 * flick) * (0.6 + hash(i, 0, 5) * 0.6)
    const base = y + L.top
    g.fillStyle = lin(g, 0, base - fh, 0, base + 4, ['rgba(255,200,40,0)', 'rgba(255,140,20,0.9)', 'rgba(255,60,0,0.9)'])
    g.beginPath()
    g.moveTo(fx - w / n / 1.4, base + 4)
    g.quadraticCurveTo(fx + (flick - 0.5) * 6, base - fh * 0.5, fx, base - fh)
    g.quadraticCurveTo(fx + w / n / 2, base - fh * 0.3, fx + w / n / 1.4, base + 4)
    g.fill()
  }
  g.drawImage(L.c, left, y)
  return L.h
}
