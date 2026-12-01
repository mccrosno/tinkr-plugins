// Infernal: an original DOOM-style raycasting shooter in a Tinkr panel.
// Every texture, sprite and sound is generated in code; no assets from any existing game.

const ICON = 'M12 2v5M12 17v5M2 12h5M17 12h5M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z'

const CSS = `
.infernal-root { flex: 1; min-width: 0; min-height: 0; position: relative; overflow: hidden; background: #000; }
.infernal-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block;
  object-fit: contain; image-rendering: pixelated; outline: none; cursor: crosshair; }
`

// Map legend: # stone, B brick, M metal, D door, X exit switch, . floor, P start,
// g cultist, f fiend, h health, a bullets, s shells, S shotgun.
const MAP = [
  '################################',
  '#.a....#######B.....a..........B',
  '#......#######B.........g......B',
  '#......D......D...B...B...B..g.B',
  '#.P....#######B.h..............B',
  '#......#######B...........g....B',
  '#......#######B...B...B...B.a..B',
  '###D##########B....g...........B',
  '#......#######B................B',
  '#..S...###############D#########',
  '#....g.#' + '......f................' + 'M',
  '#......#' + '.s.....................' + 'M',
  '#......D' + '.........f.............' + 'M',
  '#...h..#' + '....M.....M.....M......' + 'M',
  '#.s....#' + '...g...................' + 'M',
  '########' + '............f..........' + 'M',
  '########' + '.....h.......a.........' + 'M',
  '########' + '.....g...........' + 'MMMMMM' + 'M',
  '########' + '....M.....M......' + 'M' + '.....' + 'M',
  '########' + '......f..........' + 'M' + '.....' + 'M',
  '########' + '.................' + 'D' + '.....' + 'X',
  '########' + '..h........g.....' + 'M' + '.....' + 'M',
  '########' + '.................' + 'M' + '..h..' + 'M',
  '################################',
]
const WALL_CHARS = '#BMDX'
const DOOR = 4
const EXIT = 5

const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ShiftRight', 'Space', 'Digit1', 'Digit2', 'Enter',
])

/** @param {import('../tinkr-api').TinkrApi} api */
export function activate(api) {
  api.styles.add(CSS)
  api.panels.register({
    id: 'panel',
    title: 'Infernal',
    location: 'center',
    icon: ICON,
    mount: (el, ctx) => mountGame(api, el, ctx),
  })
  api.commands.register({
    id: 'open',
    title: 'Infernal: open',
    keybinding: 'Ctrl+Alt+D',
    run: () => api.layout.show('infernal.panel'),
  })
}

// ---------------------------------------------------------------------------
// Pixel helpers

const rgb = (r, g, b) => (0xff000000 | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const rand = (a, b) => a + Math.random() * (b - a)

function shade(c, l) {
  const r = ((c & 255) * l) >> 8
  const g = (((c >> 8) & 255) * l) >> 8
  const b = (((c >> 16) & 255) * l) >> 8
  return 0xff000000 | (b << 16) | (g << 8) | r
}

function hash(x, y, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967295
}

function makeTex(fn) {
  const t = new Uint32Array(64 * 64)
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const [r, g, b] = fn(x, y)
      t[y * 64 + x] = rgb(clamp(r | 0, 0, 255), clamp(g | 0, 0, 255), clamp(b | 0, 0, 255))
    }
  }
  return t
}

function buildTextures() {
  const stone = makeTex((x, y) => {
    const row = y >> 4
    const off = (row & 1) * 16
    const bx = ((x + off) & 63) >> 5
    const mortar = (y & 15) === 0 || ((x + off) & 31) === 0
    if (mortar) return [38, 36, 34]
    const v = 105 * (0.75 + 0.35 * hash(bx, row, 1)) * (0.82 + 0.3 * hash(x, y, 2))
    return [v, v * 0.97, v * 0.9]
  })
  const brick = makeTex((x, y) => {
    const row = y >> 3
    const off = (row & 1) * 8
    const bx = ((x + off) & 63) >> 4
    const mortar = (y & 7) === 0 || ((x + off) & 15) === 0
    if (mortar) return [72, 64, 58]
    const k = (0.75 + 0.35 * hash(bx, row, 3)) * (0.85 + 0.25 * hash(x, y, 4))
    return [140 * k, 50 * k, 34 * k]
  })
  const metal = makeTex((x, y) => {
    const sx = x & 31
    const sy = y & 31
    if (sx === 0 || sy === 0) return [34, 37, 41]
    if (sx === 1 || sy === 1) return [130, 136, 145]
    if ((sx === 4 || sx === 27) && (sy === 4 || sy === 27)) return [170, 175, 185]
    const n = 0.9 + 0.15 * hash(x, y, 5)
    const scratch = hash(x - y, 0, 6) > 0.96 ? 18 : 0
    return [88 * n + scratch, 94 * n + scratch, 103 * n + scratch]
  })
  const door = makeTex((x, y) => {
    if (x < 3 || x > 60 || y < 3 || y > 60) return [45, 46, 50]
    if (y >= 26 && y <= 37) return ((x + y) >> 3) & 1 ? [205, 170, 30] : [28, 28, 28]
    const groove = (x & 7) === 0 ? 0.6 : 1
    const n = (0.9 + 0.12 * hash(x, y, 7)) * groove
    return [76 * n, 78 * n, 86 * n]
  })
  const exit = makeTex((x, y) => {
    if (x >= 14 && x <= 49 && y >= 10 && y <= 28) {
      if (x === 14 || x === 49 || y === 10 || y === 28) return [20, 20, 20]
      const scan = y & 1 ? 0.75 : 1
      return [20 * scan, 190 * scan, 70 * scan]
    }
    if (x >= 24 && x <= 39 && y >= 36 && y <= 54) {
      const dx = x - 31.5
      const dy = y - 45
      if (dx * dx + dy * dy < 20) return [220, 30, 20]
      return [60, 62, 66]
    }
    const n = 0.9 + 0.12 * hash(x, y, 8)
    return [95 * n, 100 * n, 108 * n]
  })
  const floor = makeTex((x, y) => {
    if ((x & 31) === 0 || (y & 31) === 0) return [34, 30, 26]
    const n = 0.8 + 0.3 * hash(x, y, 9)
    const stain = hash(x >> 3, y >> 3, 10) > 0.85 ? 0.75 : 1
    return [74 * n * stain, 63 * n * stain, 50 * n * stain]
  })
  const ceiling = makeTex((x, y) => {
    if (x >= 24 && x <= 39 && y >= 24 && y <= 39) {
      if (x === 24 || x === 39 || y === 24 || y === 39) return [70, 70, 72]
      return [215, 210, 175]
    }
    if ((x & 15) === 0 || (y & 15) === 0) return [30, 30, 34]
    const n = 0.85 + 0.2 * hash(x, y, 11)
    return [52 * n, 52 * n, 58 * n]
  })
  return { walls: [null, stone, brick, metal, door, exit], floor, ceiling }
}

