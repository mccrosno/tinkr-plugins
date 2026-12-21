// The pictures and everything done to them. No page and no Tinkr here, so it can be
// tested on its own. A frame's pixels are an array of w*h strings: '' or '#rrggbb'.

export const VERSION = 1
export const MAX_SIZE = 128
export const MAX_FRAMES = 64

const KEYS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

export const newId = () => Math.random().toString(36).slice(2, 9)

export function emptyDoc() {
  return { version: VERSION, activeId: null, kits: [defaultKit()], characters: [] }
}

export function defaultKit(name = 'Default') {
  return {
    name,
    outline: '#1b1420',
    light: 'top left',
    notes: '',
    ramps: [
      { name: 'Ink', colors: ['#1b1420', '#4a4256', '#f4f0f7'] },
      { name: 'Warm', colors: ['#6b3f22', '#9a6134', '#c99765'] },
      { name: 'Cool', colors: ['#2c4a8f', '#4a7fd6', '#8fc0ff'] },
    ],
  }
}

export function hex(value) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value).trim())
  if (!m) return null
  const s = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1]
  return `#${s.toLowerCase()}`
}

export const kitColors = (kit) => [...new Set(kit.ramps.flatMap((r) => r.colors))]

/**
 * Changes a character's canvas size without scaling: every frame and layer is copied onto
 * the new canvas with its top-left corner at (dx, dy). Throws, changing nothing, if any
 * drawn pixel would fall outside.
 */
export function resizeCharacter(c, w, h, dx = 0, dy = 0) {
  for (const n of [w, h]) if (!Number.isInteger(n) || n < 4 || n > MAX_SIZE) throw new Error(`Sizes are whole numbers from 4 to ${MAX_SIZE}`)
  if (!Number.isInteger(dx) || !Number.isInteger(dy)) throw new Error('Offsets are whole numbers')
  const place = (pixels) => {
    const out = blank(w, h)
    for (let y = 0; y < c.h; y++) {
      for (let x = 0; x < c.w; x++) {
        const color = pixels[y * c.w + x]
        if (!color) continue
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) throw new Error(`That would cut off drawn pixels (for example at ${x},${y}). Make the canvas bigger or change the offset.`)
        out[ny * w + nx] = color
      }
    }
    return out
  }
  const anims = c.anims.map((a) => {
    const next = { ...a, frames: a.frames.map(place) }
    if (a.stacks) next.stacks = Object.fromEntries(Object.entries(a.stacks).map(([k, layers]) => [k, layers.map((l) => ({ ...l, pixels: place(l.pixels) }))]))
    return next
  })
  c.anims = anims
  c.w = w
  c.h = h
}

export function newCharacter(name, w, h, kit) {
  const size = (n) => {
    if (!Number.isInteger(n) || n < 4 || n > MAX_SIZE) throw new Error(`Sizes are whole numbers from 4 to ${MAX_SIZE}`)
    return n
  }
  return { id: newId(), name, w: size(w), h: size(h), kit, anims: [{ name: 'idle', fps: 6, frames: [blank(w, h)] }], reference: null }
}

export const blank = (w, h) => new Array(w * h).fill('')

/** The letter each color has in text grids: the kit's colors first, so they stay put. */
export function colorKeys(kit, pixels = []) {
  const keys = new Map()
  for (const color of [...kitColors(kit), ...pixels.filter(Boolean)]) {
    if (!keys.has(color) && keys.size < KEYS.length) keys.set(color, KEYS[keys.size])
  }
  return keys
}

export function textGrid(c, pixels, kit) {
  const keys = colorKeys(kit, pixels)
  const tens = Array.from({ length: c.w }, (_, x) => (x % 10 ? ' ' : String(Math.floor(x / 10) % 10))).join('')
  const ones = Array.from({ length: c.w }, (_, x) => x % 10).join('')
  const rows = Array.from({ length: c.h }, (_, y) =>
    `${String(y).padStart(3)} ${pixels.slice(y * c.w, (y + 1) * c.w).map((p) => (p ? (keys.get(p) ?? '?') : '.')).join('')}`,
  )
  const used = new Set(pixels)
  const legend = [...keys].filter(([color]) => used.has(color) || kitColors(kit).includes(color)).map(([color, k]) => `${k}=${color}`)
  return `    ${tens}\n    ${ones}\n${rows.join('\n')}\nKey: ${legend.join(' ')} .=empty`
}

