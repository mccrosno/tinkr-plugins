// Lavender Synthwave: a frosted-glass, tiling-window-manager look for Tinkr.
// Pick it in the Appearance panel; change it in Settings > Plugin settings.

import { PALETTES, PALETTE_IDS, parseColor, tokensFor } from './palette.js'
import { wallpaper } from './wallpaper.js'
import { themeCss } from './style.js'
import { DECK_CSS, mountDeck } from './deck.js'

const FONTS = ['FiraCode Nerd Font Mono', 'JetBrainsMono Nerd Font', 'Cascadia Code', 'Consolas']

/** Settings that rebuild the strip rather than the theme. */
const DECK_KEYS = ['statusBar', 'visualizer']

let pending = null

/** @param {import('../tinkr-api').TinkrApi} api */
export function activate(api) {
  const state = { turns: 0, listeners: new Set() }
  const notify = () => state.listeners.forEach((update) => update())
  /** Typed values already reported as wrong, so each is only mentioned once. */
  const reported = new Set()

  const number = (key) => {
    const setting = api.plugin.manifest.settings.find((s) => s.key === key)
    const value = Number(api.settings.get(key))
    return Math.min(setting.max, Math.max(setting.min, Number.isFinite(value) ? value : setting.default))
  }

  function customColor(key) {
    const typed = String(api.settings.get(key) ?? '').trim()
    if (!typed) return null
    const color = parseColor(typed)
    if (!color && !reported.has(typed)) {
      reported.add(typed)
      api.notifications.warn(`Lavender Synthwave: "${typed}" isn't a color. Try something like #b794ff or hotpink.`)
    }
    return color
  }

  function palette() {
    const base = PALETTES[api.settings.get('palette')] ?? PALETTES.lavender
    return { ...base, a1: customColor('accent') ?? base.a1, a2: customColor('accent2') ?? base.a2 }
  }

  /** The font the user asked for, with anything that could break out of CSS removed. */
  const typedFont = () => String(api.settings.get('fontName') ?? '').replace(/["'\\;{}<>,]/g, '').trim()

  function background(p) {
    const style = api.settings.get('wallpaper')
    const opacity = number('brightness') / 100
    if (style === 'custom') {
      // A file name inside the plugin's folder, nothing that climbs out of it.
      const file = String(api.settings.get('wallpaperFile') ?? '').trim()
      if (/^[\w\- .()]+\.(png|jpe?g|webp|gif|svg)$/i.test(file)) return { image: file, size: 'cover', opacity }
      if (file && !reported.has(file)) {
        reported.add(file)
        api.notifications.warn('Lavender Synthwave: give the name of a PNG, JPEG, WebP, GIF or SVG file in the plugin\'s folder.')
      }
    }
    const motion = api.settings.get('motion') && !api.app.reducedMotion()
    return { image: wallpaper(p, style === 'custom' ? 'sunset' : style, motion), size: 'cover', position: 'center bottom', opacity }
  }

  function buildTheme() {
    const p = palette()
    const o = {
      blur: number('blur'),
      radius: number('radius'),
      borders: api.settings.get('borders'),
      borderWidth: number('borderWidth'),
      borderSpeed: number('borderSpeed'),
      glow: api.settings.get('glow'),
      fontScope: api.settings.get('fontScope'),
      scanlines: api.settings.get('scanlines'),
      scanlineStrength: number('scanlineStrength'),
    }

    const tokens = {
      ...tokensFor(p),
      gap: `${number('gap')}px`,
      radius: `${Math.min(o.radius, 10)}px`,
      'radius-sm': `${Math.min(o.radius, 7)}px`,
      'radius-card': `${o.radius}px`,
      'radius-popup': `${Math.min(o.radius, 14)}px`,
      // Pills while the windows are rounded; squared off with them otherwise.
      'radius-control': o.radius >= 10 ? '999px' : `${o.radius}px`,
    }
    if (o.fontScope !== 'off') {
      const own = typedFont()
      const mono = [...(own ? [own] : []), ...FONTS].map((name) => `"${name}"`).join(', ') + ', monospace'
      tokens['font-mono'] = mono
      if (o.fontScope === 'all') tokens.font = mono
    }

    const glass = number('glass') / 100
    const work = number('workGlass') / 100
    return {
      id: 'neon',
      name: 'Lavender Synthwave',
      kind: 'dark',
      tokens,
      background: background(p),
      translucency: glass,
      panelTranslucency: { editor: work, terminal: work },
      blur: o.blur,
      css: themeCss(p, o),
    }
  }

  const theme = api.themes.register(buildTheme())
  function applyTheme() {
    pending = null
    theme.set(buildTheme())
  }
  /** Several settings can change at once (a reset, say): rebuild once. */
  function scheduleTheme() {
    clearTimeout(pending)
    pending = setTimeout(applyTheme, 120)
  }

  api.styles.add(DECK_CSS)

  let deck = null
  function applyDeck() {
    deck?.dispose()
    const show = { statusBar: api.settings.get('statusBar'), visualizer: api.settings.get('visualizer') }
    deck =
      show.statusBar || show.visualizer
        ? api.ui.mount('chat.aboveComposer', (el) => mountDeck(el, api, state, show))
        : null
  }
  applyDeck()

  // The fetch screen: new PowerShell terminals run startup.ps1 while this theme is on.
  let startup = null
  /** The palette the startup was registered with; null while it isn't. */
  let startupPalette = null
  function applyStartup() {
    const wanted = api.settings.get('terminalFetch') && api.themes.current() === `${api.plugin.name}.neon`
    const label = wanted ? (PALETTES[api.settings.get('palette')] ?? PALETTES.lavender).label : null
    if (label === startupPalette) return
    startup?.dispose()
    startup =
      label === null
        ? null
        : api.terminal.registerStartup({ powershell: 'startup.ps1', env: { LAVENDER_SYNTHWAVE_PALETTE: label } })
    startupPalette = label
  }
  applyStartup()
  api.themes.onDidChange(applyStartup)

  api.settings.onDidChange((key) => {
    if (key === 'terminalFetch' || key === 'palette') applyStartup()
    if (key === 'terminalFetch') return
    if (DECK_KEYS.includes(key)) applyDeck()
    else scheduleTheme()
    notify()
  })
  api.app.onDidChangeReducedMotion(scheduleTheme)
  api.app.onDidChangeActivity(notify)
  api.app.onDidFinishTurn(() => {
    state.turns++
    notify()
  })

  api.commands.register({
    id: 'settings',
    title: 'Lavender Synthwave: settings',
    run: () => api.commands.execute('view.pluginSettings', api.plugin.name),
  })
  api.commands.register({
    id: 'nextPalette',
    title: 'Lavender Synthwave: next palette',
    keybinding: 'Ctrl+Alt+P',
    run: () => {
      const next = PALETTE_IDS[(PALETTE_IDS.indexOf(api.settings.get('palette')) + 1) % PALETTE_IDS.length]
      api.settings.set('palette', next)
      api.notifications.info(`Palette: ${PALETTES[next].label}`)
    },
  })
}

export function deactivate() {
  clearTimeout(pending)
}
