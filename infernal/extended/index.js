// Infernal 0.3: an original DOOM-style raycasting shooter in a Tinkr panel.
// Every texture, sprite, sound and song is generated in code; nothing comes from any existing game.
//
// This is 0.3, built on 0.2 (one folder up) with four levels, five weapons and five enemies. The
// plugin's own index.js shows it in the "Infernal 0.3" panel through mountGame below; activate is
// kept so infernal-dev's engine test can load this folder on its own.

import { LEVELS, parseLevel, T, FLOOR_TEX, CEIL_TEX } from './levels.js'
import {
  buildTextures, buildSprites, SKY_W, SKY_H, drawFist, drawPistol, drawShotgun, drawFlash,
  drawStatusBar, BAR_W, BAR_H, smallText, smallWidth, drawLogo, rgb,
} from './art.js'
// Newer exports are read through the namespaces, so a file that doesn't have one yet still loads.
import * as ART from './art.js'
import * as AUDIO from './audio.js'
import * as SFXMOD from './sfx.js'
import { createAudio } from './audio.js'

const ICON = 'M12 2v5M12 17v5M2 12h5M17 12h5M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z'

const CSS = `
.infernal-root { flex: 1; min-width: 0; min-height: 0; position: relative; overflow: hidden; background: #000; }
.infernal-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block;
  object-fit: contain; image-rendering: pixelated; outline: none; cursor: crosshair; }
`

const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyM', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ShiftRight', 'Space', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Enter', 'Tab',
])

const DIFFICULTY = {
  easy: { dmg: 0.5, ammo: 2, cool: 1.4, speed: 0.8, fireball: 1 },
  normal: { dmg: 1, ammo: 1, cool: 1, speed: 1, fireball: 1 },
  hard: { dmg: 1.25, ammo: 1, cool: 0.7, speed: 1.15, fireball: 1.15 },
}

const ITEM_KIND = {
  h: 'vial', H: 'medkit', a: 'mag', A: 'ammobox', s: 'shells', S: 'shotgun', v: 'vest', w: 'bonus', r: 'key_r', b: 'key_b', y: 'key_y',
  G: 'chaingun', L: 'launcher', e: 'rocket', E: 'rocketbox', O: 'orb',
}
// Enemies by map character. r is the body radius, keep how close it likes to get, range how far it attacks from.
const ENEMY = {
  c: { kind: 'cultist', hp: 20, speed: 1.8, scale: 0.82, pain: 0.7, r: 0.3, keep: 2.2, range: 14 },
  f: { kind: 'fiend', hp: 60, speed: 1.5, scale: 0.98, pain: 0.35, r: 0.3, keep: 0.9, range: 16 },
  u: { kind: 'hound', hp: 35, speed: 4.2, scale: 0.7, pain: 0.5, r: 0.28, keep: 0.6, range: 3.5 },
  z: { kind: 'brute', hp: 220, speed: 1.1, scale: 1.15, pain: 0.12, r: 0.36, keep: 1.3, range: 18 },
  Q: { kind: 'boss', hp: 2000, speed: 1.0, scale: 1.7, pain: 0.05, r: 0.42, keep: 2.0, range: 22 },
}
const BOSS_NAME = 'The Warden'
const KEY_NAMES = ['red', 'blue', 'yellow']
const MAX_BULLETS = 200
const MAX_SHELLS = 50
const MAX_ROCKETS = 50
const SCREEN_DELAY = 0.8
// v0.3 map additions, with fallbacks while levels.js catches up.
const TRAP = T.TRAP ?? 5
const LAVA_FLOOR = FLOOR_TEX.lava ?? 5
// Every sound the engine plays, checked once against sfx.js so a missing one shows in the log.
const SFX_NAMES = [
  'pistol', 'shotgun', 'fistSwing', 'punch', 'pickup', 'weaponPickup', 'door', 'switch', 'grunt', 'playerPain', 'playerDeath',
  'barrel', 'secret', 'menuMove', 'menuSelect', 'fireballThrow', 'fireballHit', 'claw', 'cultistShot',
  ...['cultist', 'fiend', 'hound', 'brute', 'boss'].flatMap((k) => [`${k}Sight`, `${k}Pain`, `${k}Death`]),
  'houndLunge', 'houndBite', 'bruteFire', 'bruteStomp', 'slagHit', 'bossCast', 'bossSlam', 'bossSummon',
  'chaingun', 'chaingunSpin', 'launcher', 'rocketHit', 'teleport', 'trapDoor', 'lavaHurt', 'orbPickup', 'arenaLock', 'arenaClear',
]

/** @param {import('../../tinkr-api').TinkrApi} api */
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

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const rand = (a, b) => a + Math.random() * (b - a)

// ---------------------------------------------------------------------------

