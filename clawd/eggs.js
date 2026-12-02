// Easter eggs. SPOILERS: if you'd rather find them yourself, stop reading here.
//
// `paneEgg` and `themeEgg` say which one applies; `drawEgg` draws it over Claw'd, using
// the helpers drawClawd hands out: r (mirrored rectangle), glyph, ctx, t, top, bottom.

const INK = '#1f1410'
const OUTLINE = '#3a2a22'
const WHITE = '#fbf7ee'
const GREY = '#9aa0a8'
const DARK = '#2b2f38'
const GREEN = '#5ee06a'
const BLUE = '#4aa3ff'
const NAVY = '#33407a'
const YELLOW = '#ffcc33'
const ORANGE = '#ff9a2e'
const RED = '#e5484d'
const PINK = '#ff6fa5'
const BROWN = '#8a5a33'
const TAN = '#c49a62'
const CYAN = '#4de8ff'
const PURPLE = '#c46bff'

/** Tinkr's own panels that have an egg of their own. */
const BUILT_IN = ['console', 'terminal', 'files', 'editor', 'chats', 'tasks']

/** The weather panel's conditions, in the order its wording has to be tried. */
const SKIES = [
  [/thunder/i, 'storm'],
  [/snow/i, 'snow'],
  [/drizzle|shower|rain/i, 'rain'],
  [/fog/i, 'fog'],
  [/overcast|cloud/i, 'cloud'],
  [/clear|sunny/i, 'clear'],
]

/**
 * The egg for a pane, or null. `panel` is the id of the panel in front; `lines` are the
 * lines of text showing in it, top first (only the weather and Flight Deck need them).
 */
export function paneEgg(panel, lines = []) {
  if (!panel || panel === 'chat' || panel.startsWith('infernal.')) return null
  if (panel === 'weather.panel') {
    // The first condition on screen is the current one; the forecast comes after.
    for (const line of lines) {
      const sky = SKIES.find(([words]) => words.test(line))
      if (sky) return `weather-${sky[1]}`
    }
    return 'tourist'
  }
  if (panel === 'flight-deck.deck') {
    const from = lines.findIndex((line) => /context/i.test(line))
    const used = from < 0 ? null : lines.slice(from).join(' ').match(/(\d+)\s*%/)
    return used && Number(used[1]) >= 70 ? 'deck-alarm' : 'deck'
  }
  if (panel === 'chat-gallery.panel') return 'gallery'
  if (BUILT_IN.includes(panel)) return panel
  // Any other plugin's panel (their ids have a dot): go sightseeing.
  return panel.includes('.') ? 'tourist' : null
}

/** The egg that goes with a theme, in any pane, or null. */
export const themeEgg = (theme) =>
  ({ 'aurora-fjord.fjord': 'campfire', 'lavender-synthwave.neon': 'keytar' })[theme] ?? null

/** Eggs come and go, so Claw'd still gets about. Seconds since arriving in the pane. */
export const paneEggDue = (seconds) => seconds % 40 >= 1 && seconds % 40 < 15
export const themeEggDue = (seconds) => seconds % 75 >= 20 && seconds % 75 < 33

export function drawEgg(id, kit) {
  EGGS[id]?.(kit)
}

export const EGG_IDS = () => Object.keys(EGGS)

const cycle = (t, rate, count) => Math.floor(t * rate) % count