/** A color written as '.', a key letter or hex. */
function readColor(word, keys) {
  if (word === '.') return ''
  for (const [color, key] of keys) if (key === word) return color
  // A single letter is a key, never short hex.
  const color = word && word.length > 1 ? hex(word) : null
  if (color === null) throw new Error(`"${word}" is not a color: use a key letter, #hex or . for empty`)
  return color
}

export function linePoints(x0, y0, x1, y1) {
  const points = []
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1
  let err = dx + dy
  for (;;) {
    points.push([x0, y0])
    if (x0 === x1 && y0 === y1) return points
    const e2 = 2 * err
    if (e2 >= dy) { err += dy; x0 += sx }
    if (e2 <= dx) { err += dx; y0 += sy }
  }
}

export function setPixel(c, pixels, x, y, color) {
  if (x >= 0 && y >= 0 && x < c.w && y < c.h) pixels[y * c.w + x] = color
}

export function floodFill(c, pixels, x, y, color) {
  if (x < 0 || y < 0 || x >= c.w || y >= c.h) return
  const from = pixels[y * c.w + x]
  if (from === color) return
  const stack = [[x, y]]
  while (stack.length) {
    const [px, py] = stack.pop()
    if (px < 0 || py < 0 || px >= c.w || py >= c.h || pixels[py * c.w + px] !== from) continue
    pixels[py * c.w + px] = color
    stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1])
  }
}

function addOutline(c, pixels, color) {
  const next = pixels.slice()
  for (let y = 0; y < c.h; y++) {
    for (let x = 0; x < c.w; x++) {
      if (pixels[y * c.w + x]) continue
      const touches = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(c, pixels, x + a, y + b))
      if (touches) next[y * c.w + x] = color
    }
  }
  return next
}

const at = (c, pixels, x, y) => (x >= 0 && y >= 0 && x < c.w && y < c.h ? pixels[y * c.w + x] : '')

export const COMMANDS = `pixel X Y COLOR
line X1 Y1 X2 Y2 COLOR
rect X Y W H COLOR [fill]
ellipse X Y W H COLOR [fill]   (the box it fits in)
fill X Y COLOR                 (flood fill)
replace COLOR COLOR
mirror left|right              (copy that half onto the other)
shift DX DY | wrap DX DY       (the whole layer; wrap brings what leaves back on the other side)
polygon COLOR X1 Y1 X2 Y2 X3 Y3 ...   (filled, edges included)
limb COLOR WIDTH X1 Y1 X2 Y2 ...      (thick rounded stroke through the points, for arms and necks)
move X Y W H DX DY             (move what is in that box)
copy X Y W H DX DY [flip]      (copy it, optionally mirrored)
erase X Y W H
outline [COLOR]                (around everything on the layer; the kit's outline color if left out)
clear
rows X Y                       (then text rows of key letters, "." empty, " " or "_" keeps what's there)
end                            (closes rows)`

