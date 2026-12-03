// Infernal: an original DOOM-style raycasting shooter in a Tinkr panel.
// Every texture, sprite, sound and song is generated in code; nothing comes from any existing game.

import { LEVELS, parseLevel, T, FLOOR_TEX, CEIL_TEX } from './levels.js'
import {
  buildTextures, buildSprites, SKY_W, SKY_H, drawFist, drawPistol, drawShotgun, drawFlash,
  drawStatusBar, BAR_W, BAR_H, COMPACT_H, smallText, smallWidth, drawLogo, rgb,
} from './art.js'
import { createAudio } from './audio.js'

const ICON = 'M12 2v5M12 17v5M2 12h5M17 12h5M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z'

const CSS = `
.infernal-root { flex: 1; min-width: 0; min-height: 0; position: relative; overflow: hidden; background: #000; }
.infernal-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block;
  object-fit: contain; image-rendering: pixelated; outline: none; cursor: crosshair; }
`

const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyM', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ShiftRight', 'Space', 'Digit1', 'Digit2', 'Digit3', 'Enter', 'Tab',
])

const DIFFICULTY = {
  easy: { dmg: 0.5, ammo: 2, cool: 1.4, speed: 0.8, fireball: 1 },
  normal: { dmg: 1, ammo: 1, cool: 1, speed: 1, fireball: 1 },
  hard: { dmg: 1.25, ammo: 1, cool: 0.7, speed: 1.15, fireball: 1.15 },
}

const ITEM_KIND = { h: 'vial', H: 'medkit', a: 'mag', A: 'ammobox', s: 'shells', S: 'shotgun', v: 'vest', w: 'bonus', r: 'key_r', b: 'key_b', y: 'key_y' }
const KEY_NAMES = ['red', 'blue', 'yellow']
const MAX_BULLETS = 200
const MAX_SHELLS = 50
const SCREEN_DELAY = 0.8
// The smallest on-screen size, in screen pixels per canvas pixel, at which the game is still
// playable. Below about 1 the 3x5 labels blur, but the big numbers and the view still read down
// to about 0.7 (a panel around 140 px tall). At 0.5 (a 100x100 panel) nothing can be read.
const MIN_SCALE = 0.7
const TOO_SMALL_TEXT = 'MAKE THIS PANEL BIGGER TO PLAY'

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

  // The new engine (WebGL, heights, jumping and dashing), in its own panel until it replaces the game
  // above. It's imported only when its panel opens, so a problem in it can't stop that one loading.
  api.panels.register({
    id: 'proto',
    title: 'Infernal v3',
    location: 'center',
    icon: ICON,
    mount: (el, ctx) => mountLater(api, el, 'v3', () => import('./v3/play.js'), (m) => m.mountPlay(api, el, ctx)),
  })
  api.commands.register({
    id: 'openProto',
    title: 'Infernal: open v3',
    run: () => api.layout.show('infernal.proto'),
  })

  // Version 0.3 of the game above (four levels, five weapons, five enemies, rendered music), built
  // on this machine's copy of 0.2 before v3 was started. It lives in extended/ with its own copies of
  // the art, sound and level files, because v3 builds on the 0.2 ones here. Loaded the same way as v3.
  api.panels.register({
    id: 'extended',
    title: 'Infernal 0.3',
    location: 'center',
    icon: ICON,
    mount: (el, ctx) => mountLater(api, el, '0.3', () => import('./extended/index.js'), (m) => m.mountGame(api, el, ctx)),
  })
  api.commands.register({
    id: 'openExtended',
    title: 'Infernal: open 0.3',
    run: () => api.layout.show('infernal.extended'),
  })
}

