// Climbing gear: the ways Claw'd gets up to something too high to jump to (a box in a
// pane, or the pane above). index.js decides *where* to climb and walks Claw'd to the
// spot; then the chosen gear takes over for three phases:
//
//   'raise'   getting ready (the ladder grows, the hook is thrown, the balloon fills).
//             Lasts `raise` seconds. `lift(t, unit)` may hold Claw'd's feet off the floor.
//   'climb'   Claw'd goes up. `climbSpeed` says how fast (pixels a second, upwards), and
//             `path(k)` the shape of the way up (k goes 0 to 1). Straight by default.
//   'stepOff' Claw'd is on top; the gear goes away. Lasts `fade` seconds.
//
// `angle` lets gear reach things off to the side (degrees from straight up): Claw'd then
// goes up on the slant. `maxHeight` (pixels) is the highest climb it's used for.
//
// To add a way of climbing: add an entry to GEAR with those, a `draw` function and a
// `label`, and add it as an option of the "Climbing gear" setting in plugin.json. Nothing
// in index.js needs to change. "Claw'd: show climbing gear" shows every entry in action.

import { drawLadder } from './art.js'

const GREY = '#9aa0a8'
const DARK = '#2b2f38'
const STEEL = '#c3ccd2'
const ROPE = '#c49a62'
const RED = '#e5484d'
const DEEP_RED = '#a8303a'
const YELLOW = '#ffcc33'
const ORANGE = '#ff8a3d'
const WHITE = '#fbf7ee'
const GREEN = '#5bb85d'
const DEEP_GREEN = '#2f7d3b'
const BLUE = '#4aa3ff'
const NAVY = '#33407a'

/**
 * What `draw` gets, every frame of the three phases (pixels, in the canvas's coordinates):
 * - x, bottom:     where Claw'd set off from, and that floor's height
 * - topX, top:     where the climb ends (topX is x unless the gear has an `angle`)
 * - feetX, feet:   where Claw'd's feet are now; dir: which way Claw'd faces (1 or -1)
 * - unit:          the size of one of Claw'd's pixels
 * - phase, t:      'raise' | 'climb' | 'stepOff', and seconds into it
 * - k:             how far up the climb is, 0 to 1 (0 before it, 1 after)
 * - still:         reduced motion is on: nothing should flicker or swing
 *
 * @typedef {{ x: number, bottom: number, topX: number, top: number, feetX: number, feet: number,
 *   dir: number, unit: number, phase: string, t: number, k: number, still: boolean }} GearFrame
 *
 * @typedef {{
 *   label: string,
 *   weight: number,
 *   angle?: number,
 *   maxHeight?: number,
 *   raise: number,
 *   fade: number,
 *   climbSpeed: (height: number, walkSpeed: number) => number,
 *   path?: (k: number) => { x: number, y: number },
 *   lift?: (t: number, unit: number) => number,
 *   pose: 'climbing' | 'held',
 *   draw: (ctx: CanvasRenderingContext2D, f: GearFrame) => void,
 * }} Gear
 */

/** Square pixels of size `u` along a line, for ropes and strings. */
function dotted(ctx, from, to, u, color) {
  ctx.fillStyle = color
  const size = Math.max(1, Math.round(u / 2))
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  for (let d = 0; d < length; d += size) {
    const k = d / (length || 1)
    ctx.fillRect(Math.round(from.x + (to.x - from.x) * k - size / 2), Math.round(from.y + (to.y - from.y) * k), size, size)
  }
}

/** A rectangle measured in units from (ox, oy). */
const block = (ctx, ox, oy, u) => (x, y, w, h, color) => {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(ox + x * u), Math.round(oy + y * u), w * u, h * u)
}

/** 0 → 1 fast, then slowing down. */
const easeOut = (k) => 1 - (1 - k) * (1 - k)