/** Runs commands on a copy of `pixels`. Any bad line throws and nothing changes. */
export function runCommands(c, pixels, kit, text, keys = colorKeys(kit, pixels)) {
  let out = pixels.slice()
  const lines = String(text).split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const words = lines[i].trim().split(/\s+/)
    const [op, ...args] = words
    if (!op || op.startsWith('//')) continue
    const num = (n) => {
      const value = Number(args[n])
      if (!Number.isInteger(value) || Math.abs(value) > 1000) throw new Error(`"${args[n]}" is not a whole number`)
      return value
    }
    const color = (n) => readColor(args[n], keys)
    try {
      if (op === 'pixel') setPixel(c, out, num(0), num(1), color(2))
      else if (op === 'line') for (const [x, y] of linePoints(num(0), num(1), num(2), num(3))) setPixel(c, out, x, y, color(4))
      else if (op === 'rect' || op === 'ellipse') {
        const [x0, y0, w, h, paint] = [num(0), num(1), num(2), num(3), color(4)]
        // A strict test gives small circles pointed tips; a little slack rounds them.
        const limit = Math.min(w, h) >= 7 ? 1 + 0.8 / Math.min(w, h) : 1
        const inside = (x, y) =>
          x >= 0 && y >= 0 && x < w && y < h &&
          (op === 'rect' || ((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h / 2) / (h / 2)) ** 2 <= limit)
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const edge = ![[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => inside(x + a, y + b))
            if (inside(x, y) && (args[5] === 'fill' || edge)) setPixel(c, out, x0 + x, y0 + y, paint)
          }
        }
      } else if (op === 'fill') floodFill(c, out, num(0), num(1), color(2))
      else if (op === 'replace') {
        const [from, to] = [color(0), color(1)]
        out = out.map((p) => (p === from ? to : p))
      } else if (op === 'mirror') {
        if (args[0] !== 'left' && args[0] !== 'right') throw new Error('mirror takes left or right')
        for (let y = 0; y < c.h; y++) {
          for (let x = 0; x < Math.floor(c.w / 2); x++) {
            const [l, r] = [y * c.w + x, y * c.w + c.w - 1 - x]
            if (args[0] === 'left') out[r] = out[l]
            else out[l] = out[r]
          }
        }
      } else if (op === 'shift') {
        const [dx, dy] = [num(0), num(1)]
        const from = out
        out = blank(c.w, c.h)
        for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) setPixel(c, out, x + dx, y + dy, from[y * c.w + x])
      } else if (op === 'wrap') {
        const [dx, dy] = [num(0), num(1)]
        const from = out
        out = blank(c.w, c.h)
        const mod = (n, k) => ((n % k) + k) % k
        for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) out[mod(y + dy, c.h) * c.w + mod(x + dx, c.w)] = from[y * c.w + x]
      } else if (op === 'polygon') {
        const paint = color(0)
        if (args.length < 7 || args.length % 2 === 0) throw new Error('polygon takes a color and at least 3 points')
        const p = []
        for (let n = 1; n < args.length; n += 2) p.push([num(n), num(n + 1)])
        for (let y = 0; y < c.h; y++) {
          for (let x = 0; x < c.w; x++) {
            let inside = false
            for (let a = 0, b = p.length - 1; a < p.length; b = a++) {
              const [[ax, ay], [bx, by]] = [p[a], p[b]]
              if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
            }
            if (inside) setPixel(c, out, x, y, paint)
          }
        }
        p.forEach(([x, y], n) => {
          for (const [px, py] of linePoints(x, y, ...p[(n + 1) % p.length])) setPixel(c, out, px, py, paint)
        })
      } else if (op === 'limb') {
        const [paint, width] = [color(0), num(1)]
        if (width < 1 || width > 32 || args.length < 6 || args.length % 2) throw new Error('limb takes a color, a width (1 to 32) and at least 2 points')
        const r = width / 2
        const shift = width % 2 ? 0 : 0.5
        for (let n = 2; n + 3 < args.length; n += 2) {
          for (const [px, py] of linePoints(num(n), num(n + 1), num(n + 2), num(n + 3))) {
            for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) {
              for (let x = -Math.ceil(r); x <= Math.ceil(r); x++) {
                if ((x - shift) ** 2 + (y - shift) ** 2 <= r * r) setPixel(c, out, px + x, py + y, paint)
              }
            }
          }
        }
      } else if (op === 'move' || op === 'copy' || op === 'erase') {
        const [x0, y0, w, h] = [num(0), num(1), num(2), num(3)]
        const [dx, dy] = op === 'erase' ? [0, 0] : [num(4), num(5)]
        const from = out.slice()
        if (op !== 'copy') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) setPixel(c, out, x0 + x, y0 + y, '')
        if (op !== 'erase') {
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const p = at(c, from, x0 + x, y0 + y)
              if (p) setPixel(c, out, x0 + (args[6] === 'flip' ? w - 1 - x : x) + dx, y0 + y + dy, p)
            }
          }
        }
      } else if (op === 'outline') {
        const paint = args[0] ? color(0) : kit.outline
        if (!paint) throw new Error('The kit has no outline color; give one')
        out = addOutline(c, out, paint)
      } else if (op === 'clear') out = blank(c.w, c.h)
      else if (op === 'rows') {
        const [x0, y0] = [num(0), num(1)]
        let y = y0
        for (i++; i < lines.length && lines[i].trim() !== 'end'; i++, y++) {
          const row = lines[i].trim()
          for (let x = 0; x < row.length; x++) if (row[x] !== '_' && row[x] !== ' ') setPixel(c, out, x0 + x, y, readColor(row[x], keys))
        }
        if (i >= lines.length) throw new Error('rows needs a closing "end"')
      } else throw new Error(`Unknown command "${op}"`)
    } catch (error) {
      throw new Error(`Line ${i + 1}: ${error.message}`)
    }
  }
  return out
}

