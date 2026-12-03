// The picture: stations around a centre, drawn as SVG in a fixed 460 x 430 space that
// scales to whatever room the panel has.

import { strength, freshness } from './model.js'
import { createCard } from './card.js'

const NS = 'http://www.w3.org/2000/svg'
const WIDTH = 460
const CENTRE = { x: 230, y: 212 }
/** The drawing's height and usual width, and how far a wide panel may spread it. */
const VIEW = { top: 14, width: 412, height: 418 }
const MAX_SPREAD = 1.6
const NODE_R = 22
const CORE_R = 45
const FLIGHT_S = 0.8
const WAVE_S = 1.2
/** How often another dot leaves for a station where a call is still running. */
const STREAM_S = 1.2
/** A station keeps glowing this long after it was used. */
const GLOW_MS = 20000
/** What stays of an unused line to the centre, when they aren't to fade away. */
const FAINTEST = 0.14

/** The nodes sit evenly on an ellipse this big around the centre, the first at the top. */
const RING = { x: 176, y: 165 }

// Line icons on a 24 x 24 grid.
const ICONS = {
  you: 'M12 11a4 4 0 100-8 4 4 0 000 8M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7',
  model: 'M7 7h10v10H7zM10 10h4v4h-4zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  memory: 'M12 7.2a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4M5 20.2a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4M19 18.7a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4M10.9 6.9L6.1 16M13.5 6.7l4.4 7.9M7.2 17.8l9.6-1.1',
  files: 'M6 3h8l5 5v13H6zM14 3v5h5',
  shell: 'M4 6l6 6-6 6M13 18h7',
  network: 'M12 21a9 9 0 100-18 9 9 0 000 18M3 12h18M12 3c-6 5-6 13 0 18M12 3c6 5 6 13 0 18',
  browser: 'M3 5h18v14H3zM3 9h18M6 7h.01M9 7h.01',
  agents: 'M12 7.5a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4M5.5 20.9a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4M18.5 20.9a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4M12 7.5V12M12 12l-5 5M12 12l5 5',
  skills: 'M13 2L5 14h6l-1 8 9-12h-6z',
  hooks: 'M14 7.5a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4M14 7.5V15a4.5 4.5 0 01-9 0v-2',
}

function make(tag, attrs = {}, parent) {
  const el = document.createElementNS(NS, tag)
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
  parent?.append(el)
  return el
}

const set = (el, attrs) => {
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
}

/** A clock hand: an arc around (x, y) filled to `part` of a turn. */
function arc(x, y, r, part) {
  const a = Math.min(0.999, Math.max(0.02, part)) * Math.PI * 2
  return `M ${x} ${y - r} A ${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${x + r * Math.sin(a)} ${y - r * Math.cos(a)}`
}

/** The point `by` along the way from a to b. */
function toward(a, b, by) {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
  return { x: a.x + ((b.x - a.x) / length) * by, y: a.y + ((b.y - a.y) / length) * by }
}

/** A curve between two stations, bowed toward the centre: its path, and where `t` along it is. */
function curve(a, b) {
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  const control = { x: mid.x + (CENTRE.x - mid.x) * 0.45, y: mid.y + (CENTRE.y - mid.y) * 0.45 }
  // Opposite stations would draw straight through the middle: bend those aside.
  if (Math.hypot(mid.x - CENTRE.x, mid.y - CENTRE.y) < 30) {
    control.x += (b.y - a.y) * 0.3
    control.y -= (b.x - a.x) * 0.3
  }
  const from = toward(a, control, NODE_R + 5)
  const to = toward(b, control, NODE_R + 5)
  return {
    d: `M ${from.x} ${from.y} Q ${control.x} ${control.y} ${to.x} ${to.y}`,
    at(t) {
      const eased = 1 - (1 - t) ** 2
      const u = 1 - eased
      return {
        x: u * u * from.x + 2 * u * eased * control.x + eased * eased * to.x,
        y: u * u * from.y + 2 * u * eased * control.y + eased * eased * to.y,
      }
    },
  }
}

