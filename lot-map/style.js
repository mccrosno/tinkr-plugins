// Everything is drawn in the theme's own tokens, with no background of its own, so the
// panel looks like Tinkr's other panels and changes with the theme.

export const CSS = `
.lot-map { flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; container-type: size;
  --lm-node: var(--tk-surface-2); --lm-line: var(--tk-border); --lm-muted: var(--tk-text-muted);
  --lm-accent: var(--tk-accent); --lm-bright: var(--tk-accent-hover); --lm-error: var(--tk-danger);
  --lm-memory: var(--tk-term-cyan, var(--tk-ok));
  color: var(--tk-text); font: 12px/1.4 var(--tk-font); }

.lot-map-layout { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 8px; }

.lot-map-head { display: flex; align-items: center; gap: 6px; min-width: 0; font-weight: 600; }
.lot-map-dot { flex: none; width: 9px; height: 9px; border-radius: 50%;
  background: color-mix(in srgb, var(--tk-text-muted) 40%, transparent); }
.lot-map-dot[data-kind="thinking"], .lot-map-dot[data-kind="replying"], .lot-map-dot[data-kind="tool"] {
  background: var(--tk-accent); animation: lot-map-blink 1.4s ease-in-out infinite; }
.lot-map-dot[data-kind="waiting"] { background: var(--tk-warn); }
@keyframes lot-map-blink { 50% { opacity: 0.45; } }
.lot-map-now { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.lot-map-start { flex: none; margin: -3px 0; }
.lot-map-player { display: flex; align-items: center; gap: 6px; min-width: 0; }
.lot-map-player[hidden] { display: none; }
.lot-map-player button, .lot-map-player .lot-map-speed { flex: none; }
.lot-map-seek { flex: 1; min-width: 40px; accent-color: var(--tk-accent); }
.lot-map-dot[data-kind="replaying"] { background: var(--tk-warn); animation: lot-map-blink 1.4s ease-in-out infinite; }
@container (max-width: 270px) {
  .lot-map-speed { display: none; }
}

.lot-map-card { min-width: 0; min-height: 0; border: 1px solid var(--tk-border); border-radius: var(--tk-radius-sm); }
.lot-map-body { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.lot-map-picture { flex: 0 1 auto; width: 100%; aspect-ratio: 412 / 418; max-height: 68%; position: relative; }
.lot-map-picture svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.lot-map-feed { flex: 1 1 0; display: flex; flex-direction: column; gap: 4px; padding: 8px 10px; }
.lot-map-title { font-weight: 600; }
.lot-map-rows { flex: 1; min-height: 0; overflow: auto; }
.lot-map-row { display: flex; gap: 8px; align-items: baseline; line-height: 20px; }
.lot-map-mark { width: 9px; flex: none; text-align: center; color: var(--tk-text-muted); }
.lot-map-where { flex: none; width: 52px; color: var(--tk-text-muted); }
.lot-map-what { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lot-map-time { flex: none; color: var(--tk-text-muted); font: 11px var(--tk-font-mono); font-variant-numeric: tabular-nums; }
.lot-map-row[data-state="running"] :is(.lot-map-mark, .lot-map-time) { color: var(--tk-accent); }
.lot-map-row[data-state="error"] :is(.lot-map-mark, .lot-map-what, .lot-map-time) { color: var(--tk-danger); }
.lot-map-row[data-state="switch"] .lot-map-mark { color: var(--tk-warn); }

@container (max-width: 270px) {
  .lot-map-where, .lot-map-time { display: none; }
}

.lot-map svg text { font-family: var(--tk-font); fill: var(--lm-muted); font-size: 12px; text-anchor: middle; }
.lot-map-orbit { fill: none; stroke: var(--lm-line); stroke-dasharray: 2 7; }
.lot-map-spoke { --lot-map-use: 0%; stroke: color-mix(in srgb, var(--lm-accent) var(--lot-map-use), var(--lm-muted));
  stroke-linecap: round; transition: stroke 0.4s, opacity 1.5s linear, stroke-width 0.6s; }
.lot-map-spoke[data-lit] { stroke: var(--lm-accent); }
.lot-map-spoke[data-memory] { stroke: color-mix(in srgb, var(--lm-memory) 55%, transparent); }
.lot-map-spoke[data-memory][data-lit] { stroke: var(--lm-memory); }

/* Each station draws in its own color: the accent, another for memory, red after an error. */
.lot-map-station { --lm-c: var(--lm-accent); --lm-ink: var(--lm-bright); --lot-map-heat: 0%; }
.lot-map-station[data-station="memory"] { --lm-c: var(--lm-memory); --lm-ink: var(--lm-memory); }
.lot-map-station[data-failed] { --lm-c: var(--lm-error); --lm-ink: var(--lm-error); }
.lot-map-halo { fill: var(--lm-c); transition: opacity 0.6s; }
.lot-map-node { fill: var(--lm-node); stroke: color-mix(in srgb, var(--lm-c) var(--lot-map-heat), var(--lm-line));
  stroke-width: 1.5; transition: stroke 0.6s; }
.lot-map-icon { fill: none; stroke: var(--lm-muted); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; transition: stroke 0.4s; }
.lot-map-station[data-warm] .lot-map-icon, .lot-map-station[data-failed] .lot-map-icon,
.lot-map-station[data-station="memory"] .lot-map-icon { stroke: var(--lm-ink); }
.lot-map-station[data-used] .lot-map-name, .lot-map-station[data-lit] .lot-map-name { fill: var(--tk-text); }
.lot-map svg .lot-map-count { font: 10px var(--tk-font-mono); }
.lot-map svg .lot-map-station[data-station="memory"] .lot-map-count { fill: var(--lm-memory); }
.lot-map-station[data-lit] .lot-map-halo { animation: lot-map-breathe 1.6s ease-in-out infinite; }
@keyframes lot-map-breathe { 50% { opacity: 0.34; } }
.lot-map-many circle { fill: var(--lm-node); stroke: var(--lm-accent); stroke-width: 1.3; }
.lot-map svg .lot-map-many text { font-size: 9.5px; fill: var(--lm-bright); }
.lot-map-badge circle { fill: var(--lm-error); }
.lot-map svg .lot-map-badge text { font-size: 10px; font-weight: 700; fill: var(--tk-bg); }
.lot-map-station[data-typing] .lot-map-halo { opacity: 0.18; }
.lot-map-station[data-typing] .lot-map-node { stroke: color-mix(in srgb, var(--lm-c) 75%, var(--lm-line)); }
.lot-map-station[data-typing] .lot-map-icon { stroke: var(--lm-ink); }
.lot-map-station[data-typing] .lot-map-name { fill: var(--tk-text); }
.lot-map svg text.lot-map-letter { font-size: 18px; font-weight: 600; fill: var(--lm-muted); }
.lot-map svg .lot-map-station[data-warm] .lot-map-letter { fill: var(--lm-ink); }
.lot-map-hand { stroke: var(--lm-c); stroke-width: 2; fill: none; stroke-linecap: round; opacity: 0.8; }

.lot-map-core-halo { fill: var(--lm-accent); opacity: 0; transition: opacity 0.5s; }
.lot-map-core[data-busy] .lot-map-core-halo { opacity: 0.12; animation: lot-map-glow 2.2s ease-in-out infinite; }
@keyframes lot-map-glow { 50% { opacity: 0.24; } }
.lot-map-track { fill: var(--lm-node); stroke: var(--lm-line); stroke-width: 3.5; }
.lot-map-centre { fill: var(--lm-node); stroke: color-mix(in srgb, var(--lm-accent) 45%, var(--lm-line)); stroke-width: 1.6; transition: stroke 0.4s; }
.lot-map-core[data-busy] .lot-map-centre { stroke: var(--lm-accent); }
/* The context meter takes the colors Tinkr's meters use. */
.lot-map-ring { fill: none; stroke-width: 3.5; stroke: var(--tk-ok); stroke-linecap: round; }
.lot-map-ring[data-level="warn"] { stroke: var(--tk-warn); }
.lot-map-ring[data-level="danger"] { stroke: var(--tk-danger); }
.lot-map svg .lot-map-name-core { font-size: 13px; font-weight: 600; letter-spacing: 0.08em; fill: var(--tk-text); }
.lot-map svg .lot-map-pct { font: 10px var(--tk-font-mono); }
.lot-map svg .lot-map-model { font-size: 10px; }

/* Lines between stations. The slow opacity change makes them fade rather than blink out,
   even when a replay jumps over a long wait. */
.lot-map-route { --lot-map-use: 0%; stroke: color-mix(in srgb, var(--lm-accent) var(--lot-map-use), var(--lm-muted));
  fill: none; stroke-linecap: round; transition: stroke 0.6s, opacity 1.5s linear, stroke-width 0.6s; }
.lot-map-flow { display: none; fill: none; stroke: var(--lm-bright); stroke-linecap: round; stroke-dasharray: 2 14; opacity: 0.75; }
.lot-map-flow[data-on] { display: inline; animation: lot-map-flow 1s linear infinite; }
@keyframes lot-map-flow { to { stroke-dashoffset: -16; } }
.lot-map-route[data-new] { stroke-dasharray: 1; animation: lot-map-draw 0.7s ease-out both; }
@keyframes lot-map-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
.lot-map-comet { fill: var(--lm-bright); filter: drop-shadow(0 0 4px var(--lm-accent)); }
.lot-map-comet[data-kind="error"] { fill: var(--lm-error); filter: drop-shadow(0 0 4px var(--lm-error)); }
.lot-map-comet[data-kind="memory"] { fill: var(--lm-memory); filter: drop-shadow(0 0 4px var(--lm-memory)); }
.lot-map-comet[data-kind="unasked"] { fill: var(--lm-node); stroke: var(--lm-memory); stroke-width: 1.5; filter: none; }
.lot-map-wave { fill: none; stroke: var(--tk-ok); stroke-width: 2; }
.lot-map-wave[data-kind="switch"] { stroke: var(--tk-warn); }
.lot-map-agent { fill: var(--lm-bright); }
/* The card about a node, on hover and after a click. */
.lot-map [data-node] { cursor: pointer; outline: none; }
.lot-map [data-node]:focus-visible :is(.lot-map-node, .lot-map-centre) { stroke: var(--tk-accent); stroke-width: 3; }
.lot-map-info { position: absolute; z-index: 1; box-sizing: border-box; width: max-content; min-width: min(150px, calc(100% - 8px));
  max-width: min(240px, calc(100% - 8px)); max-height: calc(100% - 8px); overflow: auto; padding: 7px 9px;
  /* The theme's color made solid: see-through themes would let the map show through the text. */
  background: rgb(from var(--tk-surface-2) r g b / 1); border: 1px solid var(--tk-border); border-radius: var(--tk-radius-sm);
  box-shadow: 0 6px 18px rgb(0 0 0 / 0.35); pointer-events: none; }
.lot-map-info[hidden] { display: none; }
.lot-map-info[data-pinned] { pointer-events: auto; width: min(240px, calc(100% - 8px)); }
.lot-map-info-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-weight: 600; }
.lot-map-info-close { flex: none; margin: -4px -5px -4px 0; }
.lot-map-info-close[hidden] { display: none; }
.lot-map-info-about { color: var(--tk-text-muted); margin: 2px 0 5px; }
.lot-map-info-fact { display: flex; justify-content: space-between; gap: 12px; }
.lot-map-info-fact span { color: var(--tk-text-muted); }
.lot-map-info-fact b { font-weight: 500; text-align: right; overflow-wrap: anywhere; }
.lot-map-info-label { margin-top: 6px; font-weight: 600; }
.lot-map-info-row { display: flex; gap: 6px; min-width: 0; }
.lot-map-info-row span:first-child { flex: none; width: 9px; text-align: center; color: var(--tk-text-muted); }
.lot-map-info-row span:last-child { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lot-map-info-row[data-state="running"] span:first-child { color: var(--tk-accent); }
.lot-map-info-row[data-state="error"] span { color: var(--tk-danger); }
.lot-map-info-hint { margin-top: 3px; color: var(--tk-text-muted); font-size: 11px; }

/* About square, or wider than tall: the map fills the panel, and the feed is below it,
   a scroll away, with its title peeking in to say so. */
@container (min-aspect-ratio: 3/4) {
  .lot-map-layout { gap: 2px; padding: 6px 8px 4px; }
  .lot-map-body { overflow-y: auto; }
  .lot-map-picture { flex: 0 0 calc(100% - 30px); min-height: 0; min-width: 0; width: 100%; aspect-ratio: auto; max-height: none; border: 0; }
  .lot-map-feed { flex: 0 0 auto; }
  .lot-map-rows { flex: none; overflow: visible; }
}
/* Very wide: there's room for both, side by side. */
@container (min-aspect-ratio: 17/10) and (min-width: 560px) {
  .lot-map-body { flex-direction: row; overflow: hidden; }
  .lot-map-picture { flex: 3 1 0; }
  .lot-map-feed { flex: 2 1 0; }
  .lot-map-rows { flex: 1; overflow: auto; }
}
/* A small picture: larger labels so they stay readable, and no counts. */
@container (max-width: 300px) or (max-height: 420px) {
  .lot-map svg text.lot-map-name { font-size: 16px; }
  .lot-map svg .lot-map-count { display: none; }
  .lot-map svg .lot-map-name-core { font-size: 15px; }
  .lot-map svg .lot-map-pct { font-size: 12px; }
  .lot-map svg .lot-map-model { font-size: 12px; }
}
/* Tiny: icons only. */
@container (max-width: 230px) or (max-height: 210px) {
  .lot-map svg text.lot-map-name, .lot-map svg .lot-map-model { display: none; }
}
@media (prefers-reduced-motion: reduce) { .lot-map * { animation: none !important; } }
`