// ---------------------------------------------------------------------------
// Sprites, drawn with canvas shapes into 64x64 images

function makeSprite(draw) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  draw(g)
  return new Uint32Array(g.getImageData(0, 0, 64, 64).data.buffer)
}

function ell(g, x, y, rx, ry, col) {
  g.fillStyle = col
  g.beginPath()
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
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

function star(g, x, y, outer, inner, col) {
  const pts = []
  for (let i = 0; i < 16; i++) {
    const r = i & 1 ? inner : outer
    const a = (i / 16) * Math.PI * 2
    pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r)
  }
  poly(g, col, ...pts)
}

function fireGlow(g, x, y, r) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, '#fff8c8')
  grad.addColorStop(0.4, '#ffb020')
  grad.addColorStop(0.8, 'rgba(255,70,0,0.95)')
  grad.addColorStop(1, 'rgba(255,0,0,0)')
  g.fillStyle = grad
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
}

// A hooded cultist with a rifle.
function drawCultist(frame) {
  return makeSprite((g) => {
    const pain = frame === 'pain'
    const robe = pain ? '#8a6450' : '#4d3b2c'
    const robeDark = pain ? '#6d4c3c' : '#33271d'
    const step = frame === 'walk1' ? 3 : 0
    g.fillStyle = '#262626'
    g.fillRect(25 - step, 50, 6, 14)
    g.fillRect(33 + step, 50, 6, 14)
    g.fillStyle = '#141414'
    g.fillRect(24 - step, 61, 8, 3)
    g.fillRect(32 + step, 61, 8, 3)
    poly(g, robe, 21, 22, 43, 22, 46, 54, 18, 54)
    poly(g, robeDark, 30, 24, 34, 24, 36, 54, 28, 54)
    g.fillStyle = '#1a1a1a'
    g.fillRect(19, 40, 26, 3)
    poly(g, robe, 21, 24, 26, 24, 31, 36, 25, 38)
    poly(g, robe, 43, 24, 38, 24, 35, 36, 41, 38)
    g.fillStyle = '#2c2f33'
    g.fillRect(28, 31, 10, 8)
    g.fillStyle = '#5a5f66'
    g.fillRect(28, 31, 10, 2)
    ell(g, 33, 35, 2, 2, '#050505')
    ell(g, 32, 15, 9, 10, robeDark)
    ell(g, 32, 17, 6, 6.5, '#0d0908')
    g.fillStyle = pain ? '#ffffff' : '#ff4020'
    g.fillRect(28, 16, 3, 2)
    g.fillRect(33, 16, 3, 2)
    if (frame === 'fire') {
      star(g, 33, 35, 11, 4, '#ffb020')
      star(g, 33, 35, 6, 2.5, '#fff6c0')
    }
  })
}

function drawCultistDead() {
  return makeSprite((g) => {
    ell(g, 32, 60, 24, 4, '#5a0c08')
    poly(g, '#4d3b2c', 12, 57, 48, 55, 51, 62, 13, 63)
    ell(g, 50, 58, 6, 4, '#33271d')
    ell(g, 51, 58, 3, 2, '#0d0908')
    g.fillStyle = '#262626'
    g.fillRect(6, 59, 8, 3)
  })
}

// A horned fiend that throws fire.
function drawFiend(frame) {
  return makeSprite((g) => {
    const pain = frame === 'pain'
    const skin = pain ? '#e0907a' : '#a8462c'
    const dark = pain ? '#b0604c' : '#5e2416'
    const belly = pain ? '#f0b090' : '#c9774f'
    const bone = '#e8dcc0'
    const step = frame === 'walk1' ? 3 : 0
    poly(g, dark, 22 - step, 44, 30 - step, 44, 29 - step, 62, 21 - step, 62)
    poly(g, dark, 34 + step, 44, 42 + step, 44, 43 + step, 62, 35 + step, 62)
    poly(g, bone, 19 - step, 64, 22 - step, 60, 24 - step, 64)
    poly(g, bone, 40 + step, 64, 42 + step, 60, 45 + step, 64)
    ell(g, 32, 36, 14, 12, skin)
    ell(g, 32, 39, 8, 8, belly)
    poly(g, bone, 18, 28, 13, 19, 23, 26)
    poly(g, bone, 46, 28, 51, 19, 41, 26)
    if (frame === 'attack') {
      poly(g, skin, 19, 31, 25, 28, 23, 8, 17, 10)
      poly(g, skin, 45, 31, 39, 28, 41, 8, 47, 10)
    } else {
      const sw = frame === 'walk1' ? -3 : 3
      poly(g, skin, 19, 28, 25, 32, 18 + sw, 50, 12 + sw, 48)
      poly(g, skin, 45, 28, 39, 32, 46 - sw, 50, 52 - sw, 48)
      poly(g, bone, 11 + sw, 48, 13 + sw, 54, 16 + sw, 49)
      poly(g, bone, 53 - sw, 48, 51 - sw, 54, 48 - sw, 49)
    }
    ell(g, 32, 19, 9, 8, skin)
    poly(g, bone, 25, 14, 18, 1, 29, 11)
    poly(g, bone, 39, 14, 46, 1, 35, 11)
    g.fillStyle = pain ? '#ffffff' : '#ffe040'
    g.fillRect(27, 17, 3, 2)
    g.fillRect(34, 17, 3, 2)
    g.fillStyle = '#200805'
    g.fillRect(28, 22, 8, 3)
    g.fillStyle = '#fff'
    for (const tx of [29, 31, 33, 35]) g.fillRect(tx, 22, 1, 1)
    if (frame === 'attack') fireGlow(g, 32, 7, 8)
  })
}

