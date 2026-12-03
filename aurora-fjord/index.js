// Aurora Fjord: northern lights over snowy peaks and a still lake, with panels of dark ice.
// Pick it in the Appearance panel; change it in Settings > Plugin settings.

import { MOODS } from './moods.js'
import { paint } from './scene.js'
import { themeCss } from './style.js'

/** @param {import('../tinkr-api').TinkrApi} api */
export function activate(api) {
  /** Painting takes a moment, so each sky is painted once. */
  const painted = new Map()

  function build() {
    const id = Object.hasOwn(MOODS, api.settings.get('sky')) ? api.settings.get('sky') : 'borealis'
    const mood = MOODS[id]
    if (!painted.has(id)) painted.set(id, paint(mood))
    const art = painted.get(id)
    const motion = api.settings.get('motion') && !api.app.reducedMotion()
    const typed = Number(api.settings.get('glass'))
    const glass = Math.min(80, Math.max(10, Number.isFinite(typed) ? typed : 50)) / 100

    return {
      id: 'fjord',
      name: 'Aurora Fjord',
      kind: 'dark',
      tokens: tokens(mood),
      background: { image: art.still, size: 'cover', position: 'center bottom' },
      translucency: glass,
      // Keeps the landscape solid: otherwise a desktop backdrop would show through it.
      windowTranslucency: 0,
      // Code and terminal text stay on a darker pane.
      panelTranslucency: { editor: glass * 0.55, terminal: glass * 0.55 },
      blur: 5,
      css: themeCss(mood, art, motion),
    }
  }

  const theme = api.themes.register(build())
  const inUse = () => api.themes.current() === `${api.plugin.name}.fjord`

  // "Admire the view": the panels fade away until the command is run again, or until Claude
  // needs an answer, so a question is never left hidden.
  let view = null
  const closeView = () => {
    view?.dispose()
    view = null
  }
  api.commands.register({
    id: 'view',
    title: 'Aurora Fjord: admire the view (run again to return)',
    keybinding: 'Ctrl+Alt+V',
    run: () => {
      if (view) return closeView()
      if (!inUse()) return api.notifications.info('Pick the Aurora Fjord theme in the Appearance panel first.')
      view = api.styles.add('[data-tk-part~="card"] { opacity: 0; pointer-events: none; transition: opacity 1.2s; }')
    },
  })
  api.app.onDidChangeActivity(({ kind }) => kind === 'waiting' && closeView())
  api.themes.onDidChange(() => inUse() || closeView())
  let pending = null
  const rebuild = () => {
    clearTimeout(pending)
    pending = setTimeout(() => theme.set(build()), 120)
  }
  api.settings.onDidChange(rebuild)
  api.app.onDidChangeReducedMotion(rebuild)
}

function tokens({ a1, a2, a3 }) {
  return {
    window: '#050a18',
    bg: '#0a1124',
    surface: '#0d162d',
    'surface-2': '#1a2745',
    border: '#2a3b60',
    text: '#eaf2ff',
    'text-muted': '#9db0d2',
    accent: a1,
    'accent-hover': `color-mix(in srgb, ${a1} 75%, white)`,
    'on-accent': '#04121c',
    'user-bubble': '#263864',
    ok: '#86e8ad',
    warn: '#ffcf85',
    danger: '#ff93a8',
    'danger-bg': '#3d1a2a',
    'code-bg': '#070d1d',
    focus: `color-mix(in srgb, ${a1} 50%, transparent)`,
    selection: `color-mix(in srgb, ${a2} 28%, transparent)`,
    'gutter-text': '#50628a',
    'active-line': '#9dc4ff0d',
    popup: '#0e172f',
    shadow: '0 14px 40px #00041299',
    'syntax-keyword': a3,
    'syntax-string': '#a4edbd',
    'syntax-number': '#ffcf9a',
    'syntax-comment': '#677ba3',
    'syntax-function': '#82c6ff',
    'syntax-type': a1,
    'syntax-property': '#b5dcf5',
    'syntax-heading': '#ffb8dc',
    'diff-added-bg': '#86e8ad1a',
    'diff-added-strong': '#86e8ad45',
    'diff-removed-bg': '#ff93a81a',
    'diff-removed-strong': '#ff93a845',
    'term-black': '#1a2745',
    'term-red': '#ff93a8',
    'term-green': '#86e8ad',
    'term-yellow': '#ffcf85',
    'term-blue': '#82c6ff',
    'term-magenta': '#c6a9ff',
    'term-cyan': '#72e6dc',
    'term-white': '#cddaf2',
    'term-bright-black': '#677ba3',
    'term-bright-red': '#ffb3c1',
    'term-bright-green': '#adf5c8',
    'term-bright-yellow': '#ffe0ae',
    'term-bright-blue': '#aedbff',
    'term-bright-magenta': '#dcc9ff',
    'term-bright-cyan': '#a6f5ee',
    'term-bright-white': '#f5f9ff',
    'composer-border-focus': a2,
    'user-bubble-text': '#f2f6ff',
    gap: '10px',
    radius: '10px',
    'radius-sm': '7px',
    'radius-card': '16px',
    'radius-popup': '14px',
    font: "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif",
    'font-mono': "'Cascadia Code', Consolas, ui-monospace, monospace",
  }
}
