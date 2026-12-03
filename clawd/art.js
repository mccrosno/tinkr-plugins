// Claw'd's artwork. Everything is drawn on a grid of "units" (one unit = one chunky pixel).
// x is measured from the middle of Claw'd, y upwards from the floor as negative numbers.
// Nothing here keeps state: the same time and mood always give the same picture.

const SKIN = '#d97757'
const SHADE = '#b85c40'
const INK = '#1f1410'
const WHITE = '#fbf7ee'
const OUTLINE = '#3a2a22'
const GREY = '#9aa0a8'
const DARK = '#2b2f38'
const GREEN = '#5ee06a'
const BLUE = '#4aa3ff'
const NAVY = '#33407a'
const YELLOW = '#ffcc33'
const RED = '#e5484d'
const PINK = '#ff6fa5'
const BROWN = '#8a5a33'
const TAN = '#c49a62'

/** What each mood is called, for the tooltip and the wardrobe. */
export const MOODS = {
  idle: 'hanging out',
  listening: 'listening to you type',
  sleeping: 'asleep',
  thinking: 'thinking',
  replying: 'chatting',
  reading: 'reading',
  searching: 'looking for clues',
  writing: 'writing code',
  terminal: 'hacking the terminal',
  browsing: 'surfing the web',
  delegating: 'bossing helpers around',
  photo: 'taking a picture',
  building: 'building something',
  waiting: 'waiting for your answer',
  celebrating: 'celebrating',
  oops: 'having a bad time',
  stopped: 'startled',
  held: 'being carried',
  hurt: 'recovering from a big fall',
  hunting: 'hunting demons', // a secret: only in an Infernal pane, and not in the wardrobe
}

const GLYPHS = {
  '?': ['XXX', '..X', '.XX', '...', '.X.'],
  '!': ['X', 'X', 'X', '.', 'X'],
  Z: ['XXX', '..X', '.X.', 'X..', 'XXX'],
  z: ['XX', '.X', 'X.', 'XX'],
  heart: ['.X.X.', 'XXXXX', '.XXX.', '..X..'],
  note: ['.XX', '.X.', 'XX.', 'XX.'],
}

// "Thug life" shades, on a grid twice as fine as the rest of Claw'd. X is black, o is a
// white glint. The long arm of the frame is on the right, as drawn here.
const SHADES = [
  'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  '.XoXoXXXXXX....XoXoXXXXXX....X',
  '..XoXoXXXX......XoXoXXXX......',
  '...XoXoXX........XoXoXX.......',
  '....XXXX..........XXXX........',
]
/** The column of SHADES that sits on the middle of Claw'd's face. */
const SHADES_MIDDLE = 13

/** Seconds for each part of getting over a big fall: lying flat, popping up, brushing off. */
const HURT_FLAT = 2.6
const HURT_POP = 0.35
const HURT_BRUSH = 1.8
export const HURT_SECONDS = HURT_FLAT + HURT_POP + HURT_BRUSH
/** When the twitches happen while lying there: [from, to] seconds after landing. */
const TWITCHES = [[1.0, 1.14], [1.24, 1.34], [1.95, 2.1]]

/** Face down after a big fall, `t` seconds in: X eyes, twitches and circling stars. */
function drawFlat(ctx, { r, raw, t, still }) {
  // The first moment is the splat: wider and flatter.
  const splat = t < 0.16
  const which = still ? -1 : TWITCHES.findIndex(([from, to]) => t >= from && t < to)
  const jolt = which >= 0 ? 1 : 0
  const half = splat ? 9 : 7
  const height = splat ? 4 : 5
  const top = -height - jolt

  // Legs and arms splayed out; each twitch flicks a different one.
  const legUp = which === 1 ? 2 : 0
  r(-half - 2, -1, 2, 1, SHADE)
  r(half, -1 - legUp, 2, 1, SHADE)
  r(-half - 3, -3 - (which === 0 ? 2 : 0), 3, 2, SKIN)
  r(half, -3 - (which === 2 ? 2 : 0), 3, 2, SKIN)
  r(-half, top, half * 2, height, SKIN)
  r(-half, top + height - 1, half * 2, 1, SHADE)

  // Crosses for eyes, and a wobbly mouth.
  for (const x of [-4, 3]) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [-1, 2], [1, 2]]) raw(x + dx, top + 1 + dy, 1, 1, INK)
  }
  for (let i = 0; i < 3; i++) raw(-1.5 + i, top + 3 + (i % 2 ? 0 : 0.5), 1, 0.5, INK)

  // Dust thrown out by the landing.
  if (!still && t < 0.5) {
    const k = t / 0.5
    ctx.globalAlpha = 1 - k
    for (const side of [-1, 1]) {
      raw(side * (10 + k * 6) - 1, -2 - k * 2, 2, 2, GREY)
      raw(side * (8 + k * 3), -1 - k * 4, 1, 1, GREY)
      raw(side * (11 + k * 9), -1, 1, 1, GREY)
    }
    ctx.globalAlpha = 1
  }
  // Stars going round the head.
  if (t > 0.3) {
    for (let i = 0; i < 3; i++) {
      const angle = (still ? 0 : t * 4) + (i * Math.PI * 2) / 3
      const x = Math.round(Math.cos(angle) * 7)
      const y = Math.round(-9 + Math.sin(angle) * 1.5)
      raw(x - 1, y, 3, 1, YELLOW)
      raw(x, y - 1, 1, 3, YELLOW)
    }
  }
}

