// Styles for the panel and the tab on the message box. Every class starts with "fd-", and
// every color is one of the theme's tokens.

export const CSS = `
.fd { position: relative; flex: 1; min-height: 0; min-width: 0; overflow: auto; color: var(--tk-text); font: 12px/1.45 var(--tk-font); font-variant-numeric: tabular-nums; }
.fd [hidden], .fd-strip [hidden], .fd-strip-wrap[hidden] { display: none !important; }
.fd-top { display: flex; flex-direction: column; padding: 2px 14px 12px; }
.fd-status { display: flex; align-items: center; gap: 8px; font-weight: 600; }
.fd-doing { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fd-elapsed { margin-left: auto; font-weight: 400; color: var(--tk-text-muted); }
.fd-dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--tk-tree-line); }
.fd-dot:not([data-kind="idle"]) { background: var(--tk-status-running); animation: fd-pulse 1.2s ease-in-out infinite alternate; }
.fd-dot[data-kind="waiting"] { background: var(--tk-status-waiting); }
@keyframes fd-pulse { to { opacity: .4; } }
.fd-about { padding-left: 16px; color: var(--tk-text-muted); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fd-notice { margin-top: 8px; color: var(--tk-text-muted); overflow-wrap: anywhere; }
.fd-error, .fd-error-text { color: var(--tk-danger) !important; }
.fd-big { display: flex; align-items: baseline; gap: 8px; margin-top: 12px; }
.fd-big b { font-size: 24px; font-weight: 600; line-height: 1.2; }
.fd-big span, .fd-big em { color: var(--tk-text-muted); }
.fd-big em { margin-left: auto; font-style: normal; font-size: 11px; }
.fd-meter { position: relative; height: 4px; margin: 4px 0; border-radius: 2px; background: color-mix(in srgb, var(--tk-text-muted) 22%, transparent); }
.fd-meter i { position: absolute; inset: 0 auto 0 0; border-radius: 2px; background: var(--tk-accent); }
.fd-meter[data-level="warn"] i { background: var(--tk-warn); }
.fd-meter[data-level="danger"] i { background: var(--tk-danger); }
.fd-meter u { position: absolute; top: -2px; bottom: -2px; width: 2px; margin-left: -1px; background: var(--tk-text-muted); }
.fd-chart { position: relative; height: 80px; margin-top: 12px; }
.fd-chart svg { display: block; width: 100%; height: 100%; }
.fd-area { fill: var(--tk-accent); opacity: .14; }
.fd-line { fill: none; stroke: var(--tk-accent); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.fd-compacted { position: absolute; top: 0; bottom: 0; border-left: 1px dashed var(--tk-text-muted); pointer-events: none; }
.fd-compacted span { position: absolute; top: 0; left: 4px; color: var(--tk-text-muted); font-size: 10px; white-space: nowrap; }
.fd-compacted.fd-before span { left: auto; right: 4px; }
.fd-cross { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--tk-text-muted); pointer-events: none; }
.fd-spot { position: absolute; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: var(--tk-accent); box-shadow: 0 0 0 2px var(--tk-surface); pointer-events: none; }
.fd-tip { position: absolute; z-index: 5; min-width: 150px; max-width: 240px; padding: 6px 8px; border: 1px solid var(--tk-border); border-radius: var(--tk-radius-sm); background: var(--tk-popup); box-shadow: var(--tk-shadow); font-size: 11px; pointer-events: none; }
.fd-tip div { display: flex; justify-content: space-between; gap: 12px; }
.fd-tip div span:first-child { color: var(--tk-text-muted); }
/* A line between the blocks that are always in view. */
.fd-context:not(:empty), .fd-limits:not(:empty), .fd-stats:not(:empty) { margin: 12px -14px 0; padding: 12px 14px 0; border-top: 1px solid var(--tk-border); }
.fd-context .fd-big { margin-top: 0; }
.fd-limits:not(:empty) { display: flex; flex-direction: column; gap: 6px; }
.fd-limit-top { display: flex; align-items: baseline; gap: 8px; }
.fd-limit-top small { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--tk-text-muted); font-size: 11px; }
.fd-limit-top b { margin-left: auto; }
.fd-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); text-align: center; }
.fd-stats:empty { display: none; }
.fd-stats > div { min-width: 0; }
.fd-stats b { display: block; font-size: 14px; font-weight: 600; }
.fd-stats small { display: block; color: var(--tk-text-muted); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.fd-section { border-top: 1px solid var(--tk-border); }
.fd-section summary { display: flex; align-items: center; gap: 7px; padding: 8px 14px; list-style: none; cursor: pointer; }
.fd-section summary::-webkit-details-marker { display: none; }
.fd-section summary::before { content: '›'; width: 8px; color: var(--tk-text-muted); transition: rotate .12s; }
.fd-section[open] summary::before { rotate: 90deg; }
.fd-section summary:hover { background: var(--tk-surface-2); }
.fd-note { margin-left: auto; color: var(--tk-text-muted); font-size: 11px; }
.fd-body { padding: 0 14px 10px 29px; }
.fd-kv { display: flex; justify-content: space-between; gap: 10px; padding: 2px 0; color: var(--tk-text-muted); }
.fd-kv span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fd-kv b { flex: none; font-weight: 400; color: var(--tk-text); }
.fd-kv[data-outcome="error"] span { color: var(--tk-danger); }
.fd-key { display: inline-block; width: 8px; height: 8px; margin-right: 6px; border-radius: 2px; }
.fd-stack { display: flex; gap: 2px; height: 6px; margin: 2px 0 6px; }
.fd-stack i { min-width: 2px; border-radius: 2px; }
.fd-empty { color: var(--tk-text-muted); font-size: 11px; padding: 3px 0; overflow-wrap: anywhere; }
.fd-timeline { position: relative; height: 18px; border-radius: 4px; overflow: hidden; background: color-mix(in srgb, var(--tk-text-muted) 22%, transparent); }
.fd-timeline i { position: absolute; top: 0; bottom: 0; }
.fd-axis { display: flex; justify-content: space-between; margin: 2px 0 6px; color: var(--tk-text-muted); font-size: 10px; }
.fd-legend { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 16px; font-size: 11px; }
[data-kind="thinking"]:is(.fd-timeline i, .fd-key) { background: var(--tk-accent); }
[data-kind="replying"]:is(.fd-timeline i, .fd-key) { background: var(--tk-syntax-function); }
[data-kind="tool"]:is(.fd-timeline i, .fd-key) { background: var(--tk-syntax-string); }
[data-kind="waiting"]:is(.fd-timeline i, .fd-key) { background: var(--tk-warn); }
[data-kind="idle"].fd-key { background: color-mix(in srgb, var(--tk-text-muted) 22%, transparent); }

/* The agent tree: the chat list's measurements and connector lines. */
.fd-body:has(.fd-tree) { padding: 0 0 6px; }
.fd-tree { --indent: 22px; --dot-y: calc(var(--tk-row-padding) + 9px); --line: var(--tk-tree-width); list-style: none; margin: 0; padding: 0; font-size: 13px; }
.fd-tree li { position: relative; display: flex; align-items: center; padding-left: 12px; }
.fd-tree li.fd-child { padding-left: calc(12px + var(--indent)); }
.fd-tree li:hover, .fd-tree li:focus-within { background: var(--tk-surface-2); }
.fd-tree li.fd-active { background: var(--tk-selection); }
.fd-tree .fd-open { flex: 1; min-width: 0; min-height: 0; display: flex; align-items: flex-start; gap: 8px; padding: var(--tk-row-padding) 12px var(--tk-row-padding) 0; border: 0; border-radius: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.fd-open .tk-status-dot { position: relative; z-index: 2; margin-top: 4px; }
.fd-open .tk-status-dot[data-bad="failed"] { border-color: var(--tk-danger); }
.fd-open .tk-status-dot[data-bad="stalled"] { border-color: var(--tk-warn); }
.fd-words { min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.fd-name { line-height: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fd-when { font-size: 11.5px; color: var(--tk-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fd-inside { flex: none; margin-right: 4px; padding: 1px 7px; border: 1px solid var(--tk-border); border-radius: 999px; color: var(--tk-text-muted); font-size: 11px; }
.fd-caret { flex: none; width: 14px; height: 14px; margin-right: 10px; fill: none; stroke: var(--tk-text-muted); stroke-width: 2; pointer-events: none; }
.fd-caret.fd-shut { rotate: -90deg; }
.fd-rail, .fd-stem, .fd-elbow { position: absolute; z-index: 1; pointer-events: none; left: calc(17px - var(--line) / 2); }
.fd-rail, .fd-stem { width: var(--line); bottom: 0; background: var(--tk-tree-line); }
.fd-rail { top: 0; }
.fd-stem { top: calc(var(--dot-y) + 5px); }
.fd-elbow { top: 0; box-sizing: border-box; width: calc(var(--indent) - 5px + var(--line) / 2); height: calc(var(--dot-y) + var(--line) / 2); border-left: var(--line) solid var(--tk-tree-line); border-bottom: var(--line) solid var(--tk-tree-line); border-bottom-left-radius: 10px; }

/* The tab on the message box. It goes last in the slot, with nothing under it, and reaches
   down 1px to cover the box's top border where they join. */
[data-tk-slot="flight-deck"] { order: 99; }
div:has(> [data-tk-slot="flight-deck"]) { padding-bottom: 0; }
.fd-strip-wrap { display: flex; justify-content: center; margin-bottom: -1px; }
.fd-strip-wrap, div:has(> [data-tk-slot="flight-deck"]) + form [data-tk-part="chat.composer"] { --fd-bg: rgb(from var(--tk-surface) r g b / 1); }
/* The box is made solid too, so the tab and the box are one color with no seam. */
div:has(> [data-tk-slot="flight-deck"]) + form [data-tk-part="chat.composer"] { background-color: var(--fd-bg); }
.fd-strip-wrap { container-type: inline-size; }
.fd-strip {
  position: relative; z-index: 1; display: flex; align-items: center; gap: 16px; min-height: 0;
  padding: 5px 10px 3px; border: var(--fd-width, 1px) solid var(--fd-edge, var(--tk-composer-border)); border-bottom: 0;
  border-radius: var(--fd-radius, var(--tk-radius-card)) var(--fd-radius, var(--tk-radius-card)) 0 0; background-color: var(--fd-fill, var(--fd-bg));
  color: var(--tk-text-muted); font: 11.5px/18px var(--tk-font); font-variant-numeric: tabular-nums; cursor: pointer;
}
.fd-strip:hover:not(:disabled) { background-color: var(--fd-fill, var(--fd-bg)); }
/* The box can sit between pixels, so the fill runs on past the join to cover its edge. */
/* The glow is drawn apart so it can stop short of the join: reaching it, it shows as a line there. */
.fd-strip::before { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: var(--fd-glow, none); clip-path: inset(-60px -60px 6px -60px); pointer-events: none; }
.fd-strip::after { content: ''; position: absolute; top: 100%; left: 0; right: 0; height: 2px; background: var(--fd-fill, var(--fd-bg)); }
/* The curves where the tab meets the box. */
.fd-flare { position: absolute; bottom: 0; width: var(--fd-flare, 13px); height: var(--fd-flare, 13px); overflow: visible; pointer-events: none; }
.fd-flare-left { right: 100%; }
.fd-flare-right { left: 100%; scale: -1 1; }
.fd-flare-fill { fill: var(--fd-fill, var(--fd-bg)); }
.fd-flare-line { fill: none; stroke: var(--fd-line, var(--tk-composer-border)); stroke-width: var(--fd-width, 1px); vector-effect: non-scaling-stroke; }
/* Queued messages sit between the slot and the box: then the tab stands alone. */
div:has(+ form [data-tk-part="chat.queue"]) .fd-strip-wrap { margin-bottom: 6px; }
div:has(+ form [data-tk-part="chat.queue"]) .fd-strip { border-bottom: var(--fd-width, 1px) solid var(--fd-edge, var(--tk-composer-border)); border-radius: var(--fd-radius, 999px); padding: 3px 12px; }
div:has(+ form [data-tk-part="chat.queue"]) .fd-strip::after { display: none; }
div:has(+ form [data-tk-part="chat.queue"]) .fd-strip::before { clip-path: none; }
div:has(+ form [data-tk-part="chat.queue"]) .fd-flare { display: none; }
/* A narrow chat keeps the limits and the cost. */
@container (max-width: 600px) { .fd-extra { display: none !important; } }
.fd-gauge:hover, .fd-gauge:hover span { color: var(--tk-text); }
.fd-gauge { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
.fd-strip b { color: var(--tk-text); font-weight: 600; }
.fd-strip b[data-level="warn"] { color: var(--tk-warn); }
.fd-strip b[data-level="danger"] { color: var(--tk-danger); }
.fd-ring { flex: none; width: 16px; height: 16px; overflow: visible; }
.fd-ring circle { fill: none; stroke-width: 2.6; }
.fd-ring-track { stroke: color-mix(in srgb, var(--tk-text-muted) 30%, transparent); }
.fd-ring-val { stroke: var(--tk-accent); stroke-linecap: round; }
.fd-ring[data-level="warn"] .fd-ring-val { stroke: var(--tk-warn); }
.fd-ring[data-level="danger"] .fd-ring-val { stroke: var(--tk-danger); }
.fd-ring .fd-ring-tick { stroke: var(--tk-text); stroke-width: 1.4; stroke-linecap: round; }

.fd.fd-no-motion .fd-dot, .fd.fd-no-motion .tk-status-dot { animation: none !important; }
`
