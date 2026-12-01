// The strip above the message box: status bar modules with a visualizer between them.
// The visualizer is plain CSS animation that speeds up and grows with what Claude is
// doing (it doesn't listen to any audio).

const BARS = 36

/** Styles that don't depend on settings. The theme turns the strip on. */
export const DECK_CSS = `
.lsw-deck {
  display: none;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  width: calc(100% - 24px);
  max-width: 720px;
  margin: 0 auto 6px;
  font: 11.5px/1.4 var(--tk-font-mono);
  white-space: nowrap;
}
.lsw-module {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 10px;
  border: 1px solid color-mix(in srgb, var(--lsw-a1, var(--tk-accent)) 45%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--tk-surface) 60%, transparent);
  color: var(--tk-text);
}
.lsw-module.lsw-name { color: var(--lsw-a1, var(--tk-accent)); font-weight: 600; }
.lsw-module.lsw-state { color: var(--lsw-state, var(--tk-accent)); border-color: currentColor; }
.lsw-module.lsw-time { color: var(--lsw-a3, var(--tk-accent)); }
.lsw-dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; box-shadow: 0 0 8px currentColor; }
.lsw-spacer { flex: 1; }

.lsw-viz {
  flex: 1;
  display: flex;
  align-items: flex-end;
  gap: 2px;
  min-width: 0;
  height: 24px;
  overflow: hidden;
}
.lsw-bar {
  flex: 1;
  height: 100%;
  border-radius: 2px 2px 0 0;
  background: linear-gradient(to top, var(--lsw-a1, var(--tk-accent)), var(--lsw-state, var(--tk-accent-hover)));
  transform-origin: bottom;
  transform: scaleY(0.1);
  animation: lsw-bounce var(--lsw-time) ease-in-out var(--lsw-delay) infinite alternate;
}
@keyframes lsw-bounce { from { transform: scaleY(0.08); } to { transform: scaleY(var(--lsw-peak)); } }
html[data-tk-activity="idle"] .lsw-bar { animation: none; }
html[data-tk-activity="waiting"] .lsw-bar { animation-duration: 1.6s; }
html[data-tk-activity="thinking"] .lsw-bar { animation-duration: calc(var(--lsw-time) * 1.7); }
@media (prefers-reduced-motion: reduce) {
  .lsw-bar { animation: none; transform: scaleY(calc(var(--lsw-peak) * 0.5)); }
}
@container (max-width: 520px) { .lsw-module.lsw-extra { display: none; } }
`

export function activityLabel({ kind, tool }) {
  if (kind === 'tool') return tool ? `running ${tool}` : 'running'
  if (kind === 'waiting') return 'needs you'
  return kind
}

function make(tag, className, text) {
  const el = document.createElement(tag)
  el.className = className
  if (text !== undefined) el.textContent = text
  return el
}

function visualizer() {
  const viz = make('div', 'lsw-viz')
  viz.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < BARS; i++) {
    const bar = make('span', 'lsw-bar')
    // Fixed pseudo-random numbers, so neighbors move out of step.
    const wave = (k) => Math.abs(Math.sin(i * k))
    bar.style.setProperty('--lsw-peak', String(0.3 + wave(1.7) * 0.7))
    bar.style.setProperty('--lsw-time', `${(0.28 + wave(2.9) * 0.4).toFixed(2)}s`)
    bar.style.setProperty('--lsw-delay', `${(-wave(4.3)).toFixed(2)}s`)
    viz.append(bar)
  }
  return viz
}

/**
 * Fill `el` with the strip.
 * @returns {() => void} cleanup
 */
export function mountDeck(el, api, state, show) {
  const deck = make('div', 'lsw-deck')
  let update = () => {}

  if (show.statusBar) {
    const name = make('div', 'lsw-module lsw-name lsw-extra', '◆ tinkr')
    const activity = make('div', 'lsw-module lsw-state')
    const label = make('span', '')
    activity.append(make('span', 'lsw-dot'), label)
    const turns = make('div', 'lsw-module lsw-extra')
    const date = make('div', 'lsw-module lsw-extra')
    const time = make('div', 'lsw-module lsw-time')
    deck.append(name, activity, show.visualizer ? visualizer() : make('span', 'lsw-spacer'), turns, date, time)

    update = () => {
      const now = new Date()
      label.textContent = activityLabel(api.app.activity())
      turns.textContent = `↻ ${state.turns}`
      turns.title = 'Replies finished since the theme loaded'
      date.textContent = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
      time.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  } else if (show.visualizer) deck.append(visualizer())

  el.style.containerType = 'inline-size'
  el.append(deck)
  update()
  state.listeners.add(update)
  const timer = setInterval(update, 5000)

  return () => {
    clearInterval(timer)
    state.listeners.delete(update)
    deck.remove()
  }
}