/** 0, 1, 2 ... counting up `rate` times a second, wrapping at `count`. */
const step = (t, rate, count) => Math.floor(t * rate) % count

/**
 * A door in a divider, seen from the side. Shut, it's a thin slab edge-on; as it opens,
 * the leaf swings away towards `side` (1 right, -1 left) and shows its face. Draw the
 * "back" before Claw'd and the "front" after, so Claw'd passes through the frame.
 */
export function drawDoor(ctx, { x, floor, unit, open, alpha, side, layer }) {
  const originX = Math.round(x)
  const originY = Math.round(floor)
  const r = (dx, dy, w, h, color) => {
    ctx.fillStyle = color
    // `dx` counts towards `side`.
    ctx.fillRect(originX + (side > 0 ? dx : -dx - w) * unit, originY + dy * unit, w * unit, h * unit)
  }
  ctx.globalAlpha = alpha
  if (layer === 'front') {
    // The near side of the frame.
    r(-1, -17, 1, 17, OUTLINE)
    r(0, -17, 1, 17, BROWN)
  } else {
    // Light spilling from the doorway.
    ctx.globalAlpha = alpha * open * 0.35
    r(-4, -16, 8, 16, YELLOW)
    r(-2, -16, 4, 16, WHITE)
    ctx.globalAlpha = alpha
    // Lintel and threshold.
    r(-2, -19, 4, 2, OUTLINE)
    r(-2, -18, 4, 1, TAN)
    r(-2, 0, 4, 1, OUTLINE)
    // The leaf, column by column: further from the hinge is further away, so shorter.
    const width = Math.max(2, Math.round(2 + 10 * open))
    for (let i = 0; i < width; i++) {
      const shrink = Math.round((i / width) * 3 * open)
      const top = -17 + shrink
      const height = 17 - shrink * 2
      const edge = i === 0 || i === width - 1
      r(i, top, 1, height, edge ? OUTLINE : TAN)
      r(i, top, 1, 1, OUTLINE)
      r(i, top + height - 1, 1, 1, OUTLINE)
      if (!edge && i > 1 && i < width - 2) {
        r(i, top + 3, 1, 4, BROWN)
        r(i, top + 9, 1, 4, BROWN)
      }
    }
    if (width > 5) r(width - 3, -9, 1, 2, YELLOW)
  }
  ctx.globalAlpha = 1
}

/**
 * A ladder from `bottom` up to `top`, sticking out a little above. `grow` (0 to 1) is how
 * much of it has risen so far.
 */
export function drawLadder(ctx, { x, bottom, top, unit, grow, alpha }) {
  const left = Math.round(x - 5 * unit)
  const reach = Math.round((bottom - top + 8 * unit) * grow)
  const end = Math.round(bottom) - reach
  ctx.globalAlpha = alpha
  for (let y = Math.round(bottom) - 3 * unit; y > end; y -= 4 * unit) {
    ctx.fillStyle = OUTLINE
    ctx.fillRect(left, y, 10 * unit, 2 * unit)
    ctx.fillStyle = TAN
    ctx.fillRect(left, y, 10 * unit, unit)
  }
  for (const rail of [left, left + 9 * unit]) {
    ctx.fillStyle = OUTLINE
    ctx.fillRect(rail - 1, end - 1, unit + 2, reach + 1)
    ctx.fillStyle = BROWN
    ctx.fillRect(rail, end, unit, reach)
  }
  ctx.globalAlpha = 1
}

const RIFT = ['#6a7bff', '#c46bff', '#ff6fa5', '#4de8ff', '#ffffff']

/** A glowing sliver along a divider: `length` long and `width` across, upright or lying flat. */
function sliver(ctx, x, y, width, length, upright, color, alpha) {
  if (width <= 0 || length <= 0) return
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(x, y, (upright ? width : length) / 2, (upright ? length : width) / 2, 0, 0, Math.PI * 2)
  ctx.fill()
}

/**
 * The portal torn along a divider as Claw'd goes through. `age` runs 0 to 1; `upright`
 * is true for a divider that runs up and down.
 */
export function drawPortal(ctx, { x, y, unit, age, upright }) {
  // Snaps open, then slowly seals.
  const open = age < 0.15 ? age / 0.15 : 1 - (age - 0.15) / 0.85
  const length = unit * (18 + 30 * Math.min(1, age * 4))
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  sliver(ctx, x, y, unit * 11 * open, length * 1.1, upright, RIFT[0], 0.22 * open)
  sliver(ctx, x, y, unit * 6 * open, length, upright, RIFT[1], 0.45 * open)
  sliver(ctx, x, y, unit * 3 * open, length * 0.85, upright, RIFT[3], 0.8 * open)
  sliver(ctx, x, y, unit * 1.2 * open, length * 0.75, upright, RIFT[4], open)

  // `along` runs down the divider, `across` away from it.
  const dot = (along, across, size, color, alpha) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x + (upright ? across : along)), Math.round(y + (upright ? along : across)), size, size)
  }
  // Crackling energy running along the rift.
  for (let i = 0; i < 26; i++) {
    const along = ((i / 26 + age * 1.6) % 1) - 0.5
    const wobble = Math.sin(i * 2.3 + age * 30) * unit * 2.5 * open
    dot(along * length, wobble, Math.max(2, unit / 2), RIFT[i % RIFT.length], open * (1 - Math.abs(along)))
  }
  // Sparks thrown out to both sides.
  for (let i = 0; i < 22; i++) {
    const along = (((i * 37) % 22) / 22 - 0.5) * length * 0.8
    const away = (i % 2 ? 1 : -1) * unit * (2 + age * (8 + ((i * 13) % 14)))
    dot(along * (1 + age * 0.3), away, Math.max(1, Math.round(unit * (1 - age))), RIFT[(i * 3) % RIFT.length], 1 - age)
  }
  ctx.restore()
}

