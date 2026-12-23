// Voxel Valley: draws the tiles named in hometiles.js. `mul` scales a colour and NONE is a see-through pixel
// (both come from world.js). Each painter is (x, y, r) for a 16 by 16 tile, `r` being a random number source.
import { HOME_TILE_NAMES } from './hometiles.js'

const hash2 = (a, b, s = 0) => {
  let h = (a * 374761393 + b * 668265263 + s * 2147483647) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function homePainters(mul, NONE, lampColours) {
  const planks = (base, line) => (x, y, r) => {
    const row = y >> 2
    if (y % 4 === 3 || x === (row * 5 + 3) % 16) return mul(line, 1)
    return mul(base, 0.9 + r() * 0.15)
  }
  const edge = (x, y) => Math.min(x, y, 15 - x, 15 - y)
  const P = {}
  P.mushroomPlanks = planks([196, 150, 164], [124, 82, 104])
  P.mirePlanks = planks([128, 140, 98], [72, 84, 56])
  P.carved = (x, y, r) => {
    const d = edge(x, y), dia = Math.abs(x - 7.5) + Math.abs(y - 7.5)
    if (d === 0) return mul([96, 100, 112], 1)
    if (dia > 4.2 && dia < 6.2) return mul([88, 92, 104], 1)
    if (dia <= 3) return mul([176, 180, 190], 0.95 + r() * 0.06)
    return mul([138, 142, 154], 0.94 + r() * 0.08)
  }
  P.cracked = (x, y, r) => {
    const crack = (x + (y >> 1) * 3) % 11 === 0 && y > 2 && y < 14 || ((x * 2 + y) % 17 === 0 && x > 3)
    if (crack) return mul([60, 62, 70], 1)
    return mul([128, 132, 142], 0.92 + r() * 0.1)
  }
  const MOSAIC = [[182, 96, 80], [92, 136, 170], [210, 176, 96], [104, 150, 112], [170, 170, 176]]
  P.mosaic = (x, y, r) => {
    if (x % 4 === 3 || y % 4 === 3) return mul([84, 84, 92], 1)
    return mul(MOSAIC[Math.floor(hash2(x >> 2, y >> 2, 5) * MOSAIC.length)], 0.92 + r() * 0.1)
  }
  P.pbasalt = (x, y, r) => (x % 8 === 0 || y % 8 === 0 ? mul([36, 34, 44], 1) : mul([66, 64, 78], (x < 8 && y < 8 ? 1.06 : 0.96) + r() * 0.05))
  P.sandstone = (x, y, r) => mul(y % 6 === 5 ? [196, 166, 112] : [226, 198, 144], 0.94 + r() * 0.08)
  P.sandSmooth = (x, y, r) => mul([232, 206, 154], 0.97 + r() * 0.05)
  P.sandCut = (x, y, r) => (x % 8 === 0 || y % 8 === 0 ? mul([182, 150, 96], 1) : mul([226, 198, 144], 0.95 + r() * 0.07))
  const frame = (extra) => (x, y, r) => {
    const d = edge(x, y)
    if (d <= 1 || extra(x, y)) return mul([100, 70, 46], d === 0 ? 0.85 : 1)
    return mul([236, 228, 208], 0.95 + r() * 0.06)
  }
  P.tfPlain = frame(() => false)
  P.tfCross = frame((x, y) => x === 7 || x === 8 || y === 7 || y === 8)
  P.tfDiag = frame((x, y) => x === y || x === y + 1)
  P.shingle = (x, y, r) => {
    const row = y >> 2, off = row % 2 ? 4 : 0
    if (y % 4 === 3 || (x + off) % 8 === 0) return mul([96, 58, 42], 1)
    return mul([164, 104, 76], 0.9 + r() * 0.14 + (y % 4 === 0 ? 0.08 : 0))
  }
  P.slateRoof = (x, y, r) => {
    const row = y >> 2, off = row % 2 ? 4 : 0
    if (y % 4 === 3 || (x + off) % 8 === 0) return mul([46, 54, 68], 1)
    return mul([92, 102, 122], 0.9 + r() * 0.12)
  }
  P.copperRoof = (x, y, r) => {
    if (x % 5 === 0) return mul([120, 66, 40], 1)
    const green = hash2(x >> 2, y >> 2, 3) > 0.7
    return green ? mul([96, 164, 142], 0.92 + r() * 0.1) : mul([200, 118, 76], 0.9 + r() * 0.12)
  }
  P.gravel = (x, y, r) => mul([142, 140, 136], 0.78 + r() * 0.42)
  P.cobble = (x, y, r) => {
    const cx = (x + (y >> 2) % 2 * 2) >> 2
    if (y % 4 === 3 || (x + (y >> 2) % 2 * 2) % 4 === 3) return mul([70, 68, 72], 1)
    return mul([140, 138, 142], 0.8 + hash2(cx, y >> 2, 7) * 0.3 + r() * 0.05)
  }
  P.boardwalk = (x, y, r) => (x % 4 === 3 ? mul([84, 60, 40], 1) : mul([172, 132, 90], 0.88 + r() * 0.14 + ((x >> 2) % 2) * 0.05))
  P.stepping = (x, y, r) => mul([154, 156, 164], 0.9 + r() * 0.1)
  P.bars = (x, y) => (x % 5 === 2 || x % 5 === 3 || y === 2 || y === 13 ? [56, 58, 66, 255] : NONE)
  P.portcullis = (x, y, r) => {
    if (y <= 1) return mul([84, 60, 40], 1)
    return x % 5 < 2 || y % 5 < 2 ? mul([62, 64, 74], 0.9 + r() * 0.2) : NONE
  }
  P.bookcase = (x, y, r) => {
    if (y % 5 === 4 || y === 0 || x === 0 || x === 15) return mul([112, 78, 48], 1)
    const col = [[168, 60, 56], [60, 100, 160], [70, 140, 82], [200, 160, 60], [130, 80, 150]]
    const h = hash2(x >> 1, y / 5 | 0, 11)
    return mul(col[Math.floor(h * col.length)], (x % 2 ? 0.82 : 1) + r() * 0.05)
  }
  P.cupboard = (x, y, r) => {
    if (edge(x, y) === 0 || x === 7 || x === 8) return mul([96, 66, 42], 1)
    if ((x === 5 || x === 10) && y >= 7 && y <= 8) return mul([226, 190, 90], 1)
    return mul([170, 124, 80], 0.92 + r() * 0.1)
  }
  P.counterTop = (x, y, r) => mul([236, 224, 204], 0.94 + r() * 0.06 + (edge(x, y) === 0 ? -0.12 : 0))
  P.counterSide = (x, y, r) => (y <= 1 ? mul([236, 224, 204], 0.9) : x % 8 === 0 || y === 14 ? mul([84, 58, 38], 1) : mul([150, 108, 70], 0.9 + r() * 0.1))
  P.shelfBack = (x, y, r) => {
    if (y === 6 || y === 12) return mul([110, 76, 48], 1)
    if ((y === 4 || y === 5) && x % 5 < 3) return mul([[160, 200, 220], [210, 150, 120], [150, 200, 150]][(x / 5 | 0) % 3], 1)
    return mul([166, 124, 82], 0.9 + r() * 0.1)
  }
  const painting = (art) => (x, y, r) => {
    const d = edge(x, y)
    if (d <= 1) return mul([128, 90, 54], d === 0 ? 0.8 : 1)
    return art(x, y, r)
  }
  P.paint0 = painting((x, y, r) => {
    if (Math.hypot(x - 11, y - 5) < 2) return [250, 224, 120, 255]
    const hill = 10 + Math.round(Math.sin(x * 0.5) * 2)
    return y > hill ? mul([70, 130, 72], 0.9 + r() * 0.1) : mul([130, 190, 235], 1.05 - y * 0.02)
  })
  P.paint1 = painting((x, y, r) => {
    if (Math.hypot((x - 7.5) / 3, (y - 6) / 4) < 1) return mul([226, 186, 156], 1)
    if (y > 10) return mul([60, 52, 112], 1)
    return mul([48, 42, 52], 0.9 + r() * 0.1)
  })
  P.paint2 = painting((x, y, r) => {
    if (Math.hypot(x - 6, y - 8) < 2.5 || Math.hypot(x - 9.5, y - 9) < 2.2) return x < 8 ? mul([200, 60, 52], 1) : mul([230, 190, 60], 1)
    if (y >= 11) return mul([150, 110, 70], 1)
    return mul([220, 210, 180], 0.95 + r() * 0.06)
  })
  P.paint3 = painting((x, y) => (((x >> 2) + (y >> 2)) % 3 === 0 ? [214, 76, 70, 255] : ((x >> 2) + (y >> 2)) % 3 === 1 ? [64, 110, 190, 255] : [236, 200, 70, 255]))
  P.mirror = (x, y, r) => {
    const d = edge(x, y)
    if (d <= 1) return mul([200, 170, 90], d === 0 ? 0.8 : 1)
    return mul([200, 220, 232], 0.84 + (x + y) * 0.012 + (x + y === 14 ? 0.12 : 0))
  }
  P.clock = (x, y, r) => {
    const d = Math.hypot(x - 7.5, y - 7.5)
    if (d > 7) return mul([100, 66, 42], 0.9 + r() * 0.1)
    if (d > 6) return mul([200, 164, 80], 1)
    if ((x === 7 || x === 8) && y >= 3 && y <= 8) return [40, 36, 40, 255]
    if (y === 8 && x >= 8 && x <= 11) return [40, 36, 40, 255]
    return mul([240, 232, 210], 0.96 + r() * 0.04)
  }
  P.globe = (x, y, r) => {
    const land = hash2((x >> 2) + (y >> 3) * 3, y >> 2, 17) > 0.62 && y % 8 > 1
    return land ? mul([88, 150, 84], 0.9 + r() * 0.12) : mul([60, 110, 190], (y === 8 ? 0.8 : 1) + r() * 0.06)
  }
  P.metal = (x, y, r) => mul([84, 88, 98], 0.85 + r() * 0.2)
  P.musicbox = (x, y, r) => (y % 5 === 0 || x % 8 === 0 ? mul([214, 170, 78], 1) : mul([126, 82, 54], 0.9 + r() * 0.12))
  P.pot = (x, y, r) => (y <= 2 ? mul([212, 120, 84], 1.08) : x % 8 === 0 ? mul([140, 74, 50], 1) : mul([196, 104, 70], 0.92 + r() * 0.1))
  P.leaf = (x, y, r) => mul([60, 134, 70], 0.78 + r() * 0.34)
  P.bloom = (x, y, r) => {
    const h = hash2(x, y, 23)
    return h > 0.86 ? [238, 130, 160, 255] : h > 0.78 ? [244, 214, 90, 255] : mul([64, 136, 74], 0.8 + r() * 0.3)
  }
  P.wax = (x, y, r) => mul([240, 230, 196], 0.92 + r() * 0.08)
  P.fire = (x, y, r) => mul([250, y < 8 ? 210 : 120, 40], 0.88 + r() * 0.2)
  P.glowstring = (x, y) => {
    if (y === 7 || y === 8) {
      if (x % 4 === 1 || x % 4 === 2) return [[255, 120, 120, 255], [255, 220, 110, 255], [120, 220, 255, 255], [190, 130, 255, 255]][(x >> 2) % 4]
      return [60, 50, 40, 255]
    }
    return NONE
  }
  P.plate = (x, y, r) => (edge(x, y) <= 1 ? mul([180, 140, 60], 1) : y % 5 === 3 && x > 2 && x < 13 ? mul([60, 44, 30], 1) : mul([222, 184, 96], 0.94 + r() * 0.08))
  P.statue = (x, y, r) => mul([176, 178, 186], 0.9 + r() * 0.1)
  P.hearth = (x, y, r) => (x % 8 === 0 || y % 4 === 3 ? mul([70, 60, 58], 1) : mul([128, 112, 108], 0.85 + r() * 0.15))
  P.chimney = (x, y, r) => (x % 8 === 0 || y % 4 === 3 ? mul([60, 52, 52], 1) : mul([150, 90, 74], 0.82 + r() * 0.16))
  lampColours.forEach((c, i) => {
    const dark = c.map((v) => v * 0.55), light = c.map((v) => Math.min(255, v * 1.2 + 60))
    P['lamp' + i] = (x, y, r) => {
      const d = edge(x, y)
      if (d === 0) return mul(dark, 1)
      if (d === 1) return mul(c, 0.8)
      const core = Math.hypot(x - 7.5, y - 7.5)
      return core < 3 ? mul(light, 1) : mul(c, 1.02 - core * 0.03 + r() * 0.05)
    }
  })

  // ---- workstations ----
  const noise = (c, r, k = 0.1) => mul(c, 1 - k / 2 + r() * k)
  const hoops = (x, y, r) => (y === 3 || y === 12 ? mul([70, 70, 80], 1) : null)
  const station = (side, top) => { P[side[0]] = side[1]; P[top[0]] = top[1] }
  station(['anvilSide', (x, y, r) => (x >= 3 && x <= 12 && y >= 4 && y <= 8 ? noise([74, 78, 90], r) : x >= 6 && x <= 9 && y > 8 && y <= 11 ? noise([58, 60, 70], r) : y > 11 ? noise([96, 70, 48], r) : noise([150, 118, 84], r, 0.2))],
    ['anvilTop', (x, y, r) => (edge(x, y) < 3 ? noise([90, 62, 42], r) : noise([86, 90, 104], r, 0.14))])
  station(['loomSide', (x, y, r) => (x % 4 === 1 && y > 2 && y < 13 ? [[200, 70, 60], [70, 110, 190], [226, 190, 70], [90, 160, 90]][(x >> 2) % 4].concat(255) : x < 2 || x > 13 || y < 2 || y > 13 ? noise([112, 78, 48], r) : noise([196, 170, 130], r, 0.12))],
    ['loomTop', (x, y, r) => (edge(x, y) < 2 ? noise([112, 78, 48], r) : y % 3 === 0 ? mul([226, 220, 200], 1) : noise([196, 170, 130], r, 0.12))])
  station(['dyepotSide', (x, y, r) => (y < 3 ? noise([60, 60, 68], r) : x < 2 || x > 13 ? noise([50, 50, 58], r) : noise([86, 88, 100], r, 0.16))],
    ['dyepotTop', (x, y, r) => (edge(x, y) < 2 ? noise([60, 60, 68], r) : mul([[70, 110, 200], [200, 70, 90], [90, 180, 100]][((x >> 2) + (y >> 2)) % 3], 0.9 + r() * 0.15))])
  station(['potSide', (x, y, r) => (y < 3 ? noise([40, 40, 46], r) : noise([66, 68, 78], r, 0.18))],
    ['potTop', (x, y, r) => (edge(x, y) < 2 ? noise([40, 40, 46], r) : noise(hash2(x, y, 9) > 0.8 ? [210, 150, 70] : [160, 96, 50], r, 0.2))])
  station(['ovenSide', (x, y, r) => (x >= 4 && x <= 11 && y >= 6 && y <= 13 && (y > 8 || Math.abs(x - 7.5) < 3) ? noise([240, 130 + (13 - y) * 8, 40], r, 0.2) : (x % 8 === 0 || y % 4 === 3 ? noise([80, 66, 62], r) : noise([150, 120, 104], r, 0.16)))],
    ['ovenTop', (x, y, r) => (x % 8 === 0 || y % 8 === 0 ? noise([70, 58, 54], r) : noise([140, 112, 96], r, 0.16))])
  station(['rackSide', (x, y, r) => (y % 4 === 0 || x < 2 || x > 13 ? noise([120, 84, 52], r) : x % 3 === 1 ? noise([214, 190, 150], r, 0.2) : noise([170, 130, 90], r, 0.12))],
    ['rackTop', (x, y, r) => (edge(x, y) < 2 ? noise([120, 84, 52], r) : x % 3 === 0 ? noise([100, 70, 44], r) : noise([180, 140, 96], r, 0.12))])
  station(['alchemySide', (x, y, r) => (y >= 4 && y <= 8 && x % 5 < 3 ? mul([[150, 80, 200], [80, 190, 130], [220, 90, 90]][(x / 5 | 0) % 3], 1) : y < 3 ? noise([96, 70, 110], r) : noise([86, 62, 100], r, 0.14))],
    ['alchemyTop', (x, y, r) => (edge(x, y) < 2 ? noise([66, 46, 80], r) : Math.hypot(x - 7.5, y - 7.5) < 3 ? mul([120, 220, 160], 0.9 + r() * 0.2) : noise([104, 76, 120], r, 0.14))])
  station(['grindSide', (x, y, r) => (y < 3 || y > 12 ? noise([112, 78, 48], r) : x < 2 || x > 13 ? noise([112, 78, 48], r) : noise([150, 152, 162], r, 0.2))],
    ['grindTop', (x, y, r) => (Math.hypot(x - 7.5, y - 7.5) < 6.5 ? (Math.hypot(x - 7.5, y - 7.5) < 1.5 ? noise([60, 60, 66], r) : noise([164, 166, 176], r, 0.2)) : noise([112, 78, 48], r))])
  station(['millSide', (x, y, r) => (y % 5 === 4 ? noise([100, 100, 108], r) : noise([170, 168, 160], r, 0.2))],
    ['millTop', (x, y, r) => (Math.hypot(x - 7.5, y - 7.5) < 1.5 ? noise([60, 60, 66], r) : Math.hypot(x - 7.5, y - 7.5) < 6.8 ? noise([190, 188, 180], r, 0.2) : noise([100, 100, 108], r))])
  station(['jewelSide', (x, y, r) => (y < 3 ? noise([200, 170, 90], r) : (x === 7 || x === 8) && y > 5 && y < 9 ? mul([110, 210, 230], 1) : noise([84, 56, 44], r, 0.14))],
    ['jewelTop', (x, y, r) => (edge(x, y) < 2 ? noise([200, 170, 90], r) : Math.hypot(x - 7.5, y - 7.5) < 2.2 ? mul([230, 90, 120], 0.95 + r() * 0.1) : noise([60, 110, 90], r, 0.12))])
  station(['tinkerSide', (x, y, r) => (Math.hypot(x - 7.5, y - 8) < 4.5 && Math.hypot(x - 7.5, y - 8) > 2 && ((x + y) % 3 !== 0 || Math.hypot(x - 7.5, y - 8) < 3.4) ? noise([200, 170, 90], r) : noise([124, 92, 60], r, 0.16))],
    ['tinkerTop', (x, y, r) => (x % 4 === 0 || y % 4 === 0 ? noise([90, 90, 100], r) : noise([140, 144, 156], r, 0.14))])
  station(['barrelSide', (x, y, r) => hoops(x, y, r) || (x % 4 === 0 ? noise([100, 66, 40], r) : noise([170, 122, 76], r, 0.14))],
    ['barrelTop', (x, y, r) => (Math.hypot(x - 7.5, y - 7.5) > 7 ? noise([70, 70, 80], r) : Math.hypot(x - 7.5, y - 7.5) < 1.2 ? noise([50, 34, 24], r) : noise([176, 130, 84], r, 0.14))])
  station(['blastSide', (x, y, r) => (x >= 5 && x <= 10 && y >= 8 && y <= 11 ? noise([255, 120 + y * 6, 30], r, 0.2) : (x % 8 === 0 || y % 4 === 3 ? noise([40, 38, 44], r) : noise([76, 72, 80], r, 0.16)))],
    ['blastTop', (x, y, r) => (edge(x, y) < 3 ? noise([40, 38, 44], r) : noise([90, 52, 40], r, 0.3))])

  // ---- things made at them: small pictures on a see-through background ----
  const disc = (cx, cy, rad, col) => (x, y, r) => (Math.hypot(x - cx, y - cy) <= rad ? noise(col, r, 0.12) : NONE)
  const rows = (...parts) => (x, y, r) => { for (const f of parts) { const c = f(x, y, r); if (c !== NONE && c[3] !== 0) return c } return NONE }
  const rect = (x0, y0, x1, y1, col, k = 0.1) => (x, y, r) => (x >= x0 && x <= x1 && y >= y0 && y <= y1 ? noise(col, r, k) : NONE)
  P.flour = rows(rect(6, 3, 9, 4, [140, 100, 60]), rect(4, 5, 11, 13, [236, 226, 200], 0.1), rect(4, 8, 11, 8, [200, 188, 160]))
  P.bread = rows((x, y, r) => (Math.hypot((x - 7.5) / 6, (y - 9) / 3.6) <= 1 ? (y < 8 ? noise([226, 168, 90], r) : noise([176, 118, 56], r)) : NONE))
  P.stew = rows(rect(3, 8, 12, 12, [70, 56, 52]), rect(4, 6, 11, 7, [150, 90, 50]), rect(5, 13, 10, 13, [70, 56, 52]))
  P.cider = rows(rect(5, 3, 10, 4, [240, 220, 180]), rect(4, 5, 11, 13, [220, 150, 50]), rect(4, 5, 4, 13, [250, 200, 110]))
  P.pickles = rows(rect(5, 3, 10, 4, [150, 150, 160]), rect(4, 5, 11, 13, [100, 170, 90]), rect(6, 7, 7, 11, [60, 120, 60]), rect(9, 7, 9, 11, [60, 120, 60]))
  P.cheese = rows((x, y, r) => (y >= 7 && y <= 12 && x >= 2 + (12 - y) * 0 && x <= 13 && y >= 12 - (x - 2) * 0.5 - 4 ? (((x * 3 + y * 5) % 11 === 0) ? [190, 140, 40, 255] : noise([240, 200, 70], r, 0.12)) : NONE))
  P.driedFish = rows((x, y, r) => (Math.hypot((x - 7) / 5.5, (y - 8) / 2.4) <= 1 || (x >= 11 && x <= 14 && Math.abs(y - 8) <= (x - 10) * 0.9) ? noise([196, 150, 100], r, 0.2) : NONE), rect(4, 7, 4, 7, [30, 30, 30]))
  P.jerky = rows(rect(3, 6, 12, 9, [120, 62, 46], 0.2), rect(3, 7, 12, 7, [90, 44, 34]), rect(2, 5, 2, 10, [200, 180, 150]))
  P.bottle = rows(rect(6, 2, 9, 3, [176, 132, 84]), rect(7, 4, 8, 5, [210, 226, 232]), (x, y, r) => (x >= 4 && x <= 11 && y >= 6 && y <= 14 ? (x === 4 || x === 11 || y === 14 || y === 6 ? [210, 226, 232, 255] : [180, 210, 220, 200]) : NONE))
  const potion = (c) => rows(rect(6, 2, 9, 3, [176, 132, 84]), rect(7, 4, 8, 5, [210, 226, 232]), (x, y, r) => (x >= 4 && x <= 11 && y >= 6 && y <= 14 ? (x === 4 || x === 11 || y === 14 || y === 6 ? [210, 226, 232, 255] : mul(c, (x < 7 ? 1.12 : 0.92) + r() * 0.06)) : NONE))
  P.potionRed = potion([214, 60, 70])
  P.potionGold = potion([236, 190, 60])
  P.ringCrystal = rows((x, y, r) => { const d = Math.hypot(x - 7.5, y - 9); return d <= 5 && d >= 3.2 ? noise([220, 188, 90], r, 0.14) : NONE }, rect(6, 2, 9, 5, [150, 220, 250], 0.12))
  P.amuletSun = rows(rect(7, 1, 8, 5, [90, 70, 50], 0.1), (x, y, r) => (Math.hypot(x - 7.5, y - 9.5) <= 4 ? (Math.hypot(x - 7.5, y - 9.5) < 2.4 ? noise([255, 214, 90], r, 0.1) : noise([200, 160, 60], r, 0.12)) : NONE))
  P.amuletEmber = rows(rect(7, 1, 8, 5, [90, 70, 50], 0.1), (x, y, r) => (Math.hypot(x - 7.5, y - 9.5) <= 4 ? (Math.hypot(x - 7.5, y - 9.5) < 2.4 ? noise([255, 120, 50], r, 0.1) : noise([180, 60, 40], r, 0.12)) : NONE))
  P.scroll = rows(rect(3, 4, 12, 11, [232, 214, 170], 0.12), rect(2, 3, 3, 12, [150, 100, 60]), rect(12, 3, 13, 12, [150, 100, 60]), rect(5, 6, 10, 6, [110, 80, 50]), rect(5, 8, 9, 8, [110, 80, 50]), rect(5, 10, 10, 10, [110, 80, 50]))
  P.compass = rows((x, y, r) => { const d = Math.hypot(x - 7.5, y - 7.5); return d <= 6.5 ? (d >= 5.4 ? noise([200, 170, 90], r, 0.1) : (Math.abs(x - 7.5) < 1 && y < 8 ? [214, 60, 60, 255] : Math.abs(x - 7.5) < 1 ? [230, 230, 236, 255] : noise([236, 228, 206], r, 0.06))) : NONE })
  // builder tools
  P.brush = rows(rect(7, 8, 8, 14, [150, 100, 60]), rect(6, 3, 9, 7, [220, 70, 70], 0.14), rect(6, 7, 9, 7, [180, 180, 190]))
  P.chisel = rows(rect(7, 9, 8, 14, [150, 100, 60]), rect(6, 2, 9, 8, [200, 210, 220], 0.1), rect(6, 2, 6, 8, [236, 242, 248]), rect(5, 8, 10, 9, [120, 120, 130]))
  P.wand = rows((x, y, r) => (Math.abs(x - (13 - y)) <= 0.8 && y >= 4 ? noise([140, 96, 56], r, 0.1) : NONE), disc(11.5, 3.5, 2.6, [150, 230, 255]), disc(11.5, 3.5, 1.2, [255, 255, 255]))
  P.blueprint = rows(rect(2, 3, 13, 12, [60, 110, 190], 0.1), rect(3, 5, 12, 5, [190, 220, 255]), rect(3, 8, 12, 8, [190, 220, 255]), rect(6, 4, 6, 11, [190, 220, 255]), rect(9, 4, 9, 11, [190, 220, 255]))
  P.homestone = (x, y, r) => (edge(x, y) < 2 ? noise([150, 140, 120], r, 0.1) : (x > 4 && x < 11 && y > 3 && y < 12 && (x + y) % 5 !== 0 ? noise([232, 200, 110], r, 0.1) : noise([108, 100, 92], r, 0.12)))
  return HOME_TILE_NAMES.map((n) => {
    if (!P[n]) throw new Error('no painter for tile ' + n)
    return P[n]
  })
}
