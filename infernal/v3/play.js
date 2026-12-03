// Infernal v3: the panel. It connects the game rules (game.js) to the 3D renderer, the flat layer
// (hud.js), sound, settings and input, and runs the frame loop.

import { createGame, DIFFICULTY } from './game.js'
import { createRenderer } from './render-gl.js'
import { createHud, barHeight, HUD_H } from './hud.js'
import { viewOf, TUNING } from './sim.js'
import { LEVELS } from './levels.js'
import { T, LAVA_TEX, V3_FLOOR_TEX, CLOSET_TEX, V3_CEIL_TEX } from './world.js'
import { PROPS, propSprite } from './props.js'
import { buildPropSprites, buildV3Walls, buildV3Floors, buildV3Ceils } from './props-art.js'
import { buildAct1Sprites, secretVariant, lavaTexture, ashTexture } from './art3.js'
import { SFX3 } from './sfx3.js'
import { createScore } from './music3.js'
import { PROGRESS_KEY, readProgress, recordFinish, isUnlocked, nextLevel, markCount } from './progress.js'
import { buildTextures, buildSprites } from '../art.js'
import { createAudio } from '../audio.js'

const CSS = `
.infernal3-root { flex: 1; min-width: 0; min-height: 0; position: relative; overflow: hidden; background: #000; }
.infernal3-stage { position: absolute; }
.infernal3-canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block;
  image-rendering: pixelated; outline: none; cursor: crosshair; }
.infernal3-error { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  padding: 16px; color: #ffd040; font: 13px var(--tk-font-mono, monospace); text-align: center; overflow-wrap: anywhere; }
`

// Keys the panel takes while it has focus. Ctrl and Alt combinations are left alone for Tinkr.
const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Comma', 'Period',
  'KeyR', 'KeyF', 'Space', 'KeyX', 'ShiftLeft', 'ShiftRight', 'KeyC', 'KeyZ', 'KeyE', 'KeyQ', 'KeyM', 'KeyP',
  'Digit1', 'Digit2', 'Digit3', 'Enter', 'Tab',
])
const DETAILS = [200, 300, 400]
// The smallest on-screen size, in screen pixels per HUD pixel, at which the game is still playable.
const MIN_SCALE = 0.7
const MAX_LIGHTS = 16

const MENU = [
  { id: 'resume', label: 'Resume', type: 'action' },
  { id: 'musicVolume', label: 'Music volume', type: 'slider', min: 0, max: 100, step: 10 },
  { id: 'sfxVolume', label: 'Sound volume', type: 'slider', min: 0, max: 100, step: 10 },
  { id: 'sensitivity', label: 'Mouse speed', type: 'slider', min: 1, max: 20, step: 1 },
  { id: 'keyboardTurnSpeed', label: 'Key turn speed', type: 'slider', min: 1, max: 20, step: 1 },
  { id: 'invertMouse', label: 'Invert mouse', type: 'toggle' },
  { id: 'aimAssist', label: 'Aim assist', type: 'toggle' },
  { id: 'difficulty', label: 'Difficulty', type: 'choice', options: ['easy', 'normal', 'hard'] },
  { id: 'detail', label: 'Detail', type: 'choice', options: DETAILS },
  { id: 'viewBob', label: 'View bob', type: 'toggle' },
  { id: 'screenShake', label: 'Screen shake', type: 'toggle' },
  { id: 'restart', label: 'Restart level', type: 'action' },
  { id: 'quit', label: 'Quit to title', type: 'action' },
]

const DIFFICULTY_ITEM = MENU.find((m) => m.id === 'difficulty')
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

