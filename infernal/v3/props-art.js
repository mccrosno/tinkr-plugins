// Infernal v3: scenery. The extra wall, floor and ceiling textures v3 levels can use, and the
// sprites for props (lamp posts, sandbags, consoles, candles, braziers...). All original designs,
// drawn in code like the rest of the game.

import { rgb, hash } from '../art.js'
import { ell, poly, lin, rad, makeSprite, lavaNoise } from './art3.js'

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const fbm = (x, y, seed) => lavaNoise(x, y, 16, seed) * 0.5 + lavaNoise(x, y, 8, seed + 1) * 0.3 + lavaNoise(x, y, 4, seed + 2) * 0.2

function tex(fn) {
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
// Walls

// A closet: a rusty roll-down shutter with hazard bars top and bottom and a dark slot. It has no
// handle, unlike a door you can open, so it reads as "something's kept in there".
function closetShutter() {
  return tex((x, y) => {
    const rust = fbm(x, y, 401)
    const slat = y % 6
    let c = [104, 82, 66]
    if (slat === 0) c = [44, 34, 30]
    else if (slat === 1) c = [138, 112, 92]
    c = mul(c, 0.75 + 0.45 * rust)
    if (rust > 0.62) c = mul([120, 58, 30], 0.8 + rust * 0.4)
    // hazard bars
    if (y < 6 || y > 57) c = ((x + y) >> 2) & 1 ? [30, 26, 22] : [200, 150, 30]
    // a dark viewing slot
    if (y >= 20 && y <= 24 && x >= 18 && x <= 45) c = y === 20 ? [20, 14, 12] : [8, 4, 4]
    // frame
    if (x < 2 || x > 61) c = [40, 36, 34]
    return c
  })
}

// Poured concrete panels with form-tie holes and a painted stripe at waist height.
function concreteWall() {
  return tex((x, y) => {
    const n = 0.8 + 0.3 * fbm(x, y, 411)
    let c = mul([128, 126, 120], n)
    if (x % 32 === 0 || y % 32 === 0) c = mul(c, 0.6)
    const hx = x % 16
    const hy = y % 16
    if ((hx === 8 || hx === 9) && (hy === 8 || hy === 9)) c = [52, 50, 48]
    if (y >= 40 && y <= 45) c = mul([70, 96, 70], n)
    if (hash(x, y, 412) > 0.985) c = mul(c, 0.7)
    return c
  })
}

// Corrugated sheet metal, for sheds and garages.
function corrugated() {
  return tex((x, y) => {
    const wave = 0.75 + 0.35 * Math.cos((x / 8) * Math.PI * 2)
    const rust = fbm(x, y, 421)
    let c = mul([110, 116, 118], wave)
    if (rust > 0.6) c = mul([126, 72, 40], wave * (0.8 + rust * 0.3))
    if (y % 32 === 0) c = [40, 42, 44]
    if (y % 32 === 2 && x % 8 === 4) c = [190, 190, 180]
    return c
  })
}

// Rough cave rock for the cult's diggings.
function caveRock() {
  return tex((x, y) => {
    const f = fbm(x, y, 431)
    const g = lavaNoise(x, y, 8, 434)
    let k = 0.45 + 0.75 * f
    if (Math.abs(g - 0.5) < 0.03) k *= 0.45
    if (hash(x, y, 435) > 0.97) k *= 1.25
    return [86 * k, 70 * k, 60 * k]
  })
}

// Old stone blocks daubed with the cult's red sigils.
function cultStone() {
  return tex((x, y) => {
    const row = y >> 4
    const bx = (x + (row & 1) * 16) & 31
    const by = y & 15
    let c = mul([92, 84, 78], 0.7 + 0.45 * fbm(x, y, 441))
    if (bx === 0 || by === 0) c = [36, 32, 30]
    // the cult's mark, as on its banners: an eye in a ring, painted in drying red, with drips
    const dx = x - 32
    const dy = y - 28
    const r = Math.hypot(dx, dy)
    const lid = Math.abs(dy) < 6 * Math.sqrt(Math.max(0, 1 - (dx / 10) ** 2))
    const lidEdge = lid && !(Math.abs(dy) < 6 * Math.sqrt(Math.max(0, 1 - (dx / 10) ** 2)) - 1.4)
    const paint = (Math.abs(r - 14) < 1.5 || lidEdge || r < 2.6) && hash(x, y, 442) > 0.1
    const drip = y > 42 && y < 42 + 14 * hash(x, 1, 444) && [19, 26, 37, 44].includes(x)
    if (paint || drip) c = mul([150, 20, 16], 0.75 + 0.4 * fbm(x, y, 443))
    return c
  })
}

// Pipes running up a wall, with valves and dark gaps behind.
function pipeWall() {
  return tex((x, y) => {
    let c = mul([46, 44, 44], 0.8 + 0.3 * fbm(x, y, 451))
    for (const [cx, w, col] of [[10, 5, [120, 90, 60]], [26, 4, [96, 100, 104]], [42, 6, [120, 90, 60]], [56, 3, [96, 100, 104]]]) {
      const d = Math.abs(x - cx)
      if (d <= w) {
        const shade = 0.55 + 0.6 * Math.cos((d / w) * Math.PI * 0.5)
        c = mul(col, shade)
        if (y % 32 === 8 && d <= w) c = mul(col, 0.4)
        if (y % 32 === 9 && d <= w + 1) c = [60, 58, 56]
      }
    }
    if (Math.hypot(x - 42, y - 48) < 4.5) c = Math.hypot(x - 42, y - 48) < 1.5 ? [40, 30, 20] : [170, 30, 24]
    return c
  })
}

// White ceramic tiles, chipped and grimy: kitchens, showers, the infirmary.
function tileWall() {
  return tex((x, y) => {
    const tx = x & 15
    const ty = y & 15
    let c = mul([196, 198, 188], 0.85 + 0.2 * fbm(x, y, 461))
    if (tx === 0 || ty === 0) c = [96, 98, 92]
    if (y > 50) c = mul(c, 0.7 + 0.25 * lavaNoise(x, y, 4, 462))
    if (hash(x >> 4, y >> 4, 463) > 0.9 && tx > 2 && ty > 2 && tx + ty < 12) c = [120, 118, 110]
    return c
  })
}

/** v3 wall textures, in the order they follow the shared ones (index 11 on). */
export function buildV3Walls() {
  return [closetShutter(), concreteWall(), corrugated(), caveRock(), cultStone(), pipeWall(), tileWall()]
}

// ---------------------------------------------------------------------------
// Floors and ceilings

function concreteFloor() {
  return tex((x, y) => {
    let c = mul([110, 108, 102], 0.75 + 0.35 * fbm(x, y, 471))
    if (x % 32 === 0 || y % 32 === 0) c = mul(c, 0.55)
    if (lavaNoise(x, y, 16, 474) > 0.7) c = mul(c, 0.8) // oil stains
    if (hash(x, y, 473) > 0.99) c = [60, 58, 54]
    return c
  })
}

function mudFloor() {
  return tex((x, y) => {
    const f = fbm(x, y, 481)
    const k = 0.5 + 0.6 * f
    const puddle = fbm(x, y, 482) > 0.66
    return puddle ? [40 * k, 34 * k, 30 * k] : [84 * k, 64 * k, 46 * k]
  })
}

/** v3 floor textures, after the shared five and lava and ash (index 7 on). */
export function buildV3Floors() {
  return [concreteFloor(), mudFloor()]
}

function concreteCeil() {
  return tex((x, y) => {
    let c = mul([86, 84, 80], 0.75 + 0.3 * fbm(x, y, 491))
    if (x % 32 === 0) c = [44, 42, 40]
    return c
  })
}

function beamCeil() {
  return tex((x, y) => {
    const beam = (x & 31) < 8
    const grain = 0.75 + 0.3 * lavaNoise(x, y * 0.25, 4, 492)
    return beam ? mul([96, 66, 40], grain) : mul([34, 30, 28], 0.8 + 0.3 * fbm(x, y, 493))
  })
}

function pipeCeil() {
  return tex((x, y) => {
    let c = mul([40, 40, 42], 0.8 + 0.3 * fbm(x, y, 494))
    for (const [cy, w] of [[14, 5], [40, 7]]) {
      const d = Math.abs(y - cy)
      if (d <= w) c = mul([110, 96, 80], 0.55 + 0.6 * Math.cos((d / w) * Math.PI * 0.5))
    }
    return c
  })
}

/** v3 ceiling textures, after the shared three (index 3 on). */
export function buildV3Ceils() {
  return [concreteCeil(), beamCeil(), pipeCeil()]
}

// ---------------------------------------------------------------------------
// Prop sprites. Each is drawn in a 64x64 space, feet at the bottom middle, with a dark outline.

const SPR = {}

SPR.lamppost = () =>
  makeSprite(96, (g) => {
    poly(g, '#2c2e30', 29, 64, 35, 64, 34, 10, 30, 10)
    poly(g, '#4a4e52', 30, 64, 32, 64, 31.5, 10, 30.5, 10)
    poly(g, '#2c2e30', 24, 64, 40, 64, 38, 60, 26, 60)
    poly(g, '#2c2e30', 30, 10, 46, 8, 46, 11, 32, 13)
    poly(g, '#3a3c40', 40, 9, 52, 9, 50, 14, 42, 14)
    ell(g, 46, 14.5, 4, 2, '#fff4c0')
  })

SPR.sandbags = () =>
  makeSprite(64, (g) => {
    const bag = (x, y, w) => {
      ell(g, x, y, w, 4.2, '#6e6046')
      ell(g, x - 1, y - 1.2, w - 2, 2.4, '#8e7e5e')
      poly(g, '#4a3f2e', x - w + 1, y + 1, x + w - 1, y + 1, x + w - 3, y + 3.5, x - w + 3, y + 3.5)
    }
    for (const x of [14, 32, 50]) bag(x, 59, 9)
    for (const x of [23, 41]) bag(x, 52, 9)
    bag(32, 45, 8)
  })

SPR.terminal = (on) =>
  makeSprite(64, (g) => {
    poly(g, '#3c4044', 14, 64, 50, 64, 50, 34, 14, 34)
    poly(g, '#555a60', 16, 34, 48, 34, 44, 18, 20, 18)
    poly(g, '#0a1a1c', 22, 32, 42, 32, 40, 21, 24, 21)
    for (let i = 0; i < 4; i++) poly(g, on ? '#40e0c0' : '#20907e', 24, 23 + i * 2.2, 24 + 6 + ((i * 7) % 9), 23 + i * 2.2, 24 + 6 + ((i * 7) % 9), 24 + i * 2.2, 24, 24 + i * 2.2)
    for (let i = 0; i < 6; i++) ell(g, 19 + i * 5.2, 40, 1.4, 1, i === 2 && on ? '#ff3020' : i === 4 ? '#30ff60' : '#c0a030')
    poly(g, '#2a2c30', 16, 44, 48, 44, 48, 46, 16, 46)
    for (let i = 0; i < 3; i++) poly(g, '#1c1e22', 18 + i * 10, 50, 26 + i * 10, 50, 26 + i * 10, 60, 18 + i * 10, 60)
  })

SPR.locker = () =>
  makeSprite(96, (g) => {
    for (const x of [18, 32]) {
      poly(g, '#56606a', x, 64, x + 14, 64, x + 14, 22, x, 22)
      poly(g, '#3e464e', x, 64, x + 1, 64, x + 1, 22, x, 22)
      for (let i = 0; i < 4; i++) poly(g, '#2a3036', x + 4, 26 + i * 2, x + 10, 26 + i * 2, x + 10, 27 + i * 2, x + 4, 27 + i * 2)
      poly(g, '#9aa0a6', x + 11, 42, x + 12, 42, x + 12, 46, x + 11, 46)
    }
    // one hangs open, scraped and bloody
    poly(g, '#14161a', 32.5, 63, 45.5, 63, 45.5, 23, 32.5, 23)
    poly(g, '#56606a', 46, 64, 52, 62, 52, 24, 46, 22)
    poly(g, '#7a1410', 35, 50, 40, 48, 38, 56)
  })

SPR.table = () =>
  makeSprite(64, (g) => {
    poly(g, '#6a4a2e', 8, 44, 56, 44, 52, 38, 12, 38)
    poly(g, '#4a321e', 8, 44, 56, 44, 56, 47, 8, 47)
    for (const x of [11, 51]) poly(g, '#3a2616', x, 47, x + 3, 47, x + 3, 64, x, 64)
    for (const x of [18, 44]) poly(g, '#2e1e12', x, 47, x + 2, 47, x + 2, 60, x, 60)
    // a tin plate, a mug, a knocked-over cup
    ell(g, 24, 39.5, 5, 1.6, '#9a9a90')
    poly(g, '#7a8088', 38, 39, 42, 39, 42, 34, 38, 34)
    poly(g, '#c0c0b0', 46, 41, 52, 41, 52, 39, 46, 39)
  })

SPR.banner = () =>
  makeSprite(96, (g) => {
    poly(g, '#3a2a1e', 31, 64, 33, 64, 33, 4, 31, 4)
    poly(g, '#3a2a1e', 20, 8, 44, 8, 44, 10, 20, 10)
    poly(g, '#7a1410', 21, 10, 43, 10, 43, 44, 32, 38, 21, 44)
    poly(g, '#a01c14', 23, 10, 41, 10, 41, 40, 32, 35, 23, 40)
    // the cult's mark: an eye in a split ring
    ell(g, 32, 22, 7, 7, '#1a0606')
    ell(g, 32, 22, 5, 5, '#a01c14')
    ell(g, 32, 22, 4, 2.2, '#e8d8a8')
    ell(g, 32, 22, 1.6, 1.6, '#1a0606')
    poly(g, '#a01c14', 31, 13, 33, 13, 33, 31, 31, 31)
  })

SPR.corpse = () =>
  makeSprite(64, (g) => {
    ell(g, 34, 62, 22, 3, '#4a0a08')
    // a fallen soldier in olive fatigues, helmet rolled off
    poly(g, '#4a5232', 12, 62, 44, 59, 46, 63, 12, 64)
    poly(g, '#3a4028', 40, 60, 54, 61, 54, 64, 40, 64)
    ell(g, 10, 60.5, 4, 3.2, '#c49a7a')
    ell(g, 56, 58, 5, 3, '#4e5638')
    ell(g, 56, 59, 6, 1.2, '#3a4028')
    poly(g, '#26261e', 20, 60, 36, 58, 36, 59.5, 20, 61.5)
  })

SPR.blood = () =>
  makeSprite(64, (g) => {
    ell(g, 32, 62, 20, 2.6, '#5a0a08')
    ell(g, 26, 62, 9, 1.6, '#7a120e')
    ell(g, 44, 63, 5, 1, '#5a0a08')
  }, false)

SPR.candles = (lit) =>
  makeSprite(64, (g) => {
    for (const [x, h] of [[20, 14], [28, 22], [36, 10], [44, 18], [32, 6]]) {
      const top = 64 - h
      poly(g, '#d8ccaa', x - 2, 64, x + 2, 64, x + 2, top, x - 2, top)
      poly(g, '#b0a080', x + 1, 64, x + 2, 64, x + 2, top, x + 1, top)
      poly(g, '#e8dcbc', x - 2.5, top + 3, x - 1, top + 3, x - 1.5, top + 7)
      g.fillStyle = rad(g, x, top - 3, 3.5, [lit ? '#fff8c0' : '#ffe080', '#ffa020', '#ff5010'])
      poly(g, g.fillStyle, x - 1.6, top, x + 1.6, top, x + (lit ? 0.6 : -0.6), top - (lit ? 6 : 5))
    }
  })

SPR.brazier = (lit) =>
  makeSprite(96, (g) => {
    for (const [a, b] of [[22, 30], [42, 34]]) poly(g, '#2a2420', a, 64, a + 2, 64, b + 1, 40, b - 1, 40)
    poly(g, '#3a322c', 16, 36, 48, 36, 44, 46, 20, 46)
    poly(g, '#584a3e', 16, 36, 48, 36, 48, 38, 16, 38)
    for (let i = 0; i < 7; i++) {
      const x = 19 + i * 4.3
      const h = 14 + ((i * 5 + (lit ? 3 : 0)) % 7) * 2.2
      g.fillStyle = lin(g, 0, 36 - h, 0, 36, ['#ffe890', '#ff9a20', '#e03a08'])
      poly(g, g.fillStyle, x - 3, 36, x + 3, 36, x + (lit ? 1 : -1), 36 - h)
    }
  })

SPR.skulls = () =>
  makeSprite(64, (g) => {
    const skull = (x, y, s) => {
      ell(g, x, y, 5 * s, 4.5 * s, '#d8ccac')
      poly(g, '#d8ccac', x - 3 * s, y + 2 * s, x + 3 * s, y + 2 * s, x + 2.4 * s, y + 6 * s, x - 2.4 * s, y + 6 * s)
      ell(g, x - 2 * s, y + 0.8 * s, 1.4 * s, 1.6 * s, '#1a1210')
      ell(g, x + 2 * s, y + 0.8 * s, 1.4 * s, 1.6 * s, '#1a1210')
      poly(g, '#1a1210', x - 0.6 * s, y + 3 * s, x + 0.6 * s, y + 3 * s, x, y + 4.2 * s)
    }
    poly(g, '#3a2e24', 10, 64, 54, 64, 46, 58, 18, 58)
    skull(22, 55, 1)
    skull(42, 56, 0.95)
    skull(32, 51, 1.05)
    skull(31, 44, 1)
  })

SPR.stake = () =>
  makeSprite(96, (g) => {
    poly(g, '#4a3420', 30, 64, 34, 64, 33.5, 12, 30.5, 12)
    poly(g, '#6a4a2e', 30.5, 64, 31.5, 64, 31, 12, 30.5, 12)
    poly(g, '#4a3420', 31, 12, 33, 12, 32, 4)
    // a skull pushed onto the point, and rags
    ell(g, 32, 17, 6, 5.5, '#d8ccac')
    poly(g, '#d8ccac', 28.5, 19, 35.5, 19, 34.5, 24, 29.5, 24)
    ell(g, 29.5, 17.5, 1.7, 2, '#1a1210')
    ell(g, 34.5, 17.5, 1.7, 2, '#1a1210')
    poly(g, '#6a1410', 28, 26, 36, 26, 38, 40, 34, 36, 30, 42, 27, 34)
  })

SPR.pipes = () =>
  makeSprite(96, (g) => {
    for (const [x, w, c, d] of [[22, 5, '#7a5a3a', '#4a3420'], [34, 4, '#6a7078', '#3a4048'], [44, 3, '#7a5a3a', '#4a3420']]) {
      poly(g, d, x - w, 64, x + w, 64, x + w, 0, x - w, 0)
      poly(g, c, x - w + 1, 64, x, 64, x, 0, x - w + 1, 0)
      for (const y of [12, 40]) poly(g, '#2a2a2a', x - w - 1, y, x + w + 1, y, x + w + 1, y + 2.5, x - w - 1, y + 2.5)
    }
    ell(g, 34, 28, 5, 5, '#a02018')
    ell(g, 34, 28, 1.5, 1.5, '#2a1a10')
  })

SPR.generator = (on) =>
  makeSprite(64, (g) => {
    poly(g, '#3e4a3a', 8, 64, 56, 64, 56, 34, 8, 34)
    poly(g, '#56664e', 8, 34, 56, 34, 52, 30, 12, 30)
    for (let i = 0; i < 6; i++) poly(g, '#26301f', 12 + i * 6, 38, 15 + i * 6, 38, 15 + i * 6, 54, 12 + i * 6, 54)
    poly(g, '#1a1c18', 44, 40, 52, 40, 52, 48, 44, 48)
    ell(g, 48, 44, 2.2, 2.2, on ? '#60ff80' : '#208a30')
    poly(g, '#c8a020', 8, 58, 56, 58, 56, 60, 8, 60)
    ell(g, 20, 30, 3, 1.4, '#2a2a2a')
  })

SPR.crucible = (hot) =>
  makeSprite(96, (g) => {
    for (const a of [14, 46]) poly(g, '#2a2624', a, 64, a + 4, 64, a + 4, 30, a, 30)
    poly(g, '#3a3230', 10, 30, 54, 30, 54, 33, 10, 33)
    g.fillStyle = lin(g, 0, 26, 0, 56, ['#5a4a42', '#3a2e2a', '#22201e'])
    poly(g, g.fillStyle, 16, 26, 48, 26, 44, 54, 20, 54)
    ell(g, 32, 26, 16, 3.5, '#2a201c')
    ell(g, 32, 26, 13, 2.4, hot ? '#ffd060' : '#ff9a20')
    ell(g, 30, 25.8, 6, 1, '#fff4c0')
    // a slow drip of metal down the lip
    poly(g, '#ff8a18', 44, 27, 46, 27, 45.5, 36, 44.5, 36)
  })

SPR.chains = () =>
  makeSprite(96, (g) => {
    for (const [x, len] of [[24, 40], [32, 52], [41, 34]]) {
      for (let y = 0; y < len; y += 4) ell(g, x, y + 2, (y >> 2) & 1 ? 1 : 1.8, 2.2, '#5a5650')
      poly(g, '#7a766e', x - 1, len, x + 1, len, x + 2, len + 6, x, len + 4, x - 2, len + 6)
    }
  })

SPR.deadtree = () =>
  makeSprite(96, (g) => {
    poly(g, '#2e241c', 28, 64, 36, 64, 34, 30, 30, 30)
    poly(g, '#2e241c', 31, 32, 33, 32, 22, 12, 20, 14)
    poly(g, '#2e241c', 32, 36, 34, 34, 46, 16, 47, 19)
    poly(g, '#2e241c', 26, 22, 27, 20, 16, 18, 16, 20)
    poly(g, '#2e241c', 40, 26, 41, 24, 50, 26, 50, 28)
    poly(g, '#2e241c', 31, 30, 33, 30, 33, 8, 31.5, 6)
    poly(g, '#4a3a2c', 29, 64, 31, 64, 31, 32, 30, 32)
  })

SPR.boulder = () =>
  makeSprite(64, (g) => {
    g.fillStyle = lin(g, 0, 34, 0, 64, ['#7a6656', '#5a4a3e', '#3a3028'])
    poly(g, g.fillStyle, 10, 64, 54, 64, 56, 50, 46, 38, 30, 34, 16, 42, 8, 54)
    poly(g, '#8a7464', 18, 42, 30, 36, 34, 40, 22, 46)
    poly(g, '#3a3028', 36, 48, 44, 46, 40, 56)
  })

SPR.barricade = () =>
  makeSprite(64, (g) => {
    for (const [x, d] of [[14, 1], [50, -1]]) poly(g, '#3a2a1c', x - 2, 64, x + 2, 64, x + 2 + d * 6, 36, x - 2 + d * 6, 36)
    for (const y of [40, 50]) {
      poly(g, '#7a5a36', 6, y, 58, y - 2, 58, y + 5, 6, y + 7)
      for (let x = 8; x < 58; x += 8) poly(g, ((x >> 3) & 1) ? '#c8a020' : '#2a2018', x, y - 0.3 - (x - 6) / 26, x + 4, y - 0.5 - (x - 2) / 26, x + 4, y + 6.5 - (x - 2) / 26, x, y + 6.7 - (x - 6) / 26)
    }
  })

/** Every prop sprite by name; animated props have numbered frames. */
export function buildPropSprites() {
  return {
    prop_lamppost: SPR.lamppost(),
    prop_sandbags: SPR.sandbags(),
    prop_terminal0: SPR.terminal(false),
    prop_terminal1: SPR.terminal(true),
    prop_locker: SPR.locker(),
    prop_table: SPR.table(),
    prop_banner: SPR.banner(),
    prop_corpse: SPR.corpse(),
    prop_blood: SPR.blood(),
    prop_candles0: SPR.candles(false),
    prop_candles1: SPR.candles(true),
    prop_brazier0: SPR.brazier(false),
    prop_brazier1: SPR.brazier(true),
    prop_skulls: SPR.skulls(),
    prop_stake: SPR.stake(),
    prop_pipes: SPR.pipes(),
    prop_generator0: SPR.generator(false),
    prop_generator1: SPR.generator(true),
    prop_crucible0: SPR.crucible(false),
    prop_crucible1: SPR.crucible(true),
    prop_chains: SPR.chains(),
    prop_deadtree: SPR.deadtree(),
    prop_boulder: SPR.boulder(),
    prop_barricade: SPR.barricade(),
  }
}