/** @type {Record<string, Gear>} */
export const GEAR = {
  ladder: {
    label: 'Ladder',
    weight: 3, // how often it's picked when the setting is "A bit of everything"
    angle: 0,
    raise: 0.6,
    fade: 0.5,
    // Tall climbs go faster, so it never takes more than a few seconds.
    climbSpeed: (height, walkSpeed) => Math.max(walkSpeed * 2.5, height / 5),
    pose: 'climbing', // hand over hand
    draw(ctx, f) {
      drawLadder(ctx, {
        x: f.x,
        bottom: f.bottom,
        top: f.top,
        unit: f.unit,
        grow: f.phase === 'raise' ? Math.min(1, f.t / this.raise) : 1,
        alpha: f.phase === 'stepOff' ? Math.max(0, 1 - f.t / this.fade) : 1,
      })
    },
  },

  grapple: {
    label: 'Grappling hook',
    weight: 2,
    angle: 30, // can catch things up to 30 degrees off straight up
    raise: 0.45, // the hook flying up
    fade: 0.35, // the hook put away
    // Reeled up quickly: about a second whatever the height.
    climbSpeed: (height, walkSpeed) => Math.max(walkSpeed * 6, height / 1.1),
    pose: 'held', // dangling from the rope
    draw(ctx, f) {
      const u = f.unit
      const hands = { x: f.feetX, y: f.feet - 9 * u }
      const top = { x: f.topX, y: f.top }
      let hook = top
      let alpha = 1
      if (f.phase === 'raise') {
        // Thrown from the hands, slowing as it reaches the edge.
        const e = easeOut(f.still ? 1 : Math.min(1, f.t / this.raise))
        hook = { x: hands.x + (top.x - hands.x) * e, y: hands.y + (top.y - hands.y) * e }
      }
      if (f.phase === 'stepOff') alpha = 1 - Math.min(1, f.t / this.fade)
      ctx.save()
      ctx.globalAlpha = alpha
      // The rope is in by the time Claw'd is up.
      if (f.phase !== 'stepOff') dotted(ctx, hands, hook, u, ROPE)
      // A shank with two prongs, caught over the edge.
      const r = block(ctx, hook.x, hook.y, u)
      r(-0.5, -3, 1, 3, GREY)
      r(-2, -3, 4, 1, GREY)
      r(-2, -4, 1, 1, GREY)
      r(1, -4, 1, 1, GREY)
      r(-0.5, -1, 1, 1, DARK)
      ctx.restore()
    },
  },

  beanstalk: {
    label: 'Beanstalk',
    weight: 2,
    angle: 0,
    raise: 1.1, // a bean planted, then the stalk shooting up
    fade: 0.7, // the stalk shrinking back into the ground
    climbSpeed: (height, walkSpeed) => Math.max(walkSpeed * 2, height / 4),
    pose: 'climbing',
    draw(ctx, f) {
      const u = f.unit
      const full = f.bottom - f.top + 4 * u // a little above the edge
      let grown = full
      if (f.phase === 'raise') grown = f.still ? full : full * easeOut(Math.max(0, (f.t - 0.25) / (this.raise - 0.25)))
      if (f.phase === 'stepOff') grown = full * (1 - Math.min(1, f.t / this.fade))
      const r = block(ctx, f.x, f.bottom, u)
      // The bean, before anything grows.
      if (f.phase === 'raise' && f.t < 0.25) {
        r(-1, -1, 2, 1, DEEP_GREEN)
        return
      }
      if (grown <= 0) return
      // The stalk wiggles a little from side to side on its way up.
      const step = 2 * u
      for (let y = 0; y < grown; y += step) {
        const sway = Math.round(Math.sin(y / (14 * u)) * 1)
        const h = Math.min(step, grown - y)
        ctx.fillStyle = DEEP_GREEN
        ctx.fillRect(Math.round(f.x + (sway - 1) * u), Math.round(f.bottom - y - h), 2 * u, h)
        ctx.fillStyle = GREEN
        ctx.fillRect(Math.round(f.x + sway * u - u / 2), Math.round(f.bottom - y - h), u, h)
        // A leaf every so often, on alternate sides.
        const n = Math.round(y / step)
        if (n % 5 === 2 && y + step < grown) {
          const side = n % 10 === 2 ? 1 : -1
          const lx = f.x + (sway + (side > 0 ? 1 : -4)) * u
          ctx.fillStyle = GREEN
          ctx.fillRect(Math.round(lx), Math.round(f.bottom - y - 2 * u), 3 * u, u)
          ctx.fillRect(Math.round(lx + (side > 0 ? u : 0)), Math.round(f.bottom - y - 3 * u), 2 * u, u)
        }
      }
      // A curl at the very top.
      if (grown >= full) {
        const tip = block(ctx, f.x, f.bottom - grown, u)
        tip(0, -2, 1, 2, GREEN)
        tip(1, -3, 2, 1, GREEN)
        tip(3, -2, 1, 1, GREEN)
      }
    },
  },

  balloon: {
    label: 'Balloon',
    weight: 1.5,
    angle: 15, // drifts a little with the breeze
    raise: 0.9, // blowing it up
    fade: 1.2, // let go of: it floats away
    // A gentle float, the slowest way up.
    climbSpeed: (height, walkSpeed) => Math.max(walkSpeed * 1.5, height / 6),
    // A bit of sway on the way up.
    path: (k) => ({ x: k + Math.sin(k * Math.PI * 2) * 0.08, y: k }),
    pose: 'held',
    draw(ctx, f) {
      const u = f.unit
      // Held up in the hand on the side Claw'd faces.
      const hand = { x: f.feetX + f.dir * 7 * u, y: f.feet - 7 * u }
      let size = 1
      let knot = { x: hand.x, y: hand.y - 10 * u }
      let alpha = 1
      if (f.phase === 'raise') size = f.still ? 1 : 0.25 + 0.75 * easeOut(Math.min(1, f.t / this.raise))
      if (f.phase === 'climb' && !f.still) knot.x += Math.sin(f.t * 3) * u
      if (f.phase === 'stepOff') {
        // Let go: up and away with the string trailing.
        const k = Math.min(1, f.t / this.fade)
        knot = { x: hand.x + k * 6 * u, y: hand.y - 10 * u - k * 60 * u }
        alpha = 1 - k
      }
      ctx.save()
      ctx.globalAlpha = alpha
      const tail = f.phase === 'stepOff' ? { x: knot.x - u, y: knot.y + 8 * u } : hand
      dotted(ctx, tail, knot, u, WHITE)
      // A round balloon, built from rows, with a shine and a knot.
      const r = block(ctx, knot.x, knot.y, u)
      const rows = [4, 6, 8, 9, 10, 10, 10, 9, 8, 6, 3].map((w) => Math.max(1, Math.round(w * size)))
      rows.forEach((w, i) => {
        const y = -(rows.length - i) * size
        r(-w / 2, y, w, Math.max(1, size), RED)
      })
      if (size > 0.6) {
        r(-3, -9 * size, 2, 2, '#ff9aa0')
        r(-0.5, 0, 1, 1, DEEP_RED)
      }
      ctx.restore()
    },
  },

  jetpack: {
    label: 'Jetpack',
    weight: 1.5,
    angle: 20,
    raise: 0.5, // strapping in and a sputter or two
    fade: 0.6, // a puff of smoke, and it's put away
    climbSpeed: (height, walkSpeed) => Math.max(walkSpeed * 5, height / 1.4),
    // Off the ground slowly, then full thrust.
    path: (k) => ({ x: k * k, y: k * k * (3 - 2 * k) }),
    pose: 'held',
    draw(ctx, f) {
      const u = f.unit
      // On Claw'd's back: behind, on the side away from where it faces.
      const packX = f.feetX - f.dir * 8 * u
      const r = block(ctx, packX, f.feet, u)
      let alpha = 1
      if (f.phase === 'stepOff') alpha = 1 - Math.min(1, f.t / this.fade)
      ctx.save()
      ctx.globalAlpha = alpha
      // Two tanks with a strap.
      r(-2, -10, 4, 6, STEEL)
      r(-2, -10, 4, 1, WHITE)
      r(-1, -10, 2, 6, GREY)
      r(-2, -4, 1, 1, DARK)
      r(1, -4, 1, 1, DARK)
      r(f.dir > 0 ? 2 : -3, -8, 1, 1, NAVY)
      ctx.restore()
      // The flame: a sputter while getting ready, a long roar on the way up.
      const flicker = f.still ? 0 : Math.floor(f.t * 20) % 3
      let flame = 0
      if (f.phase === 'raise') flame = f.t > this.raise * 0.5 ? 1 + (flicker === 0 ? 1 : 0) : flicker === 0 ? 1 : 0
      if (f.phase === 'climb') flame = 5 + flicker * 2
      if (flame) {
        for (const side of [-1, 0.5]) {
          r(side - 0.5, -3, 1.5, flame, ORANGE)
          r(side - 0.5, -3, 1.5, Math.max(1, flame - 2), YELLOW)
          if (flame > 2) r(side - 0.25, -3 + flame, 1, 1, RED)
        }
      }
      // Smoke puffs drifting up and away at the top.
      if (f.phase === 'stepOff' && !f.still) {
        const k = Math.min(1, f.t / this.fade)
        ctx.save()
        ctx.globalAlpha = 0.6 * (1 - k)
        const smoke = block(ctx, packX, f.feet - k * 12 * u, u)
        smoke(-3 - k * 3, -2, 3, 2, '#d8dde2')
        smoke(1 + k * 2, -4, 2, 2, '#d8dde2')
        smoke(-1, -1 - k * 2, 2, 2, '#eef1f4')
        ctx.restore()
      }
    },
  },

  trampoline: {
    label: 'Trampoline',
    weight: 1.5,
    angle: 35, // a big bouncy arc
    maxHeight: 520, // there's only so much bounce in it
    raise: 1.2, // set it up, then two bounces to build height
    fade: 0.5, // folded away
    climbSpeed: (height, walkSpeed) => Math.max(walkSpeed * 6, height / 0.9),
    // Up past the edge and down onto it.
    path: (k) => ({ x: k, y: k * (3.13 - 2.13 * k) }),
    // Standing on the mat, then two bounces before the big one.
    lift(t, u) {
      const mat = 4 * u
      if (t < 0.3) return mat
      const k = ((t - 0.3) / 0.9) * 2
      return mat + Math.abs(Math.sin(k * Math.PI)) * (6 + 6 * Math.floor(k)) * u
    },
    pose: 'held', // flying through the air
    draw(ctx, f) {
      const u = f.unit
      const r = block(ctx, f.x, f.bottom, u)
      let alpha = 1
      let unfold = 1
      if (f.phase === 'raise') unfold = f.still ? 1 : Math.min(1, f.t / 0.3)
      if (f.phase === 'stepOff') alpha = 1 - Math.min(1, f.t / this.fade)
      // The mat sags when Claw'd lands on it.
      const landed = f.phase === 'raise' && f.t > 0.3 && f.bottom - f.feet <= 5 * u
      const sag = landed ? 1 : 0
      const half = Math.max(2, Math.round(8 * unfold))
      ctx.save()
      ctx.globalAlpha = alpha
      // Legs, splayed out.
      r(-half, -3, 1, 3, DARK)
      r(half - 1, -3, 1, 3, DARK)
      r(-half - 1, -1, 1, 1, DARK)
      r(half, -1, 1, 1, DARK)
      // The frame, with springs to the mat.
      r(-half, -4, 1, 1, BLUE)
      r(half - 1, -4, 1, 1, BLUE)
      for (let x = -half + 1; x < half - 1; x += 2) r(x, -4, 1, 1, GREY)
      // The mat, a little in from the frame.
      r(-half + 2, -4 + sag, half * 2 - 4, 1, NAVY)
      r(-half + 1, -5, half * 2 - 2, 1, BLUE)
      ctx.restore()
    },
  },
}

/**
 * The gears for a climb of `height` pixels, best first: the one the setting names (when
 * it can do this climb), else every gear that can, in a random order by weight.
 */
export function gearChoices(setting, height = 0) {
  const can = (name) => (GEAR[name].maxHeight ?? Infinity) >= height
  if (GEAR[setting] && can(setting)) return [setting]
  const pool = Object.keys(GEAR).filter(can)
  const out = []
  while (pool.length) {
    let roll = Math.random() * pool.reduce((sum, n) => sum + GEAR[n].weight, 0)
    const i = Math.max(0, pool.findIndex((n) => (roll -= GEAR[n].weight) < 0))
    out.push(...pool.splice(i, 1))
  }
  // A gear the setting names that can't make this climb: the ladder can make any.
  return out.length ? out : ['ladder']
}

/** Pick one gear for a climb of `height` pixels. */
export const pickGear = (setting, height) => gearChoices(setting, height)[0]

/** Where Claw'd is, `k` (0 to 1) of the way up a climb from (x, bottom) to (topX, top). */
export function climbPoint(gear, from, to, k) {
  const p = gear.path ? gear.path(k) : { x: k, y: k }
  return { x: from.x + (to.x - from.x) * p.x, y: from.y + (to.y - from.y) * p.y }
}
