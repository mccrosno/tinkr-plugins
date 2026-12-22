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
  return HOME_TILE_NAMES.map((n) => {
    if (!P[n]) throw new Error('no painter for tile ' + n)
    return P[n]
  })
}