const rgb = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))

/**
 * How well a tile repeats: the average color step between neighbouring pixels inside the
 * tile against across the wrap-around edge (right edge to left, bottom to top). A seam is
 * where the second is clearly bigger than the first.
 */
export function seams(c, pixels) {
  const dist = (a, b) => {
    if (!a || !b) return a === b ? 0 : 255
    const [p, q] = [rgb(a), rgb(b)]
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
  }
  let inner = 0, innerN = 0, wrap = 0, wrapN = 0
  const worst = []
  for (let y = 0; y < c.h; y++) {
    for (let x = 0; x < c.w; x++) {
      const here = pixels[y * c.w + x]
      const right = pixels[y * c.w + ((x + 1) % c.w)]
      const down = pixels[((y + 1) % c.h) * c.w + x]
      for (const [other, edge, label] of [[right, x === c.w - 1, 'x'], [down, y === c.h - 1, 'y']]) {
        const d = dist(here, other)
        if (edge) {
          wrap += d
          wrapN++
          worst.push({ d, x, y, label })
        } else {
          inner += d
          innerN++
        }
      }
    }
  }
  inner /= innerN || 1
  wrap /= wrapN || 1
  worst.sort((a, b) => b.d - a.d)
  return { inner, wrap, ratio: wrap / (inner || 1), worst: worst.slice(0, 3) }
}

/**
 * Voxel Valley turns the top and bottom face of each ground block by 0-3 quarter turns at
 * random, chosen by this same hash (voxel-valley/world.js, hash() and the mesher). Using the
 * game's own rule means the picture and the score here match what the game will show.
 */
const gameHash = (a, b, c, s) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1103515245) + Math.imul(s | 0, 1442695041)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}
export const blockTurn = (bx, bz, y = 34) => Math.floor(gameHash(bx, bz, y, 94) * 4)

/** Where in a tile (0..1 both ways) a point of a block turned `turn` quarter turns comes from. */
export function turnedUV(u, v, turn) {
  if (turn === 1) return [1 - v, u]
  if (turn === 2) return [1 - u, 1 - v]
  if (turn === 3) return [v, 1 - u]
  return [u, v]
}

/**
 * Block borders when every block is turned at random, as the game does. Compares how much
 * brightness jumps across the border between two blocks with how much it jumps between
 * neighbouring pixels inside one block (1.0 means the borders are invisible; the Voxel Valley
 * ground tiles all sit at 1.0 or below). A tile that is smooth inside but has contrast in
 * big shapes scores high, because the edge meeting the next block is unrelated to its own.
 * Only for square tiles. Averages three grid positions, since one layout can be lucky.
 */