/** A dot with a fading tail. */
function comet(parent, kind) {
  const g = make('g', { class: 'lot-map-comet' }, parent)
  if (kind) g.setAttribute('data-kind', kind)
  const dots = [4.8, 3.8, 3, 2.2].map((r, i) => make('circle', { r, opacity: [1, 0.55, 0.32, 0.18][i] }, g))
  return {
    g,
    /** `at(t)` gives the point at t, 0 to 1. */
    place(t, at) {
      dots.forEach((dot, i) => {
        const p = at(Math.max(0, t - i * 0.055))
        set(dot, { cx: p.x, cy: p.y })
      })
    },
  }
}

/**
 * options: { nodes(), fadeSpokes(), pace(), now(), model(), coreName(), modelName(), contextWindow(), busy(), youAt(), still(), visible(), describe(id) }
 */
export function createMap(host, options) {
  const svg = make('svg', { preserveAspectRatio: 'xMidYMid meet' })
  host.append(svg)
  const card = createCard(host, svg, options.describe)
  const layers = {}
  let places = {}
  let core = null
  let flying = []
  let waves = []
  const streams = new Map() // station -> seconds until its next dot, while something runs there
  let agentDots = []
  let links = new Map() // "a|b" -> { line, flow, leg }
  let hopSeen = 0
  let frame = 0
  let last = 0
  let spread = 1
  /** Seconds of movement so far, which runs faster during a fast replay. */
  let moved = 0

  /** How much wider than usual to place the stations, for the room there is. */
  function spreadNow() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return 1
    const wanted = width / height / (VIEW.width / VIEW.height)
    return Math.round(Math.max(1, Math.min(MAX_SPREAD, wanted)) * 20) / 20
  }

  function build() {
    spread = spreadNow()
    set(svg, { viewBox: `${CENTRE.x - (VIEW.width * spread) / 2} ${VIEW.top} ${VIEW.width * spread} ${VIEW.height}` })
    svg.replaceChildren()
    flying = []
    waves = []
    streams.clear()
    agentDots = []
    links = new Map()
    // Moves made before this drawing aren't animated again.
    hopSeen = options.model().hop?.n ?? 0
    places = {}
    for (const name of ['orbits', 'spokes', 'route', 'effects', 'stations', 'centre']) layers[name] = make('g', {}, svg)
    for (const r of [72, 118, 160]) make('circle', { class: 'lot-map-orbit', cx: CENTRE.x, cy: CENTRE.y, r }, layers.orbits)

    const flip = options.youAt() === 'bottom'
    const all = options.nodes()
    for (const [i, node] of all.entries()) {
      const { id } = node
      const angle = (i / all.length) * Math.PI * 2 - Math.PI / 2
      const x = CENTRE.x + RING.x * Math.cos(angle) * spread
      const y = CENTRE.y + RING.y * Math.sin(angle) * (flip ? -1 : 1)
      const at = { x, y }
      const from = toward(CENTRE, at, CORE_R + 4)
      const to = toward(at, CENTRE, NODE_R)
      const spoke = make('line', { class: 'lot-map-spoke', x1: from.x, y1: from.y, x2: to.x, y2: to.y }, layers.spokes)
      if (id === 'memory') spoke.setAttribute('data-memory', '')
      const flow = make('line', { class: 'lot-map-flow', x1: from.x, y1: from.y, x2: to.x, y2: to.y }, layers.spokes)
      const g = make('g', { class: 'lot-map-station', 'data-station': id, 'data-node': id }, layers.stations)
      set(g, { tabindex: 0, role: 'button', 'aria-label': node.name })
      const halo = make('circle', { class: 'lot-map-halo', cx: x, cy: y, r: NODE_R + 10, opacity: 0 }, g)
      const hands = [make('path', { class: 'lot-map-hand' }, g), make('path', { class: 'lot-map-hand', opacity: 0.55 }, g)]
      make('circle', { class: 'lot-map-node', cx: x, cy: y, r: NODE_R }, g)
      if (node.added) {
        // An added node shows its first letter instead of an icon.
        make('text', { class: 'lot-map-letter', x, y: y + 6 }, g).textContent = node.name[0].toUpperCase()
      } else make('path', { class: 'lot-map-icon', d: ICONS[id], transform: `translate(${x - 11} ${y - 11}) scale(0.92)` }, g)
      const name = make('text', { class: 'lot-map-name', x, y: y + NODE_R + 15 }, g)
      name.textContent = node.name
      const count = make('text', { class: 'lot-map-count', x, y: y + NODE_R + 28 }, g)
      const many = make('g', { class: 'lot-map-many' }, g)
      make('circle', { cx: x + 19, cy: y - 18, r: 10 }, many)
      const manyText = make('text', { x: x + 19, y: y - 14.5 }, many)
      const badge = make('g', { class: 'lot-map-badge' }, g)
      make('circle', { cx: x - 18, cy: y - 18, r: 8.5 }, badge)
      const badgeText = make('text', { x: x - 18, y: y - 14.5 }, badge)
      places[id] = { ...at, spoke, flow, g, halo, hands, count, many, manyText, badge, badgeText }
    }

    const c = make('g', { class: 'lot-map-core', 'data-node': 'claude' }, layers.centre)
    set(c, { tabindex: 0, role: 'button', 'aria-label': options.coreName() })
    const halo = make('circle', { class: 'lot-map-core-halo', cx: CENTRE.x, cy: CENTRE.y, r: CORE_R + 8 }, c)
    make('circle', { class: 'lot-map-track', cx: CENTRE.x, cy: CENTRE.y, r: CORE_R }, c)
    make('circle', { class: 'lot-map-centre', cx: CENTRE.x, cy: CENTRE.y, r: CORE_R - 5 }, c)
    const ring = make('path', { class: 'lot-map-ring' }, c)
    const pct = make('text', { class: 'lot-map-pct', x: CENTRE.x, y: CENTRE.y - 18 }, c)
    const name = make('text', { class: 'lot-map-name-core', x: CENTRE.x, y: CENTRE.y + 4 }, c)
    const sub = make('text', { class: 'lot-map-model', x: CENTRE.x, y: CENTRE.y + 21 }, c)
    core = { g: c, halo, ring, pct, name, sub }
    update()
  }

  /** Bring everything that isn't moving up to date. */
  function update() {
    if (!core) return
    const m = options.model()
    const now = options.now()
    const runningAt = {}
    for (const call of m.running.values()) (runningAt[call.station] ??= []).push(call)
    const most = Math.max(1, ...Object.values(m.count))

    for (const [id, p] of Object.entries(places)) {
      const calls = runningAt[id] ?? []
      const used = m.count[id] ?? 0
      const lit = calls.length > 0 || (id === 'agents' && m.subagents > 0)
      const heat = lit ? 1 : Math.max(0, 1 - (now - (m.last[id] ?? 0)) / GLOW_MS)
      const errors = m.errors[id] ?? 0
      p.g.toggleAttribute('data-lit', lit)
      p.g.toggleAttribute('data-warm', heat > 0)
      p.g.toggleAttribute('data-used', used > 0)
      p.g.toggleAttribute('data-failed', errors > 0)
      p.g.style.setProperty('--lot-map-heat', `${Math.round(heat * 100)}%`)
      p.halo.setAttribute('opacity', heat * 0.22)
      // The line to the centre: wider and brighter the more it's used, fading when idle.
      const share = strength(used, most)
      const fresh = lit ? 1 : used ? freshness(now - (m.last[id] ?? 0), share) : 0
      const solid = lit ? 1 : (0.3 + 0.65 * share) * fresh
      p.spoke.toggleAttribute('data-lit', lit)
      p.spoke.style.setProperty('--lot-map-use', `${Math.round(share * 75)}%`)
      p.spoke.style.strokeWidth = Math.max(lit ? 2.5 : 1, 1 + 4 * share)
      p.spoke.style.opacity = options.fadeSpokes() ? solid : Math.max(FAINTEST, solid)
      shimmer(p.flow, share, lit || heat > 0)
      p.count.textContent = used || ''
      p.many.style.display = calls.length > 1 ? '' : 'none'
      p.manyText.textContent = `×${calls.length}`
      p.badge.style.display = errors ? '' : 'none'
      p.badgeText.textContent = errors > 9 ? '9+' : errors || ''
      const since = calls.length ? Math.min(...calls.map((c) => c.since)) : 0
      const minutes = (now - since) / 60000
      p.hands[0].setAttribute('d', since ? arc(p.x, p.y, NODE_R + 5, minutes % 1) : '')
      p.hands[1].setAttribute('d', since && minutes >= 1 ? arc(p.x, p.y, NODE_R + 9, (minutes / 10) % 1) : '')
      if (id === 'memory') {
        const { asked, unasked } = m.memory
        p.count.textContent = asked || unasked ? `${asked}${unasked ? `  ↓${unasked}` : ''}` : ''
      }

      // A call that is still running keeps sending dots. Those on their way finish the
      // trip after it ends.
      const streaming = calls.length > 0 && !options.still()
      if (streaming && !streams.has(id)) streams.set(id, STREAM_S)
      else if (!streaming) streams.delete(id)
    }

    const limit = options.contextWindow()
    const part = limit ? Math.min(1, m.context / limit) : 0
    core.ring.setAttribute('d', part > 0 ? arc(CENTRE.x, CENTRE.y, CORE_R, part) : '')
    core.ring.setAttribute('data-level', part >= 0.9 ? 'danger' : part >= 0.7 ? 'warn' : 'ok')
    core.g.toggleAttribute('data-busy', options.busy())
    core.pct.textContent = m.context ? `${Math.round(part * 100)}%` : ''
    core.name.textContent = options.coreName()
    core.sub.textContent = options.modelName()

    drawLinks()
    drawAgents()
    card.update()
    if (streams.size) run()
  }

  /** Light running along a much used line while work is going on. */
  function shimmer(el, share, recent) {
    const on = recent && share > 0.35 && options.busy() && !options.still()
    el.toggleAttribute('data-on', on)
    if (!on) return
    // Rounded, so the animation isn't restarted by every small change.
    el.style.animationDuration = `${(Math.round((2.2 - 1.6 * share) * 5) / 5 / options.pace()).toFixed(2)}s`
    el.style.strokeWidth = (1 + 2 * share).toFixed(1)
  }

  /** The curved lines between stations that work has moved between. */
  function drawLinks() {
    const m = options.model()
    const now = options.now()
    const all = Object.entries(m.links)
    const most = Math.max(1, ...all.map(([, link]) => link.count))
    const hop = m.hop && m.hop.n !== hopSeen ? m.hop : null
    hopSeen = m.hop?.n ?? 0

    for (const [key, link] of all) {
      // A removed node takes its lines with it.
      if (!places[link.a] || !places[link.b]) continue
      const share = strength(link.count, most)
      const fresh = freshness(now - link.last, share)
      let drawn = links.get(key)
      if (fresh <= 0) {
        if (drawn) {
          drawn.line.remove()
          drawn.flow.remove()
          links.delete(key)
        }
        continue
      }
      const moving = hop?.key === key && options.visible() && !options.still() && now - hop.at < 5000
      if (!drawn) {
        const leg = curve(places[link.a], places[link.b])
        const line = make('path', { class: 'lot-map-route', d: leg.d, pathLength: 1 }, layers.route)
        const flow = make('path', { class: 'lot-map-flow', d: leg.d }, layers.route)
        if (moving) {
          line.setAttribute('data-new', '')
          line.style.animationDuration = `${0.7 / options.pace()}s`
        }
        drawn = { line, flow, leg }
        links.set(key, drawn)
      }
      drawn.line.style.setProperty('--lot-map-use', `${Math.round(share * 75)}%`)
      drawn.line.style.strokeWidth = 0.8 + 3.4 * share
      drawn.line.style.opacity = (0.25 + 0.6 * share) * fresh
      shimmer(drawn.flow, share, now - link.last < 30000)
      if (moving) {
        // A dot runs the way the work went, which may be from the curve's far end.
        const back = hop.from !== link.a
        const at = drawn.leg.at
        launch(back ? (t) => at(1 - t) : at)
        run()
      }
    }
  }

  function drawAgents() {
    if (!places.agents) return
    const wanted = Math.min(8, options.model().subagents)
    while (agentDots.length > wanted) agentDots.pop().remove()
    while (agentDots.length < wanted) agentDots.push(make('circle', { class: 'lot-map-agent', r: 3.5 }, places.agents.g))
    placeAgents(moved)
    if (wanted && !options.still()) run()
  }

  function placeAgents(seconds) {
    const p = places.agents
    const turn = options.still() ? 0 : seconds * 1.6
    agentDots.forEach((dot, i) => {
      const a = turn + (i / agentDots.length) * Math.PI * 2
      set(dot, { cx: p.x + (NODE_R + 8) * Math.cos(a), cy: p.y + (NODE_R + 8) * Math.sin(a) })
    })
  }

  /** Send a dot along `at(t)`, t from 0 to 1. */
  function launch(at, kind, to) {
    const dot = comet(layers.effects, kind)
    dot.place(0, at)
    flying.push({ dot, at, to, age: 0 })
  }

  /** The way along a spoke from `from` to `to`, `side` pixels off it in the middle. */
  function along(from, to, side = 0) {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
    const dx = (-(to.y - from.y) / length) * side
    const dy = ((to.x - from.x) / length) * side
    return (t) => {
      const eased = 1 - (1 - t) ** 2
      const bulge = Math.sin(t * Math.PI)
      return { x: from.x + (to.x - from.x) * eased + dx * bulge, y: from.y + (to.y - from.y) * eased + dy * bulge }
    }
  }

  function effect(fx) {
    if (!core || !options.visible() || options.still()) return
    if (fx.type === 'pulse') {
      const p = places[fx.station]
      if (!p) return
      const from = fx.back ? p : CENTRE
      const to = fx.back ? CENTRE : p
      // Calls made together fly side by side.
      const alike = flying.filter((f) => f.to === to && f.age < 0.1).length
      launch(along(from, to, (alike % 2 ? 1 : -1) * Math.ceil(alike / 2) * 11), fx.kind, to)
    } else {
      const p = fx.station ? places[fx.station] : null
      for (const spot of [CENTRE, p].filter(Boolean)) {
        const el = make('circle', { class: 'lot-map-wave', cx: spot.x, cy: spot.y, 'data-kind': fx.kind }, layers.effects)
        waves.push({ el, from: spot === CENTRE ? CORE_R : NODE_R, to: fx.kind === 'done' ? WIDTH / 2 : CORE_R * 1.8, age: 0 })
      }
    }
    run()
  }

  function step(now) {
    frame = 0
    const seconds = Math.min(0.1, (now - last) / 1000) * options.pace()
    last = now
    moved += seconds
    flying = flying.filter((f) => {
      f.age += seconds
      const t = f.age / FLIGHT_S
      f.dot.place(Math.min(1, t), f.at)
      // The tail takes a moment longer to arrive.
      if (t >= 1.18) f.dot.g.remove()
      return t < 1.18
    })
    waves = waves.filter((w) => {
      w.age += seconds
      const t = Math.min(1, w.age / WAVE_S)
      set(w.el, { r: w.from + (w.to - w.from) * t, opacity: 1 - t })
      if (t >= 1) w.el.remove()
      return t < 1
    })
    for (const [id, wait] of streams) {
      const left = wait - seconds
      if (left <= 0) launch(along(CENTRE, places[id]), id === 'memory' ? 'memory' : undefined, places[id])
      streams.set(id, left <= 0 ? STREAM_S : left)
    }
    if (agentDots.length) placeAgents(moved)
    const moving = flying.length || waves.length || streams.size || (agentDots.length && !options.still())
    if (options.visible() && moving) frame = requestAnimationFrame(step)
  }

  function run() {
    if (frame || !options.visible()) return
    last = performance.now()
    frame = requestAnimationFrame(step)
  }

  build()
  // A new shape of panel places the stations again.
  const observer = new ResizeObserver(() => spreadNow() !== spread && build())
  observer.observe(host)

  return {
    update,
    rebuild: build,
    effect,
    /** Light "You" a little, without a line to it. */
    typing(on) {
      places.you?.g.toggleAttribute('data-typing', on)
    },
    dispose() {
      observer.disconnect()
      card.dispose()
      cancelAnimationFrame(frame)
      svg.remove()
    },
  }
}
