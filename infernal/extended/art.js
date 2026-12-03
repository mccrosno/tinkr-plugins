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

// Raw meat with dark creases, purple veins, half-buried ribs and a seam of teeth.
function fleshTex() {
  return makeTex((x, y) => {
    const f = fbm(x, y, 100)
    let k = 0.5 + 0.65 * f
    let c = [158 * k, 36 * k, 34 * k]
    const ridge = fbm(x + 5, y + 9, 102)
    if (ridge > 0.6) {
      const h = Math.min(1, (ridge - 0.6) * 4)
      c = [c[0] + 80 * h, c[1] + 46 * h, c[2] + 44 * h] // wet highlights on the folds
    }
    const cr = Math.abs(vnoise(x, y, 16, 103) - 0.5)
    if (cr < 0.05) c = mul(c, 0.3 + cr * 12) // deep creases
    const v = Math.abs(vnoise(x, y, 8, 104) - 0.5) + Math.abs(vnoise(x, y, 32, 105) - 0.5) * 0.35
    if (v < 0.035) {
      const t = 1 - v / 0.035
      c = [c[0] * (1 - t) + 92 * t, c[1] * (1 - t) + 24 * t, c[2] * (1 - t) + 70 * t] // veins
    }
    // A rib cage pushing through the meat: four arched ribs, buried at the ends
    if (x >= 4 && x <= 60 && y <= 30) {
      const t = (x - 32) / 28
      for (let i = 0; i < 4; i++) {
        const cy = 7 + i * 6 + t * t * 6 - (i - 1.5) * t * t * 1.2
        const d = y - cy
        const bury = Math.abs(t) + (fbm(x, i * 16, 106) - 0.5) * 0.6
        if (bury > 0.85) continue
        if (Math.abs(d) < 1.9) {
          const b = (d < -0.8 ? 1.12 : d > 0.8 ? 0.62 : 0.95) * (0.85 + 0.2 * f) * (1 - Math.max(0, bury - 0.6))
          return [228 * b, 210 * b, 176 * b]
        }
        if (d >= 1.9 && d < 3) return mul(c, 0.4) // shadow under each rib
      }
    }
    // A lipless mouth of teeth
    if (x >= 12 && x <= 51 && y >= 38 && y <= 58) {
      const my = 47 + Math.sin((x - 12) * 0.16) * 2
      const d = y - my
      const half = 19.5 - Math.abs(x - 31.5)
      const open = clamp(half * 0.35, 0, 1.4)
      if (Math.abs(d) < open) return [22, 3, 4]
      const tx = (x - 12) % 5
      const tooth = clamp(half * 0.5, 0, 4) - Math.abs(tx - 2) * 1.3
      if (d < 0 && -d < open + tooth) return tx === 0 ? [120, 100, 80] : -d > open + tooth - 1 ? [190, 172, 136] : [238, 226, 196]
      if (d > 0 && d < open + tooth * 0.8) return tx === 0 ? [110, 90, 70] : [214, 198, 164]
      const lip = Math.abs(d) - open - 4
      if (lip < 3 && half > 0) return mul(c, lip < 0 ? 0.55 : 1.25 - lip * 0.08) // swollen lips
    }
    return c
  })
}

