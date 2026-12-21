// Horde: the place. A haunted graveyard clearing at night, ringed by dead forest. Everything is drawn once into
// small offscreen canvases (the ground tile, each kind of gravestone, tree, mushroom, ...) and then stamped where
// the layout below says, so the world costs almost nothing per frame.
import { ARENA, WALL } from './game.js'

const TAU = Math.PI * 2
const S = 2 // sprite pixels per world unit

function mk(w, h) {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w * S); c.height = Math.ceil(h * S)
  return c
}
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } }
function sprite(w, h, ay, draw) {
  const c = mk(w, h), g = c.getContext('2d')
  g.scale(S, S)
  draw(g)
  c.w = w; c.h = h; c.ay = ay // ay: where the ground touches, measured down from the top
  return c
}
function soft(g, x, y, rx, ry, a) { g.fillStyle = `rgba(0,0,0,${a})`; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill() }

/** The ground: mossy earth with grass, pebbles and leaves. It tiles, so the edges wrap round. */
export function groundTile() {
  const T = 512, c = document.createElement('canvas')
  c.width = T; c.height = T
  const g = c.getContext('2d'), r = rng(11)
  g.fillStyle = '#0e1511'; g.fillRect(0, 0, T, T)
  const wrap = (x, y, rad, fn) => { for (const ox of [-T, 0, T]) for (const oy of [-T, 0, T]) { const X = x + ox, Y = y + oy; if (X < -rad || Y < -rad || X > T + rad || Y > T + rad) continue; fn(X, Y) } }
  for (let k = 0; k < 50; k++) {
    const x = r() * T, y = r() * T, rad = 40 + r() * 90, warm = r() < 0.35, a = 0.2 + r() * 0.25
    const col = warm ? '40,30,20' : r() < 0.5 ? '24,46,30' : '18,34,36'
    wrap(x, y, rad, (X, Y) => { const gd = g.createRadialGradient(X, Y, 0, X, Y, rad); gd.addColorStop(0, `rgba(${col},${a})`); gd.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gd; g.fillRect(X - rad, Y - rad, rad * 2, rad * 2) })
  }
  g.lineCap = 'round'
  for (let k = 0; k < 800; k++) {
    const x = r() * T, y = r() * T, h = 4 + r() * 8, lean = (r() - 0.5) * 5, lite = r() < 0.4
    g.strokeStyle = lite ? 'rgba(48,78,50,0.5)' : 'rgba(22,38,26,0.7)'; g.lineWidth = 1.1
    wrap(x, y, 14, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.lineTo(X + lean, Y - h); g.moveTo(X + 2, Y); g.lineTo(X + 2 + lean * 0.6, Y - h * 0.7); g.moveTo(X - 2, Y); g.lineTo(X - 2 + lean * 1.2, Y - h * 0.8); g.stroke() })
  }
  for (let k = 0; k < 44; k++) {
    const x = r() * T, y = r() * T, w = 2 + r() * 3.5
    wrap(x, y, 8, (X, Y) => { g.fillStyle = '#242a29'; g.beginPath(); g.ellipse(X, Y, w, w * 0.7, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(120,135,135,0.35)'; g.beginPath(); g.ellipse(X - w * 0.25, Y - w * 0.25, w * 0.5, w * 0.3, 0, 0, TAU); g.fill() })
  }
  for (let k = 0; k < 46; k++) {
    const x = r() * T, y = r() * T, a = r() * TAU, w = 3 + r() * 3, col = r() < 0.5 ? 'rgba(70,48,24,0.4)' : 'rgba(84,66,26,0.34)'
    wrap(x, y, 8, (X, Y) => { g.fillStyle = col; g.beginPath(); g.ellipse(X, Y, w, w * 0.45, a, 0, TAU); g.fill() })
  }
  return c
}

// ---- Things that stand on the ground -----------------------------------------------------------------------------

function gravestone(variant, lean) {
  return sprite(24, 34, 28, (g) => {
    g.translate(12, 28); g.rotate(lean)
    soft(g, 0, 0, 10, 3.2, 0.5)
    g.beginPath()
    if (variant === 0) { g.moveTo(-8, 0); g.lineTo(-8, -14); g.quadraticCurveTo(-8, -24, 0, -24); g.quadraticCurveTo(8, -24, 8, -14); g.lineTo(8, 0) }
    else if (variant === 1) { g.moveTo(-8, 0); g.lineTo(-8, -15); g.lineTo(0, -25); g.lineTo(8, -15); g.lineTo(8, 0) }
    else { g.moveTo(-8, 0); g.lineTo(-8, -17); g.lineTo(-3, -17); g.lineTo(-3, -24); g.lineTo(3, -24); g.lineTo(3, -17); g.lineTo(8, -17); g.lineTo(8, 0) }
    g.closePath()
    const gd = g.createLinearGradient(-8, 0, 8, 0); gd.addColorStop(0, '#59646a'); gd.addColorStop(0.55, '#3a4348'); gd.addColorStop(1, '#222a2e')
    g.fillStyle = gd; g.fill(); g.lineWidth = 1; g.strokeStyle = '#0a0d0e'; g.stroke()
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.1; g.lineCap = 'round'
    g.beginPath(); g.moveTo(0, -17); g.lineTo(0, -8); g.moveTo(-3.5, -13.5); g.lineTo(3.5, -13.5); g.stroke()
    g.fillStyle = 'rgba(46,92,52,0.7)'; g.beginPath(); g.ellipse(-3, -1, 5, 2.4, 0, 0, TAU); g.fill()
    g.fillStyle = 'rgba(46,92,52,0.55)'; g.beginPath(); g.ellipse(5, -16, 2.4, 1.5, 0, 0, TAU); g.fill()
  })
}

function cross(lean) {
  return sprite(24, 36, 30, (g) => {
    g.translate(12, 30); g.rotate(lean)
    soft(g, 0, 0, 9, 3, 0.5)
    const gd = g.createLinearGradient(-3, 0, 3, 0); gd.addColorStop(0, '#5b666b'); gd.addColorStop(1, '#262d31')
    g.fillStyle = gd; g.lineWidth = 1; g.strokeStyle = '#0a0d0e'
    g.beginPath(); g.rect(-2.6, -26, 5.2, 26); g.fill(); g.stroke()
    g.beginPath(); g.rect(-8, -20, 16, 4.6); g.fill(); g.stroke()
    g.fillStyle = 'rgba(46,92,52,0.6)'; g.beginPath(); g.ellipse(0, -1, 4, 1.8, 0, 0, TAU); g.fill()
  })
}

function pillar() {
  return sprite(24, 50, 44, (g) => {
    g.translate(12, 44)
    soft(g, 0, 0, 11, 3.4, 0.5)
    g.beginPath(); g.moveTo(-7, 0); g.lineTo(-7, -30); g.lineTo(-4, -34); g.lineTo(-1, -31); g.lineTo(3, -37); g.lineTo(7, -29); g.lineTo(7, 0); g.closePath()
    const gd = g.createLinearGradient(-7, 0, 7, 0); gd.addColorStop(0, '#586369'); gd.addColorStop(0.5, '#374045'); gd.addColorStop(1, '#1f272b')
    g.fillStyle = gd; g.fill(); g.lineWidth = 1; g.strokeStyle = '#0a0d0e'; g.stroke()
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 0.9
    g.beginPath(); g.moveTo(-7, -10); g.lineTo(7, -10); g.moveTo(-7, -21); g.lineTo(7, -21); g.moveTo(1, -21); g.lineTo(3, -12); g.stroke()
    g.strokeStyle = 'rgba(46,100,56,0.75)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(-2, -12, -5, -22); g.stroke()
  })
}

function deadTree(seed) {
  return sprite(96, 110, 98, (g) => {
    const r = rng(seed)
    g.translate(48, 98)
    soft(g, 0, 0, 20, 5, 0.5)
    const limb = (x, y, a, len, w, d) => {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len
      const cx = (x + x2) / 2 + (r() - 0.5) * len * 0.3, cy = (y + y2) / 2 + (r() - 0.5) * len * 0.3
      g.lineCap = 'round'
      g.strokeStyle = '#120f0c'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke()
      g.strokeStyle = '#2f2820'; g.lineWidth = Math.max(0.5, w * 0.3); g.beginPath(); g.moveTo(x - w * 0.18, y); g.quadraticCurveTo(cx - w * 0.18, cy, x2 - w * 0.1, y2); g.stroke()
      if (d > 0) { const n = d > 2 ? 2 : 2 + (r() < 0.4 ? 1 : 0); for (let k = 0; k < n; k++) limb(x2, y2, a + (k - (n - 1) / 2) * (0.7 + r() * 0.4), len * (0.62 + r() * 0.15), w * 0.62, d - 1) }
    }
    limb(0, 0, -Math.PI / 2 + (r() - 0.5) * 0.25, 30 + r() * 8, 7.5, 3)
    limb(0, -12, -Math.PI / 2 - 0.9, 20, 4.5, 2)
    limb(0, -16, -Math.PI / 2 + 0.9, 20, 4.5, 2)
    g.fillStyle = '#120f0c'; g.beginPath(); g.moveTo(-8, 1); g.quadraticCurveTo(-3, -6, -4, -14); g.lineTo(4, -14); g.quadraticCurveTo(3, -6, 8, 1); g.closePath(); g.fill()
  })
}

function mushrooms(seed) {
  return sprite(34, 26, 20, (g) => {
    const r = rng(seed)
    g.translate(17, 20)
    const gl = g.createRadialGradient(0, -4, 0, 0, -4, 16); gl.addColorStop(0, 'rgba(60,230,190,0.32)'); gl.addColorStop(1, 'rgba(60,230,190,0)')
    g.fillStyle = gl; g.fillRect(-17, -20, 34, 30)
    for (let k = 0; k < 3; k++) {
      const x = (k - 1) * 8 + (r() - 0.5) * 3, h = 7 + r() * 6, w = 4.2 + r() * 2.4
      g.fillStyle = '#c9d4c2'; g.fillRect(x - 0.9, -h, 1.8, h)
      const gd = g.createLinearGradient(0, -h - w, 0, -h + 1); gd.addColorStop(0, '#6af5d0'); gd.addColorStop(1, '#1d8f78')
      g.fillStyle = gd; g.beginPath(); g.ellipse(x, -h, w, w * 0.62, 0, Math.PI, TAU); g.closePath(); g.fill()
      g.lineWidth = 0.8; g.strokeStyle = '#06201a'; g.stroke()
      g.fillStyle = 'rgba(230,255,246,0.8)'; g.beginPath(); g.arc(x - w * 0.3, -h - w * 0.25, 0.9, 0, TAU); g.arc(x + w * 0.35, -h - w * 0.15, 0.7, 0, TAU); g.fill()
    }
  })
}

function candle() {
  return sprite(14, 22, 20, (g) => {
    g.translate(7, 20)
    soft(g, 0, 0, 5, 1.8, 0.45)
    g.fillStyle = '#d9cfae'; g.fillRect(-2.2, -9, 4.4, 9); g.strokeStyle = '#0d0a06'; g.lineWidth = 0.8; g.strokeRect(-2.2, -9, 4.4, 9)
    g.fillStyle = '#fff0b0'; g.beginPath(); g.moveTo(0, -17); g.quadraticCurveTo(2.6, -12.5, 0, -9.6); g.quadraticCurveTo(-2.6, -12.5, 0, -17); g.fill()
    g.fillStyle = '#ff9a30'; g.beginPath(); g.moveTo(0, -14.5); g.quadraticCurveTo(1.2, -12.5, 0, -10.6); g.quadraticCurveTo(-1.2, -12.5, 0, -14.5); g.fill()
  })
}

function bones(seed) {
  return sprite(30, 16, 12, (g) => {
    const r = rng(seed)
    g.translate(15, 11)
    soft(g, 0, 1, 12, 3, 0.4)
    g.lineCap = 'round'
    g.strokeStyle = '#0c0a08'; g.lineWidth = 3.6; g.beginPath(); g.moveTo(-10, 2); g.lineTo(9, -1); g.moveTo(-6, -2); g.lineTo(8, 3); g.stroke()
    g.strokeStyle = '#b9b09a'; g.lineWidth = 2; g.stroke()
    g.fillStyle = '#b9b09a'; g.lineWidth = 1; g.strokeStyle = '#0c0a08'
    g.beginPath(); g.ellipse(-3 + r() * 4, -3, 4.6, 4, 0, 0, TAU); g.fill(); g.stroke()
    g.fillStyle = '#0c0a08'; g.beginPath(); g.arc(-4.8 + r() * 4, -3.4, 1.1, 0, TAU); g.arc(-1.4 + r() * 4, -3.4, 1.1, 0, TAU); g.fill()
  })
}

function rock(seed) {
  return sprite(26, 18, 15, (g) => {
    const r = rng(seed)
    g.translate(13, 15)
    soft(g, 0, 0, 11, 3, 0.45)
    g.beginPath(); g.moveTo(-10, 0)
    for (let k = 0; k < 6; k++) g.lineTo(-10 + k * 3.8 + r() * 2, -4 - r() * 6 - (k === 2 || k === 3 ? 3 : 0))
    g.lineTo(10, 0); g.closePath()
    const gd = g.createLinearGradient(0, -12, 0, 0); gd.addColorStop(0, '#4a5559'); gd.addColorStop(1, '#222a2d')
    g.fillStyle = gd; g.fill(); g.lineWidth = 1; g.strokeStyle = '#0a0d0e'; g.stroke()
    g.fillStyle = 'rgba(46,92,52,0.55)'; g.beginPath(); g.ellipse(-3, -1, 5, 1.6, 0, 0, TAU); g.fill()
  })
}

/** A clump of dark forest canopy for the border wall. */
function crown(seed) {
  return sprite(96, 96, 56, (g) => {
    const r = rng(seed)
    g.translate(48, 56)
    const blobs = []
    for (let k = 0; k < 9; k++) blobs.push([(r() - 0.5) * 50, (r() - 0.5) * 34 - 4, 16 + r() * 14])
    blobs.sort((a, b) => a[1] - b[1])
    for (const [x, y, rad] of blobs) {
      const gd = g.createRadialGradient(x - rad * 0.3, y - rad * 0.4, rad * 0.1, x, y, rad)
      gd.addColorStop(0, '#16301f'); gd.addColorStop(0.55, '#0a1a10'); gd.addColorStop(1, '#040a06')
      g.fillStyle = gd; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill()
      g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1.2; g.stroke()
    }
  })
}

/** All the sprites, and the layout of the graveyard. */
export function buildScenery() {
  const A = {
    stones: [gravestone(0, -0.06), gravestone(1, 0.07), gravestone(2, -0.1), gravestone(0, 0.12), gravestone(1, -0.04)],
    crosses: [cross(0.05), cross(-0.12)],
    trees: [deadTree(5), deadTree(23), deadTree(77)],
    mush: [mushrooms(3), mushrooms(9)],
    candle: candle(), bones: [bones(2), bones(8)], rocks: [rock(4), rock(12)], pillar: pillar(),
    crowns: [crown(1), crown(7), crown(13)],
  }
  const r = rng(1234)
  const mid = ARENA / 2
  const items = [], lit = []
  const lo = WALL + 60, hi = ARENA - WALL - 60
  const clear = (x, y, rad) => Math.hypot(x - mid, y - mid) > rad
  const add = (sp, x, y, flip = false, sc = 1) => items.push({ sp, x, y, flip, sc })
  const plots = []
  for (let k = 0, tries = 0; k < 18 && tries < 400; tries++) {
    const x = lo + r() * (hi - lo), y = lo + r() * (hi - lo)
    if (!clear(x, y, 230) || plots.some((p) => Math.hypot(p.x - x, p.y - y) < 260)) continue
    plots.push({ x, y }); k++
  }
  for (const p of plots) {
    const cols = 3 + ((r() * 3) | 0), rows = 2 + ((r() * 2) | 0)
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if (r() < 0.18) continue
      const x = p.x + (i - (cols - 1) / 2) * 36 + (r() - 0.5) * 8, y = p.y + (j - (rows - 1) / 2) * 34 + (r() - 0.5) * 8
      if (r() < 0.22) add(A.crosses[(r() * 2) | 0], x, y, r() < 0.5)
      else add(A.stones[(r() * 5) | 0], x, y, r() < 0.5)
    }
    for (let q = 0; q < 2; q++) { const x = p.x + (r() - 0.5) * cols * 36, y = p.y + rows * 18 + 6; add(A.candle, x, y); lit.push({ x, y: y - 13 }) }
    if (r() < 0.5) add(A.pillar, p.x + (r() < 0.5 ? -1 : 1) * (cols * 20 + 14), p.y)
  }
  const scatter = (n, fn, rad) => { for (let k = 0, t = 0; k < n && t < n * 8; t++) { const x = lo + r() * (hi - lo), y = lo + r() * (hi - lo); if (!clear(x, y, rad)) continue; fn(x, y); k++ } }
  scatter(46, (x, y) => add(A.trees[(r() * 3) | 0], x, y, r() < 0.5, 0.85 + r() * 0.5), 200)
  scatter(44, (x, y) => add(A.mush[(r() * 2) | 0], x, y, r() < 0.5, 0.9 + r() * 0.4), 150)
  scatter(40, (x, y) => add(A.rocks[(r() * 2) | 0], x, y, r() < 0.5, 0.8 + r() * 0.7), 130)
  scatter(26, (x, y) => add(A.bones[(r() * 2) | 0], x, y, r() < 0.5), 130)
  scatter(14, (x, y) => add(A.pillar, x, y, r() < 0.5, 0.9 + r() * 0.3), 200)
  items.sort((a, b) => a.y - b.y)
  // The forest wall: two staggered rows of dark canopy along each edge, drawn over the top of everything.
  const wall = []
  for (let side = 0; side < 4; side++) {
    for (let row = 0; row < 2; row++) {
      for (let t = -20; t < ARENA + 20; t += 30 + r() * 8) {
        const depth = row === 0 ? WALL * 0.2 + r() * 10 : WALL * 0.78 + r() * 12
        const sc = 0.78 + r() * 0.45
        const sp = A.crowns[(r() * 3) | 0]
        let x, y
        if (side === 0) { x = t; y = depth } else if (side === 1) { x = t; y = ARENA - depth } else if (side === 2) { x = depth; y = t } else { x = ARENA - depth; y = t }
        wall.push({ sp, x, y, flip: r() < 0.5, sc, row })
      }
    }
  }
  wall.sort((a, b) => (a.row - b.row) || (a.y - b.y))
  return { items, lit, wall }
}

/** Paths of beaten earth across the clearing. */
export function buildPaths() {
  const a = new Path2D(), b = new Path2D()
  const m = ARENA / 2
  a.moveTo(WALL, 380); a.bezierCurveTo(500, 900, 800, 700, m, m); a.bezierCurveTo(1500, 1500, 1700, 1300, ARENA - WALL, 1840)
  b.moveTo(1760, WALL); b.bezierCurveTo(1500, 700, 1300, 900, m, m); b.bezierCurveTo(900, 1400, 700, 1500, 420, ARENA - WALL)
  return [a, b]
}