function drawFiendDead() {
  return makeSprite((g) => {
    ell(g, 32, 60, 26, 4, '#4a0805')
    ell(g, 30, 58, 16, 5, '#7a3220')
    ell(g, 44, 57, 6, 4, '#a8462c')
    poly(g, '#e8dcc0', 46, 55, 54, 48, 49, 57)
  })
}

function buildSprites() {
  return {
    cultist: drawCultist('walk0'),
    cultistWalk: drawCultist('walk1'),
    cultistFire: drawCultist('fire'),
    cultistPain: drawCultist('pain'),
    cultistDead: drawCultistDead(),
    fiend: drawFiend('walk0'),
    fiendWalk: drawFiend('walk1'),
    fiendAttack: drawFiend('attack'),
    fiendPain: drawFiend('pain'),
    fiendDead: drawFiendDead(),
    fireball0: makeSprite((g) => fireGlow(g, 32, 32, 30)),
    fireball1: makeSprite((g) => fireGlow(g, 33, 31, 26)),
    health: makeSprite((g) => {
      ell(g, 32, 48, 15, 15, '#2a5bd7')
      ell(g, 27, 44, 4, 6, '#8fb4ff')
      g.fillStyle = '#2a5bd7'
      g.fillRect(28, 24, 8, 12)
      g.fillStyle = '#8a5a2b'
      g.fillRect(27, 19, 10, 6)
    }),
    bullets: makeSprite((g) => {
      g.fillStyle = '#5d6b2e'
      g.fillRect(14, 42, 36, 22)
      g.fillStyle = '#7b8b40'
      g.fillRect(14, 42, 36, 4)
      for (let i = 0; i < 6; i++) {
        g.fillStyle = '#d4a73a'
        g.fillRect(17 + i * 5, 32, 3, 10)
        g.fillStyle = '#b07a30'
        g.fillRect(17 + i * 5, 30, 3, 3)
      }
    }),
    shells: makeSprite((g) => {
      g.fillStyle = '#7d1717'
      g.fillRect(14, 46, 36, 18)
      g.fillStyle = '#a02525'
      g.fillRect(14, 46, 36, 3)
      for (let i = 0; i < 4; i++) {
        g.fillStyle = '#c42a2a'
        g.fillRect(17 + i * 8, 30, 6, 14)
        g.fillStyle = '#d4a73a'
        g.fillRect(17 + i * 8, 41, 6, 4)
      }
    }),
    shotgun: makeSprite((g) => {
      poly(g, '#6b4325', 4, 52, 20, 50, 22, 58, 6, 62)
      g.fillStyle = '#2a2c30'
      g.fillRect(20, 50, 40, 4)
      g.fillStyle = '#6b4325'
      g.fillRect(34, 54, 14, 4)
      g.fillStyle = '#4a4d52'
      g.fillRect(20, 50, 40, 1)
    }),
  }
}

// ---------------------------------------------------------------------------
// The game

