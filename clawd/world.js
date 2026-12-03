// The physics: what Claw'd can stand on, falling, landing and jumping. It knows nothing
// about Tinkr, only rectangles' top edges, so it can be tested on its own.
//
// A platform is { key, x, y, width }: a ledge from x to x + width at height y (y grows
// downwards). `key` says which thing it is, so Claw'd can ride it when it moves.
// A body is { x, y, vx, vy, on }: the middle of Claw'd's feet. `on` is the key of the
// platform underneath, or null while in the air.

export const GRAVITY = 1400
/** Fastest Claw'd can fall, and the fastest a fling can send them (pixels a second). */
const MAX_FALL = 2600
const MAX_THROW = 1900
/** After a throw: how much of the landing speed comes back as a bounce, how much sideways
 * speed survives it, and the slowest landing that still bounces. */
const BOUNCE = 0.45
const BOUNCE_SLIDE = 0.7
const BOUNCE_MIN = 300
/** A hand moving slower than this at release just drops Claw'd (pixels a second). */
const FLING_FROM = 600
/** How much of the hand's speed above that becomes throw speed. Higher feels punchier. */
const THROW_STRENGTH = 0.45
/** The hand's speed is measured over this long before release (milliseconds). */
export const FLING_WINDOW = 80

/**
 * How fast to throw. `samples` are where the hand has been, { x, y, time }, oldest first,
 * `time` in milliseconds; `release` is where and when the button came up.
 *
 * The hand's speed is the distance covered since about FLING_WINDOW before release,
 * divided by the time that really passed. Measuring up to the release itself means a
 * hand that had stopped reads as slow, and events arriving in a bunch can't inflate it.
 */
export function throwSpeed(samples, release) {
  const from = samples.findLast((s) => release.time - s.time >= FLING_WINDOW) ?? samples[0]
  const seconds = Math.max(0.03, (release.time - from.time) / 1000)
  const dx = release.x - from.x
  const dy = release.y - from.y
  const distance = Math.hypot(dx, dy)
  const hand = distance / seconds
  const speed = Math.min(MAX_THROW, Math.max(0, hand - FLING_FROM) * THROW_STRENGTH)
  const scale = speed / (distance || 1)
  return { vx: dx * scale, vy: dy * scale, hand }
}
/** A throw gets a parachute only if it's no faster than this, and no faster sideways
 * than the second number (pixels a second): beyond that it keeps its momentum. */
const CHUTE_MAX_SPEED = 700
const CHUTE_MAX_SIDEWAYS = 350
/** How fast Claw'd comes down under a parachute, and the shortest fall worth opening one. */
const CHUTE_FALL = 120
const CHUTE_ROOM = 90
/** Seconds of free fall before the parachute comes out, building up speed. */
const CHUTE_DELAY = 0.5
/** With this little room left it comes out early, so there's still time to slow down. */
const CHUTE_LATEST = 90
/** How sharply it brakes. Higher is more of a jolt. */
const CHUTE_BRAKE = 10

/** Is a throw at (vx, vy) gentle enough for a parachute? */
export const canChute = (vx, vy) => Math.hypot(vx, vy) <= CHUTE_MAX_SPEED && Math.abs(vx) <= CHUTE_MAX_SIDEWAYS

/** How far there is to fall before hitting something. */
const clearance = (body, platforms) =>
  Math.min(...platforms.filter((p) => covers(p, body.x) && p.y >= body.y).map((p) => p.y - body.y), Infinity)

/** A platform that moves further than this at once leaves Claw'd behind (it scrolled away). */
const RIDE = 40
/** These never leave Claw'd behind, nor does any platform marked `solid` (a pane's floor). */
const SOLID = new Set(['composer', 'bottom'])

export const covers = (p, x) => x >= p.x && x <= p.x + p.width

/**
 * Move the body on by `dt` seconds.
 * @returns {number} the speed of a landing that happened now, otherwise 0
 */
