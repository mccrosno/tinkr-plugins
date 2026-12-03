// Styles for the Flight Deck panel and the telemetry strip. Every class starts with "fd-".
//
// Series colors, three ways (the "palette" setting):
// - theme (default): the active theme's own tokens, so the deck recolors with every theme.
// - safe: the validated colorblind-safe reference palette, with light and dark steps
//   switched by the fd-dark class that index.js sets from the theme's background.
// - Either one can be overridden slot by slot; index.js sets those as inline variables.
//
// Slots: s1 thinking / cache read / context chart, s2 replying / cache write,
// s3 tools / uncached input, s4 output, s5 agents. Status colors (ok, warn, danger) always
// come from the theme.

export const CSS = `
.fd, .fd-strip {
  --fd-s1: var(--tk-term-blue); --fd-s2: var(--tk-accent); --fd-s3: var(--tk-term-cyan);
  --fd-s4: var(--tk-term-yellow); --fd-s5: var(--tk-term-magenta);
  --fd-ok: var(--tk-ok); --fd-warn: var(--tk-warn); --fd-danger: var(--tk-danger);
  --fd-idle: color-mix(in srgb, var(--tk-text-muted) 22%, transparent);
  --fd-grid: color-mix(in srgb, var(--tk-text-muted) 18%, transparent);
}
.fd.fd-pal-safe, .fd-strip.fd-pal-safe {
  --fd-s1: #257de0; --fd-s2: #f47230; --fd-s3: #00b894; --fd-s4: #f2a600; --fd-s5: #6a4ce2;
}
.fd.fd-pal-safe.fd-dark, .fd-strip.fd-pal-safe.fd-dark {
  --fd-s1: #338ced; --fd-s2: #e76624; --fd-s3: #00a888; --fd-s4: #d28e05; --fd-s5: #9887ef;
}
.fd.fd-no-motion .fd-dot, .fd-strip.fd-no-motion .fd-dot,
.fd.fd-no-motion .fd-lane-bar, .fd.fd-no-motion .fd-meter > div { animation: none !important; transition: none !important; }

/* ---- Panel ---- */
.fd {
  flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column;
  container-type: size; position: relative; color: var(--tk-text); font: 12px/1.4 var(--tk-font);
}
.fd-scroll { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 8px; padding: 8px; }
.fd-num { font-family: var(--tk-font-mono); font-variant-numeric: tabular-nums; }
.fd-muted { color: var(--tk-text-muted); }

.fd-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
.fd-status { display: flex; align-items: center; gap: 6px; min-width: 0; font-weight: 600; }
.fd-status-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fd-dot { flex: none; width: 9px; height: 9px; border-radius: 50%; background: var(--fd-idle); }
.fd-dot[data-kind="thinking"] { background: var(--fd-s1); }
.fd-dot[data-kind="replying"] { background: var(--fd-s2); }
.fd-dot[data-kind="tool"] { background: var(--fd-s3); }
.fd-dot[data-kind="waiting"] { background: var(--fd-warn); }
.fd-dot:not([data-kind="idle"]) { animation: fd-pulse 1.4s ease-in-out infinite; }
@keyframes fd-pulse { 50% { opacity: .45; } }
@media (prefers-reduced-motion: reduce) { .fd-dot { animation: none !important; } }
.fd-chips { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; flex: 1; }
.fd-chip {
  padding: 1px 7px; border-radius: 999px; background: var(--tk-surface-2); color: var(--tk-text-muted);
  max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px;
}
.fd-chip-strong { color: var(--tk-text); }
.fd-actions { display: flex; gap: 2px; margin-left: auto; align-items: center; }
.fd-updated { font-size: 11px; white-space: nowrap; }
.fd-error {
  padding: 6px 8px; border-radius: var(--tk-radius-sm); background: var(--tk-danger-bg); color: var(--fd-danger);
  overflow-wrap: anywhere;
}
.fd-error:empty { display: none; }

.fd-kpis { display: grid; gap: 6px; grid-template-columns: repeat(auto-fill, minmax(min(130px, 100%), 1fr)); }
.fd-tile {
  min-width: 0; padding: 8px 10px; border-radius: var(--tk-radius-sm); background: var(--tk-surface-2);
  display: flex; flex-direction: column; gap: 2px;
}
.fd-tile-label { font-size: 11px; color: var(--tk-text-muted); text-transform: uppercase; letter-spacing: .04em; }
.fd-tile-value { font: 600 20px/1.2 var(--tk-font-mono); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fd-tile-sub { font-size: 11px; color: var(--tk-text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fd-meter { height: 6px; border-radius: 3px; background: var(--fd-idle); overflow: hidden; margin-top: 3px; }
.fd-meter > div { height: 100%; border-radius: 3px; background: var(--fd-ok); width: 0; transition: width .4s; }
.fd-meter[data-level="warn"] > div { background: var(--fd-warn); }
.fd-meter[data-level="danger"] > div { background: var(--fd-danger); }

.fd-cards { display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); align-items: start; }
.fd-card {
  min-width: 0; border: 1px solid var(--tk-border); border-radius: var(--tk-radius-sm); padding: 8px 10px;
  display: flex; flex-direction: column; gap: 6px;
}
.fd-card-title { display: flex; justify-content: space-between; gap: 8px; font-weight: 600; }
.fd-card-title > span:last-child { font-weight: 400; color: var(--tk-text-muted); font-size: 11px; white-space: nowrap; }
.fd-chart { position: relative; height: clamp(90px, 22cqh, 170px); min-width: 0; }
.fd-chart svg { display: block; width: 100%; height: 100%; overflow: visible; }
.fd-empty { color: var(--tk-text-muted); font-size: 11px; padding: 6px 0; }

/* Stacked token bar: 2px surface gaps between segments, rounded ends. */
.fd-stack { display: flex; gap: 2px; height: 14px; }
.fd-stack > div { min-width: 2px; height: 100%; }
.fd-stack > div:first-child { border-radius: 4px 0 0 4px; }
.fd-stack > div:last-child { border-radius: 0 4px 4px 0; }
.fd-stack > div:only-child { border-radius: 4px; }
.fd-legend { display: grid; gap: 2px 12px; grid-template-columns: repeat(auto-fill, minmax(min(130px, 100%), 1fr)); font-size: 11px; }
.fd-legend > div { display: flex; align-items: center; gap: 6px; min-width: 0; }
.fd-legend .fd-key { flex: none; width: 9px; height: 9px; border-radius: 2px; }
.fd-legend .fd-lname { color: var(--tk-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fd-legend .fd-lval { margin-left: auto; font-family: var(--tk-font-mono); }

/* Tool bars */
.fd-bars { display: flex; flex-direction: column; gap: 4px; }
.fd-bar-row { display: grid; grid-template-columns: minmax(60px, 32%) 1fr auto; align-items: center; gap: 8px; min-width: 0; }
.fd-bar-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--tk-text-muted); }
.fd-bar-track { height: 10px; min-width: 0; }
.fd-bar-fill { height: 100%; background: var(--fd-s3); border-radius: 0 4px 4px 0; min-width: 2px; }
.fd-bar-val { font-family: var(--tk-font-mono); white-space: nowrap; }
.fd-bar-err { color: var(--fd-danger); margin-left: 6px; }

/* Activity timeline */
.fd-timeline { position: relative; height: 18px; border-radius: 4px; background: var(--fd-idle); overflow: hidden; }
.fd-seg { position: absolute; top: 0; bottom: 0; }
.fd-seg[data-kind="thinking"] { background: var(--fd-s1); }
.fd-seg[data-kind="replying"] { background: var(--fd-s2); }
.fd-seg[data-kind="tool"] { background: var(--fd-s3); }
.fd-seg[data-kind="waiting"] { background: var(--fd-warn);
  background-image: repeating-linear-gradient(45deg, transparent 0 3px, color-mix(in srgb, var(--tk-bg) 45%, transparent) 3px 5px); }
.fd-axis { display: flex; justify-content: space-between; font-size: 10px; color: var(--tk-text-muted); }
.fd-key[data-kind="thinking"] { background: var(--fd-s1); }
.fd-key[data-kind="replying"] { background: var(--fd-s2); }
.fd-key[data-kind="tool"] { background: var(--fd-s3); }
.fd-key[data-kind="waiting"] { background: var(--fd-warn); }
.fd-key[data-kind="idle"] { background: var(--fd-idle); }

/* Agents: one row per subagent, with a swimlane bar on a shared time axis. */
.fd-agents { display: flex; flex-direction: column; gap: 6px; }
.fd-agent { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.fd-agent-top { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
.fd-agent-status { flex: none; font-weight: 600; font-size: 11px; white-space: nowrap; }
.fd-agent-status[data-status="running"] { color: var(--fd-s5); }
.fd-agent-status[data-status="done"] { color: var(--fd-ok); }
.fd-agent-status[data-status="stalled"] { color: var(--fd-warn); }
.fd-agent-desc { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fd-agent-type { flex: none; font-size: 11px; padding: 0 6px; border-radius: 999px; background: var(--tk-surface-2); color: var(--tk-text-muted); }
.fd-agent-stats { display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: 11px; color: var(--tk-text-muted); }
.fd-lane { position: relative; height: 8px; border-radius: 4px; background: var(--fd-idle); }
.fd-lane-bar { position: absolute; top: 0; bottom: 0; border-radius: 4px; background: var(--fd-s5); min-width: 3px; }
.fd-lane-bar[data-status="running"] {
  background-image: repeating-linear-gradient(135deg, transparent 0 4px, color-mix(in srgb, var(--tk-bg) 35%, transparent) 4px 8px);
  background-size: 22px 100%; animation: fd-march 1s linear infinite;
}
.fd-lane-bar[data-status="stalled"] { background: var(--fd-warn); }
@keyframes fd-march { to { background-position: 22px 0; } }
@media (prefers-reduced-motion: reduce) { .fd-lane-bar { animation: none !important; } }
.fd-key-agent { background: var(--fd-s5); }

/* Plan usage: one row per limit, with a tick for how much of its window has gone by. */
.fd-limits { display: flex; flex-direction: column; gap: 7px; }
.fd-limit { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.fd-limit-top { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.fd-limit-name { flex: none; font-weight: 600; white-space: nowrap; }
.fd-limit-when { min-width: 0; flex: 1; font-size: 11px; color: var(--tk-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fd-limit-val { flex: none; font-weight: 600; }
.fd-limit-meter { position: relative; height: 7px; margin-top: 0; }
.fd-pace { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--tk-text); opacity: .55; }
.fd-limit-expired .fd-limit-name, .fd-limit-expired .fd-limit-val { color: var(--tk-text-muted); }
.fd-subhead { margin-top: 4px; font-size: 11px; color: var(--tk-text-muted); text-transform: uppercase; letter-spacing: .04em; }
.fd-note { font-size: 11px; color: var(--tk-text-muted); overflow-wrap: anywhere; }
.fd-plan-error { font-size: 11px; color: var(--fd-danger); overflow-wrap: anywhere; }
.fd-win-name { font-weight: 600; white-space: nowrap; }

/* Recent turns */
.fd-turns { display: flex; flex-direction: column; gap: 2px; }
.fd-turn {
  display: grid; grid-template-columns: auto 1fr auto; gap: 2px 10px; align-items: baseline;
  padding: 4px 0; border-top: 1px solid var(--fd-grid); min-width: 0;
}
.fd-turn:first-child { border-top: 0; }
.fd-turn-outcome { font-weight: 600; white-space: nowrap; }
.fd-turn-outcome[data-outcome="success"] { color: var(--fd-ok); }
.fd-turn-outcome[data-outcome="aborted"] { color: var(--fd-warn); }
.fd-turn-outcome[data-outcome="error"] { color: var(--fd-danger); }
.fd-turn-outcome[data-outcome="running"] { color: var(--tk-text); }
.fd-turn-stats { display: flex; flex-wrap: wrap; gap: 2px 10px; min-width: 0; color: var(--tk-text-muted); font-size: 11px; }
.fd-turn-time { font-size: 11px; color: var(--tk-text-muted); white-space: nowrap; }

.fd-tip {
  position: absolute; z-index: 5; pointer-events: none; display: none; max-width: 240px;
  padding: 6px 8px; border-radius: var(--tk-radius-sm); background: var(--tk-popup, var(--tk-surface));
  border: 1px solid var(--tk-border); box-shadow: var(--tk-shadow); font-size: 11px; line-height: 1.45;
}
.fd-tip b { font-weight: 600; }
.fd-tip .fd-tip-row { display: flex; justify-content: space-between; gap: 12px; }
.fd-tip .fd-tip-row span:last-child { font-family: var(--tk-font-mono); }

/* Short and wide, as along the bottom: drop the charts' height. */
@container (max-height: 260px) {
  .fd-chart { height: 70px; }
  .fd-tile-value { font-size: 16px; }
}
@container (max-width: 240px) {
  .fd-updated { display: none; }
  .fd-bar-row { grid-template-columns: minmax(50px, 40%) 1fr auto; }
}

/* ---- Telemetry strip above the message box ----
   A pill sized to its content and centered over the message box. Three groups (status,
   gauges, counters) split by hairlines; when the chat is narrow the status takes a row of
   its own and the gauges and counters share the second. */
.fd-strip-wrap {
  display: flex; justify-content: center; box-sizing: border-box; padding: 0 12px 6px;
}
.fd-strip [hidden] { display: none !important; }
.fd-strip {
  --fd-glow: transparent;
  display: inline-flex; align-items: center; justify-content: center; flex-wrap: wrap; row-gap: 1px;
  min-width: 0; max-width: min(100%, 760px); box-sizing: border-box; padding: 2px 4px;
  border: 1px solid var(--tk-border); border-radius: 999px; background: var(--tk-surface);
  font: 11px/18px var(--tk-font); color: var(--tk-text-muted); cursor: pointer; user-select: none;
  transition: border-color .3s, box-shadow .3s;
}
/* While the width slides (an animation from index.js), the contents are already at their new size:
   keep them on one row, unsquashed, and clip what's past the edge until the pill catches up. */
.fd-strip.fd-strip-resizing { overflow: hidden; flex-wrap: nowrap; }
.fd-strip-resizing > .fd-strip-group { flex-shrink: 0; }
/* The outline takes on the color of what Claude is doing. */
.fd-strip[data-kind="thinking"] { --fd-glow: var(--fd-s1); }
.fd-strip[data-kind="replying"] { --fd-glow: var(--fd-s2); }
.fd-strip[data-kind="tool"] { --fd-glow: var(--fd-s3); }
.fd-strip[data-kind="waiting"] { --fd-glow: var(--fd-warn); }
.fd-strip:not([data-kind="idle"]) {
  border-color: color-mix(in srgb, var(--fd-glow) 45%, var(--tk-border));
  box-shadow: 0 0 12px -5px var(--fd-glow);
}
.fd-strip:hover { border-color: var(--tk-accent); }
.fd-strip:focus-visible { outline: 2px solid var(--tk-focus); outline-offset: 1px; }

.fd-strip-group { position: relative; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 0 9px; min-width: 0; }
.fd-strip-group + .fd-strip-group::before {
  content: ''; position: absolute; left: 0; top: 4px; bottom: 4px; width: 1px; background: var(--tk-border);
}
.fd-strip-item { display: flex; align-items: center; gap: 4px; white-space: nowrap; min-width: 0; }
.fd-strip b { color: var(--tk-text); font: 600 11px/18px var(--tk-font-mono); font-variant-numeric: tabular-nums; }
.fd-strip b[data-level="warn"] { color: var(--fd-warn); }
.fd-strip b[data-level="danger"] { color: var(--fd-danger); }
.fd-strip-sub { font: 10px/18px var(--tk-font-mono); }
.fd-strip-icon { flex: none; width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; opacity: .8; }

/* Status light, with a halo that ripples out while Claude is working. */
.fd-strip-orb { position: relative; flex: none; width: 8px; height: 8px; margin: 0 2px; border-radius: 50%; background: var(--fd-idle); }
.fd-strip-orb[data-kind="thinking"] { background: var(--fd-s1); }
.fd-strip-orb[data-kind="replying"] { background: var(--fd-s2); }
.fd-strip-orb[data-kind="tool"] { background: var(--fd-s3); }
.fd-strip-orb[data-kind="waiting"] { background: var(--fd-warn); }
.fd-strip-orb:not([data-kind="idle"])::after {
  content: ''; position: absolute; inset: 0; border-radius: 50%; background: inherit;
  animation: fd-ping 1.6s ease-out infinite;
}
/* At most 16px across, so it stays inside the pill's 18px row instead of crossing the outline. */
@keyframes fd-ping { from { transform: scale(1); opacity: .7; } to { transform: scale(2); opacity: 0; } }
.fd-strip.fd-no-motion .fd-strip-orb::after { animation: none; display: none; }
@media (prefers-reduced-motion: reduce) { .fd-strip-orb::after { animation: none !important; display: none; } }
/* The status is only as wide as its text, so the pill grows and shrinks a little as the
   state changes; a fixed width left too much empty space around short states like "Idle".
   The numbers keep small minimum widths, so a digit coming or going doesn't move them. */
.fd-strip-label { color: var(--tk-text); max-width: 88px; overflow: hidden; text-overflow: ellipsis; }
.fd-strip-time { font: 10px/18px var(--tk-font-mono); font-variant-numeric: tabular-nums; }
.fd-strip-time:empty { display: none; }
.fd-strip-ctx b { min-width: 4ch; }
.fd-strip-ctxtok { min-width: 4ch; }
.fd-strip-plan b { min-width: 3.5ch; }
.fd-strip-cost b { min-width: 5ch; text-align: right; }
.fd-strip-out b, .fd-strip-tools b { min-width: 3ch; }

/* Ring gauges. The tick on a plan ring is how much of its window has gone by. */
.fd-ring { flex: none; width: 16px; height: 16px; overflow: visible; }
.fd-ring circle { fill: none; stroke-width: 2.6; }
.fd-ring-track { stroke: var(--fd-idle); }
.fd-ring-val { stroke: var(--fd-ok); stroke-linecap: round; transition: stroke-dasharray .4s, stroke .3s; }
.fd-ring[data-level="warn"] .fd-ring-val { stroke: var(--fd-warn); }
.fd-ring[data-level="danger"] .fd-ring-val { stroke: var(--fd-danger); }
.fd-ring .fd-ring-tick { stroke: var(--tk-text); stroke-width: 1.4; stroke-linecap: round; }
.fd-strip.fd-no-motion .fd-ring-val { transition: none; }

.fd-strip-err { color: var(--fd-danger); font: 600 10px/18px var(--tk-font-mono); }
.fd-strip-agents[data-running] { color: var(--fd-s5); }
.fd-strip-agents[data-running] b { color: var(--fd-s5); }

/* When one row doesn't fit, index.js measures and adds these classes in turn. */
/* Stacked: the status gets the top row to itself, centered, and only as wide as its text
   (its fixed widths keep the one-row pill steady, but here they would push "Idle" off
   center). The hairline that would start the second row goes. */
.fd-strip.fd-strip-stacked { border-radius: 12px; padding: 3px 4px; row-gap: 2px; }
.fd-strip-stacked .fd-strip-status { flex-basis: 100%; }
.fd-strip-stacked .fd-strip-status + .fd-strip-group::before { display: none; }
.fd-strip-stacked .fd-strip-label { max-width: 180px; }
/* Tight: no token count or output counter, and less spacing, to keep two rows. */
.fd-strip-tight .fd-strip-ctxtok, .fd-strip-tight .fd-strip-out { display: none; }
.fd-strip-tight .fd-strip-group { gap: 7px; padding: 0 6px; }
/* Split: the counters fall to a third row, so the hairline before them would start it. */
.fd-strip-split .fd-strip-group + .fd-strip-group::before { display: none; }
`
