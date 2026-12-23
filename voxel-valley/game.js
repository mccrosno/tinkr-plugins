// Voxel Valley: rendering, player, input and HUD for one panel.
import {
  CS, H, SEA, AIR, WATER, MOSS, SOIL, STONE, RUBBLE, PLANKS, TIMBER, BRICK, GLASS, LAMP, CRYSTAL, COT, BLOSSOMS,
  CACHE, SAPLING, LILY, GOLDGRAIN, SUNORE, GLOWGOURD, SNOW, MUD, MIREMOSS, GLOWMOSS, ASH, STRUCTS,
  GLOOMSILK, TROUT, GLOWFIN, EEL, NEST, REEDS, SUNSTONE, SPINEPLANT, BED_HEAD, CRAFT_TABLE, CAMPFIRE, VENISON, ROAST,
  GRILLED, TOOL_IDS, heightOf, CANOPY, NEEDLES, BLOSSOM, CHEST, FURNACE, DOOR, DOOR_TOP, shapeOf, occludes,
  DESERT, TUNDRA, FOREST, MEADOW, GLOWCAP, ASHLANDS, MIRE,
  HB, DYE_IDS, idx, BLOCKS, BIOME_NAMES, FACES, FLOATS, ATLAS_COLS, World, meshChunk, makeAtlas, tileColors, chunkMap, seedFromText, solid, plant, tileUV, chunkKey, HAND_TILES,
} from './world.js'
import { Sfx } from './audio.js'
import { Creatures } from './creatures.js'
import { Weather } from './weather.js'
import { Survival, HOTBAR_SLOTS, breakTime, canHarvest, damageOf, toolOf, dropOf, rollLoot } from './survival.js'
import { Inventory } from './inventory.js'
import { Crawlers } from './crawlers.js'
import { Fishing } from './fishing.js'
import { Drops } from './drops.js'
import { Ambient } from './ambient.js'
import { Folk, PROFESSIONS } from './folk.js'
import { RECIPES, SECRET, layout as recipeLayout } from './recipes.js'
import { Warden } from './warden.js'
import { Wisps } from './wisps.js'
import { Journal } from './journal.js'
import { MapView } from './map.js'
import { Menu } from './menu.js'
import { Perf, viewPlanes, boxInView } from './perf.js'
import { FarTerrain } from './lod.js'
import { STRIDE as PACKED, NEAR_SCALE, FAR_SCALE, packChunk, packQuads, visibleRuns, quadIndices } from './pack.js'
import { exportWorld, importWorld } from './backup.js'
import { kindOf, blockOf, makeContainer, tickFurnace, takeAll, saveContainers, loadContainers, isFurnace, isStation, tickStation } from './containers.js'
import { loadStates, saveStates, facingFromYaw, FACING_NAMES } from './blockstate.js'
import { rayBox, FACING_VEC, boxesFor, OPENS, SEATS, LADDERS, WALL_MOUNTED, HOLDERS, WRITABLE } from './shapes.js'
import { displayName } from './itemextra.js'
import { analyseRoom, scoreGarden, makeLetter, visitorComment, cleanMail, cleanHome, MAIL_MAX, SENDERS } from './homestead.js'
import { History, colourOf, recoloured, chiselNext, copyArea, encodeBlueprint, decodeBlueprint, MAX_AREA } from './builder.js'

const HOTBAR = [MOSS, SOIL, STONE, RUBBLE, PLANKS, TIMBER, BRICK, GLASS, LAMP]
const BANNER_PATTERNS = ['Plain', 'Striped', 'Crossed', 'Bordered']
const DYE_NAMES = ['White', 'Light grey', 'Grey', 'Black', 'Brown', 'Red', 'Orange', 'Yellow', 'Lime', 'Green', 'Cyan', 'Light blue', 'Blue', 'Purple', 'Magenta', 'Pink']
/** What cooks into what on a campfire. */
const COOKS = { [VENISON]: ROAST, [TROUT]: GRILLED, [EEL]: GRILLED }
const DAY_LENGTH = 600 // seconds for a full day
const REACH = 6
const PW = 0.3, PH = 1.8, EYE = 1.62
const CLOUD_Y = 92
const STRIDE = FLOATS * 4
const MAX_VIEW = 24 // the most chunks of full detail
const DARK_RANGE = 64 // blocks within which faces no light reaches are still drawn

// ---------- matrices (column-major) ----------
function mul4(a, b) {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  return o
}
const mulAll = (...ms) => ms.reduce((a, b) => mul4(a, b))
function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2)
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0])
}
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm3 = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const translate = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1])
const scale = (s) => new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1])
function rotX(a) {
  const c = Math.cos(a), s = Math.sin(a)
  return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1])
}
function rotZ(a) {
  const c = Math.cos(a), s = Math.sin(a)
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
}
function rotY(a) {
  const c = Math.cos(a), s = Math.sin(a)
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1])
}
const viewMatrix = (eye, yaw, pitch) => mulAll(rotX(-pitch), rotY(-yaw), translate(-eye[0], -eye[1], -eye[2]))

// ---------- shaders ----------
const VS = `
attribute vec4 aPos; attribute vec2 aUV; attribute float aShade; attribute vec2 aLight;
uniform float uPacked; uniform vec4 uXform;
uniform mat4 uMVP; uniform vec3 uEye; uniform float uFogNear; uniform float uFogFar; uniform float uTime; uniform float uWave;
varying vec2 vUV; varying float vShade; varying vec2 vLight; varying float vFog;
void main() {
  // packed meshes (pack.js) give positions in small steps from their own corner, and the shade as a code
  vec3 at = aPos.xyz;
  float shade = aShade;
  if (uPacked > 0.5) {
    at = uXform.xyz + aPos.xyz * uXform.w;
    shade = aPos.w > 254.5 ? 0.921 : aPos.w * 0.01;
  }
  vec3 p = at;
  if (uWave > 0.5 && fract(p.y) > 0.5) p.y += sin(uTime * 1.7 + p.x * 0.9 + p.z * 0.7) * 0.045 - 0.04;
  // the tops of grass and flowers sway in the wind
  if (shade > 0.9205 && shade < 0.9215) {
    float w = uTime * 1.9 + at.x * 0.45 + at.z * 0.3;
    p.x += sin(w) * 0.09 + sin(w * 2.3) * 0.03;
    p.z += cos(w * 0.8) * 0.06;
  }
  gl_Position = uMVP * vec4(p, 1.0);
  vUV = aUV; vShade = shade; vLight = aLight;
  vFog = clamp((length(p - uEye) - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
}`
const FS = `
precision mediump float;
uniform sampler2D uTex; uniform vec3 uFog; uniform float uDay; uniform vec3 uSkyTint; uniform float uAlpha; uniform float uCut;
varying vec2 vUV; varying float vShade; varying vec2 vLight; varying float vFog;
void main() {
  vec4 t = texture2D(uTex, vUV);
  if (t.a < uCut) discard;
  vec3 light;
  if (vShade > 1.5) light = vec3(vShade - 1.0); // glowing: 2 is full brightness
  else {
    vec3 sky = uSkyTint * (vLight.x * vLight.x) * uDay;
    vec3 lamp = vec3(1.0, 0.8, 0.56) * (vLight.y * vLight.y) * 1.2;
    light = (max(sky, lamp) + 0.035) * vShade;
  }
  gl_FragColor = vec4(mix(t.rgb * light, uFog, vFog), uAlpha);
}`
const SKY_VS = `attribute vec2 aPos; varying vec2 vNdc; void main() { vNdc = aPos; gl_Position = vec4(aPos, 0.9999, 1.0); }`
const SKY_FS = `
precision highp float;
uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uSunDir; uniform vec3 uSunCol;
uniform float uNight; uniform float uTanX; uniform float uTanY; uniform float uYaw; uniform float uPitch;
varying vec2 vNdc;
void main() {
  vec3 v = normalize(vec3(vNdc.x * uTanX, vNdc.y * uTanY, -1.0));
  float cp = cos(uPitch), sp = sin(uPitch);
  vec3 a = vec3(v.x, v.y * cp - v.z * sp, v.y * sp + v.z * cp);
  float cy = cos(uYaw), sy = sin(uYaw);
  vec3 d = vec3(a.x * cy + a.z * sy, a.y, -a.x * sy + a.z * cy);
  float up = max(d.y, 0.0);
  vec3 col = mix(uHorizon, uZenith, smoothstep(0.0, 0.55, up));
  float sd = dot(d, uSunDir);
  col += uSunCol * (smoothstep(0.9990, 0.9994, sd) * 1.6 + pow(max(sd, 0.0), 48.0) * 0.4 + pow(max(sd, 0.0), 6.0) * 0.12);
  float md = dot(d, -uSunDir);
  float moon = smoothstep(0.9993, 0.9996, md);
  vec3 q = d * 160.0; vec3 cell = floor(q);
  float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float star = step(0.9975, h) * step(length(fract(q) - 0.5), 0.3) * smoothstep(0.0, 0.2, d.y);
  col += uNight * (vec3(0.85, 0.88, 1.0) * moon * (0.8 + 0.2 * step(0.35, fract(sin(dot(floor(d * 3000.0), vec3(1.7, 9.2, 3.1))) * 91.7)))
    + vec3(0.9, 0.92, 1.0) * star * (1.0 - moon));
  gl_FragColor = vec4(col, 1.0);
}`
const CLOUD_VS = `
attribute vec2 aPos; uniform mat4 uMVP; uniform vec3 uCenter; uniform float uSize; uniform float uY;
varying vec2 vXZ;
void main() { vXZ = uCenter.xz + aPos * uSize; gl_Position = uMVP * vec4(vXZ.x, uY, vXZ.y, 1.0); }`
const CLOUD_FS = `
precision highp float;
uniform float uTime; uniform vec3 uCol; uniform vec3 uEye; uniform float uFar; uniform float uCover;
varying vec2 vXZ;
float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 p = vXZ * 0.018 + vec2(uTime * 0.012, uTime * 0.004);
  float v = nn(p) * 0.55 + nn(p * 2.1 + 3.7) * 0.3 + nn(p * 4.3 + 7.1) * 0.15;
  float a = smoothstep(0.5 - uCover * 0.24, 0.64 - uCover * 0.2, v);
  a *= 1.0 - smoothstep(uFar * 0.55, uFar, length(vXZ - uEye.xz));
  if (a < 0.02) discard;
  gl_FragColor = vec4(uCol * (0.82 + 0.18 * smoothstep(0.5, 0.75, v)), a * 0.8);
}`
const LINE_VS = `attribute vec3 aPos; uniform mat4 uMVP; void main() { gl_Position = uMVP * vec4(aPos, 1.0); }`
const LINE_FS = `precision mediump float; uniform vec4 uColor; void main() { gl_FragColor = uColor; }`

function compile(gl, vs, fs) {
  const p = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    gl.attachShader(p, s)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
  const loc = {}
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
  for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); loc[u.name] = gl.getUniformLocation(p, u.name) }
  const m = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES)
  for (let i = 0; i < m; i++) { const a = gl.getActiveAttrib(p, i); loc[a.name] = gl.getAttribLocation(p, a.name) }
  return { p, loc }
}

const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const clamp01 = (v) => Math.max(0, Math.min(1, v))

const root_card = (cover) => cover.querySelector('.vv-card')

/**
 * Draws a shaped block's boxes as a small 3D picture (the same slanted view as a cube): each box shows its
 * top and its two near sides, with the picture cut to where that part of the box is in the cell.
 */
function boxesIcon(g, atlas, B, src) {
  const boxes = boxesFor(B.shape, 0, 0).slice().sort((a, b) => a[1] - b[1] || (b[0] - b[2]) - (a[0] - a[2]))
  const part = (tile, m, x0, y0, x1, y1, dark) => {
    const [sx, sy] = src(tile)
    const w = (x1 - x0) * 16, h = (y1 - y0) * 16
    if (w <= 0 || h <= 0) return
    g.setTransform(...m)
    g.drawImage(atlas, sx + x0 * 16, sy + y0 * 16, w, h, x0 * 16, y0 * 16, w, h)
    if (dark) { g.fillStyle = `rgba(0,0,0,${dark})`; g.fillRect(x0 * 16, y0 * 16, w, h) }
  }
  for (const [x0, y0, z0, x1, y1, z1] of boxes) {
    part(B.tiles[0], [0.875, -0.4375, 0.875, 0.4375, 2, 9 + 14 * (1 - y1)], x0, z0, x1, z1, 0)
    part(B.tiles[1], [0.875, 0.4375, 0, 0.875, 2 + 14 * x0, 9 - 7 * x0], z0, 1 - y1, z1, 1 - y0, 0.22)
    part(B.tiles[1], [0.875, -0.4375, 0, 0.875, 2 + 14 * z1, 9 + 7 * z1], x0, 1 - y1, x1, 1 - y0, 0.4)
  }
  g.setTransform(1, 0, 0, 1, 0, 0)
}

/** Draws a block as a small 3D icon (or a flat picture for plants) on a 32x32 canvas. */
function drawIcon(canvas, atlas, id) {
  const g = canvas.getContext('2d')
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, 32, 32)
  g.imageSmoothingEnabled = false
  const B = BLOCKS[id]
  if (!B?.tiles) return // an empty slot
  const src = (tile) => [(tile % ATLAS_COLS) * 16, Math.floor(tile / ATLAS_COLS) * 16]
  if (B.plant || B.item || B.icon === 'flat') {
    const [sx, sy] = src(B.tiles[B.iconTile || 0])
    g.drawImage(atlas, sx, sy, 16, 16, 2, 2, 28, 28)
    return
  }
  if (B.icon === 'boxes') { boxesIcon(g, atlas, B, src); return }
  if (B.icon === 'post') {
    const [sx, sy] = src(B.tiles[0])
    g.drawImage(atlas, sx, sy, 16, 16, 12, 2, 8, 28)
    return
  }
  const face = (tile, m, dark) => {
    const [sx, sy] = src(tile)
    g.setTransform(...m)
    g.drawImage(atlas, sx, sy, 16, 16, 0, 0, 16, 16)
    if (dark) { g.fillStyle = `rgba(0,0,0,${dark})`; g.fillRect(0, 0, 16, 16) }
  }
  // a block drawn as a cube; `h` is how tall it is (a slab is half a cube, which sits lower in its square)
  const cube = (h) => {
    const drop = 14 * (1 - h)
    face(B.tiles[0], [0.875, -0.4375, 0.875, 0.4375, 2, 9 + drop], 0)
    face(B.tiles[1], [0.875, 0.4375, 0, 0.875 * h, 2, 9 + drop], 0.22)
    face(B.tiles[1], [0.875, -0.4375, 0, 0.875 * h, 16, 16 + drop], 0.4)
  }
  if (B.shape === 'slab') cube(0.5)
  else if (B.shape === 'stair') {
    // a step: a slab with a full-height block over its left half
    cube(0.5)
    g.save()
    g.beginPath()
    g.rect(0, 0, 16, 32)
    g.clip()
    cube(1)
    g.restore()
  } else cube(1)
  g.setTransform(1, 0, 0, 1, 0, 0)
}

export class Game {
  /**
   * @param {HTMLElement} host
   * @param {{ seed: string, renderDistance: number, sensitivity: number, fov: number, volume: number,
   *   load(key: string): any, save(key: string, value: any): void, log: any }} opts
   */
  constructor(host, opts) {
    this.opts = opts
    this.visible = false
    this.playing = false
    this.paletteOpen = false
    this.fallbackLook = false
    this.keys = new Set()
    this.mouse = { left: false, right: false, repeat: 0 }
    this.slot = 0
    this.hotbar = HOTBAR.slice()
    this.lastSpace = 0
    this.time = 0
    this.fpsAcc = 0
    this.fpsFrames = 0
    this.fps = 0
    this.lastRender = 0
    this.unloadTick = 0
    this.particles = []
    this.swing = 0
    this.walk = 0
    this.stepDist = 0
    this.wasInWater = false
    this.disposers = []
    this.perf = new Perf()
    this.sfx = new Sfx()
    this.sfx.setVolume((opts.volume ?? 50) / 100)

    this.buildDom(host)
    this.applyScale()
    this.survival = new Survival(this.root)
    this.inv = new Inventory(this.root, {
      survival: this.survival,
      icon: (c, id) => drawIcon(c, this.atlas, id),
      dropAtFeet: (id, n, wear, extra) => { const p = this.player.pos, f = this.forward(); this.drops.spawn(id, n, p[0] + f[0] * 0.8, p[1] + 1.2, p[2] + f[2] * 0.8, f, 1.5, wear, extra) },
      crafted: (id) => this.crafted(id),
      sound: (k, m) => this.sfx.play(k, m),
      changed: () => this.drawHotbar(),
      slot: () => this.slot,
      nearbyChests: () => this.chestsNear(6),
      known: () => this.known,
      pinned: () => this.pin,
      setPin: (id) => { this.pin = id; this.drawPin(); this.editsDirty = true },
      masterwork: (id, mw) => { this.flash(mw.extra ? `A masterwork! A ${BLOCKS[id].name.toLowerCase()} with a charm already set` : `A lucky batch: one extra ${BLOCKS[id].name.toLowerCase()}`); this.sfx.play('treasure') },
    })
    this.known = new Set()
    this.hist = new History()
    this.clip = null
    this.wandA = null
    this.pin = null
    this.pinEl = document.createElement('div')
    this.pinEl.className = 'vv-pinned'
    this.pinEl.hidden = true
    this.root.append(this.pinEl)
    this.map = new MapView(this.root)
    this.journal = new Journal(this.root, this.sfx)
    this.journal.onChange(() => this.drawJournal())
    this.sleepEl = document.createElement('div')
    this.sleepEl.className = 'vv-sleep'
    this.root.append(this.sleepEl)
    this.signLabel = document.createElement('div')
    this.signLabel.className = 'vv-signlabel'
    this.signLabel.hidden = true
    this.root.append(this.signLabel)
    this.mining = null
    this.atlas = makeAtlas()
    this.tileCols = tileColors(this.atlas)
    this.survival.setAtlas(this.atlas)
    this.initGL()
    this.loadWorld()
    this.menu = new Menu(root_card(this.cover), {
      paused: () => this.started,
      play: () => this.playOrWake(),
      dead: () => this.deathInfo(),
      worlds: () => this.worlds,
      current: () => this.worldEntry(),
      playWorld: (id) => this.switchWorld(id),
      createWorld: (o) => this.createWorld(o),
      resetWorld: (id) => this.resetWorld(id),
      deleteWorld: (id) => this.deleteWorld(id),
      exportWorld: (id) => this.exportWorld(id),
      importWorld: (text) => this.importWorld(text),
      setMode: (m) => this.setMode(m),
      mode: () => this.survival.mode,
      renderNotes: (el) => this.journal.render(el),
      notesCount: () => `${this.journal.done.size} of ${this.journal.total}`,
      openSettings: opts.openSettings,
      message: () => this.msg.textContent,
    })
    this.menu.show('main')
    this.drawHotbar()
    this.buildPalette()
    this.bindInput()

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(this.root)
    // Whether the panel is really on screen: Tinkr's own signal can miss a change around a reload.
    this.onScreen = false
    this.io = new IntersectionObserver((entries) => {
      this.onScreen = entries[entries.length - 1].isIntersecting
      this.applyVisible()
    })
    this.io.observe(this.root)
    this.resize()

    this.saveTimer = setInterval(() => this.autosave(), 5000)
    this.frame = this.frame.bind(this)
  }

  // ---------- setup ----------

  buildDom(host) {
    const root = document.createElement('div')
    root.className = 'vv-root'
    root.tabIndex = 0
    root.innerHTML = `
      <canvas class="vv-canvas"></canvas>
      <div class="vv-water"></div>
      <div class="vv-flashlight"></div>
      <div class="vv-bossbar" hidden><b>The Ember Warden</b><div class="vv-bosshp"><i></i></div></div>
      <div class="vv-cross"></div>
      <div class="vv-info"></div>
      <pre class="vv-perf" hidden></pre>
      <div class="vv-name"></div>
      <div class="vv-hotbar"></div>
      <div class="vv-palette" hidden>
        <div class="vv-card">
          <div class="vv-ptitle">Choose a block for this slot</div>
          <input class="vv-psearch" type="text" placeholder="Search blocks…">
          <div class="vv-grid"></div>
          <div class="vv-talk"></div>
          <div class="vv-signedit" hidden>
            <input class="vv-signtext" type="text" maxlength="120" placeholder="What does it say?">
            <div class="vv-signbtns"><button class="tk-button primary vv-signok">Write</button><button class="tk-button vv-signno">Cancel</button></div>
          </div>
          <div class="vv-mail" hidden></div>
          <div class="vv-bpedit" hidden>
            <input class="vv-bpname" type="text" maxlength="40" placeholder="Name this blueprint">
            <textarea class="vv-bptext" rows="5" placeholder="Paste a blueprint here, or copy an area with the builder wand and press Make from copy"></textarea>
            <div class="vv-signbtns">
              <button class="tk-button vv-bpmake">Make from copy</button><button class="tk-button primary vv-bpuse">Use this text</button>
              <button class="tk-button vv-bpsave">Save to list</button><button class="tk-button vv-bpclose">Close</button>
            </div>
            <div class="vv-bplist"></div>
          </div>
        </div>
      </div>
      <div class="vv-cover">
        <div class="vv-card vv-menucard"></div>
      </div>`
    host.append(root)
    this.root = root
    this.canvas = root.querySelector('.vv-canvas')
    this.waterEl = root.querySelector('.vv-water')
    this.info = root.querySelector('.vv-info')
    this.perfEl = root.querySelector('.vv-perf')
    this.nameEl = root.querySelector('.vv-name')
    this.hotbarEl = root.querySelector('.vv-hotbar')
    this.paletteEl = root.querySelector('.vv-palette')
    this.cover = root.querySelector('.vv-cover')
    this.msg = document.createElement('div') // problems to tell the player about, shown on the menu
  }