export function stepBody(body, platforms, dt, { width, ceiling = 0, still = false, splat = Infinity }) {
  if (body.on !== null) {
    const p = platforms.find((q) => q.key === body.on)
    if (p && covers(p, body.x) && (p.solid || SOLID.has(p.key) || Math.abs(p.y - body.y) <= RIDE)) {
      body.y = p.y
      return 0
    }
    // What was underfoot has gone.
    body.on = null
    body.vx = 0
    body.vy = 0
    body.chute = true
  }

  // Diving at the divider below: nothing in the pane being left is in the way.
  if (body.dive) platforms = platforms.filter((p) => p.pane !== body.dive)

  // Reduced motion: no flying about, just be on whatever is below.
  if (still) {
    const below = platforms.filter((p) => covers(p, body.x) && p.y >= body.y - 1).sort((a, b) => a.y - b.y)[0]
    const p = below ?? platforms.find((q) => q.key === 'bottom')
    if (p) Object.assign(body, { y: p.y, vx: 0, vy: 0, on: p.key, thrown: false, chute: false, open: false })
    return 0
  }

  const before = body.y
  // `chute` means Claw'd may use one; `open` that it's out. It opens on the way down.
  if (body.chute && !body.open && body.vy > 0) {
    // `fell` is how long Claw'd has been coming down, `fellFrom` the height it began at.
    if (!body.fell) [body.fell, body.fellFrom] = [0, body.y]
    body.fell += dt
    const room = clearance(body, platforms)
    const worthIt = body.y - body.fellFrom + room > CHUTE_ROOM
    const due = body.fell >= CHUTE_DELAY || (body.fell > 0.15 && room <= CHUTE_LATEST)
    if (worthIt && due && room > 30) body.open = true
  }
  if (body.open) {
    body.vy += (CHUTE_FALL - body.vy) * Math.min(1, dt * CHUTE_BRAKE)
    body.vx *= Math.max(0, 1 - dt * 1.5)
  } else body.vy = Math.min(body.vy + GRAVITY * dt, MAX_FALL)
  body.x += body.vx * dt
  body.y += body.vy * dt

  // A thrown Claw'd bounces off the top too. (Claw'd's own jumps may graze past it.)
  if (body.thrown && body.y < ceiling) [body.y, body.vy] = [ceiling, Math.abs(body.vy) * 0.6]

  // Bounce off the sides of the chat.
  if (body.x < 0) [body.x, body.vx] = [0, Math.abs(body.vx) * 0.6]
  if (body.x > width) [body.x, body.vx] = [width, -Math.abs(body.vx) * 0.6]

  if (body.vy < 0) return 0
  // Land on the highest ledge passed through on the way down. The bottom catches the rest.
  const hit = platforms
    .filter((p) => covers(p, body.x) && before <= p.y + 0.5 && body.y >= p.y)
    .sort((a, b) => a.y - b.y)[0]
  const p = hit ?? platforms.find((q) => q.key === 'bottom' && body.y >= q.y)
  if (!p) return 0
  const impact = body.vy
  // Thrown (or dropped by hand) and still going fast: bounce, a bit lower each time. Not
  // after a fall of `splat` or more from its highest point (`body.peak`): that's a flop.
  const flop = body.peak != null && p.y - body.peak >= splat
  if (body.thrown && impact > BOUNCE_MIN && !flop) {
    // No parachute for the bounces.
    Object.assign(body, { y: p.y, vx: body.vx * BOUNCE_SLIDE, vy: -impact * BOUNCE, chute: false, open: false })
    return impact
  }
  Object.assign(body, { y: p.y, vx: 0, vy: 0, on: p.key, thrown: false, chute: false, open: false, fell: 0, dive: null })
  return impact
}

/** Leap so as to come down at `x` on height `y`, rising a little above the higher end. */
export function jumpTo(body, x, y) {
  const apex = Math.min(body.y, y) - 24
  const vy = -Math.sqrt(2 * GRAVITY * (body.y - apex))
  const seconds = -vy / GRAVITY + Math.sqrt((2 * (y - apex)) / GRAVITY)
  Object.assign(body, { vx: (x - body.x) / seconds, vy, on: null, chute: false, open: false })
}

/**
 * A ledge just overhead where Claw'd is standing (a pill above the message box, say).
 * Claw'd hops up onto it instead of walking through it. Only platforms marked `step`
 * count: the others are places to visit, not things in the way.
 */
export function ledgeInTheWay(body, platforms, height) {
  if (body.on === null) return null
  return (
    platforms
      .filter((p) => p.step && p.key !== body.on && covers(p, body.x) && p.y < body.y - 4 && body.y - p.y <= height)
      .sort((a, b) => a.y - b.y)[0] ?? null
  )
}