const EGGS = {
  'weather-storm'({ r, t, top, still }) {
    // A saucepan lid on a stick makes a poor lightning rod.
    r(-4, top - 1, 8, 1, GREY)
    r(0, top - 6, 1, 5, GREY)
    r(-1, top - 7, 3, 1, YELLOW)
    r(-9, top - 17, 18, 3, '#59606e')
    r(-6, top - 19, 11, 2, '#59606e')
    const p = still ? 2 : t % 2.5
    if (p < 0.25) {
      for (const [x, y] of [[0, -14], [-1, -12], [1, -10], [0, -8]]) r(x, top + y, 2, 2, YELLOW)
      r(-8, top + 1, 2, 1, WHITE)
      r(6, top + 3, 2, 1, WHITE)
    } else if (p < 1.2) {
      // Singed.
      r(-5, top + 6, 3, 1, DARK)
      r(2, top + 1, 3, 1, DARK)
      r(-2, top - 10 - cycle(t, 4, 3), 1, 1, GREY)
      r(3, top - 4 - cycle(t, 3, 3), 1, 1, GREY)
    }
  },

  'weather-snow'({ r, t, top, still }) {
    r(-4, top - 3, 8, 3, RED)
    r(-6, top - 1, 12, 1, WHITE)
    r(-1, top - 5, 2, 2, WHITE)
    r(-7, top + 6, 14, 2, RED)
    r(-8, top + 7, 2, 4, RED)
    // A snowman, one ball at a time.
    const built = still ? 3 : Math.min(3, Math.floor(t / 1.5))
    if (built > 0) r(10, -4, 8, 4, WHITE)
    if (built > 1) r(11, -8, 6, 4, WHITE)
    if (built > 2) {
      r(12, -11, 4, 3, WHITE)
      r(13, -10, 1, 1, INK)
      r(15, -10, 1, 1, INK)
      r(11, -9, 2, 1, ORANGE)
    }
    for (let i = 0; i < 14; i++) {
      const fall = (i * 5.7 + (still ? 0 : t * (3 + (i % 3)))) % 24
      r(((i * 11) % 34) - 15, Math.round(-24 + fall), 1, 1, WHITE)
    }
  },

  'weather-rain'({ r, t, top, still }) {
    r(7, top - 6, 1, 11, BROWN)
    r(-3, top - 9, 21, 2, PURPLE)
    r(0, top - 11, 15, 2, PURPLE)
    r(4, top - 12, 7, 1, PURPLE)
    for (let x = -3; x < 18; x += 5) r(x, top - 7, 1, 1, PURPLE)
    for (let i = 0; i < 12; i++) {
      const x = ((i * 13) % 36) - 14
      const sheltered = x > -4 && x < 18
      const fall = (i * 4.3 + (still ? 0 : t * 14)) % (sheltered ? 8 : 22)
      r(x, Math.round(-24 + fall), 1, 2, BLUE)
    }
    r(-12, -1, 6, 1, BLUE)
    r(9, -1, 8, 1, BLUE)
  },

  'weather-fog'({ r, ctx, t, top }) {
    r(-5, top - 1, 10, 1, DARK)
    r(-1, top - 2, 3, 3, GREY)
    ctx.globalAlpha = 0.3
    for (let i = 0; i < 4; i++) r(2 + i * 4, top - 2 - i, 4, 3 + i * 2, YELLOW)
    ctx.globalAlpha = 0.45
    for (let i = 0; i < 4; i++) {
      const x = ((i * 13 + Math.floor(t * 3)) % 40) - 20
      r(x, -4 - i * 4, 9, 3, GREY)
    }
    ctx.globalAlpha = 1
  },

  'weather-cloud'({ r, t, top, still }) {
    // Flying a kite.
    const x = 15 + (still ? 0 : Math.round(Math.sin(t * 2) * 3))
    const y = top - 14 + (still ? 0 : Math.round(Math.cos(t * 3) * 1.5))
    for (let i = 1; i < 10; i++) r(Math.round(8 + ((x - 8) * i) / 10), Math.round(top + 3 + ((y - top) * i) / 10), 1, 1, WHITE)
    r(x, y - 3, 1, 7, RED)
    r(x - 1, y - 2, 3, 5, RED)
    r(x - 2, y - 1, 5, 3, YELLOW)
    r(x, y + 5, 1, 1, BLUE)
    r(x - 1, y + 7, 1, 1, PINK)
  },

  'weather-clear'({ r, t, top }) {
    r(-5, top + 2, 4, 2, DARK)
    r(1, top + 2, 4, 2, DARK)
    r(-1, top + 2, 2, 1, DARK)
    // Ice cream, melting a little.
    r(9, top + 1, 4, 3, PINK)
    r(10, top, 2, 1, PINK)
    r(9, top + 4, 4, 1, TAN)
    r(10, top + 5, 2, 2, TAN)
    r(12, top + 4 + cycle(t, 1.5, 4), 1, 1, PINK)
    r(-18, top - 12, 6, 6, YELLOW)
    if (cycle(t, 2, 2)) for (const [x, y] of [[-16, -15], [-21, -10], [-10, -10], [-16, -4]]) r(x, top + y, 2, 2, ORANGE)
  },

  deck(kit) {
    aviator(kit)
    const { r, t, still } = kit
    // A paper plane looping overhead.
    const a = still ? 0 : t * 2.5
    const x = Math.round(12 + Math.cos(a) * 8)
    const y = Math.round(-17 + Math.sin(a) * 5)
    r(x, y, 5, 1, WHITE)
    r(x + 1, y - 1, 2, 1, WHITE)
    r(x - 3, y + 1, 1, 1, GREY)
  },

  'deck-alarm'(kit) {
    aviator(kit)
    const { r, ctx, t, top } = kit
    // Mayday: the context is filling up.
    const on = cycle(t, 4, 2)
    r(-2, top - 8, 4, 3, on ? RED : '#7a1f22')
    if (on) {
      ctx.globalAlpha = 0.3
      r(-12, top - 10, 24, 7, RED)
      ctx.globalAlpha = 1
    }
    r(8, top + 3, 4, 7, RED)
    r(9, top + 1, 2, 2, DARK)
    r(11, top + 1, 3, 1, DARK)
    for (let i = 0; i < 8; i++) r(14 + ((i * 3 + cycle(t, 12, 8)) % 9), top - 1 + ((i * 5) % 5), 2, 1, WHITE)
  },

  gallery({ r, t, top, still }) {
    r(-5, top - 2, 11, 2, NAVY)
    r(1, top - 3, 1, 1, NAVY)
    // An easel, and a self-portrait that fills in.
    r(10, -4, 1, 4, BROWN)
    r(19, -4, 1, 4, BROWN)
    r(8, -17, 14, 13, BROWN)
    r(9, -16, 12, 11, WHITE)
    const done = still ? 5 : Math.min(5, Math.floor(t * 1.2))
    const strokes = [[12, -13, 7, 5, '#d97757'], [11, -11, 9, 2, '#d97757'], [13, -12, 1, 2, INK], [17, -12, 1, 2, INK], [13, -8, 5, 1, '#b85c40']]
    for (const stroke of strokes.slice(0, done)) r(...stroke)
    r(6, top + 3 + cycle(t, 5, 2), 3, 1, TAN)
    r(9, top + 3 + cycle(t, 5, 2), 1, 1, PINK)
  },

  console({ r, t, top, still }) {
    // Bug hunting, with a net.
    const p = still ? 0 : t % 3
    const caught = p > 2
    const bug = caught ? 13 : 24 - Math.round(p * 5)
    const y = caught ? -6 : -2 - cycle(t, 8, 2)
    r(bug, y, 3, 2, GREEN)
    r(bug - 1, y - 1, 1, 1, GREEN)
    r(bug + 3, y - 1, 1, 1, GREEN)
    r(bug + 1, y, 1, 1, INK)
    const drop = caught ? 4 : 0
    r(7, top + 3, 5, 1, BROWN)
    r(11, top - 3 + drop, 7, 1, GREY)
    r(11, top - 3 + drop, 1, 6, GREY)
    r(17, top - 3 + drop, 1, 6, GREY)
    r(12, top + 2 + drop, 5, 1, GREY)
    r(-4, top - 3, 8, 3, TAN)
    r(-7, top - 1, 14, 1, TAN)
  },

  terminal({ r, ctx, t, top }) {
    // Green rain; Claw'd goes full operator.
    for (let i = 0; i < 9; i++) {
      const head = ((i * 7 + Math.floor(t * (6 + (i % 4) * 2))) % 26) - 24
      for (let k = 0; k < 5; k++) {
        ctx.globalAlpha = 1 - k * 0.2
        const y = head - k * 2
        if (y > -24 && y < 0 && (i < 3 || i > 5 || y < top - 2)) r(-18 + i * 4, y, 1, 1, k ? GREEN : WHITE)
      }
    }
    ctx.globalAlpha = 1
    r(-5, top + 2, 4, 2, INK)
    r(1, top + 2, 4, 2, INK)
    r(-1, top + 2, 2, 1, INK)
    r(-7, top + 8, 14, 1, DARK)
  },

  files({ r, t, top, still }) {
    // Rummaging in a very large folder, paper everywhere.
    r(8, -9, 6, 2, TAN)
    r(8, -7, 13, 7, TAN)
    r(8, -5, 13, 5, '#d9b57c')
    r(6, top + 3 + cycle(t, 6, 2) * 2, 3, 2, '#d97757')
    for (let i = 0; i < 4; i++) {
      const p = still ? 0.3 : (t * 0.9 + i / 4) % 1
      const x = Math.round(13 - p * (14 + i * 4) + (i % 2 ? p * 24 : 0))
      const y = Math.round(-8 - Math.sin(p * Math.PI) * (10 + i * 2) + p * 6)
      r(x, y, 3, 4, WHITE)
      r(x, y + 1, 2, 1, GREY)
    }
  },

  editor({ r, t, top, still }) {
    // Hard at work stacking lines of code like bricks.
    r(-4, top - 3, 8, 3, ORANGE)
    r(-7, top - 1, 14, 1, ORANGE)
    const placed = still ? 5 : cycle(t, 1.5, 8)
    const lines = [[8, PURPLE], [11, CYAN], [6, GREEN], [10, YELLOW], [7, PINK], [12, CYAN]]
    lines.slice(0, placed).forEach(([w, color], i) => r(9 + (i % 3 ? 2 : 0), -2 - i * 3, w, 2, color))
    if (placed >= 6) for (let i = 0; i < 6; i++) r(10 + i * 2, -20 - ((i + cycle(t, 8, 3)) % 3), 1, 1, YELLOW)
  },

  chats({ r, t, top, still }) {
    // Mail carrier.
    r(-5, top - 3, 10, 3, NAVY)
    r(-7, top - 1, 8, 1, DARK)
    r(-1, top - 2, 2, 1, YELLOW)
    r(-9, top + 4, 5, 5, BROWN)
    for (let i = 0; i < 6; i++) r(-5 + i * 2, top + i, 1, 1, BROWN)
    const p = still ? 0.5 : t % 1
    const x = 8 + Math.round(p * 10)
    const y = Math.round(top + 3 - Math.sin(p * Math.PI) * 9)
    r(x, y, 6, 4, WHITE)
    r(x + 1, y + 1, 1, 1, GREY)
    r(x + 4, y + 1, 1, 1, GREY)
    r(x + 2, y + 2, 2, 1, RED)
  },

  tasks({ r, t, top, still }) {
    // Supervisor with a clipboard, ticking things off.
    r(7, top, 10, 12, BROWN)
    r(8, top + 1, 8, 10, WHITE)
    r(10, top - 1, 4, 2, GREY)
    const ticked = still ? 3 : cycle(t, 1.2, 5)
    for (let i = 0; i < 4; i++) {
      r(11, top + 3 + i * 2, 4, 1, GREY)
      if (i < ticked) r(9, top + 3 + i * 2, 1, 1, GREEN)
    }
  },

  tourist({ r, t, top, still }) {
    // Sun hat, loud shirt, camera round the neck.
    r(-5, top - 3, 10, 3, TAN)
    r(-9, top - 1, 18, 1, TAN)
    r(-5, top - 1, 10, 1, RED)
    r(-6, top + 6, 12, 2, CYAN)
    for (let x = -5; x < 6; x += 3) r(x, top + 6 + (x & 1), 1, 1, PINK)
    r(-3, top + 5, 6, 3, DARK)
    r(-1, top + 6, 2, 2, GREY)
    const p = still ? 1 : t % 3
    if (p > 2.4 && p < 2.55) {
      r(1, top + 2, 2, 5, WHITE)
      r(-1, top + 4, 6, 1, YELLOW)
    } else if (p < 1.8) {
      // Pointing at the sights.
      r(8, top - 2, 2, 2, '#d97757')
      r(11, top - 8, 3, 5, WHITE)
      r(12, top - 2, 1, 1, WHITE)
    }
  },

  campfire({ r, ctx, t, top, still }) {
    // A scarf, a fire, and a marshmallow that sometimes catches.
    r(-7, top + 6, 14, 2, RED)
    r(-8, top + 7, 2, 4, RED)
    const flicker = still ? 0 : cycle(t, 7, 3)
    r(12, -2, 12, 2, BROWN)
    r(14, -7 - flicker, 8, 5 + flicker, ORANGE)
    r(16, -10 + flicker, 4, 5, YELLOW)
    r(17, -5, 2, 3, WHITE)
    ctx.globalAlpha = 0.2
    r(9, -13, 18, 13, ORANGE)
    ctx.globalAlpha = 1
    for (let i = 0; i < 9; i++) r(7 + i, top + 3 - Math.floor(i / 3), 1, 1, TAN)
    const burning = !still && t % 6 > 4.5
    r(15, top - 1, 3, 3, burning ? DARK : WHITE)
    if (burning) r(15, top - 3 - flicker % 2, 3, 2, ORANGE)
  },

  keytar({ r, glyph, t, top, still }) {
    r(-6, top + 1, 12, 3, DARK)
    r(-5, top + 2, 10, 1, PINK)
    r(-9, top + 6, 19, 4, PURPLE)
    r(-6, top + 7, 13, 2, WHITE)
    for (let x = -5; x < 6; x += 2) r(x, top + 7, 1, 1, INK)
    r(10, top + 5, 5, 2, PURPLE)
    const press = still ? 0 : cycle(t, 8, 6)
    r(-6 + press * 2, top + 6, 2, 2, '#d97757')
    for (let i = 0; i < 3; i++) {
      const p = still ? 0.4 : (t * 0.7 + i / 3) % 1
      glyph(-14 + i * 12, Math.round(top - 2 - p * 12), 'note', [CYAN, PINK, YELLOW][i])
    }
  },
}

/** Flying cap and goggles, shared by the two Flight Deck eggs. */
function aviator({ r, top }) {
  r(-6, top - 2, 12, 3, BROWN)
  r(-7, top, 2, 6, BROWN)
  r(5, top, 2, 6, BROWN)
  r(-5, top - 1, 4, 2, CYAN)
  r(1, top - 1, 4, 2, CYAN)
  r(-1, top - 1, 2, 1, OUTLINE)
  r(-6, top + 7, 12, 1, WHITE)
}
