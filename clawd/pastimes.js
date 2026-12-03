// Pastimes: things a Claw'd does for fun when there's nothing else on. Now and then an
// idle Claw'd picks one (index.js, `startPastime`), does it for a while, and goes back to
// wandering. Also here: what a Claw'd floats down on (CANOPIES).
//
// To add a pastime, add an entry to PASTIMES:
//   label     what the showcase calls it
//   weight    how often it's picked, against the others
//   seconds   [shortest, longest] it goes on for
//   spot      'edge': walk to the end of a ledge first and face out over it (never on a
//             floor or the message box)
//   rides     moves along the ledge at this many times walking speed, turning at the ends
//   social    done with another idle Claw'd on the same ledge: they walk up to each other
//   look      where the eyes point while doing it ({ x, y }, each -1, 0 or 1)
//   arms(t, f)    [back arm, front arm]: how far up each is, in units (negative is up)
//   bounce(t, f)  how far Claw'd's body is lifted, in units
//   draw(kit, f)  the props. `kit` draws in units from Claw'd's feet, mirrored so +x is
//                 the way Claw'd faces: kit.r(x, y, w, h, color), kit.glyph(x, y, name,
//                 color) for '?', '!', 'z', 'Z', 'heart', 'note', and kit.top, the top of
//                 the body. `f` is { t, still, role }: seconds into it, reduced motion,
//                 and for social ones 0 (who asked) or 1 (who was asked).

const RED = '#e5484d'
const YELLOW = '#ffcc33'
const BLUE = '#4aa3ff'
const GREEN = '#5ee06a'
const PINK = '#ff6fa5'
const WHITE = '#fbf7ee'
const BROWN = '#8a5a33'
const TAN = '#c49a62'
const DARK = '#2b2f38'
const GREY = '#9aa0a8'
const SILVER = '#c3ccd2'
const ORANGE = '#ff9a2e'
const INK = '#1f1410'
const CLAUDE = '#d97757'

/** Seconds from one cast of the fishing line to the next. */
const FISHING_ROUND = 13