/** The divider pushing back: shown while Claw'd is pressed against it without the speed to get through. */
export function drawBarrier(ctx, { x, y, unit, t, upright }) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const pulse = 0.5 + 0.5 * Math.sin(t * 8)
  sliver(ctx, x, y, unit * 4, unit * 28, upright, RIFT[0], 0.2 + pulse * 0.15)
  sliver(ctx, x, y, unit * 1.2, unit * 24, upright, RIFT[3], 0.6)
  // Short ripples moving out from the point of contact.
  ctx.globalAlpha = 0.7
  ctx.fillStyle = RIFT[4]
  for (let i = 0; i < 3; i++) {
    const out = (((t * 1.5 + i / 3) % 1) * unit * 12) | 0
    for (const sign of [-1, 1]) {
      const along = out * sign
      ctx.fillRect(Math.round(x + (upright ? -1 : along)), Math.round(y + (upright ? along : -1)), upright ? 3 : unit, upright ? unit : 3)
    }
  }
  ctx.restore()
}

/**
 * Draw Claw'd.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} s
 * @param {number} s.x       Claw'd's middle, in canvas pixels
 * @param {number} s.floor   what Claw'd stands on, in canvas pixels
 * @param {number} s.unit    pixels per unit
 * @param {string} s.mood    a key of MOODS
 * @param {number} s.t       seconds, for animation
 * @param {number} s.dir     1 facing right, -1 facing left
 * @param {boolean} s.walking
 * @param {boolean} s.petted
 * @param {boolean} s.still  reduced motion: no hopping
 * @param {boolean} [s.air]    jumping or falling
 * @param {boolean} [s.squash] just landed
 * @param {number} [s.chute]   how far the parachute has opened, 0 (none) to 1
 * @param {string} [s.canopy]  what's open: 'parachute' (the default), 'umbrella' or 'balloons'
 * @param {number[]} [s.arms]  a pose from outside: [back arm, front arm] heights (units)
 * @param {number} [s.bounce]  extra hop (units), for a pastime
 * @param {boolean} [s.climbing] on a ladder
 * @param {boolean} [s.tired]  Claude has been at it for a long time
 * @param {{x:number,y:number}} [s.look]  where the eyes point, each -1, 0 or 1
 */
