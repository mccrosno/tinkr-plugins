// Voxel Valley: where the frame's time goes, and what's being drawn. Also the view test that skips
// chunks outside the screen.

const KEEP = 120 // frames remembered

export class Perf {
  constructor() {
    this.on = false
    this.frames = [] // { gap, cpu, parts }
    this.parts = {}
    this.counts = {}
    this.cpu = 0
    this.last = 0
    this.shown = 0
  }

  /** Runs `fn`, adding its time to `name` for this frame. */
  time(name, fn) {
    if (!this.on) return fn()
    const t = performance.now()
    try {
      return fn()
    } finally {
      this.parts[name] = (this.parts[name] || 0) + performance.now() - t
    }
  }

  count(name, n = 1) {
    if (this.on) this.counts[name] = (this.counts[name] || 0) + n
  }

  /** Call at the end of each drawn frame; `start` is when its work began. */
  end(start, now = performance.now()) {
    if (!this.on) return
    // a long gap means the panel was idle or hidden, not a slow frame
    const gap = this.last && start - this.last < 1000 ? start - this.last : 0
    this.last = start
    if (gap) this.frames.push({ gap, cpu: now - start, parts: this.parts, counts: this.counts })
    if (this.frames.length > KEEP) this.frames.shift()
    this.parts = {}
    this.counts = {}
  }

  reset() {
    this.frames = []
    this.parts = {}
    this.counts = {}
    this.last = 0
  }

  /** Averages and worst cases over the remembered frames. */
  stats() {
    const n = this.frames.length
    if (!n) return null
    const gaps = this.frames.map((f) => f.gap).sort((a, b) => a - b)
    const avg = (get) => this.frames.reduce((s, f) => s + get(f), 0) / n
    const names = [...new Set(this.frames.flatMap((f) => Object.keys(f.parts)))]
    const gap = avg((f) => f.gap)
    return {
      fps: 1000 / gap,
      gap,
      slow: gaps[Math.floor((n - 1) * 0.95)],
      worst: gaps[n - 1],
      cpu: avg((f) => f.cpu),
      parts: names.map((name) => [name, avg((f) => f.parts[name] || 0), Math.max(...this.frames.map((f) => f.parts[name] || 0))]),
      counts: this.frames[n - 1].counts,
    }
  }

  /** The overlay's text. `info` is a list of extra lines about the world and graphics. */
  report(info = []) {
    const s = this.stats()
    if (!s) return ['Measuring…', ...info].join('\n')
    const ms = (v) => v.toFixed(1)
    const c = s.counts
    return [
      `${Math.round(s.fps)} fps · frame ${ms(s.gap)} ms · 95% under ${ms(s.slow)} ms · worst ${ms(s.worst)} ms`,
      `our code ${ms(s.cpu)} ms of each frame (the rest is the graphics card, or waiting for the screen)`,
      ...s.parts.map(([name, mean, max]) => `  ${name.padEnd(10)} ${ms(mean).padStart(5)} ms   worst ${ms(max)}`),
      `drawing ${c.chunks || 0} chunks · ${Math.round(c.triangles || 0).toLocaleString('en-US')} triangles · ${c.skipped || 0} chunks out of view`,
      `${Math.round(c.culled || 0).toLocaleString('en-US')} triangles left out as unseen · ${c.calls || 0} draw calls`,
      ...info,
    ].join('\n')
  }
}

/** The six planes of a view, from its column-major view-projection matrix. */
export function viewPlanes(m) {
  const row = (i) => [m[i], m[4 + i], m[8 + i], m[12 + i]]
  const w = row(3)
  const planes = []
  for (let i = 0; i < 3; i++) {
    const r = row(i)
    planes.push(w.map((v, k) => v + r[k]), w.map((v, k) => v - r[k]))
  }
  return planes
}

/** False only when the box is wholly outside one of the planes, so nothing visible is ever skipped. */
export function boxInView(planes, x0, y0, z0, x1, y1, z1) {
  for (const [a, b, c, d] of planes) {
    // the corner furthest along the plane's normal
    if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + d < 0) return false
  }
  return true
}