/** Seconds the door takes to fade in or out, and to swing. */
const DOOR_FADE = 0.25
const DOOR_SWING = 0.35
export const DOOR_SECONDS = DOOR_FADE + DOOR_SWING

const unitRange = (v) => Math.max(0, Math.min(1, v))

/**
 * The door `t` seconds into a phase: "opening" (appears, then swings open), "through"
 * (stays open) or "closing" (swings shut, then vanishes). `alpha` is how visible it is,
 * `open` how far the leaf has swung, both 0 to 1.
 */
export function doorFrame(phase, t) {
  if (phase === 'opening') return { alpha: unitRange(t / DOOR_FADE), open: unitRange((t - DOOR_FADE) / DOOR_SWING) }
  if (phase === 'closing') return { alpha: unitRange((DOOR_SECONDS - t) / DOOR_FADE), open: unitRange(1 - t / DOOR_SWING) }
  return { alpha: 1, open: 1 }
}

/** The floor of a pane: where Claw'd's feet go. */
export const floorOf = (pane) => pane.y + pane.height - 3

/**
 * The panes you can walk to through a door: those just the other side of a divider on the
 * left or right, with floors at about the same height. `side` is 1 for right, -1 for left
 * and `divider` the middle of the gap.
 */
export function neighbours(pane, panes) {
  const found = []
  for (const other of panes) {
    if (other.id === pane.id || Math.abs(floorOf(other) - floorOf(pane)) > 40) continue
    for (const side of [1, -1]) {
      const gap = side > 0 ? other.x - (pane.x + pane.width) : pane.x - (other.x + other.width)
      if (gap < -2 || gap > 30) continue
      const edge = side > 0 ? pane.x + pane.width : pane.x
      found.push({ pane: other, side, divider: edge + (side * gap) / 2 })
    }
  }
  return found
}

/**
 * The panes just above or below: the ones reached by ladder or parachute. `left` to
 * `right` is the stretch the two share.
 */
export function stacked(pane, panes) {
  const found = []
  for (const other of panes) {
    const left = Math.max(pane.x, other.x)
    const right = Math.min(pane.x + pane.width, other.x + other.width)
    if (other.id === pane.id || right - left < 60) continue
    const above = pane.y - (other.y + other.height)
    const below = other.y - (pane.y + pane.height)
    if (above >= -2 && above <= 30) found.push({ pane: other, up: true, left, right })
    if (below >= -2 && below <= 30) found.push({ pane: other, up: false, left, right })
  }
  return found
}

/** The ways out of a pane: doors to the sides, ladder up, parachute down. */
export function waysFrom(pane, panes) {
  return [
    ...neighbours(pane, panes).map((d) => ({ ...d, kind: 'door' })),
    ...stacked(pane, panes).map((d) => ({ ...d, kind: d.up ? 'ladder' : 'drop' })),
  ]
}

/**
 * The shortest way from one pane to another: the list of ways to take, one a pane, or
 * null if there's none. Empty if `from` is `to`.
 */
export function route(from, to, panes) {
  const seen = new Set([from.id])
  // Breadth first, so the first route to arrive is a shortest one.
  const queue = [{ pane: from, path: [] }]
  for (const { pane, path } of queue) {
    if (pane.id === to.id) return path
    for (const way of waysFrom(pane, panes)) {
      if (seen.has(way.pane.id)) continue
      seen.add(way.pane.id)
      queue.push({ pane: way.pane, path: [...path, way] })
    }
  }
  return null
}

/** The throw speed that a hand moving at `hand` pixels a second gives. */
export const thrownAs = (hand) => Math.max(0, hand - FLING_FROM) * THROW_STRENGTH

/**
 * Dividers are walls: Claw'd only goes through one when moving at `needed` or faster.
 * `want` is where Claw'd's feet would go, `speed` how fast ({ x, y }), `home` the pane
 * Claw'd is in, and `size` how much room Claw'd takes ({ half, tall }).
 *
 * Returns where Claw'd really ends up and in which pane. `crossed` is set on getting
 * through, `blocked` on being held back; both are the spot on the divider, with `upright`
 * true for a divider that runs up and down.
 */
