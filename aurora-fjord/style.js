// The theme's stylesheet. It belongs to the theme, so all of it switches off when another
// theme is picked. Pieces of Tinkr are named by part (see ../tinkr-parts.md).

import { smokeCss } from './smoke.js'

const part = (name) => `[data-tk-part~="${name}"]`
const CARD = part('card')
const TAB = part('tab')
const COMPOSER = part('chat.composer')
const MESSAGE = part('chat.message')
const ASSISTANT = `${MESSAGE}[data-tk-role="assistant"]`

const mix = (color, percent) => `color-mix(in srgb, ${color} ${percent}%, transparent)`

export function themeCss(mood, art, motion) {
  const { a1, a2, a3 } = mood
  return `
@property --aur-angle { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
@property --aur-state { syntax: '<color>'; inherits: true; initial-value: ${a1}; }
@keyframes aur-twinkle { 0%, 100% { opacity: 0.1; } 22% { opacity: 0.95; } 45% { opacity: 0.35; } 70% { opacity: 0.85; } }
/* A shooting star: gone in a moment, then a long wait. */
@keyframes aur-shoot {
  0% { opacity: 0; translate: 0 0; }
  1% { opacity: 1; }
  7%, 100% { opacity: 0; translate: -34vw 13vw; }
}
@keyframes aur-turn { to { --aur-angle: 360deg; } }
@keyframes aur-rise { 0% { opacity: 1; } 100% { opacity: 0.2; } }
@keyframes aur-fall { 0% { opacity: 0.15; } 100% { opacity: 0.95; } }

/* The color of what Claude is doing. It fades from one to the next. */
:root { --aur-state: ${a1}; transition: --aur-state 0.8s; }
html[data-tk-activity="thinking"] { --aur-state: ${a3}; }
html[data-tk-activity="tool"] { --aur-state: ${a2}; }
html[data-tk-activity="waiting"] { --aur-state: #ffcf85; }

/* The two aurora layers, above the landscape and behind every panel. Only their opacity
   changes, which costs next to nothing, and out of step so the light seems to move. */
${part('window')}::after,
${part('dock')}::before {
  content: '';
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: center bottom / cover no-repeat;
  mix-blend-mode: screen;
}
${part('window')}::after {
  background-image: url("${art.auroraA}");
  opacity: 1;
  ${motion ? 'animation: aur-rise 11s ease-in-out infinite alternate;' : ''}
}
${part('dock')}::before {
  background-image: url("${art.auroraB}");
  opacity: 0.6;
  ${motion ? 'animation: aur-fall 17s ease-in-out infinite alternate;' : ''}
}

${smokeCss(motion)}

${part('dock')}::after {
  content: '';
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: url("${art.stars}") center bottom / cover no-repeat;
  opacity: 0.6;
  ${motion ? 'animation: aur-twinkle 7s ease-in-out infinite;' : ''}
}
${motion ? `html::after {
  content: '';
  position: fixed;
  top: 7vh;
  left: 78vw;
  width: 150px;
  height: 1.5px;
  rotate: -21deg;
  border-radius: 2px;
  z-index: 2147483000;
  pointer-events: none;
  opacity: 0;
  background: linear-gradient(90deg, #fff, ${mix(a2, 60)} 30%, transparent);
  filter: drop-shadow(0 0 5px ${a2});
  animation: aur-shoot 17s linear 4s infinite;
}` : ''}

/* Text keeps its edge over the bright parts of the sky. */
${part('chat.messages')}, ${part('chat.list')} { text-shadow: 0 1px 3px rgb(0 4 18 / 0.85); }
${MESSAGE} pre, ${ASSISTANT} :is(h1, h2, h3) { text-shadow: none; }
${CARD} {
  background-image: linear-gradient(165deg, rgb(190 225 255 / 0.055), transparent 28%, transparent 75%, ${mix(a3, 6)});
}
${part('card.header')} {
  background: linear-gradient(90deg, ${mix(a1, 55)}, ${mix(a2, 30)} 35%, ${mix(a3, 18)} 65%, transparent) bottom / 100% 1px no-repeat;
}

/* Panels: panes of dark ice with light catching the top edge. */
${CARD}, ${part('titlebar')}, ${part('rail')} {
  border-radius: 16px;
  box-shadow:
    inset 0 1px 0 rgb(220 240 255 / 0.14),
    inset 0 0 0 1px rgb(160 200 255 / 0.09),
    0 16px 40px rgb(0 4 18 / 0.45);
}
${CARD} { transition: box-shadow 0.4s; }
${CARD}:focus-within {
  box-shadow:
    inset 0 1px 0 ${mix(a1, 55)},
    inset 0 0 0 1px ${mix(a1, 22)},
    0 16px 44px rgb(0 4 18 / 0.5);
}

/* Tabs, rail and search. */
${TAB} { border-radius: 999px; transition: background-color 0.25s; }
${TAB}[data-tk-state~="active"] {
  background: linear-gradient(110deg, ${mix(a1, 24)}, ${mix(a2, 16)} 55%, ${mix(a3, 20)});
  box-shadow: inset 0 0 0 1px ${mix(a1, 30)};
}
${part('rail.button')} { border-radius: 12px; transition: color 0.2s, background-color 0.2s; }
${part('rail.button')}:hover:not([aria-disabled="true"]) { color: ${a1}; }
${part('rail.button')}[data-tk-state~="active"] {
  color: ${a1};
  background: linear-gradient(160deg, ${mix(a1, 22)}, ${mix(a3, 14)});
  box-shadow: inset 0 0 0 1px ${mix(a1, 28)};
}
${part('rail.button')}[data-tk-state~="active"] svg { filter: drop-shadow(0 0 5px ${mix(a1, 70)}); }
${part('titlebar.search')} { border-radius: 999px; }
${part('titlebar.search')}:hover { border-color: ${mix(a1, 60)}; }

/* The conversation. */
${MESSAGE} { line-height: 1.65; }
${part('chat.bubble')} {
  border-radius: 18px 18px 5px 18px;
  border: 1px solid ${mix(a2, 28)};
  background: linear-gradient(135deg, rgb(52 74 128 / 0.62), rgb(70 52 118 / 0.55));
  box-shadow: 0 8px 24px rgb(0 4 18 / 0.35);
}
${ASSISTANT} :is(h1, h2, h3) {
  width: fit-content;
  max-width: 100%;
  background: linear-gradient(95deg, ${a1}, ${a2} 55%, ${a3});
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
${ASSISTANT} a { color: ${a2}; text-underline-offset: 3px; }
${ASSISTANT} :not(pre) > code { color: ${a1}; }
${ASSISTANT} li::marker { color: ${a1}; }
${MESSAGE} pre {
  border: 1px solid rgb(160 200 255 / 0.13);
  border-radius: 12px;
  box-shadow: inset 0 1px 0 rgb(220 240 255 / 0.07), 0 8px 24px rgb(0 4 18 / 0.3);
}
${part('chat.working')} { color: var(--aur-state); text-shadow: 0 0 12px var(--aur-state); }
${part('chat.tool')}[data-tk-state~="running"] { color: ${a2}; }

/* The message box: a ring of aurora, brighter in use and slowly turning while Claude works. */
${COMPOSER} {
  border: 1px solid transparent;
  border-radius: 20px;
  background:
    linear-gradient(rgb(11 18 38 / 0.94), rgb(11 18 38 / 0.94)) padding-box,
    conic-gradient(from var(--aur-angle),
      ${mix(a1, 65)}, ${mix(a2, 22)}, ${mix(a3, 65)}, ${mix(a2, 22)}, ${mix(a1, 65)}) border-box;
  box-shadow: 0 10px 30px rgb(0 4 18 / 0.45), 0 0 18px ${mix('var(--aur-state)', 14)};
  transition: box-shadow 0.4s;
}
${COMPOSER}:focus-within {
  box-shadow: 0 10px 30px rgb(0 4 18 / 0.45), 0 0 30px ${mix('var(--aur-state)', 32)};
}
${COMPOSER}[data-tk-state~="busy"] { ${motion ? 'animation: aur-turn 5s linear infinite;' : ''} }
${part('chat.send')}, ${part('chat.stop')} { border-radius: 999px; }
${part('chat.send')}:not(:disabled),
${part('chat.stop')} { background-image: linear-gradient(135deg, ${a1}, ${a2}); color: #04121c; }
${part('chat.send')}:hover:not(:disabled),
${part('chat.stop')}:hover { filter: brightness(1.12); box-shadow: 0 0 16px ${mix(a1, 65)}; }

/* Menus and popups. */
:is(${part('menu')}, ${part('palette')}, ${part('toast')}) {
  border: 1px solid ${mix(a2, 28)};
  border-radius: 14px;
}

@media (prefers-reduced-motion: reduce) {
  html::after { display: none; }
  ${part('window')}::after, ${part('dock')}::before, ${part('dock')}::after, ${COMPOSER}[data-tk-state~="busy"] { animation: none; }
}
`
}
