// The theme's stylesheet. It belongs to the theme, so all of it switches off when another
// theme is picked. Pieces of Tinkr are named by part (see ../tinkr-parts.md).

import { alpha } from './palette.js'

const part = (name) => `[data-tk-part~="${name}"]`
const CARD = part('card')
const TAB = part('tab')
const COMPOSER = part('chat.composer')
const MESSAGE = part('chat.message')

/** A gradient outline: a layer over the element, masked down to its edge. */
const ring = (width) => `
  content: '';
  position: absolute;
  inset: 0;
  z-index: 30;
  padding: ${width}px;
  border-radius: inherit;
  pointer-events: none;
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;`

function borders(p, o) {
  if (o.borders === 'off') return ''
  const spinning = `
  background: conic-gradient(from var(--lsw-angle), ${p.a1}, ${p.a2}, ${p.a1}, ${p.a3}, ${p.a1});
  animation: lsw-spin ${o.borderSpeed}s linear infinite;`
  const still = `
  background: linear-gradient(135deg, ${p.a1}, ${alpha(p.a2, 0.75)} 50%, ${alpha(p.a3, 0.8)});
  animation: none;`
  const dim = `
  background: ${alpha(p.a1, 0.28)};
  animation: none;`

  let css = `
${CARD} { position: relative; }
${CARD}::after { ${ring(o.borderWidth)} }
${part('titlebar')}::after { ${ring(1)} ${still} }
${part('rail')} { box-shadow: inset 0 0 0 1px ${alpha(p.a1, 0.4)}; }
`
  // The side bar with labels is a window like the others, so it gets the same outline.
  const bar = `${part('rail')}[data-tk-state~="stacked"]`
  css += `
${bar} { box-shadow: 0 10px 34px rgb(0 0 0 / 0.35); }
${bar}::after { ${ring(o.borderWidth)} ${o.borders === 'all' ? spinning : o.borders === 'static' ? still : dim} }
`
  if (o.borders === 'focus') css += `${bar}:hover::after { ${spinning} }\n`
  if (o.borders === 'all') css += `${CARD}::after { ${spinning} }\n`
  else if (o.borders === 'static') css += `${CARD}::after { ${still} }\n`
  else {
    // Like a tiling window manager: only the window in use gets the bright border, and
    // the one under the mouse wins over the one with the cursor in it.
    css += `
${CARD}::after { ${dim} }
${CARD}:is(:hover, :focus-within)::after { ${spinning} }
${part('dock')}:has(${CARD}:hover) ${CARD}:not(:hover)::after { ${dim} }
`
  }
  return css
}

function glow(p, o) {
  const size = { off: 0, soft: 6, strong: 12 }[o.glow]
  if (!size) return ''
  return `
${TAB}[data-tk-state~="active"] { text-shadow: 0 0 ${size}px ${p.a1}; }
${part('titlebar')} > div:first-child > svg { filter: drop-shadow(0 0 ${size / 2}px ${p.a2}); }
${part('rail.button')}[data-tk-state~="active"] svg { filter: drop-shadow(0 0 ${size / 1.5}px ${p.a1}); }
${MESSAGE}[data-tk-role="assistant"] :is(h1, h2, h3, h4) { text-shadow: 0 0 ${size * 1.5}px ${alpha(p.a2, 0.85)}; }
${part('chat.tool')}[data-tk-state~="running"] { text-shadow: 0 0 ${size}px ${p.a3}; }
${part('chat.working')} { text-shadow: 0 0 ${size}px var(--lsw-state); }
${part('chat.bubble')} { box-shadow: 0 0 ${size * 3}px ${alpha(p.a1, 0.28)}; }
${COMPOSER} { box-shadow: 0 0 ${size * 2}px color-mix(in srgb, var(--lsw-state) 35%, transparent); }
${COMPOSER}:focus-within { box-shadow: 0 0 ${size * 3.5}px color-mix(in srgb, var(--lsw-state) 55%, transparent); }
`
}

function font(o) {
  if (o.fontScope !== 'chrome') return ''
  const names = ['titlebar', 'titlebar.search', 'rail', 'card.header', 'chat.toolbar', 'chat.picker', 'chat.tool', 'chat.working']
  return `${names.map(part).join(', ')} { font-family: var(--tk-font-mono); }`
}