  initGL() {
    const gl = this.canvas.getContext('webgl', { antialias: false, alpha: false })
    if (!gl) {
      this.msg.textContent = 'WebGL is not available here, so the world cannot be drawn.'
      this.gl = null
      return
    }
    this.gl = gl
    this.msg.textContent = ''
    this.opts.log.info(`Graphics: ${gl.getParameter(gl.VERSION)}, lost=${gl.isContextLost()}`)
    this.prog = compile(gl, VS, FS)
    this.skyProg = compile(gl, SKY_VS, SKY_FS)
    this.cloudProg = compile(gl, CLOUD_VS, CLOUD_FS)
    this.lineProg = compile(gl, LINE_VS, LINE_FS)
    this.tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.quadBuf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW)
    this.lineBuf = gl.createBuffer()
    this.dynBuf = gl.createBuffer()
    // every packed face is drawn through this one list of indices
    if (!gl.getExtension('OES_element_index_uint')) this.opts.log.warn('No 32-bit indices: big meshes may draw wrong')
    this.quadIdx = gl.createBuffer()
    this.quadCap = 0
    this.lod = null // its buffers belonged to the old context
    if (this.world) for (const c of this.world.chunks.values()) { c.buf = c.wbuf = null; c.dirty = true }
  }

  /** The list of worlds, made from the old single "seed" setting the first time. */
  loadWorldList() {
    const list = this.opts.load('worlds')
    this.worlds = Array.isArray(list) ? list.filter((w) => w && typeof w.id === 'string' && typeof w.seed === 'string') : []
    if (!this.worlds.length) {
      const seed = String(this.opts.seed || 'valley')
      const p = this.opts.load(`save.player.${seed}`)
      this.worlds = [{ id: seed, name: seed === 'valley' ? 'The Valley' : seed, seed, mode: p?.survival?.mode === 'survival' ? 'survival' : 'creative', created: Date.now(), played: Date.now() }]
    }
    const cur = this.opts.load('currentWorld')
    this.worldId = this.worlds.some((w) => w.id === cur) ? cur : this.worlds[0].id
  }

  worldEntry() {
    return this.worlds.find((w) => w.id === this.worldId) || this.worlds[0]
  }

  saveWorldList() {
    this.opts.save('worlds', this.worlds)
    this.opts.save('currentWorld', this.worldId)
  }

  switchWorld(id) {
    if (id === this.worldId) return
    this.inv.hide()
    this.save()
    this.worldId = id
    this.started = false
    this.loadWorld()
  }

  createWorld({ name, seed, mode }) {
    const id = 'w' + Date.now().toString(36)
    this.worlds.push({ id, name: String(name).slice(0, 40), seed: String(seed).slice(0, 40), mode: mode === 'creative' ? 'creative' : 'survival', created: Date.now(), played: 0 })
    this.switchWorld(id)
  }

  /** Back to how the land was made: building, bag and progress all gone. */
  resetWorld(id) {
    if (id === this.worldId) this.inv.hide()
    this.opts.save(`save.edits.${id}`, null)
    this.opts.save(`save.player.${id}`, null)
    this.opts.save(`save.containers.${id}`, null)
    this.opts.save(`save.states.${id}`, null)
    if (id !== this.worldId) return
    this.started = false
    this.loadWorld(true)
  }

  deleteWorld(id) {
    if (id === this.worldId) this.inv.hide()
    this.opts.save(`save.edits.${id}`, null)
    this.opts.save(`save.player.${id}`, null)
    this.opts.save(`save.containers.${id}`, null)
    this.opts.save(`save.states.${id}`, null)
    this.worlds = this.worlds.filter((w) => w.id !== id)
    if (!this.worlds.length) this.worlds.push({ id: 'w' + Date.now().toString(36), name: 'World 1', seed: Math.random().toString(36).slice(2, 8), mode: 'survival', created: Date.now(), played: 0 })
    if (id === this.worldId) { this.worldId = this.worlds[0].id; this.started = false; this.loadWorld(true) }
    else this.saveWorldList()
  }

  /** A world as text, to keep somewhere safe. */
  exportWorld(id) {
    if (id === this.worldId) this.save() // include what hasn't been saved yet
    return exportWorld(id, this.opts)
  }

  /** Adds a world from backup text. It's always a new one: nothing is overwritten. */
  importWorld(text) {
    const result = importWorld(text, this.opts)
    if (result.worldId) this.worlds = this.opts.load('worlds')
    return result
  }

  /** Loads the current world. `fresh`: its saves were just wiped, so ignore anything held in memory. */
  loadWorld(fresh) {
    if (!this.worlds) this.loadWorldList()
    if (this.world) this.dropAllChunks()
    const entry = this.worldEntry()
    this.worldId = entry.id
    entry.played = Date.now()
    this.saveWorldList()
    this.seedText = entry.id // what its saves are filed under
    this.lastSavedPlayer = null
    this.world = new World(seedFromText(entry.seed), fresh ? null : this.opts.load(`save.edits.${this.seedText}`))
    this.editsDirty = false
    // chests and furnaces: "x,y,z" -> what's in them
    this.containers = loadContainers(fresh ? null : this.opts.load(`save.containers.${this.seedText}`))
    this.lastSavedContainers = JSON.stringify(saveContainers(this.containers))
    // what single blocks remember (which way they face, open or shut, text): "x,y,z" -> { f, v, t, p, s }
    this.states = loadStates(fresh ? null : this.opts.load(`save.states.${this.seedText}`))
    this.world.states = this.states
    this.hist = new History()
    this.clip = null
    this.wandA = null
    this.home = null; this.mail = []; this.bestComfort = 0; this.lastMailDay = null; this.gardenBest = -1; this.room = null; this.mailSeq = 0
    this.world.recorder = (x, y, z, o, os) => this.hist.record(x, y, z, o, os)
    this.lastSavedStates = JSON.stringify(saveStates(this.states))
    this.offsets = null
    this.particles = []
    this.creatures = new Creatures(this.world, this.sfx)
    this.wisps = new Wisps(this.world, this.sfx)
    this.ambient = new Ambient(this.world, this.sfx)
    this.folk = new Folk(this.world, this.sfx)
    this.warden = new Warden(this.world, this.sfx)
    this.crawlers = new Crawlers(this.world, this.sfx)
    this.fishing = new Fishing(this.world, this.sfx)
    this.drops = new Drops(this.world, this.sfx)
    this.dead = false
    this.eating = null
    this.nightOutside = false
    this.weather = new Weather()
    this.storm = 0
    const p = fresh ? null : this.opts.load(`save.player.${this.seedText}`)
    this.weather.restore(p?.weather)
    this.survival.restore(p?.survival || { mode: entry.mode })
    if (!p) { this.survival.bag.forEach((s) => { s.id = AIR; s.count = 0; s.wear = 0; delete s.extra }); this.survival.spawnPoint = null; this.hotbar = HOTBAR.slice() }
    this.journal.restore(p?.journal)
    this.home = cleanHome(p?.home)
    this.mail = cleanMail(p?.mail)
    this.mailSeq = this.mail.reduce((n, m) => Math.max(n, m.id), 0)
    this.bestComfort = Number.isFinite(p?.bestComfort) ? Math.max(0, Math.min(100, p.bestComfort)) : 0
    this.lastMailDay = Number.isInteger(p?.lastMailDay) ? p.lastMailDay : null
    this.gardenBest = Number.isInteger(p?.gardenBest) ? p.gardenBest : -1
    this.survival.rested = Number.isFinite(p?.rested) && p.rested > 0 ? Math.min(900, p.rested) : 0
    this.known = new Set(Array.isArray(p?.known) ? p.known.filter((n) => Number.isInteger(n) && SECRET.includes(n)) : [])
    this.pin = Number.isInteger(p?.pin) && BLOCKS[p.pin] ? p.pin : null
    this.drawPin()
    // planted saplings: "x,y,z" -> game time planted
    this.saplings = new Map(Array.isArray(p?.saplings) ? p.saplings.filter((e) => Array.isArray(e) && e.length === 2 && typeof e[0] === 'string' && Number.isFinite(e[1])) : [])
    this.folk.restore(p?.folk)
    this.warden.restore(p?.wardens)
    this.petPending = p?.companion || null
    this.drops.restore(p?.drops)
    this.deathPos = Array.isArray(p?.deathPos) && p.deathPos.length === 3 && p.deathPos.every(Number.isFinite) ? p.deathPos : null
    this.map.mark = this.deathPos
    // both halves of each placed bed: "x,y,z" -> "x,y,z"
    this.beds = new Map(Array.isArray(p?.beds) ? p.beds.filter((e) => Array.isArray(e) && e.length === 2 && e.every((c) => typeof c === 'string')) : [])
    this.restoreCooking(p?.cooking)
    this.scented = new Set()
    this.drawJournal()
    this.fallTop = null
    this.player = { pos: [0, 0, 0], vel: [0, 0, 0], yaw: 0, pitch: 0, fly: false, onGround: false }
    if (p && Array.isArray(p.pos) && p.pos.length >= 3 && p.pos.every(Number.isFinite)) {
      Object.assign(this.player, { pos: p.pos.slice(0, 3), yaw: +p.yaw || 0, pitch: +p.pitch || 0, fly: !!p.fly })
      this.time = +p.time || 0
      if (Array.isArray(p.hotbar) && p.hotbar.length === 9 && p.hotbar.every((id) => Number.isInteger(id) && BLOCKS[id] && id !== AIR && id !== WATER)) this.hotbar = p.hotbar.slice()
    } else {
      this.time = DAY_LENGTH * 0.04
      this.spawn()
    }
    // saved while fainted: your things stay where you fell, and you wake where you would have
    if (p?.dead) this.wakeUp()
    if (this.slotEls) this.drawHotbar()
  }

  /** Full health again, at your bed or back at the start. */
  wakeUp() {
    this.survival.revive()
    const sp = this.survival.spawnPoint
    if (sp) Object.assign(this.player, { pos: sp.slice(), vel: [0, 0, 0] })
    else this.spawn()
  }

  spawn() {
    const w = this.world
    let sx = 8, sz = 8
    search: for (let r = 0; r < 240; r += 4) {
      for (let a = 0; a < 8; a++) {
        const x = Math.round(Math.cos((a / 8) * Math.PI * 2) * r), z = Math.round(Math.sin((a / 8) * Math.PI * 2) * r)
        if (w.heightAt(x, z) > SEA + 1) { sx = x; sz = z; break search }
      }
    }
    const cx = Math.floor(sx / CS), cz = Math.floor(sz / CS)
    if (!w.getChunk(cx, cz)) w.generate(cx, cz)
    let y = H - 1
    while (y > 0 && !solid(w.get(sx, y, sz)) && w.get(sx, y, sz) !== WATER) y--
    Object.assign(this.player, { pos: [sx + 0.5, y + 1, sz + 0.5], vel: [0, 0, 0] })
  }

  dropAllChunks() {
    const gl = this.gl
    for (const c of this.world.chunks.values()) {
      if (gl && c.buf) gl.deleteBuffer(c.buf)
      if (gl && c.wbuf) gl.deleteBuffer(c.wbuf)
    }
    this.world.chunks.clear()
    this.lod?.dispose()
    this.lod = null
  }

  applyScale() {
    const s = Number(this.opts.uiScale)
    this.root.style.setProperty('--s', String(Number.isFinite(s) && s > 0 ? Math.min(2.5, Math.max(0.8, s)) : 1.4))
  }

  setOptions(opts) {
    const rescaled = opts.renderScale !== this.opts.renderScale
    this.opts = opts
    this.applyScale()
    if (rescaled) this.resize()
    this.offsets = null
    this.sfx.setVolume((opts.volume ?? 50) / 100)
  }

  /** The timer's save: every time while paused, less often during play, so a crash loses little. */
  autosave() {
    // A stack on the cursor or in the crafting grid isn't in the bag, so saving now would leave it out.
    if (this.inv.holding) return
    if (this.playing && performance.now() - (this.savedAt || 0) < 15000) return
    this.save()
  }

  save() {
    if (!this.world) return
    this.savedAt = performance.now()
    if (this.editsDirty) {
      this.opts.save(`save.edits.${this.seedText}`, this.world.serializeEdits())
      this.editsDirty = false
    }
    const p = this.player
    const pos = p.pos.map((v) => Math.round(v * 100) / 100)
    const state = { pos, yaw: +p.yaw.toFixed(3), pitch: +p.pitch.toFixed(3), fly: p.fly, time: Math.round(this.time), hotbar: this.hotbar, weather: this.weather.state(), survival: this.survival.state(), journal: this.journal.state(), known: [...(this.known || [])], pin: this.pin, home: this.home, mail: this.mail, bestComfort: this.bestComfort, lastMailDay: this.lastMailDay, gardenBest: this.gardenBest, rested: Math.round(this.survival.rested || 0), saplings: [...this.saplings], folk: this.folk.state, wardens: this.warden.state(), companion: this.creatures.petState() || this.petPending, drops: this.drops.state(), deathPos: this.deathPos, dead: this.dead || undefined, beds: [...this.beds], cooking: this.cooking.map((c) => [c.x, c.y, c.z, c.ox, c.oz, c.id, Math.round(c.t * 10) / 10]) }
    const json = JSON.stringify(state)
    if (json !== this.lastSavedPlayer) {
      this.lastSavedPlayer = json
      this.opts.save(`save.player.${this.seedText}`, state)
    }
    const boxes = saveContainers(this.containers)
    const boxJson = JSON.stringify(boxes)
    if (boxJson !== this.lastSavedContainers) {
      this.lastSavedContainers = boxJson
      this.opts.save(`save.containers.${this.seedText}`, boxes)
    }
    const remembered = saveStates(this.states)
    const memJson = JSON.stringify(remembered)
    if (memJson !== this.lastSavedStates) {
      this.lastSavedStates = memJson
      this.opts.save(`save.states.${this.seedText}`, remembered)
    }
  }

  // ---------- input ----------

  on(target, type, fn, options) {
    target.addEventListener(type, fn, options)
    this.disposers.push(() => target.removeEventListener(type, fn, options))
  }

  bindInput() {
    const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyF', 'KeyE', 'KeyM', 'KeyQ', 'KeyR',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

    this.on(this.cover, 'mousedown', (e) => { if (!e.target.closest('input, textarea')) e.preventDefault() })
    this.on(this.paletteEl, 'mousedown', (e) => {
      // a click outside the grid closes it
      if (e.target === this.paletteEl) { e.preventDefault(); this.closePalette(true) }
    })
    this.on(this.root, 'mousedown', (e) => {
      if (e.target !== this.canvas) return // the canvas can be replaced, so listen on the root
      e.preventDefault()
      if (!this.playing) { this.begin(); return }
      this.root.focus({ preventScroll: true })
      if (e.button === 0) { this.mouse.left = true; this.mouse.repeat = 0.25; this.act('dig') }
      else if (e.button === 2) { this.mouse.right = true; this.mouse.repeat = 0.25; this.act('place') }
      else if (e.button === 1) this.act('pick')
    })
    this.on(window, 'mouseup', (e) => {
      if (e.button === 0) this.mouse.left = false
      if (e.button === 2) this.mouse.right = false
    })
    this.on(this.root, 'contextmenu', (e) => e.preventDefault())
    this.on(document, 'mousemove', (e) => {
      const locked = document.pointerLockElement === this.canvas
      if (!this.playing || this.paletteOpen || !(locked || (this.fallbackLook && e.target === this.canvas))) return
      const s = 0.0022 * (this.opts.sensitivity || 1)
      const p = this.player
      p.yaw -= e.movementX * s
      p.pitch = Math.max(-1.55, Math.min(1.55, p.pitch - e.movementY * s))
    })
    this.on(this.root, 'wheel', (e) => {
      if (!this.playing || this.paletteOpen) return
      e.preventDefault()
      this.selectSlot((this.slot + (e.deltaY > 0 ? 1 : -1) + 9) % 9)
    }, { passive: false })
    this.on(this.root, 'keydown', (e) => {
      if (!this.playing) {
        if (e.code === 'Enter' && (this.menu.screen === 'main' || this.menu.screen === 'dead')) { e.preventDefault(); this.playOrWake() }
        if (e.code === 'Escape' && this.menu.screen !== 'main') { e.preventDefault(); this.menu.show('main') }
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !this.paletteOpen) { e.preventDefault(); e.stopPropagation(); this.undo(); return }
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'F3') { e.preventDefault(); e.stopPropagation(); this.togglePerf(); return }
      if (this.paletteOpen) {
        if (this.inv.open && this.inv.key(e)) { e.preventDefault(); e.stopPropagation(); return }
        if (e.code === 'Escape' || e.code === 'KeyE') { e.preventDefault(); e.stopPropagation(); this.closePalette(true) }
        return
      }
      if (e.code === 'Escape') { this.end('Escape pressed'); return }
      const digit = /^Digit([1-9])$/.exec(e.code)
      if (digit) { e.preventDefault(); e.stopPropagation(); this.selectSlot(+digit[1] - 1); return }
      if (!GAME_KEYS.has(e.code)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat) return
      if (e.code === 'KeyE') { this.openPalette(); return }
      if (e.code === 'KeyM') { this.map.toggle(); return }
      if (e.code === 'KeyQ') { this.dropSelected(e.shiftKey); return }
      if (e.code === 'KeyR') { this.fishAction(); return }
      if (e.code === 'KeyF') this.toggleFly()
      if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        const now = performance.now()
        if (now - (this.lastForward || 0) < 300) {
          this.sprintLatch = true
          if (this.survival.on && this.survival.faint) this.flash('Too hungry to sprint: eat something')
        }
        this.lastForward = now
      }
      if (e.code === 'Space') {
        const now = performance.now()
        // two quick jumps are just jumps in Survival
        if (now - this.lastSpace < 280) { if (!this.survival.on) this.toggleFly(); this.lastSpace = 0 } else this.lastSpace = now
      }
      this.keys.add(e.code)
    })
    this.on(this.root, 'keyup', (e) => {
      this.keys.delete(e.code)
      if (GAME_KEYS.has(e.code)) e.preventDefault()
    })
    this.on(this.root, 'focusout', (e) => {
      if (this.root.contains(e.relatedTarget)) return
      this.keys.clear()
      if (this.fallbackLook && this.playing) this.end('focus left the game')
    })
    this.on(document, 'pointerlockchange', () => {
      if (document.pointerLockElement === this.canvas) return
      if (this.playing && !this.fallbackLook && !this.paletteOpen) this.end('mouse released')
    })
    this.watchContext(this.canvas)
  }

  /** If the browser drops the 3D context, wait briefly for it to come back, else start over on a new canvas. */
  watchContext(canvas) {
    this.on(canvas, 'webglcontextlost', (e) => {
      if (canvas !== this.canvas) return
      e.preventDefault()
      this.gl = null
      this.opts.log.warn('Graphics context lost; recovering')
      clearTimeout(this.lostTimer)
      this.lostTimer = setTimeout(() => { if (!this.gl && !this.disposed) this.recreateCanvas() }, 1000)
    })
    this.on(canvas, 'webglcontextrestored', () => {
      if (canvas !== this.canvas || this.disposed) return
      clearTimeout(this.lostTimer)
      this.initGL()
      this.kick()
    })
  }

  recreateCanvas() {
    const old = this.canvas
    if (document.pointerLockElement === old) document.exitPointerLock()
    const c = document.createElement('canvas')
    c.className = 'vv-canvas'
    old.replaceWith(c)
    this.canvas = c
    this.watchContext(c)
    for (const ch of this.world.chunks.values()) { ch.buf = ch.wbuf = null; ch.dirty = true }
    this.initGL()
    this.resize()
    if (this.playing) this.end('graphics rebuilt')
    this.opts.log.info(this.gl ? 'Graphics recovered on a new canvas' : 'Could not get graphics back')
  }

  lockPointer() {
    this.fallbackLook = false
    const failed = () => { if (this.playing) this.fallbackLook = true }
    try {
      // raw input skips Windows' pointer speed and acceleration, which can make turning jumpy
      const raw = !!this.opts.rawMouse
      const r = this.canvas.requestPointerLock(raw ? { unadjustedMovement: true } : undefined)
      if (r && typeof r.catch === 'function') r.catch(() => {
        if (!raw) return failed()
        // not available here: lock the ordinary way
        const again = this.canvas.requestPointerLock()
        if (again && typeof again.catch === 'function') again.catch(failed)
      })
    } catch {
      this.fallbackLook = true
    }
  }

  begin() {
    if (!this.gl) return
    this.sfx.ensure()
    this.playing = true
    this.started = true
    this.cover.hidden = true
    this.root.focus({ preventScroll: true })
    this.lockPointer()
    this.kick()
  }

  end(reason = '') {
    if (this.playing && reason) this.opts.log.info(`play stopped: ${reason}`)
    this.playing = false
    this.inv.hide()
    this.paletteOpen = false
    this.paletteEl.hidden = true
    this.keys.clear()
    this.mouse.left = this.mouse.right = false
    // the frame loop may be about to stop, so quieten the looping sounds here
    this.sfx.setRain(0)
    this.sfx.tickBoss(0, false)
    this.cover.hidden = false
    this.msg.textContent = this.fallbackLook ? 'This window could not hold the mouse: move it over the view to look around.' : this.msg.textContent
    this.menu.show('main')
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    this.save()
  }

  buildPalette() {
    const grid = this.paletteEl.querySelector('.vv-grid')
    const search = this.paletteEl.querySelector('.vv-psearch')
    const signText = this.paletteEl.querySelector('.vv-signtext')
    signText.addEventListener('keydown', (e) => {
      e.stopPropagation() // typing is for the box, not for walking
      if (e.code === 'Enter') { e.preventDefault(); this.closeSign(true) }
      else if (e.code === 'Escape') { e.preventDefault(); this.closeSign(false) }
    })
    const bp = (q) => this.paletteEl.querySelector(q)
    for (const q of ['.vv-bpname', '.vv-bptext']) bp(q).addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); this.closeBlueprint() } })
    bp('.vv-bpmake').addEventListener('click', () => {
      if (!this.clip) { this.flash('Copy an area first: right-click two corners with the builder wand'); return }
      bp('.vv-bptext').value = encodeBlueprint(this.clip, bp('.vv-bpname').value)
    })
    bp('.vv-bpuse').addEventListener('click', () => this.useBlueprintText(bp('.vv-bptext').value))
    bp('.vv-bpsave').addEventListener('click', () => {
      const text = bp('.vv-bptext').value.trim(), r = decodeBlueprint(text)
      if (r.error) { this.flash(r.error); return }
      const name = bp('.vv-bpname').value.trim() || r.name || 'Blueprint'
      const list = (this.opts.load('blueprints') || []).filter((b) => b.name !== name).slice(0, 29)
      list.unshift({ name, code: text })
      this.opts.save('blueprints', list)
      this.drawBlueprintList()
    })
    bp('.vv-bpclose').addEventListener('click', () => this.closeBlueprint())
    this.paletteEl.querySelector('.vv-signok').addEventListener('click', () => this.closeSign(true))
    this.paletteEl.querySelector('.vv-signno').addEventListener('click', () => this.closeSign(false))
    // typing narrows the list to blocks with that in their name
    search.addEventListener('keydown', (e) => e.stopPropagation())
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase()
      for (const b of grid.children) b.hidden = !!q && !b.title.toLowerCase().includes(q)
    })
    BLOCKS.forEach((B, id) => {
      if (id === AIR || id === WATER || id === BED_HEAD || B.hidden) return // a bed is placed from its foot, a door from its bottom
      const b = document.createElement('button')
      b.className = 'vv-pick'
      b.title = B.name
      const c = document.createElement('canvas')
      c.width = c.height = 32
      drawIcon(c, this.atlas, id)
      const label = document.createElement('span')
      label.textContent = B.name
      b.append(c, label)
      b.addEventListener('mousedown', (e) => e.preventDefault())
      b.addEventListener('click', () => {
        this.hotbar[this.slot] = id
        this.drawHotbar()
        this.flash(B.name)
        this.closePalette(true)
      })
      grid.append(b)
    })
  }

  /** The inventory screen, with a 2x2 crafting grid (or 3x3 at a crafting table). */
  openInventory(size = 2) {
    this.inv.show(size)
    this.paletteOpen = true
    this.keys.clear()
    this.mouse.left = this.mouse.right = false
    this.mining = null
    this.eating = null
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    this.saveAtPause()
  }

  /** The mouse is already free on a screen like this, so it's a safe moment to save. */
  saveAtPause() {
    this.save()
    this.root.focus({ preventScroll: true })
  }

  /** What the player just crafted, for the field notes. */
  crafted(id) {
    const t = toolOf(id)
    if (t?.kind === 'pick') this.journal.add('pick')
    if (t?.kind === 'pick' && t.tier === 4) this.journal.add('sunpick')
    if (t?.kind === 'blade') this.journal.add('blade')
    if (id === LAMP) this.journal.add('lamp')
    if (id === GLOWGOURD) this.journal.add('glowgourd')
  }

  openPalette(villager) {
    // Creative: pick any block. Survival: the inventory. Or: talk to a villager.
    if (this.survival.on && !villager) { this.openInventory(2); return }
    this.paletteEl.querySelector('.vv-ptitle').textContent = villager
      ? `${villager.name}, the ${PROFESSIONS[villager.prof].title}`
      : 'Choose a block for this slot'
    this.paletteEl.querySelector('.vv-signedit').hidden = true
    this.paletteEl.querySelector('.vv-bpedit').hidden = true
    this.paletteEl.querySelector('.vv-mail').hidden = true
    this.paletteEl.querySelector('.vv-grid').hidden = !!villager
    this.paletteEl.querySelector('.vv-psearch').hidden = !!villager
    this.paletteEl.querySelector('.vv-talk').hidden = !villager
    if (villager) { this.talkingTo = villager; this.drawTalk(villager, true) }
    this.paletteOpen = true
    this.keys.clear()
    this.mouse.left = this.mouse.right = false
    this.mining = null
    this.paletteEl.hidden = false
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    this.saveAtPause()
  }

  /** A villager's chat, trades and request. */
  drawTalk(v, greet) {
    const el = this.paletteEl.querySelector('.vv-talk')
    const prof = PROFESSIONS[v.prof]
    const surv = this.survival.on
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
    const icon = (id, n, have) => {
      const w = mk('span', 'vv-ing' + (have === undefined || have >= n ? '' : ' vv-short'))
      const c = document.createElement('canvas')
      c.width = c.height = 32
      drawIcon(c, this.atlas, id)
      w.title = BLOCKS[id].name + (have === undefined ? '' : ` (you have ${have})`)
      w.append(c, mk('b', null, have === undefined ? `×${n}` : `${n}`))
      return w
    }
    if (greet) this.talkLine = v.visitor ? v.visitor.comment : prof.lines[Math.floor(Math.random() * prof.lines.length)]
    if (greet && v.visitor?.gift) { this.give([v.visitor.gift]); v.visitor.gift = null }
    const parts = [mk('p', 'vv-say', `“${this.talkLine}”`)]
    if (!surv) {
      parts.push(mk('p', 'vv-note', 'Trading and requests work in Survival, where you have a bag to trade from.'))
      el.replaceChildren(...parts)
      return
    }
    // trades
    parts.push(mk('div', 'vv-cgroup', 'Trades'))
    const trades = mk('div', 'vv-craft')
    for (const tr of prof.trades) {
      const ok = tr.give.every(([id, n]) => this.survival.count(id) >= n)
      const b = mk('button', 'vv-recipe' + (ok ? '' : ' vv-cant'))
      const ins = mk('span', 'vv-ins')
      tr.give.forEach(([id, n], i) => { if (i) ins.append('+'); ins.append(icon(id, n, this.survival.count(id))) })
      b.append(ins, mk('span', 'vv-arrow', '→'), icon(tr.get[0], tr.get[1]), mk('span', 'vv-rname', BLOCKS[tr.get[0]].name))
      b.addEventListener('mousedown', (e) => e.preventDefault())
      b.addEventListener('click', () => {
        if (!tr.give.every(([id, n]) => this.survival.count(id) >= n)) { this.flash('Not enough to trade'); return }
        const before = this.survival.bag.map((s) => ({ ...s }))
        for (const [id, n] of tr.give) this.survival.remove(id, n)
        for (let i = 0; i < tr.get[1]; i++) if (!this.survival.add(tr.get[0])) { this.survival.bag = before; this.flash('Your bag is full'); return }
        this.sfx.play('trade')
        this.journal.add('trade')
        this.talkLine = 'Pleasure doing business!'
        this.drawHotbar()
        this.drawTalk(v)
      })
      trades.append(b)
    }
    parts.push(trades)
    // recipes they teach
    if (prof.teaches?.length) {
      parts.push(mk('div', 'vv-cgroup', 'Recipes they teach'))
      const lessons = mk('div', 'vv-craft')
      for (const t of prof.teaches) {
        const known = this.known.has(t.id)
        const ok = !known && t.give.every(([id, n]) => this.survival.count(id) >= n)
        const b = mk('button', 'vv-recipe' + (ok ? '' : ' vv-cant'))
        const ins = mk('span', 'vv-ins')
        t.give.forEach(([id, n], i) => { if (i) ins.append('+'); ins.append(icon(id, n, this.survival.count(id))) })
        b.append(ins, mk('span', 'vv-arrow', '→'), icon(t.id, 1), mk('span', 'vv-rname', known ? `${BLOCKS[t.id].name} (known)` : BLOCKS[t.id].name))
        b.addEventListener('mousedown', (e) => e.preventDefault())
        b.addEventListener('click', () => {
          if (this.known.has(t.id) || !t.give.every(([id, n]) => this.survival.count(id) >= n)) { this.flash(this.known.has(t.id) ? 'You already know that one' : 'Not enough to pay for the lesson'); return }
          for (const [id, n] of t.give) this.survival.remove(id, n)
          this.learn(t.id)
          this.talkLine = 'There. Now you know how.'
          this.drawHotbar()
          this.drawTalk(v)
        })
        lessons.append(b)
      }
      parts.push(lessons)
    }
    // the request
    const q = this.folk.quest(v)
    const have = this.survival.count(q.want)
    parts.push(mk('div', 'vv-cgroup', 'A favour'))
    const row = mk('div', 'vv-quest')
    row.append(icon(q.want, q.n, have), mk('span', 'vv-rname', `Could you bring me ${q.n} ${BLOCKS[q.want].name}? I'll make it worth your while.`))
    const give = mk('button', 'tk-button' + (have >= q.n ? ' primary' : ''), have >= q.n ? 'Hand over' : `${have} of ${q.n}`)
    give.disabled = have < q.n
    give.addEventListener('mousedown', (e) => e.preventDefault())
    give.addEventListener('click', () => {
      if (this.survival.count(q.want) < q.n) return
      this.survival.remove(q.want, q.n)
      const got = this.give(rollLoot()) // what doesn't fit drops at your feet
      this.folk.finishQuest(v)
      this.sfx.play('treasure')
      this.journal.add('quest')
      this.journal.add('quests')
      this.journal.toast(`${v.name} thanks you`, got, true)
      this.talkLine = 'You\'re a true friend of the valley!'
      this.drawTalk(v)
    })
    row.append(give)
    parts.push(row)
    el.replaceChildren(...parts)
  }

  /** Learns a recipe that had to be found. */
  learn(id) {
    this.known.add(id)
    this.sfx.play('treasure')
    this.flash(`You learned how to make a ${BLOCKS[id].name.toLowerCase()}`)
    this.editsDirty = true
    this.drawPin()
  }

  /** Right-click a recipe scroll: it teaches a recipe you do not know yet, and is used up. */
  readScroll() {
    const unknown = SECRET.filter((id) => !this.known.has(id))
    if (!unknown.length) { this.flash('You already know every recipe a scroll could teach'); return }
    this.survival.take(this.slot)
    this.drawHotbar()
    this.learn(unknown[Math.floor(Math.random() * unknown.length)])
  }

  /** The pinned recipe's list on the screen: what it needs, and how much of that you have (bag and chests close by). */
  drawPin() {
    const el = this.pinEl
    if (!el) return
    const r = this.pin != null ? RECIPES.find((x) => x.out === this.pin && (!SECRET.includes(x.out) || this.known.has(x.out))) : null
    if (!r || !this.survival.on) { el.hidden = true; return }
    const needs = new Map()
    for (const [, opts] of recipeLayout(r, 3)) {
      const k = opts.join(',')
      needs.set(k, { opts, n: (needs.get(k)?.n || 0) + 1 })
    }
    const stacks = [...this.survival.bag, ...this.chestsNear(6).flat()]
    const rows = []
    const head = document.createElement('b')
    head.textContent = `${BLOCKS[r.out].name}${r.n > 1 ? ` ×${r.n}` : ''}`
    rows.push(head)
    for (const { opts, n } of needs.values()) {
      const have = stacks.reduce((t, s) => t + (s && s.count && opts.includes(s.id) ? s.count : 0), 0)
      const row = document.createElement('div')
      row.className = 'vv-pinrow' + (have >= n ? ' vv-got' : '')
      const c = document.createElement('canvas')
      c.width = c.height = 32
      drawIcon(c, this.atlas, opts[0])
      const t = document.createElement('span')
      t.textContent = `${BLOCKS[opts[0]].name}${opts.length > 1 ? ' (or similar)' : ''}  ${Math.min(have, n)}/${n}`
      row.append(c, t)
      rows.push(row)
    }
    el.replaceChildren(...rows)
    el.hidden = false
  }

  closePalette(resume) {
    this.inv.hide()
    for (const q of ['.vv-bpedit', '.vv-mail']) { const e = this.paletteEl?.querySelector?.(q); if (e) e.hidden = true }
    this.paletteOpen = false
    this.paletteEl.hidden = true
    this.root.focus({ preventScroll: true })
    if (resume && this.playing && !this.fallbackLook) this.lockPointer()
  }

  setMode(mode) {
    if (mode === this.survival.mode) return
    this.survival.setMode(mode)
    if (this.survival.on) { this.player.fly = false; this.survival.revive() }
    this.mining = null
    this.fallTop = null
    this.wisps.clear()
    this.warden.clear()
    this.crawlers.clear()
    this.fishing.cancel()
    this.nightOutside = false
    this.worldEntry().mode = mode
    this.saveWorldList()
    this.drawHotbar()
    this.flash(this.survival.on ? 'Survival' : 'Creative')
  }

  drawJournal() {
    if (this.menu && !this.cover.hidden && this.menu.screen === 'notes') this.menu.show('notes')
  }

  get night() {
    const s = Math.sin(((this.time / DAY_LENGTH) % 1) * Math.PI * 2)
    return s < -0.05
  }

  /** A bed takes two blocks: the foot where you aim, the head beyond it, the way you're facing. */
  placeBed(x, y, z) {
    const w = this.world, f = this.forward()
    const [dx, dz] = Math.abs(f[0]) > Math.abs(f[2]) ? [Math.sign(f[0]), 0] : [0, Math.sign(f[2])]
    const free = (a, b) => { const id = w.get(a, y, b); return id === AIR || plant(id) }
    const p = this.player.pos
    const inMe = (a, b) => a + 1 > p[0] - PW && a < p[0] + PW && y + 1 > p[1] && y < p[1] + PH && b + 1 > p[2] - PW && b < p[2] + PW
    if (!free(x, z) || !free(x + dx, z + dz) || !solid(w.get(x + dx, y - 1, z + dz)) || inMe(x, z) || inMe(x + dx, z + dz)) {
      this.flash('A bed needs two clear blocks of floor')
      return
    }
    this.applyChange(w.set(x, y, z, COT))
    this.applyChange(w.set(x + dx, y, z + dz, BED_HEAD))
    const foot = `${x},${y},${z}`, head = `${x + dx},${y},${z + dz}`
    this.beds.set(foot, head).set(head, foot)
    this.sfx.play('place', 'wood')
    this.swing = 1
    if (this.survival.on) { this.survival.take(this.slot); this.drawHotbar() }
    this.journal.add('build')
  }

  /** Lay raw food on a campfire; it pops off cooked after a little while. */
  cookOn(hit) {
    const here = this.cooking.filter((c) => c.x === hit.x && c.y === hit.y && c.z === hit.z)
    if (here.length >= 4) { this.flash('The fire is full'); return }
    const id = this.selectedId()
    this.survival.take(this.slot)
    const spots = [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]
    const [ox, oz] = spots.find(([a, b]) => !here.some((c) => c.ox === a && c.oz === b))
    this.layOnFire(hit.x, hit.y, hit.z, ox, oz, id, 0)
    this.sfx.play('place', 'soft')
    this.swing = 1
    this.drawHotbar()
    this.flash(`Cooking the ${BLOCKS[id].name.toLowerCase()}…`)
  }

  /** A piece of food resting on a fire, `t` seconds cooked. */
  layOnFire(x, y, z, ox, oz, id, t) {
    const d = { id, count: 1, pos: [x + ox, y + 1.02, z + oz], vel: [0, 0, 0], age: 0, wait: 0, spin: Math.random() * 6, fixed: true }
    this.drops.list.push(d)
    this.cooking.push({ x, y, z, ox, oz, id, t, d })
  }

  /** Puts saved food back on its fires. */
  restoreCooking(saved) {
    this.cooking = []
    if (!Array.isArray(saved)) return
    for (const e of saved)
      if (Array.isArray(e) && e.length === 7 && e.every(Number.isFinite) && COOKS[e[5]]) this.layOnFire(...e)
  }

  tickCooking(dt) {
    for (const c of this.cooking) {
      // an unloaded fire reads as air: wait for its land to come back
      if (!this.world.getChunk(Math.floor(c.x / CS), Math.floor(c.z / CS))) continue
      c.t += dt
      if (Math.random() < dt * 3) this.burstSmoke(c.x + c.ox, c.y + 1.2, c.z + c.oz)
      if (this.world.get(c.x, c.y, c.z) !== CAMPFIRE) { c.d.fixed = false; c.done = true; continue }
      if (c.t < 8) continue
      c.done = true
      this.drops.list = this.drops.list.filter((d) => d !== c.d)
      this.drops.spawn(COOKS[c.id], 1, c.x + 0.5, c.y + 1.2, c.z + 0.5)
      this.sfx.play('pickup')
    }
    this.cooking = this.cooking.filter((c) => !c.done)
  }

  burstSmoke(x, y, z) {
    const t = tileUV(46) // ash
    this.particles.push({ p: [x, y, z], v: [(Math.random() - 0.5) * 0.3, 0.8, (Math.random() - 0.5) * 0.3], life: 1.4, size: 0.06, g: -0.2,
      tu: t.u0, tv: t.v0, du: t.du / 4, dv: t.dv / 4, glow: false })
  }

  /** Right-click on a cot: sleep through the night, and wake here next time. */
  useCot(hit) {
    if (this.survival.on) {
      this.survival.spawnPoint = [hit.x + 0.5, hit.y + 1, hit.z + 0.5]
    }
    if (!this.night) {
      this.flash(this.survival.on ? 'You can only sleep at night. You will wake here now.' : 'You can only sleep at night')
      return
    }
    if (this.sleeping) return
    this.sleeping = true
    this.sfx.play('yawn')
    this.sleepEl.classList.add('vv-on')
    setTimeout(() => {
      if (this.disposed) return
      // to just after the next sunrise
      const day = Math.floor(this.time / DAY_LENGTH)
      const phase = (this.time / DAY_LENGTH) % 1
      this.time = (phase > 0.5 ? day + 1 : day) * DAY_LENGTH + DAY_LENGTH * 0.03
      this.wisps.clear()
      this.nightOutside = false
      this.journal.add('sleep')
      if (this.survival.on) this.survival.revive()
      const rm = analyseRoom((a, b, c) => this.world.get(a, b, c), hit.x, hit.y + 1, hit.z, (a, c) => !!this.world.getChunk(Math.floor(a / CS), Math.floor(c / CS)))
      if (rm && rm.comfort >= 25) {
        this.survival.rested = 240 + rm.comfort * 3
        this.bestComfort = Math.max(this.bestComfort || 0, rm.comfort)
        setTimeout(() => this.flash(`Good morning. ${rm.title} bedroom: you feel rested`), 0)
      }
      this.sleepEl.classList.remove('vv-on')
      this.sleeping = false
      this.flash('Good morning')
    }, 1600)
  }

  /** An attack connects: hurt, and a shove away from it. */
  hurtBy(amount, from, push = 7, cause) {
    if (!this.survival.on || this.dead) return
    if (cause) this.lastCause = cause
    this.survival.hurt(amount)
    const p = this.player
    const dx = p.pos[0] - from[0], dz = p.pos[2] - from[2]
    const len = Math.hypot(dx, dz) || 1
    p.vel[0] = (dx / len) * push
    p.vel[2] = (dz / len) * push
    p.vel[1] = 5
  }

  /** The Warden falls: its ember heart and a share of its hoard. */
  wardenReward(site, pos) {
    const loot = [[52, 1], [41, 3], [CRYSTAL, 3]] // ember heart, sunstone, crystal
    const got = [this.give(loot)]
    for (let i = 0; i < 6; i++) this.burstParticles(Math.floor(pos[0]), Math.floor(pos[1] + i * 0.5), Math.floor(pos[2]), 52)
    this.journal.add('warden')
    this.journal.toast('The Ember Warden is defeated!', got.join(', ') || 'Your bag was too full to carry its heart', false)
    this.drawHotbar()
  }

  /**
   * Right click with food: start eating it (hold the button). Returns true when that's what the click did.
   * Foods you can also plant (berries, grain, gourds) are planted instead when you're full.
   */
  startEat() {
    const id = this.selectedId(), B = BLOCKS[id]
    if (!this.survival.on || !B?.food) return false
    if (!this.survival.hungry && !this.survival.hurtAtAll) {
      if (B.item) this.flash('You\'re full')
      return !!B.item
    }
    this.eating = { t: 0, slot: this.slot, id, tick: 0 }
    return true
  }

  /** While the button is held: munch, and finish after a moment. */
  tickEat(dt) {
    const e = this.eating
    if (!e) return
    if (!this.mouse.right || this.slot !== e.slot || this.selectedId() !== e.id) { this.eating = null; return }
    e.t += dt
    e.tick -= dt
    this.swing = 0.35 + Math.abs(Math.sin(e.t * 9)) * 0.3
    if (e.tick <= 0) {
      e.tick = 0.24
      this.sfx.play('munch')
      const eye = this.eye(), f = this.forward()
      this.burstParticles(Math.floor(eye[0] + f[0] * 0.7), Math.floor(eye[1] - 0.5), Math.floor(eye[2] + f[2] * 0.7), e.id)
    }
    if (e.t < 1.1) return
    const food = BLOCKS[e.id].food
    this.survival.take(this.slot)
    this.survival.feed(food * 2)
    this.survival.heal(Math.ceil(food / 3) + (BLOCKS[e.id].heal || 0))
    this.journal.add('eat')
    if (this.room?.kind === 'kitchen' && food > 1) { this.survival.feed(2); this.flash(`Ate the ${BLOCKS[e.id].name.toLowerCase()}: home cooking`) } else
    this.flash(`Ate the ${BLOCKS[e.id].name.toLowerCase()}`)
    this.eating = null
    this.drawHotbar()
  }

  /** Q: throw one of what you hold (Shift+Q: the whole stack). */
  dropSelected(all) {
    if (!this.survival.on) { this.flash('Dropping things works in Survival'); return }
    const s = this.survival.bag[this.slot]
    if (!s.count) return
    const id = s.id, n = all ? s.count : 1, wear = s.wear || 0, extra = s.extra || null
    s.count -= n
    if (!s.count) { s.id = AIR; s.wear = 0; delete s.extra }
    const e = this.eye(), f = this.forward()
    this.drops.spawn(id, n, e[0] + f[0] * 0.6, e[1] - 0.35, e[2] + f[2] * 0.6, f, 1.5, wear, extra)
    this.sfx.play('place', 'leaf')
    this.swing = 0.6
    this.drawHotbar()
  }

  /** Scatters things into the world at a spot (they're picked up by walking over them). */
  spill(list, x, y, z) {
    for (const [id, n] of list) if (n > 0) this.drops.spawn(id, n, x, y, z)
  }

  /** A cell of this kind that your body is touching (pressed right up against counts), or null. */
  touching(id) {
    const p = this.player.pos, m = 0.08
    for (let y = Math.floor(p[1] - 0.05); y <= Math.floor(p[1] + PH); y++)
      for (let z = Math.floor(p[2] - PW - m); z <= Math.floor(p[2] + PW + m); z++)
        for (let x = Math.floor(p[0] - PW - m); x <= Math.floor(p[0] + PW + m); x++) if (this.world.get(x, y, z) === id) return [x, y, z]
    return null
  }

  /** Gives blocks to the bag; returns "3 Planks"-style text of what fitted. */
  give(list) {
    const got = []
    const p = this.player.pos
    for (const [id, n] of list) {
      const k = this.survival.addN(id, n)
      if (k < n) this.drops.spawn(id, n - k, p[0], p[1] + 0.5, p[2])
      got.push(`${n} ${BLOCKS[id].name}`)
    }
    this.drawHotbar()
    return got.join(', ')
  }

  // ---------- fishing ----------

  /** R (or a click with the line out): cast, or reel in. */
  fishAction() {
    if (this.fishing.active) {
      const r = this.fishing.reel()
      this.swing = 1
      if (r === 'catch') this.landCatch()
      else if (r === 'early') this.flash('Too soon! The fish darted off')
      return
    }
    if (this.heldTool()?.kind !== 'rod') { this.flash('Hold a fishing rod to fish (sticks and reeds, at a crafting table)'); return }
    this.fishing.cast(this.eye(), this.forward())
    this.swing = 1
  }

  tickFishing(dt, eye) {
    const b = this.fishing.b
    const ev = this.fishing.update(dt, eye)
    if (ev === 'bite') {
      this.flash('A bite! Reel in now')
      this.burstParticles(Math.floor(b.pos[0]), Math.floor(b.pos[1] - 0.5), Math.floor(b.pos[2]), WATER)
    } else if (ev === 'escaped') this.flash('It got away…')
    else if (ev === 'dry') this.flash('Cast onto water to fish')
    else if (ev === 'far') this.flash('You walked off, and the line came in')
  }

  /** What's on the hook: mostly fish, sometimes a little treasure or something soggy. */
  landCatch() {
    this.useTool(1)
    const p = this.player.pos
    const biome = this.world.biomeAt(Math.floor(p[0]), Math.floor(p[2]))
    const r = Math.random()
    let list, title
    if (r < 0.1) { list = [rollLoot()[0]]; title = 'Something glints on the hook!' }
    else if (r < 0.17) { list = [[[REEDS, LILY, PLANKS][Math.floor(Math.random() * 3)], 1]]; title = 'Just some soggy weeds' }
    else {
      const id = this.night && Math.random() < 0.45 ? GLOWFIN : biome === MIRE && Math.random() < 0.6 ? EEL : TROUT
      list = [[id, 1]]
      title = `Caught a ${BLOCKS[id].name}!`
      this.journal.add('fish')
      this.journal.add('fishes')
      if (id === GLOWFIN) this.journal.add('glowfin')
    }
    this.sfx.play('catch')
    const e = this.eye(), f = this.forward()
    this.burstParticles(Math.floor(e[0] + f[0] * 1.5), Math.floor(e[1] - 0.3), Math.floor(e[2] + f[2] * 1.5), list[0][0])
    if (!this.survival.on) { this.flash(title); return }
    const got = this.give(list)
    this.journal.toast(title, got || 'Your bag is full', true)
  }

  // ---------- companions ----------

  /** Right-click a creature: offer it what's in your hand. */
  feedCreature(c) {
    const id = this.selectedId()
    const wasTame = !!c.tame
    const res = this.creatures.feed(c, id)
    if (res === 'wrong') {
      this.creatures.poke(c, this.eye())
      this.flash(`${c.sp.name}s love ${BLOCKS[c.sp.food].name.toLowerCase()}`)
      return
    }
    if (!wasTame && this.survival.on) { this.survival.take(this.slot); this.drawHotbar() }
    if (res === 'tamed') {
      this.petPending = null
      this.journal.add('tame')
      this.journal.toast(`${c.tame.name} the ${c.sp.name} is your companion!`, 'It follows you, and sniffs out treasure nearby')
    } else if (!wasTame) this.flash(`The ${c.sp.name} liked that. A little more…`)
    else this.flash(`${c.tame.name} is happy to see you`)
  }

  /** Brings a saved companion back, and has it sniff for treasure caches every few seconds. */
  tickPet(dt) {
    if (this.petPending && !this.creatures.pet && this.creatures.restorePet(this.petPending, this.player.pos)) this.petPending = null
    const pet = this.creatures.pet
    if (!pet) return
    this.sniffWait = (this.sniffWait || 0) - dt
    if (this.sniffWait > 0) return
    this.sniffWait = 4
    const w = this.world
    if (pet.sniff && w.get(...pet.sniff) !== CACHE) { pet.sniff = null; pet.pointing = false }
    if (pet.sniff) return
    // the nearest cache in the loaded ground around it
    const pcx = Math.floor(pet.pos[0] / CS), pcz = Math.floor(pet.pos[2] / CS)
    let best = null, bestD = 40
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        const c = w.getChunk(pcx + dx, pcz + dz)
        if (!c) continue
        const d = c.data
        for (let i = 0; i < d.length; i++) {
          if (d[i] !== CACHE) continue
          const x = (pcx + dx) * CS + (i % CS), z = (pcz + dz) * CS + (Math.floor(i / CS) % CS), y = Math.floor(i / (CS * CS))
          const dist = Math.hypot(x - pet.pos[0], z - pet.pos[2])
          if (dist < bestD) { bestD = dist; best = [x, y, z] }
        }
      }
    if (!best) return
    pet.sniff = best
    const key = best.join(',')
    if (!this.scented.has(key)) {
      this.scented.add(key)
      this.sfx.play('sniff')
      const below = best[1] < pet.pos[1] - 2
      this.journal.toast(`${pet.tame.name} caught a scent!`, below ? 'Treasure buried somewhere under where it waits: dig down' : 'Follow it to the treasure', true)
    }
  }

  // ---------- the dark below ----------

  /** Gloom nests still standing in delvings near you. */
  nestsNear(eye) {
    if (!this.survival.on) return []
    const out = []
    for (const s of this.world.sitesNear(eye[0], eye[2], 30)) {
      if (s.kind !== 'delving' || !s.nest) continue
      if (Math.hypot(s.nest[0] - eye[0], s.nest[1] - eye[1], s.nest[2] - eye[2]) > 26) continue
      if (this.world.get(...s.nest) === NEST) out.push(s.nest)
    }
    return out
  }

  crawlerSlain(pos) {
    this.burstParticles(Math.floor(pos[0]), Math.floor(pos[1]), Math.floor(pos[2]), NEST)
    this.burstParticles(Math.floor(pos[0]), Math.floor(pos[1] + 0.4), Math.floor(pos[2]), GLOOMSILK)
    this.journal.add('crawler')
    this.journal.add('crawlers')
    if (!this.survival.on) return
    this.spill([[GLOOMSILK, Math.random() < 0.35 ? 2 : 1]], pos[0], pos[1] + 0.4, pos[2])
  }

  breakNest(hit) {
    this.sfx.play('crawlerdie')
    this.sfx.play('treasure')
    for (let i = 0; i < 3; i++) this.burstParticles(hit.x, hit.y, hit.z, NEST)
    this.journal.add('nest')
    if (!this.survival.on) { this.flash('The gloom nest crumbles'); return }
    this.spill([[GLOOMSILK, 4], [SUNSTONE, 1], [CRYSTAL, 2]], hit.x + 0.5, hit.y + 0.5, hit.z + 0.5)
    this.journal.toast('The gloom nest is broken!', '4 Gloom silk, 1 Sunstone, 2 Crystal')
  }

  /** Lightning in a heavy rainstorm: a bolt somewhere off in the distance, a flash, and thunder after. */
  thunder(dt, eye) {
    if (this.weather.kind !== 'rain' || this.weather.amount < 0.75) { this.bolt = null; return }
    this.boltWait = (this.boltWait ?? 6) - dt
    if (this.boltWait > 0) return
    this.boltWait = 5 + Math.random() * 12
    const a = Math.random() * Math.PI * 2, d = 25 + Math.random() * 45
    const x = eye[0] + Math.cos(a) * d, z = eye[2] + Math.sin(a) * d
    const ground = this.world.heightAt(Math.floor(x), Math.floor(z)) + 1
    // a jagged line from the clouds down
    const pts = []
    let px = x, pz = z
    for (let y = 92; y > ground; y -= 4 + Math.random() * 4) {
      pts.push([px, y, pz])
      px += (Math.random() - 0.5) * 3
      pz += (Math.random() - 0.5) * 3
    }
    pts.push([px, ground, pz])
    this.bolt = { pts, t: 0.28 }
    this.lightning = 1
    this.journal.add('storm')
    setTimeout(() => this.sfx.play('thunder', 1, Math.max(0.35, 1 - d / 90)), (d / 70) * 1000)
  }

  /** The tool in your hand, if it's a tool. */
  heldTool() {
    return toolOf(this.selectedId())
  }

  /** How hard you hit right now. */
  attackDamage() {
    return this.survival.on ? damageOf(this.heldTool()) + (this.heldCharms().includes('keen') ? 2 : 0) : 99
  }

  /** The charms set into the tool in your hand (see the anvil). */
  heldCharms() {
    return (this.survival.on && this.survival.bag[this.slot]?.extra?.charms) || []
  }

  /** Using what's in your hand wears it down; a tool that breaks says so. */
  useTool(n = 1) {
    if (!this.survival.on || !this.heldTool()) return
    const name = BLOCKS[this.selectedId()].name
    if (this.survival.wearOut(this.slot, n)) {
      this.sfx.play('crawlerhit')
      this.flash(`Your ${name.toLowerCase()} broke`)
    }
    this.drawHotbar()
  }

  /** The block the player would place now. */
  selectedId() {
    return this.survival.on ? this.survival.bag[this.slot].id : this.hotbar[this.slot]
  }

  toggleFly() {
    if (this.survival.on) { this.flash('No flying in Survival'); return }
    const p = this.player
    p.fly = !p.fly
    p.vel[1] = 0
    this.flash(p.fly ? 'Flying' : 'Walking')
  }

  selectSlot(i) {
    this.slot = i
    this.drawHotbar()
    const id = this.selectedId()
    this.flash(id === AIR ? 'Empty' : BLOCKS[id].name)
  }

  flash(text) {
    this.nameEl.textContent = text
    this.nameEl.classList.remove('vv-show')
    void this.nameEl.offsetWidth
    this.nameEl.classList.add('vv-show')
  }

  drawHotbar() {
    if (this.pinEl) this.drawPin()
    if (!this.slotEls) {
      this.slotEls = this.hotbar.map((_, i) => {
        const s = document.createElement('div')
        s.className = 'vv-slot'
        const c = document.createElement('canvas')
        c.width = c.height = 32
        const n = document.createElement('span')
        n.textContent = String(i + 1)
        const bar = document.createElement('i')
        const count = document.createElement('em')
        s.append(c, n, bar, count)
        s.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); this.selectSlot(i) })
        this.hotbarEl.append(s)
        return s
      })
    }
    const surv = this.survival.on
    this.slotEls.forEach((s, i) => {
      const id = surv ? this.survival.bag[i].id : this.hotbar[i]
      s.classList.toggle('vv-sel', i === this.slot)
      if (s.dataset.id !== String(id)) {
        s.dataset.id = String(id)
        drawIcon(s.firstChild, this.atlas, id)
      }
      const slot = surv ? this.survival.bag[i] : null
      s.lastChild.textContent = slot && id !== AIR && slot.count > 1 ? String(slot.count) : ''
      const t = toolOf(id), bar = s.children[2]
      const left = t && slot?.wear ? 1 - slot.wear / t.uses : 1
      bar.hidden = !(t && slot?.wear)
      bar.style.width = `${Math.max(6, left * 84)}%`
      bar.style.background = left > 0.5 ? '#6fd16f' : left > 0.2 ? '#e8c44a' : '#e0584a'
      s.title = id === AIR ? 'Empty' : displayName(slot, BLOCKS[id].name) + (t && slot ? ` (${t.uses - (slot.wear || 0)} uses left)` : '')
    })
  }

  // ---------- actions ----------

  eye() {
    const p = this.player.pos
    return [p[0], p[1] + EYE - (this.seat ? 0.4 : 0), p[2]]
  }

  forward() {
    const { yaw, pitch } = this.player
    return [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]
  }

  /** The first block along your view; with `water`, water stops it too (for lily pads). */
  raycast(water = false) {
    const o = this.eye(), d = this.forward()
    let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2])
    const step = d.map((v) => (v > 0 ? 1 : -1))
    const tDelta = d.map((v) => (v === 0 ? Infinity : Math.abs(1 / v)))
    const tMax = d.map((v, i) => {
      if (v === 0) return Infinity
      const c = [x, y, z][i]
      return v > 0 ? (c + 1 - o[i]) / v : (o[i] - c) / -v
    })
    let px = x, py = y, pz = z
    let t = 0
    while (t <= REACH) {
      const id = this.world.get(x, y, z)
      if (id !== AIR && (water || id !== WATER) && y >= 0) {
        if (!shapeOf(id)) return { x, y, z, px, py, pz, id, t }
        // a shaped block is only hit where its boxes are; a ray that misses them goes on through
        const at = this.shapeRay(o, d, x, y, z)
        if (at <= REACH) return { x, y, z, px, py, pz, id, t: at }
      }
      px = x; py = y; pz = z
      if (tMax[0] < tMax[1] && tMax[0] < tMax[2]) { x += step[0]; t = tMax[0]; tMax[0] += tDelta[0] }
      else if (tMax[1] < tMax[2]) { y += step[1]; t = tMax[1]; tMax[1] += tDelta[1] }
      else { z += step[2]; t = tMax[2]; tMax[2] += tDelta[2] }
    }
    return null
  }

  /** How far along a ray from `o` along `d` it first meets the shaped block in a cell (Infinity if it misses). */
  shapeRay(o, d, x, y, z) {
    let best = Infinity
    for (const b of this.world.shapeAt(x, y, z) || []) best = Math.min(best, rayBox(o, d, b, x, y, z))
    return best
  }

  applyChange(changed) {
    if (!changed) return false
    this.editsDirty = true
    this.remesh(changed.now)
    return true
  }

  /** Changes what the block at a position remembers (see blockstate.js) and redraws it. True if anything changed. */
  changeState(x, y, z, patch) {
    if (!this.states.set(x, y, z, patch)) return false
    this.applyChange(this.world.touch(x, y, z))
    return true
  }

  act(kind) {
    // in Creative every click is one step that Ctrl+Z takes back whole
    if (this.survival.on) { this.actCore(kind); return }
    const h = (this.hist ||= new History())
    h.begin()
    try { this.actCore(kind) } finally { h.end() }
  }

  actCore(kind) {
    // with a line out, either button reels it in
    if (this.fishing.active && kind !== 'pick') { this.fishAction(); return }
    // aiming a lily pad, the water surface counts as something to place it on
    const lilyAim = kind === 'place' && this.selectedId() === LILY
    const hit = this.raycast(lilyAim)
    // a creature in front of the block aimed at gets startled instead
    if (kind !== 'pick') {
      const eye = this.eye()
      const blockT = hit ? Math.hypot(hit.x + 0.5 - eye[0], hit.y + 0.5 - eye[1], hit.z + 0.5 - eye[2]) - 0.5 : REACH
      // the Ember Warden takes a hit: harder with a better pick
      const bh = this.warden.hit(eye, this.forward(), REACH + 1)
      if (bh && bh.t < blockT + 1) {
        this.swing = 1
        const r = this.warden.strike(this.attackDamage())
        this.useTool(this.heldTool()?.kind === 'blade' ? 1 : 2)
        if (r) this.burstParticles(Math.floor(eye[0] + this.forward()[0] * bh.t), Math.floor(eye[1] + this.forward()[1] * bh.t), Math.floor(eye[2] + this.forward()[2] * bh.t), 29)
        return
      }
      // gloomcrawlers
      const kh = this.crawlers.hit(eye, this.forward(), REACH)
      if (kh && kh.t < blockT) {
        this.swing = 1
        const pos = kh.c.pos.slice()
        this.survival.exert(0.08)
        const dmg = this.attackDamage()
        this.useTool(this.heldTool()?.kind === 'blade' ? 1 : 2)
        if (this.crawlers.strike(kh.c, eye, dmg)) this.crawlerSlain(pos)
        else this.burstParticles(Math.floor(pos[0]), Math.floor(pos[1]), Math.floor(pos[2]), NEST)
        return
      }
      // villagers: a click is a hello, and right-click opens a chat
      const fh = this.folk.hit(eye, this.forward(), REACH)
      if (fh && fh.t < blockT) {
        this.sfx.play('talk', 0.8 + (fh.v.name.length % 5) * 0.08)
        if (kind === 'place') this.openPalette(fh.v)
        else this.flash(`${fh.v.name}: "Oh! Hello there."`)
        return
      }
      // a wisp in the way takes the hit (either button)
      const wh = this.wisps.hit(eye, this.forward(), REACH)
      if (wh && wh.t < blockT) {
        const pos = wh.wp.pos.slice()
        this.swing = 1
        const wdmg = this.survival.on ? this.attackDamage() : 6
        this.useTool(this.heldTool()?.kind === 'blade' ? 1 : 2)
        if (this.wisps.strike(wh.wp, eye, wdmg)) {
          this.journal.add('wisp')
          this.burstParticles(Math.floor(pos[0]), Math.floor(pos[1]), Math.floor(pos[2]), 15)
          // a dispelled wisp sometimes leaves a crystal behind
          if (this.survival.on && Math.random() < 0.35) {
            this.give([[CRYSTAL, 1]])
            this.flash('The wisp left a crystal behind')
          }
        }
        return
      }
      const ch = this.creatures.hit(eye, this.forward(), REACH)
      if (ch && ch.t < blockT) {
        if (kind === 'place') this.feedCreature(ch.c)
        else if (this.survival.on && !ch.c.tame) {
          const at = ch.c.pos.slice()
          const got = this.creatures.hurt(ch.c, eye, this.attackDamage())
          this.useTool(this.heldTool()?.kind === 'blade' ? 1 : 2)
          this.survival.exert(0.08)
          if (got) { this.spill(got, at[0], at[1] + 0.4, at[2]); this.burstParticles(Math.floor(at[0]), Math.floor(at[1]), Math.floor(at[2]), 62) }
        } else this.creatures.poke(ch.c, eye)
        this.swing = 1
        return
      }
    }
    if (this.builderTool(kind, hit)) return
    if (kind === 'place') {
      if (this.eating) return
      // usable blocks come first, so what you're holding never blocks them
      if (hit && this.useBlock(hit)) return
      if (this.heldTool()?.kind === 'rod') { this.fishAction(); return }
      if (this.selectedId() === HB.RECIPE_SCROLL && this.survival.on) { this.readScroll(); return }
      if (this.startEat()) return
    }
    if (!hit) return
    const w = this.world
    if (kind === 'pick') { this.pickBlock(hit.id); return }
    if (kind === 'dig') {
      // in Survival most blocks take a while: holding the button works on them in update()
      if (this.survival.on && breakTime(hit.id, this.heldTool()) > 0) return
      this.dig(hit)
      return
    }
    // place: into a plant's own cell, otherwise next to the block aimed at
    let { px, py, pz } = hit
    if (plant(hit.id)) { px = hit.x; py = hit.y; pz = hit.z }
    if (py < 0 || py >= H) return
    const id = this.selectedId()
    if (id === AIR) return
    if (BLOCKS[id].item) { if (!BLOCKS[id].tool) this.flash(BLOCKS[id].food ? 'Hold right click to eat it' : 'That is for crafting, not building'); return }
    if (id === COT) { this.placeBed(px, py, pz); return }
    // lily pads float on water; saplings and other plants need ground under them
    if (id === LILY) { if (w.get(px, py - 1, pz) !== WATER) { this.flash('Lily pads go on water'); return } }
    else if (plant(id) && !solid(w.get(px, py - 1, pz))) return
    const shape = shapeOf(id)
    const cells = shape ? this.shapedPlacement(id, shape, hit, px, py, pz) : [[px, py, pz, id, null]]
    if (!cells) return
    const p = this.player.pos
    for (const [cx, cy, cz, cid] of cells) {
      if (!solid(cid)) continue
      const overlap = cx + 1 > p[0] - PW && cx < p[0] + PW && cy + 1 > p[1] && cy < p[1] + PH && cz + 1 > p[2] - PW && cz < p[2] + PW
      if (overlap) return
    }
    let placed = false
    for (const [cx, cy, cz, cid, st] of cells) if (this.applyChange(w.set(cx, cy, cz, cid, st))) placed = true
    if (placed) {
      this.sfx.play('place', BLOCKS[id].sound)
      this.swing = 1
      if (this.survival.on) { this.survival.take(this.slot); this.drawHotbar() }
      this.journal.add('build')
      this.journal.add('builder')
      if (id === SAPLING) { this.saplings.set(`${px},${py},${pz}`, this.time); this.flash('Planted. Give it a few minutes to grow') }
    }
  }

  /**
   * The blocks to write to place a shaped block aimed at `hit`, as [x, y, z, id, state] (a door is two
   * blocks), or null (after saying why) if it can't go there. The facing is the way you're looking.
   */
  shapedPlacement(id, shape, hit, px, py, pz) {
    const w = this.world
    const f = facingFromYaw(this.player.yaw)
    const free = (x, y, z) => { const b = w.get(x, y, z); return b === AIR || plant(b) }
    if (shape === 'door') {
      if (py + 1 >= H || !free(px, py + 1, pz)) { this.flash('There is no room for a door there'); return null }
      return [[px, py, pz, id, { f }], [px, py + 1, pz, DOOR_TOP, null]]
    }
    if (WALL_MOUNTED.includes(shape)) {
      // fixed to the wall you aimed at, or failing that to any whole block beside it
      let face = FACING_VEC.findIndex(([dx, dz]) => px + dx === hit.x && pz + dz === hit.z && py === hit.y)
      const wall = (i) => occludes(w.get(px + FACING_VEC[i][0], py, pz + FACING_VEC[i][1]))
      if (face < 0 || !wall(face)) face = [0, 1, 2, 3].find(wall) ?? -1
      if (face < 0) { this.flash(shape === 'ladder' ? 'Ladders need a wall to be fixed to' : 'That hangs on a wall'); return null }
      return [[px, py, pz, id, { f: face }]]
    }
    // slabs, stairs and trapdoors sit in the top half when aimed at from below, or at the upper half of a side
    let v = 0
    if (shape === 'slab' || shape === 'stair' || shape === 'trapdoor') {
      const eye = this.eye(), d = this.forward()
      const aimY = hit.t == null ? 0 : eye[1] + d[1] * hit.t - py
      if (hit.y > py || (hit.y === py && aimY > 0.5)) v = shape === 'trapdoor' ? 2 : 1
    }
    return [[px, py, pz, id, { f, v }]]
  }

  /** Opens or shuts the door, gate or trapdoor at a cell (either half of a door). Bit 0 is "open"; a trapdoor's bit 1 (high) stays. */
  toggleDoor(hit) {
    const y = hit.id === DOOR_TOP ? hit.y - 1 : hit.y
    const v = this.states.variant(hit.x, y, hit.z)
    this.changeState(hit.x, y, hit.z, { v: v ^ 1 })
    this.sfx.play('place', BLOCKS[hit.id === DOOR_TOP ? DOOR : hit.id].sound)
  }

  /** Sit on a stool, bench or chair: you stay there, lower, until you press a movement key. */
  sitOn(hit) {
    if (this.sleeping) return
    const p = this.player
    this.seat = { x: hit.x, y: hit.y, z: hit.z, id: hit.id }
    p.pos = [hit.x + 0.5, hit.y, hit.z + 0.5]
    p.vel = [0, 0, 0]
    p.fly = false
    p.onGround = true
    this.flash('Sitting. Move to get up')
  }

  /** Shows the words of the sign you are looking at, under the cross hair (and hides them when you look away). */
  showSignText(hit) {
    const kind = hit ? shapeOf(hit.id) : null
    const sign = WRITABLE.includes(kind) || kind === 'statue' || kind === 'clock' || kind === 'vane'
    const blank = kind === 'statue' ? 'A statue. Right-click to choose who it shows' : `A blank ${kind === 'plate' ? 'name plate' : 'sign'}. Right-click to write on it`
    let text = sign ? this.states.get(hit.x, hit.y, hit.z)?.t || blank : ''
    if (kind === 'clock') text = `${String(this.clockHour ?? 0).padStart(2, '0')}:00`
    else if (kind === 'vane') text = `Weather: ${this.windText || 'Fair'}`
    if (this.signLabel.textContent !== text) this.signLabel.textContent = text
    this.signLabel.hidden = !sign
  }

  /** Whether a holder (item frame, aquarium, vivarium, mount, stand) will take this block or item. */
  holderAccepts(kind, id) {
    if (kind === 'aquarium') return id === TROUT || id === GLOWFIN || id === EEL
    if (kind === 'vivarium') return !!BLOCKS[id]?.plant || id === MOSS || id === MIREMOSS || id === GLOWMOSS
    if (kind === 'bowl') return !!BLOCKS[id]?.food
    return true
  }

  /** The id of the thing in the item frame at a cell (AIR when it is empty). */
  frameItem(x, y, z) {
    return this.states.get(x, y, z)?.s?.[0]?.id ?? AIR
  }

  /**
   * Right-click an item frame. Holding something puts one of it in the frame (the thing that was there goes
   * back to your bag, or drops); with empty hands in Survival, you take out what is in it. In Creative, the
   * block you hold is shown, and holding what is already there empties the frame.
   */
  useFrame(hit) {
    const { x, y, z } = hit
    const was = this.frameItem(x, y, z)
    const held = this.selectedId()
    const surv = this.survival.on
    const kind = shapeOf(hit.id)
    if (held !== AIR && held !== was && !this.holderAccepts(kind, held)) {
      this.flash(kind === 'aquarium' ? 'An aquarium holds a fish' : kind === 'vivarium' ? 'A vivarium holds something that grows' : kind === 'bowl' ? 'A bowl holds food' : 'That does not fit')
      return
    }
    let now = was
    if (held !== AIR && held !== was) now = held
    else if (surv ? held === AIR : held === was) now = AIR
    if (now === was) return
    if (surv) {
      if (now !== AIR) this.survival.take(this.slot)
      if (was !== AIR && !this.survival.add(was)) this.drops.spawn(was, 1, x + 0.5, y + 0.5, z + 0.5)
      this.drawHotbar()
    }
    this.changeState(x, y, z, { s: now === AIR ? null : [{ id: now, count: 1, wear: 0 }] })
    this.editsDirty = true
    this.sfx.play('place', 'wood')
  }

  /** Steps a block's small number round: the low bits (the part under `mask`) go up by one and wrap. */
  cycleVariant(hit, mask) {
    const v = this.states.variant(hit.x, hit.y, hit.z)
    this.changeState(hit.x, hit.y, hit.z, { v: (v & ~mask) | (((v & mask) + 1) & mask) })
    this.editsDirty = true
    this.sfx.play('place', BLOCKS[hit.id].sound)
  }

  /**
   * Curtains and banners. Holding a dye colours the cloth with it (using one up in Survival); with nothing
   * to dye it, a banner turns to its next pattern and a curtain to its next colour.
   */
  useCloth(hit, kind) {
    const { x, y, z } = hit
    const v = this.states.variant(x, y, z)
    const dye = DYE_IDS.indexOf(this.selectedId())
    let next
    if (dye >= 0) {
      if (dye === (v & 15)) return
      next = (v & ~15) | dye
      if (this.survival.on) { this.survival.take(this.slot); this.drawHotbar() }
    } else if (kind === 'banner') next = (v & 15) | ((((v >> 4) & 3) + 1) % 4 << 4)
    else next = (v & ~15) | (((v & 15) + 1) % 16)
    this.changeState(x, y, z, { v: next })
    this.editsDirty = true
    this.sfx.play('place', 'soft')
    this.flash(`${BANNER_PATTERNS[(next >> 4) & 3] && kind === 'banner' ? BANNER_PATTERNS[(next >> 4) & 3] + ' ' : ''}${DYE_NAMES[next & 15]} ${kind}`)
  }

  /** A statue shows a creature you have met: each use moves on to the next one (or back to a plain figure). */
  useStatue(hit) {
    const met = [...this.journal.seen.critters]
    const was = this.states.get(hit.x, hit.y, hit.z)?.t || ''
    const names = ['', ...met.map((n) => `Statue of the ${n}`)]
    const next = names[(Math.max(0, names.indexOf(was)) + 1) % names.length]
    this.changeState(hit.x, hit.y, hit.z, { t: next })
    this.editsDirty = true
    this.sfx.play('place', 'hard')
    if (!met.length) this.flash('Meet some creatures and a statue can show one')
  }

  /** A music box plays a few notes (a different tune for each place it stands). */
  playTune(hit) {
    const scale = [392, 440, 494, 523, 587, 659, 784]
    let seed = (hit.x * 73 + hit.y * 31 + hit.z * 17) >>> 0
    seed = (seed ^ (seed >>> 3)) >>> 0
    for (let i = 0; i < 8; i++) {
      seed = (seed * 1103515245 + 12345) >>> 0
      const f = scale[(seed >>> 16) % scale.length]
      setTimeout(() => this.sfx.tone?.(f, 0.45, 0.07, 'triangle'), i * 260)
    }
  }

  /** Smoke rises from fireplaces (out of the top of a chimney above one) and braziers close by. */
  tickSmoke(dt) {
    this.smokeWait = (this.smokeWait || 0) - dt
    if (this.smokeWait > 0) return
    this.smokeWait = 0.35
    const w = this.world, pcx = Math.floor(this.player.pos[0] / CS), pcz = Math.floor(this.player.pos[2] / CS)
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const c = w.getChunk(pcx + dx, pcz + dz)
        if (!c) continue
        const d = c.data
        for (let y = 0; y < H; y++)
          for (let z = 0; z < CS; z++)
            for (let x = 0; x < CS; x++) {
              const id = d[idx(x, y, z)]
              if (id !== HB.HEARTH && id !== HB.BRAZIER) continue
              const wx = (pcx + dx) * CS + x, wz = (pcz + dz) * CS + z
              let top = y
              if (id === HB.HEARTH) while (w.get(wx, top + 1, wz) === HB.CHIMNEY) top++
              if (Math.random() < 0.7) this.burstSmoke(wx + 0.5, top + (id === HB.HEARTH && top === y ? 1.1 : 1.05), wz + 0.5)
            }
      }
  }

  /** Opens the box for writing on the sign at a cell. */
  openSign(hit) {
    const el = this.paletteEl
    el.querySelector('.vv-ptitle').textContent = hit.id === HB.HOMESTONE ? 'Name your homestead' : 'Sign'
    el.querySelector('.vv-grid').hidden = true
    el.querySelector('.vv-psearch').hidden = true
    el.querySelector('.vv-talk').hidden = true
    const box = el.querySelector('.vv-signedit'), input = el.querySelector('.vv-signtext')
    box.hidden = false
    input.value = hit.id === HB.HOMESTONE ? (this.home && this.home.x === hit.x && this.home.y === hit.y && this.home.z === hit.z ? this.home.name : '') : this.states.get(hit.x, hit.y, hit.z)?.t || ''
    this.signAt = { x: hit.x, y: hit.y, z: hit.z }
    this.paletteOpen = true
    this.keys.clear()
    this.mouse.left = this.mouse.right = false
    this.mining = null
    el.hidden = false
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    this.saveAtPause()
    input.focus()
  }

  /** Writes the sign's words (or leaves them, when `write` is false) and goes back to playing. */
  closeSign(write) {
    const s = this.signAt
    this.signAt = null
    this.paletteEl.querySelector('.vv-signedit').hidden = true
    const at = s && this.world.get(s.x, s.y, s.z)
    if (write && s && (WRITABLE.includes(shapeOf(at)) || at === HB.HOMESTONE)) {
      const text = this.paletteEl.querySelector('.vv-signtext').value.trim()
      if (at === HB.HOMESTONE) {
        this.home = { name: text.slice(0, 40) || 'Homestead', x: s.x, y: s.y, z: s.z }
        this.flash(`Homestead named: ${this.home.name}`)
      } else this.changeState(s.x, s.y, s.z, { t: text })
      this.editsDirty = true
      this.sfx.play('place', 'wood')
    }
    this.closePalette(true)
  }

  // ---------- the homestead ----------

  /** Once a second: which room you are in, the day's mail and visitors, and where your companion likes to be. */
  tickHome(dt) {
    if (!this.player || !this.world) return
    this.homeWait = (this.homeWait ?? 0) - dt
    if (this.homeWait > 0) return
    this.homeWait = 1
    if (this.survival.rested > 0) this.survival.rested = Math.max(0, this.survival.rested - 1)
    const p = this.player.pos
    const room = analyseRoom((x, y, z) => this.world.get(x, y, z), Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2]), (x, z) => !!this.world.getChunk(Math.floor(x / CS), Math.floor(z / CS)))
    if (room && room.label !== this.room?.label) this.flash(`${room.label} · comfort ${room.comfort}${room.bonus ? `. ${room.bonus}` : ''}`)
    this.room = room
    if (room) { this.bestComfort = Math.max(this.bestComfort || 0, room.comfort); this.lastRoom = room }
    // the homestead stone going missing ends the homestead
    if (this.home && this.world.getChunk(Math.floor(this.home.x / CS), Math.floor(this.home.z / CS)) && this.world.get(this.home.x, this.home.y, this.home.z) !== HB.HOMESTONE) this.home = null
    const day = Math.floor(this.time / DAY_LENGTH)
    if (this.lastMailDay == null) this.lastMailDay = day
    if (day > this.lastMailDay) { this.lastMailDay = day; this.newDay() }
    this.tickPetSpots()
  }

  /** A new day: maybe a letter in the mailbox, maybe a visitor at the homestead. */
  newDay() {
    if ((this.bestComfort || 0) < 15) return
    this.addMail(makeLetter(Math.random, { comfort: this.bestComfort, name: this.home?.name }))
    if (this.home && this.bestComfort >= 30 && Math.random() < 0.6) {
      const h = this.home
      const garden = scoreGarden((x, y, z) => this.world.get(x, y, z), h.x, h.y, h.z)
      const profs = Object.keys(PROFESSIONS)
      this.folk.visit({
        x: h.x, y: h.y, z: h.z, name: SENDERS[Math.floor(Math.random() * SENDERS.length)], prof: profs[Math.floor(Math.random() * profs.length)],
        comment: visitorComment(this.lastRoom, garden), gift: this.bestComfort >= 45 ? [CRYSTAL, 1] : [GOLDGRAIN, 3],
      })
      this.flash('A visitor has come to the homestead')
    }
  }

  addMail(letter) {
    this.mail.push({ id: (this.mailSeq = (this.mailSeq || 0) + 1), ...letter })
    while (this.mail.length > MAIL_MAX) this.mail.shift()
  }

  /** The nearest bed (at night) or fed bowl (by day) within reach of your companion becomes where it likes to be. */
  tickPetSpots() {
    const pet = this.creatures?.pet
    if (!pet) return
    const px = Math.floor(pet.pos[0]), py = Math.floor(pet.pos[1]), pz = Math.floor(pet.pos[2])
    let best = null, bd = 1e9
    const want = this.night ? HB.PET_BED : HB.PET_BOWL
    for (let x = px - 10; x <= px + 10; x++)
      for (let z = pz - 10; z <= pz + 10; z++)
        for (let y = py - 3; y <= py + 3; y++) {
          if (this.world.get(x, y, z) !== want) continue
          if (want === HB.PET_BOWL && !this.frameItem(x, y, z)) continue
          const d = Math.hypot(x - pet.pos[0], z - pet.pos[2])
          if (d < bd) { bd = d; best = [x, y, z, want === HB.PET_BED ? 'bed' : 'bowl'] }
        }
    pet.spot = best
    // a companion beside a bowl of food eats it
    if (best && best[3] === 'bowl' && bd < 1.6) {
      this.changeState(best[0], best[1], best[2], { s: null })
      pet.happy = 3
      this.flash(`${pet.tame.name} ate from the bowl`)
      this.sfx.play('purr', pet.sp.voice)
    }
  }

  /** The garden judge's board: scores the planting around it, and sends a prize the first time you reach each rating. */
  judgeGarden(hit) {
    const g = scoreGarden((x, y, z) => this.world.get(x, y, z), hit.x, hit.y, hit.z)
    this.flash(`${g.rating}: ${g.score}/100 (${g.plants} plants of ${g.kinds} kinds)`)
    const tier = g.score >= 70 ? 4 : g.score >= 50 ? 3 : g.score >= 30 ? 2 : -1
    if (tier > this.gardenBest) {
      this.gardenBest = tier
      this.addMail({ from: 'The garden judge', text: `Your garden is rated "${g.rating}". Here is a small prize.`, gift: tier === 4 ? [SUNSTONE, 1] : tier === 3 ? [CRYSTAL, 2] : [GOLDGRAIN, 6] })
      setTimeout(() => this.flash('The garden judge has sent you a prize: check the mailbox'), 1800)
    }
  }

  /** Opens the mailbox: the letters, with orders to fill and gifts to take. */
  openMail() {
    const el = this.paletteEl
    el.querySelector('.vv-ptitle').textContent = 'Mailbox'
    for (const q of ['.vv-grid', '.vv-psearch', '.vv-talk', '.vv-signedit', '.vv-bpedit']) el.querySelector(q).hidden = true
    el.querySelector('.vv-mail').hidden = false
    this.drawMail()
    this.paletteOpen = true
    this.keys.clear()
    this.mouse.left = this.mouse.right = false
    this.mining = null
    el.hidden = false
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    this.saveAtPause()
  }

  drawMail() {
    const box = this.paletteEl.querySelector('.vv-mail')
    box.replaceChildren()
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
    if (!this.mail.length) box.append(mk('p', 'vv-note', 'No letters. Folk write once your home is lived in and comfortable, and the garden judge writes when your garden earns it.'))
    for (const m of [...this.mail].reverse()) {
      const row = mk('div', 'vv-letter')
      row.append(mk('b', null, m.from), mk('p', null, m.text))
      const btns = mk('div', 'vv-signbtns')
      const done = () => { this.mail = this.mail.filter((x) => x.id !== m.id); this.drawMail(); this.drawHotbar() }
      if (m.gift) {
        const b = mk('button', 'tk-button primary', `Take ${m.gift[1]} ${BLOCKS[m.gift[0]].name}`)
        b.addEventListener('click', () => { this.give([m.gift]); done() })
        btns.append(b)
      }
      if (m.order) {
        const [wid, wn] = m.order.want, [rid, rn] = m.order.reward
        const have = this.survival.on ? this.survival.count(wid) : wn
        const b = mk('button', 'tk-button primary' + (have >= wn ? '' : ' vv-cant'), `Send ${wn} ${BLOCKS[wid].name} for ${rn} ${BLOCKS[rid].name}${this.survival.on ? ` (you have ${have})` : ''}`)
        b.addEventListener('click', () => {
          if (this.survival.on) { if (this.survival.count(wid) < wn) { this.flash('Not enough to send'); return } this.survival.remove(wid, wn) }
          this.give([m.order.reward])
          this.journal.add('trade')
          done()
        })
        btns.append(b)
      }
      const x = mk('button', 'tk-button', m.gift || m.order ? 'Throw away' : 'Done')
      x.addEventListener('click', done)
      btns.append(x)
      row.append(btns)
      box.append(row)
    }
    box.append((() => { const b = mk('button', 'tk-button', 'Close'); b.addEventListener('click', () => this.closePalette(true)); return b })())
  }

  // ---------- builder tools ----------

  /** Takes back your latest Creative change (Ctrl+Z). */
  undo() {
    if (this.survival.on) { this.flash('Undo is for Creative'); return }
    const chunks = new Set()
    const n = this.hist.undo((x, y, z, id, st) => {
      const ch = this.world.set(x, y, z, id, st)
      if (ch) { chunks.add(ch.now); this.editsDirty = true }
    })
    for (const c of chunks) this.remesh(c)
    this.flash(n ? `Undone: ${n} block${n === 1 ? '' : 's'}` : 'Nothing to undo')
  }

  /** Writes a copied area with its lowest corner at x, y, z. Returns how many blocks were written. */
  pasteArea(area, x0, y0, z0) {
    const chunks = new Set()
    let n = 0
    for (const c of area.cells) {
      const ch = this.world.set(x0 + c.x, y0 + c.y, z0 + c.z, c.id, c.st)
      if (ch) { chunks.add(ch.now); n++ }
    }
    for (const c of chunks) this.remesh(c)
    if (n) this.editsDirty = true
    return n
  }

  /**
   * The paint brush, chisel, builder wand and blueprint book. True when the click was theirs.
   * Brush: right-click wool, glass, clay tile, plaster or a crystal lamp for the next colour, or hold a dye
   * (with a brush in your bag) to give it that colour. Chisel: the next style of the same block (Shift for the
   * last). Wand (Creative): right-click two corners to copy, right-click to paste, left-click to start over.
   */
  builderTool(kind, hit) {
    const id = this.selectedId()
    const W = this.world
    if (id === HB.WAND) {
      if (this.survival.on) { if (kind === 'place') this.flash('The builder wand is for Creative'); return kind === 'place' }
      if (kind === 'dig') {
        if (!this.clip && !this.wandA) return false
        this.clip = null; this.wandA = null
        this.flash('Selection cleared')
        return true
      }
      if (kind !== 'place' || !hit) return kind === 'place'
      if (this.clip) {
        const n = this.pasteArea(this.clip, hit.px, hit.py, hit.pz)
        this.flash(n ? `Pasted ${n} blocks. Ctrl+Z takes it back` : 'Nothing could be pasted there')
        if (n) this.sfx.play('place', 'hard')
      } else if (!this.wandA) {
        this.wandA = [hit.x, hit.y, hit.z]
        this.flash('First corner set. Right-click the opposite corner')
      } else {
        const r = copyArea((x, y, z) => W.get(x, y, z), (x, y, z) => this.states.get(x, y, z), this.wandA, [hit.x, hit.y, hit.z])
        this.wandA = null
        if (r.error) this.flash(r.error)
        else { this.clip = r; this.flash(`Copied ${r.cells.length} blocks (${r.w}×${r.h}×${r.d}). Right-click to paste, left-click to start over`) }
      }
      this.swing = 1
      return true
    }
    if (kind !== 'place') return false
    if (id === HB.BLUEPRINT) { this.openBlueprint(); return true }
    if (!hit) return false
    const dye = DYE_IDS.indexOf(id)
    if (id === HB.BRUSH || (dye >= 0 && colourOf(hit.id))) {
      const c = colourOf(hit.id)
      if (!c) { const shape = shapeOf(hit.id); if (shape === 'curtain' || shape === 'banner') return false; this.flash('The brush paints wool, glass, clay tile, plaster and crystal lamps'); return true }
      if (dye >= 0 && this.survival.on && !this.survival.count(HB.BRUSH)) { this.flash('You need a paint brush in your bag to paint with dye'); return true }
      const to = dye >= 0 ? dye : (c.i + 1) % 16
      const now = c.list[to]
      if (now === hit.id) return true
      if (this.applyChange(W.set(hit.x, hit.y, hit.z, now))) {
        if (dye >= 0 && this.survival.on) { this.survival.take(this.slot); this.drawHotbar() }
        this.sfx.play('place', 'soft')
        this.swing = 1
        this.flash(BLOCKS[now].name)
      }
      return true
    }
    if (id === HB.CHISEL) {
      const next = chiselNext(hit.id, this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'))
      if (next === null) { this.flash('That block has no other styles'); return true }
      const s = this.states.get(hit.x, hit.y, hit.z)
      const keep = s ? { f: s.f, v: s.v } : null
      if (this.applyChange(W.set(hit.x, hit.y, hit.z, next, keep))) {
        this.sfx.play('dig', BLOCKS[next].sound)
        this.swing = 1
        this.flash(BLOCKS[next].name)
      }
      return true
    }
    return false
  }

  openBlueprint() {
    const el = this.paletteEl
    el.querySelector('.vv-ptitle').textContent = 'Blueprints'
    el.querySelector('.vv-grid').hidden = true
    el.querySelector('.vv-psearch').hidden = true
    el.querySelector('.vv-talk').hidden = true
    el.querySelector('.vv-signedit').hidden = true
    el.querySelector('.vv-bpedit').hidden = false
    this.drawBlueprintList()
    this.paletteOpen = true
    this.keys.clear()
    this.mouse.left = this.mouse.right = false
    this.mining = null
    el.hidden = false
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    this.saveAtPause()
  }

  closeBlueprint() {
    this.paletteEl.querySelector('.vv-bpedit').hidden = true
    this.closePalette(true)
  }

  /** Makes blueprint text the copy waiting to be pasted with the builder wand. */
  useBlueprintText(text) {
    const r = decodeBlueprint(text)
    if (r.error) { this.flash(r.error); return false }
    this.clip = r.area
    this.wandA = null
    this.flash(`Blueprint ready: ${r.area.cells.length} blocks. Hold the builder wand and right-click to place it`)
    this.closeBlueprint()
    return true
  }

  drawBlueprintList() {
    const box = this.paletteEl.querySelector('.vv-bplist')
    box.textContent = ''
    const list = this.opts.load('blueprints') || []
    list.forEach((b, i) => {
      const row = document.createElement('div')
      row.className = 'vv-bprow'
      const name = document.createElement('span')
      name.textContent = b.name
      const use = document.createElement('button')
      use.className = 'tk-button'; use.textContent = 'Use'
      use.addEventListener('click', () => this.useBlueprintText(b.code))
      const show = document.createElement('button')
      show.className = 'tk-button'; show.textContent = 'Show text'
      show.addEventListener('click', () => { this.paletteEl.querySelector('.vv-bptext').value = b.code; this.paletteEl.querySelector('.vv-bpname').value = b.name })
      const del = document.createElement('button')
      del.className = 'tk-button'; del.textContent = 'Delete'
      del.addEventListener('click', () => { this.opts.save('blueprints', list.filter((_, j) => j !== i)); this.drawBlueprintList() })
      row.append(name, use, show, del)
      box.append(row)
    })
  }

  /** Right-click a bed to sleep (or set where you wake), a crafting table to craft, a campfire to cook, a chest or furnace to open. True if used. */
  useBlock(hit) {
    if (hit.id === COT || hit.id === BED_HEAD) { this.useCot(hit); return true }
    if (hit.id === CRAFT_TABLE) {
      if (this.survival.on) this.openInventory(3)
      else this.flash('Crafting is for Survival: in Creative, E has every block')
      return true
    }
    if (hit.id === CAMPFIRE && this.survival.on && COOKS[this.selectedId()]) { this.cookOn(hit); return true }
    if (OPENS.includes(shapeOf(hit.id))) { this.toggleDoor(hit); return true }
    if (SEATS.includes(shapeOf(hit.id))) { this.sitOn(hit); return true }
    const kind = shapeOf(hit.id)
    if (WRITABLE.includes(kind)) { this.openSign(hit); return true }
    if (HOLDERS[kind]) { this.useFrame(hit); return true }
    if (kind === 'curtain' || kind === 'banner') { this.useCloth(hit, kind); return true }
    if (kind === 'painting' && hit.id === HB.PAINTING) { this.cycleVariant(hit, 3); return true }
    if (hit.id === HB.HOMESTONE) { this.openSign(hit); return true }
    if (kind === 'mailbox') { this.openMail(); return true }
    if (kind === 'board') { this.judgeGarden(hit); return true }
    if (kind === 'statue') { this.useStatue(hit); return true }
    if (kind === 'musicbox') { this.playTune(hit); return true }
    if (kindOf(hit.id)) {
      if (this.survival.on) this.openContainer(hit.x, hit.y, hit.z)
      else this.flash(`The ${BLOCKS[hit.id].name.toLowerCase()} is for Survival: in Creative, E has every block`)
      return true
    }
    return false
  }

  // ---------- chests and furnaces ----------

  /** The slot lists of the chests within `r` blocks of you (so a crafting table can use what is in them). */
  chestsNear(r) {
    const p = this.player?.pos, out = []
    if (!p) return out
    for (const [key, c] of this.containers) {
      if (c.kind !== 'chest') continue
      const [x, y, z] = key.split(',').map(Number)
      if (Math.hypot(x + 0.5 - p[0], y + 0.5 - (p[1] + 1), z + 0.5 - p[2]) > r) continue
      if (this.world.get(x, y, z) !== CHEST) continue
      out.push(c.slots)
    }
    return out
  }

  /** The container at a cell, made empty the first time it's needed (or if the old one was the wrong kind). */
  containerAt(x, y, z) {
    const kind = kindOf(this.world.get(x, y, z))
    if (!kind) return null
    const key = `${x},${y},${z}`
    let c = this.containers.get(key)
    if (c && c.kind !== kind) { this.spillContainer(key); c = null }
    if (!c) this.containers.set(key, (c = makeContainer(kind)))
    return c
  }

  /** Right-click a chest or furnace: its slots above your bag. */
  openContainer(x, y, z) {
    const c = this.containerAt(x, y, z)
    if (!c) return
    this.inv.showContainer(c)
    this.paletteOpen = true
    this.keys.clear()
    this.mouse.left = this.mouse.right = false
    this.mining = null
    this.eating = null
    this.sfx.play('place', BLOCKS[blockOf(c.kind)].sound)
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    this.saveAtPause()
  }

  /** A container's block is gone: everything in it tumbles out where it stood, and the record goes. */
  spillContainer(key) {
    const c = this.containers.get(key)
    if (!c) return
    // close its screen first, so what's in your hand goes back to your bag rather than into thin air
    if (this.inv.container === c) this.closePalette(false)
    this.containers.delete(key)
    const [x, y, z] = key.split(',').map(Number)
    for (const [id, n, wear, extra] of takeAll(c)) this.drops.spawn(id, n, x + 0.5, y + 0.5, z + 0.5, null, 0.35, wear, extra)
  }

  /**
   * Every frame of play (with a screen open too): furnaces burn, and a container whose block has been
   * replaced by anything at all spills out. Only containers in loaded land are touched.
   */
  tickContainers(dt) {
    for (const [key, c] of this.containers) {
      const [x, y, z] = key.split(',').map(Number)
      if (!this.world.getChunk(Math.floor(x / CS), Math.floor(z / CS))) continue
      if (this.world.get(x, y, z) !== blockOf(c.kind)) { this.spillContainer(key); continue }
      if (isStation(c)) {
        const done = tickStation(c, this.room?.kind === 'workshop' ? dt * 1.5 : dt)
        if (this.inv.container === c) this.inv.tick(done)
        continue
      }
      if (!isFurnace(c)) continue
      const changed = tickFurnace(c, dt)
      if (this.inv.container === c) this.inv.tick(changed)
      if (c.burn > 0 && Math.random() < dt * 2) this.burstSmoke(x + 0.3 + Math.random() * 0.4, y + 1.05, z + 0.3 + Math.random() * 0.4)
    }
  }

  /** Middle click: hold the block you're looking at. In Survival, one deeper in the bag is swapped into your hand. */
  pickBlock(looked) {
    const id = looked === BED_HEAD ? COT : looked === DOOR_TOP ? DOOR : looked
    if (this.survival.on) {
      const bag = this.survival.bag
      const at = bag.findIndex((s) => s.id === id && s.count)
      if (at < 0) return
      if (at < HOTBAR_SLOTS) { this.selectSlot(at); return }
      ;[bag[this.slot], bag[at]] = [bag[at], bag[this.slot]]
      this.selectSlot(this.slot)
      return
    }
    const at = this.hotbar.indexOf(id)
    if (at >= 0) this.selectSlot(at)
    else { this.hotbar[this.slot] = id; this.selectSlot(this.slot) }
  }

  /** The cell holding the other half of the bed at this cell, or null. */
  bedPartner(x, y, z) {
    const w = this.world, here = w.get(x, y, z)
    if (here !== COT && here !== BED_HEAD) return null
    const other = here === COT ? BED_HEAD : COT
    const known = this.beds.get(`${x},${y},${z}`)
    if (known) {
      const cell = known.split(',').map(Number)
      if (w.get(...cell) === other) return cell
    }
    // beds from before pairs were remembered (and village beds): take the half that has no one else to belong to
    const around = (cx, cz, id) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dz]) => [cx + dx, y, cz + dz])
      .filter((c) => w.get(...c) === id)
    const free = around(x, z, other).filter((c) => !this.beds.has(c.join(',')))
    return free.find(([cx, , cz]) => around(cx, cz, here).length === 1) || free[0] || null
  }

  /** Takes away the other half of a broken bed, and your wake-up point if it was this one. */
  breakBed(hit) {
    const partner = this.bedPartner(hit.x, hit.y, hit.z)
    const cells = [[hit.x, hit.y, hit.z], ...(partner ? [partner] : [])]
    const sp = this.survival.spawnPoint
    if (sp && cells.some(([x, y, z]) => sp[0] === x + 0.5 && sp[1] === y + 1 && sp[2] === z + 0.5)) {
      this.survival.spawnPoint = null
      this.flash('Your wake-up point is gone')
    }
    for (const c of cells) this.beds.delete(c.join(','))
    if (partner) this.applyChange(this.world.set(...partner, AIR))
  }

  dig(hit, harvest = true) {
    const w = this.world
    // what hangs in an item frame comes out with it (the block's memory goes when the block does)
    const framed = HOLDERS[shapeOf(hit.id)] ? this.frameItem(hit.x, hit.y, hit.z) : AIR
    // a door comes apart as a whole, broken from its bottom half
    if (hit.id === DOOR_TOP) hit = { ...hit, y: hit.y - 1, id: DOOR }
    if (hit.id === DOOR && w.get(hit.x, hit.y + 1, hit.z) === DOOR_TOP) this.applyChange(w.set(hit.x, hit.y + 1, hit.z, AIR))
    // a bed comes apart as a whole
    if (hit.id === COT || hit.id === BED_HEAD) this.breakBed(hit)
    // water flows into a dug hole that touches it
    const wet = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]].some(([dx, dy, dz]) => w.get(hit.x + dx, hit.y + dy, hit.z + dz) === WATER)
    if (!this.applyChange(w.set(hit.x, hit.y, hit.z, wet && hit.y <= SEA ? WATER : AIR))) return
    this.burstParticles(hit.x, hit.y, hit.z, hit.id)
    this.sfx.play('dig', BLOCKS[hit.id].sound)
    this.swing = 1
    this.journal.add('dig')
    if (hit.id === CRYSTAL) this.journal.add('crystal')
    if (hit.id === SUNORE) this.journal.add('sunore')
    if (hit.id === CACHE) this.openCache(hit)
    if (hit.id === NEST && harvest) this.breakNest(hit)
    if (kindOf(hit.id)) this.spillContainer(`${hit.x},${hit.y},${hit.z}`)
    if (framed !== AIR && this.survival.on) this.drops.spawn(framed, 1, hit.x + 0.5, hit.y + 0.5, hit.z + 0.5)
    const got = [hit.id]
    // plants resting on it fall too
    const above = w.get(hit.x, hit.y + 1, hit.z)
    if (plant(above)) {
      this.applyChange(w.set(hit.x, hit.y + 1, hit.z, AIR))
      this.burstParticles(hit.x, hit.y + 1, hit.z, above)
      got.push(above)
    }
    if (this.survival.on) {
      for (const id of got) { const d = id === hit.id && !harvest ? AIR : dropOf(id); if (d !== AIR) this.drops.spawn(d, 1, hit.x + 0.5, hit.y + 0.3, hit.z + 0.5) }
      this.survival.exert(0.03)
    }
  }

  /** A treasure cache broke open: in Survival its contents go in your bag. */
  openCache(hit) {
    const pet = this.creatures.pet
    if (pet?.sniff && pet.sniff[0] === hit.x && pet.sniff[1] === hit.y && pet.sniff[2] === hit.z) {
      pet.sniff = null
      pet.pointing = false
      pet.happy = 3
      this.journal.add('sniff')
      this.journal.toast(`Good nose, ${pet.tame.name}!`, 'Your companion led you to it', true)
    }
    this.sfx.play('treasure')
    this.journal.add('cache')
    this.journal.add('caches')
    for (let i = 0; i < 3; i++) this.burstParticles(hit.x, hit.y, hit.z, 41) // a burst of gold
    if (!this.survival.on) { this.flash('A treasure cache! (its loot goes to your bag in Survival)'); return }
    const loot = rollLoot()
    this.spill(loot, hit.x + 0.5, hit.y + 0.5, hit.z + 0.5)
    this.journal.toast('Treasure!', loot.map(([id, n]) => `${n} ${BLOCKS[id].name}`).join(', '), true)
  }

  /** Saplings planted a while ago grow into the tree that suits the land. */
  growSaplings() {
    const w = this.world
    for (const [key, planted] of this.saplings) {
      const [x, y, z] = key.split(',').map(Number)
      if (!w.getChunk(Math.floor(x / CS), Math.floor(z / CS))) continue
      if (w.get(x, y, z) !== SAPLING) { this.saplings.delete(key); continue }
      if (this.time - planted < 150) continue
      // plan the whole tree first, so one without room leaves everything as it was
      const writes = []
      const set = (lx, ly, lz, id, onlyAir) => writes.push([x + lx, ly, z + lz, id, onlyAir])
      const biome = w.biomeAt(x, z), r = Math.random()
      const h = y - 1
      if (biome === MIRE) w.mireTree(set, 0, h, 0, r, x, z)
      else if (biome === ASHLANDS) w.deadTree(set, 0, h, 0, r)
      else if (biome === GLOWCAP) w.giantMushroom(set, 0, h, 0, r)
      else if (biome === BLOSSOMS) w.blossomTree(set, 0, h, 0, r, x, z)
      else if (biome === TUNDRA || y > 41) w.pine(set, 0, h, 0, r)
      else if (biome === FOREST && r < 0.35) w.paleTree(set, 0, h, 0, r, x, z)
      else w.roundTree(set, 0, h, 0, r, x, z)
      const open = (id) => id === AIR || plant(id) || id === CANOPY || id === NEEDLES || id === BLOSSOM
      // the trunk and branches (never "only air") need open space; the ground underneath stays as it is
      const wood = writes.filter(([, ly, , , onlyAir]) => !onlyAir && ly >= y)
      if (wood.some(([wx, ly, wz]) => !open(w.get(wx, ly, wz)))) { this.saplings.set(key, this.time); continue }
      this.saplings.delete(key)
      const touched = new Set()
      for (const [wx, ly, wz, id, onlyAir] of writes) {
        if (ly < y) continue
        const cur = w.get(wx, ly, wz)
        if (onlyAir ? cur !== AIR && !plant(cur) : !open(cur)) continue
        const ch = w.set(wx, ly, wz, id)
        if (ch) touched.add(ch.now)
      }
      this.editsDirty = true
      for (const c of touched) this.remesh(c)
      this.sfx.play('grow')
      this.burstParticles(x, y, z, SAPLING)
      if (Math.hypot(x - this.player.pos[0], z - this.player.pos[2]) < 40) this.journal.add('grow')
    }
  }

  /** Survival: keep working on the block aimed at while the button is held. */
  mine(dt) {
    const hit = this.raycast()
    const m = this.mining
    if (!hit) { this.mining = null; return }
    if (!m || m.x !== hit.x || m.y !== hit.y || m.z !== hit.z) {
      this.mining = { x: hit.x, y: hit.y, z: hit.z, progress: 0, tick: 0 }
      return
    }
    const tool = this.heldTool()
    const bt = breakTime(hit.id, tool) * (this.heldCharms().includes('swift') ? 0.65 : 1) * (this.survival.rested > 0 ? 0.85 : 1)
    m.progress += bt > 0 ? dt / bt : 1
    m.tick -= dt
    if (m.tick <= 0) {
      m.tick = 0.25
      this.sfx.play('step', BLOCKS[hit.id].sound)
      this.swing = Math.max(this.swing, 0.7)
    }
    if (m.progress >= 1) {
      this.mining = null
      const harvest = canHarvest(hit.id, tool)
      this.dig(hit, harvest)
      if (tool && tool.kind !== 'rod') this.useTool(1)
      if (!harvest) this.flash(BLOCKS[hit.id].sound === 'hard' && !(tool?.kind === 'pick') ? 'Nothing came of it: stone needs a pick' : 'Nothing came of it: this needs a better pick')
    }
  }

  /** Survival: out of health. Wake up back at the start, keeping your bag. */
  faint() {
    if (this.dead) return
    this.dead = true
    const p = this.player.pos.slice()
    // everything you carried spills out where you fell
    for (const s of this.survival.bag) if (s.count) { this.drops.spawn(s.id, s.count, p[0], p[1] + 0.8, p[2], null, 0.35, s.wear || 0, s.extra); s.id = AIR; s.count = 0; s.wear = 0; delete s.extra }
    this.deathPos = p.map((v) => Math.round(v * 10) / 10)
    this.map.mark = this.deathPos
    this.deathCause = this.lastCause || ''
    this.mining = null
    this.eating = null
    this.wisps.clear()
    this.warden.clear()
    this.crawlers.clear()
    this.fishing.cancel()
    this.sfx.play('crawlerdie')
    this.drawHotbar()
    this.end('fainted')
    this.menu.show('dead')
  }

  /** For the "You fainted" screen. */
  deathInfo() {
    const p = this.deathPos || this.player.pos
    const sp = this.survival.spawnPoint
    return {
      cause: this.deathCause,
      where: `${Math.floor(p[0])}, ${Math.floor(p[1])}, ${Math.floor(p[2])}`,
      wake: sp ? 'by your bed' : 'back where you started',
    }
  }

  playOrWake() {
    if (this.dead) this.respawn()
    else this.begin()
  }

  respawn() {
    this.dead = false
    this.lastCause = ''
    this.wakeUp()
    this.fallTop = null
    this.nightOutside = false
    this.drawHotbar()
    this.begin()
    this.flash('Your things are marked on the map (M). Go and fetch them')
  }

  burstParticles(x, y, z, id) {
    const B = BLOCKS[id]
    if (!B.tiles) return
    const t = tileUV(B.tiles[1])
    const n = B.plant ? 8 : 16
    for (let i = 0; i < n; i++) {
      const sub = Math.floor(Math.random() * 12)
      this.particles.push({
        p: [x + 0.2 + Math.random() * 0.6, y + 0.2 + Math.random() * 0.6, z + 0.2 + Math.random() * 0.6],
        v: [(Math.random() - 0.5) * 4, Math.random() * 4 + 1, (Math.random() - 0.5) * 4],
        life: 0.5 + Math.random() * 0.5,
        size: 0.06 + Math.random() * 0.05,
        tu: t.u0 + ((sub % 4) / 4) * t.du, tv: t.v0 + (Math.floor(sub / 4) / 4) * t.dv,
        du: t.du / 4, dv: t.dv / 4,
        glow: !!B.glow,
      })
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400)
  }

  // ---------- physics ----------

  /** The top of the highest thing your body overlaps, or -Infinity when nothing is in the way. */
  blockTop(pos) {
    const x0 = Math.floor(pos[0] - PW), x1 = Math.floor(pos[0] + PW - 1e-7)
    const y0 = Math.floor(pos[1] - 0.5), y1 = Math.floor(pos[1] + PH - 1e-7)
    const z0 = Math.floor(pos[2] - PW), z1 = Math.floor(pos[2] + PW - 1e-7)
    let top = -Infinity
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const id = this.world.get(x, y, z)
          if (!solid(id)) continue
          if (shapeOf(id)) {
            // a slab, stair, door or the like: only the parts of it that are really there get in the way
            for (const b of this.world.shapeAt(x, y, z, true)) {
              if (pos[0] - PW >= x + b[3] || pos[0] + PW <= x + b[0] || pos[2] - PW >= z + b[5] || pos[2] + PW <= z + b[2]) continue
              const t = y + b[4]
              if (t > pos[1] && y + b[1] < pos[1] + PH) top = Math.max(top, t)
            }
            continue
          }
          const t = y + heightOf(id)
          if (t > pos[1] && y < pos[1] + PH) top = Math.max(top, t)
        }
    return top
  }

  blocked(pos) {
    return this.blockTop(pos) > -Infinity
  }

  moveAxis(axis, amount) {
    const pos = this.player.pos
    const before = pos[axis]
    pos[axis] += amount
    const top = this.blockTop(pos)
    if (top === -Infinity) return false
    if (axis === 1 && amount < 0) {
      // landing: rest on the top of what's below (a bed is lower than a block)
      pos[1] = top + 1e-4
      if (this.blocked(pos)) pos[1] = before
      return true
    }
    if (axis !== 1 && this.stepOK && top - pos[1] <= 0.6) {
      // a low step (a bed, say): walk up onto it
      const y = pos[1]
      pos[1] = top + 1e-4
      if (!this.blocked(pos)) return false
      pos[1] = y
    }
    const lo = axis === 1 ? 0 : PW, hi = axis === 1 ? PH : PW
    if (amount > 0) pos[axis] = Math.floor(pos[axis] + hi) - hi - 1e-4
    else pos[axis] = Math.floor(pos[axis] - lo) + 1 + lo + 1e-4
    if (this.blocked(pos)) pos[axis] = before
    return true
  }

  update(dt) {
    const p = this.player, k = this.keys, w = this.world
    if (!w.getChunk(Math.floor(p.pos[0] / CS), Math.floor(p.pos[2] / CS))) return // wait for the ground

    const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0)
    const side = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0)
    const shift = k.has('ShiftLeft') || k.has('ShiftRight')
    const space = k.has('Space')
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw)
    let wx = -sy * fwd + cy * side, wz = -cy * fwd - sy * side
    const len = Math.hypot(wx, wz)
    if (len > 0) { wx /= len; wz /= len }

    const inWater = w.get(Math.floor(p.pos[0]), Math.floor(p.pos[1] + 0.4), Math.floor(p.pos[2])) === WATER
    // sprinting: hold Shift on foot, or double-tap W (which lasts until you stop going forward, and speeds up flying too)
    if (fwd <= 0) this.sprintLatch = false
    const sprint = fwd > 0 && (this.sprintLatch || (shift && !p.fly)) && !(this.survival.on && this.survival.faint)
    this.sprinting = sprint
    if (inWater && !this.wasInWater && p.vel[1] < -3) this.sfx.play('splash')
    this.wasInWater = inWater
    const v = p.vel
    // heaving out of water: for a moment the water no longer holds you down
    this.climbing = p.fly ? 0 : Math.max(0, (this.climbing || 0) - dt)
    if (inWater && !p.fly && len > 0 && !this.climbing) this.climbOut(wx, wz)
    const swimming = inWater && !this.climbing
    const onLadder = !p.fly && !swimming && this.onLadder()
    if (p.fly) {
      const speed = sprint ? 22 : shift ? 8 : 12
      v[0] = wx * speed
      v[2] = wz * speed
      v[1] = ((space ? 1 : 0) - (shift ? 1 : 0)) * 9
    } else {
      let speed = sprint ? 7.2 : 4.3
      if (swimming) speed *= sprint ? 0.5 : 0.55
      const a = Math.min(1, dt * (p.onGround ? 14 : inWater ? 6 : 3))
      v[0] += (wx * speed - v[0]) * a
      v[2] += (wz * speed - v[2]) * a
      if (swimming) {
        v[1] -= 9 * dt
        v[1] *= 1 - Math.min(1, 2.5 * dt)
        if (space) v[1] = Math.min(v[1] + 26 * dt, 3.6)
      } else if (onLadder) {
        // on a ladder you hold on: climb with forward or jump, sink slowly otherwise, and stay put with Shift
        v[1] = space || fwd > 0 ? 3.4 : shift ? 0 : -2.5
        this.fallTop = null
      } else {
        v[1] = Math.max(v[1] - 28 * dt, -50)
        if (space && p.onGround) { v[1] = 8.6; this.survival.exert(this.sprinting ? 0.1 : 0.05) }
      }
    }

    // sitting: you stay on the seat until you ask to move, or the seat is gone
    if (this.seat) {
      const s = this.seat
      if (fwd || side || space || shift || !SEATS.includes(shapeOf(w.get(s.x, s.y, s.z)))) this.seat = null
      else { p.pos = [s.x + 0.5, s.y, s.z + 0.5]; v[0] = v[1] = v[2] = 0 }
    }
    const sitting = !!this.seat
    const before = [p.pos[0], p.pos[2]]
    const steps = Math.max(1, Math.ceil((Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2])) * dt) / 0.4))
    const h = dt / steps
    const wasGround = p.onGround
    this.stepOK = wasGround && !p.fly
    if (!sitting) p.onGround = false
    for (let i = 0; !sitting && i < steps; i++) {
      if (this.moveAxis(0, v[0] * h)) v[0] = 0
      if (this.moveAxis(2, v[2] * h)) v[2] = 0
      const vy = v[1]
      if (this.moveAxis(1, v[1] * h)) {
        if (vy < 0) {
          p.onGround = true
          if (p.fly && !space) p.fly = false
          if (!wasGround && vy < -6) this.sfx.play('step', this.groundSound())
        }
        v[1] = 0
      }
    }
    if (p.pos[1] < -30) this.spawn()

    // footsteps and the held block's bob
    const moved = Math.hypot(p.pos[0] - before[0], p.pos[2] - before[1])
    if (p.onGround && !p.fly) {
      this.walk += moved * 2.2
      this.stepDist += moved
      if (this.stepDist > (this.sprinting ? 2.6 : 2.1)) { this.stepDist = 0; this.sfx.play('step', this.groundSound()) }
    }

    // Survival: effort, spines, falls, drowning and healing
    if (this.survival.on) {
      if (sprint && moved > 0.01 && !p.fly) this.survival.exert(0.1 * dt)
      const spine = this.touching(SPINEPLANT)
      if (spine) {
        this.spineT = (this.spineT || 0) - dt
        if (this.spineT <= 0) { this.spineT = 0.5; this.lastCause = 'Pricked to death by a spineplant'; this.hurtBy(1, [spine[0] + 0.5, p.pos[1], spine[2] + 0.5], 3) }
      } else this.spineT = 0
      if (inWater || p.fly) this.fallTop = null
      else if (!p.onGround) this.fallTop = Math.max(this.fallTop ?? p.pos[1], p.pos[1])
      else {
        if (this.fallTop != null) {
          const drop = this.fallTop - p.pos[1]
          if (drop > 3.5) { this.lastCause = 'Fell too far'; this.survival.hurt(Math.floor(drop - 3)); this.sfx.play('place', 'soft') }
        }
        this.fallTop = null
      }
      const eye = this.eye()
      const headWet = w.get(Math.floor(eye[0]), Math.floor(eye[1]), Math.floor(eye[2])) === WATER
      if (headWet && this.survival.air <= 0) this.lastCause = 'Drowned'
      if (this.survival.tick(dt, headWet)) this.faint()
      this.tickEat(dt)
      if (this.mouse.left) this.mine(dt)
      else this.mining = null
    }

    const repeatDig = this.mouse.left && !this.survival.on
    // a held button must not repeat with a rod: the second "click" would reel the line straight back in
    const repeatPlace = this.mouse.right && !this.fishing.active && this.heldTool()?.kind !== 'rod'
    if (repeatDig || repeatPlace) {
      this.mouse.repeat -= dt
      if (this.mouse.repeat <= 0) {
        this.mouse.repeat = 0.22
        this.act(repeatDig ? 'dig' : 'place')
      }
    }
  }

  /** Whether your body is inside a ladder. */
  onLadder() {
    const p = this.player.pos
    for (const dy of [0.2, 1.0]) if (LADDERS.includes(shapeOf(this.world.get(Math.floor(p[0]), Math.floor(p[1] + dy), Math.floor(p[2]))))) return true
    return false
  }

  /** Swimming against a bank you could stand on: jump just high enough to get onto it. */
  climbOut(wx, wz) {
    const p = this.player
    const ahead = [p.pos[0] + wx * 0.2, p.pos[1], p.pos[2] + wz * 0.2]
    const top = this.blockTop(ahead)
    const rise = top - p.pos[1]
    // -Infinity means nothing is in the way; much higher than a block above the water is a cliff
    if (!(rise > 0 && rise <= 1.7)) return
    // there has to be room to go up, and room to stand once there
    if (this.blocked([p.pos[0], top + 0.01, p.pos[2]]) || this.blocked([ahead[0], top + 0.01, ahead[2]])) return
    p.vel[1] = Math.sqrt(2 * 28 * (rise + 0.25)) // 28 is gravity
    this.climbing = 0.45
  }

  /** Stuck inside blocks (a changed world, or a saved spot that's now filled in): rise to open air. */
  unstick() {
    const p = this.player
    if (!this.world.getChunk(Math.floor(p.pos[0] / CS), Math.floor(p.pos[2] / CS))) return
    if (!this.blocked(p.pos)) return
    let y = Math.floor(p.pos[1])
    while (y < H + 2 && this.blocked([p.pos[0], y, p.pos[2]])) y++
    p.pos[1] = y + 0.001
    p.vel = [0, 0, 0]
  }

  groundSound() {
    const p = this.player.pos
    const id = this.world.get(Math.floor(p[0]), Math.floor(p[1] - 0.1), Math.floor(p[2]))
    return BLOCKS[id]?.sound || 'soft'
  }

  /** Notices progress on the field notes. Cheap checks every frame, the rest twice a second. */
  watchGoals(dt, eye, biome) {
    const p = this.player
    if (this.lastGoalPos) {
      const moved = Math.hypot(p.pos[0] - this.lastGoalPos[0], p.pos[2] - this.lastGoalPos[1])
      if (moved < 5) {
        this.journal.add('walk', moved)
        if (this.wasInWater && !p.fly) this.journal.add('swim', moved)
      }
    }
    if (p.pos[1] < 4) this.journal.add('deep')
    this.lastGoalPos = [p.pos[0], p.pos[2]]

    // a night outdoors in Survival: from dusk to dawn without fainting or sleeping
    const night = this.night
    if (this.survival.on && night && !this.wasNight) this.nightOutside = true
    if (!night && this.wasNight && this.nightOutside && this.survival.on) this.journal.add('night')
    if (!night) this.nightOutside = false
    this.wasNight = night

    this.goalWait = (this.goalWait || 0) - dt
    if (this.goalWait > 0) return
    this.goalWait = 0.5
    this.journal.see('lands', BIOME_NAMES[biome])
    for (const c of this.creatures.list)
      if (Math.hypot(c.pos[0] - eye[0], c.pos[2] - eye[2]) < 7) this.journal.see('critters', c.sp.name)
    // places found nearby (and being inside a geode)
    for (const site of this.world.sitesNear(p.pos[0], p.pos[2], 14)) {
      if (site.kind === 'delving') {
        if (Math.hypot(p.pos[0] - site.x - 0.5, p.pos[2] - site.z - 0.5) < 7.5 && Math.abs(p.pos[1] - (site.cy - 2)) < 3.5) {
          this.journal.see('places', 'Old delving')
          this.journal.add('delving')
        }
        continue
      }
      if (site.kind === 'geode') {
        if (Math.hypot(p.pos[0] - site.x - 0.5, p.pos[1] + 1 - site.cy, p.pos[2] - site.z - 0.5) < 3.6) {
          this.journal.see('places', 'Crystal geode')
          this.journal.add('geode')
        }
        continue
      }
      this.journal.see('places', site.kind === 'tower' ? 'Watchtower' : STRUCTS.find((d) => d.kind === site.kind).name)
    }
    if (this.ambient.flocks.some((f) => Math.hypot(f.cx - eye[0], f.cz - eye[2]) < 40)) this.journal.add('birds')
    // standing on a watchtower's roof
    const rx = Math.floor(p.pos[0] / 80), rz = Math.floor(p.pos[2] / 80)
    const t = this.world.towerAt(rx, rz)
    if (t && Math.abs(p.pos[0] - t.x - 0.5) < 3.5 && Math.abs(p.pos[2] - t.z - 0.5) < 3.5 && p.pos[1] >= t.h + t.height + 0.9) this.journal.add('tower')
  }

  /** Pink petals drifting down in the blossom groves. */
  petals(dt, eye) {
    this.petalWait = (this.petalWait || 0) - dt
    if (this.petalWait > 0) return
    this.petalWait = 0.12
    const t = tileUV(37)
    const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 10
    this.particles.push({
      p: [eye[0] + Math.cos(a) * r, eye[1] + 3 + Math.random() * 5, eye[2] + Math.sin(a) * r],
      v: [0.5 + Math.random() * 0.4, -0.6, 0.2 + Math.random() * 0.3],
      life: 7, size: 0.05, g: 0, sway: Math.random() * 6,
      tu: t.u0 + 0.25 * t.du, tv: t.v0 + 0.25 * t.dv, du: t.du / 4, dv: t.dv / 4, glow: false,
    })
  }

  updateParticles(dt) {
    const w = this.world
    for (const q of this.particles) {
      q.life -= dt
      q.v[1] -= (q.g ?? 16) * dt
      if (q.sway !== undefined) { q.sway += dt * 2; q.v[0] += Math.sin(q.sway) * dt * 0.8 } // petals flutter
      const nx = q.p[0] + q.v[0] * dt, ny = q.p[1] + q.v[1] * dt, nz = q.p[2] + q.v[2] * dt
      if (solid(w.get(Math.floor(nx), Math.floor(ny), Math.floor(nz)))) {
        q.v[0] *= 0.3; q.v[2] *= 0.3; q.v[1] = 0
      } else { q.p[0] = nx; q.p[1] = ny; q.p[2] = nz }
    }
    this.particles = this.particles.filter((q) => q.life > 0)
  }

  // ---------- chunks ----------

  remesh(c) {
    const gl = this.gl
    c.dirty = false
    c.map = chunkMap(c, this.tileCols)
    if (!gl) return
    const { opaque, water } = meshChunk(this.world, c)
    const solidFaces = packChunk(opaque, c.cx * CS, c.cz * CS)
    const waterFaces = packQuads(water, c.cx * CS, 0, c.cz * CS, NEAR_SCALE)
    this.ensureIndices(Math.max(opaque.length, water.length) / (6 * FLOATS))
    c.parts = { runs: solidFaces.runs, planes: solidFaces.planes }
    const upload = (buf, arr) => {
      if (!arr.length) { if (buf) gl.deleteBuffer(buf); return null }
      buf = buf || gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW)
      return buf
    }
    c.buf = upload(c.buf, solidFaces.data)
    c.count = opaque.length / FLOATS
    c.wbuf = upload(c.wbuf, waterFaces)
    c.wcount = water.length / FLOATS
  }

  manageChunks() {
    const R = Math.max(2, Math.min(MAX_VIEW, Math.round(this.opts.renderDistance || 12)))
    if (!this.offsets || this.offsetsR !== R) {
      this.offsetsR = R
      this.offsets = []
      for (let dz = -R - 2; dz <= R + 2; dz++)
        for (let dx = -R - 2; dx <= R + 2; dx++) {
          const d = Math.hypot(dx, dz)
          // a chunk is only shaped once all eight neighbours exist, and a diagonal one is 1.42 further out
          if (d <= R + 1.5) this.offsets.push([dx, dz, d])
        }
      this.offsets.sort((a, b) => a[2] - b[2])
      this.loadedAround = null
    }
    const w = this.world, p = this.player.pos
    const pcx = Math.floor(p[0] / CS), pcz = Math.floor(p[2] / CS)
    const start = performance.now()
    const budget = this.playing ? Math.max(2.5, Math.min(7, (this.frameMs || 16.7) * 0.42)) : 14
    // new land gets the first half of the time. Where the last frame got to is remembered, so
    // thousands of places that are already loaded aren't looked up again every frame
    const here = chunkKey(pcx, pcz)
    if (here !== this.loadedAround) { this.loadedAround = here; this.loadedUpTo = 0 }
    for (; this.loadedUpTo < this.offsets.length; this.loadedUpTo++) {
      if (performance.now() - start > budget / 2) break
      const cx = pcx + this.offsets[this.loadedUpTo][0], cz = pcz + this.offsets[this.loadedUpTo][1]
      if (!w.getChunk(cx, cz)) this.perf.time('generate', () => w.generate(cx, cz))
    }
    // then shapes for whatever is new or changed, nearest first
    const waiting = []
    for (const c of w.chunks.values()) {
      if (!c.dirty) continue
      const d = Math.hypot(c.cx - pcx, c.cz - pcz)
      if (d <= R) waiting.push([d, c])
    }
    waiting.sort((a, b) => a[0] - b[0])
    this.waiting = waiting.length
    for (const [, c] of waiting) {
      if (performance.now() - start > budget) break
      let ready = true
      for (let oz = -1; oz <= 1 && ready; oz++) for (let ox = -1; ox <= 1; ox++) if (!w.getChunk(c.cx + ox, c.cz + oz)) { ready = false; break }
      if (ready) this.perf.time('mesh', () => this.remesh(c))
    }
    if (++this.unloadTick % 60 === 0) {
      for (const [key, c] of w.chunks) {
        if (Math.max(Math.abs(c.cx - pcx), Math.abs(c.cz - pcz)) > R + 3) {
          if (this.gl && c.buf) this.gl.deleteBuffer(c.buf)
          if (this.gl && c.wbuf) this.gl.deleteBuffer(c.wbuf)
          w.chunks.delete(key)
        }
      }
    }
    this.updateFar(R)
    return R
  }

  /** How far the simplified distant land reaches, in chunks; 0 when it's off or too close to matter. */
  farRadius(R) {
    const far = Math.round(Number(this.opts.farDistance ?? 32))
    return far >= R + 4 ? Math.min(48, far) : 0
  }

  /** Keeps the distant land around the player, building a little of it each frame. */
  updateFar(R) {
    const far = this.gl ? this.farRadius(R) : 0
    if (!far) {
      this.lod?.dispose()
      this.lod = null
      return
    }
    if (!this.lod) {
      this.lod = new FarTerrain(this.world, { near: R, far, gl: this.gl, pack: (a, t) => this.packFar(a, t) })
      this.lod.setAtlas(this.atlas)
    }
    this.lod.setRadii(R, far)
    const p = this.player.pos
    this.perf.time('distant', () => this.lod.update(p[0], p[2], this.playing ? Math.max(0.8, Math.min(2, (this.frameMs || 16.7) * 0.12)) : 6))
  }

  packFar(floats, tile) {
    this.ensureIndices(floats.length / (6 * FLOATS))
    return packQuads(floats, tile.x0, 0, tile.z0, FAR_SCALE)
  }

  /** Makes the shared index list long enough for a mesh of `faces` faces. */
  ensureIndices(faces) {
    if (faces <= this.quadCap) return
    const gl = this.gl
    this.quadCap = Math.max(16384, 2 ** Math.ceil(Math.log2(faces)))
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quadIdx)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, quadIndices(this.quadCap), gl.STATIC_DRAW)
  }

  /** One pass ('opaque' or 'water') of the distant land, skipping what's off screen or drawn in full. */
  drawFar(loc, pass, near, planes, view) {
    const gl = this.gl
    const isNear = (cx, cz) => near.has(chunkKey(cx, cz))
    let bound = null
    for (const [t, first, count] of this.lod.drawList(pass, isNear, view)) {
      const buf = pass === 'water' ? t.wbuf : t.buf
      if (!buf || !boxInView(planes, t.x0, -80, t.z0, t.x0 + t.size, H + 24, t.z0 + t.size)) continue
      if (buf !== bound) { this.bindPacked(loc, buf, t.x0, 0, t.z0, FAR_SCALE); bound = buf }
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4)
      this.perf.count('farTriangles', count / 3)
      this.perf.count('calls')
    }
  }

  // ---------- rendering ----------

  resize() {
    const r = this.root.getBoundingClientRect()
    // the resolution setting trades sharpness for speed
    const scale = Math.max(50, Math.min(100, Number(this.opts.renderScale) || 100)) / 100
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * scale
    this.canvas.width = Math.max(1, Math.round(r.width * dpr))
    this.canvas.height = Math.max(1, Math.round(r.height * dpr))
    this.root.classList.toggle('vv-tiny', r.width < 260 || r.height < 200)
    this.kick()
  }

  /** Points the shader at a packed mesh whose corner is at x, y, z. */
  bindPacked(loc, buf, x, y, z, scale) {
    const gl = this.gl
    gl.uniform1f(loc.uPacked, 1)
    gl.uniform4f(loc.uXform, x, y, z, scale)
    gl.disableVertexAttribArray(loc.aShade) // the shade code is aPos.w
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.vertexAttribPointer(loc.aPos, 4, gl.SHORT, false, PACKED, 0)
    gl.vertexAttribPointer(loc.aUV, 2, gl.UNSIGNED_SHORT, true, PACKED, 8)
    gl.vertexAttribPointer(loc.aLight, 2, gl.UNSIGNED_BYTE, true, PACKED, 12)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quadIdx)
  }

  /** Points the shader at a mesh of floats: things that are rebuilt every frame. */
  bindMesh(loc, buf) {
    const gl = this.gl
    gl.uniform1f(loc.uPacked, 0)
    gl.enableVertexAttribArray(loc.aShade)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, STRIDE, 0)
    gl.vertexAttribPointer(loc.aUV, 2, gl.FLOAT, false, STRIDE, 12)
    gl.vertexAttribPointer(loc.aShade, 1, gl.FLOAT, false, STRIDE, 20)
    gl.vertexAttribPointer(loc.aLight, 2, gl.FLOAT, false, STRIDE, 24)
  }

  render(R) {
    const gl = this.gl
    if (!gl || gl.isContextLost()) {
      if (!this.warnedNoGl) {
        this.warnedNoGl = true
        this.opts.log.warn(`Not drawing: ${gl ? 'the graphics context is lost' : 'there is no graphics context'}`)
        this.msg.textContent = 'The graphics stopped working. Restarting Tinkr should bring them back.'
        if (this.playing) this.end('graphics lost')
      }
      return
    }
    this.warnedNoGl = false
    const p = this.player
    const eye = this.eye()
    // real time since the last picture, so effects run at one speed on any screen
    const drawn = performance.now()
    const rdt = Math.min(0.1, (drawn - (this.lastDraw ?? drawn)) / 1000)
    this.lastDraw = drawn
    // a shake when the Warden slams the ground
    if (this.shakeT > 0) {
      this.shakeT = Math.max(0, this.shakeT - rdt)
      for (let i = 0; i < 3; i++) eye[i] += (Math.random() - 0.5) * this.shakeT * 0.5
    }
    // lightning lights up the sky for a moment
    this.lightning = Math.max(0, (this.lightning || 0) - rdt * 3)
    if (this.bolt && (this.bolt.t -= rdt) <= 0) this.bolt = null
    this.root.querySelector('.vv-flashlight').style.opacity = String(this.lightning * 0.45)
    const bar = this.root.querySelector('.vv-bossbar')
    bar.hidden = !this.warden.active
    if (this.warden.active) bar.querySelector('i').style.width = `${this.warden.hpFraction * 100}%`
    const fwd = this.forward()

    // sun, sky and fog colours for this time of day
    const phase = (this.time / DAY_LENGTH) % 1
    const ang = phase * Math.PI * 2
    const sun = Math.sin(ang)
    const sunDir = [Math.cos(ang), sun, 0.28]
    const sl = Math.hypot(...sunDir)
    for (let i = 0; i < 3; i++) sunDir[i] /= sl
    const dayT = clamp01(sun * 2.4 + 0.4)
    const dusk = Math.max(0, 1 - Math.abs(sun) * 3.5)
    let zenith = mix3([0.03, 0.05, 0.13], [0.3, 0.56, 0.9], dayT)
    let horizon = mix3([0.09, 0.12, 0.24], [0.68, 0.84, 0.95], dayT)
    horizon = mix3(horizon, [0.98, 0.56, 0.34], dusk * 0.7)
    zenith = mix3(zenith, [0.38, 0.32, 0.55], dusk * 0.35)
    let sunCol = mix3([1, 0.97, 0.85], [1, 0.6, 0.3], dusk)
    // storms grey the sky, hide the sun and pull the fog in
    const storm = this.storm || 0
    const grey = [0.42, 0.45, 0.5].map((c) => c * (0.25 + 0.75 * dayT))
    zenith = mix3(zenith, grey, storm * 0.8)
    horizon = mix3(horizon, grey, storm * 0.7)
    sunCol = sunCol.map((c) => c * (1 - storm * 0.85))
    this.isNight = dayT < 0.3
    if (this.lightning > 0) { zenith = mix3(zenith, [0.85, 0.88, 1], this.lightning * 0.6); horizon = mix3(horizon, [0.85, 0.88, 1], this.lightning * 0.6) }
    let fog = horizon
    const reach = this.lod ? this.lod.far : R // chunks to the edge of what can be seen
    let fogNear = reach * CS * 0.5 * (1 - storm * 0.45), fogFar = reach * CS * 0.95 * (1 - storm * 0.25)
    const eyeBlock = [Math.floor(eye[0]), Math.floor(eye[1]), Math.floor(eye[2])]
    const underwater = this.world.get(...eyeBlock) === WATER
    if (underwater) { fog = mix3([0.05, 0.22, 0.36], horizon, 0.2).map((c) => c * (0.4 + 0.6 * dayT)); fogNear = 0.5; fogFar = 20 }
    this.waterEl.classList.toggle('vv-on', underwater)
    // moonlit nights stay readable: about a third of daylight, tinted blue
    const day = Math.min(1.4, (0.38 + 0.62 * dayT) * (1 - storm * 0.35) + (this.lightning || 0) * 0.9)
    const skyTint = mix3([0.7, 0.8, 1.0], mix3([1, 1, 1], [1, 0.85, 0.7], dusk * 0.6), dayT)

    this.sprintFov = (this.sprintFov || 0) + ((this.sprinting && this.playing ? 1 : 0) - (this.sprintFov || 0)) * Math.min(1, rdt * 8)
    const fov = (((this.opts.fov || 75) + this.sprintFov * 12) * Math.PI) / 180
    const aspect = this.canvas.width / this.canvas.height
    const far = Math.max(reach * CS * 1.3, 260)
    const proj = perspective(fov, aspect, 0.06, far)
    const view = viewMatrix(eye, p.yaw, p.pitch)
    const mvp = mul4(proj, view)

    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clearColor(fog[0], fog[1], fog[2], 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    // sky
    if (!underwater) {
      const sp = this.skyProg
      gl.disable(gl.DEPTH_TEST)
      gl.depthMask(false)
      gl.useProgram(sp.p)
      gl.uniform3fv(sp.loc.uZenith, zenith)
      gl.uniform3fv(sp.loc.uHorizon, horizon)
      gl.uniform3fv(sp.loc.uSunDir, sunDir)
      gl.uniform3fv(sp.loc.uSunCol, sunCol)
      gl.uniform1f(sp.loc.uNight, clamp01(1 - dayT * 1.6))
      gl.uniform1f(sp.loc.uTanY, Math.tan(fov / 2))
      gl.uniform1f(sp.loc.uTanX, Math.tan(fov / 2) * aspect)
      gl.uniform1f(sp.loc.uYaw, p.yaw)
      gl.uniform1f(sp.loc.uPitch, p.pitch)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf)
      gl.enableVertexAttribArray(sp.loc.aPos)
      gl.vertexAttribPointer(sp.loc.aPos, 2, gl.FLOAT, false, 0, 0)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
      gl.disableVertexAttribArray(sp.loc.aPos)
    }

    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
    gl.enable(gl.CULL_FACE)
    gl.disable(gl.BLEND)

    const { p: prog, loc } = this.prog
    gl.useProgram(prog)
    gl.uniformMatrix4fv(loc.uMVP, false, mvp)
    gl.uniform3fv(loc.uEye, eye)
    gl.uniform1f(loc.uFogNear, fogNear)
    gl.uniform1f(loc.uFogFar, fogFar)
    gl.uniform3fv(loc.uFog, fog)
    gl.uniform1f(loc.uDay, day)
    gl.uniform3fv(loc.uSkyTint, skyTint)
    gl.uniform1f(loc.uAlpha, 1)
    gl.uniform1f(loc.uCut, 0.5)
    gl.uniform1f(loc.uTime, this.time)
    gl.uniform1f(loc.uWave, 0)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.tex)
    gl.uniform1i(loc.uTex, 0)
    for (const a of [loc.aPos, loc.aUV, loc.aShade, loc.aLight]) gl.enableVertexAttribArray(a)

    // only the chunks on screen, nearest first so the ones behind them cost less to fill in
    const visibleChunks = []
    const fullDetail = new Set() // chunks shown in full, on screen or not: no distant land there
    const maxD = (R + 0.75) * CS
    const planes = viewPlanes(mvp)
    for (const c of this.world.chunks.values()) {
      if (!c.buf && !c.wbuf) continue
      const x = c.cx * CS, z = c.cz * CS
      c.dist = Math.hypot(x + CS / 2 - eye[0], z + CS / 2 - eye[2])
      if (c.dist > maxD) continue
      fullDetail.add(c.key)
      // a little slack: grass sways past its block
      if (!boxInView(planes, x - 0.5, -0.5, z - 0.5, x + CS + 0.5, H + 0.5, z + CS + 0.5)) { this.perf.count('skipped'); continue }
      visibleChunks.push(c)
    }
    visibleChunks.sort((a, b) => a.dist - b.dist)
    // faces no light reaches are black: worth drawing nearby, or when you're down among them
    const underground = eye[1] < this.world.heightAt(Math.floor(eye[0]), Math.floor(eye[2])) - 2
    const runs = []
    for (const c of visibleChunks) {
      this.perf.count('chunks')
      this.perf.count('triangles', (c.wbuf ? c.wcount : 0) / 3)
      if (!c.buf) continue
      this.bindPacked(loc, c.buf, c.cx * CS, 0, c.cz * CS, NEAR_SCALE)
      let drawn = 0
      for (const [first, count] of visibleRuns(c.parts, eye, underground || c.dist < DARK_RANGE, runs)) {
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4)
        drawn += count
        this.perf.count('calls')
      }
      this.perf.count('triangles', drawn / 3)
      this.perf.count('culled', (c.count - drawn) / 3)
    }
    // the distant land, drawn after the chunks so what they hide costs little
    // (not under water, where nothing that far shows)
    const farView = this.lod && !underwater ? { eye, fwd, maxDist: fogFar } : null
    if (farView) this.drawFar(loc, 'opaque', fullDetail, planes, farView)

    // particles from dug blocks
    if (this.particles.length) {
      const cyw = Math.cos(p.yaw), syw = Math.sin(p.yaw), cp = Math.cos(p.pitch), sp = Math.sin(p.pitch)
      const right = [cyw, 0, -syw], up = [syw * sp, cp, cyw * sp]
      const arr = new Float32Array(this.particles.length * 6 * FLOATS)
      let n = 0
      for (const q of this.particles) {
        const [sk, bl] = this.world.lightAt(Math.floor(q.p[0]), Math.floor(q.p[1]), Math.floor(q.p[2]))
        const s = q.size
        const corners = [[-1, -1, 0, 1], [1, -1, 1, 1], [1, 1, 1, 0], [-1, 1, 0, 0]]
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const [a, b, uu, vv] = corners[k]
          arr[n++] = q.p[0] + (right[0] * a + up[0] * b) * s
          arr[n++] = q.p[1] + (right[1] * a + up[1] * b) * s
          arr[n++] = q.p[2] + (right[2] * a + up[2] * b) * s
          arr[n++] = q.tu + uu * q.du
          arr[n++] = q.tv + vv * q.dv
          arr[n++] = q.glow ? 2 : 0.9
          arr[n++] = sk
          arr[n++] = bl
        }
      }
      gl.disable(gl.CULL_FACE)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBuf)
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STREAM_DRAW)
      this.bindMesh(loc, this.dynBuf)
      gl.drawArrays(gl.TRIANGLES, 0, n / FLOATS)
    }

    // creatures and wisps
    if (this.creatures.list.length || this.wisps.list.length || this.ambient.count || this.folk.list.length || this.warden.active || this.warden.balls.length || this.crawlers.list.length || this.fishing.active || this.drops.list.length) {
      const verts = []
      this.creatures.eye = eye
      this.creatures.build(verts)
      this.crawlers.build(verts)
      this.fishing.build(verts)
      this.drops.eye = eye
      this.drops.build(verts)
      this.wisps.build(verts)
      this.ambient.build(verts)
      this.folk.build(verts)
      this.warden.build(verts)
      gl.disable(gl.CULL_FACE)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBuf)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STREAM_DRAW)
      this.bindMesh(loc, this.dynBuf)
      gl.drawArrays(gl.TRIANGLES, 0, verts.length / FLOATS)
    }

    // cracks spreading over a block being broken in Survival
    if (this.mining && this.mining.progress > 0.02) {
      const m = this.mining, t = tileUV(31), grow = 1.006
      const [sk, bl] = this.world.lightAt(...eyeBlock)
      const verts = []
      for (const f of FACES)
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const c = f.corners[k]
          verts.push(
            m.x + 0.5 + (c.p[0] - 0.5) * grow, m.y + 0.5 + (c.p[1] - 0.5) * grow, m.z + 0.5 + (c.p[2] - 0.5) * grow,
            t.u0 + c.tu * t.du, t.v0 + c.tv * t.dv, f.light, Math.max(sk, 0.5), bl,
          )
        }
      gl.disable(gl.CULL_FACE)
      gl.uniform1f(loc.uCut, Math.max(0.02, 1 - m.progress))
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBuf)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STREAM_DRAW)
      this.bindMesh(loc, this.dynBuf)
      gl.drawArrays(gl.TRIANGLES, 0, verts.length / FLOATS)
      gl.uniform1f(loc.uCut, 0.5)
    }

    // clouds, then water, both see-through
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    gl.disable(gl.CULL_FACE)
    for (const a of [loc.aPos, loc.aUV, loc.aShade, loc.aLight]) gl.disableVertexAttribArray(a)
    if (!underwater) {
      const cp = this.cloudProg
      gl.useProgram(cp.p)
      gl.uniformMatrix4fv(cp.loc.uMVP, false, mvp)
      gl.uniform3fv(cp.loc.uCenter, eye)
      gl.uniform3fv(cp.loc.uEye, eye)
      gl.uniform1f(cp.loc.uSize, far)
      gl.uniform1f(cp.loc.uFar, far)
      gl.uniform1f(cp.loc.uY, CLOUD_Y)
      gl.uniform1f(cp.loc.uTime, this.time)
      gl.uniform3fv(cp.loc.uCol, mix3(mix3([0.16, 0.18, 0.26], [1, 1, 1], dayT), [1, 0.75, 0.6], dusk * 0.5).map((c) => c * (1 - storm * 0.45)))
      gl.uniform1f(cp.loc.uCover, storm)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf)
      gl.enableVertexAttribArray(cp.loc.aPos)
      gl.vertexAttribPointer(cp.loc.aPos, 2, gl.FLOAT, false, 0, 0)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
      gl.disableVertexAttribArray(cp.loc.aPos)
    }

    gl.useProgram(prog)
    for (const a of [loc.aPos, loc.aUV, loc.aShade, loc.aLight]) gl.enableVertexAttribArray(a)
    gl.uniform1f(loc.uAlpha, 0.74)
    gl.uniform1f(loc.uWave, 1)
    // water is see-through, so it goes furthest first
    if (farView) this.drawFar(loc, 'water', fullDetail, planes, farView)
    for (let i = visibleChunks.length - 1; i >= 0; i--) { const c = visibleChunks[i]; if (c.wbuf) { this.bindPacked(loc, c.wbuf, c.cx * CS, 0, c.cz * CS, NEAR_SCALE); gl.drawElements(gl.TRIANGLES, c.wcount, gl.UNSIGNED_INT, 0); this.perf.count('calls') } }
    gl.uniform1f(loc.uWave, 0)
    gl.depthMask(true)

    // rain or snow
    if (this.weather.drops.length && !underwater) {
      const lines = this.weather.lines()
      for (const a of [loc.aPos, loc.aUV, loc.aShade, loc.aLight]) gl.disableVertexAttribArray(a)
      const lp = this.lineProg
      gl.useProgram(lp.p)
      gl.uniformMatrix4fv(lp.loc.uMVP, false, mvp)
      const lit = 0.35 + 0.65 * dayT
      if (this.weather.kind === 'snow') gl.uniform4f(lp.loc.uColor, lit, lit, lit, 0.9)
      else gl.uniform4f(lp.loc.uColor, 0.62 * lit, 0.7 * lit, 0.85 * lit, 0.5)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBuf)
      gl.bufferData(gl.ARRAY_BUFFER, lines, gl.STREAM_DRAW)
      gl.enableVertexAttribArray(lp.loc.aPos)
      gl.vertexAttribPointer(lp.loc.aPos, 3, gl.FLOAT, false, 12, 0)
      gl.drawArrays(gl.LINES, 0, lines.length / 3)
      gl.disableVertexAttribArray(lp.loc.aPos)
      gl.useProgram(prog)
      for (const a of [loc.aPos, loc.aUV, loc.aShade, loc.aLight]) gl.enableVertexAttribArray(a)
    }

    // the fishing line, from the rod's tip to the bobber
    // the rod in hand sits low on the right of the view, so its tip is found the same way: right, down, ahead
    const camR = [Math.cos(p.yaw), 0, -Math.sin(p.yaw)]
    const camU = [Math.sin(p.yaw) * Math.sin(p.pitch), Math.cos(p.pitch), Math.cos(p.yaw) * Math.sin(p.pitch)]
    const lineTip = [0, 1, 2].map((i) => eye[i] + fwd[i] * 1.0 + camR[i] * 0.78 - camU[i] * 0.32)
    const fishLine = this.fishing.line(lineTip)
    if (fishLine) {
      for (const a of [loc.aPos, loc.aUV, loc.aShade, loc.aLight]) gl.disableVertexAttribArray(a)
      const lp = this.lineProg
      gl.useProgram(lp.p)
      gl.uniformMatrix4fv(lp.loc.uMVP, false, mvp)
      const lit = 0.45 + 0.55 * dayT
      gl.uniform4f(lp.loc.uColor, 0.92 * lit, 0.92 * lit, 0.88 * lit, 0.85)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf)
      gl.bufferData(gl.ARRAY_BUFFER, fishLine, gl.DYNAMIC_DRAW)
      gl.enableVertexAttribArray(lp.loc.aPos)
      gl.vertexAttribPointer(lp.loc.aPos, 3, gl.FLOAT, false, 12, 0)
      gl.drawArrays(gl.LINES, 0, fishLine.length / 3)
      gl.disableVertexAttribArray(lp.loc.aPos)
      gl.useProgram(prog)
      for (const a of [loc.aPos, loc.aUV, loc.aShade, loc.aLight]) gl.enableVertexAttribArray(a)
    }

    // a lightning bolt: a glowing ribbon turned to face you
    if (this.bolt) {
      const t = tileUV(12)
      const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw)
      const verts = []
      const pts = this.bolt.pts
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1]
        const wa = 0.5 - (i / pts.length) * 0.25, wb = 0.5 - ((i + 1) / pts.length) * 0.25
        const quad = [
          [a[0] - rx * wa, a[1], a[2] - rz * wa], [a[0] + rx * wa, a[1], a[2] + rz * wa],
          [b[0] + rx * wb, b[1], b[2] + rz * wb], [b[0] - rx * wb, b[1], b[2] - rz * wb],
        ]
        for (const k of [0, 1, 2, 0, 2, 3]) verts.push(...quad[k], t.u0 + t.du / 2, t.v0 + t.dv / 2, 2.6, 1, 0)
      }
      gl.disable(gl.CULL_FACE)
      gl.uniform1f(loc.uAlpha, 1)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBuf)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STREAM_DRAW)
      this.bindMesh(loc, this.dynBuf)
      gl.drawArrays(gl.TRIANGLES, 0, verts.length / FLOATS)
    }

    // outline the block being aimed at
    const hit = this.playing && !this.paletteOpen ? this.raycast() : null
    this.showSignText(hit)
    if (hit) {
      const isP = plant(hit.id)
      const e = 0.004, i0 = isP ? 0.2 : 0, i1 = isP ? 0.8 : 1, top = isP ? 0.8 : 1
      const x0 = hit.x + i0 - e, y0 = hit.y - e, z0 = hit.z + i0 - e, x1 = hit.x + i1 + e, y1 = hit.y + top + e, z1 = hit.z + i1 + e
      const v = [
        x0, y0, z0, x1, y0, z0, x1, y0, z0, x1, y0, z1, x1, y0, z1, x0, y0, z1, x0, y0, z1, x0, y0, z0,
        x0, y1, z0, x1, y1, z0, x1, y1, z0, x1, y1, z1, x1, y1, z1, x0, y1, z1, x0, y1, z1, x0, y1, z0,
        x0, y0, z0, x0, y1, z0, x1, y0, z0, x1, y1, z0, x1, y0, z1, x1, y1, z1, x0, y0, z1, x0, y1, z1,
      ]
      for (const a of [loc.aPos, loc.aUV, loc.aShade, loc.aLight]) gl.disableVertexAttribArray(a)
      const lp = this.lineProg
      gl.useProgram(lp.p)
      gl.uniformMatrix4fv(lp.loc.uMVP, false, mvp)
      gl.uniform4f(lp.loc.uColor, 0.02, 0.02, 0.05, 0.55)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW)
      gl.enableVertexAttribArray(lp.loc.aPos)
      gl.vertexAttribPointer(lp.loc.aPos, 3, gl.FLOAT, false, 12, 0)
      gl.drawArrays(gl.LINES, 0, 24)
      gl.disableVertexAttribArray(lp.loc.aPos)
      gl.useProgram(prog)
      for (const a of [loc.aPos, loc.aUV, loc.aShade, loc.aLight]) gl.enableVertexAttribArray(a)
    }
    gl.disable(gl.BLEND)

    // the block in hand
    if (this.playing) this.renderHand(proj, loc, eyeBlock)
    for (const a of [loc.aPos, loc.aUV, loc.aShade, loc.aLight]) gl.disableVertexAttribArray(a)

    const pp = p.pos
    const clock = Math.floor(((phase + 0.25) % 1) * 24)
    this.clockHour = clock
    this.windText = storm < 0.25 ? 'Fair' : this.weather.kind === 'snow' ? 'Snow' : this.weather.kind === 'rain' ? 'Rain' : 'Overcast'
    const biome = BIOME_NAMES[this.world.biomeAt(Math.floor(pp[0]), Math.floor(pp[2]))]
    const sky = storm < 0.25 ? '' : this.weather.kind === 'snow' ? ' · snowing' : this.weather.kind === 'rain' ? ' · raining' : ' · overcast'
    this.info.textContent = `${biome}${sky} · ${String(clock).padStart(2, '0')}:00${this.survival.on && this.survival.charmed('compass') ? ` · facing ${FACING_NAMES[facingFromYaw(p.yaw)]}` : ''}${this.room ? ` · ${this.room.label}` : ''}${this.survival.rested > 0 ? ' · rested' : ''}${p.fly ? ' · flying' : ''}` + (this.opts.showDebug ? ` · ${Math.floor(pp[0])}, ${Math.floor(pp[1])}, ${Math.floor(pp[2])} · ${this.fps} fps` : '')
  }

  renderHand(proj, loc, eyeBlock) {
    const gl = this.gl
    const id = this.selectedId()
    // the rod while fishing; in Survival the pick while digging, and your blade (or pick) when the slot is empty
    if (id === AIR) return
    const B0 = BLOCKS[id]
    const B = B0.item ? { plant: true, tiles: B0.tiles, glow: B0.glow } : B0
    const [sk, bl0] = this.world.lightAt(...eyeBlock)
    // What you hold is lit like a glowing block (shade above 1.5 is flat light, the shader's "glowing" path),
    // so it never goes near-black at night or in a cave. A little of the surroundings still shows through.
    const amb = 0.72 + 0.28 * Math.max(sk, bl0)
    const lit = (face) => (B.glow ? 2 : 1 + Math.max(0.55, amb * face))
    const arr = []
    if (B.plant) {
      const t = tileUV(B.tiles[0])
      const c = [[-0.5, -0.5, 0, 1], [0.5, -0.5, 1, 1], [0.5, 0.5, 1, 0], [-0.5, 0.5, 0, 0]]
      for (const k of [0, 1, 2, 0, 2, 3]) arr.push(c[k][0], c[k][1], 0, t.u0 + c[k][2] * t.du, t.v0 + c[k][3] * t.dv, lit(1), sk, bl0)
    } else if (shapeOf(id)) {
      // a slab, stair, post, pane, door or ladder: the boxes it is made of, centred in the hand, with the
      // picture laid on by position so it keeps its pixel size (the same as when it is placed)
      const boxes = boxesFor(shapeOf(id), 0, 0)
      const lo = [1, 1, 1], hi = [0, 0, 0]
      for (const b of boxes) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], b[i]); hi[i] = Math.max(hi[i], b[i + 3]) }
      const mid = lo.map((v, i) => (v + hi[i]) / 2)
      for (const b of boxes) {
        for (const f of FACES) {
          const a = f.n[0] ? 0 : f.n[1] ? 1 : 2
          const t = tileUV(B.tiles[f.slot])
          for (const k of [0, 1, 2, 0, 2, 3]) {
            const c = f.corners[k].p
            const q = [c[0] ? b[3] : b[0], c[1] ? b[4] : b[1], c[2] ? b[5] : b[2]]
            arr.push(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2],
              t.u0 + (a === 0 ? q[2] : q[0]) * t.du, t.v0 + (a === 1 ? q[2] : 1 - q[1]) * t.dv, lit(f.light), sk, bl0)
          }
        }
      }
    } else {
      for (const f of FACES) {
        const t = tileUV(B.tiles[f.slot])
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const c = f.corners[k]
          arr.push(c.p[0] - 0.5, c.p[1] - 0.5, c.p[2] - 0.5, t.u0 + c.tu * t.du, t.v0 + c.tv * t.dv, lit(f.light), sk, bl0)
        }
      }
    }
    // Fit the hand to the view: a tool is a flat square seen at an angle, so keep its whole diagonal inside the
    // screen whatever the panel's shape (a tall narrow panel has little width, a wide short one little height).
    const halfH = Math.tan((((this.opts.fov || 75) * Math.PI) / 180) / 2)
    const halfW = halfH * (this.canvas.width / this.canvas.height)
    const size = B.plant ? 0.4 : 0.2
    // The hand is placed from the tool's numbers whatever is held, so it is in the same spot with a block too.
    const toolSize = 0.4
    // Where the fist is on screen: low and to the right. The fist stays here; a tool is slid along its own handle
    // so the hand grips it low and most of the tool stands up out of the fist (less stick below the hand).
    const ax = Math.min(0.38, halfW - (toolSize + 0.05)) + 0.08 // a flatter tool reaches about its own size right of the grip: keep its head on screen
    const ay = -Math.min(0.5, halfH - toolSize * 0.55 - 0.1) - 0.1
    const bobX = Math.cos(this.walk) * 0.025, bobY = -Math.abs(Math.sin(this.walk)) * 0.035
    const s = this.swing
    const slide = 0.27 // how far along the handle the fist grips, in sprite units
    const origin = translate(ax + bobX, ay + bobY - s * 0.07, -1.0 + s * 0.08)
    const model = B.plant
      ? mulAll(origin, rotX(-s * 0.9), rotY(-0.3), rotZ(0.4), scale(size), translate(slide, slide, 0)) // lay a tool by turning it about the fist
      : mulAll(origin, rotX(-s * 0.9), translate(-0.02, 0.19, 0), rotY(0.78), rotX(0.12), scale(size)) // a block sits on top of the fist
    // The hand: a fist gripping the handle and a sleeved forearm that comes in from the bottom right, close to
    // you. Two small boxes with the pixel-art textures from Pixel Studio ("VV hand"), tilted in 3D so you see
    // their top and side. They are lit from the top left on their real orientation, and swing with the item.
    // The fist sits on the middle of the handle line (pixel 4, 11 of the tool sprite, which every tool shares) and
    // in the sprite's own plane, so the shaft goes through the hand and comes out on both sides.
    const grip = [0, 0, 0]
    const hd = norm3([0.7, -0.62, 0.25]) // from the fist toward the elbow: down, right and toward you
    const hs = norm3(cross3([0, 1, 0], hd)) // the arm's sideways axis
    const hv = norm3(cross3(hd, hs)) // and its third axis
    const toLight = norm3([-0.4, 0.8, 0.45])
    const hand = []
    const addLimb = (center, w, len, tile, vFrom = 0, vTo = 1) => {
      const t = tileUV(tile)
      for (const f of FACES) {
        const n = [0, 1, 2].map((i) => hs[i] * f.n[0] + hd[i] * f.n[1] + hv[i] * f.n[2])
        const lightN = Math.max(0, n[0] * toLight[0] + n[1] * toLight[1] + n[2] * toLight[2])
        const shade = 1 + Math.max(0.55, amb * (0.62 + 0.38 * lightN))
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const c = f.corners[k]
          const a = (c.p[0] - 0.5) * w, b = (c.p[1] - 0.5) * len, d = (c.p[2] - 0.5) * w
          hand.push(
            center[0] + hs[0] * a + hd[0] * b + hv[0] * d, center[1] + hs[1] * a + hd[1] * b + hv[1] * d, center[2] + hs[2] * a + hd[2] * b + hv[2] * d,
            t.u0 + c.tu * t.du, t.v0 + (vFrom + c.tv * (vTo - vFrom)) * t.dv, shade, sk, bl0,
          )
        }
      }
    }
    // The hand is one size and in one place whatever is held (only the item changes), so it looks the same with a
    // tool or a block. The sleeve comes in two pieces: the short one with its cuff by the fist, then a plain blue one
    // that carries on past the edge of the screen, so the arm never ends in mid-air.
    const hk = 0.4 / 0.6
    const fistSize = 0.18 * hk, armLen = 0.55 * hk, armW = 0.15 * hk, armTail = 1.4 * hk
    addLimb(grip, fistSize, fistSize, HAND_TILES.fist)
    const armAt = fistSize / 2 + armLen / 2 - 0.01
    addLimb([grip[0] + hd[0] * armAt, grip[1] + hd[1] * armAt, grip[2] + hd[2] * armAt], armW, armLen, HAND_TILES.sleeve)
    const tailAt = fistSize / 2 + armLen + armTail / 2 - 0.02
    addLimb([grip[0] + hd[0] * tailAt, grip[1] + hd[1] * tailAt, grip[2] + hd[2] * tailAt], armW, armTail, HAND_TILES.sleeve, 0, 0.7)

    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.disable(gl.CULL_FACE)
    gl.uniform3f(loc.uEye, 0, 0, 0)
    gl.uniform1f(loc.uFogNear, 1000)
    gl.uniform1f(loc.uFogFar, 1001)
    gl.uniform1f(loc.uAlpha, 1)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBuf)
    // the same turn as the item, so the fist stays on its handle
    const handModel = mulAll(origin, rotX(-s * 0.9), rotY(-0.3))
    for (const [m, verts] of [[model, arr], [handModel, hand]]) {
      gl.uniformMatrix4fv(loc.uMVP, false, mul4(proj, m))
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STREAM_DRAW)
      this.bindMesh(loc, this.dynBuf)
      gl.drawArrays(gl.TRIANGLES, 0, verts.length / FLOATS)
    }
  }

  // ---------- loop ----------

  setVisible(v) {
    this.tinkrVisible = v
    this.applyVisible()
  }

  applyVisible() {
    // Draw when either Tinkr or the browser says the panel is showing and it has a size.
    const r = this.root.getBoundingClientRect()
    const v = (this.tinkrVisible || this.onScreen) && r.width > 0 && r.height > 0
    if (v === this.visible) return
    this.visible = v
    if (!v) {
      if (this.playing) this.end('panel hidden')
      if (this.raf) cancelAnimationFrame(this.raf)
      this.raf = 0
    } else this.kick()
  }

  kick() {
    if (this.visible && !this.raf && !this.disposed) {
      this.last = performance.now()
      this.raf = requestAnimationFrame(this.frame)
    }
  }

  frame(now) {
    this.raf = 0
    if (!this.visible || this.disposed) return
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000))
    this.last = now
    // How long a frame is on this screen (about 16.7 ms at 60 Hz, 6.9 at 144), smoothed. Background
    // work (making land and shapes) is sized to it, so a fast screen isn't held back by a fixed budget.
    if (dt > 0.002 && dt < 0.04) this.frameMs = this.frameMs ? this.frameMs * 0.9 + dt * 100 : dt * 1000
    this.raf = requestAnimationFrame(this.frame)
    // Idle behind the start card: keep loading the world but draw only a few times a second.
    if (!this.playing && now - this.lastRender < 150) {
      this.manageChunks()
      return
    }
    this.fpsAcc += now - this.lastRender
    this.fpsFrames++
    if (this.fpsAcc > 500) { this.fps = Math.round((this.fpsFrames * 1000) / this.fpsAcc); this.fpsAcc = 0; this.fpsFrames = 0 }
    this.lastRender = now
    const began = performance.now()
    try {
      const R = this.manageChunks()
      this.unstick()
      if (this.playing) { this.tickContainers(dt); this.tickSmoke(dt); this.tickHome(dt) }
      if (this.playing && !this.paletteOpen) {
        this.time += dt
        const simStart = performance.now()
        this.update(dt)
        const eye = this.eye()
        this.creatures.update(dt, eye, (Math.min(R, 8) + 1) * CS) // they stay close however far you can see
        const biome = this.world.biomeAt(Math.floor(eye[0]), Math.floor(eye[2]))
        this.storm = this.weather.update(dt, this.world, eye, biome)
        const sheltered = this.weather.columnTop(this.world, Math.floor(eye[0]), Math.floor(eye[2])) > eye[1]
        this.sfx.setRain(this.weather.kind === 'rain' ? this.weather.amount * (sheltered ? 0.35 : 1) : 0)
        this.sfx.tickMusic(dt, this.opts.music !== false, this.isNight)
        this.wisps.update(dt, { eye, active: this.survival.on && this.night && !this.sleeping, hurt: (n, from) => this.hurtBy(n, from, 7, 'Struck down by a shade wisp') })
        this.crawlers.update(dt, { eye, feet: this.player.pos, night: this.night, active: this.survival.on && !this.sleeping && !this.dead, nests: this.nestsNear(eye), hurt: (n, from, push) => this.hurtBy(n, from, push, 'Brought down by a gloomcrawler') })
        // items on the ground: walk over them to pick them up
        const picked = this.drops.update(dt, {
          feet: this.player.pos, canTake: this.survival.on && !this.dead,
          hasRoom: (id) => this.survival.hasRoom(id),
          take: (id, n, wear, extra) => (toolOf(id) ? (this.survival.add(id, wear, extra) ? 1 : 0) : this.survival.addN(id, n)),
        })
        if (this.deathPos && !this.drops.list.some((d) => Math.hypot(d.pos[0] - this.deathPos[0], d.pos[2] - this.deathPos[2]) < 8)) { this.deathPos = null; this.map.mark = null }
        if (picked) {
          this.drawHotbar()
          if (this.inv.open) this.inv.render()
          const now = performance.now()
          if (now - (this.lastPickup || 0) > 70) { this.lastPickup = now; this.sfx.play('pickup') }
        }
        this.tickFishing(dt, eye)
        this.tickPet(dt)
        this.tickCooking(dt)
        this.watchGoals(dt, eye, biome)
        if (biome === BLOSSOMS) this.petals(dt, eye)
        this.ambient.update(dt, eye, { day: !this.night, biome })
        // the Valley folk and the Ember Warden
        const sites = this.world.sitesNear(eye[0], eye[2], 90)
        this.folk.update(dt, { eye, night: this.night, sites })
        if (sites.some((s) => s.kind === 'village' && Math.hypot(s.x - eye[0], s.z - eye[2]) < 26)) this.journal.add('village')
        const hello = this.folk.greeter(eye)
        if (hello) { this.flash(`${hello.name}: "Good day to you!"`); this.sfx.play('talk', 0.8 + (hello.name.length % 5) * 0.08) }
        const ev = this.warden.update(dt, {
          eye, feet: this.player.pos, onGround: this.player.onGround, survival: this.survival.on, sites,
          hurt: (n, from, push) => this.hurtBy(n, from, push, 'Burned by the Ember Warden'),
          shake: (s) => { this.shakeT = Math.max(this.shakeT || 0, s) },
          reward: (site, pos) => this.wardenReward(site, pos),
          burst: (x, y, z, id) => this.burstParticles(x, y, z, id),
        })
        if (ev === 'woke') this.flash('The Ember Warden wakes! Watch for its warnings')
        if (ev === 'phase2') this.flash('The Warden blazes with fury!')
        if (ev === 'calmed') this.flash('The Warden settles back to sleep')
        this.sfx.tickBoss(dt, this.warden.active, this.warden.boss?.phase)
        this.thunder(dt, eye)
        this.saplingWait = (this.saplingWait || 0) - dt
        if (this.saplingWait <= 0) { this.saplingWait = 2; this.growSaplings() }
        // crickets in the green lands at night
        if (this.night && [FOREST, MEADOW, BLOSSOMS, MIRE, GLOWCAP].includes(biome) && !sheltered) {
          this.cricketWait = (this.cricketWait || 0) - dt
          if (this.cricketWait <= 0) { this.cricketWait = 0.5 + Math.random() * 1.8; this.sfx.play('cricket', 1, 0.4 + Math.random() * 0.6) }
        }
        if (this.perf.on) this.perf.parts.game = performance.now() - simStart
      } else { this.sfx.setRain(0); this.sfx.tickBoss(dt, false) }
      this.swing = Math.max(0, this.swing - dt * 5)
      this.updateParticles(dt)
      this.perf.time('map', () => this.map.tick(dt, this.world, this.player, this.creatures, this.wisps, this.crawlers, this.home))
      this.perf.time('draw', () => this.render(R))
      this.perf.end(began)
      this.drawPerf(R)
    } catch (err) {
      this.opts.log.error(err)
      cancelAnimationFrame(this.raf)
      this.raf = 0
      this.msg.textContent = 'Something went wrong: ' + (err?.message || err)
      this.end('error')
    }
  }

  /** F3: the performance readout. */
  togglePerf() {
    this.perf.on = !this.perf.on
    this.perf.reset()
    this.perf.shown = 0
    this.perfEl.hidden = !this.perf.on
    this.perfEl.textContent = this.perf.on ? 'Measuring…' : ''
  }

  drawPerf(R) {
    if (!this.perf.on || performance.now() - this.perf.shown < 500) return
    this.perf.shown = performance.now()
    let memory = 0
    for (const c of this.world.chunks.values()) memory += ((c.buf ? c.count : 0) + (c.wbuf ? c.wcount : 0)) / 6 * 4 * PACKED
    const far = this.lod?.usage()
    this.perfEl.textContent = this.perf.report([
      far ? `distant land to ${this.lod.far} chunks · ${far.tiles} tiles · ${Math.round(this.perf.stats()?.counts.farTriangles || 0).toLocaleString('en-US')} triangles drawn · ${(far.bytes / 1048576).toFixed(1)} MB` : 'distant land off',
      `view distance ${R} · ${this.world.chunks.size} chunks loaded, ${this.waiting || 0} waiting for a mesh · ${(memory / 1048576).toFixed(1)} MB of shapes`,
      `picture ${this.canvas.width}×${this.canvas.height} · ${this.graphicsName()}`,
      'F3 closes this',
    ])
  }

  /** Which graphics chip is drawing. A "software" one here would explain a low frame rate by itself. */
  graphicsName() {
    const gl = this.gl
    if (!gl) return 'no graphics'
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  }

  dispose() {
    this.inv.hide() // hand back the crafting grid and the cursor before saving
    this.save()
    this.disposed = true
    if (this.raf) cancelAnimationFrame(this.raf)
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    clearInterval(this.saveTimer)
    clearTimeout(this.lostTimer)
    this.ro.disconnect()
    this.io.disconnect()
    for (const d of this.disposers) d()
    if (this.gl) this.dropAllChunks()
    this.gl?.getExtension('WEBGL_lose_context')?.loseContext()
    this.sfx.dispose()
    this.map.dispose()
    this.journal.dispose()
    this.root.remove()
  }
}