// Skulls and long bones stacked in dark mortar.
function boneTex() {
  return makeTex((x, y) => {
    const row = y >> 4
    const ly = y & 15
    const mortar = () => {
      const k = 0.5 + 0.5 * fbm(x, y, 120)
      return [46 * k, 36 * k, 30 * k]
    }
    const grime = 0.8 + 0.3 * fbm(x, y, 121)
    const stain = fbm(x + 17, y + 3, 122) > 0.64 ? [0.72, 0.46, 0.38] : [1, 1, 1]
    const boneCol = (k) => [226 * k * grime * stain[0], 210 * k * grime * stain[1], 172 * k * grime * stain[2]]
    if ((row & 1) === 0) {
      // A row of skulls
      const off = row & 2 ? 8 : 0
      const lx = (x + off) & 15
      const tint = 0.85 + 0.2 * hash((x + off) >> 4, row, 123)
      const dx = lx - 7.5
      const dy = ly - 6.5
      const r2 = dx * dx + dy * dy
      const inCran = r2 < 36
      const inJaw = ly >= 9 && ly <= 14 && lx >= 4 && lx <= 11
      if (!inCran && !inJaw) return mortar()
      // Eye sockets, nose and teeth
      const e1 = (lx - 5) ** 2 + (ly - 7.5) ** 2
      const e2 = (lx - 10) ** 2 + (ly - 7.5) ** 2
      if (e1 < 3.2 || e2 < 3.2) return [16, 10, 8]
      if (ly >= 9 && ly <= 11 && Math.abs(lx - 7.5) <= (ly - 8) * 0.6) return [24, 16, 12]
      if (ly === 13 && (lx & 1)) return [40, 30, 24]
      if (ly === 12) return [30, 22, 18]
      const shade = inCran ? 1.15 - (dx + dy) * 0.045 - r2 * 0.006 : 0.85 - (ly - 9) * 0.03
      return boneCol(shade * tint)
    }
    // A row of long bones, two per row
    const band = ly < 8 ? 0 : 1
    const cy = band ? 11.5 : 4
    const off = ((hash(row, band, 124) * 4) | 0) * 8
    const lx = (x + off) & 31
    const d = ly - cy
    const knob = Math.min(
      (lx - 3) ** 2 + (d + 1.4) ** 2, (lx - 3) ** 2 + (d - 1.4) ** 2,
      (lx - 28) ** 2 + (d + 1.4) ** 2, (lx - 28) ** 2 + (d - 1.4) ** 2,
    )
    if (knob < 5 || (lx > 3 && lx < 28 && Math.abs(d) < 1.8)) {
      const k = (1.1 - d * 0.12) * (0.85 + 0.15 * hash(lx >> 3, row + band, 125))
      return boneCol(k)
    }
    return mortar()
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

// Molten rock: bright orange-yellow flows around drifting plates of dark crust.
function lavaFloor() {
  const pts = []
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) pts.push([i * 16 + 2 + hash(i, j, 110) * 12, j * 16 + 2 + hash(i, j, 111) * 12, hash(i, j, 112)])
  }
  return makeTex((x, y) => {
    let d1 = 1e9
    let d2 = 1e9
    let id = 0
    for (const p of pts) {
      for (let ox = -64; ox <= 64; ox += 64) {
        for (let oy = -64; oy <= 64; oy += 64) {
          const dx = x - p[0] - ox
          const dy = y - p[1] - oy
          const d = Math.sqrt(dx * dx + dy * dy)
          if (d < d1) { d2 = d1; d1 = d; id = p[2] } else if (d < d2) d2 = d
        }
      }
    }
    const edge = d2 - d1
    const f = fbm(x, y, 113)
    const lim = 2.6 + f * 3
    if (id > 0.38 && edge > lim) {
      // Crust: dark basalt with hot cracks
      if (edge < lim + 1.2) return [150, 36, 8]
      const crack = Math.abs(vnoise(x, y, 8, 114) - 0.5) < 0.025
      if (crack) return [230, 90, 14]
      const k = 0.55 + 0.7 * fbm(x + 9, y + 21, 115)
      return [48 * k, 28 * k, 22 * k]
    }
    // Molten flow: hottest along the seams
    const t = clamp(1 - edge / 9 + (f - 0.5) * 0.8, 0, 1)
    const swirl = 0.85 + 0.3 * vnoise(x, y, 4, 116)
    return [255 * swirl, (96 + 150 * t) * swirl, (12 + 110 * t * t) * swirl]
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
  walls.push(fleshTex(), boneTex()) // 11 flesh (K), 12 bone (N)
  return {
    walls, // indexed by levels.js WALL_TEX / DOOR_TEX / EXIT_TEX
    floors: [tileFloor(), grateFloor(), woodFloor(), rockFloor(), dirtFloor(), lavaFloor()], // 5 lava

    ceils: [panelCeil(), rockCeil(), lampCeil()],
    sky: buildSky(),
  }
}

// A 256x100 red-orange sky panorama with streaky clouds and two mountain ranges.
export const SKY_W = 256
export const SKY_H = 100
function buildSky() {
  const d = new Uint32Array(SKY_W * SKY_H)
  const ridge = (x, seed, base, amp) => {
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
// Shared bits for the bigger monsters

const BONE = '#eadfc4'
const BONE_D = '#9a8a6a'

// A tapered limb through joint points (x0, y0, x1, y1, ...), from width w0 to w1.
function limb(g, col, w0, w1, ...pts) {
  g.strokeStyle = col
  g.lineCap = 'round'
  g.lineJoin = 'round'
  const n = pts.length / 2 - 1
  for (let i = 0; i < n; i++) {
    g.lineWidth = Math.max(0.2, w0 + (w1 - w0) * (n > 1 ? i / (n - 1) : 0))
    g.beginPath()
    g.moveTo(pts[i * 2], pts[i * 2 + 1])
    g.lineTo(pts[i * 2 + 2], pts[i * 2 + 3])
    g.stroke()
  }
}

// Three claws at (x, y), pointing along dx (-1 left, 1 right, 0 down).
function claws(g, x, y, dx, col = BONE, s = 1) {
  for (let k = -1; k <= 1; k++) {
    if (dx === 0) poly(g, col, x + k * 1.6 * s - 0.7 * s, y, x + k * 1.6 * s + 0.7 * s, y, x + k * 1.9 * s, y + 2.2 * s)
    else poly(g, col, x, y + k * 1.1 * s - 0.6 * s, x, y + k * 1.1 * s + 0.6 * s, x + dx * 2.4 * s, y + k * 1.3 * s + 0.6 * s)
  }
}

function strokeLine(g, col, w, ...pts) {
  g.strokeStyle = col
  g.lineWidth = w
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  g.stroke()
}

// ---------------------------------------------------------------------------
// The hound: a lean, skinless hell-beast on four legs, ribs showing, eyes burning. Faces left,
// head turned toward the viewer.

function houndCols(pain, dead) {
  if (pain) return { a: '#f4a894', m: '#d07a68', b: '#a85848', d: '#5a2018', s: '#ffe6da', eye: '#ffffff' }
  if (dead) return { a: '#a83a2e', m: '#8a2a20', b: '#5a120c', d: '#240604', s: '#d08a78', eye: '#7a2010' }
  return { a: '#d44c3a', m: '#a8302a', b: '#661410', d: '#2a0604', s: '#f4aa92', eye: '#fff27a' }
}

// Head in local coordinates: skull at 0,0, snout to the left. jaw 0..1 opens the mouth.
function houndHead(g, c, jaw, eyesLit = true) {
  // Bone spikes swept back
  poly(g, BONE_D, 1, -4, 11, -9.5, 4, -1)
  poly(g, BONE, 2, -2, 12.5, -4.5, 4, 1)
  // Lower jaw and the inside of the mouth, hinged at (2, 3)
  const a = -jaw * 0.8
  const jx = (px, py) => [2 + px * Math.cos(a) - py * Math.sin(a), 3 + px * Math.sin(a) + py * Math.cos(a)]
  if (jaw > 0.05) {
    const [tx, ty] = jx(-13, 0.5)
    poly(g, '#3a0404', 2, 3, -11.5, 3.5, tx, ty)
    ell(g, (tx - 6) / 2 - 1, (ty + 4) / 2 + 0.5, 3.5, 1.2, '#b8303a', a * 0.5)
  }
  g.save()
  g.translate(2, 3)
  g.rotate(a)
  poly(g, c.b, 1, -0.5, -12.5, 0, -11.5, 2.8, 0, 3.6)
  for (let i = 0; i < 4; i++) poly(g, '#f4eedc', -11.5 + i * 2.6, 0.3, -10.1 + i * 2.6, 0.3, -10.8 + i * 2.6, -1.7)
  g.restore()
  // Skull and snout
  g.fillStyle = rad(g, -1, -2, 8, [c.a, c.b])
  g.beginPath(); g.ellipse(0, 0, 6.5, 5, 0, 0, Math.PI * 2); g.fill()
  g.fillStyle = lin(g, 0, -3, 0, 4, [c.a, c.b])
  poly(g, g.fillStyle, -3, -3.5, -11.5, 1, -12, 3.6, -1, 4)
  // Bare bone over the brow and the bridge of the snout
  poly(g, BONE, -1.5, -5, 4.5, -4.6, 1, -2.4, -9.5, 1, -11, 0.8)
  poly(g, BONE_D, 1, -2.4, -9.5, 1, -9, 1.8, 0.5, -1.4)
  // Upper fangs
  for (let i = 0; i < 4; i++) poly(g, '#f4eedc', -11 + i * 2.5, 3.3, -9.7 + i * 2.5, 3.3, -10.4 + i * 2.5, 5.6)
  ell(g, -11.2, 1.9, 0.7, 0.5, c.d)
  // Two burning eyes
  if (eyesLit) {
    g.fillStyle = 'rgba(255,130,20,0.75)'
    g.fillRect(-6, -2.8, 4.4, 3)
    g.fillRect(-0.8, -2.6, 4, 3)
  }
  g.fillStyle = c.eye
  g.fillRect(-5.4, -2.2, 3.2, 1.8)
  g.fillRect(-0.2, -2, 2.8, 1.8)
}

const HOUND_POSES = {
  walk0: {
    legs: [[22, 40, 19, 50, 18, 56, 15, 61.5], [25, 40, 28, 49, 28, 55, 26, 61.5], [50, 38, 46, 47, 53, 53, 51, 61.5], [52, 37, 52, 46, 58, 53, 58, 61.5]],
    head: [10, 35, 0], jaw: 0.15, tail: [64, 35, 62, 24],
  },
  walk1: {
    legs: [[22, 40, 15, 47, 11, 53, 7, 60], [25, 40, 23, 50, 22, 56, 20, 61.5], [50, 38, 53, 46, 59, 51, 61, 57], [52, 37, 46, 46, 50, 54, 47, 61.5]],
    head: [10, 36, 0.05], jaw: 0.2, tail: [63, 31, 63, 20], ty: -1,
  },
  wind: {
    legs: [[22, 40, 16, 45, 15, 52, 11, 58], [25, 40, 22, 47, 23, 53, 19, 58], [50, 38, 44, 46, 51, 52, 48, 59], [52, 37, 48, 46, 55, 52, 54, 59]],
    head: [11, 40, -0.15], jaw: 0.45, tail: [64, 27, 62, 16], ty: 3, rot: -0.04,
  },
  lunge: {
    legs: [[22, 40, 15, 43, 8, 44, 2, 45], [25, 40, 18, 45, 12, 47, 6, 49], [50, 38, 54, 44, 57, 47, 60, 50], [52, 37, 56, 42, 58, 46, 61, 48]],
    head: [9, 34, 0.18], jaw: 1, tail: [60, 33, 61, 30], ty: -5, sx: 1.12, sy: 0.92, rot: 0.04,
  },
  pain: {
    legs: [[22, 40, 18, 50, 16, 56, 13, 61.5], [25, 40, 29, 49, 30, 55, 28, 61.5], [50, 38, 46, 47, 53, 53, 51, 61.5], [52, 37, 53, 46, 59, 53, 59, 61.5]],
    head: [12, 32, 0.55], jaw: 0.75, tail: [64, 40, 63, 47],
  },
  die0: {
    legs: [[22, 40, 18, 45, 13, 43, 9, 46], [25, 40, 22, 47, 18, 47, 15, 50], [50, 38, 46, 47, 53, 53, 51, 61.5], [52, 37, 52, 46, 58, 53, 58, 61.5]],
    head: [10, 34, 0.8], jaw: 1, tail: [64, 44, 62, 52], rot: 0.32, pivot: [54, 60],
  },
}

function houndDraw(g, c, p) {
  const [px, py] = p.pivot || [32, 40]
  g.save()
  // Leave a margin for the snout and the tail
  g.translate(33.5, 62)
  g.scale(0.9, 0.9)
  g.translate(-32, -62)
  g.translate(px, py + (p.ty || 0))
  g.rotate(p.rot || 0)
  g.scale(p.sx || 1, p.sy || 1)
  g.translate(-px, -py)
  const [nf, ff, nh, fh] = p.legs
  // Far legs
  limb(g, c.b, 4.2, 2.1, ...ff)
  limb(g, c.b, 6, 2.2, ...fh)
  claws(g, ff[6] - 1, ff[7] + 0.4, -1, BONE_D, 0.8)
  claws(g, fh[6] - 1, fh[7] + 0.4, -1, BONE_D, 0.8)
  // Tail, with a barbed bone tip
  g.strokeStyle = c.b
  g.lineWidth = 1.8
  g.lineCap = 'round'
  g.beginPath(); g.moveTo(55, 34); g.quadraticCurveTo(p.tail[0], p.tail[1], p.tail[2], p.tail[3]); g.stroke()
  ell(g, p.tail[2], p.tail[3], 1.6, 1.6, BONE)
  // Body: deep chest, tucked belly, bony haunch
  g.fillStyle = lin(g, 0, 28, 0, 47, [c.a, c.m, c.b])
  g.beginPath()
  g.moveTo(17, 33)
  g.quadraticCurveTo(22, 29, 30, 29.5)
  g.quadraticCurveTo(36, 30, 40, 33)
  g.quadraticCurveTo(46, 29, 52, 29)
  g.quadraticCurveTo(57.5, 30, 57, 36)
  g.quadraticCurveTo(57, 44, 50, 45)
  g.quadraticCurveTo(45, 43, 41, 40.5)
  g.quadraticCurveTo(34, 47, 27, 47)
  g.quadraticCurveTo(18, 47, 16, 40)
  g.closePath()
  g.fill()
  // The rib cage, open to the air
  ell(g, 33, 39.5, 7.5, 4.6, c.d)
  ell(g, 33, 41, 5, 2.4, '#5a0a10')
  for (let i = 0; i < 4; i++) {
    const x = 27.5 + i * 3.3
    g.strokeStyle = BONE
    g.lineWidth = 1.25
    g.beginPath(); g.moveTo(x + 1, 33.5); g.quadraticCurveTo(x - 1.6, 39, x + 0.6, 44.5 - i * 0.7); g.stroke()
  }
  // Muscle fibres on the shoulder and haunch
  g.strokeStyle = c.s
  g.lineWidth = 0.55
  g.beginPath()
  g.moveTo(19, 34); g.quadraticCurveTo(21, 39, 23.5, 44)
  g.moveTo(21.5, 32); g.quadraticCurveTo(24, 37, 26, 42)
  g.moveTo(47, 31); g.quadraticCurveTo(52, 35, 53.5, 42)
  g.moveTo(50.5, 30.5); g.quadraticCurveTo(55, 34, 55.5, 39)
  g.stroke()
  // Spine ridge
  for (const [x, y, h] of [[21, 31.2, 2], [25.5, 30, 2.6], [30, 29.8, 2.2], [46, 30, 2], [50.5, 29.2, 2.4]]) {
    poly(g, BONE, x - 1.3, y + 1, x + 1.3, y + 1, x + 2, y - h)
  }
  // Near legs
  limb(g, c.m, 4.6, 2.2, ...nf)
  limb(g, c.m, 6.6, 2.3, ...nh)
  ell(g, nh[0] - 1, nh[1], 4.5, 5, c.m)
  claws(g, nf[6] - 1, nf[7] + 0.4, -1)
  claws(g, nh[6] - 1, nh[7] + 0.4, -1)
  // Neck and head
  const [hx, hy, hr] = p.head
  limb(g, c.b, 8, 6, 22, 36, hx + 3, hy + 1)
  g.save()
  g.translate(hx, hy)
  g.rotate(hr)
  houndHead(g, c, p.jaw, !p.dim)
  g.restore()
  g.restore()
}

function hound(frame) {
  return makeSprite(96, (g) => houndDraw(g, houndCols(frame === 'pain'), HOUND_POSES[frame]))
}

function houndDeath(n) {
  return makeSprite(96, (g) => {
    const c = houndCols(false, true)
    if (n === 0) {
      houndDraw(g, c, { ...HOUND_POSES.die0, dim: false })
      ell(g, 30, 38, 3, 2.5, '#ff3a20')
      return
    }
    if (n === 1) {
      // Collapsed on its side
      ell(g, 34, 61, 24, 3, '#5a0a08')
      limb(g, c.b, 3, 1.5, 44, 57, 52, 52, 57, 54)
      limb(g, c.b, 3, 1.5, 26, 57, 20, 51, 15, 52)
      g.fillStyle = lin(g, 0, 48, 0, 62, [c.a, c.b])
      g.beginPath(); g.ellipse(35, 56, 17, 6.5, 0.05, 0, Math.PI * 2); g.fill()
      ell(g, 33, 56, 7, 3, c.d)
      for (let i = 0; i < 4; i++) strokeLine(g, BONE, 1.2, 28 + i * 3.4, 59, 27 + i * 3.4, 54, 29 + i * 3.4, 50.5)
      limb(g, c.m, 4, 1.6, 40, 58, 47, 61, 55, 60.5)
      limb(g, c.m, 3.5, 1.5, 26, 58, 19, 61, 13, 61.5)
      g.save()
      g.translate(13, 56)
      g.rotate(-0.35)
      houndHead(g, c, 0.55, false)
      g.restore()
      return
    }
    // A carcass: a pool of blood, a cage of ribs and a bare skull
    ell(g, 32, 61, 28, 3.5, '#4a0805')
    ell(g, 26, 60, 12, 2.2, '#7a1010')
    g.fillStyle = lin(g, 0, 55, 0, 63, [c.b, c.d])
    g.beginPath(); g.ellipse(36, 60, 17, 3.6, 0, 0, Math.PI * 2); g.fill()
    for (let i = 0; i < 5; i++) {
      const x = 28 + i * 3.6
      g.strokeStyle = i & 1 ? BONE_D : BONE
      g.lineWidth = 1.2
      g.beginPath(); g.moveTo(x, 60); g.quadraticCurveTo(x - 2, 53, x + 2.5, 50 + i * 0.4); g.stroke()
    }
    strokeLine(g, BONE_D, 1.6, 26, 51, 47, 53)
    ell(g, 50, 59, 6, 2.6, c.m)
    strokeLine(g, c.b, 1.4, 54, 60, 60, 61, 63, 58)
    // Skull
    ell(g, 12, 57, 5, 4, BONE)
    poly(g, BONE, 9, 55.5, 2, 58.5, 2.5, 60.5, 10, 60)
    ell(g, 10.5, 57, 1.3, 1, '#1a0604')
    ell(g, 14, 57, 1.1, 0.9, '#1a0604')
    for (let i = 0; i < 3; i++) poly(g, '#f4eedc', 3 + i * 2.3, 60.3, 4.2 + i * 2.3, 60.3, 3.6 + i * 2.3, 62)
  })
}

// ---------------------------------------------------------------------------
// The brute: a hulk of flesh with iron plates bolted and fused into it, a hand that is a
// slag cannon (green core, orange vents) and a clawed fist on the other arm.

function bruteCols(pain) {
  return pain
    ? { fa: '#e8a898', fb: '#a05e4e', fd: '#5a2a20', aa: '#f0f2f6', am: '#b4bac2', ad: '#5e646c', tr: '#f4cc8c', glow: '#ffffff', hot: '#ffe0b0' }
    : { fa: '#a85a42', fb: '#521e14', fd: '#240a06', aa: '#aaa49c', am: '#5c5550', ad: '#221e1c', tr: '#b8843e', glow: '#b8ff3a', hot: '#ff8a20' }
}

function bruteLegs(g, c, step) {
  for (const [lx, s] of [[18, -step], [35, step]]) {
    const x = lx + s
    g.fillStyle = lin(g, x - 1, 0, x + 12, 0, [c.fb, c.fa, c.fb])
    poly(g, g.fillStyle, x - 1, 44, x + 12, 44, x + 11, 54, x, 54)
    g.strokeStyle = c.fb
    g.lineWidth = 0.6
    g.beginPath(); g.moveTo(x + 3, 46); g.quadraticCurveTo(x + 5, 50, x + 4, 53); g.stroke()
    g.fillStyle = lin(g, x, 0, x + 11, 0, [c.ad, c.aa, c.am, c.ad])
    poly(g, g.fillStyle, x - 0.5, 53, x + 11.5, 53, x + 10.5, 60, x + 0.5, 60)
    ell(g, x + 5.5, 53, 4.4, 3, c.am)
    ell(g, x + 4.6, 52.2, 1.4, 0.9, c.aa)
    g.fillStyle = lin(g, 0, 58, 0, 64, [c.am, c.ad])
    poly(g, g.fillStyle, x - 2.5, 64, x - 1, 58.5, x + 12, 58.5, x + 13.5, 64)
    g.fillStyle = c.fd
    g.fillRect(x + 5, 60.5, 1, 3.5)
  }
}

function bruteTorso(g, c, dy = 0) {
  g.fillStyle = rad(g, 30, 26 + dy, 22, [c.fa, c.fa, c.fb])
  g.beginPath()
  g.moveTo(13, 20 + dy); g.lineTo(51, 20 + dy)
  g.quadraticCurveTo(53, 34 + dy, 47, 47 + dy)
  g.lineTo(17, 47 + dy)
  g.quadraticCurveTo(11, 34 + dy, 13, 20 + dy)
  g.closePath(); g.fill()
  // A hide loincloth between two iron hip plates
  poly(g, '#3a2418', 26, 44 + dy, 38, 44 + dy, 36.5, 53 + dy, 32, 51.5 + dy, 27.5, 53 + dy)
  for (const [x, f] of [[16, -1], [40, 1]]) {
    g.fillStyle = lin(g, x, 0, x + 8, 0, [c.am, c.aa, c.ad])
    poly(g, g.fillStyle, x, 44 + dy, x + 8, 44 + dy, x + 8 + f * 1.5, 51 + dy, x + f * 1.5, 51 + dy)
    ell(g, x + 4, 46.5 + dy, 0.7, 0.7, c.tr)
  }
  g.fillStyle = c.ad
  g.fillRect(16, 43 + dy, 32, 2)
  g.fillStyle = c.tr
  g.fillRect(30.5, 43 + dy, 3, 2)
  // Belly bands bolted into the flesh
  for (const y of [36, 40]) {
    g.fillStyle = lin(g, 0, y + dy, 0, y + 3 + dy, [c.aa, c.am, c.ad])
    g.fillRect(19, y + dy, 26, 2.6)
    ell(g, 20.5, y + 1.3 + dy, 0.7, 0.7, c.tr)
    ell(g, 43.5, y + 1.3 + dy, 0.7, 0.7, c.tr)
  }
  // Chest plate, its edges swallowed by swollen flesh
  g.fillStyle = lin(g, 18, 18 + dy, 40, 36 + dy, [c.aa, c.am, c.ad])
  poly(g, g.fillStyle, 19, 19 + dy, 45, 19 + dy, 43, 30 + dy, 32, 34.5 + dy, 21, 30 + dy)
  poly(g, c.aa, 31.4, 19.5 + dy, 32.6, 19.5 + dy, 32.6, 33.8 + dy, 31.4, 33.8 + dy)
  for (const [x, y] of [[21.5, 21], [42.5, 21], [24, 28], [40, 28]]) ell(g, x, y + dy, 0.8, 0.8, c.tr)
  for (const [x, y, rx, ry] of [[20.2, 26, 2.2, 3.4], [44, 25.5, 2, 3.2], [26.5, 33.2, 3, 1.6], [37.8, 32.8, 2.6, 1.5]]) {
    ell(g, x, y + dy, rx, ry, c.fa)
  }
  g.strokeStyle = c.ad
  g.lineWidth = 0.6
  g.beginPath()
  for (const [x, y] of [[19.6, 24.5], [19.8, 27.5], [44.6, 24.2], [44.6, 27], [26, 32.6], [38, 32.3]]) {
    g.moveTo(x - 1.1, y + dy - 0.6); g.lineTo(x + 1.1, y + dy + 0.6)
  }
  g.stroke()
}

function bruteShoulders(g, c, dy = 0) {
  for (const sgn of [-1, 1]) {
    const m = (x) => (sgn < 0 ? x : 64 - x)
    poly(g, c.am, m(8), 16 + dy, m(11.5), 13.5 + dy, m(4), 5 + dy)
    poly(g, c.aa, m(14), 13 + dy, m(17.5), 13.5 + dy, m(13), 4 + dy)
    g.fillStyle = lin(g, 0, 12 + dy, 0, 28 + dy, [c.aa, c.am, c.ad])
    g.beginPath(); g.ellipse(m(13), 20 + dy, 10, 7.2, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = lin(g, 0, 22 + dy, 0, 30 + dy, [c.am, c.ad])
    g.beginPath(); g.ellipse(m(13.5), 26.5 + dy, 8.5, 3.6, 0, 0, Math.PI * 2); g.fill()
    g.strokeStyle = c.tr
    g.lineWidth = 0.9
    g.beginPath(); g.ellipse(m(13), 20 + dy, 9.2, 6.4, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke()
    ell(g, m(9), 19 + dy, 0.8, 0.8, c.tr)
    ell(g, m(17), 19 + dy, 0.8, 0.8, c.tr)
  }
}

function bruteHead(g, c, dy = 0, lit = true) {
  ell(g, 32, 15 + dy, 8, 5.5, c.fb)
  g.fillStyle = rad(g, 31, 10 + dy, 7, [c.fa, c.fb])
  g.beginPath(); g.ellipse(32, 11.5 + dy, 6, 6, 0, 0, Math.PI * 2); g.fill()
  g.fillStyle = lin(g, 0, 5 + dy, 0, 14 + dy, [c.aa, c.am, c.ad])
  poly(g, g.fillStyle, 25.5, 6.5 + dy, 38.5, 6.5 + dy, 38, 12.5 + dy, 32, 14.5 + dy, 26, 12.5 + dy)
  g.fillStyle = c.fd
  g.fillRect(26.8, 9 + dy, 4.8, 2.6)
  g.fillRect(32.4, 9 + dy, 4.8, 2.6)
  if (lit) {
    g.fillStyle = 'rgba(160,255,60,0.6)'
    g.fillRect(26.5, 8.6 + dy, 5.4, 3.4)
    g.fillRect(32.1, 8.6 + dy, 5.4, 3.4)
    g.fillStyle = c.glow
    g.fillRect(27.4, 9.6 + dy, 3.6, 1.4)
    g.fillRect(33, 9.6 + dy, 3.6, 1.4)
  }
  ell(g, 26.8, 7.6 + dy, 0.7, 0.7, c.tr)
  ell(g, 37.2, 7.6 + dy, 0.7, 0.7, c.tr)
  poly(g, c.fb, 28, 14 + dy, 36, 14 + dy, 35, 17.5 + dy, 29, 17.5 + dy)
  g.fillStyle = c.fd
  g.fillRect(29, 15.4 + dy, 6, 1)
  poly(g, BONE, 28.6, 16.5 + dy, 26.6, 11 + dy, 30.2, 15 + dy)
  poly(g, BONE, 35.4, 16.5 + dy, 37.4, 11 + dy, 33.8, 15 + dy)
}

function bruteFist(g, c, sw, dy = 0) {
  g.fillStyle = lin(g, 46, 0, 60, 0, [c.fb, c.fa, c.fb])
  poly(g, g.fillStyle, 45, 24 + dy, 57, 24 + dy, 59 + sw * 0.5, 40 + dy, 49 + sw * 0.5, 42 + dy)
  g.fillStyle = lin(g, 48, 0, 61, 0, [c.ad, c.aa, c.am, c.ad])
  poly(g, g.fillStyle, 48 + sw * 0.6, 37 + dy, 60 + sw * 0.6, 36 + dy, 60.5 + sw, 45 + dy, 48.5 + sw, 46 + dy)
  g.fillStyle = c.tr
  g.fillRect(48.5 + sw * 0.6, 37.5 + dy, 11.5, 1)
  g.fillStyle = rad(g, 53 + sw, 47 + dy, 7, [c.fa, c.fb])
  g.beginPath(); g.ellipse(54.5 + sw, 49 + dy, 5.8, 5.2, 0, 0, Math.PI * 2); g.fill()
  g.strokeStyle = c.fd
  g.lineWidth = 0.6
  g.beginPath()
  for (const x of [52, 55, 58]) { g.moveTo(x + sw, 47 + dy); g.lineTo(x + sw, 52 + dy) }
  g.stroke()
  claws(g, 54.5 + sw, 53.5 + dy, 0, BONE, 1.1)
}

// The slag cannon hanging at the brute's right side (the viewer's left).
function bruteCannonDown(g, c, sw, dy = 0) {
  g.fillStyle = lin(g, 4, 0, 18, 0, [c.fb, c.fa, c.fb])
  poly(g, g.fillStyle, 7, 24 + dy, 19, 24 + dy, 17, 34 + dy, 6, 34 + dy)
  const x = 3 + sw * 0.5
  g.fillStyle = lin(g, x, 0, x + 14, 0, [c.ad, c.am, c.aa, c.am, c.ad])
  g.fillRect(x, 31 + dy, 14, 21)
  for (const y of [31, 40.5, 50]) {
    g.fillStyle = lin(g, 0, y + dy, 0, y + 2 + dy, [c.tr, '#5a3a14'])
    g.fillRect(x - 0.5, y + dy, 15, 2)
  }
  for (let i = 0; i < 3; i++) {
    g.fillStyle = 'rgba(255,120,20,0.6)'
    g.fillRect(x + 2.4 + i * 3.5, 42.6 + dy, 3, 6.4)
    g.fillStyle = c.hot
    g.fillRect(x + 3 + i * 3.5, 43.5 + dy, 1.8, 4.6)
  }
  poly(g, c.am, x + 2, 52 + dy, x + 12, 52 + dy, x + 10.5, 57 + dy, x + 3.5, 57 + dy)
  ell(g, x + 7, 57 + dy, 3.6, 1.5, '#0a0a08')
  ell(g, x + 7, 57.2 + dy, 2.2, 0.9, c.glow)
  ell(g, x + 7, 31.5 + dy, 7.5, 2.4, c.fa)
  g.strokeStyle = c.glow
  g.lineWidth = 1.3
  g.lineCap = 'round'
  g.beginPath(); g.moveTo(18, 21 + dy); g.quadraticCurveTo(21, 30 + dy, x + 13.5, 36 + dy); g.stroke()
}

// The cannon raised and pointed at the viewer, seen end-on.
function bruteCannonUp(g, c, firing) {
  g.fillStyle = lin(g, 4, 0, 20, 0, [c.fb, c.fa, c.fb])
  poly(g, g.fillStyle, 7, 23, 19, 23, 20, 31, 6, 32)
  g.strokeStyle = c.glow
  g.lineWidth = 1.3
  g.lineCap = 'round'
  g.beginPath(); g.moveTo(19, 21); g.quadraticCurveTo(23, 27, 19, 32); g.stroke()
  g.fillStyle = lin(g, 3, 22, 21, 41, [c.aa, c.am, c.ad])
  g.beginPath(); g.ellipse(12, 31, 9.5, 9, 0, 0, Math.PI * 2); g.fill()
  g.strokeStyle = c.tr
  g.lineWidth = 1.3
  g.beginPath(); g.ellipse(12, 31, 7.4, 7, 0, 0, Math.PI * 2); g.stroke()
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.4
    ell(g, 12 + Math.cos(a) * 8.6, 31 + Math.sin(a) * 8.1, 0.9, 0.9, c.hot)
  }
  ell(g, 12, 31, 4.8, 4.6, '#070806')
  g.fillStyle = rad(g, 12, 31, 4, ['#f4ffc0', c.glow, '#2a5a06'])
  g.beginPath(); g.ellipse(12, 31, 3.4, 3.2, 0, 0, Math.PI * 2); g.fill()
  if (firing) {
    star(g, 12, 31, 17, 6, '#ff8a20', 9)
    star(g, 12, 31, 12, 4.5, '#c8ff50', 9)
    ell(g, 12, 31, 5, 5, '#fbffe0')
  }
}

function bruteDraw(g, frame, c) {
  const step = frame === 'walk1' ? 2.5 : frame === 'walk0' ? -2 : 0
  const sw = frame === 'walk1' ? -2 : frame === 'walk0' ? 2 : 0
  const aiming = frame === 'aim' || frame === 'fire'
  bruteLegs(g, c, step)
  bruteTorso(g, c)
  bruteFist(g, c, sw)
  if (!aiming) bruteCannonDown(g, c, -sw)
  bruteShoulders(g, c)
  bruteHead(g, c, frame === 'pain' ? -1 : 0)
  if (aiming) bruteCannonUp(g, c, frame === 'fire')
}

function brute(frame) {
  return makeSprite(96, (g) => bruteDraw(g, frame, bruteCols(frame === 'pain')))
}

function bruteDeath(n) {
  return makeSprite(96, (g) => {
    const c = bruteCols(false)
    const dim = { ...c, glow: '#5a8a20', hot: '#a04a10' }
    if (n === 0) {
      // Rocked back, sparks spitting from the cannon
      g.save()
      g.translate(32, 64)
      g.rotate(0.1)
      g.translate(-32, -64)
      bruteDraw(g, 'walk0', c)
      g.restore()
      ell(g, 30, 27, 4, 3, '#a01010')
      ell(g, 33, 25, 1.8, 1.4, '#e02a10')
      star(g, 9, 46, 6, 2, '#ffb020', 7)
      star(g, 9, 46, 3, 1.2, '#c8ff50', 7)
      return
    }
    if (n === 1) {
      // Down on its knees, slumping forward
      ell(g, 32, 61, 24, 3, '#4a0a06')
      ell(g, 12, 61, 8, 2, '#4a8a14')
      for (const x of [15, 37]) {
        g.fillStyle = lin(g, 0, 54, 0, 62, [c.aa, c.am, c.ad])
        poly(g, g.fillStyle, x, 55, x + 12, 55, x + 13, 62, x - 1, 62)
      }
      bruteTorso(g, dim, 9)
      bruteFist(g, dim, 1, 11)
      // The cannon lies on its side
      g.fillStyle = lin(g, 0, 53, 0, 62, [c.aa, c.am, c.ad])
      g.fillRect(1, 54, 18, 8)
      g.fillStyle = c.tr
      g.fillRect(6, 53.5, 2, 9)
      g.fillRect(14, 53.5, 2, 9)
      ell(g, 1.5, 58, 1.6, 3.6, '#0a0a08')
      bruteShoulders(g, dim, 9)
      bruteHead(g, dim, 13, false)
      return
    }
    // A heap of plates and meat in a spreading pool of blood and slag
    ell(g, 32, 61, 29, 3.5, '#3e0804')
    ell(g, 14, 61, 11, 2.4, '#4a8a14')
    ell(g, 14, 61, 6, 1.2, '#a0e040')
    g.fillStyle = rad(g, 34, 54, 18, [c.fa, c.fb, c.fd])
    g.beginPath(); g.ellipse(34, 58, 19, 6.5, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = lin(g, 22, 50, 40, 60, [c.aa, c.am, c.ad])
    poly(g, g.fillStyle, 22, 54, 40, 52, 42, 58, 24, 61)
    g.fillStyle = lin(g, 0, 50, 0, 60, [c.aa, c.ad])
    g.beginPath(); g.ellipse(48, 55, 7, 4.5, 0.3, Math.PI, Math.PI * 2); g.fill()
    g.beginPath(); g.ellipse(20, 56, 6.5, 4, -0.2, Math.PI, Math.PI * 2); g.fill()
    ell(g, 34, 56, 2.2, 1.4, '#c01810')
    g.fillStyle = lin(g, 0, 56, 0, 63, [c.am, c.ad])
    g.fillRect(2, 57, 14, 6)
    g.fillStyle = c.tr
    g.fillRect(7, 56.5, 1.5, 7)
    ell(g, 52, 60, 5, 2.5, c.fb)
    g.fillStyle = lin(g, 0, 57, 0, 63, [c.aa, c.ad])
    poly(g, g.fillStyle, 47, 58, 57, 58, 56.5, 62, 47.5, 62)
    g.fillStyle = '#0c0a08'
    g.fillRect(48.5, 59.3, 3, 1)
    g.fillRect(52.5, 59.3, 3, 1)
  })
}

// ---------------------------------------------------------------------------
// The Warden: a towering horned jailer with a burning halo, an eye-rune blazing in its chest,
// massive arms in broken manacles and a lock-plate at its belt. 128 px canvases.

function bossCols(pain, dying) {
  if (pain) return { a: '#d8b8d4', m: '#a888a4', b: '#6a4a68', d: '#2a1828', rune: '#ffffff', eye: '#ffffff', iron: ['#f0f2f6', '#b0b4bc', '#6a6e76'] }
  return {
    a: dying ? '#6a4c68' : '#8a6488', m: '#5c3e5c', b: '#301c32', d: '#120a14',
    rune: dying ? '#ffffff' : '#ffc838', eye: '#fff4b0', iron: ['#a8acb4', '#5e626a', '#24262a'],
  }
}

function bossHalo(g, cx, cy, r, amt) {
  if (amt <= 0) return
  const n = 14
  const on = (i) => amt >= 1 || hash(i, 3, 140) < amt
  for (let i = 0; i < n; i++) {
    if (!on(i)) continue
    const a = (i / n) * Math.PI * 2 + 0.11
    const len = i & 1 ? 3.4 : 5.6
    const nx = Math.cos(a)
    const ny = Math.sin(a)
    const x = cx + nx * r
    const y = cy + ny * r
    const tipX = x + nx * len
    const tipY = y + ny * len - 1.5
    poly(g, '#e04a08', x - ny * 2.2, y + nx * 2.2, tipX, tipY, x + ny * 2.2, y - nx * 2.2)
    poly(g, '#ffb030', x - ny * 1.1, y + nx * 1.1, x + nx * len * 0.6, y + ny * len * 0.6 - 0.8, x + ny * 1.1, y - nx * 1.1)
  }
  g.lineCap = 'butt'
  for (const [w, col] of [[3, '#ff6a10'], [1.2, '#fff0a0']]) {
    g.strokeStyle = col
    g.lineWidth = w
    for (let i = 0; i < n; i++) {
      if (!on(i)) continue
      g.beginPath()
      g.arc(cx, cy, r, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2 + 0.02)
      g.stroke()
    }
  }
}

// The eye-rune on the chest.
function bossRune(g, cx, cy, col, bright) {
  g.fillStyle = bright > 0.5 ? 'rgba(255,140,30,0.6)' : 'rgba(255,110,20,0.5)'
  g.beginPath(); g.ellipse(cx, cy, 8, 7.5, 0, 0, Math.PI * 2); g.fill()
  g.strokeStyle = col
  g.lineWidth = 0.9
  g.beginPath(); g.arc(cx, cy, 5.6, 0, Math.PI * 2); g.stroke()
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2
    g.beginPath()
    g.moveTo(cx + Math.cos(a) * 5.6, cy + Math.sin(a) * 5.6)
    g.lineTo(cx + Math.cos(a) * 7.4, cy + Math.sin(a) * 7.4)
    g.stroke()
  }
  // A lidless eye with a slit pupil
  g.beginPath()
  g.moveTo(cx - 4, cy)
  g.quadraticCurveTo(cx, cy - 3.6, cx + 4, cy)
  g.quadraticCurveTo(cx, cy + 3.6, cx - 4, cy)
  g.stroke()
  g.fillStyle = col
  g.fillRect(cx - 0.5, cy - 2, 1, 4)
  // Cracks of light spreading from it
  g.lineWidth = 0.6
  g.beginPath()
  g.moveTo(cx - 6, cy - 3); g.lineTo(cx - 9, cy - 6); g.lineTo(cx - 11, cy - 6)
  g.moveTo(cx + 6, cy - 3); g.lineTo(cx + 9, cy - 6); g.lineTo(cx + 11, cy - 5)
  g.moveTo(cx - 4, cy + 5); g.lineTo(cx - 6, cy + 9)
  g.moveTo(cx + 4, cy + 5); g.lineTo(cx + 5, cy + 10)
  g.stroke()
}

function bossHead(g, c, x, y, rot) {
  g.save()
  g.translate(x, y)
  g.rotate(rot)
  // Horns sweeping out and up, ridged
  for (const s of [-1, 1]) {
    g.fillStyle = lin(g, 0, 0, s * 20, -12, ['#7a6650', '#cbb894', '#f0e4c8'])
    g.beginPath()
    g.moveTo(s * 3.5, -3.5)
    g.quadraticCurveTo(s * 17, -3, s * 21, -14.5)
    g.quadraticCurveTo(s * 15, -7.5, s * 4.5, -6.5)
    g.closePath(); g.fill()
    g.strokeStyle = '#6a5642'
    g.lineWidth = 0.5
    g.beginPath()
    for (const t of [0.35, 0.55, 0.75]) {
      const hx = s * (4 + 15 * t)
      const hy = -3.5 - 9 * t * t
      g.moveTo(hx, hy); g.lineTo(hx - s * 1.2, hy - 2.2)
    }
    g.stroke()
  }
  // Skull
  g.fillStyle = rad(g, -1, -2, 8, [c.a, c.m, c.b])
  g.beginPath(); g.ellipse(0, 0, 5.6, 6.4, 0, 0, Math.PI * 2); g.fill()
  // Heavy brow and glaring eyes
  poly(g, c.d, -5, -2.6, 5, -2.6, 3.6, -0.6, 0, -1.4, -3.6, -0.6)
  g.fillStyle = 'rgba(255,200,80,0.7)'
  g.fillRect(-4.4, -1.6, 3.8, 2.4)
  g.fillRect(0.6, -1.6, 3.8, 2.4)
  poly(g, c.eye, -4, -1.2, -1, -0.6, -1.4, 0.4, -3.8, 0)
  poly(g, c.eye, 4, -1.2, 1, -0.6, 1.4, 0.4, 3.8, 0)
  // Jaw full of fangs
  poly(g, c.d, -3.6, 2.6, 3.6, 2.6, 2.6, 4.8, -2.6, 4.8)
  for (let i = 0; i < 4; i++) {
    const tx = -3 + i * 2
    poly(g, '#f4eedc', tx, 2.6, tx + 1, 2.6, tx + 0.5, 4)
    poly(g, '#d8ccb0', tx + 0.5, 4.8, tx + 1.5, 4.8, tx + 1, 3.6)
  }
  g.restore()
}

// A hanging length of broken chain.
function chain(g, x, y, n, col, sway = 0) {
  g.lineWidth = 0.9
  g.strokeStyle = col
  for (let i = 0; i < n; i++) {
    const cx = x + sway * i
    const cy = y + i * 2.6
    g.beginPath()
    if (i & 1) g.ellipse(cx, cy, 0.6, 1.5, 0, 0, Math.PI * 2)
    else g.ellipse(cx, cy, 1.2, 1.6, 0, 0, Math.PI * 2)
    g.stroke()
  }
}

// One arm from the shoulder (sx, sy) through the elbow to the fist; side -1 is the viewer's left.
function bossArm(g, c, side, sx, sy, ex, ey, fx, fy, chainLen = 4, sway = 0) {
  limb(g, c.m, 9, 8, sx, sy, ex, ey)
  limb(g, c.a, 8, 7, ex, ey, fx, fy)
  // Muscle highlight down the upper arm
  strokeLine(g, c.a, 2.2, sx + side * -1.5, sy + 2, ex + side * -1.2, ey - 1)
  // Manacle just above the fist
  const mx = ex + (fx - ex) * 0.72
  const my = ey + (fy - ey) * 0.72
  const ang = Math.atan2(fy - ey, fx - ex) - Math.PI / 2
  g.save()
  g.translate(mx, my)
  g.rotate(ang)
  g.fillStyle = lin(g, -5, 0, 5, 0, [c.iron[2], c.iron[0], c.iron[1], c.iron[2]])
  g.fillRect(-5, -1.8, 10, 3.6)
  g.fillStyle = c.iron[2]
  g.fillRect(-5, -0.3, 10, 0.6)
  g.restore()
  if (chainLen > 0) chain(g, mx + side * 4, my + 2.5, chainLen, c.iron[0], sway)
  // Fist
  g.fillStyle = rad(g, fx - 1, fy - 2, 7, [c.a, c.m, c.b])
  g.beginPath(); g.ellipse(fx, fy, 5.2, 5, 0, 0, Math.PI * 2); g.fill()
  g.strokeStyle = c.d
  g.lineWidth = 0.6
  g.beginPath()
  for (const k of [-2, 0, 2]) { g.moveTo(fx + k, fy - 2); g.lineTo(fx + k, fy + 3) }
  g.stroke()
}

// Shrinks the Warden a little so its halo and horns fit the canvas, feet still on the floor.
function bossFit(g) {
  g.translate(32, 64)
  g.scale(0.88, 0.88)
  g.translate(-32, -64)
}

// frame: walk0 walk1 cast slam pain die0
function bossDraw(g, frame, c) {
  const step = frame === 'walk1' ? 2 : frame === 'walk0' ? -2 : 0
  const slam = frame === 'slam'
  const cast = frame === 'cast'
  const up = slam ? 3 : -3 // the upper body's offset over the legs
  // Legs: thick and backward-jointed, clawed feet
  for (const s of [-1, 1]) {
    const m = (x) => 32 + s * x
    const st = s * step
    const hip = 47 + up
    limb(g, c.b, 9, 5, m(6), hip, m(10.5) + st, 53.5 + up * 0.3, m(7) + st, 60, m(9) + st, 62.5)
    limb(g, c.m, 6.5, 4, m(7), hip + 1.5, m(10.5) + st, 53.5 + up * 0.3)
    g.fillStyle = lin(g, 0, 59, 0, 64, [c.m, c.d])
    g.beginPath(); g.ellipse(m(9) + st, 62, 4.2, 2.2, 0, Math.PI, Math.PI * 2); g.lineTo(m(9) + st + 4.2, 64); g.lineTo(m(9) + st - 4.2, 64); g.fill()
    claws(g, m(9) + st, 61.8, 0, BONE, 1.15)
  }
  g.save()
  g.translate(0, up)
  // The burning halo behind the head
  bossHalo(g, 32, 10, 8.5, frame === 'die0' ? 0.5 : 1)
  if (cast) bossHalo(g, 32, 10, 12, 0.45)
  // Torso
  g.fillStyle = rad(g, 29, 25, 26, [c.a, c.m, c.b])
  g.beginPath()
  g.moveTo(11, 20)
  g.quadraticCurveTo(32, 13, 53, 20)
  g.lineTo(48, 31)
  g.quadraticCurveTo(44, 40, 43, 46)
  g.lineTo(21, 46)
  g.quadraticCurveTo(20, 40, 16, 31)
  g.closePath(); g.fill()
  g.strokeStyle = c.b
  g.lineWidth = 0.8
  g.beginPath()
  g.moveTo(19, 24); g.quadraticCurveTo(26, 36, 32, 34); g.quadraticCurveTo(38, 36, 45, 24)
  for (const y of [38, 41.5]) { g.moveTo(27, y); g.lineTo(37, y) }
  g.moveTo(32, 35); g.lineTo(32, 44)
  g.stroke()
  bossRune(g, 32, 27, c.rune, c.rune === '#ffffff' ? 1 : 0)
  // Belt, lock-plate and a short iron skirt
  for (let i = 0; i < 5; i++) {
    const x = 19 + i * 5.4
    const fan = (i - 2) * 0.8
    const bot = 52 - Math.abs(i - 2) * 0.6
    g.fillStyle = lin(g, x, 0, x + 6, 0, [c.iron[1], c.iron[0], c.iron[2]])
    poly(g, g.fillStyle, x, 46, x + 5.6, 46, x + 5.8 + fan, bot, x - 0.2 + fan, bot)
    ell(g, x + 2.8 + fan * 0.3, 48, 0.6, 0.6, c.iron[0])
  }
  g.fillStyle = lin(g, 0, 43, 0, 47, [c.iron[0], c.iron[2]])
  g.fillRect(19, 43.5, 26, 3)
  g.fillStyle = lin(g, 29, 0, 35, 0, [c.iron[0], c.iron[1]])
  g.fillRect(28.5, 42, 7, 7)
  ell(g, 32, 44.6, 1, 1, c.rune)
  g.fillStyle = c.rune
  g.fillRect(31.6, 45, 0.8, 2)
  // Shoulders: iron pauldrons with spikes
  for (const s of [-1, 1]) {
    const m = (x) => 32 + s * x
    poly(g, c.iron[1], m(17), 15, m(14), 14, m(22), 5)
    poly(g, c.iron[0], m(21), 17, m(19), 15, m(27), 10)
    g.fillStyle = lin(g, 0, 13, 0, 27, c.iron)
    g.beginPath(); g.ellipse(m(19), 20, 8.5, 6.5, s * 0.25, 0, Math.PI * 2); g.fill()
    g.strokeStyle = c.iron[2]
    g.lineWidth = 0.6
    g.beginPath(); g.ellipse(m(19), 22, 7, 3.5, s * 0.25, 0, Math.PI); g.stroke()
    ell(g, m(19), 18, 0.8, 0.8, c.iron[0])
  }
  // Arms
  if (cast) {
    bossArm(g, c, -1, 13, 22, 5, 30, 9, 18, 3, -0.4)
    bossArm(g, c, 1, 51, 22, 59, 30, 55, 18, 3, 0.4)
  } else if (slam) {
    bossArm(g, c, -1, 13, 24, 16, 40, 22, 58.5 - up, 0)
    bossArm(g, c, 1, 51, 24, 48, 40, 42, 58.5 - up, 0)
  } else {
    const sw = frame === 'walk1' ? -2 : frame === 'walk0' ? 2 : frame === 'die0' ? -3 : 0
    bossArm(g, c, -1, 13, 22, 8, 35, 10 + sw, 47, 4, frame === 'pain' ? -0.5 : 0)
    bossArm(g, c, 1, 51, 22, 56, 35, 54 + sw, 47, 4, frame === 'pain' ? 0.5 : 0)
  }
  // Neck and head
  poly(g, c.m, 26, 13, 38, 13, 41, 20, 23, 20)
  const headRot = frame === 'pain' ? -0.25 : frame === 'die0' ? 0.35 : 0
  bossHead(g, c, 32, 12 + (slam ? 1.5 : 0), headRot)
  if (cast) {
    // Fire gathered in both hands
    fireGlow(g, 9, 11, 8.5)
    fireGlow(g, 55, 11, 8.5)
    ell(g, 9, 11.5, 3, 3.4, '#fffbe0')
    ell(g, 55, 11.5, 3, 3.4, '#fffbe0')
  }
  g.restore()
  if (slam) {
    // The ground breaks under the fists
    for (const fx of [22, 42]) {
      strokeLine(g, '#ffb030', 0.9, fx - 9, 63.5, fx - 5, 62.5, fx - 2, 63.5)
      strokeLine(g, '#ffb030', 0.9, fx + 3, 63.5, fx + 6, 62.5, fx + 10, 63.5)
      ell(g, fx - 6, 61.5, 3, 1.8, 'rgba(120,100,90,0.85)')
      ell(g, fx + 6, 61, 3.4, 2, 'rgba(120,100,90,0.85)')
    }
  }
}

function boss(frame) {
  return makeSprite(128, (g) => {
    bossFit(g)
    bossDraw(g, frame, bossCols(frame === 'pain'))
  })
}

function bossDeath(n) {
  return makeSprite(128, (g) => {
    bossFit(g)
    const c = bossCols(false, true)
    if (n === 0) {
      g.save()
      g.translate(32, 64)
      g.rotate(-0.06)
      g.translate(-32, -64)
      bossDraw(g, 'die0', c)
      g.restore()
      fireGlow(g, 24, 32, 5)
      fireGlow(g, 41, 22, 4)
      return
    }
    if (n === 1) {
      // On its knees, the halo shattering
      bossHalo(g, 32, 22, 9.5, 0.3)
      for (let i = 0; i < 5; i++) {
        const x = 12 + i * 10
        poly(g, '#ff7a10', x, 6 + (i & 1) * 5, x + 2.5, 7 + (i & 1) * 5, x + 1, 9.5 + (i & 1) * 5)
      }
      ell(g, 32, 62, 26, 2.5, '#2a0608')
      for (const s of [-1, 1]) {
        const m = (x) => 32 + s * x
        limb(g, c.b, 9, 7, m(7), 55, m(12), 60.5)
        limb(g, c.m, 7, 5, m(12), 60.5, m(4), 62)
      }
      g.save()
      g.translate(0, 12)
      g.fillStyle = rad(g, 29, 25, 24, [c.a, c.m, c.b])
      g.beginPath()
      g.moveTo(12, 21); g.quadraticCurveTo(32, 15, 52, 21); g.lineTo(47, 32)
      g.quadraticCurveTo(44, 40, 43, 46); g.lineTo(21, 46); g.quadraticCurveTo(20, 40, 17, 32)
      g.closePath(); g.fill()
      bossRune(g, 32, 28, '#ffe0a0', 1)
      g.fillStyle = lin(g, 0, 43, 0, 47, [c.iron[0], c.iron[2]])
      g.fillRect(19, 43, 26, 3.5)
      for (const s of [-1, 1]) {
        const m = (x) => 32 + s * x
        g.fillStyle = lin(g, 0, 14, 0, 27, c.iron)
        g.beginPath(); g.ellipse(m(19), 21, 8.5, 6.5, s * 0.25, 0, Math.PI * 2); g.fill()
      }
      g.restore()
      bossArm(g, c, -1, 13, 34, 8, 44, 9, 56, 2, 0)
      bossArm(g, c, 1, 51, 34, 57, 44, 55, 56, 2, 0)
      poly(g, c.m, 26, 27, 38, 27, 41, 33, 23, 33)
      bossHead(g, c, 32, 28, 0.3)
      return
    }
    if (n === 2) {
      // Fallen forward in a burning heap
      ell(g, 32, 61.5, 30, 2.8, '#2a0608')
      g.fillStyle = rad(g, 34, 52, 22, [c.a, c.m, c.b])
      g.beginPath(); g.ellipse(35, 56, 21, 7.5, 0, 0, Math.PI * 2); g.fill()
      g.fillStyle = lin(g, 0, 46, 0, 58, c.iron)
      g.beginPath(); g.ellipse(46, 52, 8, 5, 0.4, 0, Math.PI * 2); g.fill()
      g.beginPath(); g.ellipse(24, 52, 7.5, 4.5, -0.3, 0, Math.PI * 2); g.fill()
      bossArm(g, c, 1, 50, 56, 56, 59, 60, 60, 0)
      ell(g, 34, 57, 3, 2, '#ffb030')
      ell(g, 34, 57, 1.4, 1, '#fff4c0')
      g.save()
      g.translate(14, 56)
      g.rotate(-1.2)
      bossHead(g, c, 0, 0, 0)
      g.restore()
      fireGlow(g, 28, 50, 5)
      fireGlow(g, 42, 49, 4)
      fireGlow(g, 50, 54, 3.5)
      return
    }
    // What's left: a charred heap, a horned skull and the fallen crown, still smouldering
    ell(g, 32, 62, 30, 2.6, '#22050a')
    g.fillStyle = lin(g, 0, 52, 0, 63, ['#3a2a30', '#141012'])
    g.beginPath(); g.ellipse(36, 59, 19, 5, 0, 0, Math.PI * 2); g.fill()
    for (let i = 0; i < 5; i++) {
      const x = 28 + i * 4.2
      strokeLine(g, i & 1 ? BONE_D : '#cbb894', 1.2, x, 60, x - 1.5, 54, x + 1.5, 51 + (i % 3))
    }
    g.fillStyle = lin(g, 0, 54, 0, 62, c.iron)
    g.fillRect(44, 56, 9, 5)
    ell(g, 48.5, 55.5, 1, 1, '#4a1a08')
    // The crown, lying flat and cold
    g.strokeStyle = '#5a3020'
    g.lineWidth = 1.6
    g.beginPath(); g.ellipse(50, 61, 8, 2, 0, 0, Math.PI * 2); g.stroke()
    // Skull with its horns
    for (const s of [-1, 1]) {
      g.fillStyle = lin(g, 0, 58, 0, 44, ['#7a6650', '#cbb894'])
      g.beginPath()
      g.moveTo(16 + s * 3, 55)
      g.quadraticCurveTo(16 + s * 13, 55, 16 + s * 15, 44)
      g.quadraticCurveTo(16 + s * 10, 51, 16 + s * 4, 52)
      g.closePath(); g.fill()
    }
    ell(g, 16, 57, 5, 4.6, '#d8ccb0')
    ell(g, 14, 56.5, 1.4, 1.2, '#1a0a08')
    ell(g, 18, 56.5, 1.4, 1.2, '#1a0a08')
    poly(g, '#d8ccb0', 12.5, 59, 19.5, 59, 18.5, 62.5, 13.5, 62.5)
    for (let i = 0; i < 4; i++) g.fillRect(13.6 + i * 1.6, 60.2, 0.6, 2)
    // Embers
    for (let i = 0; i < 9; i++) {
      const x = 22 + hash(i, 1, 141) * 30
      const y = 56 + hash(i, 2, 141) * 5
      ell(g, x, y, 0.9, 0.7, i & 1 ? '#ff7a10' : '#ffc040')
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
    chaingun: makeSprite(64, (g) => {
      // Lying on its side: stock, receiver, ammo drum and a cluster of barrels
      poly(g, '#2a2d32', 3, 52, 11, 49, 12, 57, 5, 61)
      g.fillStyle = lin(g, 0, 54, 0, 63, ['#7a6a40', '#3a3018'])
      g.beginPath(); g.ellipse(22, 58, 6.5, 4.8, 0, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#d4a73a'
      for (let i = 0; i < 4; i++) g.fillRect(14 + i * 2.2, 60 + i * 0.6, 1.4, 3)
      g.fillStyle = lin(g, 0, 46, 0, 57, ['#7a8088', '#3a3e44', '#1e2024'])
      g.fillRect(10, 47, 25, 10)
      g.fillStyle = '#16181b'
      g.fillRect(14, 50, 14, 1)
      g.fillRect(14, 53, 14, 1)
      for (let i = 0; i < 3; i++) {
        g.fillStyle = lin(g, 0, 48 + i * 2.6, 0, 50.4 + i * 2.6, ['#9aa0a8', '#3a3e44'])
        g.fillRect(34, 48.2 + i * 2.7, 27, 2.2)
      }
      g.fillStyle = '#b08040'
      g.fillRect(40, 47.4, 2.4, 9.6)
      g.fillRect(55, 47.4, 2.4, 9.6)
      g.strokeStyle = '#2a2d32'
      g.lineWidth = 1.6
      g.beginPath(); g.moveTo(15, 47); g.quadraticCurveTo(22, 39, 30, 47); g.stroke()
    }),
    launcher: makeSprite(64, (g) => {
      // A fat tube with a sight and a grip
      poly(g, '#2a2d32', 30, 56, 36, 56, 35, 63, 30, 63)
      g.fillStyle = lin(g, 0, 47, 0, 58, ['#8a9098', '#4a5058', '#1e2024'])
      g.fillRect(5, 48, 52, 9)
      g.fillStyle = '#a8301a'
      g.fillRect(48, 48, 3, 9)
      g.fillStyle = '#c89a3a'
      g.fillRect(9, 48, 2, 9)
      g.fillStyle = '#26292e'
      for (let i = 0; i < 4; i++) g.fillRect(16 + i * 4, 48, 1, 9)
      ell(g, 57, 52.5, 3, 5.2, '#6a7078')
      ell(g, 57.4, 52.5, 1.9, 3.8, '#0a0a0a')
      ell(g, 57.8, 52.5, 1, 2, '#b02a18')
      poly(g, '#2a2d32', 20, 48, 28, 48, 27, 43, 21, 43)
      ell(g, 26.5, 45.5, 1, 1, '#60ff80')
    }),
    rocket: makeSprite(64, (g) => {
      // One rocket standing on its fins
      poly(g, '#3a3e44', 28.5, 53, 23.5, 63, 28.5, 61)
      poly(g, '#3a3e44', 35.5, 53, 40.5, 63, 35.5, 61)
      g.fillStyle = lin(g, 28, 0, 36, 0, ['#5a6068', '#c8ccd4', '#6a7078'])
      g.fillRect(28.5, 37, 7, 22)
      g.fillStyle = '#e0b030'
      g.fillRect(28.5, 41, 7, 2)
      g.fillStyle = lin(g, 28, 0, 36, 0, ['#801808', '#e04a28', '#801808'])
      poly(g, g.fillStyle, 28.5, 37.5, 35.5, 37.5, 32, 28)
      g.fillStyle = '#1a1a1a'
      g.fillRect(30, 59, 4, 4)
    }),
    rocketbox: makeSprite(64, (g) => {
      // An open crate of rockets
      for (let i = 0; i < 4; i++) {
        const x = 14 + i * 9.5
        g.fillStyle = lin(g, x, 0, x + 6, 0, ['#5a6068', '#c8ccd4', '#6a7078'])
        g.fillRect(x, 36, 6, 12)
        g.fillStyle = lin(g, x, 0, x + 6, 0, ['#801808', '#e04a28', '#801808'])
        poly(g, g.fillStyle, x, 36.5, x + 6, 36.5, x + 3, 29)
      }
      g.fillStyle = lin(g, 0, 44, 0, 63, ['#6a4a30', '#3a2414'])
      g.fillRect(9, 44, 46, 19)
      g.fillStyle = '#26180c'
      g.fillRect(9, 44, 46, 2)
      g.fillRect(9, 61, 46, 2)
      g.fillRect(9, 44, 2, 19)
      g.fillRect(53, 44, 2, 19)
      g.fillStyle = '#d06a20'
      g.fillRect(16, 50, 32, 7)
      g.fillStyle = '#26180c'
      poly(g, '#26180c', 26, 51, 32, 51, 29, 56)
      g.fillRect(34, 52, 10, 1)
      g.fillRect(34, 54, 8, 1)
    }),
    orb: makeSprite(64, (g) => {
      // A pulsing orb of blood floating in a ring of red light
      g.strokeStyle = '#ff2a30'
      g.lineWidth = 1.4
      for (let k = 0; k < 8; k++) {
        g.beginPath()
        g.arc(32, 42, 14, (k / 8) * Math.PI * 2 + 0.1, ((k + 0.55) / 8) * Math.PI * 2 + 0.1)
        g.stroke()
      }
      g.fillStyle = rad(g, 28, 38, 15, ['#ffc0b0', '#ff3020', '#a00010', '#3a0008'])
      g.beginPath(); g.arc(32, 42, 10.5, 0, Math.PI * 2); g.fill()
      g.strokeStyle = '#5a0008'
      g.lineWidth = 0.9
      g.beginPath()
      g.arc(33, 44, 6.5, 0.3, 2.4)
      g.moveTo(26, 41); g.quadraticCurveTo(31, 37, 37, 40)
      g.stroke()
      ell(g, 28, 37.5, 3.2, 2.2, 'rgba(255,240,230,0.9)')
      ell(g, 36, 47, 1.6, 1.2, '#ff7060')
    }),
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
  // The brute's slag bolt: a molten green glob with an orange skin and crusted flecks
  for (let i = 0; i < 2; i++) {
    fx['slag' + i] = makeSprite(64, (g) => {
      const r = i ? 27 : 25
      g.fillStyle = rad(g, 32, 32, r, ['#fbffd8', '#d8ff50', '#78d018', 'rgba(255,110,10,0.95)', 'rgba(120,30,0,0)'])
      g.beginPath(); g.arc(32, 32, r, 0, Math.PI * 2); g.fill()
      // Blobs of slag bubbling off its surface, and a few dark cinders
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + i * 0.45
        const d = r * (0.62 + 0.12 * hash(k, i, 155))
        ell(g, 32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 3.4, 3.4, k & 1 ? '#ff8a18' : '#a8f030')
      }
      for (let k = 0; k < 4; k++) {
        const a = hash(k, i, 156) * Math.PI * 2
        ell(g, 32 + Math.cos(a) * r * 0.4, 32 + Math.sin(a) * r * 0.4, 1.2, 0.9, '#5a4a10')
      }
      ell(g, 32 + i, 31, 6, 6, '#fbffe8')
    }, false)
  }
  // A rocket flying away from the viewer: fins, nozzle and exhaust
  for (let i = 0; i < 2; i++) {
    fx['rocket' + i] = makeSprite(64, (g) => {
      fireGlow(g, 32, 32, i ? 26 : 22)
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + (i ? Math.PI / 4 : 0) + 0.2
        const nx = Math.cos(a)
        const ny = Math.sin(a)
        poly(g, '#2a2d32', 32 - ny * 2, 32 + nx * 2, 32 + nx * 16 - ny * 1.2, 32 + ny * 16 + nx * 1.2, 32 + nx * 16 + ny * 1.2, 32 + ny * 16 - nx * 1.2, 32 + ny * 2, 32 - nx * 2)
      }
      ell(g, 32, 32, 8, 8, '#5a6068')
      ell(g, 32, 32, 6, 6, '#1a1a1c')
      ell(g, 32, 32, 4.2, 4.2, '#ffc030')
      ell(g, 32, 32, 2.6, 2.6, '#fffbe0')
    }, false)
  }
  // The Warden's slam: a ring of fire racing out along the floor
  for (let i = 0; i < 3; i++) {
    fx['shock' + i] = makeSprite(64, (g) => {
      const rx = [13, 22, 30][i]
      const ry = rx * 0.22
      const cy = 62 - ry
      const outer = ['#ff6a10', '#ff5a08', '#b03a08'][i]
      const inner = ['#fff0a0', '#ffd060', '#ff9a30'][i]
      const flames = (front) => {
        for (let k = 0; k < 28; k++) {
          const a = (k / 28) * Math.PI * 2
          const s = Math.sin(a)
          if (front !== s > 0) continue
          const x = 32 + Math.cos(a) * rx
          const y = cy + s * ry
          const h = (2.5 + 3.5 * (s * 0.5 + 0.5)) * [1.2, 1, 0.6][i] * (0.6 + 0.8 * hash(k, i, 150))
          poly(g, outer, x - 1.8, y + 0.5, x + 1.8, y + 0.5, x + (hash(k, i, 151) - 0.5) * 2, y - h)
          poly(g, inner, x - 0.8, y + 0.5, x + 0.8, y + 0.5, x, y - h * 0.5)
        }
      }
      flames(false)
      g.strokeStyle = outer
      g.lineWidth = [3.2, 2.8, 2.2][i]
      g.beginPath(); g.ellipse(32, cy, rx, ry, 0, 0, Math.PI * 2); g.stroke()
      g.strokeStyle = inner
      g.lineWidth = 1
      g.beginPath(); g.ellipse(32, cy, rx, ry, 0, 0, Math.PI * 2); g.stroke()
      flames(true)
      if (i > 0) {
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + 0.3
          ell(g, 32 + Math.cos(a) * rx * 1.08, cy + Math.sin(a) * ry * 1.1 - 2 - hash(k, i, 152) * 3, 1.2, 1, i === 2 ? 'rgba(110,90,80,0.9)' : '#5a3a28')
        }
      }
    }, false)
  }
  // Teleport flash: a pillar of violet fire that flares and breaks apart
  for (let i = 0; i < 3; i++) {
    fx['tele' + i] = makeSprite(64, (g) => {
      const w = [5, 13, 9][i]
      const edge = ['#ff4aa0', '#e0307a', '#a02a80'][i]
      ell(g, 32, 61, w + 8, 2.6, edge)
      ell(g, 32, 61, w + 3, 1.6, '#ffd0ec')
      if (i < 2) {
        g.fillStyle = lin(g, 32 - w, 0, 32 + w, 0, ['rgba(255,60,150,0)', edge, '#ffc8f0', '#ffffff', '#ffc8f0', edge, 'rgba(255,60,150,0)'])
        g.fillRect(32 - w, i ? 0 : 6, w * 2, 64)
      } else {
        for (let k = 0; k < 7; k++) {
          const x = 32 + (hash(k, 0, 160) - 0.5) * w * 2
          const y0 = hash(k, 1, 160) * 30
          g.fillStyle = k & 1 ? edge : '#ffc8f0'
          g.fillRect(x - 0.8, y0, 1.6, 10 + hash(k, 2, 160) * 20)
        }
      }
      for (let k = 0; k < 14; k++) {
        const a = hash(k, i, 161) * Math.PI * 2
        const r = w + 2 + hash(k, i, 162) * (i === 0 ? 4 : 12)
        const y = 8 + hash(k, i, 163) * 50
        ell(g, 32 + Math.cos(a) * r, y, 0.9, 1.4, k & 1 ? '#ffffff' : '#ff80c8')
      }
    }, false)
  }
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
  for (const f of ['walk0', 'walk1', 'wind', 'lunge', 'pain']) s['hound_' + f] = hound(f)
  for (let i = 0; i < 3; i++) s['hound_die' + i] = houndDeath(i)
  for (const f of ['walk0', 'walk1', 'aim', 'fire', 'pain']) s['brute_' + f] = brute(f)
  for (let i = 0; i < 3; i++) s['brute_die' + i] = bruteDeath(i)
  for (const f of ['walk0', 'walk1', 'cast', 'slam', 'pain']) s['boss_' + f] = boss(f)
  for (let i = 0; i < 4; i++) s['boss_die' + i] = bossDeath(i)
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

// spin: barrel rotation phase 0..1 (one full turn); firing: barrels glow hot.
// The muzzles meet around by - 74u.
export function drawChaingun(g, cx, by, u, spin = 0, firing = false) {
  spin = Number.isFinite(spin) ? spin : 0
  const S = (col, pts) => shapeAt(g, cx, by, u, col, pts)
  // Ammo belt feeding in from the lower right; the rounds creep along as the barrels turn
  const ph = (((spin * 6) % 1) + 1) % 1
  for (let k = -1; k < 6; k++) {
    const s = (k + ph) / 5.5
    if (s < 0 || s > 1.05) continue
    g.save()
    g.translate(cx + (44 - s * 26) * u, by + (4 - s * 26) * u)
    g.rotate(-0.85)
    g.fillStyle = '#2a2a2c'
    g.fillRect(-4 * u, -1.8 * u, 9 * u, 3.6 * u)
    g.fillStyle = lin(g, 0, -1.4 * u, 0, 1.4 * u, ['#f0d070', '#c08a30', '#7a5418'])
    g.fillRect(-3.4 * u, -1.4 * u, 6 * u, 2.8 * u)
    g.fillStyle = '#b06a30'
    g.fillRect(2.6 * u, -1.1 * u, 2 * u, 2.2 * u)
    g.restore()
  }
  // Receiver
  S('#222428', [-19, -40, 19, -40, 27, 2, -27, 2])
  S('#4a4e56', [-19, -40, -13, -40, -19, 2, -27, 2])
  S('#5c6068', [-15, -43, 15, -43, 18, -35, -18, -35])
  for (let i = 0; i < 3; i++) S('#101113', [-10, -29 + i * 7, 10, -29 + i * 7, 11, -26.5 + i * 7, -11, -26.5 + i * 7])
  S(firing ? '#ff5020' : '#5a1810', [12, -33, 15, -33, 15.5, -30, 12.3, -30])
  // Barrel cluster seen from above and behind: six barrels around the axis
  const N = 6
  const Rb = 10
  const Rt = 7
  const yb = -39
  const yt = -74
  const wb = 3.3
  const wt = 2.4
  const sq = 0.42
  const bars = []
  for (let i = 0; i < N; i++) {
    const a = (i / N + spin) * Math.PI * 2
    bars.push({ s: Math.sin(a), c: Math.cos(a) })
  }
  bars.sort((p, q) => p.c - q.c)
  const metal = (k) => `rgb(${(104 * k) | 0},${(110 * k) | 0},${(120 * k) | 0})`
  const barrel = (p) => {
    const xb = p.s * Rb
    const y0 = yb - p.c * Rb * sq
    const xt = p.s * Rt
    const y1 = yt - p.c * Rt * sq
    const k = 0.3 + 0.7 * (p.c * 0.5 + 0.5)
    const stops = firing ? ['#fff0b0', '#ff7a20', '#a03010', metal(k), metal(k)] : ['#3a2a24', metal(k * 0.9), metal(k), metal(k * 0.85)]
    g.fillStyle = lin(g, 0, by + y1 * u, 0, by + y0 * u, stops)
    S(g.fillStyle, [xb - wb, y0, xb + wb, y0, xt + wt, y1, xt - wt, y1])
    S(`rgba(255,255,255,${(0.08 + 0.25 * k).toFixed(2)})`, [xb - wb * 0.7, y0, xb - wb * 0.2, y0, xt - wt * 0.2, y1, xt - wt * 0.7, y1])
    ell(g, cx + xt * u, by + y1 * u, wt * u, wt * 0.55 * u, firing ? '#3a0a04' : '#0a0a0b')
  }
  const clampDisc = (y, front) => {
    const t = (y - yb) / (yt - yb)
    const rx = Rb + (Rt - Rb) * t + wb + (wt - wb) * t + 1
    g.fillStyle = front ? '#6a6e76' : '#2c2f34'
    g.strokeStyle = front ? '#5c6068' : '#2c2f34'
    g.lineWidth = 2.2 * u
    g.beginPath()
    if (front) {
      g.ellipse(cx, by + y * u, rx * u, rx * sq * u, 0, Math.PI, Math.PI * 2)
      g.stroke()
    } else {
      g.ellipse(cx, by + y * u, rx * u, rx * sq * u, 0, 0, Math.PI * 2)
      g.fill()
    }
  }
  ell(g, cx, by + yb * u, (Rb + wb + 2) * u, (Rb + wb + 2) * sq * u, '#2a2d32')
  for (const p of bars) if (p.c < 0) barrel(p)
  clampDisc(-51, false)
  clampDisc(-67, false)
  for (const p of bars) if (p.c >= 0) barrel(p)
  clampDisc(-51, true)
  clampDisc(-67, true)
  // Hands: one on the side of the receiver, one on the grip
  S('#c98e6b', [-31, -30, -19, -35, -17, -18, -29, -12])
  S('#a06a4a', [-31, -30, -27, -31.5, -26, -14, -29, -12])
  S('#2a2d32', [12, -12, 20, -14, 22, 2, 13, 2])
  S('#c98e6b', [10, -6, 27, -15, 32, 2, 11, 2])
  S('#a06a4a', [14, -7, 27, -13.5, 28, -11, 15, -4])
}

// recoil: 0 at rest, 1 just fired. The muzzle is at by - 86u.
export function drawLauncher(g, cx, by, u, recoil = 0) {
  const r = clamp(Number.isFinite(recoil) ? recoil : 0, 0, 1)
  by += r * 12 * u
  const S = (col, pts) => shapeAt(g, cx, by, u, col, pts)
  const hw = (y) => 11 + 12 * ((y + 86) / 80)
  const band = (col, y0, y1) => S(col, [-hw(y0), y0, hw(y0), y0, hw(y1), y1, -hw(y1), y1])
  // Foregrip under the left side
  S('#1e2024', [-27, -52, -17, -54, -15, -36, -25, -33])
  // The tube
  g.fillStyle = lin(g, cx - 23 * u, 0, cx + 23 * u, 0, ['#141618', '#3a4046', '#68707a', '#3a4046', '#15171a'])
  S(g.fillStyle, [-11, -86, 11, -86, 23, -6, -23, -6])
  // Heat-shield ribs, warning bands
  for (const y of [-34, -40, -46]) band('#1a1c1f', y, y + 2)
  band('#9a2a18', -80, -75)
  band('#c89a3a', -75, -73.5)
  band('#5a1810', -73.5, -72.5)
  band('#2a2d32', -60, -56)
  S('rgba(255,255,255,0.14)', [-6, -86, -3, -86, -6, -6, -12, -6])
  // Sight box with a green lens on the left
  S('#26292e', [-22, -68, -14, -68, -14, -55, -22, -55])
  S('#4a4e56', [-22, -68, -14, -68, -14, -66.5, -22, -66.5])
  ell(g, cx - 18 * u, by - 61.5 * u, 2.2 * u, 2.2 * u, '#0a0a0a')
  ell(g, cx - 18 * u, by - 61.5 * u, 1.3 * u, 1.3 * u, '#60ff80')
  // Muzzle, with the next rocket's warhead inside once it has reloaded
  ell(g, cx, by - 86 * u, 12.5 * u, 4.4 * u, '#7a8088')
  ell(g, cx, by - 86 * u, 10.2 * u, 3.3 * u, '#0a0a0b')
  if (r < 0.4) {
    ell(g, cx, by - 85.4 * u, 5.4 * u, 2.2 * u, '#8a1a0c')
    ell(g, cx - 1.2 * u, by - 86 * u, 2.2 * u, 0.9 * u, '#e05a38')
  }
  // Hands
  S('#c98e6b', [-35, -48, -24, -52, -21, -34, -32, -30])
  S('#a06a4a', [-35, -48, -31, -49.5, -29, -31, -32, -30])
  S('#2a2d32', [11, -14, 20, -16, 22, 2, 12, 2])
  S('#c98e6b', [9, -8, 27, -17, 32, 2, 10, 2])
  S('#a06a4a', [13, -9, 27, -15.5, 28, -13, 14, -6])
  // Smoke from the muzzle just after a shot
  if (r > 0.15) {
    const k = r
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7
      ell(g, cx + Math.cos(a) * (6 + 8 * (1 - k)) * u, by - (92 + 6 * (1 - k) + i * 3) * u, (4 + 3 * (1 - k)) * u, (3 + 2 * (1 - k)) * u, `rgba(150,140,130,${(0.55 * k).toFixed(2)})`)
    }
  }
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

let barBase = null
function steelPanel() {
  const c = canvas(BAR_W, BAR_H)
  const g = c.getContext('2d')
  const img = g.createImageData(BAR_W, BAR_H)
  const d = new Uint32Array(img.data.buffer)
  for (let y = 0; y < BAR_H; y++) {
    for (let x = 0; x < BAR_W; x++) {
      const n = 0.82 + 0.18 * hash(x >> 1, y, 90) + 0.08 * Math.sin(x * 0.7 + hash(0, y, 91) * 6)
      let k = n
      if (y === 0) k = 1.5
      else if (y === 1) k = 1.2
      else if (y === BAR_H - 1) k = 0.4
      d[y * BAR_W + x] = rgb(70 * k, 72 * k, 78 * k)
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

const BOXES = { ammo: [2, 42], health: [46, 52], arms: [100, 50], face: [152, 30], armor: [184, 52], keys: [238, 16], table: [256, 62] }

function inset(g, x, w) {
  g.fillStyle = '#1a1b1e'
  g.fillRect(x, 3, w, 27)
  g.fillStyle = '#0c0c0e'
  g.fillRect(x, 3, w, 1)
  g.fillRect(x, 3, 1, 27)
  g.fillStyle = '#8a8e96'
  g.fillRect(x, 29, w, 1)
  g.fillRect(x + w - 1, 3, 1, 27)
}

/**
 * Draws the status bar into `g` at 0,0 (320x32).
 * st: { ammo (null for the fist), hp, armor, weapon (1-5), owned[5], keys[3], bullets, shells, rockets,
 *       maxBullets, maxShells, maxRockets, hurt (0..1), hurtDir (radians from straight ahead,
 *       positive to the right, or null), hurtDirT (0..1), time (seconds), dead }
 * Missing fields fall back to harmless defaults.
 */
export function drawStatusBar(g, st) {
  if (!barBase) barBase = steelPanel()
  st = st || {}
  const owned = st.owned || []
  const keys = st.keys || []
  const num = (v, d = 0) => (Number.isFinite(v) ? Math.round(v) : d)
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
  const hp = num(st.hp)
  const armor = num(st.armor)
  number(st.ammo === null || st.ammo === undefined ? '' : String(num(st.ammo)), 'ammo')
  label('AMMO', 'ammo')
  number(`${hp}%`, 'health', hp > 100 ? '#ff5a8a' : '#e8302a', hp > 100 ? '#8a1040' : '#8a1010')
  label('HEALTH', 'health')
  number(`${armor}%`, 'armor', armor > 100 ? '#40a0ff' : '#e8302a', armor > 100 ? '#104090' : '#8a1010')
  label('ARMOR', 'armor')

  // ARMS: one slot per weapon, 1 (fist) to 5
  {
    const [x, w] = BOXES.arms
    const x0 = x + ((w - 38) >> 1)
    for (let i = 0; i < 5; i++) {
      const on = st.weapon === i + 1
      const has = i === 0 || owned[i]
      const col = on ? '#ffd040' : has ? '#c8bca8' : '#3d3834'
      smallText(g, String(i + 1), x0 + i * 8, 7, col, 2, false)
      if (on) {
        g.fillStyle = '#ffd040'
        g.fillRect(x0 + i * 8, 18, 6, 1)
      }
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
      if (keys[i]) {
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
    row('BUL', num(st.bullets), num(st.maxBullets, 200), 6, st.weapon === 2 || st.weapon === 4)
    row('SHL', num(st.shells), num(st.maxShells, 50), 14, st.weapon === 3)
    row('RKT', num(st.rockets), num(st.maxRockets, 50), 22, st.weapon === 5)
  }

  // Helmet
  drawHelmet(g, BOXES.face[0] + 15, 17, { ...st, hp })
}

function drawHelmet(g, cx, cy, st) {
  const hp = st.hp
  const time = Number.isFinite(st.time) ? st.time : 0
  const pulse = hp < 25 && !st.dead ? 0.5 + 0.5 * Math.sin(time * (hp < 10 ? 14 : 8)) : 1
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
  const dirT = clamp(Number.isFinite(st.hurtDirT) ? st.hurtDirT : 0, 0, 1)
  const dir = Number.isFinite(st.hurtDir) ? st.hurtDir : null
  const aimed = dir !== null && dirT > 0 && !st.dead
  const hit = st.hurt > 0.2 && !st.dead && !aimed
  const k = hit ? 1 : pulse
  g.fillStyle = hit ? '#ffffff' : `rgb(${(visor[0] * k) | 0},${(visor[1] * k) | 0},${(visor[2] * k) | 0})`
  g.fillRect(cx - 9, cy - 4, 18, 6)
  if (aimed) {
    // The glow slides along the visor toward the side the hit came from; from behind, both ends flare.
    const s = Math.sin(dir)
    const behind = Math.cos(dir) < -0.5
    const spots = behind ? [-7, 7] : [clamp(s * 9, -7, 7)]
    for (let px = 0; px < 18; px++) {
      let a = 0
      for (const sx of spots) a = Math.max(a, 1 - Math.abs(cx - 9 + px + 0.5 - (cx + sx)) / 5)
      a *= dirT
      if (a <= 0.02) continue
      g.fillStyle = `rgba(255,${(250 - 150 * a) | 0},${(230 - 190 * a) | 0},${Math.min(1, a * 1.3).toFixed(2)})`
      g.fillRect(cx - 9 + px, cy - 4, 1, 6)
    }
  }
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
// The boss health bar, for the top of the view.

/**
 * Draws a boss health bar: the name in the pixel font over a framed red bar, w wide, with its
 * top-left at (x, y). It takes 20 pixels of height and reaches 6 pixels past each side.
 * frac is the health left (0..1); t (seconds) makes it pulse.
 */
export function drawBossBar(g, x, y, w, frac, name, t = 0) {
  x = Math.round(x)
  y = Math.round(y)
  w = Math.max(24, Math.round(w) || 0)
  const f = clamp(Number.isFinite(frac) ? frac : 0, 0, 1)
  t = Number.isFinite(t) ? t : 0
  const label = String(name ?? '').toUpperCase()
  const fast = f < 0.5
  const pulse = 0.5 + 0.5 * Math.sin(t * (fast ? 7 : 3.5))
  // Name plate with barbed ends
  if (label) {
    const nw = smallWidth(label)
    const nx = Math.round(x + (w - nw) / 2)
    g.fillStyle = '#120404'
    g.fillRect(nx - 5, y, nw + 10, 8)
    poly(g, '#120404', nx - 5, y, nx - 11, y + 4, nx - 5, y + 8)
    poly(g, '#120404', nx + nw + 5, y, nx + nw + 11, y + 4, nx + nw + 5, y + 8)
    g.fillStyle = '#5a1a12'
    g.fillRect(nx - 5, y + 7, nw + 10, 1)
    const tr = 255
    const tg = (150 + 70 * pulse) | 0
    const tb = (110 + 60 * pulse) | 0
    smallText(g, label, nx, y + 2, `rgb(${tr},${tg},${tb})`, 1, true)
  }
  // Frame with horned end caps
  const by = y + 9
  const bh = 9
  poly(g, '#2e2220', x - 1, by - 1, x - 6, by - 3, x - 3, by + bh / 2, x - 6, by + bh + 2, x - 1, by + bh)
  poly(g, '#2e2220', x + w + 1, by - 1, x + w + 6, by - 3, x + w + 3, by + bh / 2, x + w + 6, by + bh + 2, x + w + 1, by + bh)
  g.fillStyle = '#060202'
  g.fillRect(x - 1, by - 1, w + 2, bh + 1)
  g.fillStyle = '#5a4a46'
  g.fillRect(x - 1, by + bh - 1, w + 2, 1)
  g.fillStyle = '#1c0505'
  g.fillRect(x + 1, by + 1, w - 2, bh - 3)
  // The blood in it
  const fw = Math.round((w - 2) * f)
  if (fw > 0) {
    const k = 0.82 + 0.18 * pulse
    const c = (r, gg, b) => `rgb(${(r * k) | 0},${(gg * k) | 0},${(b * k) | 0})`
    g.fillStyle = lin(g, 0, by + 1, 0, by + bh - 2, [c(255, 110, 90), c(220, 24, 20), c(110, 4, 6)])
    g.fillRect(x + 1, by + 1, fw, bh - 3)
    g.fillStyle = `rgba(255,210,190,${(0.35 + 0.25 * pulse).toFixed(2)})`
    g.fillRect(x + 1, by + 2, fw, 1)
    g.fillStyle = '#ffe6cc'
    g.fillRect(x + fw, by + 1, 1, bh - 3)
  }
  g.fillStyle = 'rgba(0,0,0,0.5)'
  for (let i = 1; i < 10; i++) g.fillRect(x + 1 + Math.round(((w - 2) * i) / 10), by + 1, 1, bh - 3)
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