export function blockSeams(c, pixels, blocks = 10) {
  if (c.w !== c.h) return null
  const n = c.w
  const lum = pixels.map((p) => (p ? 0.299 * rgb(p)[0] + 0.587 * rgb(p)[1] + 0.114 * rgb(p)[2] : 0))
  let ratios = 0
  for (const [x0, z0] of [[40, -70], [7, 123], [-300, 55]]) {
    const size = blocks * n
    const L = new Float32Array(size * size)
    for (let bz = 0; bz < blocks; bz++) {
      for (let bx = 0; bx < blocks; bx++) {
        const turn = blockTurn(x0 + bx, z0 + bz)
        for (let j = 0; j < n; j++) {
          for (let i = 0; i < n; i++) {
            const [u, v] = turnedUV((i + 0.5) / n, (j + 0.5) / n, turn)
            L[(bz * n + j) * size + bx * n + i] = lum[Math.min(n - 1, Math.floor(v * n)) * n + Math.min(n - 1, Math.floor(u * n))]
          }
        }
      }
    }
    let edge = 0, edgeN = 0, inner = 0, innerN = 0
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (x < size - 1) { const d = Math.abs(L[y * size + x] - L[y * size + x + 1]); if (x % n === n - 1) { edge += d; edgeN++ } else { inner += d; innerN++ } }
        if (y < size - 1) { const d = Math.abs(L[y * size + x] - L[(y + 1) * size + x]); if (y % n === n - 1) { edge += d; edgeN++ } else { inner += d; innerN++ } }
      }
    }
    ratios += edge / (edgeN || 1) / ((inner / (innerN || 1)) || 1)
  }
  return { ratio: ratios / 3 }
}

/** Likely mistakes, as { text, x?, y? }. Advice, not rules. */
export function checks(c, pixels, kit) {
  const found = []
  const used = [...new Set(pixels.filter(Boolean))]
  if (!used.length) return found
  const strays = []
  const bare = []
  for (let y = 0; y < c.h; y++) {
    for (let x = 0; x < c.w; x++) {
      const p = pixels[y * c.w + x]
      if (!p) continue
      let near = 0
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && at(c, pixels, x + a, y + b)) near++
      if (!near) strays.push([x, y])
      const onEdge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !at(c, pixels, x + a, y + b))
      // A kit can turn this off (outlineCheck: false), for styles without a plain outline.
      if (kit.outline && kit.outlineCheck !== false && onEdge && p !== kit.outline) bare.push([x, y])
    }
  }
  for (const [x, y] of strays.slice(0, 5)) found.push({ text: `Stray pixel at ${x},${y}`, x, y })
  if (bare.length) found.push({ text: `${bare.length} edge pixels lack the outline, first at ${bare[0]}`, x: bare[0][0], y: bare[0][1] })
  const allowed = new Set([...kitColors(kit), kit.outline])
  const off = kit.paletteLock === false ? [] : used.filter((color) => !allowed.has(color))
  if (off.length) found.push({ text: `${off.length} color${off.length > 1 ? 's' : ''} outside the kit: ${off.slice(0, 6).join(' ')}` })
  if (kit.tileable) {
    const s = seams(c, pixels)
    if (s.ratio > 1.3) found.push({ text: `Visible seam when tiled: pixels across the wrap-around edge differ ${s.ratio.toFixed(1)}x as much as neighbours inside the tile (worst at ${s.worst.map((w) => `${w.x},${w.y} ${w.label === 'x' ? 'right edge' : 'bottom edge'}`).join('; ')})` })
  }
  if (kit.tileable) {
    const b = blockSeams(c, pixels)
    if (b && kit.turnCheck !== false && b.ratio > 1.08) found.push({ text: `Visible block borders if blocks are turned at random (as Voxel Valley ground blocks are): brightness jumps ${b.ratio.toFixed(2)}x as much across a block border as inside one. Break up large smooth shapes and single bright or dark pixels; fine grain and small pebble-size shapes pass` })
  }
  for (let i = 0; i < used.length; i++) {
    for (let j = i + 1; j < used.length; j++) {
      const [a, b] = [rgb(used[i]), rgb(used[j])]
      if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 18) found.push({ text: `Nearly the same color: ${used[i]} and ${used[j]}` })
    }
  }
  return found.slice(0, 12)
}

export const changed = (a, b) => a.reduce((n, p, i) => n + (p !== b[i] ? 1 : 0), 0)