export function mountGame(api, el, panelCtx) {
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

  // --- Missing pieces from the other files: warn once and fall back --------
  const warned = new Set()
  function warnOnce(key, ...args) {
    if (warned.has(key)) return
    warned.add(key)
    api.log.warn(...args)
  }
  const SPR_ALT_FRAME = { aim: 'wind', fire: 'throw', cast: 'wind', slam: 'throw', lunge: 'throw', die3: 'die2' }
  const SPR_ALT = {
    slag0: 'fireball0', slag1: 'fireball1', rocket0: 'fireball1', rocket1: 'fireball0',
    shock0: 'boom1', shock1: 'boom2', shock2: 'boom3', tele0: 'puff0', tele1: 'puff1', tele2: 'puff2',
    chaingun: 'shotgun', launcher: 'shotgun', rocket: 'shells', rocketbox: 'ammobox', orb: 'vial',
  }
  const sprCache = Object.create(null)
  /** A sprite by its spec key, or a stand-in (logged once) if art.js doesn't have it yet. */
  function sprite(key) {
    const s = SPR[key]
    if (s) return s
    if (key in sprCache) return sprCache[key]
    let alt = SPR_ALT[key]
    const m = /^(hound|brute|boss)_(.+)$/.exec(key)
    if (m) alt = 'fiend_' + (SPR_ALT_FRAME[m[2]] || m[2])
    const out = (alt && SPR[alt]) || SPR.fiend_walk0 || SPR.barrel || null
    warnOnce('spr:' + key, `Infernal: sprite "${key}" is missing from art.js; using a stand-in.`)
    sprCache[key] = out
    return out
  }
  // Animation frames per enemy kind, resolved once.
  const FR = {}
  for (const k of ['cultist', 'fiend', 'hound', 'brute', 'boss']) {
    const f = (n) => sprite(`${k}_${n}`)
    FR[k] = { walk: [f('walk0'), f('walk1')], pain: f('pain'), die: [f('die0'), f('die1'), f('die2')] }
    if (k === 'boss') FR[k].die.push(f('die3'))
  }
  Object.assign(FR.cultist, { aim: sprite('cultist_aim'), fire: sprite('cultist_fire') })
  Object.assign(FR.fiend, { aim: sprite('fiend_wind'), fire: sprite('fiend_throw') })
  Object.assign(FR.hound, { aim: sprite('hound_wind'), fire: sprite('hound_lunge') })
  Object.assign(FR.brute, { aim: sprite('brute_aim'), fire: sprite('brute_fire') })
  Object.assign(FR.boss, { aim: sprite('boss_cast'), fire: sprite('boss_slam') })
  const FX_FR = {
    slag: [sprite('slag0'), sprite('slag1')], rocket: [sprite('rocket0'), sprite('rocket1')],
    fireball: [sprite('fireball0'), sprite('fireball1')],
    shock: [sprite('shock0'), sprite('shock1'), sprite('shock2')], tele: [sprite('tele0'), sprite('tele1'), sprite('tele2')],
  }
  for (const k of Object.values(ITEM_KIND)) if (!k.startsWith('key_')) sprite(k)
  {
    const have = SFXMOD.SFX || {}
    const missing = SFX_NAMES.filter((n) => !(n in have))
    if (missing.length) api.log.warn(`Infernal: sounds missing from sfx.js (they stay silent): ${missing.join(', ')}`)
  }
  if (!TEX.floors[LAVA_FLOOR]) warnOnce('lavaTex', 'Infernal: the lava floor texture is missing from art.js; using rock.')
  const lavaTex = TEX.floors[LAVA_FLOOR] ? LAVA_FLOOR : 3
  const songCount = Array.isArray(AUDIO.SONG_DATA) ? AUDIO.SONG_DATA.length : Infinity
  function playMusic(i) {
    if (typeof i !== 'number' || i < 0 || i >= songCount) {
      warnOnce('song:' + i, `Infernal: there's no music track ${i} yet.`)
      return
    }
    audio.playMusic(i)
  }
  function prepareMusic(i) {
    if (typeof audio.prepareMusic !== 'function') {
      warnOnce('prepareMusic', 'Infernal: audio.prepareMusic is missing; music starts when it starts.')
      return
    }
    if (typeof i === 'number' && i >= 0 && i < songCount) audio.prepareMusic(i)
  }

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
  function loadSettings() {
    cfg.musicVolume = clamp(Number(readSetting('musicVolume') ?? 50), 0, 100)
    cfg.sfxVolume = clamp(Number(readSetting('sfxVolume') ?? 70), 0, 100)
    cfg.sensitivity = clamp(Number(readSetting('sensitivity') ?? 6), 1, 20)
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

  function resize(w, h) {
    if (!w || !h) return
    const nw = clamp(Math.round((H * w) / h), 160, 480)
    if (nw === W) return
    W = nw
    canvas.width = W
    canvas.height = H
    wCanvas.width = W
    wCanvas.height = H
    barH = Math.round(BAR_H * Math.min(1, W / BAR_W))
    VH = H - barH
    HZ = VH >> 1
    img = g.createImageData(W, H)
    buf = new Uint32Array(img.data.buffer)
    zbuf = new Float32Array(W)
    skyU = new Int32Array(W)
    S = Math.min(W / (2 * 0.62), VH * 1.05)
    planeLen = W / (2 * S)
    draw()
  }

  // --- Game state ---------------------------------------------------------
  const freshInventory = () => ({ hp: 100, armor: 0, bullets: 50, shells: 0, rockets: 0, owned: [true, true, false, false, false], weapon: 2 })
  const ownedOf = (o) => [0, 1, 2, 3, 4].map((i) => !!(o && o[i]) || i < 2)

  let G = null // the current level and everything in it
  let episode = { index: 0, entry: freshInventory(), totalTime: 0, totalKills: 0, totalKillsMax: 0 }

  function makeThing(t) {
    const base = { x: t.x, y: t.y, z: 0, ch: t.ch }
    const d = ENEMY[t.ch]
    if (d) {
      return {
        ...base, type: 'enemy', def: d, kind: d.kind, hp: d.hp, maxHp: d.hp, scale: d.scale,
        state: 'idle', t: 0, cool: rand(0.6, 1.6), walk: 0, awake: false, sees: false,
        losT: Math.random() * 0.3, fired: false, dieT: 0, atk: '', fireAt: 0.25,
        stuck: 0, pathT: 0, lx: 0, ly: 0, phase: 1, summonT: 0, nextSlam: false,
      }
    }
    if (t.ch === 'o') return { ...base, type: 'barrel', hp: 20, fuse: -1, scale: 0.6 }
    if (t.ch === 'l') return { ...base, type: 'torch', scale: 0.75, phase: Math.random() * 10 }
    const kind = ITEM_KIND[t.ch]
    if (!kind) {
      warnOnce('thing:' + t.ch, `Infernal: unknown map thing "${t.ch}", left out.`)
      return null
    }
    return { ...base, type: 'item', kind, scale: 0.5, bright: kind === 'orb' }
  }

  // A wall texture for a cell that becomes a trap wall: the wall beside it.
  function wallTexBeside(m, i) {
    const x = i % m.mw
    const y = (i / m.mw) | 0
    for (const j of [x > 0 ? i - 1 : -1, x < m.mw - 1 ? i + 1 : -1, y > 0 ? i - m.mw : -1, y < m.mh - 1 ? i + m.mw : -1]) {
      if (j >= 0 && m.tile[j] === T.WALL) return m.tex[j]
    }
    return 0
  }

  function loadLevel(index, inv) {
    const def = LEVELS[index]
    const m = parseLevel(def)
    const n = m.mw * m.mh
    const ents = m.things.map(makeThing).filter(Boolean)
    const p = {
      x: m.start.x, y: m.start.y, a: ((def.angle || 0) * Math.PI) / 180,
      hp: inv.hp, armor: inv.armor, bullets: inv.bullets, shells: inv.shells, rockets: inv.rockets || 0,
      owned: ownedOf(inv.owned), weapon: inv.weapon, keys: [false, false, false],
    }
    if (!p.owned[p.weapon - 1]) p.weapon = 2
    const lampCell = new Uint8Array(n)
    for (const l of m.lamps) lampCell[l.y * m.mw + l.x] = 1
    const blockCell = new Uint8Array(n)
    for (const e of ents) if (e.type === 'barrel' || e.type === 'torch') blockCell[(e.y | 0) * m.mw + (e.x | 0)] = 1
    // Wall textures art.js doesn't have yet are drawn as stone.
    for (let i = 0; i < n; i++) {
      if (m.tile[i] !== T.FLOOR && !TEX.walls[m.tex[i]]) {
        warnOnce('wallTex:' + m.tex[i], `Infernal: wall texture ${m.tex[i]} is missing from art.js; using stone.`)
        m.tex[i] = 0
      }
    }
    const hazard = m.hazard instanceof Uint8Array && m.hazard.length === n ? m.hazard : new Uint8Array(n)
    const floorTex = FLOOR_TEX[def.floor] ?? 0
    const outFloorTex = FLOOR_TEX[def.outdoorFloor] ?? 4
    const floorOf = new Uint8Array(n)
    for (let i = 0; i < n; i++) floorOf[i] = hazard[i] ? lavaTex : m.outdoor[i] ? outFloorTex : floorTex
    const triggers = (Array.isArray(m.triggers) ? m.triggers : Array.isArray(def.triggers) ? def.triggers : []).filter((tr) => tr && tr.id)

    G = {
      index, def, ...m, n, ents, p, lampCell, blockCell, hazard, floorOf,
      door: new Float32Array(n), opening: new Set(), closing: new Set(), closeInside: new Map(), seen: new Uint8Array(n),
      floorTex, outFloorTex, ceilTex: CEIL_TEX[def.ceil] ?? 0,
      state: 'play', stateT: 0, time: 0,
      kills: 0, killsTotal: ents.filter((e) => e.type === 'enemy').length,
      items: 0, itemsTotal: ents.filter((e) => e.type === 'item').length,
      secretsFound: new Set(),
      msg: `${def.name}. Find the exit switch.`, msgT: 4,
      hurt: 0, bonus: 0, fireCool: 0, flash: 0, boost: 0, atk: 9, bob: 0, moveAmt: 0, camZ: 0.5,
      switchT: -1, pending: 0, automap: false,
      flow: new Int16Array(n).fill(-1), flowT: 0, flowCell: -1,
      hurtDir: null, hurtDirT: 0, shake: 0, lavaT: 0, drainT: 0, noiseT: -1,
      spinUp: 0, spinPhase: 0, spinning: false,
      triggers, fired: new Set(), groups: new Map(), trigT: 0, boss: ents.find((e) => e.kind === 'boss') || null,
    }
    buildLight()
    episode.entry = { ...inv, owned: p.owned.slice(), rockets: p.rockets }
    playMusic(def.music)
    // Render the next tracks in the background so they start at once: the next level's, and any a trigger here plays (the boss's).
    const next = LEVELS[index + 1]
    if (next && next.music !== def.music) prepareMusic(next.music)
    for (const tr of triggers) if (typeof tr.music === 'number' && tr.music !== def.music) prepareMusic(tr.music)
  }

  function newGame() {
    episode = { index: 0, entry: freshInventory(), totalTime: 0, totalKills: 0, totalKillsMax: 0 }
    loadLevel(0, episode.entry)
  }

  function inventoryOf(p) {
    return { hp: p.hp, armor: p.armor, bullets: p.bullets, shells: p.shells, rockets: p.rockets, owned: p.owned.slice(), weapon: p.weapon }
  }

  // --- Map queries ----------------------------------------------------------
  const cellOf = (x, y) => (y | 0) * G.mw + (x | 0)
  const inMap = (x, y) => x >= 0 && y >= 0 && x < G.mw && y < G.mh
  const isDoorLike = (t) => t === T.DOOR || t === T.SECRET || t === TRAP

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
    // Monsters don't step onto lava (one standing in it may walk out).
    if (self.type === 'enemy' && G.hazard[cellOf(x, y)] && !G.hazard[cellOf(self.x, self.y)]) return true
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
    // Lava glows (strength 0.4, radius 2). A pool takes the brightest cell's light, not the sum, so it doesn't blow out.
    const lava = new Float32Array(G.n)
    for (let i = 0; i < G.n; i++) {
      if (!G.hazard[i]) continue
      const s = spread(i % G.mw, (i / G.mw) | 0, 2, 0.4)
      for (let k = 0; k < s.cells.length; k++) lava[s.cells[k]] = Math.max(lava[s.cells[k]], s.amt[k])
    }
    for (let i = 0; i < G.n; i++) baseLight[i] = Math.min(1.2, baseLight[i] + lava[i])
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
    if (t === T.FLOOR) return !G.blockCell[i] && !G.hazard[i]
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

  /**
   * Hurts the player. (fromX, fromY) is where the hit came from (leave out for no direction, like lava).
   * opts.raw: the same on every difficulty (barrels, your own rockets, lava). opts.quiet: no pain sound.
   */
  function hurtPlayer(dmg, fromX, fromY, opts) {
    if (G.state !== 'play') return
    const p = G.p
    dmg = Math.round(dmg * (opts && opts.raw ? 1 : diff().dmg))
    if (dmg <= 0) return
    const saved = Math.min(p.armor, Math.floor(dmg / 3))
    p.armor -= saved
    p.hp = Math.max(0, p.hp - (dmg - saved))
    G.hurt = Math.min(1, G.hurt + 0.5)
    if (typeof fromX === 'number' && typeof fromY === 'number' && Math.hypot(fromX - p.x, fromY - p.y) > 0.05) {
      let a = Math.atan2(fromY - p.y, fromX - p.x) - p.a
      a = Math.atan2(Math.sin(a), Math.cos(a)) // -PI..PI, positive to the right
      G.hurtDir = a
      G.hurtDirT = 1
    }
    if (p.hp <= 0) {
      G.state = 'dead'
      G.stateT = 0
      G.automap = false
      sfx('playerDeath')
      releasePointer()
    } else if (!(opts && opts.quiet)) sfx('playerPain')
  }

  function wake(e) {
    if (e.state === 'dead') return
    e.awake = true
    if (e.state === 'idle') e.state = 'chase'
    sfxAt(`${e.kind}Sight`, e.x, e.y)
  }

  function hurtEnemy(e, dmg) {
    if (e.state === 'dead') return
    e.hp -= dmg
    if (!e.awake) {
      e.awake = true
      e.state = 'chase'
      if (e.kind === 'boss') sfxAt('bossSight', e.x, e.y)
    }
    if (e.hp <= 0) {
      e.state = 'dead'
      e.dieT = 0
      G.kills++
      sfxAt(`${e.kind}Death`, e.x, e.y)
      if (e.kind === 'boss') {
        G.boost = Math.max(G.boost, 0.8)
        G.shake = Math.max(G.shake, 0.8)
      }
    } else if (Math.random() < e.def.pain) {
      sfxAt(`${e.kind}Pain`, e.x, e.y)
      if (e.kind === 'boss' && e.state === 'attack') return // the Warden finishes what it started
      e.state = 'pain'
      e.t = 0.25
    }
  }

  function hurtBarrel(b, dmg) {
    if (b.hp <= 0) return
    b.hp -= dmg
    if (b.hp <= 0) b.fuse = 0.22
  }

  /**
   * Splash damage from (x, y): up to maxDmg, falling off to 0 at `radius`, only where there's line of sight.
   * o.player scales what the player takes (0 for none); o.raw ignores difficulty; o.enemies false spares monsters.
   */
  function blast(x, y, radius, maxDmg, o) {
    const hit = (ox, oy) => {
      const d = Math.hypot(ox - x, oy - y)
      if (d >= radius || !los(x, y, ox, oy)) return 0
      return Math.round(maxDmg * (1 - d / radius))
    }
    if (o.player > 0) {
      const pd = hit(G.p.x, G.p.y) * o.player
      if (pd > 0) hurtPlayer(pd, x, y, { raw: o.raw })
    }
    for (const e of G.ents) {
      if (e === o.skip) continue
      if (e.type === 'enemy' && e.state !== 'dead') {
        if (o.enemies === false) continue
        const d = hit(e.x, e.y)
        if (d > 0) hurtEnemy(e, d)
      } else if (e.type === 'barrel' && e.hp > 0) {
        const d = hit(e.x, e.y)
        if (d > 0) hurtBarrel(e, d)
      }
    }
  }

  function addFx(kind, x, y, z, dur, scale, vx = 0, vy = 0) {
    G.ents.push({ type: 'fx', kind, x, y, z, t: 0, dur, scale, bright: true, vx, vy })
  }

  function explode(b) {
    addFx('boom', b.x, b.y, 0.05, 0.5, 1.1)
    G.blockCell[cellOf(b.x, b.y)] = 0
    b.remove = true
    sfxAt('barrel', b.x, b.y)
    G.boost = Math.max(G.boost, 0.5)
    // Barrels hurt the same on every difficulty.
    blast(b.x, b.y, 3, 110, { player: 1, raw: true, skip: b })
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

  // Out of ammo: shotgun, chaingun, pistol, fist. The launcher is never picked for you.
  const bestWeapon = (p) => (p.owned[2] && p.shells > 0 ? 3 : p.owned[3] && p.bullets > 0 ? 4 : p.bullets > 0 ? 2 : 1)
  const ammoOf = (p, w) => (w === 1 ? null : w === 3 ? p.shells : w === 5 ? p.rockets : p.bullets)

  // The mouse wheel steps through the weapons you own.
  function cycleWeapon(dir) {
    const p = G.p
    let w = G.switchT >= 0 ? G.pending : p.weapon
    for (let k = 0; k < 5; k++) {
      w = ((w - 1 + dir + 5) % 5) + 1
      if (p.owned[w - 1]) break
    }
    switchTo(w)
  }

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
    if (p.weapon !== 1 && ammoOf(p, p.weapon) <= 0) {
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
    G.flash = 0.07
    if (p.weapon === 2) {
      p.bullets--
      G.fireCool = 0.38
      sfx('pistol')
      add(W / 2 + rand(-1, 1) * W * 0.012, rand(8, 16))
    } else if (p.weapon === 3) {
      p.shells--
      G.fireCool = 0.95
      sfx('shotgun')
      for (let i = 0; i < 7; i++) add(W / 2 + rand(-1, 1) * W * 0.07, rand(6, 11))
    } else if (p.weapon === 4) {
      p.bullets--
      G.fireCool = 0.1
      G.flash = 0.05
      sfx('chaingun')
      add(W / 2 + rand(-1, 1) * W * 0.02, rand(7, 12))
    } else {
      p.rockets--
      G.fireCool = 0.8
      G.flash = 0.08
      sfx('launcher')
      launchRocket()
    }
    applyHits(hits) // one hit per target, so one pain sound per blast
    G.boost = Math.max(G.boost, p.weapon === 4 ? 0.15 : 0.25)
    // The chaingun fires 10 times a second; the noise only needs to spread a few times a second.
    if (G.time - G.noiseT >= 0.25 || G.noiseT < 0) {
      G.noiseT = G.time
      noiseAlert()
    }
  }

  // --- Projectiles ------------------------------------------------------------
  function launchRocket() {
    const p = G.p
    const dx = Math.cos(p.a)
    const dy = Math.sin(p.a)
    const sx = p.x + dx * 0.35
    const sy = p.y + dy * 0.35
    const r = { type: 'proj', kind: 'rocket', x: sx, y: sy, vx: dx * 14, vy: dy * 14, life: 4, scale: 0.38, z: G.camZ - 0.2, bright: true }
    if (solidAt(sx, sy)) projBurst(r, p.x + dx * 0.1, p.y + dy * 0.1, null) // point blank at a wall
    else G.ents.push(r)
  }

  function enemyShot(kind, e, ang, speed) {
    const nx = Math.cos(ang)
    const ny = Math.sin(ang)
    const off = 0.3 + e.def.r
    G.ents.push({
      type: 'proj', kind, x: e.x + nx * off, y: e.y + ny * off, vx: nx * speed, vy: ny * speed, life: 6,
      scale: kind === 'slag' ? 0.42 : 0.35, z: kind === 'slag' ? 0.35 : 0.3, bright: true, boss: e.kind === 'boss',
    })
  }

  function updateProj(e, dt) {
    e.life -= dt
    const sp = Math.abs(e.vx) + Math.abs(e.vy)
    const steps = Math.max(1, Math.ceil((sp * dt) / 0.2)) // small steps, so nothing tunnels through a wall
    const sdt = dt / steps
    for (let s = 0; s < steps; s++) {
      const ox = e.x
      const oy = e.y
      e.x += e.vx * sdt
      e.y += e.vy * sdt
      if (projStep(e, ox, oy)) return
    }
    if (e.life <= 0) projBurst(e, e.x, e.y, null)
  }

  // One step of a projectile's flight. Returns true when it burst.
  function projStep(e, ox, oy) {
    const p = G.p
    if (e.kind === 'rocket') {
      for (const b of G.ents) {
        if (b.type === 'enemy' && b.state !== 'dead' && Math.hypot(e.x - b.x, e.y - b.y) < 0.2 + b.def.r) {
          projBurst(e, ox, oy, b)
          return true
        }
      }
    } else if (G.state === 'play' && Math.hypot(e.x - p.x, e.y - p.y) < 0.45) {
      projBurst(e, ox, oy, p)
      return true
    }
    for (const b of G.ents) {
      if (b.type === 'barrel' && b.hp > 0 && Math.hypot(e.x - b.x, e.y - b.y) < 0.4) {
        if (e.kind === 'fireball') hurtBarrel(b, 20)
        projBurst(e, ox, oy, b)
        return true
      }
    }
    if (solidAt(e.x, e.y)) {
      projBurst(e, ox, oy, null) // burst just in front of the wall, so the splash can see out
      return true
    }
    return false
  }

  // A projectile bursts at (x, y). `hit` is what it struck directly (the player, a monster, a barrel) or null.
  function projBurst(e, x, y, hit) {
    e.remove = true
    const sp = Math.hypot(e.vx, e.vy) || 1
    const fromX = x - e.vx / sp // where it came from, for the damage direction
    const fromY = y - e.vy / sp
    if (e.kind === 'rocket') {
      addFx('boom', x, y, 0.1, 0.5, 1.2)
      sfxAt('rocketHit', x, y)
      G.boost = Math.max(G.boost, 0.5)
      if (Math.hypot(x - G.p.x, y - G.p.y) < 4) G.shake = Math.max(G.shake, 0.3)
      if (hit && hit.type === 'enemy') hurtEnemy(hit, 40)
      // Splash up to 90 within 2.5 units; your own rockets hurt you at half, the same on every difficulty.
      blast(x, y, 2.5, 90, { player: 0.5, raw: true })
    } else if (e.kind === 'slag') {
      addFx('boom', x, y, 0.15, 0.4, 0.8)
      sfxAt('slagHit', x, y)
      if (hit === G.p) hurtPlayer(rand(25, 35), fromX, fromY)
      blast(x, y, 1.2, 15, { player: hit === G.p ? 0 : 1, enemies: false })
    } else {
      addFx('boom', x, y, 0.15, 0.35, 0.6)
      sfxAt('fireballHit', x, y)
      if (hit === G.p) hurtPlayer(e.boss ? rand(15, 25) : rand(10, 20), fromX, fromY)
    }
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
      if (t === TRAP) {
        if (G.door[i] >= 0.9) continue
        sfx('grunt') // only a trigger opens a trap wall
        return
      }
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
    G.state = G.index + 1 < LEVELS.length ? 'intermission' : 'victory'
    G.stateT = 0
    G.automap = false
    episode.totalTime += G.time
    episode.totalKills += G.kills
    episode.totalKillsMax += G.killsTotal
    releasePointer()
  }

  function advance() {
    if (G.stateT < SCREEN_DELAY) return
    // Dying restarts the level with what you had on entry, but at least 50 health.
    if (G.state === 'dead') loadLevel(G.index, { ...episode.entry, owned: episode.entry.owned.slice(), hp: Math.max(episode.entry.hp, 50) })
    else if (G.state === 'intermission') loadLevel(G.index + 1, inventoryOf(G.p))
    else if (G.state === 'victory') newGame()
    else return
    sfx('menuSelect')
    lockPointer()
  }

  // --- Enemies --------------------------------------------------------------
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
      e.sees = G.state === 'play' && dist < (e.kind === 'boss' ? 32 : 20) && los(e.x, e.y, p.x, p.y)
    }
    if (!e.awake) {
      if (e.sees) wake(e)
      return
    }
    if (e.kind === 'boss') bossPhase(e, dt)
    if (e.state === 'pain') {
      e.t -= dt
      if (e.t <= 0) e.state = 'chase'
      return
    }
    if (e.state === 'wind' || e.state === 'lunge') {
      updateLunge(e, dt)
      return
    }
    if (e.state === 'attack') {
      e.t -= dt
      if (!e.fired && e.t <= e.fireAt) {
        e.fired = true
        attack(e, dist, dx, dy)
      }
      if (e.t <= 0) e.state = 'chase'
      return
    }
    e.state = 'chase'
    e.cool -= dt
    if (G.state !== 'play') return
    if (e.sees && e.cool <= 0 && dist < e.def.range && startAttack(e, dist)) return
    if (dist <= e.def.keep) return
    const sp = e.def.speed * (e.phase === 2 ? 1.4 : 1) * D.speed * dt
    let tx = p.x
    let ty = p.y
    // Close and in sight: straight at you. Otherwise (or after getting stuck on a corner) follow the flow field.
    e.pathT -= dt
    if (!(e.sees && dist < 3 && e.pathT <= 0)) {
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
    move(e, e.x + (mx / ml) * sp, e.y + (my / ml) * sp, e.def.r)
    const moved = Math.hypot(e.x - ox, e.y - oy)
    if (moved < sp * 0.3) {
      e.stuck += dt
      if (e.stuck > 0.3) {
        e.stuck = 0
        e.pathT = 1
      }
    } else e.stuck = Math.max(0, e.stuck - dt)
    if (moved > 0) e.walk += dt * (e.kind === 'hound' ? 9 : 5)
  }

  // Picks an attack. Returns false if it didn't start one.
  function startAttack(e, dist) {
    const D = diff()
    const k = e.kind
    e.fired = false
    if (k === 'hound') {
      if (!los(e.x, e.y, G.p.x, G.p.y)) return false
      e.state = 'wind' // a short, readable wind-up before the lunge
      e.t = 0.35
      return true
    }
    e.state = 'attack'
    if (k === 'cultist' || k === 'fiend') {
      e.atk = k === 'cultist' ? 'shot' : 'fire'
      e.t = 0.6
      e.fireAt = 0.25
      e.cool = rand(1.2, 2.6) * D.cool
    } else if (k === 'brute') {
      if (dist < 1.6) {
        e.atk = 'stomp'
        e.t = 0.7
        e.fireAt = 0.3
        e.cool = rand(1.2, 1.8) * D.cool
      } else {
        e.atk = dist > 4 && dist < 10 && Math.random() < 0.45 ? 'fan' : 'slag'
        e.t = 0.9
        e.fireAt = 0.35
        e.cool = rand(2.5, 3.5) * D.cool
      }
    } else {
      const ph2 = e.phase === 2
      if (ph2 && e.summonT <= 0 && aliveOf('hound') < 4) {
        e.atk = 'summon'
        e.t = 1
        e.fireAt = 0.45
        e.summonT = 12 * D.cool
      } else if (e.nextSlam && dist < 6) {
        e.atk = 'slam'
        e.t = 1.1
        e.fireAt = 0.4
        e.nextSlam = false
      } else {
        e.atk = 'fan'
        e.t = 0.9
        e.fireAt = 0.3
        e.nextSlam = true
      }
      if (e.atk !== 'slam') sfxAt('bossCast', e.x, e.y)
      e.cool = rand(1.4, 2.2) * D.cool * (ph2 ? 0.8 : 1)
    }
    return true
  }

  // The moment an attack lands.
  function attack(e, dist, dx, dy) {
    const p = G.p
    const D = diff()
    const ang = Math.atan2(dy, dx)
    switch (e.atk) {
      case 'shot':
        sfxAt('cultistShot', e.x, e.y)
        if (los(e.x, e.y, p.x, p.y) && Math.random() < clamp(0.9 - dist * 0.06, 0.2, 0.85)) hurtPlayer(rand(4, 10), e.x, e.y)
        break
      case 'fire':
        if (dist < 1.5) {
          sfxAt('claw', e.x, e.y)
          hurtPlayer(rand(8, 16), e.x, e.y)
        } else {
          enemyShot('fireball', e, ang, 6 * D.fireball)
          sfxAt('fireballThrow', e.x, e.y)
        }
        break
      case 'slag':
        enemyShot('slag', e, ang, 8 * D.fireball)
        sfxAt('bruteFire', e.x, e.y)
        break
      case 'fan':
        if (e.kind === 'brute') {
          for (let i = -1; i <= 1; i++) enemyShot('slag', e, ang + i * 0.2, 8 * D.fireball)
          sfxAt('bruteFire', e.x, e.y)
        } else {
          const n = e.phase === 2 ? 7 : 5
          const step = e.phase === 2 ? 0.15 : 0.19
          for (let i = 0; i < n; i++) enemyShot('fireball', e, ang + (i - (n - 1) / 2) * step, 7 * D.fireball)
          sfxAt('fireballThrow', e.x, e.y)
        }
        break
      case 'stomp':
        sfxAt('bruteStomp', e.x, e.y)
        G.shake = Math.max(G.shake, 0.35)
        if (dist < 1.6 && los(e.x, e.y, p.x, p.y)) hurtPlayer(rand(20, 30), e.x, e.y)
        break
      case 'slam': {
        // A ground slam: 30 damage within 3 units, and a ring of shockwave rolling out.
        sfxAt('bossSlam', e.x, e.y)
        G.shake = Math.max(G.shake, 1)
        G.boost = Math.max(G.boost, 0.3)
        // art.js's ring fills ~94% of its canvas at shock2, so scale 6.4 makes it ~6 units wide (the 3-unit radius).
        addFx('shock', e.x, e.y, 0, 0.5, 6.4)
        if (dist < 3 && los(e.x, e.y, p.x, p.y)) hurtPlayer(30, e.x, e.y)
        break
      }
      case 'summon': {
        sfxAt('bossSummon', e.x, e.y)
        const n = Math.min(2, 4 - aliveOf('hound'))
        for (let k = 0; k < n; k++) {
          for (let tries = 0; tries < 16; tries++) {
            const a = Math.random() * Math.PI * 2
            const r = rand(1.5, 3.5)
            const x = ((e.x + Math.cos(a) * r) | 0) + 0.5
            const y = ((e.y + Math.sin(a) * r) | 0) + 0.5
            if (!inMap(x, y) || !passable(cellOf(x, y)) || bodyNear(x, y, 0.8) || !los(e.x, e.y, x, y)) continue
            spawnEnemy('u', x, y, null)
            break
          }
        }
        break
      }
    }
  }

  // The hound's lunge: it winds up, then commits to a straight dash at where you were.
  function updateLunge(e, dt) {
    const D = diff()
    const p = G.p
    e.t -= dt
    if (e.state === 'wind') {
      if (e.t > 0) return
      const dx = p.x - e.x
      const dy = p.y - e.y
      const d = Math.hypot(dx, dy) || 1
      e.lx = dx / d
      e.ly = dy / d
      e.state = 'lunge'
      e.t = 0.3
      e.fired = false
      sfxAt('houndLunge', e.x, e.y)
      return
    }
    const sp = 10 * D.speed * dt
    const ox = e.x
    const oy = e.y
    move(e, e.x + e.lx * sp, e.y + e.ly * sp, e.def.r)
    e.walk += dt * 9
    if (G.state === 'play' && Math.hypot(p.x - e.x, p.y - e.y) < e.def.r + 0.45) {
      e.fired = true
      sfxAt('houndBite', e.x, e.y)
      hurtPlayer(rand(12, 20), e.x, e.y)
    }
    // It ends on a bite, after 0.3 s, or when it runs into something (no scraping along walls).
    if (e.fired || e.t <= 0 || Math.hypot(e.x - ox, e.y - oy) < sp * 0.6) {
      e.state = 'chase'
      e.cool = 1.2 * D.cool
    }
  }

  function bossPhase(e, dt) {
    if (e.phase === 1 && e.hp <= e.maxHp / 2) {
      e.phase = 2
      e.summonT = 1.5
      sfxAt('bossSight', e.x, e.y)
      G.boost = Math.max(G.boost, 0.4)
    }
    if (e.phase === 2) e.summonT -= dt
  }

  function aliveOf(kind) {
    let n = 0
    for (const e of G.ents) if (e.type === 'enemy' && e.kind === kind && e.state !== 'dead') n++
    return n
  }

  function bodyNear(x, y, r) {
    if (Math.hypot(G.p.x - x, G.p.y - y) < r) return true
    for (const e of G.ents) if (e.type === 'enemy' && e.state !== 'dead' && Math.hypot(e.x - x, e.y - y) < r) return true
    return false
  }

  // An enemy teleports in, already awake.
  function spawnEnemy(ch, x, y, group) {
    const e = makeThing({ ch, x, y })
    if (!e || e.type !== 'enemy') return null
    e.awake = true
    e.state = 'chase'
    e.cool = Math.max(e.cool, 0.8)
    G.ents.push(e)
    G.killsTotal++
    if (e.kind === 'boss' && !G.boss) G.boss = e
    addFx('tele', x, y, 0, 0.45, clamp(e.scale * 1.5, 1.2, 1.7)) // a pillar standing on the floor
    sfxAt('teleport', x, y)
    if (group) group.push(e)
    return e
  }

  // --- Triggers -------------------------------------------------------------
  const inRect = (r, x, y) => x >= Math.min(r[0], r[2]) && x <= Math.max(r[0], r[2]) && y >= Math.min(r[1], r[3]) && y <= Math.max(r[1], r[3])
  const isRect = (r) => Array.isArray(r) && r.length === 4

  function cellAt(c) {
    if (!Array.isArray(c)) return -1
    const x = c[0] | 0
    const y = c[1] | 0
    return inMap(x, y) ? y * G.mw + x : -1
  }

  // Is the player or a live monster (partly) in cell i?
  function cellOccupied(i) {
    const cx = i % G.mw
    const cy = (i / G.mw) | 0
    const inside = (o, r) => o.x + r > cx && o.x - r < cx + 1 && o.y + r > cy && o.y - r < cy + 1
    if (inside(G.p, 0.25)) return true
    for (const e of G.ents) if (e.type === 'enemy' && e.state !== 'dead' && inside(e, e.def.r)) return true
    return false
  }

  function openCell(c) {
    const i = cellAt(c)
    if (i < 0 || !isDoorLike(G.tile[i])) return false
    G.closing.delete(i)
    if (G.door[i] < 1) G.opening.add(i)
    else if (G.tile[i] === TRAP) G.tile[i] = T.FLOOR // a lock that never got to shut
    return true
  }

  function closeCell(c) {
    const i = cellAt(c)
    if (i < 0) return false
    const t = G.tile[i]
    if (t === T.FLOOR) {
      G.tile[i] = TRAP
      if (!G.tex[i]) G.tex[i] = wallTexBeside(G, i) // levels.js usually gives closes cells a wall texture already
      G.door[i] = 1
    } else if (t !== TRAP) return false
    G.opening.delete(i)
    G.closing.add(i)
    return true
  }

  // The side of an arena lock the player is on when it fires: every cell they can reach without crossing
  // the closing cells (or a shut trap wall). A lock only shuts while the player is on that side.
  function insideOf(tr, cells) {
    const n = G.n
    const mw = G.mw
    const region = new Uint8Array(n)
    const shut = new Uint8Array(n)
    for (const i of cells) shut[i] = 1
    const open = (j) => !shut[j] && G.tile[j] !== T.WALL && G.tile[j] !== T.EXIT && !(G.tile[j] === TRAP && G.door[j] < 0.9)
    const q = []
    const seed = (j) => {
      if (j >= 0 && j < n && !region[j] && open(j)) {
        region[j] = 1
        q.push(j)
      }
    }
    seed(cellOf(G.p.x, G.p.y))
    if (!q.length && isRect(tr.area)) {
      const a = tr.area
      for (let y = Math.min(a[1], a[3]); y <= Math.max(a[1], a[3]); y++) for (let x = Math.min(a[0], a[2]); x <= Math.max(a[0], a[2]); x++) if (inMap(x, y)) seed(y * mw + x)
    }
    if (!q.length) return null
    for (let h = 0; h < q.length; h++) {
      const c = q[h]
      const x = c % mw
      if (x > 0) seed(c - 1)
      if (x < mw - 1) seed(c + 1)
      seed(c - mw)
      seed(c + mw)
    }
    return region
  }

  function fireTrigger(tr) {
    if (G.fired.has(tr.id)) return
    G.fired.add(tr.id)
    const group = []
    G.groups.set(tr.id, group)
    if (tr.onClear != null) sfx('arenaClear')
    if (Array.isArray(tr.opens)) {
      let first = -1
      for (const c of tr.opens) if (openCell(c) && first < 0) first = cellAt(c)
      if (first >= 0) sfxAt('trapDoor', (first % G.mw) + 0.5, ((first / G.mw) | 0) + 0.5)
    }
    if (Array.isArray(tr.closes)) {
      const cells = []
      for (const c of tr.closes) if (closeCell(c)) cells.push(cellAt(c))
      if (cells.length) {
        sfx('arenaLock')
        const inside = insideOf(tr, cells)
        for (const i of cells) G.closeInside.set(i, inside)
      }
    }
    if (Array.isArray(tr.spawn)) {
      for (const s of tr.spawn) {
        if (!s || !ENEMY[s.ch] || typeof s.x !== 'number' || typeof s.y !== 'number') continue
        const x = Number.isInteger(s.x) ? s.x + 0.5 : s.x
        const y = Number.isInteger(s.y) ? s.y + 0.5 : s.y
        if (!inMap(x, y) || solidAt(x, y)) {
          warnOnce(`spawn:${G.index}:${tr.id}`, `Infernal: trigger "${tr.id}" spawns into a wall at ${s.x},${s.y}.`)
          continue
        }
        spawnEnemy(s.ch, x, y, group)
      }
    }
    if (isRect(tr.wake)) {
      for (const e of G.ents) {
        if (e.type !== 'enemy' || e.state === 'dead' || !inRect(tr.wake, e.x | 0, e.y | 0)) continue
        if (!e.awake) wake(e)
        if (!group.includes(e)) group.push(e)
      }
    }
    if (typeof tr.message === 'string' && tr.message) message(tr.message, 3)
    if (typeof tr.music === 'number') playMusic(tr.music)
  }

  function checkTriggers(dt) {
    if (!G.triggers.length || G.state !== 'play') return
    const cx = G.p.x | 0
    const cy = G.p.y | 0
    G.trigT -= dt
    const slow = G.trigT <= 0 // the kill counts only need checking a few times a second
    if (slow) G.trigT = 0.15
    for (const tr of G.triggers) {
      if (G.fired.has(tr.id)) continue
      if (isRect(tr.area)) {
        if (inRect(tr.area, cx, cy)) fireTrigger(tr)
      } else if (!slow) continue
      else if (tr.onClear != null) {
        const group = G.groups.get(tr.onClear)
        if (group && group.every((e) => e.state === 'dead')) fireTrigger(tr)
      } else if (tr.onKill != null) {
        let has = false
        let alive = false
        for (const e of G.ents) {
          if (e.type !== 'enemy' || e.ch !== tr.onKill) continue
          has = true
          if (e.state !== 'dead') alive = true
        }
        if (has && !alive) fireTrigger(tr)
      }
    }
  }

  function pickupTriggers(ch) {
    for (const tr of G.triggers) if (tr.onPickup === ch && !G.fired.has(tr.id)) fireTrigger(tr)
  }

  // --- Pickups and the update loop --------------------------------------------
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
      case 'orb':
        if (p.hp >= 200) return
        p.hp = Math.min(200, p.hp + 100)
        message('Picked up a blood orb!')
        sfx('orbPickup')
        took = false
        break
      case 'mag':
      case 'ammobox': {
        if (p.bullets >= MAX_BULLETS) return
        p.bullets = Math.min(MAX_BULLETS, p.bullets + (e.kind === 'mag' ? 10 : 50) * D.ammo)
        message(e.kind === 'mag' ? 'Picked up a magazine.' : 'Picked up a box of ammo.')
        gotAmmo = p.owned[3] ? 4 : 2
        break
      }
      case 'shells':
        if (p.shells >= MAX_SHELLS) return
        p.shells = Math.min(MAX_SHELLS, p.shells + 4 * D.ammo)
        message('Picked up some shells.')
        gotAmmo = 3
        break
      case 'rocket':
      case 'rocketbox':
        if (p.rockets >= MAX_ROCKETS) return
        p.rockets = Math.min(MAX_ROCKETS, p.rockets + (e.kind === 'rocket' ? 1 : 5) * D.ammo)
        message(e.kind === 'rocket' ? 'Picked up a rocket.' : 'Picked up a crate of rockets.')
        break
      case 'shotgun':
        p.owned[2] = true
        p.shells = Math.min(MAX_SHELLS, p.shells + 8 * D.ammo)
        message('You got the shotgun!')
        sfx('weaponPickup')
        switchTo(3)
        took = false
        break
      case 'chaingun':
        p.owned[3] = true
        p.bullets = Math.min(MAX_BULLETS, p.bullets + 20 * D.ammo)
        message('You got the chaingun!')
        sfx('weaponPickup')
        switchTo(4)
        took = false
        break
      case 'launcher':
        p.owned[4] = true
        p.rockets = Math.min(MAX_ROCKETS, p.rockets + 2 * D.ammo)
        message('You got the rocket launcher!')
        sfx('weaponPickup')
        switchTo(5)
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
    pickupTriggers(e.ch)
  }

  function update(dt) {
    const p = G.p
    const playing = G.state === 'play'
    G.stateT += dt
    if (playing) G.time += dt

    const trig = keys.Space || mouseHeld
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

      // The chaingun spins up for 0.25 s before its first shot.
      if (p.weapon === 4 && G.switchT < 0 && p.bullets > 0) {
        if (trig) {
          if (!G.spinning) sfx('chaingunSpin')
          G.spinning = true
          G.spinUp = Math.min(0.5, G.spinUp + dt)
          if (G.spinUp >= 0.25) fire()
        } else {
          G.spinning = false
          G.spinUp = Math.max(0, G.spinUp - dt)
        }
      } else {
        G.spinning = false
        G.spinUp = Math.max(0, G.spinUp - dt)
        if (trig) fire()
      }

      // Secret areas
      const ci = cellOf(p.x, p.y)
      const sid = G.secretId[ci]
      if (sid >= 0 && !G.secretsFound.has(sid)) {
        G.secretsFound.add(sid)
        message('You found a secret area!')
        sfx('secret')
      }

      // Lava: 8 damage every half second you stand in it.
      if (G.hazard[ci]) {
        G.lavaT += dt
        if (G.lavaT >= 0.5) {
          G.lavaT -= 0.5
          sfx('lavaHurt')
          hurtPlayer(8, undefined, undefined, { raw: true, quiet: true })
        }
      } else G.lavaT = Math.max(0, G.lavaT - dt)

      // Health over 100 (from a blood orb) drains back down, 1 a second.
      if (p.hp > 100) {
        G.drainT += dt
        if (G.drainT >= 1) {
          G.drainT -= 1
          p.hp--
        }
      } else G.drainT = 0
    } else {
      G.moveAmt = Math.max(0, G.moveAmt - dt * 4)
      G.spinning = false
      G.spinUp = Math.max(0, G.spinUp - dt)
    }
    mouseDX = 0
    G.spinPhase = (G.spinPhase + clamp(G.spinUp / 0.25, 0, 1) * dt * 7) % 1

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
    G.hurtDirT = Math.max(0, G.hurtDirT - dt * 1.2)
    G.shake = Math.max(0, G.shake - dt * 2)
    G.bonus = Math.max(0, G.bonus - dt * 2)
    G.msgT = Math.max(0, G.msgT - dt)

    for (const i of G.opening) {
      G.door[i] = Math.min(1, G.door[i] + dt * 1.6)
      if (G.door[i] >= 1) {
        G.opening.delete(i)
        if (G.tile[i] === TRAP) G.tile[i] = T.FLOOR // an open trap wall is just floor again
      }
    }
    // Arena locks slam shut, but only once nothing stands in the cell, so nobody ends up inside a wall.
    for (const i of G.closing) {
      if (G.door[i] >= 0.9) {
        if (cellOccupied(i)) continue
        const inside = G.closeInside.get(i)
        if (inside && !inside[cellOf(p.x, p.y)]) continue // you backed out: wait until you come back in
        G.door[i] = 0.89 // solid from now on
        sfxAt('trapDoor', (i % G.mw) + 0.5, ((i / G.mw) | 0) + 0.5)
      }
      G.door[i] = Math.max(0, G.door[i] - dt * 3)
      if (G.door[i] <= 0) G.closing.delete(i)
    }

    G.flowT -= dt
    if (G.flowT <= 0 || cellOf(p.x, p.y) !== G.flowCell) {
      G.flowT = 0.5
      buildFlow()
    }

    for (const e of G.ents) {
      if (e.type === 'enemy') updateEnemy(e, dt)
      else if (e.type === 'proj') {
        if (!e.remove) updateProj(e, dt)
      } else if (e.type === 'barrel') {
        if (e.fuse >= 0) {
          e.fuse -= dt
          if (e.fuse < 0 && !e.remove) explode(e)
        }
      } else if (e.type === 'fx') {
        e.t += dt
        if (e.vx || e.vy) {
          const nx = e.x + e.vx * dt
          const ny = e.y + e.vy * dt
          if (solidAt(nx, ny)) e.vx = e.vy = 0
          else {
            e.x = nx
            e.y = ny
          }
        }
        if (e.t >= e.dur) e.remove = true
      } else if (e.type === 'item' && playing && !e.remove && Math.hypot(e.x - p.x, e.y - p.y) < 0.6) pickup(e)
    }
    if (G.ents.some((e) => e.remove)) G.ents = G.ents.filter((e) => !e.remove)
    checkTriggers(dt)
    updateLight()
  }

  // --- Rendering ------------------------------------------------------------
  function render3d() {
    const p = G.p
    const { dirX, dirY, plX, plY } = camera()
    buf.fill(0xff000000)
    // A slam or a near explosion shakes the eye height a little (much less with reduced motion).
    const shakeAmp = G.shake > 0 ? G.shake * (reduced ? 0.006 : 0.03) : 0
    const camZ = G.camZ + (shakeAmp ? Math.sin(G.time * 71) * shakeAmp : 0)
    const boost = G.boost
    const mw = G.mw
    const mh = G.mh
    const floors = TEX.floors
    const ceils = TEX.ceils
    const sky = TEX.sky
    const floorOf = G.floorOf
    const hazard = G.hazard
    const lavaRow = reduced ? 0 : ((G.time * 6) | 0) & 63 // lava creeps slowly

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
          if (hazard[ci]) {
            // Lava is self-lit and flows.
            buf[row + x] = shade(floors[floorOf[ci]][(((((fy * 64) | 0) + lavaRow) & 63) << 6) | ((fx * 64) & 63)], lv(0.45 + 0.5 * f + boost))
          } else buf[row + x] = shade(floors[floorOf[ci]][ti], lv(light[ci] * f + boost))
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
      const bright = e.bright || e.type === 'torch'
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
      case 'proj':
        return FX_FR[e.kind][((t * 12) | 0) & 1]
      case 'torch':
        return ((t * 8 + e.phase) | 0) & 1 ? SPR.torch0 : SPR.torch1
      case 'barrel':
        return SPR.barrel
      case 'item':
        if (e.kind.startsWith('key_')) return ((t * 3) | 0) & 1 ? SPR[e.kind] : SPR[e.kind + '_dim']
        return sprite(e.kind)
      case 'fx': {
        const f = e.t / e.dur
        if (e.kind === 'boom') return SPR['boom' + Math.min(3, (f * 4) | 0)]
        if (e.kind === 'blood') return SPR['blood' + Math.min(1, (f * 2) | 0)]
        if (e.kind === 'shock' || e.kind === 'tele') return FX_FR[e.kind][Math.min(2, (f * 3) | 0)]
        return SPR['puff' + Math.min(2, (f * 3) | 0)]
      }
      case 'enemy': {
        const fr = FR[e.kind]
        if (e.state === 'dead') {
          const die = fr.die
          return die[Math.min(die.length - 1, (e.dieT / (e.kind === 'boss' ? 0.2 : 0.14)) | 0)]
        }
        if (e.state === 'pain') return fr.pain
        if (e.state === 'wind') return fr.aim
        if (e.state === 'lunge') return fr.fire
        if (e.state === 'attack') {
          if (e.kind === 'cultist') return e.t <= e.fireAt && e.t > e.fireAt - 0.12 ? fr.fire : fr.aim
          if (e.kind === 'boss' && e.atk !== 'slam') return fr.aim // casting
          return e.t > e.fireAt ? fr.aim : fr.fire
        }
        return fr.walk[(e.walk | 0) & 1]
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
    else if (p.weapon === 3) {
      const pump = atk > 0.3 && atk < 0.75 ? Math.sin(((atk - 0.3) / 0.45) * Math.PI) : 0
      drawShotgun(wg, cx, by + (atk < 0.12 ? (1 - atk / 0.12) * 8 * u : 0), u, pump)
    } else if (p.weapon === 4) {
      const firing = atk < 0.06
      const y = by + (firing ? 2 * u : 0)
      if (typeof ART.drawChaingun === 'function') ART.drawChaingun(wg, cx, y, u, G.spinPhase, firing)
      else {
        warnOnce('drawChaingun', 'Infernal: art.js has no drawChaingun yet; drawing the pistol.')
        drawPistol(wg, cx, y, u, firing ? 1 : 0)
      }
    } else {
      const recoil = atk < 0.25 ? 1 - atk / 0.25 : 0
      // drawLauncher moves itself down with the recoil.
      if (typeof ART.drawLauncher === 'function') ART.drawLauncher(wg, cx, by, u, recoil)
      else {
        warnOnce('drawLauncher', 'Infernal: art.js has no drawLauncher yet; drawing the shotgun.')
        drawShotgun(wg, cx, by + recoil * 10 * u, u, 0)
      }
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
      else if (p.weapon === 3) drawFlash(g, cx, by - 82 * u, 22 * u)
      else if (p.weapon === 4) drawFlash(g, cx, by - 74 * u, 18 * u)
      else drawFlash(g, cx, by - 86 * u, 24 * u)
    }
  }

  const barState = {}
  function drawBar() {
    const p = G.p
    const st = barState // reused every frame
    st.ammo = ammoOf(p, p.weapon)
    st.hp = p.hp
    st.armor = p.armor
    st.weapon = p.weapon
    st.owned = p.owned
    st.keys = p.keys
    st.bullets = p.bullets
    st.shells = p.shells
    st.rockets = p.rockets
    st.maxBullets = MAX_BULLETS
    st.maxShells = MAX_SHELLS
    st.maxRockets = MAX_ROCKETS
    st.hurt = G.hurt
    st.hurtDir = G.hurtDirT > 0 ? G.hurtDir : null
    st.hurtDirT = G.hurtDirT
    st.time = G.time + G.stateT
    st.dead = G.state === 'dead'
    drawStatusBar(barG, st)
    g.fillStyle = '#2a2b2f'
    g.fillRect(0, VH, W, barH)
    g.fillStyle = '#6a6e76'
    g.fillRect(0, VH, W, 1)
    const bw = Math.min(BAR_W, W)
    g.imageSmoothingEnabled = W < BAR_W
    g.drawImage(barCanvas, ((W - bw) / 2) | 0, VH, bw, barH)
    g.imageSmoothingEnabled = false
  }

  // A red wedge at the edge of the view on the side a hit came from (top = ahead, bottom = behind).
  function drawHurtWedge() {
    const a = G.hurtDir
    const dx = Math.sin(a)
    const dy = -Math.cos(a)
    const hw = W / 2
    const hh = VH / 2
    const kx = Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : Infinity
    const ky = Math.abs(dy) > 1e-6 ? hh / Math.abs(dy) : Infinity
    const side = kx < ky // a left or right edge
    const k = Math.min(kx, ky)
    const ex = clamp(hw + dx * k, 0, W)
    const ey = clamp(hh + dy * k, 0, VH)
    const depth = Math.min(W, VH) * 0.22
    const half = (side ? VH : W) * 0.2
    const tx = side ? ex + (dx > 0 ? -depth : depth) : ex
    const ty = side ? ey : ey + (dy > 0 ? -depth : depth)
    const alpha = G.hurtDirT * (reduced ? 0.35 : 0.65)
    const grad = g.createLinearGradient(ex, ey, tx, ty)
    grad.addColorStop(0, `rgba(255,20,10,${alpha.toFixed(3)})`)
    grad.addColorStop(1, 'rgba(255,20,10,0)')
    g.fillStyle = grad
    g.beginPath()
    if (side) {
      g.moveTo(ex, ey - half)
      g.lineTo(ex, ey + half)
    } else {
      g.moveTo(ex - half, ey)
      g.lineTo(ex + half, ey)
    }
    g.lineTo(tx, ty)
    g.closePath()
    g.fill()
  }

  function drawBossHealth(b) {
    const w = Math.min(W - 24, 240) // the bar's end caps reach 6 px past each side
    const x = Math.round((W - w) / 2)
    const frac = clamp(b.hp / b.maxHp, 0, 1)
    if (typeof ART.drawBossBar === 'function') {
      ART.drawBossBar(g, x, 4, w, frac, BOSS_NAME, G.time)
      return
    }
    warnOnce('drawBossBar', 'Infernal: art.js has no drawBossBar yet; drawing a plain bar.')
    g.fillStyle = '#000'
    g.fillRect(x - 1, 9, w + 2, 6)
    g.fillStyle = '#c01810'
    g.fillRect(x, 10, Math.round(w * frac), 4)
    smallText(g, BOSS_NAME, x, 2, '#ffd040')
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
    const lw = Math.min(W - 16, 300)
    const lh = drawLogo(g, W / 2, 8, lw, performance.now() / 1000, reduced)
    const lines = ['Click to play', '', 'WASD move  Mouse turn', 'Click/Space fire  E use', '1-5/Wheel weapons', 'Shift run  Tab map  Esc menu']
    const ts = W >= 360 ? 2 : 1
    let y = 14 + lh
    for (const line of lines) {
      if (line) centerText(line, y, line === 'Click to play' ? '#ffd040' : '#e8e0d0', ts)
      y += 8 * ts
    }
  }

  function draw() {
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
    if (G.hurtDirT > 0 && G.hurtDir !== null && G.state === 'play') drawHurtWedge()
    if (G.bonus > 0) {
      g.fillStyle = `rgba(255,220,80,${(G.bonus * 0.25).toFixed(3)})`
      g.fillRect(0, 0, W, VH)
    }
    if (G.automap) drawAutomap()
    const bossBar = G.boss && G.boss.awake && G.boss.state !== 'dead' && G.state === 'play' && !G.automap
    if (bossBar) drawBossHealth(G.boss)
    if (G.msgT > 0 && G.state === 'play') smallText(g, G.msg, 4, G.automap ? 12 : bossBar ? 27 : 4, '#ffd040')
    drawBar()

    if (G.state === 'dead') {
      dim(0.3, '120,0,0')
      drawScreen('YOU DIED', '#ff3a2a', [G.stateT >= SCREEN_DELAY ? 'Press Enter to restart the level' : ''])
    } else if (G.state === 'intermission') {
      const next = LEVELS[G.index + 1]
      drawScreen(`${G.def.name} cleared`, '#40e070', [
        `Kills    ${pct(G.kills, G.killsTotal)}`,
        `Items    ${pct(G.items, G.itemsTotal)}`,
        `Secrets  ${pct(G.secretsFound.size, G.secretsTotal)}`,
        `Time     ${fmtTime(G.time)}`,
        typeof G.def.par === 'number' ? `Par      ${fmtTime(G.def.par)}` : '',
        '',
        next ? `Next: ${next.name}` : '',
        G.stateT >= SCREEN_DELAY ? 'Press Enter' : '',
      ])
    } else if (G.state === 'victory') {
      drawScreen('VICTORY', '#ffd040', [
        `${LEVELS.length} levels cleared.`,
        'The Warden is dead.',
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
      if (pt.x >= L.barX - 2 && pt.x <= L.barX + L.barW + 2) {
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
    if (!panelCtx.visible || !focused) {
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

  function lockPointer() {
    if (menu.open || !G || G.state !== 'play') return
    try {
      const r = canvas.requestPointerLock()
      if (r && r.catch) r.catch(() => {}) // Chrome refuses for about a second after Esc; the next click works.
    } catch {
      // Pointer lock isn't available: keyboard turning still works.
    }
  }

  const onKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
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
    else if (e.code === 'Digit4') switchTo(4)
    else if (e.code === 'Digit5') switchTo(5)
    else if (e.code === 'Tab' || e.code === 'KeyM') G.automap = !G.automap
  }
  const onKeyUp = (e) => {
    if (GAME_KEYS.has(e.code)) {
      keys[e.code] = false
      if (!(e.code === 'Tab' && G.state !== 'play')) e.preventDefault()
    }
  }
  const onMouseDown = (e) => {
    if (e.button !== 0) return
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
    if (document.pointerLockElement !== canvas) lockPointer()
    mouseHeld = true
  }
  const onMouseUp = () => (mouseHeld = false)
  // The wheel cycles weapons, only during play; one step per notch (trackpads send bursts, so they're spaced out).
  let wheelAt = 0
  const onWheel = (e) => {
    if (!focused || menu.open || !G || G.state !== 'play') return
    e.preventDefault()
    const now = performance.now()
    if (!e.deltaY || now - wheelAt < 120) return
    wheelAt = now
    cycleWeapon(e.deltaY > 0 ? 1 : -1)
  }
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
    audio.resume()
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
  canvas.addEventListener('wheel', onWheel, { passive: false })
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
      get light() { return light },
      audio, keys, loadLevel, newGame, update, draw, openMenu, closeMenu, menuKey, fire, use,
      finishLevel, advance, hurtPlayer, hurtEnemy, explode, switchTo, cycleWeapon, fireTrigger, spawnEnemy,
      sprite, warned, setFocused: (f) => (f ? onFocus() : onBlur()),
      input: { onKeyDown, onKeyUp, onMouseDown, onMouseMove, onLockChange, onWheel },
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
