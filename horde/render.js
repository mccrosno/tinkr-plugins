// Horde: the renderer. Everything that costs real time to paint (bodies, glows, gems) is drawn ONCE into small
// offscreen canvases; each frame then only stamps those with drawImage, which is what lets hundreds of enemies
// look lit and rounded without slowing down. Nothing here allocates inside the per-frame loops.
import { fmtTime, ARENA, WALL } from './game.js'
import { groundTile, buildScenery, buildPaths } from './scenery.js'
import { RELICS } from './relics.js'
import { enemySprite, heroSprite, hasArt, artSprite, ART_UNIT } from './creatures.js'
import { ER, PCOL, WEAPONS, PASSIVES, MAX_W, MAX_P, HEROES, COL, isBoss } from './data.js'

const TAU = Math.PI * 2
const SS = 3 // sprite pixels per world unit
const GC = 4 // the ground is baked into GC x GC chunks
const FLAP = [3, 9, 2.2, 3, 16, 3, 8, 2, 2.5, 2.5, 10, 2.5, 2, 3, 2.5] // animation speed per creature kind (frames per second)

function mk(w, h) {
  const c = document.createElement('canvas')
  c.width = Math.max(2, Math.ceil(w)); c.height = Math.max(2, Math.ceil(h))
  return c
}
function rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
/** Lighten (k>0) or darken (k<0) a #rrggbb colour. */
function shade(hex, k, a = 1) {
  const [r, g, b] = rgb(hex), t = k > 0 ? 255 : 0, f = Math.abs(k)
  return `rgba(${Math.round(r + (t - r) * f)},${Math.round(g + (t - g) * f)},${Math.round(b + (t - b) * f)},${a})`
}
function glowSprite(hex, rUnits, alpha = 1) {
  const s = Math.ceil(rUnits * 2 * SS), c = mk(s, s), g = c.getContext('2d')
  const [r, gr, b] = rgb(hex)
  const gd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  gd.addColorStop(0, `rgba(${r},${gr},${b},${alpha})`)
  gd.addColorStop(0.35, `rgba(${r},${gr},${b},${alpha * 0.4})`)
  gd.addColorStop(1, `rgba(${r},${gr},${b},0)`)
  g.fillStyle = gd; g.fillRect(0, 0, s, s)
  return c
}

/** An art sprite on a soft glow of its own colour, drawn at the given scale, tinted by hue-rotating from a base hue. */
function propSprite(name, frame, glowHex, side, unitsPerPx, filter = '', glowAlpha = 0.5) {
  const sp = artSprite(name, frame), s = side * SS, c = mk(s, s), g = c.getContext('2d')
  const [r, gr, b] = rgb(glowHex)
  const gd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  gd.addColorStop(0, `rgba(${r},${gr},${b},${glowAlpha})`); gd.addColorStop(1, `rgba(${r},${gr},${b},0)`)
  g.fillStyle = gd; g.fillRect(0, 0, s, s)
  const w = sp.side * unitsPerPx * SS
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
  if (filter) g.filter = filter
  g.drawImage(sp, (s - w) / 2, (s - w) / 2, w, w)
  g.filter = 'none'
  c.u = side
  return c
}
// Hue of the base art (the teal Flame ramp) is about 172 degrees; the three soul colours are green, gold and pink.
const SOUL_FILTER = ['hue-rotate(-22deg)', 'hue-rotate(-130deg) saturate(1.2)', 'hue-rotate(128deg)']
const GOLD_FILTER = 'sepia(0.85) saturate(2.4) brightness(1.15)'

function gemSprite(hex) {
  const s = 26 * SS, c = mk(s, s), g = c.getContext('2d')
  g.scale(SS, SS); g.translate(13, 13)
  const gd = g.createRadialGradient(0, 0, 0, 0, 0, 13)
  const [r, gr, b] = rgb(hex)
  gd.addColorStop(0, `rgba(${r},${gr},${b},0.55)`); gd.addColorStop(1, `rgba(${r},${gr},${b},0)`)
  g.fillStyle = gd; g.fillRect(-13, -13, 26, 26)
  // a soul: a small teardrop of light with a wisp of tail
  g.beginPath(); g.moveTo(0, -6.4); g.bezierCurveTo(1.2, -3.4, 4, -1.4, 3.4, 1.6); g.bezierCurveTo(3, 4.2, -3, 4.2, -3.4, 1.6); g.bezierCurveTo(-4, -1.4, -1.2, -3.4, 0, -6.4); g.closePath()
  const sg = g.createLinearGradient(0, -6, 0, 4.5); sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.5, shade(hex, 0.25)); sg.addColorStop(1, hex)
  g.fillStyle = sg; g.fill(); g.lineWidth = 0.8; g.strokeStyle = shade(hex, -0.55); g.stroke()
  g.fillStyle = 'rgba(20,30,40,0.75)'; g.beginPath(); g.ellipse(-1.1, 0.6, 0.6, 0.85, 0, 0, TAU); g.ellipse(1.1, 0.6, 0.6, 0.85, 0, 0, TAU); g.fill()
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(-0.9, -2.6, 0.7, 1.4, 0.4, 0, TAU); g.fill()
  c.u = 26
  return c
}

function iconSprite(kind) {
  const s = 26 * SS, c = mk(s, s), g = c.getContext('2d')
  g.scale(SS, SS); g.translate(13, 13)
  const hex = kind === 'heart' ? COL.heart : COL.vac
  const [r, gr, b] = rgb(hex)
  const gd = g.createRadialGradient(0, 0, 0, 0, 0, 13)
  gd.addColorStop(0, `rgba(${r},${gr},${b},0.5)`); gd.addColorStop(1, `rgba(${r},${gr},${b},0)`)
  g.fillStyle = gd; g.fillRect(-13, -13, 26, 26)
  g.lineWidth = 1; g.strokeStyle = '#1a0a14'
  if (kind === 'heart') {
    g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-8, -1, -5, -7, 0, -3); g.bezierCurveTo(5, -7, 8, -1, 0, 5)
    g.fillStyle = hex; g.fill(); g.stroke()
  } else {
    g.beginPath(); g.arc(0, 0, 5.2, 0, TAU); g.fillStyle = shade(hex, -0.2, 0.9); g.fill(); g.stroke()
    g.strokeStyle = '#effcff'; g.lineWidth = 1.2
    g.beginPath(); g.arc(0, 0, 2.2, 0, TAU); g.stroke()
  }
  c.u = 26
  return c
}

function chestSprite(boss) {
  const s = 40 * SS, c = mk(s, s), g = c.getContext('2d')
  g.scale(SS, SS); g.translate(20, 20)
  const [r, gr, b] = rgb(COL.chest)
  const gd = g.createRadialGradient(0, 0, 0, 0, 0, 20)
  gd.addColorStop(0, `rgba(${r},${gr},${b},${boss ? 0.7 : 0.5})`); gd.addColorStop(1, `rgba(${r},${gr},${b},0)`)
  g.fillStyle = gd; g.fillRect(-20, -20, 40, 40)
  g.lineJoin = 'round'; g.lineWidth = 1.3; g.strokeStyle = '#2b1904'
  g.fillStyle = '#b8801c'; g.beginPath(); g.roundRect(-9, -1, 18, 9, 1.2); g.fill(); g.stroke()
  g.fillStyle = '#f2b830'; g.beginPath(); g.moveTo(-10.5, -1); g.lineTo(0, -9.5); g.lineTo(10.5, -1); g.closePath(); g.fill(); g.stroke()
  g.strokeStyle = '#2b1904'; g.lineWidth = 1.2; g.fillStyle = '#fff2b0'
  g.beginPath(); g.moveTo(0, 0.2); g.lineTo(0, 6.4); g.moveTo(-2.6, 2.4); g.lineTo(2.6, 2.4); g.stroke()
  g.fillStyle = '#fff2b0'; g.beginPath(); g.arc(0, -4.4, 1.4, 0, TAU); g.fill()
  c.u = 40
  return c
}