export function throughWalls(want, speed, home, panes, needed, size) {
  const within = (v, low, high) => (low > high ? (low + high) / 2 : Math.max(low, Math.min(v, high)))
  const inside = (p) => ({
    x: within(want.x, p.x + size.half, p.x + p.width - size.half),
    y: within(want.y, p.y + size.tall, floorOf(p)),
  })
  const middle = want.y - size.tall / 2
  const at = (x, y) => panes.find((p) => p.id !== home.id && x >= p.x && x <= p.x + p.width && y >= p.y && y <= p.y + p.height)
  // The pane Claw'd is heading into: where the middle would be, or just past the wall hit.
  let other = at(want.x, middle)
  if (!other) {
    if (want.x > home.x + home.width - size.half) other = at(home.x + home.width + 20, middle)
    else if (want.x < home.x + size.half) other = at(home.x - 20, middle)
    else if (want.y < home.y + size.tall) other = at(want.x, home.y - 20)
    else if (want.y > floorOf(home)) other = at(want.x, home.y + home.height + 20)
  }
  const upright = other
    ? other.x >= home.x + home.width - 2 || other.x + other.width <= home.x + 2
    : want.x < home.x + size.half || want.x > home.x + home.width - size.half
  const spot = () => ({
    x: upright ? (want.x < home.x + home.width / 2 ? home.x : home.x + home.width) : inside(home).x,
    y: upright ? inside(home).y - size.tall / 2 : middle < home.y + home.height / 2 ? home.y : home.y + home.height,
    upright,
  })

  // Only speed *towards* the other pane counts, or Claw'd would flicker straight back.
  const towards = other && (upright
    ? speed.x * Math.sign(other.x + other.width / 2 - (home.x + home.width / 2))
    : speed.y * Math.sign(other.y + other.height / 2 - (home.y + home.height / 2)))
  if (other && towards >= needed) {
    return { ...inside(other), pane: other, crossed: spot(), blocked: null }
  }
  const held = inside(home)
  const stopped = Math.abs(held.x - want.x) > 1 || want.y < home.y + size.tall - 1 || want.y > floorOf(home) + size.tall / 2
  return { ...held, pane: home, crossed: null, blocked: stopped ? spot() : null }
}

/**
 * Where the mouse pointer may be while it holds Claw'd in `pane`. `grab` is how far
 * Claw'd's feet are from the pointer ({ dx, dy }) and `size` as for `throughWalls`, so
 * the pointer stops exactly where Claw'd does. The extra pixel is because an area's far
 * edge is just outside it.
 */
export function holdArea(pane, grab, size) {
  const range = (low, high) => (low > high ? [(low + high) / 2, (low + high) / 2] : [low, high])
  const [left, right] = range(pane.x + size.half, pane.x + pane.width - size.half)
  const [top, bottom] = range(pane.y + size.tall, floorOf(pane))
  return { x: left - grab.dx, y: top - grab.dy, width: right - left + 1, height: bottom - top + 1 }
}

/** Can Claw'd get from here to (x, y) in one jump? */
export const reachable = (body, x, y) => body.y - y <= 200 && y - body.y <= 600 && Math.abs(x - body.x) <= 380

/**
 * A throw downwards fast enough to go through the divider under `pane` (needs a pane
 * there). Sets nothing: gives the value for `body.dive`.
 */
export const diveFrom = (pane, panes, vy, needed) =>
  pane && vy > 0 && vy >= needed && stacked(pane, panes).some((d) => !d.up) ? pane.id : null

/**
 * Call after each step of a diving body. Once it reaches the divider this gives the pane
 * it goes into and the spot for the portal. If it drifted past where there's a pane
 * below, it bounces off the floor instead.
 */
export function diveThrough(body, panes) {
  const home = panes.find((p) => p.id === body.dive)
  if (!home) {
    body.dive = null
    return null
  }
  if (body.y < floorOf(home)) return null
  body.dive = null
  const below = stacked(home, panes).find((d) => !d.up && body.x >= d.left && body.x <= d.right)
  if (!below) {
    body.y = floorOf(home)
    body.vy = -Math.abs(body.vy) * BOUNCE
    return null
  }
  return { pane: below.pane, spot: { x: body.x, y: home.y + home.height, upright: false } }
}