export function drawClawd(ctx, s) {
  const { mood, t, unit, petted } = s
  const flip = s.dir < 0
  const originX = Math.round(s.x)
  const originY = Math.round(s.floor)

  // Drawing helpers. `r` mirrors with Claw'd's direction.
  const raw = (x, y, w, h, color) => {
    ctx.fillStyle = color
    ctx.fillRect(originX + x * unit, originY + y * unit, w * unit, h * unit)
  }
  const r = (x, y, w, h, color) => raw(flip ? -x - w : x, y, w, h, color)
  /** A glyph mirrors its position but not its shape, so "?" stays readable. */
  const glyph = (x, y, name, color) => {
    const rows = GLYPHS[name]
    const left = flip ? -x - rows[0].length : x
    rows.forEach((row, ry) => {
      for (let c = 0; c < row.length; c++) if (row[c] === 'X') raw(left + c, y + ry, 1, 1, color)
    })
  }
  const bubble = (x, y, w, h) => {
    r(x + 1, y - 1, w - 2, h + 2, OUTLINE)
    r(x - 1, y + 1, w + 2, h - 2, OUTLINE)
    r(x, y, w, h, OUTLINE)
    r(x + 1, y, w - 2, h, WHITE)
    r(x, y + 1, w, h - 2, WHITE)
  }

  /** SHADES with its top at height `y`, mirrored so the arm points backwards. */
  const shades = (y) => {
    const pixel = Math.max(1, Math.round(unit / 2))
    const top = Math.round(originY + y * unit)
    SHADES.forEach((row, ry) => {
      for (let c = 0; c < row.length; c++) {
        if (row[c] === '.') continue
        // Facing right, "backwards" is the left, so that's the mirrored case.
        const column = flip ? c - SHADES_MIDDLE : SHADES_MIDDLE - c - 1
        ctx.fillStyle = row[c] === 'o' ? '#ffffff' : '#000000'
        ctx.fillRect(originX + column * pixel, top + ry * pixel, pixel, pixel)
      }
    })
  }

  // After a big fall: flat on the floor, then up with a pop, then brushing off.
  const sore = mood === 'hurt' ? t % HURT_SECONDS : null
  if (sore !== null && sore < HURT_FLAT) {
    drawFlat(ctx, { r, raw, t: sore, still: s.still })
    return
  }
  const popping = sore !== null && sore < HURT_FLAT + HURT_POP
  const brushing = sore !== null && !popping

  // ---- Body posture ----
  let hop = 0
  if (!s.still) {
    if (mood === 'waiting') hop = [0, 2, 3, 2, 0, 0][step(t, 10, 6)]
    if (mood === 'celebrating') hop = [0, 2, 4, 2][step(t, 9, 4)]
    if (mood === 'replying') hop = step(t, 4, 2) * 0.5
    if (mood === 'stopped') hop = t < 0.4 ? 3 : 0
    if (popping) hop = Math.sin(((sore - HURT_FLAT) / HURT_POP) * Math.PI) * 5
  }
  // A pastime may add a bounce of its own (units).
  if (s.bounce) hop += s.bounce
  const asleep = mood === 'sleeping'
  const surfing = mood === 'browsing'
  const lift = surfing ? 2 + (s.still ? 0 : step(t, 4, 2)) : hop
  const breathe = asleep ? step(t, 0.8, 2) : 0
  // Asleep, the legs are tucked and the body sits on the floor.
  const sink = asleep ? 2 : s.squash ? 1 : 0
  /** The top of the body. */
  const top = -10 - lift + sink + breathe
  // A landing squashes the legs but not the body.
  const bottom = -2 - lift + sink
  const dangling = s.air || mood === 'held'

  // ---- Things behind Claw'd ----
  if (mood === 'delegating') {
    for (let i = 0; i < 2; i++) {
      const x = -17 + i * -7
      const jump = s.still ? 0 : [0, 1, 2, 1][(step(t, 8, 4) + i * 2) % 4]
      r(x + 1, -6 - jump, 5, 4, SKIN)
      r(x, -4 - jump, 7, 1, SKIN)
      r(x + 2, -5 - jump, 1, 1, INK)
      r(x + 4, -5 - jump, 1, 1, INK)
      r(x + 1, -2 - jump, 1, 2, SHADE)
      r(x + 5, -2 - jump, 1, 2, SHADE)
      r(x + 2, -8 - jump, 3, 2, YELLOW) // tiny hard hats
      r(x + 1, -7 - jump, 5, 1, YELLOW)
    }
  }

  // ---- Legs ----
  if (!asleep) {
    const kicking = (s.walking && !surfing) || s.climbing || (mood === 'held' && !s.still)
    const stride = kicking ? step(t, 8, 2) : -1
    ;[-5, -3, 2, 4].forEach((x, i) => {
      const raised = stride >= 0 && i % 2 === stride ? 1 : 0
      r(x, bottom, 1, (s.squash ? 1 : 2) - raised, SKIN)
    })
  }

  // ---- Body and eyes ----
  r(-6, top, 12, bottom - top, SKIN)
  r(-6, bottom - 1, 12, 1, SHADE)

  // ---- Arms ----
  const armY = top + 3
  const wave = s.still ? 0 : step(t, 6, 2)
  const arm = (side, dy) => {
    const x = side < 0 ? -8 : 6
    r(x, armY + dy, 2, 2, SKIN)
  }
  if (s.arms && !s.climbing && !dangling && !s.chute) {
    // Posed from outside (a pastime): [back arm, front arm], as heights from the side.
    arm(-1, s.arms[0])
    arm(1, s.arms[1])
  } else if (s.climbing) {
    // Hand over hand.
    arm(-1, -2 - wave * 2)
    arm(1, -4 + wave * 2)
  } else if (dangling || s.chute || popping) {
    arm(-1, -2)
    arm(1, -2)
  } else if (brushing) {
    // One side, then the other: the busy hand is drawn over the body with the props.
    const front = sore < HURT_FLAT + HURT_POP + HURT_BRUSH / 2
    arm(front ? -1 : 1, 0)
  } else if (mood === 'celebrating') {
    arm(-1, -2 - wave)
    arm(1, -2 - wave)
  } else if (mood === 'waiting') {
    arm(-1, 0)
    arm(1, -3 - wave)
  } else if (mood === 'terminal') {
    arm(-1, 1 + wave)
    arm(1, 2 - wave)
  } else if (mood === 'writing') {
    arm(-1, 1)
    arm(1, 1 + wave)
  } else if (mood === 'building') {
    arm(-1, 0)
    arm(1, step(t, 3, 2) && !s.still ? 1 : -2)
  } else if (surfing) {
    arm(-1, -1 + wave)
    arm(1, -wave)
  } else {
    arm(-1, 0)
    arm(1, 0)
  }

  // On a ladder Claw'd faces it, so we see a back: no face.
  if (!s.climbing) drawEyes()

  function drawEyes() {
    let style = 'open'
    if (petted || mood === 'celebrating') style = 'happy'
    else if (asleep || brushing) style = 'closed'
    else if (mood === 'oops') style = 'dizzy'
    else if (mood === 'stopped' || mood === 'waiting' || dangling || popping) style = 'wide'
    else if (t % 4 < 0.14) style = 'closed' // blink

    let look = s.look ?? { x: 0, y: 0 }
    if (mood === 'thinking') look = { x: 1, y: -1 }
    if (mood === 'listening') look = { x: 0, y: 1 }
    if (mood === 'reading') look = { x: step(t, 2, 3) - 1, y: 0 }
    if (mood === 'writing' || mood === 'terminal') look = { x: 1, y: 1 }
    // `look` is in screen directions except for the poses above, which face forward.
    const posed = ['thinking', 'writing', 'terminal'].includes(mood)
    const lookX = posed && flip ? -look.x : look.x

    for (const base of [-4, 3]) {
      const x = base + lookX
      const y = top + 2 + look.y
      if (style === 'open') raw(x, y, 1, 2, INK)
      else if (style === 'wide') {
        raw(base - (base < 0 ? 1 : 0), top + 1, 2, 3, INK)
        raw(base - (base < 0 ? 1 : 0), top + 1, 1, 1, WHITE)
      } else if (style === 'closed') raw(base - 0.5, top + 3, 2, 1, INK)
      else if (style === 'happy') {
        raw(base, top + 2, 1, 1, INK)
        raw(base - 1, top + 3, 1, 1, INK)
        raw(base + 1, top + 3, 1, 1, INK)
      } else {
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [-1, 2], [1, 2]]) raw(base + dx, top + 1 + dy, 1, 1, INK)
      }
    }
    if (petted) {
      raw(-6, top + 4, 2, 1, PINK)
      raw(4, top + 4, 2, 1, PINK)
    }
  }

  // ---- Outfits and props, one per mood ----
  const props = {
    // The easter egg: helmet, boomstick, and an imp that never learns.
    hunting() {
      const ARMOR = '#4f7a3a'
      const ARMOR_LIGHT = '#79a857'
      // Helmet and visor.
      r(-5, top - 3, 10, 1, OUTLINE)
      r(-6, top - 2, 12, 3, ARMOR)
      r(-4, top - 2, 5, 1, ARMOR_LIGHT)
      r(-7, top + 1, 2, 4, ARMOR)
      r(5, top + 1, 2, 4, ARMOR)
      r(-5, top + 1, 10, 3, DARK)
      r(-3, top + 2, 6, 1, '#ff9a2e')
      // Flames lick up as the suit goes on.
      if (t < 1) {
        for (let i = 0; i < 9; i++) {
          const height = 2 + ((i * 5 + Math.floor(t * 14)) % 5)
          r(-12 + i * 3, -height, 2, height, i % 2 ? RED : YELLOW)
        }
      }

      // One round every 3.2 seconds: the imp rises, gets shot, and bursts.
      const p = s.still ? 1 : t % 3.2
      const fired = p >= 1.7 && p < 1.9
      const kick = fired ? -1 : 0
      r(4 + kick, top + 6, 3, 2, BROWN)
      r(6 + kick, top + 5, 8, 1, GREY)
      r(6 + kick, top + 6, 8, 1, DARK)
      if (fired) {
        r(14, top + 4, 2, 4, YELLOW)
        r(16, top + 5, 2, 2, WHITE)
        r(15, top + 3, 1, 1, RED)
        r(15, top + 8, 1, 1, RED)
      }

      const x = 20
      if (p < 1.7) {
        const up = Math.round(Math.min(1, p / 0.7) * 9)
        // Drawn from the head down, so it seems to climb out of the floor.
        const imp = [
          [1, 1, '#e8d8b0'], [5, 1, '#e8d8b0'], // horns
          [1, 5, RED], [1, 5, RED], [1, 5, RED], [2, 3, '#8f1f24'],
          [0, 7, RED], [1, 5, RED], [2, 1, '#8f1f24'],
        ]
        imp.slice(0, up).forEach(([dx, w, color], row) => {
          const y = -up + row
          if (row === 0) {
            r(x + 1, y, 1, 1, color)
            r(x + 5, y, 1, 1, color)
          } else r(x + dx, y, w, 1, color)
        })
        if (up > 3) {
          r(x + 2, -up + 3, 1, 1, YELLOW)
          r(x + 4, -up + 3, 1, 1, YELLOW)
        }
      } else if (p < 2.5) {
        const burst = (p - 1.7) / 0.8
        ctx.globalAlpha = 1 - burst
        for (let i = 0; i < 14; i++) {
          const angle = (i / 14) * Math.PI * 2
          const reach = 2 + burst * (6 + (i % 4) * 2)
          const dx = Math.round(x + 3 + Math.cos(angle) * reach)
          const dy = Math.round(-5 + Math.sin(angle) * reach + burst * burst * 6)
          r(dx, Math.min(-1, dy), 1, 1, i % 3 ? RED : YELLOW)
        }
        ctx.globalAlpha = 1
      }
    },

    held() {
      raw(-1, top + 5, 2, 2, INK)
    },

    // Brushing off: a hand sweeps down one side of the body, then the other.
    hurt() {
      if (!brushing) return
      const into = sore - HURT_FLAT - HURT_POP
      const side = into < HURT_BRUSH / 2 ? 1 : -1
      // Three quick strokes a side.
      const stroke = s.still ? 0.5 : ((into % (HURT_BRUSH / 2)) / (HURT_BRUSH / 2) * 3) % 1
      const x = side > 0 ? 3 : -6
      const y = top + 3 + Math.round(stroke * 4)
      // The arm reaching round, then the hand.
      r(side > 0 ? 6 : -8, top + 3, 2, 2, SKIN)
      r(x - 0.5, y - 0.5, 4, 3, OUTLINE)
      r(x, y, 3, 2, SKIN)
      // Dust coming off.
      for (let i = 0; i < 3; i++) {
        const k = (stroke + i / 3) % 1
        ctx.globalAlpha = 1 - k
        r(Math.round(side * (7 + k * 6)) - (side < 0 ? 1 : 0), Math.round(top + 5 + i * 2 - k * 3), 1, 1, GREY)
      }
      ctx.globalAlpha = 1
    },

    listening() {
      // Headphones.
      r(-6, top - 2, 12, 1, DARK)
      r(-7, top - 1, 1, 3, DARK)
      r(6, top - 1, 1, 3, DARK)
      r(-8, top + 1, 2, 4, RED)
      r(6, top + 1, 2, 4, RED)
      if (step(t, 2, 2)) glyph(9, top - 5, 'note', BLUE)
    },

    sleeping() {
      // Nightcap with a bobble hanging to one side.
      r(-5, top - 2, 10, 2, NAVY)
      r(-3, top - 4, 7, 2, NAVY)
      r(1, top - 5, 6, 1, NAVY)
      r(6, top - 4, 2, 2, NAVY)
      r(6, top - 2, 3, 3, WHITE)
      r(-5, top - 1, 10, 1, WHITE)
      const phase = (t * 0.6) % 3
      for (let i = 0; i <= Math.floor(phase); i++) glyph(10 + i * 4, top - 5 - i * 4, i ? 'Z' : 'z', BLUE)
    },

    thinking() {
      r(7, top - 1, 1, 1, WHITE)
      r(8, top - 4, 2, 2, WHITE)
      bubble(7, top - 12, 11, 6)
      const dots = step(t, 3, 4)
      for (let i = 0; i < dots; i++) r(9 + i * 3, top - 10, 2, 2, OUTLINE)
    },

    replying() {
      // A speech bubble filling with lines of text, and a talking mouth.
      bubble(7, top - 11, 12, 8)
      r(8, top - 3, 2, 2, WHITE)
      const typed = step(t, 14, 36)
      ;[8, 6, 9].forEach((width, line) => {
        const shown = Math.max(0, Math.min(width, typed - line * 10))
        if (shown) r(9, top - 9 + line * 2, shown, 1, GREY)
      })
      raw(-1, top + 5, 2, step(t, 7, 2) ? 2 : 1, INK)
    },

    reading() {
      // Round glasses and an open book.
      for (const x of [-5, 2]) {
        raw(x, top + 1, 3, 1, OUTLINE)
        raw(x, top + 5, 3, 1, OUTLINE)
        raw(x - 1, top + 2, 1, 3, OUTLINE)
        raw(x + 3, top + 2, 1, 3, OUTLINE)
      }
      raw(-1, top + 2, 2, 1, OUTLINE)
      // The book is held low, so the glasses stay in view.
      r(-8, -3, 16, 4, NAVY)
      r(-7, -4, 6, 4, WHITE)
      r(1, -4, 6, 4, WHITE)
      r(-6, -3, 4, 1, GREY)
      r(-6, -1, 4, 1, GREY)
      r(2, -3, 4, 1, GREY)
      r(2, -1, 4, 1, GREY)
      if (step(t, 0.7, 2)) r(0, -5, 3, 1, WHITE) // a page turning
    },

    searching() {
      // Detective's cap and magnifying glass.
      r(-5, top - 2, 10, 2, BROWN)
      r(-3, top - 4, 6, 2, BROWN)
      r(-8, top - 1, 3, 1, BROWN)
      r(5, top - 1, 3, 1, BROWN)
      r(-1, top - 5, 2, 1, TAN)
      r(-3, top - 3, 1, 3, TAN)
      r(2, top - 3, 1, 3, TAN)
      const sway = s.still ? 0 : step(t, 2, 2)
      const x = 7 + sway
      r(x + 1, top, 4, 1, GREY)
      r(x + 1, top + 5, 4, 1, GREY)
      r(x, top + 1, 1, 4, GREY)
      r(x + 5, top + 1, 1, 4, GREY)
      ctx.globalAlpha = 0.45
      r(x + 1, top + 1, 4, 4, BLUE)
      ctx.globalAlpha = 1
      r(x + 2, top + 2, 1, 1, WHITE)
      r(x, top + 6, 1, 1, BROWN)
      r(x - 1, top + 7, 1, 1, BROWN)
    },

    writing() {
      // A beret, a sheet of paper and a busy pencil.
      r(-5, top - 2, 11, 2, RED)
      r(-3, top - 3, 7, 1, RED)
      r(1, top - 4, 1, 1, RED)
      r(7, -9, 8, 9, OUTLINE)
      r(8, -8, 6, 7, WHITE)
      const typed = step(t, 8, 24)
      for (let line = 0; line < 3; line++) {
        const shown = Math.max(0, Math.min(4, typed - line * 6))
        if (shown) r(9, -7 + line * 2, shown, 1, line === 1 ? BLUE : GREY)
      }
      const line = Math.min(2, Math.floor(typed / 6))
      const px = 9 + Math.min(4, typed % 6)
      const py = -7 + line * 2
      r(px, py, 1, 1, INK)
      r(px + 1, py - 1, 1, 1, TAN)
      r(px + 2, py - 2, 1, 1, YELLOW)
      r(px + 3, py - 3, 1, 1, YELLOW)
      r(px + 4, py - 4, 1, 1, PINK)
    },

    terminal() {
      // Hoodie, thug life shades and a laptop scrolling green text.
      r(-6, top - 1, 12, 2, DARK)
      r(-4, top - 2, 8, 1, DARK)
      r(-7, top, 1, 8, DARK)
      r(6, top, 1, 8, DARK)
      r(7, -10, 11, 8, GREY)
      r(8, -9, 9, 6, INK)
      const scroll = step(t, 6, 7)
      const widths = [6, 3, 7, 4, 5, 2, 6]
      for (let line = 0; line < 3; line++) r(9, -8 + line * 2, widths[(scroll + line) % 7], 1, GREEN)
      r(5, -2, 13, 2, GREY)
      r(6, -2, 9, 1, DARK)
      // The arm of the shades trails behind, away from the laptop.
      shades(top + 2.5)
    },

    browsing() {
      // A surfboard on rolling waves.
      r(-10, bottom + 2, 20, 1, YELLOW)
      r(-8, bottom + 3, 16, 1, RED)
      r(10, bottom + 1, 2, 1, YELLOW)
      const roll = step(t, 6, 6)
      for (let x = -12; x < 12; x += 1) {
        const crest = (x + 12 + roll) % 6 < 3 ? 1 : 0
        r(x, -1 - crest, 1, 1 + crest, BLUE)
        if (crest && (x + 12 + roll) % 6 === 1) r(x, -2, 1, 1, WHITE)
      }
      // Sunglasses pushed up.
      r(-5, top, 4, 1, DARK)
      r(1, top, 4, 1, DARK)
      r(-1, top, 2, 1, YELLOW)
    },

    delegating() {
      // The boss wears a tie and holds a megaphone.
      raw(-1, top + 5, 2, 1, RED)
      raw(-1, top + 6, 2, 2, NAVY)
      r(8, top + 2, 2, 2, GREY)
      r(10, top + 1, 2, 4, RED)
      r(12, top, 1, 6, WHITE)
      if (step(t, 3, 2)) {
        r(14, top + 1, 2, 1, YELLOW)
        r(14, top + 4, 2, 1, YELLOW)
        r(15, top + 2, 2, 2, YELLOW)
      }
    },

    photo() {
      r(-4, top + 4, 9, 5, DARK)
      r(-2, top + 3, 3, 1, DARK)
      r(-1, top + 5, 3, 3, GREY)
      r(0, top + 6, 1, 1, BLUE)
      r(3, top + 5, 1, 1, RED)
      if (!s.still && t % 1.6 < 0.15) {
        r(1, top - 6, 1, 4, YELLOW)
        r(-6, top - 4, 3, 1, YELLOW)
        r(6, top - 4, 3, 1, YELLOW)
        r(-4, top - 1, 1, 1, WHITE)
        r(5, top - 1, 1, 1, WHITE)
      }
    },

    building() {
      // Hard hat and a hammer with sparks.
      r(-4, top - 4, 8, 3, YELLOW)
      r(-1, top - 5, 2, 1, YELLOW)
      r(-7, top - 1, 14, 1, YELLOW)
      r(-1, top - 4, 2, 3, WHITE)
      const down = !s.still && step(t, 3, 2)
      if (down) {
        r(8, top + 4, 5, 1, BROWN)
        r(12, top + 2, 3, 5, GREY)
        r(16, top + 6, 1, 1, YELLOW)
        r(15, top + 8, 2, 1, YELLOW)
        r(11, top + 8, 1, 1, YELLOW)
      } else {
        r(8, top - 2, 1, 5, BROWN)
        r(6, top - 4, 5, 3, GREY)
      }
    },

    waiting() {
      // A sign that wants your attention.
      bubble(8, top - 12, 9, 9)
      r(11, top - 3, 2, 3, BROWN)
      glyph(11, top - 10, '?', RED)
      if (step(t, 3, 2)) {
        glyph(-11, top - 5, '!', YELLOW)
        glyph(-14, top - 3, '!', YELLOW)
      }
    },

    celebrating() {
      // Party hat and falling confetti.
      r(-3, top - 2, 6, 2, PINK)
      r(-2, top - 4, 4, 2, BLUE)
      r(-1, top - 6, 2, 2, PINK)
      r(-1, top - 8, 2, 2, YELLOW)
      const colors = [RED, YELLOW, GREEN, BLUE, PINK]
      for (let i = 0; i < 22; i++) {
        const x = ((i * 37) % 31) - 15
        const fall = (i * 5.3 + (s.still ? 0 : t * (7 + (i % 4)))) % 22
        raw(x, Math.round(-22 + fall), 1, 1, colors[i % colors.length])
      }
    },

    oops() {
      // A personal rain cloud, and a bandage.
      r(-6, top - 8, 12, 3, GREY)
      r(-4, top - 10, 5, 2, GREY)
      r(1, top - 9, 3, 1, GREY)
      for (let i = 0; i < 5; i++) {
        const fall = s.still ? 1 : (t * 8 + i * 2) % 4
        raw(-5 + i * 2.5, top - 5 + Math.floor(fall), 1, 1, BLUE)
      }
      raw(2, top, 3, 1, TAN)
      raw(3, top - 1, 1, 3, TAN)
      raw(-1, top + 6, 3, 1, INK)
    },

    stopped() {
      glyph(-1, top - 7, '!', RED)
      r(7, top, 1, 1, BLUE)
      r(7, top + 1, 2, 2, BLUE)
      raw(-1, top + 5, 2, 2, INK)
    },
  }
  // Outfit props would tangle with the parachute or the ladder, so they're put away.
  if (!s.chute && !s.climbing) {
    props[mood]?.()
    // Anything drawn from outside (the easter eggs) gets the same helpers.
    s.extra?.({ r, raw, glyph, ctx, t, top, bottom, still: s.still })
  }

  // What holds Claw'd up on the way down: a parachute (the usual), an umbrella, or a
  // bunch of balloons. `s.chute` is how far it's out, 0 to 1.
  if (s.chute && s.canopy === 'umbrella') {
    const open = s.chute
    const crown = top - 15
    // The canopy, in panels, held over the front hand.
    ;[3, 6, 8, 10, 11].forEach((half, row) => {
      const h = Math.max(1, Math.round(half * open))
      for (let x = -h; x < h; x++) r(7 + x, crown + row, 1, 1, Math.floor((x + 12) / 4) % 2 ? NAVY : BLUE)
    })
    const rim = Math.max(1, Math.round(11 * open))
    for (let x = -rim; x < rim; x += 4) r(7 + x + 1, crown + 5, 2, 1, NAVY) // scalloped edge
    r(7, crown - 1, 1, 1, OUTLINE) // the tip
    // The shaft down to the hand, ending in a hook.
    r(7, crown + 5, 1, top + 1 - (crown + 5), BROWN)
    r(7, top + 3, 1, 1, BROWN)
    r(8, top + 2, 1, 1, BROWN)
  } else if (s.chute && s.canopy === 'balloons') {
    const size = 0.4 + 0.6 * s.chute
    // Three balloons on strings, gathered in both hands.
    const bunch = [
      { x: -7, y: top - 21, color: RED, hand: -7 },
      { x: 0, y: top - 25, color: YELLOW, hand: -7 },
      { x: 7, y: top - 20, color: BLUE, hand: 7 },
    ]
    for (const b of bunch) {
      const bob = s.still ? 0 : Math.round(Math.sin(t * 3 + b.x) * 0.6)
      const knot = b.y + bob + 7
      // The string, from the knot down to a hand.
      const steps = Math.max(1, top + 1 - knot)
      for (let i = 0; i < steps; i++) raw(Math.round(b.x + ((b.hand - b.x) * i) / steps), knot + i, 0.5, 1, WHITE)
      // A round balloon, growing as it fills, with a shine.
      const rows = [3, 5, 6, 6, 6, 5, 3]
      rows.forEach((w, row) => {
        const ww = Math.max(1, Math.round(w * size))
        raw(b.x - Math.floor(ww / 2), knot - Math.round((rows.length - row) * size), ww, 1, b.color)
      })
      if (size > 0.6) raw(b.x - 2, knot - 6, 1, 2, WHITE)
    }
  } else if (s.chute) {
    const wide = (w) => Math.max(1, Math.round((w * s.chute) / 2))
    const crown = top - 15
    // The dome, in red and white stripes.
    ;[6, 9, 11, 12, 12].forEach((half, row) => {
      const h = wide(half * 2)
      for (let x = -h; x < h; x++) {
        raw(x, crown + row, 1, 1, Math.floor((x + 12) / 4) % 2 ? WHITE : RED)
      }
      raw(-h - 1, crown + row, 1, 1, OUTLINE)
      raw(h, crown + row, 1, 1, OUTLINE)
    })
    const edge = wide(24)
    raw(-wide(12), crown - 1, wide(12) * 2, 1, OUTLINE)
    for (let x = -edge; x < edge; x += 4) raw(x + 1, crown + 5, 2, 1, OUTLINE) // scallops
    // Strings from the rim down to both hands.
    for (let i = 0; i <= 8; i++) {
      const x = Math.round(edge - ((edge - 7) * i) / 8)
      raw(-x, crown + 5 + i, 0.5, 1, WHITE)
      raw(x - 0.5, crown + 5 + i, 0.5, 1, WHITE)
    }
  }

  // A bead of sweat when the job is a long one.
  if (s.tired) {
    const drip = s.still ? 0 : step(t, 3, 4)
    r(-9, top + drip, 1, 1, BLUE)
    r(-10, top + 1 + drip, 2, 2, BLUE)
  }

  // ---- Being petted: hearts float up, whatever else is going on ----
  if (petted) {
    for (let i = 0; i < 3; i++) {
      const rise = (t * 6 + i * 4) % 12
      ctx.globalAlpha = 1 - rise / 14
      glyph(-12 + i * 9, Math.round(top - 3 - rise), 'heart', PINK)
    }
    ctx.globalAlpha = 1
  }
}

/**
 * A lit edge showing what Claw'd is standing on: a line through `points`, each with its
 * own `alpha`. `color` is any "rgb(a)" color.
 */
export function drawGlow(ctx, points, color) {
  const [r, g, b] = color.match(/[\d.]+/g)
  ctx.save()
  ctx.lineCap = 'butt'
  // A soft light first, then the bright edge on top.
  for (const [width, strength] of [[6, 0.22], [2, 0.95]]) {
    ctx.lineWidth = width
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1]
      const to = points[i]
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${((from.alpha + to.alpha) / 2) * strength})`
      ctx.beginPath()
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
      ctx.stroke()
    }
  }
  ctx.restore()
}
