// Colors. A palette is a handful of base colors; every Tinkr token is worked out from
// them, so a custom accent color flows through the whole theme.

/** a1 is the main accent, a2 the hot second color, a3 the cool third one. */
export const PALETTES = {
  lavender: {
    label: 'Lavender Dusk',
    night: '#0c0720', dusk: '#2b1656', horizon: '#8a3a9c',
    bg: '#150e2a', surface: '#1e1538', surface2: '#2f2156', border: '#4d3a80',
    text: '#eee7ff', muted: '#a99ad2',
    a1: '#b794ff', a2: '#ff7ad9', a3: '#6ee7ff', sun: '#ffd6a5',
  },
  outrun: {
    label: 'Neon Outrun',
    night: '#12031f', dusk: '#3a0b52', horizon: '#c02a7a',
    bg: '#180a26', surface: '#231033', surface2: '#38194f', border: '#612a7a',
    text: '#fbe9ff', muted: '#bd96cc',
    a1: '#ff4fd8', a2: '#ffa14f', a3: '#36e2ff', sun: '#ffe45c',
  },
  miami: {
    label: 'Miami Night',
    night: '#050b1f', dusk: '#152a5c', horizon: '#7a3f9e',
    bg: '#0b1128', surface: '#111a38', surface2: '#1d2a55', border: '#33477f',
    text: '#e6f4ff', muted: '#91a8cf',
    a1: '#5ef2ff', a2: '#ff6ac1', a3: '#b794ff', sun: '#ffc48a',
  },
  ultraviolet: {
    label: 'Ultraviolet',
    night: '#07041a', dusk: '#1d1060', horizon: '#5a2fc0',
    bg: '#0e0a26', surface: '#171038', surface2: '#251a5a', border: '#41308c',
    text: '#ebe8ff', muted: '#9c96d6',
    a1: '#9d7bff', a2: '#5b9dff', a3: '#e69bff', sun: '#c9b6ff',
  },
  pastel: {
    label: 'Pastel Vapor',
    night: '#1d1638', dusk: '#4a3a78', horizon: '#c88ac0',
    bg: '#221b3c', surface: '#2c2450', surface2: '#40366b', border: '#675a99',
    text: '#f7f2ff', muted: '#bfb2de',
    a1: '#d4b8ff', a2: '#ffb3de', a3: '#a8f0e8', sun: '#ffe3c2',
  },
}

export const PALETTE_IDS = Object.keys(PALETTES)

/**
 * Turn whatever the user typed into "#rrggbb", or null if it isn't a color. Only the
 * result of this goes into CSS or SVG, never the typed text.
 */
export function parseColor(text) {
  const value = /^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(text) ? `#${text}` : text
  if (!CSS.supports('color', value)) return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = value
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b, alpha] = ctx.getImageData(0, 0, 1, 1).data
  return alpha === 0 ? null : toHex([r, g, b])
}

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toHex = (rgb) => '#' + rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')

/** `amount` of `b` mixed into `a`, from 0 to 1. */
export function mix(a, b, amount) {
  const from = toRgb(a)
  const to = toRgb(b)
  return toHex(from.map((c, i) => c + (to[i] - c) * amount))
}

/** The color with an opacity from 0 to 1, as "#rrggbbaa". */
export function alpha(hex, opacity) {
  return hex + Math.round(opacity * 255).toString(16).padStart(2, '0')
}

/** Dark or light text, whichever reads better on the color. */
function textOn(hex) {
  const [r, g, b] = toRgb(hex).map((channel) => {
    const c = channel / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.22 ? '#140a26' : '#ffffff'
}

/** Every theme token for a palette. */
export function tokensFor(p) {
  const green = '#72f1b8'
  const yellow = '#fede5d'
  const red = '#ff6b8b'
  const cyan = '#36f9f6'
  const light = (color) => mix(color, '#ffffff', 0.3)
  return {
    window: p.night,
    bg: p.bg,
    surface: p.surface,
    'surface-2': p.surface2,
    border: alpha(p.border, 0.75),
    text: p.text,
    'text-muted': p.muted,
    accent: p.a1,
    'accent-hover': mix(p.a1, '#ffffff', 0.22),
    'on-accent': textOn(p.a1),
    'user-bubble': alpha(mix(p.surface2, p.a1, 0.25), 0.7),
    'user-bubble-text': p.text,
    ok: green,
    warn: yellow,
    danger: red,
    'danger-bg': '#4a1630',
    'code-bg': alpha(mix(p.night, '#000000', 0.15), 0.72),
    focus: alpha(p.a1, 0.55),
    selection: alpha(p.a2, 0.28),
    'gutter-text': mix(p.muted, p.bg, 0.4),
    'active-line': alpha(p.a1, 0.08),
    popup: alpha(p.surface, 0.88),
    shadow: `0 8px 32px #00000080, 0 0 18px ${alpha(p.a1, 0.2)}`,
    'syntax-keyword': p.a2,
    'syntax-string': green,
    'syntax-number': '#ff9e64',
    'syntax-comment': mix(p.muted, p.bg, 0.25),
    'syntax-function': p.a3,
    'syntax-type': p.a1,
    'syntax-property': mix(p.a3, p.text, 0.45),
    'syntax-heading': yellow,
    'diff-added-bg': alpha(green, 0.12),
    'diff-added-strong': alpha(green, 0.3),
    'diff-removed-bg': alpha(red, 0.14),
    'diff-removed-strong': alpha(red, 0.34),
    'term-black': p.surface2,
    'term-red': red,
    'term-green': green,
    'term-yellow': yellow,
    // The main accent, so "blue" text (and the fetch screen) matches the palette.
    'term-blue': p.a1,
    'term-magenta': p.a2,
    'term-cyan': cyan,
    'term-white': mix(p.text, p.muted, 0.35),
    'term-bright-black': p.muted,
    'term-bright-red': light(red),
    'term-bright-green': light(green),
    'term-bright-yellow': light(yellow),
    'term-bright-blue': light(p.a1),
    'term-bright-magenta': light(p.a2),
    'term-bright-cyan': light(cyan),
    'term-bright-white': '#ffffff',
  }
}
