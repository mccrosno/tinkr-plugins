// Easter eggs. SPOILERS: if you'd rather find them yourself, stop reading here.
//
// Only the eggs for Tinkr's own panels are here, plus "tourist" for everyone else's. A
// plugin's own eggs are saved with that plugin (handEggs.js, madeEggs.js).
// `paneEgg` says which one applies; `drawEgg` draws it over Claw'd, using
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
const BUILT_IN = ['console', 'terminal', 'files', 'editor', 'chats', 'tasks', 'plugins', 'settings', 'appearance']

/**
 * The eggs here that take two Claw'ds, with how far apart they stand (units, middle to
 * middle). The two face each other and each draws its own half, so +x is towards the
 * partner; the kit's `role` says which one this is (0 on the left, 1 on the right), and
 * `t` is the same for both. A panel must keep at least one egg that is not listed here,
 * for when there's only one Claw'd around.
 */
export const DUOS = { 'chats-2': { gap: 36 } }

/** A built-in panel's three egg ids. */
const variants = (panel) => [panel, `${panel}-2`, `${panel}-3`]

/** The egg two Claw'ds can do together in this panel, or null. */
export const paneDuo = (panel) => (BUILT_IN.includes(panel) ? (variants(panel).find((id) => DUOS[id]) ?? null) : null)

/** Every egg drawn here, grouped by the panel it turns up in,
 * for the wardrobe's Easter eggs tab. `when` says what else it takes, if anything. */
export const EGG_GROUPS = [
  { panel: 'Console', eggs: [{ id: 'console', name: 'Bug hunter' }, { id: 'console-2', name: 'Firefighter' }, { id: 'console-3', name: 'Town crier' }] },
  { panel: 'Terminal', eggs: [{ id: 'terminal', name: 'Operator' }, { id: 'terminal-2', name: 'Wizard' }, { id: 'terminal-3', name: 'Speed typist' }] },
  { panel: 'Files', eggs: [{ id: 'files', name: 'Rummager' }, { id: 'files-2', name: 'Librarian' }, { id: 'files-3', name: 'Treasure hunter' }] },
  { panel: 'Editor', eggs: [{ id: 'editor', name: 'Bricklayer' }, { id: 'editor-2', name: 'Spaghetti chef' }, { id: 'editor-3', name: 'Proofreader' }] },
  { panel: 'Chats', eggs: [{ id: 'chats', name: 'Mail carrier' }, { id: 'chats-2', name: 'Tin can phone', duo: true }, { id: 'chats-3', name: 'Pigeon keeper' }] },
  { panel: 'Tasks', eggs: [{ id: 'tasks', name: 'Supervisor' }, { id: 'tasks-2', name: 'Referee' }, { id: 'tasks-3', name: 'Finish line' }] },
  { panel: 'Plugins', eggs: [{ id: 'plugins', name: 'Electrician' }, { id: 'plugins-2', name: 'Block builder' }, { id: 'plugins-3', name: 'Unboxing' }] },
  { panel: 'Settings', eggs: [{ id: 'settings', name: 'Mechanic' }, { id: 'settings-2', name: 'Big dial' }, { id: 'settings-3', name: 'Switchboard' }] },
  { panel: 'Appearance', eggs: [{ id: 'appearance', name: 'House painter' }, { id: 'appearance-2', name: 'Hat parade' }, { id: 'appearance-3', name: 'Colour wheel' }] },
  { panel: "Other plugins' panels", eggs: [{ id: 'tourist', name: 'Tourist' }] },
]

/** Which of a built-in panel's solo eggs to wear (`seed` picks, so it stays the same for
 * a visit). Any other egg comes back as it is. */
export function eggVariant(id, seed) {
  if (!BUILT_IN.includes(id)) return id
  const solo = variants(id).filter((variant) => !DUOS[variant])
  return solo[Math.abs(Math.floor(seed)) % solo.length]
}