/** A number from 0 to 1 that looks random but is the same every frame. */
const chance = (seed = 0, n = 0) => {
  const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** What can come up on the hook, hanging from (x, y). `mood` is what Claw'd makes of it. */
const CATCHES = [
  { name: 'fish', mood: 'heart', draw(r, x, y) {
    r(x - 2, y, 5, 3, BLUE)
    r(x - 4, y - 1, 2, 5, BLUE)
    r(x + 1, y + 1, 1, 1, INK)
    r(x - 1, y + 2, 3, 1, SILVER)
  } },
  { name: 'old boot', mood: '?', draw(r, x, y) {
    r(x - 1, y, 3, 4, BROWN)
    r(x - 1, y + 4, 6, 2, BROWN)
    r(x - 1, y + 6, 6, 1, DARK)
  } },
  { name: 'tin can', mood: '?', draw(r, x, y) {
    r(x - 2, y, 4, 5, GREY)
    r(x - 2, y + 2, 4, 1, RED)
    r(x - 1, y - 1, 3, 1, SILVER)
  } },
  { name: 'rubber duck', mood: 'heart', draw(r, x, y) {
    r(x - 3, y + 3, 6, 3, YELLOW)
    r(x, y, 3, 3, YELLOW)
    r(x + 1, y + 1, 1, 1, INK)
    r(x + 3, y + 2, 2, 1, ORANGE)
  } },
  { name: 'message in a bottle', mood: '!', draw(r, x, y) {
    r(x - 1, y, 2, 2, BROWN)
    r(x - 2, y + 2, 4, 6, GREEN)
    r(x - 1, y + 3, 2, 4, TAN)
  } },
  { name: 'crown', mood: 'heart', draw(r, x, y) {
    for (const dx of [-3, 0, 3]) r(x + dx, y, 1, 2, YELLOW)
    r(x - 3, y + 2, 7, 3, YELLOW)
    r(x, y + 3, 1, 1, RED)
  } },
  { name: "tiny Claw'd", mood: '!', draw(r, x, y) {
    r(x - 3, y, 6, 4, CLAUDE)
    r(x - 4, y + 2, 8, 1, CLAUDE)
    r(x - 2, y + 1, 1, 1, INK)
    r(x + 1, y + 1, 1, 1, INK)
    for (const dx of [-3, -1, 0, 2]) r(x + dx, y + 4, 1, 1, CLAUDE)
  } },
]

/** 0, 1, 2 ... counting up `rate` times a second, wrapping at `count`. */
const step = (t, rate, count) => Math.floor(t * rate) % count

/**
 * @typedef {{ t: number, still: boolean, role: number }} PastimeFrame
 * @typedef {{
 *   label: string, weight: number, seconds: [number, number],
 *   spot?: 'edge', rides?: number, social?: boolean, look?: { x: number, y: number },
 *   arms?: (t: number, f: PastimeFrame) => number[],
 *   bounce?: (t: number, f: PastimeFrame) => number,
 *   draw?: (kit: any, f: PastimeFrame & { drop?: number, seed?: number }) => void,
 * }} Pastime
 */

/** @type {Record<string, Pastime>} */
export const PASTIMES = {
  juggle: {
    label: 'Juggling',
    weight: 2,
    seconds: [5, 9],
    look: { x: 0, y: -1 },
    arms: (t, f) => (f.still ? [-1, -1] : step(t, 3.6, 2) ? [-2, 0] : [0, -2]),
    draw({ r, top }, f) {
      // Three balls going round over Claw'd's head.
      ;[RED, YELLOW, BLUE].forEach((color, i) => {
        const a = (f.still ? 0.3 : t(f) * 1.8) * Math.PI + (i * Math.PI * 2) / 3
        const x = Math.round(Math.cos(a) * 7)
        const y = Math.round(top - 1 - Math.abs(Math.sin(a)) * 9)
        r(x - 1, y - 1, 2, 2, color)
      })
    },
  },

  dance: {
    label: 'Dancing',
    weight: 2,
    seconds: [4, 8],
    arms: (t, f) => (f.still ? [-3, -3] : step(t, 3, 2) ? [-4, 1] : [1, -4]),
    bounce: (t, f) => (f.still ? 0 : [0, 1, 2, 1][step(t, 6, 4)]),
    draw({ glyph, ctx, top }, f) {
      // Notes float up from the music only Claw'd can hear.
      for (let i = 0; i < 2; i++) {
        const rise = f.still ? 2 : (t(f) * 5 + i * 6) % 12
        ctx.globalAlpha = 1 - rise / 13
        glyph(i ? -12 : 8, Math.round(top - 4 - rise), 'note', i ? PINK : YELLOW)
      }
      ctx.globalAlpha = 1
    },
  },

  read: {
    label: 'Reading',
    weight: 1.5,
    seconds: [6, 11],
    look: { x: 1, y: 1 },
    arms: () => [2, 1],
    draw({ r, top }, f) {
      // An open book held out in front, a page turning every few seconds.
      const y = top + 3
      r(4, y, 7, 5, BROWN) // cover
      r(5, y, 2, 4, WHITE)
      r(8, y, 2, 4, WHITE)
      r(7, y, 1, 5, '#5e3b1f') // spine
      for (let line = 0; line < 3; line++) {
        r(5, y + 1 + line, 2, 0.5, GREY)
        r(8, y + 1 + line, 2, 0.5, GREY)
      }
      const turning = !f.still && t(f) % 3 < 0.35
      if (turning) r(7, y - 1, 2, 4, WHITE)
    },
  },

  yoyo: {
    label: 'Yo-yo',
    weight: 1.5,
    seconds: [5, 8],
    look: { x: 1, y: 1 },
    arms: (t, f) => [0, f.still ? 0 : step(t, 1.2, 2) ? -1 : 0],
    draw({ r, top }, f) {
      // Down and back up on its string, spinning.
      const hand = top + 3
      const k = f.still ? 0.6 : (1 - Math.cos(t(f) * Math.PI * 1.2)) / 2
      const drop = Math.round(k * 9)
      for (let i = 0; i < drop; i++) r(7.25, hand + 2 + i, 0.5, 1, WHITE)
      const spin = f.still ? 0 : step(t(f), 10, 2)
      r(6, hand + 2 + drop, 3, 3, RED)
      r(spin ? 6 : 8, hand + 3 + drop, 1, 1, '#a8303a')
    },
  },

  fish: {
    label: 'Fishing off a ledge',
    weight: 1.5,
    // Long enough for a couple of catches.
    seconds: [26, 38],
    spot: 'edge',
    look: { x: 1, y: 1 },
    arms: () => [0, -2],
    draw({ r, glyph, top }, f) {
      // A rod out over the edge, and a line all the way to the bottom of the window.
      const hand = top + 1
      for (let i = 0; i < 9; i++) r(8 + i, hand - Math.round(i * 0.8), 1, 1, BROWN)
      const tipX = 16
      const tipY = hand - 7
      // `f.drop` is how far below the feet the window ends; the wardrobe has no window.
      const deep = Math.max((f.drop ?? 39) - 5, 12)
      // Where the hook is once reeled right in.
      const high = tipY + 9

      // Each round: cast, wait, a bite, reel it in, admire it.
      const round = Math.floor(f.t / FISHING_ROUND)
      const p = f.still ? 3 : f.t % FISHING_ROUND
      const biteAt = 5 + chance(f.seed, round) * 3
      const reelAt = biteAt + 0.8
      const upAt = reelAt + 2.8
      const catchOf = CATCHES[Math.floor(chance(f.seed, round + 0.5) * CATCHES.length)]

      let end = deep
      if (p < 2) end = tipY + 2 + (deep - tipY - 2) * (p / 2)
      else if (p < biteAt) end = deep + (f.still ? 0 : Math.round(Math.sin(f.t * 2.5)))
      else if (p < reelAt) end = deep + (Math.floor(p * 10) % 2) * 2
      else if (p < upAt) end = deep - (deep - high) * ((p - reelAt) / 2.8)
      else end = high
      end = Math.round(end)

      r(tipX + 0.25, tipY + 1, 0.5, Math.max(0, end - tipY - 1), WHITE)
      if (p >= reelAt) {
        catchOf.draw(r, tipX, end)
        if (p >= upAt) glyph(-1, top - 7, catchOf.mood, catchOf.mood === '?' ? WHITE : PINK)
      } else {
        // The float.
        r(tipX - 0.5, end, 2, 1, RED)
        r(tipX - 0.5, end + 1, 2, 1, WHITE)
        if (p >= biteAt) glyph(-1, top - 7, '!', YELLOW)
      }
    },
  },

  skate: {
    label: 'Skateboarding',
    weight: 1.5,
    seconds: [5, 9],
    rides: 2.5,
    arms: (t, f) => (f.still ? [-1, -1] : step(t, 1.5, 2) ? [-1, 0] : [0, -1]),
    bounce: () => 2,
    draw({ r }, f) {
      // The board under Claw'd's feet, wheels turning.
      r(-7, -2, 14, 1, TAN)
      r(-8, -3, 1, 1, TAN) // kicked-up tail
      r(7, -3, 1, 1, TAN)
      const spin = f.still ? 0 : step(t(f), 8, 2)
      for (const x of [-5, 3]) {
        r(x, -1, 2, 1, DARK)
        r(x + spin, -1, 1, 1, GREY)
      }
    },
  },

  highfive: {
    label: 'High five (two Claw\'ds)',
    weight: 2,
    seconds: [3, 5],
    social: true,
    arms: (t, f) => [0, f.still || t % 1.2 < 0.6 ? -5 : -3],
    draw({ r }, f) {
      // A spark where the hands meet.
      if (!f.still && t(f) % 1.2 > 0.5 && t(f) % 1.2 < 0.75 && f.role === 0) {
        const y = -15
        r(8, y - 2, 1, 1, YELLOW)
        r(7, y - 1, 3, 1, YELLOW)
        r(8, y, 1, 1, YELLOW)
        r(6, y - 3, 1, 1, WHITE)
        r(10, y - 3, 1, 1, WHITE)
      }
    },
  },

  chat: {
    label: 'Having a chat (two Claw\'ds)',
    weight: 2,
    seconds: [5, 9],
    social: true,
    // Whoever is talking waves a hand about.
    arms: (t, f) => (talking(f) && !f.still ? [0, step(t, 4, 2) ? -3 : -1] : [0, 0]),
    bounce: (t, f) => (talking(f) && !f.still ? step(t, 4, 2) * 0.5 : 0),
    draw({ glyph, top }, f) {
      if (!talking(f)) return
      // What they're on about changes every turn.
      const turn = Math.floor(t(f) / 1.4)
      const said = ['heart', 'note', '?', '!', 'heart'][(turn + f.role * 2) % 5]
      const color = { heart: PINK, note: GREEN, '?': WHITE, '!': YELLOW }[said]
      glyph(2, top - 7, said, color)
    },
  },
}

/** `f.t`, the seconds into the pastime: named so the draw code reads well. */
function t(f) {
  return f.t
}

/** In a chat, the two take turns. */
function talking(f) {
  return f.still ? f.role === 0 : Math.floor(f.t / 1.4) % 2 === f.role
}

/** Pick one of `names` (keys of PASTIMES) at random by weight, or null. */
export function pickPastime(names) {
  let roll = Math.random() * names.reduce((sum, n) => sum + PASTIMES[n].weight, 0)
  for (const n of names) if ((roll -= PASTIMES[n].weight) < 0) return n
  return names[0] ?? null
}

/** What a Claw'd floats down on, and how often each is picked. art.js draws them. */
export const CANOPIES = { parachute: 3, umbrella: 2, balloons: 1.5 }

export function pickCanopy() {
  const names = Object.keys(CANOPIES)
  let roll = Math.random() * names.reduce((sum, n) => sum + CANOPIES[n], 0)
  for (const n of names) if ((roll -= CANOPIES[n]) < 0) return n
  return 'parachute'
}