/** @param {import('../../tinkr-api').TinkrApi} api */
export function mountPlay(api, el, panelCtx) {
  const style = api.styles.add(CSS)
  const root = document.createElement('div')
  root.className = 'infernal3-root'
  const stage = document.createElement('div')
  stage.className = 'infernal3-stage'
  const glCanvas = document.createElement('canvas')
  glCanvas.className = 'infernal3-canvas'
  const canvas = document.createElement('canvas') // the flat layer, on top; it takes the input
  canvas.className = 'infernal3-canvas'
  canvas.tabIndex = 0
  stage.append(glCanvas, canvas)
  root.append(stage)
  el.append(root)

  // --- Settings -----------------------------------------------------------------
  const cfg = {}
  const num = (key, def, lo, hi) => {
    const v = Number(api.settings.get(key) ?? def)
    return Number.isFinite(v) ? clamp(v, lo, hi) : def
  }
  const audio = createAudio({ extraSfx: SFX3, score: createScore() })
  function loadSettings() {
    cfg.musicVolume = num('musicVolume', 50, 0, 100)
    cfg.sfxVolume = num('sfxVolume', 70, 0, 100)
    cfg.sensitivity = num('sensitivity', 6, 1, 20)
    cfg.keyboardTurnSpeed = num('keyboardTurnSpeed', 10, 1, 20)
    cfg.invertMouse = api.settings.get('invertMouse') === true
    cfg.aimAssist = api.settings.get('aimAssist') !== false
    const d = api.settings.get('difficulty')
    cfg.difficulty = d in DIFFICULTY ? d : 'normal'
    const detail = Number(api.settings.get('detail'))
    cfg.detail = DETAILS.includes(detail) ? detail : 300
    cfg.viewBob = api.settings.get('viewBob') !== false
    cfg.screenShake = api.settings.get('screenShake') !== false
    audio.setMusicVolume(cfg.musicVolume)
    audio.setSfxVolume(cfg.sfxVolume)
  }
  loadSettings()
  const settingsSub = api.settings.onDidChange(() => {
    const before = cfg.detail
    loadSettings()
    if (cfg.detail !== before) resize()
    draw()
  })
  function setSetting(key, value) {
    cfg[key] = value
    if (key === 'musicVolume') audio.setMusicVolume(value)
    if (key === 'sfxVolume') audio.setSfxVolume(value)
    if (key === 'detail') resize()
    // Detail is a "select" setting, which stores text.
    Promise.resolve(api.settings.set(key, key === 'detail' ? String(value) : value)).catch((err) => api.log.warn('Could not save setting', key, err))
  }
  let reduced = api.app.reducedMotion()
  const reducedSub = api.app.onDidChangeReducedMotion(() => (reduced = api.app.reducedMotion()))

  // --- Game, renderer, flat layer -------------------------------------------------
  const game = createGame({
    levels: LEVELS,
    settings: () => ({
      difficulty: cfg.difficulty, aimAssist: cfg.aimAssist, mouseSpeed: cfg.sensitivity,
      keyTurnSpeed: cfg.keyboardTurnSpeed, invertMouse: cfg.invertMouse,
    }),
  })
  const hud = createHud(canvas)
  let renderer = null
  try {
    renderer = createRenderer(glCanvas, game.G.world, {
      textures: withLava(buildTextures()), sprites: { ...buildSprites(), ...buildAct1Sprites(), ...buildPropSprites() }, secretVariant,
    })
  } catch (err) {
    api.log.error('Infernal v3: could not start the renderer', err)
    const msg = document.createElement('div')
    msg.className = 'infernal3-error'
    msg.textContent = `Infernal v3 needs WebGL2, which couldn't start here: ${err && err.message ? err.message : err}`
    root.append(msg)
  }

  // --- Size -------------------------------------------------------------------------
  let W = 0
  // True while the panel is too small to play. The game stays paused and a short message is shown.
  let tooSmall = false
  // 'title' and 'select' are lists drawn over a still level; 'play' is the game.
  const front = { screen: 'title', sel: 0 }

  function resize() {
    const cw = root.clientWidth
    const ch = root.clientHeight
    if (!cw || !ch) return
    const nw = clamp(Math.round((HUD_H * cw) / ch), 160, 1200)
    const k = Math.min(cw / nw, ch / HUD_H)
    if (k < MIN_SCALE) {
      if (!tooSmall) {
        tooSmall = true
        clearInput()
        releasePointer()
        audio.suspend()
        stop()
      }
      stage.style.cssText = 'left: 0; top: 0; width: 100%; height: 100%'
      glCanvas.style.display = 'none'
      hud.drawTooSmall(cw, ch)
      return
    }
    if (tooSmall) {
      tooSmall = false
      glCanvas.style.display = ''
      if (focused) audio.resume()
    }
    W = nw
    stage.style.cssText = `left: ${Math.round((cw - W * k) / 2)}px; top: ${Math.round((ch - HUD_H * k) / 2)}px; width: ${Math.round(W * k)}px; height: ${Math.round(HUD_H * k)}px`
    hud.resize(W)
    layoutView()
    draw()
    start()
  }

  // The 3D view stops where the status bar starts, so the crosshair is in its middle. The title and
  // level select have no status bar, so there it fills the panel.
  function layoutView() {
    if (!W || tooSmall) return
    const viewShare = front.screen === 'play' ? (HUD_H - barHeight(W)) / HUD_H : 1
    glCanvas.style.height = `${viewShare * 100}%`
    if (renderer) renderer.resize(Math.round((cfg.detail * W) / HUD_H), Math.round(cfg.detail * viewShare))
  }

  // --- What to draw -------------------------------------------------------------------
  let time = 0
  const flicker = (t) => (reduced ? 0.55 : 0.45 + 0.25 * Math.sin(time * 17 + t.phase * 3) * Math.sin(time * 7.3 + t.phase))

  // Lava goes after the shared floor textures, at LAVA_TEX.
  // v3's own textures go after the shared ones: walls from CLOSET_TEX, floors from LAVA_TEX, ceilings
  // from 3. world.js holds the numbers.
  function withLava(t) {
    const floors = [...t.floors]
    floors[LAVA_TEX] = lavaTexture()
    floors[V3_FLOOR_TEX.ash] = ashTexture()
    buildV3Floors().forEach((f, k) => (floors[V3_FLOOR_TEX.concrete + k] = f))
    const walls = [...t.walls]
    buildV3Walls().forEach((w, k) => (walls[CLOSET_TEX + k] = w))
    const ceils = [...t.ceils]
    buildV3Ceils().forEach((c, k) => (ceils[V3_CEIL_TEX.concrete + k] = c))
    return { ...t, walls, floors, ceils }
  }

  function spriteName(e) {
    const t = game.G.time
    switch (e.type) {
      case 'fireball':
        return ((t * 12) | 0) & 1 ? 'fireball0' : 'fireball1'
      case 'torch':
        return ((time * 8 + e.phase) | 0) & 1 ? 'torch0' : 'torch1'
      case 'prop':
        return propSprite(e.kind, time, e.phase)
      case 'barrel':
        return 'barrel'
      case 'orb':
        return `${e.reflected ? 'orbback' : 'orb'}${((t * 10) | 0) & 1}`
      case 'bolt':
        return ((t * 16) | 0) & 1 ? 'bolt0' : 'bolt1'
      case 'item':
        if (e.kind.startsWith('key_')) return ((t * 3) | 0) & 1 ? e.kind : `${e.kind}_dim`
        return e.kind
      case 'fx': {
        const f = e.t / e.dur
        if (e.kind === 'boom') return 'boom' + Math.min(3, (f * 4) | 0)
        if (e.kind === 'blood') return 'blood' + Math.min(1, (f * 2) | 0)
        return 'puff' + Math.min(2, (f * 3) | 0)
      }
      case 'enemy': {
        const k = e.kind
        if (e.state === 'dead') return `${k}_die${Math.min(2, (e.dieT / 0.14) | 0)}`
        if (e.state === 'pain') return `${k}_pain`
        if (k === 'warden') {
          if (e.state === 'aim') return 'warden_aim'
          if (e.state === 'rakeWarn') return 'warden_aim'
          if (e.state === 'volley' || e.state === 'rake') return ((t * 12) | 0) & 1 ? 'warden_fire' : 'warden_aim'
          if (e.state === 'cast' || e.state === 'stomp' || e.state === 'brand') return 'warden_cast'
          if (e.state === 'stun') return 'warden_pain'
          if (e.state === 'shield') return 'warden_walk0'
        } else if (e.state === 'attack') {
          if (k === 'cultist') return e.t <= 0.25 && e.t > 0.13 ? 'cultist_fire' : 'cultist_aim'
          if (k === 'hound') return e.t > 0.12 ? 'hound_wind' : 'hound_bite'
          return e.t > 0.25 ? 'fiend_wind' : 'fiend_throw'
        }
        return `${k}_walk${(e.walk | 0) & 1}`
      }
    }
    return null
  }

  // A stomp's shockwave: flames around a growing ring, each on the floor where it is.
  function drawWave(s, sprites, lights) {
    const w = game.G.world
    const n = Math.max(8, Math.min(96, Math.ceil((2 * Math.PI * s.r) / 0.45)))
    const frame = ((time * 12) | 0) & 1 ? 'fireball0' : 'fireball1'
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI
      const x = s.x + Math.cos(a) * s.r
      const y = s.y + Math.sin(a) * s.r
      if (x < 0 || y < 0 || x >= w.mw || y >= w.mh) continue
      const i = Math.floor(y) * w.mw + Math.floor(x)
      if (w.tile[i] !== T.FLOOR) continue
      sprites.push({ x, y, z: w.floorH[i], name: frame, scale: 0.35, bright: true })
    }
    lights.push({ x: s.x, y: s.y, z: s.z + 0.3, color: [1, 0.5, 0.15], radius: s.r + 1.5, intensity: 0.5 * (1 - s.r / s.max) })
  }

  // A brand: rune stones around a circle on the floor, pulsing faster as it nears eruption.
  function drawBrand(s, sprites, lights) {
    const left = Math.max(0, s.fuse - s.t)
    const rate = 4 + 18 * (1 - left / s.fuse)
    const frame = ((time * rate) | 0) & 1 ? 'brand1' : 'brand0'
    const n = 10
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI + time * 0.6
      sprites.push({ x: s.x + Math.cos(a) * s.radius, y: s.y + Math.sin(a) * s.radius, z: s.z, name: frame, scale: 0.3, bright: true })
    }
    sprites.push({ x: s.x, y: s.y, z: s.z, name: frame, scale: 0.22, bright: true })
    lights.push({ x: s.x, y: s.y, z: s.z + 0.2, color: [1, 0.15, 0.1], radius: 2, intensity: 0.4 + 0.8 * (1 - left / s.fuse) })
  }

  // Before a rake: a line of rune stones from the Warden along the edge where the stream starts,
  // and a shorter one along where it ends, so you can see which way it will sweep.
  function drawRakeLine(e, sprites) {
    const w = game.G.world
    const arc = (100 * Math.PI) / 180
    const frame = ((time * 10) | 0) & 1 ? 'brand1' : 'brand0'
    for (const [edge, len] of [[-0.5, 10], [0.5, 3]]) {
      const a = e.aimed + e.dir * arc * edge
      for (let d = 1; d <= len; d += 0.5) {
        const x = e.x + Math.cos(a) * d
        const y = e.y + Math.sin(a) * d
        if (x < 0 || y < 0 || x >= w.mw || y >= w.mh) break
        const i = Math.floor(y) * w.mw + Math.floor(x)
        if (w.tile[i] !== T.FLOOR) break
        sprites.push({ x, y, z: w.floorH[i], name: frame, scale: 0.34, bright: true })
      }
    }
  }

  function scene() {
    const G = game.G
    const me = G.sim.player
    const sprites = []
    const lights = []
    const torches = []
    if (G.flash > 0) lights.push({ x: me.x, y: me.y, z: me.z + 0.6, color: [1, 0.8, 0.45], radius: 5, intensity: 0.4 })
    for (const e of G.ents) {
      if (e.type === 'wave') {
        drawWave(e, sprites, lights)
        continue
      }
      if (e.type === 'brand') {
        drawBrand(e, sprites, lights)
        continue
      }
      const name = spriteName(e)
      const shot = e.type === 'fireball' || e.type === 'orb' || e.type === 'bolt'
      const bright = e.bright || shot || e.type === 'torch' || (e.type === 'item' && e.kind === 'shard') || (e.type === 'prop' && !!PROPS[e.kind].light?.flicker)
      // A health shard blinks just before it goes.
      if (e.life !== undefined && e.type === 'item' && e.life < 1 && ((e.life * 8) | 0) & 1) continue
      // A shot's height is its middle; sprites are placed by their feet.
      sprites.push({ x: e.x, y: e.y, z: shot ? e.z - e.scale / 2 : e.z, name, scale: e.scale, bright, flash: e.hit > 0 })
      if (e.type === 'fireball') lights.push({ x: e.x, y: e.y, z: e.z, color: [1, 0.45, 0.15], radius: 3, intensity: 0.6 })
      else if (e.type === 'bolt') lights.push({ x: e.x, y: e.y, z: e.z, color: [1, 0.2, 0.1], radius: 2.2, intensity: 1 })
      else if (e.type === 'orb') lights.push({ x: e.x, y: e.y, z: e.z, color: e.reflected ? [0.3, 1, 0.5] : [0.7, 0.3, 1], radius: 3, intensity: 0.7 })
      else if (e.type === 'fx' && e.kind === 'boom') lights.push({ x: e.x, y: e.y, z: e.z + 0.4, color: [1, 0.6, 0.25], radius: 2 + 3 * e.scale, intensity: 0.7 * (1 - e.t / e.dur) })
      else if (e.type === 'torch' || (e.type === 'prop' && PROPS[e.kind].light?.flicker)) torches.push(e)
      else if (e.type === 'enemy' && e.state !== 'dead') {
        // The glow that warns of a rifle shot.
        // The glow that warns of a rifle shot, brighter the closer it is.
        if (e.kind === 'cultist' && e.state === 'attack' && e.t > 0.25) {
          const k = 1 - (e.t - 0.25) / 0.65
          lights.push({ x: e.x, y: e.y, z: e.z + e.scale * 0.7, color: [1, 0.15, 0.1], radius: 1.6 + 1.2 * k, intensity: 0.6 + 1.2 * k })
        }
        if (e.kind === 'warden' && e.state === 'aim') lights.push({ x: e.x, y: e.y, z: e.z + e.scale * 0.7, color: [1, 0.15, 0.1], radius: 1.8, intensity: 0.9 })
        // A fiend's fireball catching light in its hand before the throw.
        if (e.kind === 'fiend' && e.state === 'attack' && e.t > 0.25) {
          const k = 1 - (e.t - 0.25) / 0.65
          lights.push({ x: e.x, y: e.y, z: e.z + e.scale * 0.8, color: [1, 0.5, 0.12], radius: 1.5 + 1.5 * k, intensity: 0.5 + 1 * k })
        }
        // A hound's growl wind-up: a red glow low down.
        if (e.kind === 'hound' && e.state === 'attack' && e.t > 0.12) lights.push({ x: e.x, y: e.y, z: e.z + 0.4, color: [1, 0.2, 0.08], radius: 1.4, intensity: 0.8 })
        // A stomp's wind-up glows orange at the feet.
        if (e.kind === 'warden' && e.state === 'stomp') lights.push({ x: e.x, y: e.y, z: e.z + 0.2, color: [1, 0.5, 0.1], radius: 3, intensity: 1 })
        // A rake's wind-up glows white-hot, brighter as it's about to fire, and marks where it starts.
        if (e.kind === 'warden' && e.state === 'rakeWarn') {
          const k = 1 - Math.max(0, e.t) / 1.1
          lights.push({ x: e.x, y: e.y, z: e.z + e.scale * 0.7, color: [1, 0.85, 0.7], radius: 2 + 2 * k, intensity: 0.4 + 1.2 * k })
          drawRakeLine(e, sprites)
        }
        if (e.kind === 'warden' && e.state === 'brand') lights.push({ x: e.x, y: e.y, z: e.z + e.scale * 0.8, color: [1, 0.2, 0.15], radius: 3, intensity: 1 })
        if (e.shielded) {
          // Just in front of the Warden, so it covers them from where you stand.
          const d = Math.hypot(me.x - e.x, me.y - e.y) || 1
          sprites.push({ x: e.x + ((me.x - e.x) / d) * 0.1, y: e.y + ((me.y - e.y) / d) * 0.1, z: e.z, name: `shield${((time * 6) | 0) & 1}`, scale: 1.8, bright: true })
        }
      }
    }
    // The renderer takes 16 lights: what's moving first, then the nearest torches.
    torches.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))
    for (const t of torches) {
      if (lights.length >= MAX_LIGHTS) break
      const l = t.type === 'prop' ? PROPS[t.kind].light : null
      if (l) lights.push({ x: t.x, y: t.y, z: t.z + t.scale * 0.7, color: l.color, radius: l.radius, intensity: flicker(t) * (0.6 + l.strength) })
      else lights.push({ x: t.x, y: t.y, z: t.z + 0.7, color: [1, 0.55, 0.2], radius: 4, intensity: flicker(t) })
    }
    return { sprites, lights }
  }

  const bobOn = () => cfg.viewBob && !reduced

  function camera() {
    const G = game.G
    const v = viewOf(G.sim, reduced)
    if (bobOn()) v.z += Math.sin(G.bob * 2) * 0.018 * G.moveAmt
    // When you die, the view sinks to the floor.
    if (G.state === 'dead') v.z += (G.sim.player.z + 0.1 - v.z) * (1 - Math.exp(-3 * G.stateT))
    if (cfg.screenShake && !reduced && G.shake > 0) {
      v.yaw += Math.sin(time * 47) * 0.012 * G.shake
      v.pitch += Math.sin(time * 61) * 0.01 * G.shake
    }
    return { ...v, time }
  }

  const perf = { on: false, frames: 0, acc: 0, draw: 0, text: null }

  function draw() {
    if (!W) return
    if (tooSmall) return hud.drawTooSmall(canvas.width, canvas.height)
    const G = game.G
    if (renderer && !renderer.lost) renderer.render(camera(), scene())
    const warden = game.boss()
    const me = G.sim.player
    const here = G.world.light[Math.floor(me.y) * G.world.mw + Math.floor(me.x)]
    hud.draw(G, game.levels, game.run, {
      screen: screenView(),
      objective: game.objective(),
      boss: warden && warden.awake && warden.state !== 'dead' ? warden : null,
      light: here + (G.flash > 0 ? 0.3 : 0),
      bobOn: bobOn(),
      reduced,
      focused,
      menu: menu.open ? { items: MENU, selected: menu.sel, values: cfg } : null,
      perf: perf.on ? perf.text : null,
      notice: renderer && renderer.lost ? 'Graphics reset, recovering...' : null,
    })
  }

  // --- What the game asked for ------------------------------------------------------
  function handleEvents() {
    for (const e of game.drainEvents()) {
      if (e.type === 'sfx') audio.play(e.name, e.dist, e.side)
      else if (e.type === 'release') releasePointer()
      else if (e.type === 'fight') audio.setFight(e.on)
      else if (e.type === 'finished') saveProgress(e)
      else if (e.type === 'level') {
        if (renderer) renderer.setWorld(game.G.world)
        audio.playMusic(game.G.def.music)
      }
    }
  }
  const sfx = (name) => audio.play(name, 0, 0)

  // --- Saving, the title menu and level select ------------------------------------------
  let progress = readProgress(api.settings.get(PROGRESS_KEY))
  function saveProgress(finished) {
    progress = recordFinish(progress, finished, cfg.difficulty)
    Promise.resolve(api.settings.set(PROGRESS_KEY, JSON.stringify(progress))).catch((err) => api.log.warn('Could not save progress', err))
  }

  function listRows() {
    if (front.screen === 'title') {
      const rows = [{ label: 'New game', run: () => play(0) }, { label: 'Level select', run: () => show('select') }]
      if (Object.keys(progress.levels).length) {
        const i = nextLevel(progress, LEVELS)
        rows.unshift({ label: 'Continue', note: `${LEVELS[i].id} ${LEVELS[i].name}`, run: () => play(i) })
      }
      return rows
    }
    const rows = LEVELS.map((l, i) => {
      const done = progress.levels[l.id]
      const open = isUnlocked(progress, LEVELS, i)
      return { label: `${l.id} ${l.name}`, note: done ? `${markCount(done)}/3 marks` : open ? '' : 'locked', off: !open, run: () => play(i) }
    })
    rows.push({ label: 'Back', run: () => show('title') })
    return rows
  }

  const screenView = () => (front.screen === 'play' ? null : { kind: front.screen, rows: listRows(), selected: front.sel, difficulty: cfg.difficulty })

  function show(screen) {
    front.screen = screen
    front.sel = 0
    layoutView()
    audio.setFight(false)
    draw()
  }

  function play(index) {
    front.screen = 'play'
    layoutView()
    game.newGame(index)
    handleEvents()
    clearInput()
    last = performance.now()
    lockPointer()
    draw()
  }

  function choose(i) {
    const row = listRows()[i]
    if (!row || row.off) return
    sfx('menuSelect')
    row.run()
  }

  function listKey(code) {
    const n = listRows().length
    if (code === 'ArrowUp' || code === 'KeyW') front.sel = (front.sel + n - 1) % n
    else if (code === 'ArrowDown' || code === 'KeyS') front.sel = (front.sel + 1) % n
    else if (code === 'ArrowLeft' || code === 'KeyA') changeItem(DIFFICULTY_ITEM, -1)
    else if (code === 'ArrowRight' || code === 'KeyD') changeItem(DIFFICULTY_ITEM, 1)
    else if (code === 'Enter' || code === 'Space') return choose(front.sel), true
    else if (code === 'Escape' && front.screen === 'select') show('title')
    else return false
    sfx('menuMove')
    draw()
    return true
  }

  // --- The menu -----------------------------------------------------------------------
  const menu = { open: false, sel: 0, openedAt: 0 }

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
    if (focused) lockPointer()
    draw()
  }

  function changeItem(item, dir) {
    if (item.type === 'slider') {
      const v = clamp(cfg[item.id] + dir * item.step, item.min, item.max)
      if (v === cfg[item.id]) return
      setSetting(item.id, v)
    } else if (item.type === 'choice') {
      const n = item.options.length
      setSetting(item.id, item.options[(item.options.indexOf(cfg[item.id]) + dir + n) % n])
    } else if (item.type === 'toggle') setSetting(item.id, !cfg[item.id])
    else return
    sfx('menuMove')
  }

  function activateItem(item) {
    if (item.id === 'resume') closeMenu()
    else if (item.id === 'restart') {
      game.restartLevel()
      handleEvents()
      closeMenu()
    } else if (item.id === 'quit') {
      menu.open = false
      releasePointer()
      show('title')
    } else if (item.type !== 'slider') changeItem(item, 1)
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

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / (r.width || 1)) * W, y: ((e.clientY - r.top) / (r.height || 1)) * HUD_H }
  }

  function menuMouseDown(e) {
    const pt = toCanvas(e)
    const hit = hud.menuRowAt(pt, MENU.length)
    if (!hit) return
    menu.sel = hit.i
    const item = MENU[hit.i]
    const L = hit.L
    if (item.type === 'slider') {
      if (pt.x >= L.barX - 2 * L.sc && pt.x <= L.barX + L.barW + 2 * L.sc) {
        const f = clamp((pt.x - L.barX) / L.barW, 0, 1)
        const v = clamp(Math.round((item.min + f * (item.max - item.min)) / item.step) * item.step, item.min, item.max)
        if (v !== cfg[item.id]) setSetting(item.id, v)
        sfx('menuMove')
      }
    } else activateItem(item)
    draw()
  }

  // --- Input ------------------------------------------------------------------------
  const keys = Object.create(null)
  let pressed = {}
  let mouseDX = 0
  let mouseDY = 0
  let mouseHeld = false
  let wheel = 0
  let focused = false
  let expectUnlock = false
  let wasLocked = false

  function clearInput() {
    for (const k in keys) keys[k] = false
    pressed = {}
    mouseDX = 0
    mouseDY = 0
    mouseHeld = false
    wheel = 0
  }

  const locked = () => document.pointerLockElement === canvas
  function lockPointer() {
    if (tooSmall || menu.open || front.screen !== 'play' || game.G.state !== 'play') return
    try {
      const r = canvas.requestPointerLock()
      if (r && r.catch) r.catch(() => {}) // Chrome refuses for about a second after Esc; the next click works.
    } catch {
      // No pointer lock: keyboard turning still works.
    }
  }
  function releasePointer() {
    if (!locked()) return
    expectUnlock = true
    document.exitPointerLock()
  }

  function advance() {
    const won = game.G.state === 'victory'
    if (!game.advance()) return
    if (won) {
      // The end of the act goes back to the title, not straight into another run.
      handleEvents()
      clearInput()
      show('title')
      return
    }
    handleEvents()
    clearInput()
    lockPointer()
  }

  const onKeyDown = (e) => {
    if (tooSmall || e.ctrlKey || e.metaKey || e.altKey) return
    audio.unlock()
    if (front.screen !== 'play') {
      if (listKey(e.code)) {
        e.preventDefault()
        e.stopPropagation()
      }
      return
    }
    if (e.code === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      if (!menu.open) openMenu()
      else if (performance.now() - menu.openedAt > 250) closeMenu()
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
    const playing = game.G.state === 'play'
    // Tab only belongs to the game during play, so it can still move focus otherwise.
    if (e.code === 'Tab' && !playing) return
    e.preventDefault()
    e.stopPropagation()
    keys[e.code] = true
    if (e.repeat) return
    if (!playing) {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ') advance()
      return
    }
    switch (e.code) {
      case 'Space': case 'KeyX': pressed.jump = true; break
      case 'ShiftLeft': case 'ShiftRight': case 'KeyC': pressed.dash = true; break
      case 'KeyE': pressed.use = true; break
      case 'KeyQ': pressed.last = true; break
      case 'Tab': case 'KeyM': pressed.map = true; break
      case 'KeyZ': pressed.fire = true; break // a tap shorter than a frame still shoots
      case 'KeyP': perf.on = !perf.on; break
      case 'Digit1': pressed.weapon = 1; break
      case 'Digit2': pressed.weapon = 2; break
      case 'Digit3': pressed.weapon = 3; break
    }
  }
  const onKeyUp = (e) => {
    if (!GAME_KEYS.has(e.code)) return
    keys[e.code] = false
    if (!(e.code === 'Tab' && game.G.state !== 'play')) e.preventDefault()
  }
  const onMouseDown = (e) => {
    if (e.button !== 0 || tooSmall) return
    audio.unlock()
    if (!focused) {
      canvas.focus()
      lockPointer()
      return
    }
    if (front.screen !== 'play') {
      const i = hud.listRowAt(toCanvas(e), listRows().length, front.screen)
      if (i >= 0) {
        front.sel = i
        choose(i)
      }
      return
    }
    if (menu.open) return menuMouseDown(e)
    if (game.G.state !== 'play') return advance()
    // A click that has to capture the mouse only captures it, so it doesn't waste a shot.
    if (!locked()) return lockPointer()
    mouseHeld = true
    pressed.fire = true
  }
  const onMouseUp = (e) => {
    if (e.button === 0) mouseHeld = false
  }
  const onMouseMove = (e) => {
    if (locked()) {
      mouseDX += e.movementX
      mouseDY += e.movementY
    } else if (front.screen !== 'play') {
      const i = hud.listRowAt(toCanvas(e), listRows().length, front.screen)
      if (i >= 0 && i !== front.sel) {
        front.sel = i
        draw()
      }
    } else if (menu.open) {
      const hit = hud.menuRowAt(toCanvas(e), MENU.length)
      if (hit && hit.i !== menu.sel) {
        menu.sel = hit.i
        draw()
      }
    }
  }
  const onWheel = (e) => {
    if (!focused || menu.open || front.screen !== 'play' || game.G.state !== 'play' || !e.deltaY) return
    e.preventDefault()
    wheel = Math.sign(e.deltaY)
  }
  const onLockChange = () => {
    const now = locked()
    if (!now && wasLocked) {
      if (expectUnlock) expectUnlock = false
      else if (focused && !menu.open && front.screen === 'play') openMenu() // the browser took Esc to release the mouse
    }
    wasLocked = now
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
  canvas.addEventListener('wheel', onWheel, { passive: false })
  canvas.addEventListener('focus', onFocus)
  canvas.addEventListener('blur', onBlur)
  canvas.addEventListener('contextmenu', onContext)
  window.addEventListener('mouseup', onMouseUp)
  window.addEventListener('blur', onWindowBlur)
  document.addEventListener('pointerlockchange', onLockChange)

  const axis = (pos, neg) => (keys[pos] ? 1 : 0) - (keys[neg] ? 1 : 0)
  function readInput() {
    const input = {
      forward: clamp(axis('KeyW', 'KeyS') + axis('ArrowUp', 'ArrowDown'), -1, 1),
      strafe: clamp(axis('KeyD', 'KeyA') + axis('Period', 'Comma'), -1, 1),
      turn: axis('ArrowRight', 'ArrowLeft'),
      look: axis('KeyR', 'KeyF'),
      mouseDX,
      mouseDY,
      jump: !!pressed.jump,
      dash: !!pressed.dash,
      fire: mouseHeld || !!keys.KeyZ || !!pressed.fire,
      use: !!pressed.use,
      weapon: pressed.weapon || 0,
      cycle: wheel,
      last: !!pressed.last,
      map: !!pressed.map,
    }
    pressed = {}
    mouseDX = 0
    mouseDY = 0
    wheel = 0
    return input
  }

  // --- Frame loop ---------------------------------------------------------------------
  let raf = 0
  let last = 0
  const running = () => focused && panelCtx.visible && !tooSmall

  function frame(now) {
    raf = 0
    if (!running()) return draw()
    const real = Math.min(0.1, (now - last) / 1000 || 0)
    last = now
    time += real
    // The game stops while the menu is open, and while the graphics are being recovered.
    if (front.screen === 'play' && !menu.open && !(renderer && renderer.lost)) {
      game.step(Math.min(TUNING.maxDt, real), readInput())
      handleEvents()
    }
    const t0 = performance.now()
    draw()
    perf.draw += performance.now() - t0
    perf.frames++
    perf.acc += real
    if (perf.acc >= 0.5) {
      perf.text = `${(perf.frames / perf.acc).toFixed(0)} FPS  DRAW ${(perf.draw / perf.frames).toFixed(1)} MS`
      perf.frames = perf.acc = perf.draw = 0
    }
    raf = requestAnimationFrame(frame)
  }
  function start() {
    if (raf || !running()) return
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    draw()
  }

  handleEvents()
  const ro = new ResizeObserver(() => resize())
  ro.observe(root)
  resize()
  const visSub = panelCtx.onDidChangeVisibility((v) => {
    if (v) {
      start()
      draw()
    } else canvas.blur()
  })

  // A hook for tests only.
  if (globalThis.__INFERNAL_TEST__) {
    root.__infernal3 = {
      game, menu, front, cfg, renderer, draw, openMenu, closeMenu, menuKey, handleEvents, resize, play, show,
      get progress() { return progress },
      setFocused: (f) => (f ? onFocus() : onBlur()),
      input: { onKeyDown, onKeyUp, onMouseDown, onMouseMove, onWheel, onLockChange },
    }
  }

  return () => {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    ro.disconnect()
    visSub.dispose()
    settingsSub.dispose()
    reducedSub.dispose()
    window.removeEventListener('mouseup', onMouseUp)
    window.removeEventListener('blur', onWindowBlur)
    document.removeEventListener('pointerlockchange', onLockChange)
    releasePointer()
    audio.dispose()
    if (renderer) renderer.dispose()
    style.dispose()
    root.remove()
  }
}