function dotSprite(hex) {
  const s = 16 * SS, c = mk(s, s), g = c.getContext('2d')
  const [r, gr, b] = rgb(hex)
  const gd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  gd.addColorStop(0, '#ffffff'); gd.addColorStop(0.18, `rgba(${r},${gr},${b},0.95)`); gd.addColorStop(1, `rgba(${r},${gr},${b},0)`)
  g.fillStyle = gd; g.fillRect(0, 0, s, s)
  c.u = 16
  return c
}

function bladeSprite(hex) {
  const s = 32 * SS, c = mk(s, s), g = c.getContext('2d')
  g.scale(SS, SS); g.translate(16, 16)
  const [r, gr, b] = rgb(hex)
  const gd = g.createRadialGradient(0, 0, 0, 0, 0, 16)
  gd.addColorStop(0, `rgba(${r},${gr},${b},0.6)`); gd.addColorStop(1, `rgba(${r},${gr},${b},0)`)
  g.fillStyle = gd; g.fillRect(-16, -16, 32, 32)
  g.beginPath(); g.moveTo(-3.6, 1); g.lineTo(3.6, 1); g.lineTo(2.6, 6.2); g.lineTo(-2.6, 6.2); g.closePath()
  g.fillStyle = '#6a5a3a'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#1a1208'; g.stroke()
  g.beginPath(); g.moveTo(0, -9); g.bezierCurveTo(1.5, -5, 5, -3, 4, 0.5); g.bezierCurveTo(3, 2.6, -3, 2.6, -4, 0.5); g.bezierCurveTo(-5, -3, -1.5, -5, 0, -9); g.closePath()
  g.fillStyle = shade(hex, 0.4); g.fill(); g.lineWidth = 1; g.strokeStyle = shade(hex, -0.3); g.stroke()
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -5); g.bezierCurveTo(1.6, -2.5, 1.6, 0, 0, 0.9); g.bezierCurveTo(-1.6, 0, -1.6, -2.5, 0, -5); g.fill()
  c.u = 32
  return c
}

function glaiveSprite(hex) {
  const s = 40 * SS, c = mk(s, s), g = c.getContext('2d')
  g.scale(SS, SS); g.translate(20, 20)
  const [r, gr, b] = rgb(hex)
  const gd = g.createRadialGradient(0, 0, 0, 0, 0, 20)
  gd.addColorStop(0, `rgba(${r},${gr},${b},0.4)`); gd.addColorStop(1, `rgba(${r},${gr},${b},0)`)
  g.fillStyle = gd; g.fillRect(-20, -20, 40, 40)
  g.beginPath(); g.arc(0, 0, 14, -Math.PI * 0.85, Math.PI * 0.85); g.arc(-5, 0, 11.5, Math.PI * 0.8, -Math.PI * 0.8, true); g.closePath()
  g.fillStyle = '#eefcff'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = shade(hex, -0.35); g.stroke()
  c.u = 40
  return c
}

export class Renderer {
  constructor() {
    this.dpr = 1
    this.opts = { glow: true, shake: true }
    this.theme = { text: '#e8edf5', muted: '#8d99ad', accent: '#6ff2de' }
    this.W = 360; this.H = 480
    this.paths = {}
    this.heroSpr = {}
    this.face = 1
    this.build()
  }

  /** Everything that is cut from the Pixel Studio art. Runs once at start and again when the art has finished loading. */
  buildSprites() {
    this.heroSpr = {}
    // spr[kind][frame * 2 + dir]: two animation frames, each facing right (0) or left (1); sprF is the white hit-flash set
    this.spr = []; this.sprF = []
    for (let k = 0; k < ER.length; k++) { // every kind, including the archer, hound, necromancer, knight and the two later bosses
      const a = [], f = []
      for (let fr = 0; fr < 2; fr++) for (let d = 0; d < 2; d++) { a.push(enemySprite(k, fr, d, false)); f.push(enemySprite(k, fr, d, true)) }
      this.spr.push(a); this.sprF.push(f)
    }
    this.soulArt = hasArt('soul')
    this.gem = this.soulArt ? COL.gem.map((h, k) => propSprite('soul', 0, h, 40, ART_UNIT, SOUL_FILTER[k], 0.55)) : [gemSprite(COL.gem[0]), gemSprite(COL.gem[1]), gemSprite(COL.gem[2])]
    this.heart = iconSprite('heart'); this.vac = iconSprite('vac')
    this.chestArt = hasArt('reliquary')
    this.chest = this.chestArt ? [propSprite('reliquary', 0, COL.chest, 56, ART_UNIT, '', 0.5), propSprite('reliquary', 0, COL.chest, 56, ART_UNIT, '', 0.8)] : [chestSprite(false), chestSprite(true)]
    this.bladeArt = hasArt('thurible'); this.bladeSz = this.bladeArt ? 30 : 24
    this.blade = this.bladeArt ? propSprite('thurible', 0, '#8fe9ff', 40, ART_UNIT, '', 0.55) : bladeSprite('#8fe9ff')
    this.blade2 = this.bladeArt ? propSprite('thurible', 0, '#ffd86b', 40, ART_UNIT, 'hue-rotate(-130deg) saturate(1.2)', 0.55) : bladeSprite('#ffd86b')
    this.glaive = hasArt('sickle') ? propSprite('sickle', 0, '#8fe9ff', 40, ART_UNIT, '', 0.3) : glaiveSprite('#8fe9ff')
    this.glaiveE = hasArt('sickle') ? propSprite('sickle', 0, '#ffd86b', 40, ART_UNIT, GOLD_FILTER, 0.45) : glaiveSprite('#ffd86b')
  }

  build() {
    this.buildSprites()
    this.bolt = glowSprite('#bfe9ff', 9, 0.9)
    this.bullet = glowSprite('#ff7a5c', 8, 0.95)
    this.light = glowSprite('#9fd8ff', 130, 0.2)
    this.auraE = glowSprite('#ffcf5a', 36, 0.55)
    this.auraB = glowSprite('#ff4a6e', 80, 0.45)
    this.fuse = glowSprite('#ff3b3b', 30, 0.8)
    this.floor = groundTile()
    this.scene = buildScenery()
    this.paths2 = buildPaths()
    this.chunks = new Array(GC * GC).fill(null); this.bakeNext = 0 // the baked ground (see groundChunk)
    this.candleGlow = glowSprite('#ff9a40', 34, 0.55)
    this.dots = PCOL.map((h) => glowSprite(h, 6, 1)) // one soft glow per particle colour (sparks, fireflies, meteors)
    this.fog = glowSprite('#9db4c8', 160, 0.5)
    this.rune = glowSprite('#5fe9d0', 120, 0.5)
    this.motes = []
    for (let k = 0; k < 40; k++) this.motes.push({ a: Math.random(), b: Math.random(), c: Math.random(), s: 0.5 + Math.random() })
  }

  heroSpriteFor(id, hex, frame) { const k = id + frame; return this.heroSpr[k] || (this.heroSpr[k] = heroSprite(id, hex, frame)) }