function scanlines(o) {
  if (!o.scanlines) return ''
  const strength = o.scanlineStrength / 100
  return `
html::after {
  content: '';
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  pointer-events: none;
  background:
    repeating-linear-gradient(to bottom, transparent 0 2px, rgb(0 0 0 / ${strength}) 2px 3px),
    radial-gradient(ellipse at center, transparent 62%, rgb(0 0 0 / ${strength * 2}) 100%);
}`
}

export function themeCss(p, o) {
  const radius = `${o.radius}px`
  return `
@property --lsw-angle { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
@keyframes lsw-spin { to { --lsw-angle: 360deg; } }
@keyframes lsw-breathe { 50% { filter: brightness(1.35); } }

:root {
  --lsw-a1: ${p.a1};
  --lsw-a2: ${p.a2};
  --lsw-a3: ${p.a3};
  /* The color of what Claude is doing: borders and the status bar follow it. */
  --lsw-state: ${p.a1};
}
html[data-tk-activity="thinking"] { --lsw-state: ${p.a3}; }
html[data-tk-activity="tool"] { --lsw-state: ${p.a2}; }
html[data-tk-activity="waiting"] { --lsw-state: var(--tk-warn); }

${part('window')} { scrollbar-color: ${alpha(p.a1, 0.5)} transparent; }

/* The status bar and visualizer only show while this theme is on. */
div.lsw-deck { display: flex; }

/* Panels as floating tiled windows. */
${CARD} { border-radius: ${radius}; box-shadow: 0 10px 34px rgb(0 0 0 / 0.35); }
${part('titlebar')}, ${part('rail')} { border-radius: ${radius}; }

/* Tabs, rail and search as pills. */
${TAB} { border-radius: 999px; }
${TAB}[data-tk-state~="active"] {
  background: linear-gradient(100deg, ${alpha(p.a1, 0.42)}, ${alpha(p.a2, 0.24)});
  box-shadow: inset 0 0 0 1px ${alpha(p.a1, 0.55)};
}
${part('rail.button')} { border-radius: ${Math.min(o.radius, 12)}px; }
${part('rail.button')}:hover:not([aria-disabled="true"]) { color: ${p.a2}; }
${part('rail.button')}[data-tk-state~="active"] {
  color: ${p.a1};
  background: linear-gradient(160deg, ${alpha(p.a1, 0.32)}, ${alpha(p.a2, 0.14)});
}
${part('titlebar.search')} { border-radius: 999px; border-color: ${alpha(p.a1, 0.45)}; }
${part('titlebar.search')}:hover { border-color: ${p.a2}; }

/* The conversation. */
${part('chat.bubble')} {
  border-radius: ${radius};
  border: 1px solid ${alpha(p.a1, 0.5)};
  background: linear-gradient(135deg, ${alpha(p.a1, 0.3)}, ${alpha(p.a2, 0.17)});
}
${MESSAGE}[data-tk-role="assistant"] :is(h1, h2, h3, h4) { color: ${p.a2}; }
${MESSAGE}[data-tk-role="assistant"] a { color: ${p.a3}; }
${MESSAGE}[data-tk-role="assistant"] :not(pre) > code { color: ${p.a3}; }
${MESSAGE} pre {
  border: 1px solid ${alpha(p.a1, 0.35)};
  border-left: 3px solid ${p.a2};
  border-radius: ${Math.min(o.radius, 10)}px;
}
${part('chat.tool')}[data-tk-state~="running"] { color: ${p.a3}; }
${part('chat.working')} { color: var(--lsw-state); }

/* The message box. */
${COMPOSER} {
  border-radius: ${radius};
  --tk-composer-border: color-mix(in srgb, var(--lsw-state) 55%, transparent);
  --tk-composer-border-focus: var(--lsw-state);
}
${part('chat.send')}:not(:disabled),
${part('chat.stop')} { background-image: linear-gradient(135deg, ${p.a1}, ${p.a2}); }
${part('chat.send')}:hover:not(:disabled),
${part('chat.stop')}:hover { filter: brightness(1.18); }
${part('chat.stop')} { animation: lsw-breathe 1.8s ease-in-out infinite; }

/* Menus and popups: frosted too. */
:is(${part('menu')}, ${part('palette')}, ${part('toast')}) {
  border: 1px solid ${alpha(p.a1, 0.5)};
  backdrop-filter: blur(${o.blur}px) saturate(1.4);
}

${borders(p, o)}
${glow(p, o)}
${font(o)}
${scanlines(o)}

@media (prefers-reduced-motion: reduce) {
  ${CARD}::after, ${part('rail')}::after, ${part('chat.stop')} { animation: none; }
}
`
}