function mountGame(api, el, panelCtx) {
  const root = document.createElement('div')
  root.className = 'infernal-root'
  const canvas = document.createElement('canvas')
  canvas.className = 'infernal-canvas'
  canvas.tabIndex = 0
  root.append(canvas)
  el.append(root)
  const g = canvas.getContext('2d')

  const TEX = buildTextures()
  const SPR = buildSprites()

  const H = 200
  const HUD = 28
  const VH = H - HUD
  const HZ = VH >> 1
  let W = 0
  let S = 1
  let planeLen = 1
  let img = null
  let buf = null
  let zbuf = null

  function resize(w, h) {
    if (!w || !h) return
    const nw = clamp(Math.round((H * w) / h), 160, 480)
    if (nw === W) return
    W = nw
    canvas.width = W
    canvas.height = H
    img = g.createImageData(W, H)
    buf = new Uint32Array(img.data.buffer)
    zbuf = new Float32Array(W)
    S = Math.min(W / (2 * 0.62), VH * 1.05)
    planeLen = W / (2 * S)
    draw()
  }

  let reduced = api.app.reducedMotion()
  const reducedSub = api.app.onDidChangeReducedMotion(() => (reduced = api.app.reducedMotion()))

  // --- Sound, synthesized with Web Audio ---------------------------------
  let ac = null
  let master = null
  let noiseBuf = null
  function audio() {
    if (!api.settings.get('sound')) return null
    if (!ac) {
      try {
        ac = new AudioContext()
      } catch {
        return null
      }
      master = ac.createGain()
      master.connect(ac.destination)
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
      const d = noiseBuf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (ac.state === 'suspended') ac.resume()
    master.gain.value = clamp(api.settings.get('volume'), 0, 100) / 100
    return ac
  }
  function noise(dur, freq, gain) {
    const a = audio()
    if (!a || gain <= 0) return
    const t = a.currentTime
    const src = a.createBufferSource()
    src.buffer = noiseBuf
    const f = a.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = freq
    const v = a.createGain()
    v.gain.setValueAtTime(gain, t)
    v.gain.exponentialRampToValueAtTime(0.001, t + dur)
    src.connect(f).connect(v).connect(master)
    src.start(t, Math.random() * 0.5)
    src.stop(t + dur)
  }
  function tone(type, f0, f1, dur, gain) {
    const a = audio()
    if (!a || gain <= 0) return
    const t = a.currentTime
    const o = a.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f0, t)
    o.frequency.exponentialRampToValueAtTime(f1, t + dur)
    const v = a.createGain()
    v.gain.setValueAtTime(gain, t)
    v.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.connect(v).connect(master)
    o.start(t)
    o.stop(t + dur)
  }
  function sfx(name, dist = 0) {
    const k = clamp(1 - dist / 22, 0, 1)
    switch (name) {
      case 'pistol': noise(0.18, 2600, 0.6); tone('square', 220, 60, 0.08, 0.15); break
      case 'shotgun': noise(0.4, 1300, 0.9); tone('square', 130, 40, 0.18, 0.3); break
      case 'empty': tone('square', 900, 880, 0.03, 0.1); break
      case 'hurt': tone('sawtooth', 240, 70, 0.28, 0.28); break
      case 'enemyShot': noise(0.16, 2000, 0.45 * k); break
      case 'cultistPain': tone('sawtooth', 320, 140, 0.18, 0.25 * k); break
      case 'cultistDeath': tone('sawtooth', 280, 50, 0.55, 0.3 * k); break
      case 'fiendWake': tone('sawtooth', 110, 55, 0.6, 0.35 * k); noise(0.6, 400, 0.25 * k); break
      case 'cultistWake': tone('square', 180, 120, 0.25, 0.2 * k); break
      case 'fiendPain': tone('sawtooth', 160, 90, 0.2, 0.3 * k); break
      case 'fiendDeath': tone('sawtooth', 140, 35, 0.8, 0.35 * k); noise(0.8, 500, 0.3 * k); break
      case 'fireball': noise(0.45, 900, 0.35 * k); tone('sawtooth', 200, 600, 0.3, 0.12 * k); break
      case 'boom': noise(0.5, 600, 0.5 * k); break
      case 'claw': noise(0.12, 3000, 0.4); break
      case 'pickup': tone('square', 600, 1200, 0.12, 0.15); break
      case 'weapon': tone('square', 300, 900, 0.25, 0.18); break
      case 'door': noise(0.7, 280, 0.45); tone('triangle', 70, 50, 0.7, 0.2); break
      case 'win': tone('square', 400, 800, 0.5, 0.18); break
    }
  }

  // --- Game state ---------------------------------------------------------
  function enemy(kind, x, y) {
    return {
      kind, x: x + 0.5, y: y + 0.5, enemy: true,
      hp: kind === 'cultist' ? 20 : 60,
      scale: kind === 'cultist' ? 0.8 : 0.95, z: 0,
      state: 'idle', t: 0, cool: rand(0.6, 1.6), walk: 0,
      awake: false, sees: false, losT: Math.random() * 0.3, fireAt: 0, fired: false,
    }
  }

  function newGame() {
    const mh = MAP.length
    const mw = Math.max(...MAP.map((r) => r.length))
    const grid = new Uint8Array(mw * mh)
    const ents = []
    let start = { x: 1.5, y: 1.5 }
    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        let ch = MAP[y][x] ?? '#'
        const edge = x === 0 || y === 0 || x === mw - 1 || y === mh - 1
        if (edge && !WALL_CHARS.includes(ch)) ch = '#'
        const i = y * mw + x
        const item = (kind) => ents.push({ kind, x: x + 0.5, y: y + 0.5, item: true, scale: 0.5, z: 0 })
        switch (ch) {
          case '#': grid[i] = 1; break
          case 'B': grid[i] = 2; break
          case 'M': grid[i] = 3; break
          case 'D': grid[i] = DOOR; break
          case 'X': grid[i] = EXIT; break
          case 'P': start = { x: x + 0.5, y: y + 0.5 }; break
          case 'g': ents.push(enemy('cultist', x, y)); break
          case 'f': ents.push(enemy('fiend', x, y)); break
          case 'h': item('health'); break
          case 'a': item('bullets'); break
          case 's': item('shells'); break
          case 'S': item('shotgun'); break
        }
      }
    }
    return {
      mw, mh, grid,
      door: new Float32Array(mw * mh),
      opening: [],
      ents,
      p: { x: start.x, y: start.y, a: 0, hp: 100, bullets: 50, shells: 0, shotgun: false, weapon: 1 },
      state: 'play',
      time: 0,
      kills: 0,
      killsTotal: ents.filter((e) => e.enemy).length,
      items: 0,
      itemsTotal: ents.filter((e) => e.item).length,
      msg: 'Find the exit switch. Press E to open doors.',
      msgT: 4,
      hurt: 0,
      bonus: 0,
      fireCool: 0,
      flash: 0,
      recoil: 0,
      bob: 0,
      moveAmt: 0,
    }
  }

  let G = newGame()
  const keys = Object.create(null)
  let mouseDX = 0
  let mouseHeld = false
  let focused = false

  const tileAt = (x, y) => {
    if (x < 0 || y < 0 || x >= G.mw || y >= G.mh) return 1
    return G.grid[(y | 0) * G.mw + (x | 0)]
  }
  function solidAt(x, y) {
    const t = tileAt(x, y)
    if (t === 0) return false
    if (t === DOOR) return G.door[(y | 0) * G.mw + (x | 0)] < 0.9
    return true
  }
  function los(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0)
    const n = Math.ceil(d / 0.2)
    for (let i = 1; i < n; i++) {
      if (solidAt(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false
    }
    return true
  }
  function blocked(self, x, y, r) {
    if (solidAt(x - r, y - r) || solidAt(x + r, y - r) || solidAt(x - r, y + r) || solidAt(x + r, y + r)) return true
    // Bodies only block movement that brings two of them closer, so nothing gets stuck.
    const bodies = self === G.p ? G.ents : [G.p, ...G.ents]
    for (const b of bodies) {
      if (b === self || (b.enemy && b.state === 'dead') || (!b.enemy && b !== G.p)) continue
      const near = r + 0.3
      const dNew = Math.hypot(x - b.x, y - b.y)
      if (dNew < near && dNew < Math.hypot(self.x - b.x, self.y - b.y)) return true
    }
    return false
  }
  function move(o, nx, ny, r) {
    if (!blocked(o, nx, o.y, r)) o.x = nx
    if (!blocked(o, o.x, ny, r)) o.y = ny
  }

  function message(text) {
    G.msg = text
    G.msgT = 2.5
  }

  function hurtPlayer(dmg) {
    if (G.state !== 'play') return
    G.p.hp = Math.max(0, G.p.hp - Math.round(dmg))
    G.hurt = Math.min(1, G.hurt + 0.5)
    sfx('hurt')
    if (G.p.hp <= 0) {
      G.state = 'dead'
      if (document.pointerLockElement === canvas) document.exitPointerLock()
    }
  }

  function hurtEnemy(e, dmg) {
    e.hp -= dmg
    e.awake = true
    const d = Math.hypot(e.x - G.p.x, e.y - G.p.y)
    if (e.hp <= 0) {
      e.state = 'dead'
      G.kills++
      sfx(e.kind === 'cultist' ? 'cultistDeath' : 'fiendDeath', d)
    } else if (Math.random() < (e.kind === 'cultist' ? 0.7 : 0.35)) {
      e.state = 'pain'
      e.t = 0.25
      sfx(e.kind === 'cultist' ? 'cultistPain' : 'fiendPain', d)
    }
  }

  function camera() {
    const dirX = Math.cos(G.p.a)
    const dirY = Math.sin(G.p.a)
    return { dirX, dirY, plX: -dirY * planeLen, plY: dirX * planeLen }
  }

  // Finds the nearest living enemy under screen column `col`, in front of the wall there.
  function hitscan(col, dmg) {
    const c = clamp(col | 0, 0, W - 1)
    const { dirX, dirY } = camera()
    let best = null
    let bestD = zbuf[c]
    for (const e of G.ents) {
      if (!e.enemy || e.state === 'dead') continue
      const rx = e.x - G.p.x
      const ry = e.y - G.p.y
      const tY = dirX * rx + dirY * ry
      if (tY < 0.2 || tY >= bestD) continue
      const tX = (dirX * ry - dirY * rx) / planeLen
      const sx = (W / 2) * (1 + tX / tY)
      const size = (e.scale * S) / tY
      if (Math.abs(c - sx) < size * 0.24) {
        best = e
        bestD = tY
      }
    }
    if (best) hurtEnemy(best, dmg)
  }

  function fire() {
    if (G.fireCool > 0 || G.state !== 'play') return
    const p = G.p
    if (p.weapon === 2 && p.shells <= 0) p.weapon = 1
    if (p.weapon === 1) {
      if (p.bullets <= 0) {
        sfx('empty')
        message('Out of ammo!')
        G.fireCool = 0.35
        return
      }
      p.bullets--
      G.fireCool = 0.38
      sfx('pistol')
      hitscan(W / 2 + rand(-1, 1) * W * 0.012, rand(8, 16))
    } else {
      p.shells--
      G.fireCool = 0.95
      sfx('shotgun')
      for (let i = 0; i < 7; i++) hitscan(W / 2 + rand(-1, 1) * W * 0.07, rand(6, 11))
    }
    G.flash = 0.08
    G.recoil = 1
    // Gunfire wakes anything nearby.
    for (const e of G.ents) {
      if (e.enemy && !e.awake && Math.hypot(e.x - p.x, e.y - p.y) < 9) wake(e)
    }
  }

  function wake(e) {
    e.awake = true
    e.state = 'chase'
    sfx(e.kind === 'cultist' ? 'cultistWake' : 'fiendWake', Math.hypot(e.x - G.p.x, e.y - G.p.y))
  }

  function use() {
    if (G.state !== 'play') return
    const p = G.p
    const dx = Math.cos(p.a)
    const dy = Math.sin(p.a)
    for (let d = 0.3; d <= 1.6; d += 0.1) {
      const cx = (p.x + dx * d) | 0
      const cy = (p.y + dy * d) | 0
      const i = cy * G.mw + cx
      const t = G.grid[i]
      if (t === 0) continue
      if (t === DOOR) {
        if (G.door[i] >= 0.9) continue
        if (!G.opening.includes(i)) {
          G.opening.push(i)
          sfx('door')
        }
        return
      }
      if (t === EXIT) {
        G.state = 'won'
        sfx('win')
        if (document.pointerLockElement === canvas) document.exitPointerLock()
      }
      return
    }
  }

  function updateEnemy(e, dt) {
    if (e.state === 'dead') return
    const p = G.p
    const dx = p.x - e.x
    const dy = p.y - e.y
    const dist = Math.hypot(dx, dy)
    e.losT -= dt
    if (e.losT <= 0) {
      e.losT = 0.25
      e.sees = dist < 20 && los(e.x, e.y, p.x, p.y)
    }
    if (!e.awake) {
      if (e.sees) wake(e)
      return
    }
    if (e.state === 'pain') {
      e.t -= dt
      if (e.t <= 0) e.state = 'chase'
      return
    }
    if (e.state === 'attack') {
      e.t -= dt
      if (!e.fired && e.t <= e.fireAt) {
        e.fired = true
        if (e.kind === 'cultist') {
          sfx('enemyShot', dist)
          if (los(e.x, e.y, p.x, p.y) && Math.random() < clamp(0.9 - dist * 0.06, 0.2, 0.85)) hurtPlayer(rand(4, 10))
        } else if (dist < 1.5) {
          sfx('claw')
          hurtPlayer(rand(8, 16))
        } else {
          const nx = dx / dist
          const ny = dy / dist
          G.ents.push({ kind: 'fireball', x: e.x + nx * 0.4, y: e.y + ny * 0.4, vx: nx * 6, vy: ny * 6, life: 6, scale: 0.35, z: 0.3 })
          sfx('fireball', dist)
        }
      }
      if (e.t <= 0) e.state = 'chase'
      return
    }
    e.state = 'chase'
    e.cool -= dt
    const range = e.kind === 'cultist' ? 14 : 16
    if (e.sees && e.cool <= 0 && dist < range) {
      e.state = 'attack'
      e.t = 0.6
      e.fireAt = 0.3
      e.fired = false
      e.cool = rand(1.2, 2.6)
      return
    }
    const keep = e.kind === 'cultist' ? 2.2 : 0.9
    if (dist > keep) {
      const sp = (e.kind === 'cultist' ? 1.8 : 1.5) * dt
      const ox = e.x
      const oy = e.y
      move(e, e.x + (dx / dist) * sp, e.y + (dy / dist) * sp, 0.3)
      if (e.x !== ox || e.y !== oy) e.walk += dt * 5
    }
  }

  function update(dt) {
    const p = G.p
    G.time += dt
    const sens = clamp(api.settings.get('sensitivity'), 1, 20)
    const turn = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)
    p.a += turn * 2.6 * dt + mouseDX * 0.0004 * sens
    mouseDX = 0

    const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0)
    const strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)
    const run = keys.ShiftLeft || keys.ShiftRight
    const dx = Math.cos(p.a)
    const dy = Math.sin(p.a)
    let mx = dx * fwd - dy * strafe
    let my = dy * fwd + dx * strafe
    const len = Math.hypot(mx, my)
    if (len > 0) {
      const sp = (run ? 5.2 : 3.0) * dt
      move(p, p.x + (mx / len) * sp, p.y + (my / len) * sp, 0.25)
      G.bob += dt * (run ? 11 : 8)
    }
    G.moveAmt += ((len > 0 ? 1 : 0) - G.moveAmt) * Math.min(1, dt * 8)

    if (keys.Space || mouseHeld) fire()

    G.fireCool = Math.max(0, G.fireCool - dt)
    G.flash = Math.max(0, G.flash - dt)
    G.recoil = Math.max(0, G.recoil - dt * 5)
    G.hurt = Math.max(0, G.hurt - dt * 1.5)
    G.bonus = Math.max(0, G.bonus - dt * 2)
    G.msgT = Math.max(0, G.msgT - dt)

    for (const i of G.opening) G.door[i] = Math.min(1, G.door[i] + dt * 1.6)

    for (const e of G.ents) {
      if (e.enemy) updateEnemy(e, dt)
      else if (e.kind === 'fireball') {
        e.life -= dt
        e.x += e.vx * dt
        e.y += e.vy * dt
        const d = Math.hypot(e.x - p.x, e.y - p.y)
        if (d < 0.45) {
          hurtPlayer(rand(10, 20))
          e.remove = true
        } else if (solidAt(e.x, e.y) || e.life <= 0) {
          sfx('boom', d)
          e.remove = true
        }
      } else if (e.item && Math.hypot(e.x - p.x, e.y - p.y) < 0.55) {
        pickup(e)
      }
    }
    if (G.ents.some((e) => e.remove)) G.ents = G.ents.filter((e) => !e.remove)
  }

  function pickup(e) {
    const p = G.p
    switch (e.kind) {
      case 'health':
        if (p.hp >= 100) return
        p.hp = Math.min(100, p.hp + 25)
        message('Picked up a healing flask.')
        break
      case 'bullets':
        p.bullets = Math.min(200, p.bullets + 15)
        message('Picked up a box of bullets.')
        break
      case 'shells':
        p.shells = Math.min(50, p.shells + 6)
        message('Picked up some shells.')
        break
      case 'shotgun':
        p.shotgun = true
        p.shells = Math.min(50, p.shells + 8)
        p.weapon = 2
        message('You got the shotgun! (2)')
        sfx('weapon')
        break
    }
    if (e.kind !== 'shotgun') sfx('pickup')
    e.remove = true
    G.items++
    G.bonus = 0.6
  }

  // --- Rendering ----------------------------------------------------------
  function lightAt(d) {
    return (clamp(1.3 - d * 0.085, 0.13, 1) * 256) | 0
  }

  function render3d() {
    const p = G.p
    const { dirX, dirY, plX, plY } = camera()
    buf.fill(0xff000000)

    // Floor and ceiling, one row at a time.
    const r0x = dirX - plX
    const r0y = dirY - plY
    const r1x = dirX + plX
    const r1y = dirY + plY
    const fl = TEX.floor
    const ce = TEX.ceiling
    for (let y = HZ + 1; y < VH; y++) {
      const rowDist = (0.5 * S) / (y - HZ)
      const stepX = (rowDist * (r1x - r0x)) / W
      const stepY = (rowDist * (r1y - r0y)) / W
      let fx = p.x + rowDist * r0x
      let fy = p.y + rowDist * r0y
      const light = lightAt(rowDist)
      const cy = 2 * HZ - y
      const fRow = y * W
      const cRow = cy * W
      for (let x = 0; x < W; x++) {
        const ti = (((fy * 64) & 63) << 6) | ((fx * 64) & 63)
        buf[fRow + x] = shade(fl[ti], light)
        if (cy >= 0) buf[cRow + x] = shade(ce[ti], light)
        fx += stepX
        fy += stepY
      }
    }

    // Walls, one column at a time (DDA grid stepping).
    for (let x = 0; x < W; x++) {
      const cam = (2 * x) / W - 1
      const rdx = dirX + plX * cam
      const rdy = dirY + plY * cam
      let mx = p.x | 0
      let my = p.y | 0
      const ddx = rdx === 0 ? 1e30 : Math.abs(1 / rdx)
      const ddy = rdy === 0 ? 1e30 : Math.abs(1 / rdy)
      let stx, sty, sdx, sdy
      if (rdx < 0) { stx = -1; sdx = (p.x - mx) * ddx } else { stx = 1; sdx = (mx + 1 - p.x) * ddx }
      if (rdy < 0) { sty = -1; sdy = (p.y - my) * ddy } else { sty = 1; sdy = (my + 1 - p.y) * ddy }
      let side = 0
      let tile = 0
      let perp = 64
      let u = 0
      for (let i = 0; i < 96; i++) {
        if (sdx < sdy) { sdx += ddx; mx += stx; side = 0 } else { sdy += ddy; my += sty; side = 1 }
        if (mx < 0 || my < 0 || mx >= G.mw || my >= G.mh) break
        const t = G.grid[my * G.mw + mx]
        if (t === 0) continue
        const d = side === 0 ? sdx - ddx : sdy - ddy
        let wx = side === 0 ? p.y + d * rdy : p.x + d * rdx
        wx -= Math.floor(wx)
        if (t === DOOR) {
          // A sliding door: the open part lets the ray through.
          const open = G.door[my * G.mw + mx]
          if (wx < open) continue
          wx -= open
        }
        tile = t
        perp = d
        u = wx
        break
      }
      zbuf[x] = perp
      if (!tile) continue
      const lineH = S / perp
      const top = HZ - lineH / 2
      const y0 = Math.max(0, Math.ceil(top))
      const y1 = Math.min(VH, Math.ceil(top + lineH))
      const texX = Math.min(63, (u * 64) | 0)
      const tex = TEX.walls[tile]
      const light = (lightAt(perp) * (side ? 0.78 : 1)) | 0
      const step = 64 / lineH
      let ty = (y0 - top) * step
      for (let y = y0; y < y1; y++) {
        buf[y * W + x] = shade(tex[((ty | 0) & 63) * 64 + texX], light)
        ty += step
      }
    }

    // Sprites, far to near, clipped against the walls.
    const list = []
    for (const e of G.ents) {
      const rx = e.x - p.x
      const ry = e.y - p.y
      const tY = dirX * rx + dirY * ry
      if (tY < 0.15) continue
      list.push({ e, tX: (dirX * ry - dirY * rx) / planeLen, tY })
    }
    list.sort((a, b) => b.tY - a.tY)
    for (const { e, tX, tY } of list) {
      const tex = spriteFor(e)
      if (!tex) continue
      const sx = (W / 2) * (1 + tX / tY)
      const size = (e.scale * S) / tY
      const bottom = HZ + ((0.5 - e.z) * S) / tY
      const top = bottom - size
      const left = sx - size / 2
      const x0 = Math.max(0, Math.ceil(left))
      const x1 = Math.min(W, Math.ceil(sx + size / 2))
      const y0 = Math.max(0, Math.ceil(top))
      const y1 = Math.min(VH, Math.ceil(bottom))
      const bright = e.kind === 'fireball'
      const light = lightAt(tY)
      const k = 64 / size
      for (let x = x0; x < x1; x++) {
        if (tY >= zbuf[x]) continue
        const tu = ((x - left) * k) | 0
        if (tu < 0 || tu > 63) continue
        for (let y = y0; y < y1; y++) {
          const tv = ((y - top) * k) | 0
          if (tv < 0 || tv > 63) continue
          const c = tex[tv * 64 + tu]
          if (c >>> 24 < 128) continue
          buf[y * W + x] = bright ? c : shade(c, light)
        }
      }
    }
  }

  function spriteFor(e) {
    if (e.kind === 'fireball') return ((G.time * 12) | 0) & 1 ? SPR.fireball0 : SPR.fireball1
    if (e.item) return SPR[e.kind]
    const walk = ((e.walk | 0) & 1) === 1
    if (e.kind === 'cultist') {
      if (e.state === 'dead') return SPR.cultistDead
      if (e.state === 'pain') return SPR.cultistPain
      if (e.state === 'attack') return e.t <= e.fireAt && e.t > e.fireAt - 0.12 ? SPR.cultistFire : SPR.cultist
      return walk ? SPR.cultistWalk : SPR.cultist
    }
    if (e.state === 'dead') return SPR.fiendDead
    if (e.state === 'pain') return SPR.fiendPain
    if (e.state === 'attack') return e.t > e.fireAt ? SPR.fiendAttack : SPR.fiend
    return walk ? SPR.fiendWalk : SPR.fiend
  }

  function drawWeapon() {
    const p = G.p
    const u = VH / 160
    const amt = reduced ? 0 : G.moveAmt
    const cx = W / 2 + Math.cos(G.bob) * 6 * u * amt
    const by = VH + Math.abs(Math.sin(G.bob)) * 5 * u * amt + G.recoil * 8 * u
    if (p.weapon === 1) {
      if (G.flash > 0) {
        const grad = g.createRadialGradient(cx, by - 64 * u, 0, cx, by - 64 * u, 14 * u)
        grad.addColorStop(0, '#fff6c0')
        grad.addColorStop(0.5, '#ffb020')
        grad.addColorStop(1, 'rgba(255,80,0,0)')
        g.fillStyle = grad
        g.fillRect(cx - 14 * u, by - 78 * u, 28 * u, 28 * u)
      }
      g.fillStyle = '#c98e6b'
      g.fillRect(cx - 14 * u, by - 28 * u, 28 * u, 30 * u)
      g.fillStyle = '#3b3f45'
      g.fillRect(cx - 7 * u, by - 58 * u, 14 * u, 34 * u)
      g.fillStyle = '#565c64'
      g.fillRect(cx - 7 * u, by - 58 * u, 14 * u, 4 * u)
      g.fillStyle = '#16181b'
      g.fillRect(cx - 3 * u, by - 60 * u, 6 * u, 4 * u)
      g.fillStyle = '#b77c5a'
      g.fillRect(cx - 14 * u, by - 30 * u, 8 * u, 10 * u)
    } else {
      if (G.flash > 0) {
        const grad = g.createRadialGradient(cx, by - 76 * u, 0, cx, by - 76 * u, 22 * u)
        grad.addColorStop(0, '#fff6c0')
        grad.addColorStop(0.5, '#ffb020')
        grad.addColorStop(1, 'rgba(255,80,0,0)')
        g.fillStyle = grad
        g.fillRect(cx - 22 * u, by - 98 * u, 44 * u, 44 * u)
      }
      const shape = (col, pts) => {
        g.fillStyle = col
        g.beginPath()
        g.moveTo(cx + pts[0] * u, by + pts[1] * u)
        for (let i = 2; i < pts.length; i += 2) g.lineTo(cx + pts[i] * u, by + pts[i + 1] * u)
        g.closePath()
        g.fill()
      }
      shape('#26282c', [-6, -72, 6, -72, 14, -10, -14, -10])
      shape('#4a4d52', [-6, -72, -2, -72, -4, -10, -14, -10])
      shape('#6b4325', [-16, -46, 16, -46, 21, -26, -21, -26])
      shape('#4e301a', [-16, -46, 16, -46, 17, -42, -17, -42])
      shape('#c98e6b', [-24, -40, -12, -44, -10, -28, -26, -24])
      shape('#c98e6b', [8, -4, 26, -12, 30, 2, 10, 2])
    }
  }

  function text(str, x, y, size, color, align = 'center', bold = true) {
    g.font = `${bold ? 'bold ' : ''}${size}px monospace`
    g.textAlign = align
    g.textBaseline = 'alphabetic'
    g.fillStyle = '#000'
    g.fillText(str, x + 1, y + 1)
    g.fillStyle = color
    g.fillText(str, x, y)
  }

  function drawHud() {
    const p = G.p
    g.fillStyle = '#262321'
    g.fillRect(0, VH, W, HUD)
    g.fillStyle = '#4a4440'
    g.fillRect(0, VH, W, 1)
    const cols = [
      ['AMMO', String(p.weapon === 1 ? p.bullets : p.shells)],
      ['HEALTH', `${p.hp}%`],
      ['ARMS', null],
      ['KILLS', `${G.kills}/${G.killsTotal}`],
    ]
    const cw = W / cols.length
    cols.forEach(([label, value], i) => {
      const cx = cw * i + cw / 2
      if (i > 0) {
        g.fillStyle = '#3a3532'
        g.fillRect(cw * i, VH + 3, 1, HUD - 6)
      }
      text(label, cx, VH + 9, 7, '#b0a090', 'center', false)
      if (value !== null) {
        text(value, cx, VH + 24, 13, '#e03a2a')
      } else {
        text('1', cx - 7, VH + 24, 13, p.weapon === 1 ? '#ffd040' : '#8a8070')
        text('2', cx + 7, VH + 24, 13, p.weapon === 2 ? '#ffd040' : p.shotgun ? '#8a8070' : '#3d3834')
      }
    })
  }

  function overlay(title, color, lines) {
    g.fillStyle = 'rgba(0,0,0,0.68)'
    g.fillRect(0, 0, W, H)
    const size = Math.min(30, Math.floor(W / 7))
    let y = H / 2 - (lines.length * 11) / 2 - 6
    text(title, W / 2, y, size, color)
    y += 18
    for (const line of lines) {
      text(line, W / 2, y, 8, '#e8e0d0', 'center', false)
      y += 11
    }
  }

  function draw() {
    if (!buf) return
    render3d()
    g.putImageData(img, 0, 0)
    if (G.state !== 'dead') drawWeapon()
    if (G.state === 'play') {
      g.fillStyle = 'rgba(255,255,255,0.55)'
      g.fillRect(W / 2 - 2, HZ, 5, 1)
      g.fillRect(W / 2, HZ - 2, 1, 5)
    }
    if (G.hurt > 0) {
      g.fillStyle = `rgba(200,0,0,${G.hurt * (reduced ? 0.25 : 0.45)})`
      g.fillRect(0, 0, W, VH)
    }
    if (G.bonus > 0) {
      g.fillStyle = `rgba(255,220,80,${G.bonus * 0.25})`
      g.fillRect(0, 0, W, VH)
    }
    if (G.msgT > 0) text(G.msg, 4, 11, 8, '#ffd040', 'left', false)
    drawHud()

    if (G.state === 'dead') {
      g.fillStyle = 'rgba(120,0,0,0.35)'
      g.fillRect(0, 0, W, H)
      overlay('YOU DIED', '#ff3a2a', ['Press Enter to try again'])
    } else if (G.state === 'won') {
      const m = Math.floor(G.time / 60)
      const s = String(Math.floor(G.time % 60)).padStart(2, '0')
      overlay('LEVEL CLEAR', '#40e070', [
        `Kills  ${Math.round((100 * G.kills) / Math.max(1, G.killsTotal))}%`,
        `Items  ${Math.round((100 * G.items) / Math.max(1, G.itemsTotal))}%`,
        `Time   ${m}:${s}`,
        '',
        'Press Enter to play again',
      ])
    } else if (!focused) {
      overlay('INFERNAL', '#ff4a20', [
        'Click to play',
        '',
        'WASD move   Mouse/arrows turn',
        'Click/Space fire   E open/use',
        '1 2 weapons   Shift run',
        'Esc pause',
      ])
    }
  }

  // --- Loop and input -----------------------------------------------------
  let raf = 0
  let last = 0
  function frame(now) {
    raf = 0
    if (!panelCtx.visible || !focused) {
      draw()
      return
    }
    const dt = Math.min(0.05, (now - last) / 1000 || 0)
    last = now
    if (G.state === 'play') update(dt)
    draw()
    raf = requestAnimationFrame(frame)
  }
  function start() {
    if (raf || !focused || !panelCtx.visible) return
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    draw()
  }
  function clearInput() {
    for (const k in keys) keys[k] = false
    mouseHeld = false
    mouseDX = 0
  }

  const lockPointer = () => {
    try {
      const r = canvas.requestPointerLock()
      if (r && r.catch) r.catch(() => {})
    } catch {
      // Pointer lock isn't available: keyboard turning still works.
    }
  }

  const onKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Escape') {
      canvas.blur()
      return
    }
    if (!GAME_KEYS.has(e.code)) return
    e.preventDefault()
    e.stopPropagation()
    audio()
    keys[e.code] = true
    if (e.repeat) return
    if (e.code === 'KeyE') use()
    else if (e.code === 'Digit1') G.p.weapon = 1
    else if (e.code === 'Digit2' && G.p.shotgun) G.p.weapon = 2
    else if (e.code === 'Enter' && G.state !== 'play') G = newGame()
  }
  const onKeyUp = (e) => {
    if (GAME_KEYS.has(e.code)) {
      keys[e.code] = false
      e.preventDefault()
    }
  }
  const onMouseDown = (e) => {
    if (e.button !== 0) return
    audio()
    if (!focused) {
      canvas.focus()
      lockPointer()
      return
    }
    if (document.pointerLockElement !== canvas && G.state === 'play') lockPointer()
    mouseHeld = true
  }
  const onMouseUp = () => (mouseHeld = false)
  const onMouseMove = (e) => {
    if (document.pointerLockElement === canvas) mouseDX += e.movementX
  }
  const onFocus = () => {
    focused = true
    start()
  }
  const onBlur = () => {
    focused = false
    clearInput()
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    stop()
  }
  const onWindowBlur = () => canvas.blur()

  canvas.addEventListener('keydown', onKeyDown)
  canvas.addEventListener('keyup', onKeyUp)
  canvas.addEventListener('mousedown', onMouseDown)
  canvas.addEventListener('mousemove', onMouseMove)
  canvas.addEventListener('focus', onFocus)
  canvas.addEventListener('blur', onBlur)
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  window.addEventListener('mouseup', onMouseUp)
  window.addEventListener('blur', onWindowBlur)

  const ro = new ResizeObserver(() => resize(root.clientWidth, root.clientHeight))
  ro.observe(root)
  resize(root.clientWidth || 320, root.clientHeight || 200)

  const visSub = panelCtx.onDidChangeVisibility((v) => {
    if (v) {
      start()
      draw()
    } else canvas.blur()
  })

  return () => {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    ro.disconnect()
    visSub.dispose()
    reducedSub.dispose()
    window.removeEventListener('mouseup', onMouseUp)
    window.removeEventListener('blur', onWindowBlur)
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    if (ac) ac.close().catch(() => {})
    root.remove()
  }
}
