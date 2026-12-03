// Map painter used by build.mjs. Coordinates are cells, x right, y down, rectangles inclusive.
export const WALLS = '#BMTRWKN'
const FLOORS = '.,*'

export function makeMap(name, w, h, base = '#') {
  const g = Array.from({ length: h }, () => Array(w).fill(base))
  const chk = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) throw new Error(`${name}: ${x},${y} outside ${w}x${h}`)
  }
  const m = {
    name, w, h, g,
    get(x, y) { chk(x, y); return g[y][x] },
    set(x, y, ch) { chk(x, y); g[y][x] = ch; return m },
    fill(x0, y0, x1, y1, ch) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m.set(x, y, ch)
      return m
    },
    carve(x0, y0, x1, y1, ch = '.') { return m.fill(x0, y0, x1, y1, ch) },
    // Retextures wall cells (only) inside the rectangle.
    tex(x0, y0, x1, y1, ch) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (x >= 0 && y >= 0 && x < w && y < h && WALLS.includes(g[y][x])) g[y][x] = ch
      }
      return m
    },
    // A room: floor inside the rectangle, its surrounding walls retextured.
    room(x0, y0, x1, y1, wall, floor = '.') {
      m.carve(x0, y0, x1, y1, floor)
      return m.tex(x0 - 1, y0 - 1, x1 + 1, y1 + 1, wall)
    },
    // Places a thing; it must go on plain floor.
    thing(x, y, ch) {
      chk(x, y)
      if (!FLOORS.includes(g[y][x])) throw new Error(`${name}: thing "${ch}" at ${x},${y} would replace "${g[y][x]}"`)
      g[y][x] = ch
      return m
    },
    things(list) { for (const [x, y, ch] of list) m.thing(x, y, ch); return m },
    // Stamps rows of text; spaces leave cells as they are.
    stamp(x, y, lines) {
      lines.forEach((line, dy) => {
        for (let dx = 0; dx < line.length; dx++) if (line[dx] !== ' ') m.set(x + dx, y + dy, line[dx])
      })
      return m
    },
    rows() { return g.map((r) => r.join('')) },
  }
  return m
}