  resize(canvas, W, H, dpr) {
    this.canvas = canvas; this.W = W; this.H = H; this.dpr = dpr
    const cw = canvas.width, ch = canvas.height
    this.vig = mk(Math.max(2, W / 2), Math.max(2, H / 2))
    const vg = this.vig.getContext('2d')
    const gd = vg.createRadialGradient(this.vig.width / 2, this.vig.height / 2, Math.min(W, H) * 0.12, this.vig.width / 2, this.vig.height / 2, Math.hypot(this.vig.width, this.vig.height) / 2)
    gd.addColorStop(0, 'rgba(2,6,4,0)'); gd.addColorStop(1, 'rgba(2,6,4,0.8)')
    vg.fillStyle = gd; vg.fillRect(0, 0, this.vig.width, this.vig.height)
    this.b1 = mk(cw / 4, ch / 4); this.b1g = this.b1.getContext('2d')
    this.b2 = mk(cw / 8, ch / 8); this.b2g = this.b2.getContext('2d')
  }

  pathFor(id, d) { return this.paths[id] || (this.paths[id] = new Path2D(d)) }

  // ---- The frame ----------------------------------------------------------------------------------------------------
  draw(ctx, G, time) {
    if (!this.canvas) return // no size yet: the panel has not been measured
    const W = this.W, H = this.H, dpr = this.dpr, sc = G.scale
    const camX = G.camX(), camY = G.camY()
    let shx = 0, shy = 0
    if (this.opts.shake && !G.reduced && G.trauma > 0) {
      const m = G.trauma * G.trauma * 12
      shx = (Math.random() - 0.5) * 2 * m; shy = (Math.random() - 0.5) * 2 * m
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#030705'; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)
    ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * (W / 2 - camX * sc + shx), dpr * (H / 2 - camY * sc + shy))

    this.drawFloor(ctx, G, camX, camY)
    if (this.bakeNext < GC * GC) { this.groundChunk(this.bakeNext % GC, (this.bakeNext / GC) | 0); this.bakeNext++ } // bake the rest one a frame, out of sight
    this.drawLight(ctx, G, time)
    this.drawPickups(ctx, G, time)
    this.drawPulse(ctx, G)
    this.drawPuddles(ctx, G, time)
    this.drawMeteors(ctx, G)
    this.drawEnemyGlows(ctx, G, time)
    this.drawEnemies(ctx, G, time)
    this.drawBullets(ctx, G)
    this.drawWeapons(ctx, G, time)
    this.drawPlayer(ctx, G, time)
    this.drawParticles(ctx, G)
    this.drawLightning(ctx, G)
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1
    this.drawWall(ctx, G, camX, camY)
    this.drawNumbers(ctx, G)

    // ---- screen space from here ----
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.drawMotes(ctx, G, time)
    if (this.opts.glow) this.bloom(ctx)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1
    ctx.drawImage(this.vig, 0, 0, W, H)
    if (G.evKind === 1 && G.state !== 'title') { // blood moon: the whole night goes red for a while
      const k = Math.min(1, G.evT / 2, (G.evMax - G.evT) / 2 + 0.2)
      ctx.fillStyle = `rgba(150,10,25,${0.16 * k})`; ctx.fillRect(0, 0, W, H)
    }
    this.drawScreenFx(ctx, G)
    if (G.state !== 'title') { this.drawArrows(ctx, G, camX, camY); this.drawHud(ctx, G) }
  }