// Mounts a game whose code is imported when its panel opens: load() imports the module and
// mount(module) starts the game and returns its cleanup. Nothing is mounted if the panel closed
// while the import was loading; if the import fails, the panel says so instead of staying black.
function mountLater(api, el, label, load, mount) {
  let cleanup = null
  let gone = false
  load()
    .then((m) => {
      if (!gone) cleanup = mount(m)
    })
    .catch((err) => {
      api.log.error(`Infernal: ${label} failed to load`, err)
      const msg = document.createElement('div')
      msg.style.cssText = 'padding: 16px; color: var(--tk-text); overflow-wrap: anywhere'
      msg.textContent = `Infernal ${label} failed to load: ${err && err.message ? err.message : err}`
      el.append(msg)
    })
  return () => {
    gone = true
    if (cleanup) cleanup()
  }
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const rand = (a, b) => a + Math.random() * (b - a)

// ---------------------------------------------------------------------------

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
  const audio = createAudio()

  // Weapon layer and status bar canvases
  const wCanvas = document.createElement('canvas')
  const wg = wCanvas.getContext('2d')
  const barCanvas = document.createElement('canvas')
  barCanvas.width = BAR_W
  barCanvas.height = BAR_H
  const barG = barCanvas.getContext('2d')

  // --- Settings -----------------------------------------------------------
  const cfg = {}
  const readSetting = (k) => api.settings.get(k)
  // A missing or non-numeric stored value falls back to the default, because clamp lets NaN through.
  const readNumber = (k, def, lo, hi) => {
    const v = Number(readSetting(k) ?? def)
    return Number.isFinite(v) ? clamp(v, lo, hi) : def
  }
  function loadSettings() {
    cfg.musicVolume = readNumber('musicVolume', 50, 0, 100)
    cfg.sfxVolume = readNumber('sfxVolume', 70, 0, 100)
    cfg.sensitivity = readNumber('sensitivity', 6, 1, 20)
    const d = readSetting('difficulty')
    cfg.difficulty = d in DIFFICULTY ? d : 'normal'
    cfg.alwaysRun = !!readSetting('alwaysRun')
    cfg.viewBob = readSetting('viewBob') !== false
    audio.setMusicVolume(cfg.musicVolume)
    audio.setSfxVolume(cfg.sfxVolume)
  }
  loadSettings()
  const settingsSub = api.settings.onDidChange(() => loadSettings())
  function setSetting(key, value) {
    cfg[key] = value
    if (key === 'musicVolume') audio.setMusicVolume(value)
    if (key === 'sfxVolume') audio.setSfxVolume(value)
    Promise.resolve(api.settings.set(key, value)).catch((err) => api.log.warn('Could not save setting', key, err))
  }
  const diff = () => DIFFICULTY[cfg.difficulty] || DIFFICULTY.normal

  let reduced = api.app.reducedMotion()
  const reducedSub = api.app.onDidChangeReducedMotion(() => (reduced = api.app.reducedMotion()))

  // --- Screen size --------------------------------------------------------
  const H = 200
  let W = 0
  let barH = BAR_H
  let VH = H - BAR_H
  let HZ = VH >> 1
  let S = 1
  let planeLen = 1
  let img = null
  let buf = null
  let zbuf = null
  let skyU = null
  // True while the panel is too small to play. The game stays paused and a short message is shown.
  let tooSmall = false

  function resize(w, h) {
    if (!w || !h) return
    const nw = clamp(Math.round((H * w) / h), 160, 480)
    if (Math.min(w / nw, h / H) < MIN_SCALE) {
      enterTooSmall(w, h)
      return
    }
    if (tooSmall) {
      tooSmall = false
      W = 0 // force the game canvas to be rebuilt below
      if (focused) audio.resume()
    }
    if (nw === W) return
    W = nw
    canvas.width = W
    canvas.height = H
    wCanvas.width = W
    wCanvas.height = H
    // Below BAR_W the bar uses its compact two-row layout, drawn 1:1 at the canvas width.
    // Scaling the full bar down made its 3x5 labels smaller than one pixel per font pixel.
    barH = W < BAR_W ? COMPACT_H : BAR_H
    barCanvas.width = Math.min(W, BAR_W)
    barCanvas.height = barH
    VH = H - barH
    HZ = VH >> 1
    img = g.createImageData(W, H)
    buf = new Uint32Array(img.data.buffer)
    zbuf = new Float32Array(W)
    skyU = new Int32Array(W)
    S = Math.min(W / (2 * 0.62), VH * 1.05)
    planeLen = W / (2 * S)
    draw()
    start() // picks the game up again if it was paused for being too small
  }

  // The panel is too small to play: pause everything, release the mouse and show a message
  // drawn 1:1 at the panel's own size, so the text stays crisp.
  function enterTooSmall(w, h) {
    if (!tooSmall) {
      tooSmall = true
      clearInput()
      releasePointer()
      audio.suspend()
      stop()
    }
    canvas.width = w
    canvas.height = h
    drawTooSmall()
  }

  function drawTooSmall() {
    const cw = canvas.width
    const ch = canvas.height
    g.imageSmoothingEnabled = false
    g.fillStyle = '#0c0405'
    g.fillRect(0, 0, cw, ch)
    g.fillStyle = '#5a1a10'
    g.fillRect(0, 0, cw, 1)
    g.fillRect(0, ch - 1, cw, 1)
    g.fillRect(0, 0, 1, ch)
    g.fillRect(cw - 1, 0, 1, ch)
    // Word-wrap at text scale 2, or at 1 if that doesn't fit.
    let sc = 2
    let lines = []
    for (; sc >= 1; sc--) {
      const maxChars = Math.max(1, Math.floor((cw - 4 + sc) / (4 * sc)))
      lines = []
      let cur = ''
      for (const word of TOO_SMALL_TEXT.split(' ')) {
        if (cur && cur.length + 1 + word.length > maxChars) {
          lines.push(cur)
          cur = word
        } else cur = cur ? `${cur} ${word}` : word
      }
      lines.push(cur)
      if (lines.length * 8 * sc <= ch - 2) break
    }
    sc = Math.max(1, sc)
    const top = Math.round((ch - lines.length * 8 * sc + 2 * sc) / 2)
    lines.forEach((ln, i) => {
      smallText(g, ln, Math.round((cw - smallWidth(ln, sc)) / 2), top + i * 8 * sc, '#ffd040', sc)
    })
  }

  // --- Game state ---------------------------------------------------------
  const freshInventory = () => ({ hp: 100, armor: 0, bullets: 50, shells: 0, owned: [true, true, false], weapon: 2 })

  let G = null // the current level and everything in it
  let episode = { index: 0, entry: freshInventory(), totalTime: 0, totalKills: 0, totalKillsMax: 0 }

  function makeThing(t) {
    const base = { x: t.x, y: t.y, z: 0 }
    if (t.ch === 'c' || t.ch === 'f') {
      const cult = t.ch === 'c'
      return {
        ...base, type: 'enemy', kind: cult ? 'cultist' : 'fiend', hp: cult ? 20 : 60, scale: cult ? 0.82 : 0.98,
        state: 'idle', t: 0, cool: rand(0.6, 1.6), walk: 0, awake: false, sees: false,
        losT: Math.random() * 0.3, fired: false, dieT: 0,
      }
    }
    if (t.ch === 'o') return { ...base, type: 'barrel', hp: 20, fuse: -1, scale: 0.6 }
    if (t.ch === 'l') return { ...base, type: 'torch', scale: 0.75, phase: Math.random() * 10 }
    return { ...base, type: 'item', kind: ITEM_KIND[t.ch], scale: 0.5 }
  }

  function loadLevel(index, inv) {
    const def = LEVELS[index]
    const m = parseLevel(def)
    const n = m.mw * m.mh
    const ents = m.things.map(makeThing)
    const p = {
      x: m.start.x, y: m.start.y, a: ((def.angle || 0) * Math.PI) / 180,
      hp: inv.hp, armor: inv.armor, bullets: inv.bullets, shells: inv.shells,
      owned: inv.owned.slice(), weapon: inv.weapon, keys: [false, false, false],
    }
    const lampCell = new Uint8Array(n)
    for (const l of m.lamps) lampCell[l.y * m.mw + l.x] = 1
    const blockCell = new Uint8Array(n)
    for (const e of ents) if (e.type === 'barrel' || e.type === 'torch') blockCell[(e.y | 0) * m.mw + (e.x | 0)] = 1

    G = {
      index, def, ...m, n, ents, p, lampCell, blockCell,
      door: new Float32Array(n), opening: new Set(), seen: new Uint8Array(n),
      floorTex: FLOOR_TEX[def.floor] ?? 0, outFloorTex: FLOOR_TEX[def.outdoorFloor] ?? 4, ceilTex: CEIL_TEX[def.ceil] ?? 0,
      state: 'play', stateT: 0, time: 0,
      kills: 0, killsTotal: ents.filter((e) => e.type === 'enemy').length,
      items: 0, itemsTotal: ents.filter((e) => e.type === 'item').length,
      secretsFound: new Set(),
      msg: `${def.name}. Find the exit switch.`, msgT: 4,
      hurt: 0, bonus: 0, fireCool: 0, flash: 0, boost: 0, atk: 9, bob: 0, moveAmt: 0, camZ: 0.5,
      switchT: -1, pending: 0, automap: false,
      flow: new Int16Array(n).fill(-1), flowT: 0, flowCell: -1,
    }
    buildLight()
    episode.entry = { ...inv, owned: inv.owned.slice() }
    audio.playMusic(def.music)
  }

  function newGame() {
    episode = { index: 0, entry: freshInventory(), totalTime: 0, totalKills: 0, totalKillsMax: 0 }
    loadLevel(0, episode.entry)
  }

  function inventoryOf(p) {
    return { hp: p.hp, armor: p.armor, bullets: p.bullets, shells: p.shells, owned: p.owned.slice(), weapon: p.weapon }
  }

  // --- Map queries ----------------------------------------------------------
  const cellOf = (x, y) => (y | 0) * G.mw + (x | 0)
  const inMap = (x, y) => x >= 0 && y >= 0 && x < G.mw && y < G.mh
  const isDoorLike = (t) => t === T.DOOR || t === T.SECRET

  function solidAt(x, y) {
    if (!inMap(x, y)) return true
    const i = cellOf(x, y)
    const t = G.tile[i]
    if (t === T.FLOOR) return false
    if (isDoorLike(t)) return G.door[i] < 0.9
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
  const isBody = (b) => (b.type === 'enemy' && b.state !== 'dead') || (b.type === 'barrel' && b.hp > 0) || b.type === 'torch'

  function blocked(self, x, y, r) {
    if (solidAt(x - r, y - r) || solidAt(x + r, y - r) || solidAt(x - r, y + r) || solidAt(x + r, y + r)) return true
    // Bodies only block movement that brings two of them closer, so nothing gets stuck.
    const check = (b) => {
      if (b === self) return false
      const near = r + (b === G.p ? 0.25 : 0.3)
      const dNew = Math.hypot(x - b.x, y - b.y)
      return dNew < near && dNew < Math.hypot(self.x - b.x, self.y - b.y)
    }
    if (self !== G.p && check(G.p)) return true
    for (const b of G.ents) if (isBody(b) && check(b)) return true
    return false
  }
  function move(o, nx, ny, r) {
    if (!blocked(o, nx, o.y, r)) o.x = nx
    if (!blocked(o, o.x, ny, r)) o.y = ny
  }

  // --- Lighting -------------------------------------------------------------
  let torchLights = [] // [{ cells: Int32Array, amt: Float32Array, e }]
  let baseLight = null
  let light = null

  function lightLos(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0)
    const n = Math.ceil(d / 0.25)
    for (let i = 1; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / n
      const y = y0 + ((y1 - y0) * i) / n
      if (G.tile[cellOf(x, y)] !== T.FLOOR) return false
    }
    return true
  }

  function spread(cx, cy, radius, strength) {
    const cells = []
    const amt = []
    const r = Math.ceil(radius)
    for (let y = Math.max(0, cy - r); y <= Math.min(G.mh - 1, cy + r); y++) {
      for (let x = Math.max(0, cx - r); x <= Math.min(G.mw - 1, cx + r); x++) {
        const i = y * G.mw + x
        if (G.tile[i] !== T.FLOOR) continue
        const d = Math.hypot(x - cx, y - cy)
        if (d > radius) continue
        if (!lightLos(cx + 0.5, cy + 0.5, x + 0.5, y + 0.5)) continue
        cells.push(i)
        amt.push(strength * (1 - d / (radius + 0.5)))
      }
    }
    return { cells: Int32Array.from(cells), amt: Float32Array.from(amt) }
  }

  function buildLight() {
    baseLight = new Float32Array(G.n)
    for (let i = 0; i < G.n; i++) baseLight[i] = G.outdoor[i] ? 0.95 : G.def.ambient
    for (const l of G.lamps) {
      const s = spread(l.x, l.y, 5, 0.6)
      for (let k = 0; k < s.cells.length; k++) baseLight[s.cells[k]] += s.amt[k]
    }
    for (let i = 0; i < G.n; i++) baseLight[i] = Math.min(1.2, baseLight[i])
    torchLights = G.ents.filter((e) => e.type === 'torch').map((e) => ({ ...spread(e.x | 0, e.y | 0, 4, 0.5), e }))
    light = new Float32Array(G.n)
    updateLight()
  }

  function updateLight() {
    light.set(baseLight)
    for (const t of torchLights) {
      const f = reduced ? 0.85 : 0.7 + Math.random() * 0.3
      for (let k = 0; k < t.cells.length; k++) light[t.cells[k]] += t.amt[k] * f
    }
  }

  // Light at a map position (safe outside the map).
  function lightOf(x, y) {
    if (!inMap(x, y)) return 0.3
    return light[cellOf(x, y)]
  }
  const fog = (d) => clamp(1.25 - d * 0.065, 0.28, 1)
  const lv = (l) => clamp((l * 256) | 0, 8, 360)

  function shade(c, l) {
    let r = ((c & 255) * l) >> 8
    let gg = (((c >> 8) & 255) * l) >> 8
    let b = (((c >> 16) & 255) * l) >> 8
    if (r > 255) r = 255
    if (gg > 255) gg = 255
    if (b > 255) b = 255
    return 0xff000000 | (b << 16) | (gg << 8) | r
  }

  // --- Pathfinding (flow field) ---------------------------------------------
  function passable(i) {
    const t = G.tile[i]
    if (t === T.FLOOR) return !G.blockCell[i]
    if (isDoorLike(t)) return G.door[i] >= 0.9
    return false
  }

  function buildFlow() {
    const f = G.flow
    f.fill(-1)
    const start = cellOf(G.p.x, G.p.y)
    G.flowCell = start
    const q = new Int32Array(G.n)
    let h = 0
    let tl = 0
    f[start] = 0
    q[tl++] = start
    while (h < tl) {
      const c = q[h++]
      const x = c % G.mw
      const y = (c / G.mw) | 0
      const nb = [x > 0 ? c - 1 : -1, x < G.mw - 1 ? c + 1 : -1, y > 0 ? c - G.mw : -1, y < G.mh - 1 ? c + G.mw : -1]
      for (const j of nb) {
        if (j < 0 || f[j] >= 0 || !passable(j)) continue
        f[j] = f[c] + 1
        q[tl++] = j
      }
    }
  }

  // The next cell toward the player, or -1.
  function nextCell(e) {
    const c = cellOf(e.x, e.y)
    const f = G.flow
    if (f[c] < 0) return -1
    const x = c % G.mw
    const y = (c / G.mw) | 0
    let best = -1
    let bestD = f[c]
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue
        const nx = x + dx
        const ny = y + dy
        if (!inMap(nx, ny)) continue
        const j = ny * G.mw + nx
        if (f[j] < 0 || f[j] >= bestD || !passable(j)) continue
        if (dx && dy && (!passable(y * G.mw + nx) || !passable(ny * G.mw + x))) continue
        best = j
        bestD = f[j]
      }
    }
    return best
  }

  // Gunfire travels through open space (not walls or closed doors), up to 30 cells.
  function noiseAlert() {
    const reach = new Int16Array(G.n).fill(-1)
    const start = cellOf(G.p.x, G.p.y)
    const q = [start]
    reach[start] = 0
    for (let h = 0; h < q.length; h++) {
      const c = q[h]
      if (reach[c] >= 30) continue
      const x = c % G.mw
      for (const j of [x > 0 ? c - 1 : -1, x < G.mw - 1 ? c + 1 : -1, c - G.mw, c + G.mw]) {
        if (j < 0 || j >= G.n || reach[j] >= 0) continue
        const t = G.tile[j]
        if (t === T.FLOOR || (isDoorLike(t) && G.door[j] >= 0.5)) {
          reach[j] = reach[c] + 1
          q.push(j)
        }
      }
    }
    for (const e of G.ents) {
      if (e.type === 'enemy' && !e.awake && e.state !== 'dead' && reach[cellOf(e.x, e.y)] >= 0) wake(e)
    }
  }

  // --- Sounds with position -------------------------------------------------
  function sfxAt(name, x, y) {
    const p = G.p
    const dx = x - p.x
    const dy = y - p.y
    const d = Math.hypot(dx, dy)
    // Pan from where the source is relative to the view: positive to the right.
    const side = d > 0.01 ? (-Math.sin(p.a) * dx + Math.cos(p.a) * dy) / d : 0
    audio.play(name, d, side)
  }
  const sfx = (name) => audio.play(name, 0, 0)

  // --- Player, enemies, combat ------------------------------------------------
  function message(text, t = 2.5) {
    G.msg = text
    G.msgT = t
  }

  function releasePointer() {
    if (document.pointerLockElement === canvas) {
      expectUnlock = true
      document.exitPointerLock()
    }
  }

  function hurtPlayer(dmg) {
    if (G.state !== 'play') return
    const p = G.p
    dmg = Math.round(dmg * diff().dmg)
    const saved = Math.min(p.armor, Math.floor(dmg / 3))
    p.armor -= saved
    p.hp = Math.max(0, p.hp - (dmg - saved))
    G.hurt = Math.min(1, G.hurt + 0.5)
    if (p.hp <= 0) {
      G.state = 'dead'
      G.stateT = 0
      G.automap = false
      sfx('playerDeath')
      releasePointer()
    } else sfx('playerPain')
  }

  function wake(e) {
    if (e.state === 'dead') return
    e.awake = true
    if (e.state === 'idle') e.state = 'chase'
    sfxAt(e.kind === 'cultist' ? 'cultistSight' : 'fiendSight', e.x, e.y)
  }

  function hurtEnemy(e, dmg) {
    if (e.state === 'dead') return
    e.hp -= dmg
    if (!e.awake) {
      e.awake = true
      e.state = 'chase'
    }
    if (e.hp <= 0) {
      e.state = 'dead'
      e.dieT = 0
      G.kills++
      sfxAt(e.kind === 'cultist' ? 'cultistDeath' : 'fiendDeath', e.x, e.y)
    } else if (Math.random() < (e.kind === 'cultist' ? 0.7 : 0.35)) {
      e.state = 'pain'
      e.t = 0.25
      sfxAt(e.kind === 'cultist' ? 'cultistPain' : 'fiendPain', e.x, e.y)
    }
  }

  function hurtBarrel(b, dmg) {
    if (b.hp <= 0) return
    b.hp -= dmg
    if (b.hp <= 0) b.fuse = 0.22
  }

  function explode(b) {
    G.ents.push({ type: 'fx', kind: 'boom', x: b.x, y: b.y, z: 0.05, t: 0, dur: 0.5, scale: 1.1, bright: true })
    G.blockCell[cellOf(b.x, b.y)] = 0
    b.remove = true
    sfxAt('barrel', b.x, b.y)
    G.boost = Math.max(G.boost, 0.5)
    const hit = (o, ox, oy) => {
      const d = Math.hypot(ox - b.x, oy - b.y)
      if (d >= 3 || !los(b.x, b.y, ox, oy)) return 0
      return Math.round(110 * (1 - d / 3))
    }
    const pd = hit(G.p, G.p.x, G.p.y)
    if (pd > 0) hurtPlayer(pd / diff().dmg) // barrels hurt the same on every difficulty
    for (const e of G.ents) {
      if (e === b) continue
      if (e.type === 'enemy' && e.state !== 'dead') {
        const d = hit(e, e.x, e.y)
        if (d > 0) hurtEnemy(e, d)
      } else if (e.type === 'barrel' && e.hp > 0) {
        const d = hit(e, e.x, e.y)
        if (d > 0) hurtBarrel(e, d)
      }
    }
  }

  function camera() {
    const dirX = Math.cos(G.p.a)
    const dirY = Math.sin(G.p.a)
    return { dirX, dirY, plX: -dirY * planeLen, plY: dirX * planeLen }
  }

  // The nearest shootable thing under screen column `col`, in front of the wall there.
  function targetAt(col, maxDist = Infinity) {
    const c = clamp(col | 0, 0, W - 1)
    const { dirX, dirY } = camera()
    let best = null
    let bestD = Math.min(zbuf[c], maxDist)
    for (const e of G.ents) {
      const live = (e.type === 'enemy' && e.state !== 'dead') || (e.type === 'barrel' && e.hp > 0)
      if (!live) continue
      const rx = e.x - G.p.x
      const ry = e.y - G.p.y
      const tY = dirX * rx + dirY * ry
      if (tY < 0.2 || tY >= bestD) continue
      const tX = (dirX * ry - dirY * rx) / planeLen
      const sx = (W / 2) * (1 + tX / tY)
      const size = (e.scale * S) / tY
      if (Math.abs(c - sx) < size * (e.type === 'barrel' ? 0.2 : 0.24)) {
        best = e
        bestD = tY
      }
    }
    return { e: best, d: bestD, col: c }
  }

  function puffAt(col, dist, kind) {
    const { dirX, dirY, plX, plY } = camera()
    const cam = (2 * col) / W - 1
    const rx = dirX + plX * cam
    const ry = dirY + plY * cam
    const d = Math.max(0.3, dist - 0.08)
    G.ents.push({ type: 'fx', kind, x: G.p.x + rx * d, y: G.p.y + ry * d, z: G.camZ - 0.12, t: 0, dur: 0.3, scale: 0.35, bright: kind === 'puff' })
  }

  function applyHits(hits) {
    for (const [e, dmg] of hits) {
      if (e.type === 'barrel') hurtBarrel(e, dmg)
      else hurtEnemy(e, dmg)
    }
  }

  const bestWeapon = (p) => (p.owned[2] && p.shells > 0 ? 3 : p.bullets > 0 ? 2 : 1)

  function switchTo(w) {
    const p = G.p
    if (!p.owned[w - 1]) return
    if (G.switchT >= 0) {
      G.pending = w
      return
    }
    if (w === p.weapon) return
    G.pending = w
    G.switchT = 0
  }

  function fire() {
    const p = G.p
    if (G.fireCool > 0 || G.state !== 'play' || G.switchT >= 0) return
    if ((p.weapon === 2 && p.bullets <= 0) || (p.weapon === 3 && p.shells <= 0)) {
      const b = bestWeapon(p)
      if (b !== p.weapon) switchTo(b)
      G.fireCool = 0.2
      return
    }
    G.atk = 0
    if (p.weapon === 1) {
      G.fireCool = 0.55
      const t = targetAt(W / 2, 1.4)
      if (t.e) {
        applyHits([[t.e, rand(5, 15)]])
        sfx('punch')
      } else sfx('fistSwing')
      return // the fist doesn't wake anything
    }
    const hits = new Map()
    const add = (col, dmg) => {
      const t = targetAt(col)
      if (t.e) {
        hits.set(t.e, (hits.get(t.e) || 0) + dmg)
        if (t.e.type === 'enemy') puffAt(t.col, t.d, 'blood')
      } else if (zbuf[t.col] < 40) puffAt(t.col, zbuf[t.col], 'puff')
    }
    if (p.weapon === 2) {
      p.bullets--
      G.fireCool = 0.38
      sfx('pistol')
      add(W / 2 + rand(-1, 1) * W * 0.012, rand(8, 16))
    } else {
      p.shells--
      G.fireCool = 0.95
      sfx('shotgun')
      for (let i = 0; i < 7; i++) add(W / 2 + rand(-1, 1) * W * 0.07, rand(6, 11))
    }
    applyHits(hits) // one hit per target, so one pain sound per blast
    G.flash = 0.07
    G.boost = Math.max(G.boost, 0.25)
    noiseAlert()
  }

  function use() {
    if (G.state !== 'play') return
    const p = G.p
    const dx = Math.cos(p.a)
    const dy = Math.sin(p.a)
    for (let d = 0.3; d <= 1.6; d += 0.1) {
      const cx = (p.x + dx * d) | 0
      const cy = (p.y + dy * d) | 0
      if (!inMap(cx, cy)) return
      const i = cy * G.mw + cx
      const t = G.tile[i]
      if (t === T.FLOOR) continue
      if (isDoorLike(t)) {
        if (G.door[i] >= 0.9) continue
        const lock = G.lock[i]
        if (lock && !p.keys[lock - 1]) {
          message(`You need the ${KEY_NAMES[lock - 1]} keycard`)
          sfx('grunt')
          return
        }
        if (!G.opening.has(i)) {
          G.opening.add(i)
          sfxAt('door', cx + 0.5, cy + 0.5)
        }
        return
      }
      if (t === T.EXIT) {
        sfx('switch')
        finishLevel()
        return
      }
      sfx('grunt')
      return
    }
  }

  function finishLevel() {
    G.state = LEVELS[G.index + 1] ? 'intermission' : 'victory'
    G.stateT = 0
    G.automap = false
    episode.totalTime += G.time
    episode.totalKills += G.kills
    episode.totalKillsMax += G.killsTotal
    releasePointer()
  }

  function advance() {
    if (G.stateT < SCREEN_DELAY) return
    if (G.state === 'dead') loadLevel(G.index, episode.entry)
    else if (G.state === 'intermission') loadLevel(G.index + 1, inventoryOf(G.p))
    else if (G.state === 'victory') newGame()
    else return
    sfx('menuSelect')
    lockPointer()
  }

  function updateEnemy(e, dt) {
    if (e.state === 'dead') {
      e.dieT += dt
      return
    }
    const p = G.p
    const dx = p.x - e.x
    const dy = p.y - e.y
    const dist = Math.hypot(dx, dy) || 0.001
    const D = diff()
    e.losT -= dt
    if (e.losT <= 0) {
      e.losT = 0.25
      e.sees = G.state === 'play' && dist < 20 && los(e.x, e.y, p.x, p.y)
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
      if (!e.fired && e.t <= 0.25) {
        e.fired = true
        if (e.kind === 'cultist') {
          sfxAt('cultistShot', e.x, e.y)
          if (los(e.x, e.y, p.x, p.y) && Math.random() < clamp(0.9 - dist * 0.06, 0.2, 0.85)) hurtPlayer(rand(4, 10))
        } else if (dist < 1.5) {
          sfxAt('claw', e.x, e.y)
          hurtPlayer(rand(8, 16))
        } else {
          const nx = dx / dist
          const ny = dy / dist
          const sp = 6 * D.fireball
          G.ents.push({ type: 'fireball', x: e.x + nx * 0.4, y: e.y + ny * 0.4, vx: nx * sp, vy: ny * sp, life: 6, scale: 0.35, z: 0.3 })
          sfxAt('fireballThrow', e.x, e.y)
        }
      }
      if (e.t <= 0) e.state = 'chase'
      return
    }
    e.state = 'chase'
    e.cool -= dt
    if (G.state !== 'play') return
    const range = e.kind === 'cultist' ? 14 : 16
    if (e.sees && e.cool <= 0 && dist < range) {
      e.state = 'attack'
      e.t = 0.6
      e.fired = false
      e.cool = rand(1.2, 2.6) * D.cool
      return
    }
    const keep = e.kind === 'cultist' ? 2.2 : 0.9
    if (dist <= keep) return
    const sp = (e.kind === 'cultist' ? 1.8 : 1.5) * D.speed * dt
    let tx = p.x
    let ty = p.y
    if (!(e.sees && dist < 3)) {
      const nc = nextCell(e)
      if (nc >= 0) {
        tx = (nc % G.mw) + 0.5
        ty = ((nc / G.mw) | 0) + 0.5
      }
    }
    const mx = tx - e.x
    const my = ty - e.y
    const ml = Math.hypot(mx, my) || 1
    const ox = e.x
    const oy = e.y
    move(e, e.x + (mx / ml) * sp, e.y + (my / ml) * sp, 0.3)
    if (e.x !== ox || e.y !== oy) e.walk += dt * 5
  }

  function pickup(e) {
    const p = G.p
    const D = diff()
    let took = true
    let gotAmmo = 0
    switch (e.kind) {
      case 'vial':
        if (p.hp >= 100) return
        p.hp = Math.min(100, p.hp + 10)
        message('Picked up a health vial.')
        break
      case 'medkit':
        if (p.hp >= 100) return
        p.hp = Math.min(100, p.hp + 25)
        message('Picked up a medkit.')
        break
      case 'mag':
      case 'ammobox': {
        if (p.bullets >= MAX_BULLETS) return
        p.bullets = Math.min(MAX_BULLETS, p.bullets + (e.kind === 'mag' ? 10 : 50) * D.ammo)
        message(e.kind === 'mag' ? 'Picked up a magazine.' : 'Picked up a box of ammo.')
        gotAmmo = 2
        break
      }
      case 'shells':
        if (p.shells >= MAX_SHELLS) return
        p.shells = Math.min(MAX_SHELLS, p.shells + 4 * D.ammo)
        message('Picked up some shells.')
        gotAmmo = 3
        break
      case 'shotgun':
        p.owned[2] = true
        p.shells = Math.min(MAX_SHELLS, p.shells + 8 * D.ammo)
        message('You got the shotgun!')
        sfx('weaponPickup')
        switchTo(3)
        took = false
        break
      case 'vest':
        if (p.armor >= 100) return
        p.armor = 100
        message('Picked up an armor vest.')
        break
      case 'bonus':
        p.armor = Math.min(200, p.armor + 10)
        message('Picked up an armor bonus.')
        break
      case 'key_r':
      case 'key_b':
      case 'key_y': {
        const k = { key_r: 0, key_b: 1, key_y: 2 }[e.kind]
        p.keys[k] = true
        message(`Picked up the ${KEY_NAMES[k]} keycard.`)
        break
      }
    }
    if (took) sfx('pickup')
    if (gotAmmo && p.weapon === 1 && p.owned[gotAmmo - 1]) switchTo(gotAmmo)
    e.remove = true
    G.items++
    G.bonus = 0.6
  }

  function update(dt) {
    const p = G.p
    const playing = G.state === 'play'
    G.stateT += dt
    if (playing) G.time += dt

    if (playing) {
      const turn = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)
      p.a += turn * 2.6 * dt + mouseDX * 0.0004 * cfg.sensitivity
      const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0)
      const strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)
      const run = cfg.alwaysRun !== !!(keys.ShiftLeft || keys.ShiftRight)
      const dx = Math.cos(p.a)
      const dy = Math.sin(p.a)
      const mx = dx * fwd - dy * strafe
      const my = dy * fwd + dx * strafe
      const len = Math.hypot(mx, my)
      if (len > 0) {
        const sp = (run ? 5.2 : 3.0) * dt
        move(p, p.x + (mx / len) * sp, p.y + (my / len) * sp, 0.25)
        G.bob += dt * (run ? 11 : 8)
      }
      G.moveAmt += ((len > 0 ? 1 : 0) - G.moveAmt) * Math.min(1, dt * 8)
      if (keys.Space || mouseHeld) fire()

      // Secret areas
      const ci = cellOf(p.x, p.y)
      const sid = G.secretId[ci]
      if (sid >= 0 && !G.secretsFound.has(sid)) {
        G.secretsFound.add(sid)
        message('You found a secret area!')
        sfx('secret')
      }
    } else {
      G.moveAmt = Math.max(0, G.moveAmt - dt * 4)
    }
    mouseDX = 0

    // Eye height: a gentle bob while walking, sinking to the floor on death.
    const bobOn = cfg.viewBob && !reduced
    const target = G.state === 'dead' ? 0.1 : 0.5 + (bobOn ? Math.sin(G.bob * 2) * 0.018 * G.moveAmt : 0)
    G.camZ += (target - G.camZ) * Math.min(1, dt * (G.state === 'dead' ? 3 : 12))

    // Weapon switching: lower, swap, raise.
    if (G.switchT >= 0) {
      const before = G.switchT
      G.switchT += dt
      if (before < 0.15 && G.switchT >= 0.15) p.weapon = G.pending
      if (G.switchT >= 0.3) {
        G.switchT = -1
        if (G.pending !== p.weapon) switchTo(G.pending)
      }
    }

    G.fireCool = Math.max(0, G.fireCool - dt)
    G.atk += dt
    G.flash = Math.max(0, G.flash - dt)
    G.boost = Math.max(0, G.boost - dt * 2.5)
    G.hurt = Math.max(0, G.hurt - dt * 1.5)
    G.bonus = Math.max(0, G.bonus - dt * 2)
    G.msgT = Math.max(0, G.msgT - dt)

    for (const i of G.opening) {
      G.door[i] = Math.min(1, G.door[i] + dt * 1.6)
      if (G.door[i] >= 1) G.opening.delete(i)
    }

    G.flowT -= dt
    if (G.flowT <= 0 || cellOf(p.x, p.y) !== G.flowCell) {
      G.flowT = 0.5
      buildFlow()
    }

    for (const e of G.ents) {
      if (e.type === 'enemy') updateEnemy(e, dt)
      else if (e.type === 'fireball') updateFireball(e, dt)
      else if (e.type === 'barrel') {
        if (e.fuse >= 0) {
          e.fuse -= dt
          if (e.fuse < 0 && !e.remove) explode(e)
        }
      } else if (e.type === 'fx') {
        e.t += dt
        if (e.t >= e.dur) e.remove = true
      } else if (e.type === 'item' && playing && Math.hypot(e.x - p.x, e.y - p.y) < 0.6) pickup(e)
    }
    if (G.ents.some((e) => e.remove)) G.ents = G.ents.filter((e) => !e.remove)
    updateLight()
  }

  function updateFireball(e, dt) {
    const p = G.p
    e.life -= dt
    e.x += e.vx * dt
    e.y += e.vy * dt
    const burst = () => {
      e.remove = true
      sfxAt('fireballHit', e.x, e.y)
      G.ents.push({ type: 'fx', kind: 'boom', x: e.x - e.vx * 0.02, y: e.y - e.vy * 0.02, z: 0.15, t: 0, dur: 0.35, scale: 0.6, bright: true })
    }
    if (G.state === 'play' && Math.hypot(e.x - p.x, e.y - p.y) < 0.45) {
      hurtPlayer(rand(10, 20))
      burst()
      return
    }
    for (const b of G.ents) {
      if (b.type === 'barrel' && b.hp > 0 && Math.hypot(e.x - b.x, e.y - b.y) < 0.4) {
        hurtBarrel(b, 20)
        burst()
        return
      }
    }
    if (solidAt(e.x, e.y) || e.life <= 0) burst()
  }

  // --- Rendering ------------------------------------------------------------
  function render3d() {
    const p = G.p
    const { dirX, dirY, plX, plY } = camera()
    buf.fill(0xff000000)
    const camZ = G.camZ
    const boost = G.boost
    const mw = G.mw
    const mh = G.mh
    const floors = TEX.floors
    const ceils = TEX.ceils
    const sky = TEX.sky

    // Sky columns
    for (let x = 0; x < W; x++) {
      const cam = (2 * x) / W - 1
      const ang = p.a + Math.atan(cam * planeLen)
      let u = ((ang / (Math.PI * 2)) * SKY_W * 2) % SKY_W
      if (u < 0) u += SKY_W
      skyU[x] = u | 0
    }

    const r0x = dirX - plX
    const r0y = dirY - plY
    const r1x = dirX + plX
    const r1y = dirY + plY

    // Floor rows (below the horizon) and ceiling rows (above it).
    for (let y = 0; y < VH; y++) {
      if (y === HZ) continue
      const isFloor = y > HZ
      const rowDist = isFloor ? (camZ * S) / (y - HZ) : ((1 - camZ) * S) / (HZ - y)
      const stepX = (rowDist * (r1x - r0x)) / W
      const stepY = (rowDist * (r1y - r0y)) / W
      let fx = p.x + rowDist * r0x
      let fy = p.y + rowDist * r0y
      const f = fog(rowDist)
      const row = y * W
      const skyRow = Math.min(SKY_H - 1, ((y * SKY_H) / HZ) | 0) * SKY_W
      for (let x = 0; x < W; x++, fx += stepX, fy += stepY) {
        const cx = fx | 0
        const cy = fy | 0
        if (fx < 0 || fy < 0 || cx >= mw || cy >= mh) continue
        const ci = cy * mw + cx
        const ti = (((fy * 64) & 63) << 6) | ((fx * 64) & 63)
        if (isFloor) {
          const tex = floors[G.outdoor[ci] ? G.outFloorTex : G.floorTex]
          buf[row + x] = shade(tex[ti], lv(light[ci] * f + boost))
        } else if (G.outdoor[ci]) {
          buf[row + x] = sky[skyRow + skyU[x]]
        } else if (G.lampCell[ci]) {
          buf[row + x] = ceils[CEIL_TEX.lamp][ti]
        } else {
          buf[row + x] = shade(ceils[G.ceilTex][ti], lv(light[ci] * f + boost))
        }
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
      let hit = -1
      let perp = 64
      let u = 0
      for (let i = 0; i < 128; i++) {
        if (sdx < sdy) { sdx += ddx; mx += stx; side = 0 } else { sdy += ddy; my += sty; side = 1 }
        if (mx < 0 || my < 0 || mx >= mw || my >= mh) break
        const ci = my * mw + mx
        const t = G.tile[ci]
        if (t === T.FLOOR) continue
        const d = side === 0 ? sdx - ddx : sdy - ddy
        let wx = side === 0 ? p.y + d * rdy : p.x + d * rdx
        wx -= Math.floor(wx)
        G.seen[ci] = 1
        if (isDoorLike(t)) {
          // A sliding door: the open part lets the ray through.
          const open = G.door[ci]
          if (wx < open) continue
          wx -= open
        }
        hit = ci
        perp = d
        u = wx
        break
      }
      zbuf[x] = perp
      if (hit < 0) continue
      const lineH = S / perp
      const top = HZ - (1 - camZ) * lineH
      const y0 = Math.max(0, Math.ceil(top))
      const y1 = Math.min(VH, Math.ceil(top + lineH))
      const texX = Math.min(63, (u * 64) | 0)
      const tex = TEX.walls[G.tex[hit]]
      // Light of the cell in front of the face.
      const fx = side === 0 ? mx - stx : mx
      const fy = side === 1 ? my - sty : my
      const cl = inMap(fx, fy) ? light[fy * mw + fx] : 0.5
      const l = lv((cl * fog(perp) + boost) * (side ? 0.82 : 1))
      const step = 64 / lineH
      let ty = (y0 - top) * step
      for (let y = y0; y < y1; y++) {
        buf[y * W + x] = shade(tex[((ty | 0) & 63) * 64 + texX], l)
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
      const spr = spriteFor(e)
      if (!spr) continue
      const ss = spr.s
      const tex = spr.d
      const sx = (W / 2) * (1 + tX / tY)
      const size = (e.scale * S) / tY
      const bottom = HZ + ((camZ - e.z) * S) / tY
      const top = bottom - size
      const left = sx - size / 2
      const x0 = Math.max(0, Math.ceil(left))
      const x1 = Math.min(W, Math.ceil(sx + size / 2))
      const y0 = Math.max(0, Math.ceil(top))
      const y1 = Math.min(VH, Math.ceil(bottom))
      const bright = e.bright || e.type === 'fireball' || e.type === 'torch'
      const l = lv(lightOf(e.x, e.y) * fog(tY) + boost)
      const k = ss / size
      for (let x = x0; x < x1; x++) {
        if (tY >= zbuf[x]) continue
        const tu = ((x - left) * k) | 0
        if (tu < 0 || tu >= ss) continue
        for (let y = y0; y < y1; y++) {
          const tv = ((y - top) * k) | 0
          if (tv < 0 || tv >= ss) continue
          const c = tex[tv * ss + tu]
          if (c >>> 24 < 128) continue
          buf[y * W + x] = bright ? c : shade(c, l)
        }
      }
    }
  }

  function spriteFor(e) {
    const t = G.time
    switch (e.type) {
      case 'fireball':
        return ((t * 12) | 0) & 1 ? SPR.fireball0 : SPR.fireball1
      case 'torch':
        return ((t * 8 + e.phase) | 0) & 1 ? SPR.torch0 : SPR.torch1
      case 'barrel':
        return SPR.barrel
      case 'item':
        if (e.kind.startsWith('key_')) return ((t * 3) | 0) & 1 ? SPR[e.kind] : SPR[e.kind + '_dim']
        return SPR[e.kind]
      case 'fx': {
        const f = e.t / e.dur
        if (e.kind === 'boom') return SPR['boom' + Math.min(3, (f * 4) | 0)]
        if (e.kind === 'blood') return SPR['blood' + Math.min(1, (f * 2) | 0)]
        return SPR['puff' + Math.min(2, (f * 3) | 0)]
      }
      case 'enemy': {
        const k = e.kind
        if (e.state === 'dead') return SPR[`${k}_die${Math.min(2, (e.dieT / 0.14) | 0)}`]
        if (e.state === 'pain') return SPR[`${k}_pain`]
        if (e.state === 'attack') {
          if (k === 'cultist') return e.t <= 0.25 && e.t > 0.13 ? SPR.cultist_fire : SPR.cultist_aim
          return e.t > 0.25 ? SPR.fiend_wind : SPR.fiend_throw
        }
        return SPR[`${k}_walk${(e.walk | 0) & 1}`]
      }
    }
    return null
  }

  function drawWeapon() {
    const p = G.p
    const u = VH / 160
    const amt = cfg.viewBob && !reduced ? G.moveAmt : 0
    const cx = W / 2 + Math.cos(G.bob) * 6 * u * amt
    let by = VH + Math.abs(Math.sin(G.bob)) * 5 * u * amt
    if (G.switchT >= 0) {
      const s = G.switchT < 0.15 ? G.switchT / 0.15 : 1 - (G.switchT - 0.15) / 0.15
      by += clamp(s, 0, 1) * 80 * u
    }
    const atk = G.atk
    wg.clearRect(0, 0, W, H)
    if (p.weapon === 1) drawFist(wg, cx, by, u, atk < 0.3 ? atk / 0.3 : 0)
    else if (p.weapon === 2) drawPistol(wg, cx, by + (atk < 0.1 ? (1 - atk / 0.1) * 4 * u : 0), u, atk < 0.12 ? 1 - atk / 0.12 : 0)
    else {
      const pump = atk > 0.3 && atk < 0.75 ? Math.sin(((atk - 0.3) / 0.45) * Math.PI) : 0
      drawShotgun(wg, cx, by + (atk < 0.12 ? (1 - atk / 0.12) * 8 * u : 0), u, pump)
    }
    // Darken the weapon to match the light where you stand.
    const l = clamp(lightOf(p.x, p.y) + G.boost, 0.2, 1)
    if (l < 1) {
      wg.globalCompositeOperation = 'source-atop'
      wg.fillStyle = `rgba(0,0,0,${(1 - l).toFixed(3)})`
      wg.fillRect(0, 0, W, H)
      wg.globalCompositeOperation = 'source-over'
    }
    g.drawImage(wCanvas, 0, 0)
    if (G.flash > 0 && p.weapon !== 1) {
      if (p.weapon === 2) drawFlash(g, cx, by - 66 * u, 14 * u)
      else drawFlash(g, cx, by - 82 * u, 22 * u)
    }
  }

  function drawBar() {
    const p = G.p
    drawStatusBar(barG, {
      ammo: p.weapon === 1 ? null : p.weapon === 2 ? p.bullets : p.shells,
      hp: p.hp, armor: p.armor, weapon: p.weapon, owned: p.owned, keys: p.keys,
      bullets: p.bullets, shells: p.shells, maxBullets: MAX_BULLETS, maxShells: MAX_SHELLS,
      hurt: G.hurt, time: G.time + G.stateT, dead: G.state === 'dead',
    }, barCanvas.width)
    g.fillStyle = '#2a2b2f'
    g.fillRect(0, VH, W, barH)
    g.fillStyle = '#6a6e76'
    g.fillRect(0, VH, W, 1)
    g.drawImage(barCanvas, ((W - barCanvas.width) / 2) | 0, VH)
  }

  // Text helpers (3x5 pixel font)
  const textScale = () => (W >= 320 ? 2 : 1)
  function centerText(str, y, color, scale = 1) {
    smallText(g, str, Math.round((W - smallWidth(str, scale)) / 2), y, color, scale)
  }

  function drawAutomap() {
    g.fillStyle = 'rgba(0,0,0,0.85)'
    g.fillRect(0, 0, W, VH)
    const cs = clamp(Math.floor(Math.min(W, VH) / 16), 3, 9)
    const p = G.p
    const ox = W / 2 - p.x * cs
    const oy = VH / 2 - p.y * cs
    const mw = G.mw
    const doorCol = ['#d8b040', '#ff3a2a', '#3a7aff', '#ffe040']
    for (let y = 0; y < G.mh; y++) {
      for (let x = 0; x < mw; x++) {
        const i = y * mw + x
        if (!G.seen[i]) continue
        const t = G.tile[i]
        const sx = ox + x * cs
        const sy = oy + y * cs
        if (sx < -cs || sy < -cs || sx > W || sy > VH) continue
        let col = '#a8443a'
        if (t === T.DOOR) col = G.door[i] >= 0.9 ? '#5a4a20' : doorCol[G.lock[i]]
        else if (t === T.EXIT) col = '#40e070'
        else if (t === T.SECRET && G.door[i] >= 0.9) col = '#7a3a5a'
        g.fillStyle = col
        // Draw the edges that face open floor.
        const open = (j, ok) => ok && G.tile[j] === T.FLOOR
        if (open(i - mw, y > 0)) g.fillRect(sx, sy, cs, 1)
        if (open(i + mw, y < G.mh - 1)) g.fillRect(sx, sy + cs - 1, cs, 1)
        if (open(i - 1, x > 0)) g.fillRect(sx, sy, 1, cs)
        if (open(i + 1, x < mw - 1)) g.fillRect(sx + cs - 1, sy, 1, cs)
        if (t === T.DOOR || t === T.EXIT) g.fillRect(sx + 1, sy + 1, cs - 2, cs - 2)
      }
    }
    // The player's arrow
    const px = W / 2
    const py = VH / 2
    const a = p.a
    const r = Math.max(3, cs * 0.8)
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.moveTo(px + Math.cos(a) * r, py + Math.sin(a) * r)
    g.lineTo(px + Math.cos(a + 2.5) * r * 0.7, py + Math.sin(a + 2.5) * r * 0.7)
    g.lineTo(px + Math.cos(a - 2.5) * r * 0.7, py + Math.sin(a - 2.5) * r * 0.7)
    g.closePath()
    g.fill()
    smallText(g, G.def.name, 4, 4, '#ffd040')
  }

  function dim(alpha, color = '0,0,0') {
    g.fillStyle = `rgba(${color},${alpha})`
    g.fillRect(0, 0, W, H)
  }

  function fmtTime(t) {
    const m = Math.floor(t / 60)
    const s = String(Math.floor(t % 60)).padStart(2, '0')
    return `${m}:${s}`
  }
  const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '--')

  function drawScreen(title, color, lines) {
    dim(0.72)
    const ts = textScale()
    const lh = 9 * ts
    const total = 14 * ts + lines.length * lh
    let y = Math.max(4, Math.round((H - total) / 2))
    centerText(title, y, color, ts === 2 ? 3 : 2)
    y += 14 * ts
    for (const line of lines) {
      if (line) centerText(line, y, '#e8e0d0', ts)
      y += lh
    }
  }

  function drawTitle() {
    dim(0.7)
    const ts = W >= 360 ? 2 : 1
    // Wide panels use text twice the size, so the logo shrinks to leave room for it above the status bar.
    const lw = Math.min(W - 16, ts === 2 ? 200 : 300)
    const lh = drawLogo(g, W / 2, 8, lw, performance.now() / 1000, reduced)
    const lines = ['Click to play', '', 'WASD move  Mouse turn', 'Click/Space fire  E use', '1 2 3 weapons  Shift run', 'Tab map  Esc menu']
    let y = 14 + lh
    for (const line of lines) {
      if (line) centerText(line, y, line === 'Click to play' ? '#ffd040' : '#e8e0d0', ts)
      y += 8 * ts
    }
  }

  function draw() {
    if (tooSmall) return drawTooSmall()
    if (!buf || !G) return
    render3d()
    g.putImageData(img, 0, 0)
    g.imageSmoothingEnabled = false
    if (G.state !== 'dead') drawWeapon()
    if (G.state === 'play' && !G.automap) {
      g.fillStyle = 'rgba(255,255,255,0.55)'
      g.fillRect(W / 2 - 2, HZ, 5, 1)
      g.fillRect(W / 2, HZ - 2, 1, 5)
    }
    if (G.hurt > 0) {
      g.fillStyle = `rgba(200,0,0,${(G.hurt * (reduced ? 0.25 : 0.45)).toFixed(3)})`
      g.fillRect(0, 0, W, VH)
    }
    if (G.bonus > 0) {
      g.fillStyle = `rgba(255,220,80,${(G.bonus * 0.25).toFixed(3)})`
      g.fillRect(0, 0, W, VH)
    }
    if (G.automap) drawAutomap()
    if (G.msgT > 0 && G.state === 'play') smallText(g, G.msg, 4, G.automap ? 12 : 4, '#ffd040')
    drawBar()

    if (G.state === 'dead') {
      dim(0.3, '120,0,0')
      drawScreen('YOU DIED', '#ff3a2a', [G.stateT >= SCREEN_DELAY ? 'Press Enter to restart the level' : ''])
    } else if (G.state === 'intermission') {
      drawScreen(`${G.def.name} cleared`, '#40e070', [
        `Kills    ${pct(G.kills, G.killsTotal)}`,
        `Items    ${pct(G.items, G.itemsTotal)}`,
        `Secrets  ${pct(G.secretsFound.size, G.secretsTotal)}`,
        `Time     ${fmtTime(G.time)}`,
        '',
        `Next: ${LEVELS[G.index + 1].name}`,
        G.stateT >= SCREEN_DELAY ? 'Press Enter' : '',
      ])
    } else if (G.state === 'victory') {
      drawScreen('VICTORY', '#ffd040', [
        'The Hell Gate is shut.',
        '',
        `Kills    ${pct(episode.totalKills, episode.totalKillsMax)}`,
        `Time     ${fmtTime(episode.totalTime)}`,
        '',
        G.stateT >= SCREEN_DELAY ? 'Press Enter for a new game' : '',
      ])
    }
    if (menu.open) drawMenu()
    else if (!focused) drawTitle()
  }

  // --- Esc menu -------------------------------------------------------------
  const MENU = [
    { id: 'resume', label: 'Resume', type: 'action' },
    { id: 'musicVolume', label: 'Music volume', type: 'slider', min: 0, max: 100, step: 10 },
    { id: 'sfxVolume', label: 'Sound volume', type: 'slider', min: 0, max: 100, step: 10 },
    { id: 'sensitivity', label: 'Mouse speed', type: 'slider', min: 1, max: 20, step: 1 },
    { id: 'difficulty', label: 'Difficulty', type: 'choice', options: ['easy', 'normal', 'hard'] },
    { id: 'alwaysRun', label: 'Always run', type: 'toggle' },
    { id: 'viewBob', label: 'View bob', type: 'toggle' },
    { id: 'restart', label: 'Restart level', type: 'action' },
    { id: 'newgame', label: 'New game', type: 'action' },
  ]
  const menu = { open: false, sel: 0, openedAt: 0 }

  function menuLayout() {
    const sc = W >= 360 ? 2 : 1
    const rowH = 9 * sc
    const titleH = 12 * sc
    const top = Math.max(2, Math.round((H - titleH - MENU.length * rowH) / 2))
    const pad = 8 * sc
    const barW = 40 * sc
    const right = Math.min(W - pad, Math.round(W / 2 + 90 * sc))
    const left = Math.max(pad, Math.round(W / 2 - 90 * sc))
    return {
      sc, rowH, top, left, right, barW,
      rows: MENU.map((item, i) => ({ item, y: top + titleH + i * rowH })),
      barX: right - barW,
    }
  }

  function drawMenu() {
    dim(0.78)
    const L = menuLayout()
    centerText('PAUSED', L.top, '#ff4a20', L.sc)
    L.rows.forEach(({ item, y }, i) => {
      const on = i === menu.sel
      if (on) {
        g.fillStyle = 'rgba(255,80,30,0.22)'
        g.fillRect(L.left - 3 * L.sc, y - 2 * L.sc, L.right - L.left + 6 * L.sc, L.rowH - L.sc)
      }
      const col = on ? '#ffd040' : '#e8e0d0'
      smallText(g, item.label, L.left, y, col, L.sc)
      if (item.type === 'slider') {
        const v = cfg[item.id]
        const f = (v - item.min) / (item.max - item.min)
        const bh = 5 * L.sc
        g.fillStyle = '#2a2a2e'
        g.fillRect(L.barX, y, L.barW, bh)
        g.fillStyle = on ? '#ff8a30' : '#a85a30'
        g.fillRect(L.barX, y, Math.round(L.barW * f), bh)
        g.fillStyle = '#ffffff'
        g.fillRect(L.barX + Math.round((L.barW - L.sc) * f), y - L.sc, L.sc, bh + 2 * L.sc)
        const vs = String(v)
        smallText(g, vs, L.barX - smallWidth(vs, L.sc) - 4 * L.sc, y, col, L.sc)
      } else if (item.type === 'choice' || item.type === 'toggle') {
        const vs = item.type === 'toggle' ? (cfg[item.id] ? 'On' : 'Off') : cfg[item.id]
        smallText(g, vs, L.right - smallWidth(vs, L.sc), y, col, L.sc)
      }
    })
  }

  function openMenu() {
    if (menu.open) return
    menu.open = true
    menu.sel = 0
    menu.openedAt = performance.now()
    clearInput()
    sfx('menuSelect')
    draw()
  }
  function closeMenu() {
    if (!menu.open) return
    menu.open = false
    sfx('menuSelect')
    last = performance.now()
    if (G.state === 'play' && focused) lockPointer()
    draw()
  }

  function changeItem(item, dir) {
    if (item.type === 'slider') {
      const v = clamp(cfg[item.id] + dir * item.step, item.min, item.max)
      if (v !== cfg[item.id]) {
        setSetting(item.id, v)
        sfx('menuMove')
      }
    } else if (item.type === 'choice') {
      const k = item.options.indexOf(cfg[item.id])
      const n = item.options.length
      setSetting(item.id, item.options[(k + dir + n) % n])
      sfx('menuMove')
    } else if (item.type === 'toggle') {
      setSetting(item.id, !cfg[item.id])
      sfx('menuMove')
    }
  }

  function activateItem(item) {
    if (item.id === 'resume') closeMenu()
    else if (item.id === 'restart') {
      loadLevel(G.index, episode.entry)
      closeMenu()
    } else if (item.id === 'newgame') {
      newGame()
      closeMenu()
    } else if (item.type === 'slider') return
    else changeItem(item, 1)
  }

  function menuKey(code) {
    const item = MENU[menu.sel]
    if (code === 'ArrowUp' || code === 'KeyW') {
      menu.sel = (menu.sel + MENU.length - 1) % MENU.length
      sfx('menuMove')
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      menu.sel = (menu.sel + 1) % MENU.length
      sfx('menuMove')
    } else if (code === 'ArrowLeft' || code === 'KeyA') changeItem(item, -1)
    else if (code === 'ArrowRight' || code === 'KeyD') changeItem(item, 1)
    else if (code === 'Enter' || code === 'Space') activateItem(item)
    else return false
    draw()
    return true
  }

  // Converts a mouse event to canvas pixels, with the same object-fit: contain math.
  function toCanvas(e) {
    const r = canvas.getBoundingClientRect()
    const k = Math.min(r.width / W, r.height / H) || 1
    const ox = (r.width - W * k) / 2
    const oy = (r.height - H * k) / 2
    return { x: (e.clientX - r.left - ox) / k, y: (e.clientY - r.top - oy) / k }
  }

  function menuRowAt(pt) {
    const L = menuLayout()
    for (let i = 0; i < L.rows.length; i++) {
      const y = L.rows[i].y
      if (pt.y >= y - 2 * L.sc && pt.y < y - 2 * L.sc + L.rowH && pt.x >= L.left - 4 * L.sc && pt.x <= L.right + 4 * L.sc) return { i, L }
    }
    return null
  }

  function menuMouseDown(e) {
    const pt = toCanvas(e)
    const hit = menuRowAt(pt)
    if (!hit) return
    menu.sel = hit.i
    const item = MENU[hit.i]
    const L = hit.L
    if (item.type === 'slider') {
      if (pt.x >= L.barX - 2 * L.sc && pt.x <= L.barX + L.barW + 2 * L.sc) {
        const f = clamp((pt.x - L.barX) / L.barW, 0, 1)
        const raw = item.min + f * (item.max - item.min)
        const v = clamp(Math.round(raw / item.step) * item.step, item.min, item.max)
        if (v !== cfg[item.id]) setSetting(item.id, v)
        sfx('menuMove')
      }
    } else activateItem(item)
    draw()
  }

  function menuMouseMove(e) {
    const hit = menuRowAt(toCanvas(e))
    if (hit && hit.i !== menu.sel) {
      menu.sel = hit.i
      draw()
    }
  }

  // --- Loop and input ---------------------------------------------------------
  const keys = Object.create(null)
  let mouseDX = 0
  let mouseHeld = false
  let focused = false
  let expectUnlock = false
  let wasLocked = false
  let raf = 0
  let last = 0

  function frame(now) {
    raf = 0
    if (!panelCtx.visible || !focused || tooSmall) {
      draw()
      return
    }
    const dt = Math.min(0.05, (now - last) / 1000 || 0)
    last = now
    if (!menu.open) update(dt)
    draw()
    raf = requestAnimationFrame(frame)
  }
  function start() {
    if (raf || !focused || !panelCtx.visible || tooSmall) return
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

  function lockPointer() {
    if (tooSmall || menu.open || !G || G.state !== 'play') return
    try {
      const r = canvas.requestPointerLock()
      if (r && r.catch) r.catch(() => {}) // Chrome refuses for about a second after Esc; the next click works.
    } catch {
      // Pointer lock isn't available: keyboard turning still works.
    }
  }

  const onKeyDown = (e) => {
    if (tooSmall || e.ctrlKey || e.metaKey || e.altKey) return
    audio.unlock()
    if (e.code === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      if (menu.open) {
        if (performance.now() - menu.openedAt > 250) closeMenu()
      } else openMenu()
      return
    }
    if (menu.open) {
      if (menuKey(e.code)) {
        e.preventDefault()
        e.stopPropagation()
      }
      return
    }
    if (!GAME_KEYS.has(e.code)) return
    // Tab only belongs to the game during play, so it can still move focus otherwise.
    if (e.code === 'Tab' && G.state !== 'play') return
    e.preventDefault()
    e.stopPropagation()
    keys[e.code] = true
    if (e.repeat) return
    if (G.state !== 'play') {
      if (e.code === 'Enter' || e.code === 'Space') advance()
      return
    }
    if (e.code === 'KeyE') use()
    else if (e.code === 'Digit1') switchTo(1)
    else if (e.code === 'Digit2') switchTo(2)
    else if (e.code === 'Digit3') switchTo(3)
    else if (e.code === 'Tab' || e.code === 'KeyM') G.automap = !G.automap
  }
  const onKeyUp = (e) => {
    if (GAME_KEYS.has(e.code)) {
      keys[e.code] = false
      if (!(e.code === 'Tab' && G.state !== 'play')) e.preventDefault()
    }
  }
  const onMouseDown = (e) => {
    if (e.button !== 0 || tooSmall) return
    audio.unlock()
    if (!focused) {
      canvas.focus()
      lockPointer()
      return
    }
    if (menu.open) {
      menuMouseDown(e)
      return
    }
    if (G.state !== 'play') {
      advance()
      return
    }
    // A click that has to capture the mouse only captures it, so it doesn't waste a shot.
    if (document.pointerLockElement !== canvas) {
      lockPointer()
      return
    }
    mouseHeld = true
  }
  const onMouseUp = () => (mouseHeld = false)
  const onMouseMove = (e) => {
    if (document.pointerLockElement === canvas) mouseDX += e.movementX
    else if (menu.open) menuMouseMove(e)
  }
  const onLockChange = () => {
    const locked = document.pointerLockElement === canvas
    if (!locked && wasLocked) {
      if (expectUnlock) expectUnlock = false
      else if (focused && !menu.open) openMenu() // the browser took Esc to release the mouse
    }
    wasLocked = locked
  }
  const onFocus = () => {
    focused = true
    if (!tooSmall) audio.resume()
    start()
  }
  const onBlur = () => {
    focused = false
    clearInput()
    releasePointer()
    audio.suspend()
    stop()
  }
  const onWindowBlur = () => canvas.blur()
  const onContext = (e) => e.preventDefault()

  canvas.addEventListener('keydown', onKeyDown)
  canvas.addEventListener('keyup', onKeyUp)
  canvas.addEventListener('mousedown', onMouseDown)
  canvas.addEventListener('mousemove', onMouseMove)
  canvas.addEventListener('focus', onFocus)
  canvas.addEventListener('blur', onBlur)
  canvas.addEventListener('contextmenu', onContext)
  window.addEventListener('mouseup', onMouseUp)
  window.addEventListener('blur', onWindowBlur)
  document.addEventListener('pointerlockchange', onLockChange)

  newGame()
  const ro = new ResizeObserver(() => resize(root.clientWidth, root.clientHeight))
  ro.observe(root)
  resize(root.clientWidth || 320, root.clientHeight || 200)

  const visSub = panelCtx.onDidChangeVisibility((v) => {
    if (v) {
      start()
      draw()
    } else canvas.blur()
  })

  // A hook for tests only.
  if (globalThis.__INFERNAL_TEST__) {
    root.__infernal = {
      get G() { return G },
      get episode() { return episode },
      get menu() { return menu },
      get cfg() { return cfg },
      get W() { return W },
      get tooSmall() { return tooSmall },
      audio, keys, loadLevel, newGame, update, draw, openMenu, closeMenu, menuKey, fire, use,
      finishLevel, advance, hurtPlayer, explode, setFocused: (f) => (f ? onFocus() : onBlur()),
      input: { onKeyDown, onKeyUp, onMouseDown, onMouseMove, onLockChange },
    }
  }

  return () => {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    ro.disconnect()
    visSub.dispose()
    reducedSub.dispose()
    settingsSub.dispose()
    window.removeEventListener('mouseup', onMouseUp)
    window.removeEventListener('blur', onWindowBlur)
    document.removeEventListener('pointerlockchange', onLockChange)
    if (document.pointerLockElement === canvas) {
      expectUnlock = true
      document.exitPointerLock()
    }
    audio.dispose()
    root.remove()
  }
}

// Exported for tests.
export { rgb as _rgb }
