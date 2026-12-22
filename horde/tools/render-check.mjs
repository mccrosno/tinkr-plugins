// Headless draw check: steps the game with a simple bot and calls the renderer every frame on a fake canvas,
// so an exception inside draw() (which blanks the panel in the real app) shows up with its stack.
//   node tools/render-check.mjs [seconds] [hero]
import { Game, STEP, DIFFICULTY } from '../game.js'
import { modsFromMeta, DEFAULT_META } from '../data.js'
import { RELIC_IDS } from '../relics.js'

// A canvas context that accepts anything: methods return more of the same, properties can be set freely.
function fakeCtx() {
  const fn = () => proxy
  const store = { measureText: () => ({ width: 10 }) }
  const proxy = new Proxy(fn, {
    get: (_t, k) => (k in store ? store[k] : k === 'canvas' ? fakeCanvas() : fn),
    set: (_t, k, v) => { store[k] = v; return true },
    apply: () => proxy,
  })
  return proxy
}
function fakeCanvas() {
  const c = { width: 2, height: 2, style: {}, getContext: () => ctx0 }
  return c
}
const ctx0 = fakeCtx()
globalThis.document = { createElement: () => fakeCanvas() }
globalThis.Path2D = class { moveTo() {} lineTo() {} arc() {} rect() {} closePath() {} ellipse() {} quadraticCurveTo() {} bezierCurveTo() {} addPath() {} }
globalThis.DOMMatrix = class { constructor() {} translate() { return this } scale() { return this } rotate() { return this } }
globalThis.window = { devicePixelRatio: 1 }

const { Renderer } = await import('../render.js')

const secs = Number(process.argv[2] || 120)
const hero = process.argv[3] || 'ember'
const g = new Game()
g.setView(360, 520)
const R = new Renderer()
R.resize(fakeCanvas(), 360, 520, 1)
const mods = modsFromMeta({ ...DEFAULT_META })
g.reset({ hero, heat: 0, diff: DIFFICULTY.normal, mods, relics: RELIC_IDS, weapons: [...DEFAULT_META.weapons] })

for (const id of (process.env.RELICS || '').split(',').filter(Boolean)) g.applyChoice({ k: 'r', id })
let frames = 0, errors = 0
const seen = new Set()
while (g.state !== 'over' && g.t < secs && frames < 60 * 60 * 20) {
  if (g.state === 'levelup') { g.pick(0); continue }
  if (g.state === 'relic') { g.pick(0); continue }
  g.php = g.pmax; g.step(STEP)
  frames++
  try { R.draw(ctx0, g, frames / 60) } catch (e) {
    errors++
    const key = String(e.stack).split('\n').slice(0, 3).join('|')
    if (!seen.has(key)) { seen.add(key); console.log(`t=${g.t.toFixed(1)} elites=${[...Array(g.n).keys()].filter((i) => g.eel[i]).length}\n${e.stack}\n`) }
  }
}
console.log(`${frames} frames to t=${g.t.toFixed(1)}, state ${g.state}, ${errors} draw errors`)