  /**
   * The ground never changes: the mossy floor, the beaten-earth paths, the ritual circle and the headstones. Filling a
   * transformed pattern over the whole screen and stroking wide paths that span the whole arena cost a lot every frame, so it
   * is painted once into a GC x GC grid of canvases and each frame only draws the chunks in view. A chunk is painted a few
   * units larger than its square, so neighbours overlap and no seam shows.
   */
  groundChunk(ix, iy) {
    const i = iy * GC + ix
    if (this.chunks[i]) return this.chunks[i]
    const S = ARENA / GC, K = 1.25, pad = 3
    const x0 = ix * S - pad, y0 = iy * S - pad, w = S + pad * 2
    const c = mk(w * K, w * K), g = c.getContext('2d')
    g.setTransform(K, 0, 0, K, -x0 * K, -y0 * K)
    const pat = g.createPattern(this.floor, 'repeat'); pat.setTransform(new DOMMatrix().scale(0.5))
    g.fillStyle = pat; g.fillRect(x0, y0, w, w)
    // paths of beaten earth
    g.lineCap = 'round'; g.lineJoin = 'round'
    for (const p of this.paths2) {
      g.strokeStyle = 'rgba(46,36,26,0.34)'; g.lineWidth = 64; g.stroke(p)
      g.strokeStyle = 'rgba(58,45,32,0.5)'; g.lineWidth = 46; g.stroke(p)
      g.strokeStyle = 'rgba(70,56,40,0.22)'; g.lineWidth = 22; g.stroke(p)
    }
    // the ritual circle you begin in
    const mid = ARENA / 2
    if (Math.abs(mid - (x0 + w / 2)) < w / 2 + 130 && Math.abs(mid - (y0 + w / 2)) < w / 2 + 130) {
      g.strokeStyle = 'rgba(8,10,10,0.55)'; g.lineWidth = 7; g.beginPath(); g.arc(mid, mid, 118, 0, TAU); g.stroke()
      g.fillStyle = 'rgba(20,24,24,0.5)'; g.beginPath(); g.arc(mid, mid, 112, 0, TAU); g.fill()
      g.strokeStyle = 'rgba(96,110,112,0.55)'; g.lineWidth = 2
      g.beginPath(); g.arc(mid, mid, 118, 0, TAU); g.stroke()
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU
        g.fillStyle = '#3b4549'; g.strokeStyle = '#0a0d0e'; g.lineWidth = 1
        g.beginPath(); g.ellipse(mid + Math.cos(a) * 118, mid + Math.sin(a) * 118, 6.5, 4.8, a, 0, TAU); g.fill(); g.stroke()
      }
    }
    // things standing in the graveyard
    const sc = this.scene.items
    for (let k = 0; k < sc.length; k++) {
      const d = sc[k]
      if (d.x < x0 - 60 || d.x > x0 + w + 60 || d.y < y0 - 20 || d.y > y0 + w + 90) continue
      const iw = d.sp.w * d.sc, ih = d.sp.h * d.sc
      if (d.flip) { g.save(); g.translate(d.x, d.y); g.scale(-1, 1); g.drawImage(d.sp, -iw / 2, -d.sp.ay * d.sc, iw, ih); g.restore() }
      else g.drawImage(d.sp, d.x - iw / 2, d.y - d.sp.ay * d.sc, iw, ih)
    }
    return (this.chunks[i] = { c, x: x0, y: y0, w })
  }

  drawFloor(ctx, G, camX, camY) {
    const x0 = Math.max(0, camX - G.hw - 8), y0 = Math.max(0, camY - G.hh - 8)
    const x1 = Math.min(ARENA, camX + G.hw + 8), y1 = Math.min(ARENA, camY + G.hh + 8)
    const S = ARENA / GC
    const ix0 = Math.max(0, Math.min(GC - 1, Math.floor(x0 / S))), ix1 = Math.max(0, Math.min(GC - 1, Math.floor((x1 - 0.01) / S)))
    const iy0 = Math.max(0, Math.min(GC - 1, Math.floor(y0 / S))), iy1 = Math.max(0, Math.min(GC - 1, Math.floor((y1 - 0.01) / S)))
    for (let iy = iy0; iy <= iy1; iy++) {
      for (let ix = ix0; ix <= ix1; ix++) { const ch = this.groundChunk(ix, iy); ctx.drawImage(ch.c, ch.x, ch.y, ch.w, ch.w) }
    }
    const mid = ARENA / 2
    // candle light and the glow of the rune circle
    ctx.globalCompositeOperation = 'lighter'
    const lit = this.scene.lit, fl = 0.8 + 0.2 * Math.sin(performance.now() / 130)
    for (let k = 0; k < lit.length; k++) {
      const d = lit[k]
      if (d.x < x0 - 40 || d.x > x1 + 40 || d.y < y0 - 40 || d.y > y1 + 40) continue
      const u = 68 * (0.9 + 0.1 * Math.sin(performance.now() / 200 + k))
      ctx.globalAlpha = fl; ctx.drawImage(this.candleGlow, d.x - u / 2, d.y - u / 2, u, u)
    }
    ctx.globalAlpha = 0.5 + 0.12 * Math.sin(performance.now() / 700); ctx.drawImage(this.rune, mid - 120, mid - 120, 240, 240)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    // the sky: cool night, then a violet haze, then a blood moon
    const t = G.t
    let r, g, b, a
    if (t < 150) { const k = t / 150; r = 30 + 60 * k; g = 70 - 20 * k; b = 120 + 20 * k; a = 0.12 + 0.03 * k }
    else { const k = Math.min(1, (t - 150) / 170); r = 90 + 110 * k; g = 50 - 25 * k; b = 140 - 100 * k; a = 0.15 + 0.07 * k }
    const en = G.enrage || 0
    ctx.fillStyle = `rgba(${Math.round(r + (210 - r) * en)},${Math.round(g * (1 - en * 0.6))},${Math.round(b * (1 - en * 0.6))},${a + 0.05 * en})`
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
  }

  /** The dark forest that walls the clearing in. Drawn over everything, so it overlaps the edge like real trees. */
  drawWall(ctx, G, camX, camY) {
    const x0 = camX - G.hw - 60, x1 = camX + G.hw + 60, y0 = camY - G.hh - 60, y1 = camY + G.hh + 60
    // only bother when the view reaches the edge band
    if (x0 > WALL + 30 && x1 < ARENA - WALL - 30 && y0 > WALL + 30 && y1 < ARENA - WALL - 30) return
    ctx.fillStyle = '#030705'
    ctx.fillRect(-10, -10, ARENA + 20, WALL * 0.9)
    ctx.fillRect(-10, ARENA - WALL * 0.9, ARENA + 20, WALL * 0.9 + 10)
    ctx.fillRect(-10, -10, WALL * 0.9, ARENA + 20)
    ctx.fillRect(ARENA - WALL * 0.9, -10, WALL * 0.9 + 10, ARENA + 20)
    const w = this.scene.wall
    for (let k = 0; k < w.length; k++) {
      const d = w[k]
      if (d.x < x0 || d.x > x1 || d.y < y0 || d.y > y1) continue
      const u = d.sp.w * d.sc, v = d.sp.h * d.sc
      ctx.drawImage(d.sp, d.x - u / 2, d.y - d.sp.ay * d.sc, u, v)
    }
  }

  drawLight(ctx, G, time) {
    ctx.globalCompositeOperation = 'lighter'
    const u = this.light.width / SS * (1 + 0.03 * Math.sin(time * 2))
    ctx.drawImage(this.light, G.px - u / 2, G.py - u / 2, u, u)
    ctx.globalCompositeOperation = 'source-over'
  }

  drawPickups(ctx, G, time) {
    const x0 = G.camX() - G.hw - 12, x1 = G.camX() + G.hw + 12, y0 = G.camY() - G.hh - 12, y1 = G.camY() + G.hh + 12
    for (let i = 0; i < G.gn; i++) {
      const x = G.gx[i], y = G.gy[i]
      if (x < x0 || x > x1 || y < y0 || y > y1) continue
      const t = G.gt[i]
      const sp = t === 1 ? this.heart : t === 2 ? this.vac : this.gem[G.gv[i] < 3 ? 0 : G.gv[i] < 12 ? 1 : 2]
      const bob = Math.sin(time * 4 + i) * 0.8
      const s = (t === 0 ? (this.soulArt ? 24 : 14) : 18) * (G.gv[i] >= 12 ? 1.3 : 1)
      ctx.drawImage(sp, x - s / 2, y - s / 2 + bob, s, s)
    }
    for (let i = 0; i < G.chn; i++) {
      const s = this.chestArt ? (G.ck[i] ? 44 : 34) : G.ck[i] ? 34 : 28, bob = Math.sin(time * 3 + i) * 1.5
      ctx.drawImage(this.chest[G.ck[i]], G.cx_[i] - s / 2, G.cy_[i] - s / 2 + bob, s, s)
    }
  }

  drawPulse(ctx, G) {
    ctx.globalCompositeOperation = 'lighter'
    for (let r = 0; r < 6; r++) {
      if (!G.rOn[r] || G.rDelay[r] > 0 || G.rR[r] < 2) continue
      const f = 1 - G.rR[r] / G.rM[r]
      ctx.strokeStyle = G.rEvo[r] ? `rgba(255,216,107,${0.25 * f})` : `rgba(120,200,255,${0.25 * f})`
      ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(G.px, G.py, G.rR[r], 0, TAU); ctx.stroke()
      ctx.strokeStyle = G.rEvo[r] ? `rgba(255,244,200,${0.9 * f})` : `rgba(210,240,255,${0.9 * f})`
      ctx.lineWidth = 2.4; ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  drawPuddles(ctx, G, time) {
    for (let i = 0; i < G.uN; i++) {
      const f = Math.min(1, G.ut[i] / 0.8), r = G.ur[i], x = G.ux[i], y = G.uy[i]
      if (G.ukd[i]) { // tallow flame
        const fl = 0.85 + 0.15 * Math.sin(time * 14 + i * 2)
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = `rgba(255,150,50,${0.2 * f * fl})`; ctx.beginPath(); ctx.arc(x, y, r * fl, 0, TAU); ctx.fill()
        ctx.fillStyle = `rgba(255,230,150,${0.35 * f})`; ctx.beginPath(); ctx.arc(x, y - r * 0.15, r * 0.5 * fl, 0, TAU); ctx.fill()
        ctx.globalCompositeOperation = 'source-over'
        continue
      }
      const evo = G.wev.water
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = evo ? `rgba(255,236,150,${0.1 * f})` : `rgba(110,200,255,${0.11 * f})`
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, 0, 0, TAU); ctx.fill()
      ctx.strokeStyle = evo ? `rgba(255,244,200,${0.55 * f})` : `rgba(190,235,255,${0.5 * f})`; ctx.lineWidth = 1.5
      const w = (time * 0.7 + i * 0.3) % 1
      ctx.beginPath(); ctx.ellipse(x, y, r * (0.5 + 0.5 * w), r * 0.8 * (0.5 + 0.5 * w), 0, 0, TAU); ctx.globalAlpha = 1 - w; ctx.stroke(); ctx.globalAlpha = 1
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, 0, 0, TAU); ctx.stroke()
      ctx.globalCompositeOperation = 'source-over'
    }
  }

  drawBeam(ctx, G) {
    if (G.bmT <= 0) return
    const f = Math.min(1, G.bmT / 0.2, (G.bmDur - G.bmT) / 0.12 + 0.3)
    ctx.globalCompositeOperation = 'lighter'
    for (let q = 0; q < G.bmN; q++) {
      const a = G.bmA + (q / G.bmN) * TAU, L = G.bmLen, half = G.bmEvo ? 0.2 : 0.12
      const g = ctx.createRadialGradient(G.px, G.py, 6, G.px, G.py, L)
      g.addColorStop(0, `rgba(255,240,190,${0.65 * f})`); g.addColorStop(1, 'rgba(255,200,90,0)')
      ctx.fillStyle = g
      ctx.beginPath(); ctx.moveTo(G.px, G.py); ctx.arc(G.px, G.py, L, a - half, a + half); ctx.closePath(); ctx.fill()
      ctx.strokeStyle = `rgba(255,250,225,${0.7 * f})`; ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(G.px, G.py); ctx.lineTo(G.px + Math.cos(a) * L, G.py + Math.sin(a) * L); ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  drawCrow(ctx, x, y, ang, flap) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang)
    const w = 6 + 4 * flap
    ctx.fillStyle = '#0d0810'; ctx.strokeStyle = '#6b4a8a'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-4, -w); ctx.lineTo(-2, 0); ctx.lineTo(-4, w); ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#ffd86b'; ctx.fillRect(7, -1, 3, 2)
    ctx.restore()
  }

  drawMeteors(ctx, G) {
    for (let i = 0; i < G.metN; i++) {
      const f = Math.max(0, G.mt[i] / 0.75), x = G.mx[i], y = G.my[i], r = G.mr[i]
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = `rgba(255,190,80,${0.05 + 0.16 * (1 - f)})`; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill()
      ctx.strokeStyle = `rgba(255,216,107,${0.5 + 0.4 * (1 - f)})`; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([])
      const hy = y - Math.min(1, f) * 320, hx = x - Math.min(1, f) * 90
      ctx.strokeStyle = 'rgba(255,200,110,0.55)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(hx - 24 * f, hy - 70 * f); ctx.lineTo(hx, hy); ctx.stroke()
      ctx.drawImage(this.dots[PCOL.length - 4], hx - 14, hy - 14, 28, 28)
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  // Glows and telegraphs that sit under the bodies.
  drawEnemyGlows(ctx, G, time) {
    ctx.globalCompositeOperation = 'lighter'
    const cx = G.camX(), cy = G.camY(), mx = G.hw + 90, my = G.hh + 90
    for (let i = 0; i < G.n; i++) {
      const tp = G.et[i], x = G.ex[i], y = G.ey[i]
      if (Math.abs(x - cx) > mx || Math.abs(y - cy) > my) continue
      if (G.eel[i]) { const u = ER[tp] * G.esz[i] * 5; ctx.drawImage(this.auraE, x - u / 2, y - u / 2, u, u) }
      if (isBoss(tp)) { const u = ER[tp] * 4.2 * (1 + 0.05 * Math.sin(time * 5)); ctx.drawImage(this.auraB, x - u / 2, y - u / 2, u, u) }
      if (tp === 6 && G.eb[i] === 1) { const u = 62 * (0.8 + 0.4 * Math.sin(time * 40)); ctx.drawImage(this.fuse, x - u / 2, y - u / 2, u, u) }
      if (tp === 11 && G.eb[i] === 1) { const u = 70 * (1.1 - 0.5 * Math.max(0, G.eg[i])); ctx.strokeStyle = 'rgba(200,255,110,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, u * 0.5, 0, TAU); ctx.stroke(); ctx.drawImage(this.fuse, x - u / 2, y - u / 2, u, u) }
      if (tp === 12 && G.eb[i] === 0) { ctx.strokeStyle = 'rgba(190,200,215,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, ER[tp] * G.esz[i] + 4, -0.9, 0.9); ctx.stroke() }
      if (G.eb[i] === 1 && (tp === 1 || tp === 9 || tp === 10 || (isBoss(tp) && tp !== 14))) {
        const len = tp === 1 || tp === 10 ? 190 : tp === 9 ? 330 : 520, wd = tp === 1 ? 7 : tp === 9 ? 4 : tp === 10 ? 9 : ER[tp] * 1.6
        ctx.strokeStyle = `rgba(255,70,70,${0.14 + 0.1 * Math.sin(time * 30)})`; ctx.lineWidth = wd; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + G.edx[i] * len, y + G.edy[i] * len); ctx.stroke()
        ctx.strokeStyle = 'rgba(255,170,150,0.5)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineCap = 'butt'
      }
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Small tells for what a creature is carrying: burning (rising embers), marked (a gold pip above), shocked (a jagged spark). */
  drawStatus(ctx, G, i, x, y, time) {
    const r = ER[G.et[i]] * G.esz[i]
    if (G.ebn[i] > 0) {
      ctx.fillStyle = 'rgba(255,150,60,0.95)'
      for (let k = 0; k < 2; k++) {
        const ph = (time * 2.2 + k * 0.5 + i * 0.13) % 1
        ctx.fillRect(x + (k ? r * 0.4 : -r * 0.4) - 1, y - r * 0.2 - ph * r * 1.2, 2, 2.6)
      }
    }
    if (G.emk[i] > 0) {
      ctx.fillStyle = '#ffd86b'; ctx.beginPath()
      ctx.moveTo(x - 4, y - r - 11); ctx.lineTo(x + 4, y - r - 11); ctx.lineTo(x, y - r - 4); ctx.closePath(); ctx.fill()
    }
    if (G.esk[i] > 0) {
      const j = Math.sin(time * 40 + i) * r * 0.5
      ctx.strokeStyle = 'rgba(150,235,255,0.95)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(x - r * 0.6, y + j * 0.5); ctx.lineTo(x + j, y - r * 0.3); ctx.lineTo(x + r * 0.6, y + r * 0.2); ctx.stroke()
    }
  }

  drawEnemies(ctx, G, time) {
    const cx = G.camX(), cy = G.camY(), mx = G.hw + 60, my = G.hh + 60
    for (let i = 0; i < G.n; i++) {
      const tp = G.et[i], x = G.ex[i]
      if (tp === 14 && G.eb[i] === 1) continue // the Lich Queen is gone while she blinks
      if (Math.abs(x - cx) > mx || Math.abs(G.ey[i] - cy) > my) continue
      const y = G.ey[i]
      const fr = ((time * FLAP[tp] + i * 0.37) | 0) & 1
      const dir = G.px < x ? 1 : 0
      const set = G.ef[i] > 0 ? this.sprF[tp] : this.spr[tp]
      const sp = set[fr * 2 + dir]
      const u = sp.u * G.esz[i]
      if (tp === 1 && !hasArt('bat')) { // the vector bat turns to face where it flies
        const ang = G.eb[i] === 0 ? Math.atan2(G.py - y, G.px - x) : Math.atan2(G.edy[i], G.edx[i])
        const sp1 = set[fr * 2]
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang); if (Math.cos(ang) < 0) ctx.scale(1, -1)
        ctx.drawImage(sp1, -u / 2, -u / 2, u, u); ctx.restore()
      } else {
        const bob = tp === 0 ? Math.sin(time * 4 + i) * 1.2 : tp === 8 ? Math.sin(time * 1.4) * 3.2 : tp === 7 ? Math.sin(time * 2) * 1 : 0
        ctx.drawImage(sp, x - u / 2, y - u / 2 + bob, u, u)
      }
      if (G.efz[i] > 0) { ctx.fillStyle = 'rgba(200,235,255,0.4)'; ctx.beginPath(); ctx.arc(x, y, ER[tp] * G.esz[i] * 1.05, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(235,250,255,0.7)'; ctx.lineWidth = 1.2; ctx.stroke() }
      if (G.eslow[i] > 0) { ctx.fillStyle = 'rgba(120,210,255,0.28)'; ctx.beginPath(); ctx.arc(x, y, ER[tp] * G.esz[i] * 0.95, 0, TAU); ctx.fill() }
      if (G.eel[i]) { ctx.strokeStyle = 'rgba(255,216,107,0.9)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, ER[tp] * G.esz[i] + 3, 0, TAU); ctx.stroke() }
      if (G.ebn[i] > 0 || G.emk[i] > 0 || G.esk[i] > 0) this.drawStatus(ctx, G, i, x, y, time)
    }
  }

  drawBullets(ctx, G) {
    ctx.globalCompositeOperation = 'lighter'
    for (let b = 0; b < G.bn; b++) ctx.drawImage(this.bullet, G.bx[b] - 8, G.by[b] - 8, 16, 16)
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#fff0e0'
    for (let b = 0; b < G.bn; b++) { ctx.beginPath(); ctx.arc(G.bx[b], G.by[b], 2.4, 0, TAU); ctx.fill() }
  }

  drawWeapons(ctx, G, time) {
    // bolts: a streak and a bright head
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(160,230,255,0.55)'; ctx.lineWidth = 3
    ctx.beginPath()
    for (let b = 0; b < G.pn; b++) {
      if (G.pk[b] !== 0) continue
      ctx.moveTo(G.px_[b] - G.pvx[b] * 0.045, G.py_[b] - G.pvy[b] * 0.045); ctx.lineTo(G.px_[b], G.py_[b])
    }
    ctx.stroke(); ctx.lineCap = 'butt'
    for (let b = 0; b < G.pn; b++) {
      if (G.pk[b] !== 0) continue
      ctx.drawImage(this.bolt, G.px_[b] - 8, G.py_[b] - 8, 16, 16)
    }
    ctx.globalCompositeOperation = 'source-over'
    // sickles spin
    const evoG = G.wev.glaive
    for (let b = 0; b < G.pn; b++) {
      if (G.pk[b] !== 1) continue
      const u = (this.glaive.u * G.prd[b]) / 14 * 1.05
      ctx.save(); ctx.translate(G.px_[b], G.py_[b]); ctx.rotate(G.prot[b])
      ctx.drawImage(evoG ? this.glaiveE : this.glaive, -u / 2, -u / 2, u, u); ctx.restore()
    }
    // crows
    for (let b = 0; b < G.pn; b++) {
      if (G.pk[b] !== 2) continue
      this.drawCrow(ctx, G.px_[b], G.py_[b], Math.atan2(G.pvy[b], G.pvx[b]), Math.abs(Math.sin(time * 18 + b)))
    }
    this.drawBeam(ctx, G)
    // the thurible: flaming censers swinging around you
    if (G.bladeN) {
      for (let k = 0; k < G.bladeN; k++) {
        const a = G.bladeA + (k / G.bladeN) * TAU, x = G.px + Math.cos(a) * G.bladeR, y = G.py + Math.sin(a) * G.bladeR
        ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); ctx.drawImage(this.blade, -this.bladeSz / 2, -this.bladeSz / 2, this.bladeSz, this.bladeSz); ctx.restore()
      }
      for (let k = 0; k < G.blade2N; k++) {
        const a = G.blade2A + (k / G.blade2N) * TAU, x = G.px + Math.cos(a) * G.blade2R, y = G.py + Math.sin(a) * G.blade2R
        ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); ctx.drawImage(this.blade2, -this.bladeSz / 2, -this.bladeSz / 2, this.bladeSz, this.bladeSz); ctx.restore()
      }
    }
    void time
  }

  drawPlayer(ctx, G, time) {
    const hero = G.hero || HEROES.ember
    const spr = this.heroSpriteFor(hero.id, hero.color, ((time * 5) | 0) & 1)
    const blink = G.veilT > 0 ? 0.85 : G.inv > 0 && G.hurtT <= 0 && G.dashT <= 0 ? 0.6 + 0.4 * Math.sin(time * 40) : 1
    const bob = Math.sin(time * 3) * (G.state === 'title' ? 2 : 0.8)
    if (G.fx > 0.15) this.face = 1; else if (G.fx < -0.15) this.face = -1
    ctx.globalAlpha = Math.max(0.5, blink)
    ctx.save(); ctx.translate(G.px, G.py + bob); if (this.face < 0) ctx.scale(-1, 1)
    ctx.drawImage(spr, -spr.u / 2, -spr.u / 2, spr.u, spr.u); ctx.restore()
    ctx.globalAlpha = 1
    if (G.veilT > 0) { ctx.strokeStyle = `rgba(213,196,255,${0.35 + 0.25 * Math.sin(time * 12)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(G.px, G.py, 17, 0, TAU); ctx.stroke() }
    if (G.dashCd > 0 && G.state === 'play') {
      const f = 1 - G.dashCd / 2.4
      ctx.strokeStyle = 'rgba(160,230,255,0.45)'; ctx.lineWidth = 1.6
      ctx.beginPath(); ctx.arc(G.px, G.py, 15, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.stroke()
    }
    if (G.levelFlash > 0) {
      const f = 1 - G.levelFlash / 0.6
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = `rgba(255,224,130,${1 - f})`; ctx.lineWidth = 3 * (1 - f) + 1
      ctx.beginPath(); ctx.arc(G.px, G.py, 12 + 70 * f, 0, TAU); ctx.stroke()
      ctx.globalCompositeOperation = 'source-over'
    }
    if (G.state === 'title') {
      // the bestiary circles the hero while you choose
      for (let k = 0; k < 7; k++) {
        const a = time * 0.4 + (k / 7) * TAU, R = 62 + 22 * (k % 2)
        const sp = this.spr[k][((time * FLAP[k]) | 0) & 1 ? 2 : 0], u = sp.u * 0.9
        ctx.globalAlpha = 0.9
        ctx.drawImage(sp, G.px + Math.cos(a) * R * 1.35 - u / 2, G.py + Math.sin(a) * R * 0.95 - u / 2, u, u)
      }
      ctx.globalAlpha = 1
    }
  }

  drawParticles(ctx, G) {
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < G.partN; i++) {
      const f = G.ql[i] / G.qm[i]
      const s = G.qs[i] * 2.4 * (0.4 + 0.6 * f)
      ctx.globalAlpha = f
      ctx.drawImage(this.dots[G.qc[i]], G.qx[i] - s, G.qy[i] - s, s * 2, s * 2)
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  }

  drawLightning(ctx, G) {
    if (!G.lzN) return
    ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? 'rgba(240,252,255,0.95)' : 'rgba(110,190,255,0.35)'
      ctx.lineWidth = pass ? 1.6 : 6
      ctx.beginPath()
      for (let i = 0; i < G.lzN; i++) {
        const x1 = G.lx1[i], y1 = G.ly1[i], x2 = G.lx2[i], y2 = G.ly2[i]
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1
        const nx = -dy / len, ny = dx / len, segs = Math.max(2, Math.ceil(len / 22))
        ctx.moveTo(x1, y1)
        for (let k = 1; k < segs; k++) {
          const f = k / segs, j = (pass ? Math.sin(i * 12.9 + k * 78.2 + G.frame * 0.7) : Math.sin(i * 12.9 + k * 78.2 + G.frame * 0.7)) * 7
          ctx.lineTo(x1 + dx * f + nx * j, y1 + dy * f + ny * j)
        }
        ctx.lineTo(x2, y2)
      }
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  drawNumbers(ctx, G) {
    if (!G.numN) return
    ctx.textAlign = 'center'; ctx.lineJoin = 'round'
    for (let i = 0; i < G.numN; i++) {
      const k = G.nk[i], f = G.nl[i]
      const a = Math.min(1, f / 0.25)
      const pop = k === 1 ? 1 + Math.max(0, f - 0.55) * 2 : 1
      ctx.font = `800 ${(k === 1 ? 15 : k === 0 ? 10.5 : 12) * pop}px system-ui, sans-serif`
      ctx.globalAlpha = a
      const txt = k === 3 ? `+${G.nv[i]}` : String(G.nv[i])
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,18,0.9)'; ctx.strokeText(txt, G.nx[i], G.ny[i])
      ctx.fillStyle = k === 1 ? '#ffd86b' : k === 2 ? '#ff6b7a' : k === 3 ? '#6dffb0' : '#f2f6ff'
      ctx.fillText(txt, G.nx[i], G.ny[i])
    }
    ctx.globalAlpha = 1
  }

  /** Slow banks of fog drifting across the screen, and a few fireflies. */
  drawMotes(ctx, G, time) {
    const W = this.W, H = this.H
    ctx.globalCompositeOperation = 'lighter'
    const u = Math.max(W, H) * 0.95
    for (let k = 0; k < 4; k++) {
      const m = this.motes[k]
      const x = ((m.a + time * 0.006 * (0.6 + m.s)) % 1.3) * (W + u) - u * 0.8
      const y = m.b * H * 0.9 + Math.sin(time * 0.1 * m.s + k * 2) * 30 - u * 0.25
      ctx.globalAlpha = 0.085
      ctx.drawImage(this.fog, x, y, u, u)
    }
    const dot = this.dots[PCOL.length - 4]
    const n = G.state === 'title' ? 22 : 12
    for (let k = 4; k < 4 + n; k++) {
      const m = this.motes[k]
      const x = (m.a * W + Math.sin(time * 0.4 * m.s + m.c * 9) * 30 + W) % W
      const y = (m.b * H + Math.cos(time * 0.3 * m.s + m.c * 7) * 24 + H) % H
      ctx.globalAlpha = Math.max(0, 0.5 * Math.sin(time * (0.8 + m.s) + k * 1.7)) * 0.55
      const sz = 3 + m.s * 2
      ctx.drawImage(dot, x - sz, y - sz, sz * 2, sz * 2)
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  }

  /** A cheap bloom: shrink the picture (keeping only the bright parts), then add the blurry result back on top. */
  bloom(ctx) {
    const c = this.canvas, cw = c.width, ch = c.height
    if (!this.b1 || this.b1.width !== Math.max(2, Math.ceil(cw / 4))) return
    const g1 = this.b1g, g2 = this.b2g
    // No CSS filter here (a canvas filter forces Chromium onto its slow software path every frame). Instead the small copy
    // is multiplied by itself twice, which squares each colour: dark areas collapse to black and only bright things survive.
    g1.setTransform(1, 0, 0, 1, 0, 0); g1.globalAlpha = 1; g1.globalCompositeOperation = 'copy'
    g1.drawImage(c, 0, 0, cw, ch, 0, 0, this.b1.width, this.b1.height)
    g1.globalCompositeOperation = 'multiply'
    g1.drawImage(this.b1, 0, 0); g1.drawImage(this.b1, 0, 0)
    g1.globalCompositeOperation = 'source-over'
    g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalCompositeOperation = 'copy'
    g2.drawImage(this.b1, 0, 0, this.b2.width, this.b2.height)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
    ctx.globalAlpha = 0.55; ctx.drawImage(this.b2, 0, 0, cw, ch)
    ctx.globalAlpha = 0.22; ctx.drawImage(this.b1, 0, 0, cw, ch)
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  }

  drawScreenFx(ctx, G) {
    const W = this.W, H = this.H
    if (G.hurtT > 0) { ctx.fillStyle = `rgba(255,40,60,${Math.min(0.28, G.hurtT * 0.9)})`; ctx.fillRect(0, 0, W, H) }
    if (G.state === 'play' && G.php / G.pmax < 0.3) {
      const a = 0.12 + 0.08 * Math.sin(performance.now() / 160)
      const gd = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) / 2)
      gd.addColorStop(0, 'rgba(255,0,40,0)'); gd.addColorStop(1, `rgba(255,0,40,${a * 2.5})`)
      ctx.fillStyle = gd; ctx.fillRect(0, 0, W, H)
    }
  }

  drawArrows(ctx, G, camX, camY) {
    const W = this.W, H = this.H, sc = G.scale, m = 20
    const arrow = (wx, wy, col) => {
      const dx = (wx - camX) * sc, dy = (wy - camY) * sc
      if (Math.abs(dx) < W / 2 - 6 && Math.abs(dy) < H / 2 - 6) return
      const k = Math.min((W / 2 - m) / (Math.abs(dx) || 1e-6), (H / 2 - m) / (Math.abs(dy) || 1e-6))
      const x = W / 2 + dx * k, y = H / 2 + dy * k, a = Math.atan2(dy, dx)
      ctx.save(); ctx.translate(x, y); ctx.rotate(a)
      ctx.fillStyle = col; ctx.strokeStyle = 'rgba(5,8,14,0.9)'; ctx.lineWidth = 2; ctx.lineJoin = 'round'
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -6); ctx.lineTo(-2, 0); ctx.lineTo(-5, 6); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore()
    }
    for (let i = 0; i < G.chn; i++) arrow(G.cx_[i], G.cy_[i], '#ffd86b')
    for (let i = 0; i < G.n; i++) if (G.eel[i] || isBoss(G.et[i])) arrow(G.ex[i], G.ey[i], '#ff4a6e')
  }

  // ---- HUD ------------------------------------------------------------------------------------------------------------
  text(ctx, s, x, y, font, color, align = 'left') {
    ctx.font = font; ctx.textAlign = align; ctx.lineJoin = 'round'
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,8,14,0.85)'; ctx.strokeText(s, x, y)
    ctx.fillStyle = color; ctx.fillText(s, x, y)
  }

  drawHud(ctx, G) {
    const W = this.W, H = this.H, th = this.theme
    const sans = 'system-ui, -apple-system, Segoe UI, sans-serif'
    // experience: a thin bar across the very top
    const xf = Math.min(1, G.xp / G.need)
    ctx.fillStyle = 'rgba(8,12,22,0.8)'; ctx.fillRect(0, 0, W, 7)
    const xg = ctx.createLinearGradient(0, 0, W, 0)
    xg.addColorStop(0, '#2fd6c0'); xg.addColorStop(1, '#8fe9ff')
    ctx.fillStyle = xg; ctx.fillRect(0, 0, W * xf, 7)
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 0, W * xf, 2)

    // health
    const hw = Math.max(110, Math.min(190, W * 0.38)), hx = 8, hy = 14
    ctx.fillStyle = 'rgba(8,12,22,0.8)'; ctx.beginPath(); ctx.roundRect(hx, hy, hw, 12, 4); ctx.fill()
    const hf = Math.max(0, G.php / G.pmax)
    const hg = ctx.createLinearGradient(0, hy, 0, hy + 12)
    hg.addColorStop(0, hf < 0.3 ? '#ff8a96' : '#ff7a9c'); hg.addColorStop(1, hf < 0.3 ? '#d1223d' : '#d12f63')
    ctx.fillStyle = hg; ctx.beginPath(); ctx.roundRect(hx, hy, Math.max(4, hw * hf), 12, 4); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(hx + 0.5, hy + 0.5, hw - 1, 11, 4); ctx.stroke()
    this.text(ctx, `${Math.ceil(Math.max(0, G.php))}/${Math.round(G.pmax)}`, hx + hw / 2, hy + 10, `700 10px ${sans}`, '#fff', 'center')
    this.text(ctx, `Lv ${G.level}`, hx, hy + 28, `700 11px ${sans}`, '#ffe9a0')
    this.text(ctx, `${G.kills} banished`, hx + 40, hy + 28, `500 10px ${sans}`, th.muted)

    // time, centred
    this.text(ctx, fmtTime(G.t), W / 2, 30, `800 16px ${sans}`, th.text, 'center')

    // Claude, top right
    const rx = W - 8 - (G.hudPadR || 0)
    const cl = G.cl
    if (cl.busy) {
      const pulse = 0.55 + 0.45 * Math.sin(performance.now() / 260)
      ctx.fillStyle = `rgba(255,170,90,${pulse})`; ctx.beginPath(); ctx.arc(rx - 2, 20, 3.4, 0, TAU); ctx.fill()
      this.text(ctx, `Claude ${fmtTime(cl.work)}`, rx - 10, 24, `700 11px ${sans}`, '#ffc58a', 'right')
      if (cl.tool && W >= 360) this.text(ctx, cl.tool, rx, 38, `500 9.5px ${sans}`, th.muted, 'right')
      ctx.fillStyle = 'rgba(8,12,22,0.75)'; ctx.fillRect(rx - 62, cl.tool && W >= 360 ? 44 : 30, 62, 3)
      ctx.fillStyle = '#ffa85c'; ctx.fillRect(rx - 62, cl.tool && W >= 360 ? 44 : 30, 62 * G.c, 3)
    } else this.text(ctx, 'Claude is idle', rx, 24, `500 10px ${sans}`, th.muted, 'right')

    // boss
    if (G.bossAlive) {
      const bw = Math.min(W - 40, 340), bx = (W - bw) / 2, by = 52
      this.text(ctx, G.bossName, W / 2, by - 4, `800 11px ${sans}`, '#ff9aaa', 'center')
      ctx.fillStyle = 'rgba(8,12,22,0.85)'; ctx.beginPath(); ctx.roundRect(bx, by, bw, 9, 4); ctx.fill()
      const bg = ctx.createLinearGradient(0, by, 0, by + 9); bg.addColorStop(0, '#ff6b82'); bg.addColorStop(1, '#b3123a')
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(bx, by, Math.max(4, bw * Math.max(0, G.bossHp / G.bossMax)), 9, 4); ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(bx + 0.5, by + 0.5, bw - 1, 8, 4); ctx.stroke()
    }

    // boss intro card: dark bands slide in, the name rises between them
    if (G.introT > 0) {
      const k = G.introT / 2.6, a = Math.min(1, k * 5, (1 - k) * 6 + 0.1), e = 1 - (1 - Math.min(1, (1 - k) * 4)) ** 3
      const bh = H * 0.1 * e
      ctx.globalAlpha = Math.max(0, Math.min(1, a)) * 0.8
      ctx.fillStyle = '#05030a'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh)
      ctx.globalAlpha = Math.max(0, Math.min(1, a))
      this.text(ctx, G.introName.toUpperCase(), W / 2, H * 0.5 + (1 - e) * 14, `800 ${W < 420 ? 22 : 30}px ${sans}`, '#ffb347', 'center')
      ctx.globalAlpha = 1
    }

    // banner
    if (G.bannerT > 0 && G.banner) {
      const a = Math.min(1, G.bannerT / 0.5, (3.4 - G.bannerT) / 0.3 + 0.3)
      ctx.globalAlpha = Math.max(0, Math.min(1, a))
      this.text(ctx, G.banner, W / 2, H * 0.3, `800 ${W < 420 ? 15 : 18}px ${sans}`, '#fff0c8', 'center')
      ctx.globalAlpha = 1
    }

    // what you carry
    const by = H - 36
    let x = 8
    for (let k = 0; k < G.wOrder.length; k++) { this.slot(ctx, x, by, 28, WEAPONS[G.wOrder[k]].icon, G.wl[G.wOrder[k]], MAX_W, G.wev[G.wOrder[k]]); x += 31 }
    x += 4
    let rlx = 8
    for (let k = 0; k < G.rOrder.length && rlx < W - 70; k++) { this.slot(ctx, rlx, by - 26, 22, RELICS[G.rOrder[k]].icon, G.rl[G.rOrder[k]], 99, RELICS[G.rOrder[k]].rarity === 3); rlx += 25 }
    for (let k = 0; k < G.pOrder.length; k++) { this.slot(ctx, x, by + 4, 24, PASSIVES[G.pOrder[k]].icon, G.pl[G.pOrder[k]], MAX_P, false); x += 27 }

    // hero special (E)
    if (G.hero && G.hero.special) {
      const sx = W - 62, sy = H - 24, sr = G.spCd <= 0
      ctx.fillStyle = 'rgba(8,12,22,0.75)'; ctx.beginPath(); ctx.arc(sx, sy, 15, 0, TAU); ctx.fill()
      ctx.strokeStyle = sr ? 'rgba(255,214,120,0.95)' : 'rgba(255,214,120,0.45)'; ctx.lineWidth = 2.4
      ctx.beginPath(); ctx.arc(sx, sy, 14, -Math.PI / 2, -Math.PI / 2 + TAU * (sr ? 1 : 1 - G.spCd / 22)); ctx.stroke()
      this.text(ctx, 'E', sx, sy + 5, `800 14px ${sans}`, sr ? '#ffe9b0' : 'rgba(255,233,176,0.45)', 'center')
    }

    // dash
    const dx = W - 26, dy = H - 24
    const ready = G.dashCd <= 0
    ctx.fillStyle = 'rgba(8,12,22,0.75)'; ctx.beginPath(); ctx.arc(dx, dy, 15, 0, TAU); ctx.fill()
    ctx.strokeStyle = ready ? 'rgba(150,235,255,0.9)' : 'rgba(150,235,255,0.5)'; ctx.lineWidth = 2.4
    ctx.beginPath(); ctx.arc(dx, dy, 14, -Math.PI / 2, -Math.PI / 2 + TAU * (ready ? 1 : 1 - G.dashCd / 2.4)); ctx.stroke()
    ctx.strokeStyle = ready ? '#d8f6ff' : 'rgba(216,246,255,0.45)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(dx - 6, dy + 4); ctx.lineTo(dx + 6, dy - 1); ctx.moveTo(dx + 2, dy - 6); ctx.lineTo(dx + 6, dy - 1); ctx.lineTo(dx + 2, dy + 4); ctx.stroke(); ctx.lineCap = 'butt'
  }

  slot(ctx, x, y, s, iconD, lv, max, evo) {
    ctx.fillStyle = 'rgba(8,12,22,0.78)'; ctx.beginPath(); ctx.roundRect(x, y, s, s, 6); ctx.fill()
    ctx.strokeStyle = evo ? '#ffd86b' : 'rgba(150,185,235,0.35)'; ctx.lineWidth = evo ? 1.8 : 1
    ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, s - 1, s - 1, 6); ctx.stroke()
    ctx.save(); ctx.translate(x + s * 0.17, y + s * 0.12); ctx.scale((s * 0.66) / 24, (s * 0.66) / 24)
    ctx.strokeStyle = evo ? '#ffe9a0' : '#d8e6ff'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    ctx.stroke(this.pathFor(iconD, iconD)); ctx.restore()
    const pips = lv >= max ? 'MAX' : String(lv)
    this.text(ctx, pips, x + s - 2, y + s - 2, `800 ${s > 26 ? 9 : 8}px system-ui, sans-serif`, lv >= max ? '#ffd86b' : '#cfe0ff', 'right')
  }
}