/** The glow stops just short of a pane's sides (pixels). */
const PANE_INSET = 2
/** Pixels between the points of the glow's line. */
const GLOW_STEP = 3

/**
 * The glowing edge under Claw'd, as points { x, y, alpha } along the ledge's outline: the
 * top, round the corners (`radius`) and on down the sides of a ledge `height` tall. It's
 * brightest under `x` and always fades right out at both ends: over `reach` pixels of
 * line, or less where the outline or the pane runs out sooner.
 */
export function glowPath(x, ledge, pane, radius, reach, height = 0) {
  const r = Math.max(0, Math.min(radius, ledge.width / 2))
  // Along the line's middle, a pixel inside the ledge.
  const top = ledge.y + 1
  const left = ledge.x + 1
  const right = ledge.x + ledge.width - 1
  const curve = Math.max(0, r - 1)
  const flat = Math.max(0, right - left - 2 * curve)
  const arc = (curve * Math.PI) / 2
  /** The straight part of each side, down to where the bottom corner would begin. */
  const side = Math.max(0, height - 2 * r)
  const length = 2 * side + 2 * arc + flat
  /** The point `d` pixels along: up the left side, across the top, down the right. */
  const at = (d) => {
    if (d < side) return { x: left, y: top + curve + (side - d) }
    let rest = d - side
    if (rest < arc) {
      const angle = Math.PI + rest / curve
      return { x: left + curve + Math.cos(angle) * curve, y: top + curve + Math.sin(angle) * curve }
    }
    rest -= arc
    if (rest <= flat) return { x: left + curve + rest, y: top }
    rest -= flat
    if (rest < arc) {
      const angle = Math.PI * 1.5 + rest / curve
      return { x: right - curve + Math.cos(angle) * curve, y: top + curve + Math.sin(angle) * curve }
    }
    return { x: right, y: top + curve + (rest - arc) }
  }
  const inPane = (d) => !pane || (at(d).x >= pane.x + PANE_INSET && at(d).x <= pane.x + pane.width - PANE_INSET)
  // Where along the line Claw'd is.
  const peak = side + arc + Math.max(0, Math.min(x - left - curve, flat))
  if (!inPane(peak)) return []
  /** How far the line can go from the peak, one way or the other. */
  const room = (way) => {
    let far = 0
    while (far < reach) {
      const next = Math.min(reach, far + GLOW_STEP)
      const d = peak + way * next
      if (d < 0 || d > length) return Math.max(far, Math.min(next, way < 0 ? peak : length - peak))
      if (!inPane(d)) return far
      far = next
    }
    return far
  }
  const before = room(-1)
  const after = room(1)
  const points = []
  const add = (offset, span) => points.push({ ...at(peak + offset), alpha: span ? Math.max(0, 1 - Math.abs(offset) / span) : 0 })
  const stepsBefore = Math.ceil(before / GLOW_STEP)
  const stepsAfter = Math.ceil(after / GLOW_STEP)
  for (let i = stepsBefore; i > 0; i--) add((-before * i) / stepsBefore, before)
  points.push({ ...at(peak), alpha: 1 })
  for (let i = 1; i <= stepsAfter; i++) add((after * i) / stepsAfter, after)
  return points
}

/** How far past a ledge's end Claw'd lands when stepping down off it (pixels). */
const STEP_OUT = 20

/**
 * The next step on the way down from ledge `here` towards `goalX` on the floor: walk to
 * `walkTo` on this ledge, then hop to (`landX`, `landY`), which is on the platform `key`.
 * Never more than a short hop sideways, so a long way is walked, not leapt.
 */
export function wayDown(here, platforms, floor, goalX) {
  const walkTo = Math.max(here.x + 4, Math.min(goalX, here.x + here.width - 4))
  let landX = walkTo
  if (goalX < here.x) landX = Math.max(here.x - STEP_OUT, goalX)
  if (goalX > here.x + here.width) landX = Math.min(here.x + here.width + STEP_OUT, goalX)
  const below =
    platforms
      .filter((p) => p.pane === here.pane && p.key !== here.key && covers(p, landX) && p.y > here.y + 2 && p.y <= floor.y)
      .sort((a, b) => a.y - b.y)[0] ?? floor
  return { walkTo, landX, landY: below.y, key: below.key }
}