/**
 * The egg drawn here for a pane, or null: one of Tinkr's own panels, or "tourist" for
 * another plugin's panel (their ids have a dot).
 */
export function paneEgg(panel) {
  if (!panel || panel === 'chat') return null
  if (BUILT_IN.includes(panel)) return panel
  return panel.includes('.') ? 'tourist' : null
}

/** Eggs come and go, so Claw'd still gets about. Seconds since arriving in the pane. */
export const paneEggDue = (seconds) => seconds % 40 >= 1 && seconds % 40 < 15
export const themeEggDue = (seconds) => seconds % 75 >= 20 && seconds % 75 < 33

export function drawEgg(id, kit) {
  EGGS[id]?.(kit)
}

export const EGG_IDS = () => Object.keys(EGGS)

const cycle = (t, rate, count) => Math.floor(t * rate) % count

const EGGS = {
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

  'console-2'({ r, t, top, still }) {
    // Firefighter, hosing down a stubborn error.
    r(-5, top - 4, 10, 3, RED)
    r(-7, top - 1, 14, 1, RED)
    r(-1, top - 3, 2, 2, YELLOW)
    r(7, top + 4, 5, 2, GREY)
    for (let i = 0; i < 7; i++) {
      const x = 12 + i
      r(x, Math.round(top + 4 + (i * i) / 8) + (still ? 0 : cycle(t + i / 9, 9, 2)), 1, 1, BLUE)
    }
    const flame = still ? 1 : cycle(t, 7, 3)
    r(17, -3 - flame, 5, 3 + flame, ORANGE)
    r(18, -5 + flame, 2, 3, YELLOW)
  },

  'console-3'({ r, glyph, t, top, still }) {
    // Town crier, ringing a bell for every warning.
    r(-6, top - 2, 12, 2, NAVY)
    r(-3, top - 4, 6, 2, NAVY)
    r(4, top - 5, 2, 3, WHITE)
    const swing = still ? 0 : cycle(t, 4, 2) * 2 - 1
    r(8, top + 2, 2, 1, BROWN)
    r(10 + swing, top + 1, 3, 3, YELLOW)
    r(9 + swing, top + 4, 5, 1, YELLOW)
    r(11 + swing * 2, top + 5, 1, 1, TAN)
    if (still || cycle(t, 2, 2)) glyph(12, top - 8, '!', YELLOW)
  },

  'terminal-2'({ r, t, top, still }) {
    // A wizard, because it's all incantations anyway.
    r(-7, top - 1, 14, 1, PURPLE)
    r(-5, top - 3, 10, 2, PURPLE)
    r(-3, top - 6, 7, 3, PURPLE)
    r(0, top - 9, 3, 3, PURPLE)
    r(2, top - 10, 3, 1, PURPLE)
    r(-2, top - 3, 1, 1, YELLOW)
    r(1, top - 6, 1, 1, YELLOW)
    r(10, top - 2, 1, 10, BROWN)
    r(9, top - 4, 3, 2, CYAN)
    for (let i = 0; i < 6; i++) {
      const p = still ? 0.5 : (t * 0.8 + i / 6) % 1
      r(Math.round(10 + Math.cos(i * 2.1) * p * 9), Math.round(top - 3 + Math.sin(i * 2.1) * p * 9), 1, 1, i % 2 ? GREEN : CYAN)
    }
  },

  'terminal-3'({ r, t, top, still }) {
    // Typing so fast the keyboard smokes.
    r(-6, top - 1, 12, 1, RED)
    r(-8, -4, 17, 4, DARK)
    for (let i = 0; i < 7; i++) {
      r(-7 + i * 2, -3, 1, 1, GREY)
      r(-6 + i * 2, -2, 1, 1, GREY)
    }
    const hit = still ? 0 : cycle(t, 12, 7)
    r(-7 + hit * 2, -3, 1, 1, GREEN)
    r(-7, -6 + (hit % 2), 3, 2, '#d97757')
    r(4, -5 - (hit % 2), 3, 2, '#d97757')
    for (let i = 0; i < 4; i++) {
      const p = still ? 0.4 : (t * 0.9 + i / 4) % 1
      r(10 + (i % 2) * 2, Math.round(-4 - p * 12), 2, 1, GREY)
    }
  },

  'files-2'({ r, t, top, still }) {
    // Librarian: glasses, and a stack that sways a bit.
    for (const x of [-6, 2]) {
      r(x, top + 1, 4, 1, OUTLINE)
      r(x, top + 4, 4, 1, OUTLINE)
    }
    r(-2, top + 2, 4, 1, OUTLINE)
    const spines = [RED, BLUE, GREEN, PURPLE, YELLOW, NAVY]
    spines.forEach((color, i) => {
      const lean = still ? 0 : Math.round(Math.sin(t * 2) * (i / 3))
      r(10 + lean + (i % 2), -2 - i * 3, 8, 2, color)
      r(11 + lean + (i % 2), -2 - i * 3, 1, 2, WHITE)
    })
  },

  'files-3'({ r, t, top, still }) {
    // A pirate who has found the one file that matters.
    r(-7, top - 2, 14, 2, DARK)
    r(-4, top - 5, 8, 3, DARK)
    r(-1, top - 4, 2, 2, WHITE)
    r(2, top + 1, 4, 3, INK)
    r(10, -6, 11, 6, BROWN)
    r(10, -4, 11, 1, YELLOW)
    r(15, -4, 1, 2, INK)
    r(10, -11, 11, 2, BROWN)
    for (let i = 0; i < 4; i++) r(11 + i * 3, -8 + (still ? 0 : cycle(t + i / 4, 3, 2)), 2, 2, YELLOW)
    r(14, -15 + (still ? 0 : cycle(t, 2, 2)), 4, 5, WHITE)
  },

  'editor-2'({ r, t, top, still }) {
    // Cooking up spaghetti code.
    r(-5, top - 2, 10, 2, WHITE)
    r(-6, top - 6, 12, 4, WHITE)
    r(-3, top - 7, 6, 1, WHITE)
    r(9, -6, 11, 6, GREY)
    r(8, -7, 13, 1, DARK)
    const stir = still ? 0 : cycle(t, 3, 4)
    for (let i = 0; i < 4; i++) r(10 + i * 2 + ((i + stir) % 2), -9, 1, 3, YELLOW)
    r(12 + stir, top - 2, 1, 7, BROWN)
    for (let i = 0; i < 3; i++) {
      const p = still ? 0.5 : (t * 0.6 + i / 3) % 1
      r(11 + i * 3, Math.round(-11 - p * 9), 1, 2, WHITE)
    }
  },

  'editor-3'({ r, t, top, still }) {
    // Proofreading with an enormous red pen.
    r(-6, top - 2, 12, 2, GREEN)
    r(-9, top - 1, 4, 1, GREEN)
    r(10, -14, 12, 14, WHITE)
    for (let i = 0; i < 5; i++) r(11, -12 + i * 3, 6 + (i % 3), 1, GREY)
    const marks = still ? 3 : cycle(t, 1.2, 5)
    for (let i = 0; i < Math.min(marks, 4); i++) {
      for (let x = 0; x < 6; x++) r(11 + x, -11 + i * 3 + (x % 2), 1, 1, RED)
    }
    const y = -11 + Math.min(marks, 3) * 3
    r(18, y - 1, 1, 1, INK)
    for (let i = 0; i < 5; i++) r(19 + (i > 2 ? 1 : 0), y - 2 - i, 2, 1, RED)
  },

  'chats-2'({ r, glyph, t, top, still, role = 0 }) {
    // A very secure line: a can each, and a string between them. For two (see DUOS).
    r(7, top + 1, 4, 5, GREY)
    r(7, top + 2, 4, 1, role ? BLUE : RED)
    // This half of the string, from the can to the middle, where it sags the most.
    const length = DUOS['chats-2'].gap / 2 - 11
    const string = (i) => Math.round(top + 3 + Math.sin((i / length) * (Math.PI / 2)) * 3)
    for (let i = 0; i < length; i++) r(11 + i, string(i), 1, 1, WHITE)
    // They take turns talking.
    const turn = still ? 0 : Math.floor(t / 1.6)
    const talking = turn % 2 === role
    if (talking) glyph(2, top - 7, turn % 4 < 2 ? '?' : '!', turn % 4 < 2 ? CYAN : YELLOW)
    if (still) return
    // The words travel down the talker's half, then up the listener's.
    const p = (t / 0.8) % 1
    if (p < 0.5 !== talking) return
    const along = Math.floor(((p * 2) % 1) * length)
    const i = talking ? along : length - 1 - along
    r(11 + i, string(i), 1, 1, YELLOW)
  },

  'chats-3'({ r, t, top, still }) {
    // Keeper of the carrier pigeons.
    r(-5, top - 2, 10, 2, TAN)
    r(-2, top - 4, 4, 2, TAN)
    const x = 10 + (still ? 0 : Math.round(Math.sin(t) * 4))
    const y = top - 6 + (still ? 0 : Math.round(Math.cos(t * 2) * 2))
    r(x, y, 6, 3, GREY)
    r(x + 5, y - 2, 3, 3, GREY)
    r(x + 6, y - 1, 1, 1, INK)
    r(x + 8, y - 1, 1, 1, ORANGE)
    const up = still || cycle(t, 6, 2)
    r(x + 1, up ? y - 3 : y + 3, 3, 3, WHITE)
    r(x + 2, y + 3, 3, 2, WHITE)
    r(x + 3, y + 3, 1, 2, RED)
    r(7, top + 3, 4, 1, BROWN)
  },

  'tasks-2'({ r, t, top, still }) {
    // Referee: stripes, a whistle, and a card for the overdue one.
    r(-5, top - 2, 10, 2, DARK)
    r(-8, top - 1, 3, 1, DARK)
    for (let x = -6; x < 6; x += 2) r(x, top + 6, 1, 2, x % 4 ? DARK : WHITE)
    r(-2, top + 5, 3, 1, GREY)
    const card = still || t % 4 > 2
    r(8, top + 3, 2, 2, '#d97757')
    if (card) {
      r(9, top - 6, 5, 8, YELLOW)
    } else {
      for (let i = 0; i < 3; i++) r(3 + i * 2, top + 4 - i, 1, 1, WHITE)
    }
  },

  'tasks-3'({ r, t, top, still }) {
    // Through the finish line, headband and all.
    r(-6, top, 12, 1, RED)
    r(-9, top + 1, 3, 1, RED)
    r(12, -16, 1, 16, GREY)
    for (let x = 0; x < 9; x++) {
      const wave = still ? 0 : Math.round(Math.sin(t * 6 + x / 2))
      for (let y = 0; y < 3; y++) r(13 + x, -16 + y * 2 + wave, 1, 2, (x + y) % 2 ? INK : WHITE)
    }
    const colors = [RED, YELLOW, GREEN, BLUE, PINK]
    for (let i = 0; i < 12; i++) {
      const fall = (i * 5.3 + (still ? 0 : t * 8)) % 20
      r(((i * 11) % 28) - 14, Math.round(top - 14 + fall), 1, 1, colors[i % colors.length])
    }
  },

  plugins({ r, t, top, still }) {
    // Electrician: the plug goes in, and the lights come on.
    r(-5, top - 3, 10, 3, YELLOW)
    r(-7, top - 1, 14, 1, YELLOW)
    r(19, -10, 4, 10, GREY)
    r(20, -8, 1, 2, INK)
    r(20, -5, 1, 2, INK)
    const p = still ? 2 : t % 3
    const x = p < 1.5 ? 9 + Math.round((p / 1.5) * 5) : 14
    for (let i = 7; i < x; i++) r(i, top + 4 + (i % 4 < 2 ? 0 : 1), 1, 1, '#7a8291')
    r(x, top + 2, 3, 5, '#59606e')
    r(x + 3, top + 3, 2, 1, GREY)
    r(x + 3, top + 5, 2, 1, GREY)
    if (p >= 1.5 && cycle(t, 8, 2)) for (const [dx, dy] of [[18, -13], [21, -14], [23, -11], [17, 1]]) r(dx, dy, 1, 1, YELLOW)
  },

  'plugins-2'({ r, t, top, still }) {
    // Snapping new blocks onto the stack.
    r(-5, top - 2, 10, 2, RED)
    r(-8, top - 1, 3, 1, RED)
    const placed = still ? 3 : cycle(t, 1.2, 5)
    const colors = [RED, BLUE, GREEN, YELLOW]
    const block = (y, color) => {
      r(10, y, 9, 3, color)
      r(11, y - 1, 2, 1, color)
      r(16, y - 1, 2, 1, color)
    }
    for (let i = 0; i < Math.min(placed, 4); i++) block(-3 - i * 4, colors[i])
    if (placed < 4) block(-6 - placed * 4 - (still ? 0 : 2 - cycle(t, 5, 3)), colors[placed])
  },

  'plugins-3'({ r, t, top, still }) {
    // Unboxing a delivery: something springs out.
    r(-3, top - 2, 6, 2, PINK)
    r(-1, top - 3, 2, 1, PINK)
    const p = still ? 2 : t % 4
    r(9, -8, 12, 8, TAN)
    r(14, -8, 2, 8, BROWN)
    if (p < 1) {
      r(8, -10, 14, 2, TAN)
      r(14, -10, 2, 2, BROWN)
    } else {
      const up = Math.min(7, Math.round((p - 1) * 14))
      r(6, -9, 3, 1, TAN)
      r(21, -9, 3, 1, TAN)
      for (let i = 0; i < up; i++) r(14 + (i % 2), -9 - i, 2, 1, GREY)
      r(12, -13 - up, 6, 5, PURPLE)
      r(13, -12 - up, 1, 1, WHITE)
      r(16, -12 - up, 1, 1, WHITE)
    }
  },

  settings({ r, t, top, still }) {
    // Mechanic, tightening a very stubborn bolt.
    r(-5, top - 3, 10, 3, BLUE)
    r(4, top - 1, 4, 1, BLUE)
    const turn = still ? 0 : cycle(t, 3, 3)
    r(15, top + 1, 5, 5, '#59606e')
    r(16, top, 3, 7, '#59606e')
    r(16, top + 2, 3, 3, GREY)
    for (let i = 0; i < 8; i++) r(8 + i, top + 3 + Math.round(((turn - 1) * (8 - i)) / 3), 1, 2, GREY)
    r(15, top + 2, 2, 1, GREY)
    r(15, top + 4, 2, 1, GREY)
    if (turn === 2) {
      r(20, top - 2, 1, 1, YELLOW)
      r(22, top, 1, 1, YELLOW)
    }
  },

  'settings-2'({ r, t, top, still }) {
    // Cranking one enormous dial, all the way up.
    r(-6, top - 1, 12, 1, DARK)
    r(-7, top, 2, 4, DARK)
    r(5, top, 2, 4, DARK)
    r(11, -14, 10, 12, GREY)
    r(10, -12, 12, 8, GREY)
    r(12, -12, 8, 8, DARK)
    const step = still ? 5 : cycle(t, 2, 8)
    const marks = [[-4, 3], [-5, 0], [-4, -3], [-2, -5], [0, -5], [2, -4], [4, -2], [4, 1]]
    const [dx, dy] = marks[step]
    for (let i = 1; i <= 4; i++) r(16 + Math.round((dx * i) / 5), -8 + Math.round((dy * i) / 5), 1, 1, step > 5 ? RED : WHITE)
    for (let i = 0; i <= step; i++) r(9 + i * 2, -17, 1, 2, i > 5 ? RED : i > 3 ? YELLOW : GREEN)
  },

  'settings-3'({ r, t, top, still }) {
    // Flipping every switch to see what happens.
    r(-5, top - 2, 10, 2, GREEN)
    r(-1, top - 3, 2, 1, GREEN)
    r(9, -15, 13, 15, DARK)
    const beat = still ? 2 : cycle(t, 2, 8)
    for (let i = 0; i < 4; i++) {
      const on = ((beat >> (i % 3)) & 1) === 1
      const y = -13 + i * 3
      r(11, y, 6, 2, on ? GREEN : GREY)
      r(on ? 15 : 11, y, 2, 2, WHITE)
      r(19, y, 2, 2, on ? YELLOW : '#59606e')
    }
    r(7, top + 3 - (beat % 2), 3, 2, '#d97757')
  },

  appearance({ r, t, top, still }) {
    // Painting the wall, one coat at a time.
    r(-5, top - 3, 10, 3, WHITE)
    r(-7, top - 1, 5, 1, WHITE)
    r(1, top - 3, 2, 2, PINK)
    const p = still ? 0.6 : (t % 3) / 3
    const coat = [CYAN, PINK, YELLOW][still ? 0 : cycle(t, 1 / 3, 3)]
    const height = Math.round(p * 16)
    r(14, -height, 9, height, coat)
    r(13, -height - 2, 11, 3, coat)
    r(13, -height - 2, 11, 1, GREY)
    for (let i = 0; i < 6; i++) r(8 + i, Math.round(top + 4 + ((-height - 1 - (top + 4)) * i) / 6), 1, 1, BROWN)
  },

  'appearance-2'({ r, t, top, still }) {
    // Trying on hats, and checking the mirror.
    const hat = still ? 0 : cycle(t, 0.8, 3)
    if (hat === 0) {
      r(-4, top - 7, 8, 7, DARK)
      r(-6, top - 1, 12, 1, DARK)
      r(-4, top - 3, 8, 1, RED)
    } else if (hat === 1) {
      r(-6, top - 3, 12, 3, YELLOW)
      for (const x of [-6, -1, 4]) r(x, top - 5, 2, 2, YELLOW)
      r(-1, top - 2, 2, 1, RED)
    } else {
      r(-8, top - 1, 16, 1, PINK)
      r(-4, top - 3, 8, 2, PINK)
      r(3, top - 6, 2, 4, GREEN)
    }
    r(12, -17, 9, 14, BROWN)
    r(13, -16, 7, 12, CYAN)
    r(14, -15, 1, 4, WHITE)
    r(16, -3, 1, 3, BROWN)
    if (!still && t % 1.25 < 0.4) {
      r(9, top - 4, 1, 3, WHITE)
      r(8, top - 3, 3, 1, WHITE)
    }
  },

  'appearance-3'({ r, t, top, still }) {
    // Spinning a colour wheel to pick a theme.
    r(-5, top - 2, 11, 2, PURPLE)
    r(1, top - 3, 1, 1, PURPLE)
    const spin = still ? 0 : cycle(t, 6, 6)
    const colors = [RED, ORANGE, YELLOW, GREEN, BLUE, PURPLE]
    const slices = [[14, -15], [18, -13], [18, -8], [14, -6], [10, -8], [10, -13]]
    slices.forEach(([x, y], i) => r(x, y, 4, 4, colors[(i + spin) % 6]))
    r(14, -11, 4, 4, WHITE)
    r(15, -2, 2, 2, GREY)
    r(15, -17, 2, 2, INK)
    r(6, top + 3, 4, 2, TAN)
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

}
