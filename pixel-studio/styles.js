// Theme tokens only. The sprite's own colors are the only fixed ones.

export const CSS = `
.px-studio { position: relative; flex: 1; min-width: 0; min-height: 0; display: flex; container-type: size; font-size: 12px; }
.px-layout { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.px-studio [hidden] { display: none !important; }
/* One row, never wrapped. Tabs and buttons share one height and hang from the top, so they line up whatever the tab strip's scrollbar does to its own height. */
.px-top { --px-bar: 24px; display: flex; flex-wrap: nowrap; align-items: flex-start; gap: 2px; padding: 3px 4px 2px 6px; }
.px-top > .tk-icon-button, .px-top .px-extras > .tk-icon-button, .px-top .px-more > .tk-icon-button { flex: none; min-width: var(--px-bar); width: var(--px-bar); height: var(--px-bar); }
/* No scrollbar-width here: that would switch off Tinkr's themed scrollbar, which is what shows the tabs scroll. */
.px-tabs { flex: 1 1 0; min-width: 40px; display: flex; gap: 2px; overflow-x: auto; overflow-y: hidden; padding-bottom: 1px; }
.px-extras, .px-more { align-items: flex-start; }
.px-more { display: contents; }
.px-extras { display: contents; }
.px-tab { flex: none; display: flex; align-items: center; height: var(--px-bar); border-radius: var(--tk-tab-radius); color: var(--tk-text-muted); transition: background-color .15s, color .15s; }
.px-tab:hover { color: var(--tk-text); }
.px-tab[data-on] { background: var(--tk-tab-bg-active); color: var(--tk-text); }
.px-name { max-width: 120px; height: 100%; display: flex; align-items: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 10px; border: 0; background: none; color: inherit; }
.px-tab[data-on] .px-name { padding-right: 4px; }
.px-tab .px-close, .px-tab .px-delete { min-width: 22px; height: 22px; margin-right: 1px; }
.px-delete:hover:not(:disabled) { color: var(--tk-danger); }
.px-card { position: relative; display: flex; flex-direction: column; min-width: 0; }
.px-card .px-delete { align-self: flex-end; min-width: 22px; height: 22px; opacity: 0; transition: opacity .12s; }
.px-card:hover .px-delete, .px-card:focus-within .px-delete { opacity: 1; }
.px-screen { flex: 1; min-height: 0; display: flex; flex-direction: column; animation: px-in .15s ease-out; }
.px-scroll { overflow: auto; padding: 8px; gap: 10px; }
.px-scroll > * { flex: none; }
.px-draw { flex: 1; min-height: 60px; display: flex; }
.px-rail { display: flex; flex-direction: column; flex-wrap: wrap; align-content: flex-start; gap: 2px; padding: 2px 4px; }
.px-gap { flex: 1; }
.px-middle { flex: 1; min-width: 0; min-height: 0; display: flex; gap: 6px; padding: 2px 6px 2px 0; }
.px-stage { position: relative; flex: 1; min-width: 0; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: var(--tk-radius-sm); background: var(--tk-code-bg); }
.px-stage:focus-visible { outline: 1px solid var(--tk-focus); }
.px-canvas { image-rendering: pixelated; cursor: crosshair; touch-action: none; outline: 1px solid var(--tk-border); }
/* A mid-tone checkerboard, so both dark outlines and highlights show in any theme. */
.px-canvas, .px-actual, .px-frame, .px-figure canvas.px-art, .px-sizes canvas {
  --px-a: color-mix(in srgb, var(--tk-text-muted) 70%, var(--tk-bg));
  --px-b: color-mix(in srgb, var(--tk-text-muted) 55%, var(--tk-bg));
  background: repeating-conic-gradient(var(--px-a) 0 25%, var(--px-b) 0 50%) 0 0 / 16px 16px;
}
.px-stage[data-pan] .px-canvas { cursor: grab; }
.px-stage[data-panning] .px-canvas { cursor: grabbing; }
/* The overview: its size is set in code and never passes 88px on a side. */
.px-mini { position: absolute; top: 6px; right: 6px; line-height: 0; border-radius: 3px; cursor: pointer; touch-action: none; box-shadow: 0 0 0 1px var(--tk-border), 0 2px 8px color-mix(in srgb, black 35%, transparent); }
.px-actual { display: block; image-rendering: pixelated; pointer-events: none; border-radius: 3px; }
.px-viewbox { position: absolute; box-sizing: border-box; pointer-events: none; border: 1.5px solid var(--tk-accent); border-radius: 2px; background: color-mix(in srgb, var(--tk-accent) 18%, transparent); box-shadow: 0 0 0 1px color-mix(in srgb, var(--tk-bg) 70%, transparent); }
.px-zoombar { position: absolute; left: 6px; bottom: 6px; display: flex; align-items: center; gap: 1px; padding: 1px 2px; border-radius: var(--tk-radius-sm); background: color-mix(in srgb, var(--tk-surface) 88%, transparent); border: 1px solid var(--tk-border); color: var(--tk-text-muted); }
.px-zoombar .tk-icon-button { min-width: 22px; height: 22px; }
.px-zoom-label { min-width: 30px; text-align: center; font-variant-numeric: tabular-nums; }
.px-reference { width: 40%; min-width: 0; min-height: 0; object-fit: contain; border-radius: var(--tk-radius-sm); background: var(--tk-code-bg); }
.px-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; padding: 4px 6px; }
/* Each ramp is one joined strip; strips wrap as whole pieces, so a ramp is never split across lines. */
.px-palette { flex: 1 1 240px; min-width: 0; max-height: 64px; overflow-y: auto; overflow-x: hidden; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 5px 8px; padding: 3px; }
.px-ramp { display: flex; flex-wrap: nowrap; max-width: 100%; align-items: center; }
.px-palette .px-ramp { border-radius: 4px; overflow: visible; }
.px-extra { padding-left: 6px; border-left: 2px solid var(--tk-warn); }
.px-swatch { flex: none; width: 16px; height: 16px; padding: 0; border: 1px solid var(--tk-border); border-radius: 4px; transition: scale .12s; }
.px-palette .px-swatch { width: 18px; height: 18px; border: 0; border-radius: 0; }
.px-palette .px-swatch:first-child { border-radius: 4px 0 0 4px; }
.px-palette .px-swatch:last-child { border-radius: 0 4px 4px 0; }
.px-palette .px-swatch:only-child { border-radius: 4px; }
.px-swatch:hover { scale: 1.15; }
.px-swatch[aria-pressed='true'] { position: relative; z-index: 1; scale: 1.12; box-shadow: 0 0 0 1.5px var(--tk-bg), 0 0 0 3px var(--tk-accent); border-radius: 3px !important; }
.px-status { flex: 1 0 auto; display: flex; align-items: center; gap: 2px; color: var(--tk-text-muted); }
.px-status .tk-icon-button { min-width: 24px; height: 24px; }
.px-where { min-width: 44px; padding-left: 6px; font-variant-numeric: tabular-nums; }
.px-status .px-warn { color: var(--tk-warn); }
.px-problems { max-height: 96px; overflow: auto; border-top: 1px solid var(--tk-border); padding: 2px 8px; animation: px-in .15s ease-out; }
.px-problem { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-height: 24px; overflow-wrap: anywhere; }
.px-timeline { display: flex; align-items: center; flex-wrap: wrap; gap: 2px; padding: 4px 6px; border-top: 1px solid var(--tk-border); }
.px-frames { flex: 1 1 80px; min-width: 0; display: flex; gap: 4px; overflow-x: auto; padding: 2px; }
.px-frame { flex: none; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; padding: 2px; border: 1px solid var(--tk-border); border-radius: var(--tk-radius-sm); }
.px-frame[aria-pressed='true'] { border-color: var(--tk-accent); }
.px-frame canvas { max-width: 100%; max-height: 100%; width: 100%; height: 100%; object-fit: contain; image-rendering: pixelated; }
.px-select, .px-fps, .px-notes { min-width: 0; border: 1px solid var(--tk-border); border-radius: var(--tk-radius-sm); background: var(--tk-surface); color: var(--tk-text); padding: 3px 6px; font: inherit; }
.px-select { max-width: 130px; }
.px-fps { width: 46px; }
.px-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(120px, 100%), 1fr)); gap: 8px; }
.px-figure { margin: 0; display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 0; padding: 8px; border: 1px solid transparent; border-radius: var(--tk-radius); background: var(--tk-code-bg); color: var(--tk-text-muted); }
button.px-figure:hover { border-color: var(--tk-border); color: var(--tk-text); }
.px-off { color: var(--tk-warn); }
.px-art { width: 100%; aspect-ratio: 1; object-fit: contain; image-rendering: pixelated; }
.px-sizes { display: flex; align-items: center; gap: 14px; color: var(--tk-text-muted); }
.px-form { display: flex; flex-direction: column; gap: 8px; max-width: 360px; width: 100%; }
.px-field { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.px-field > span:first-child { flex: 0 0 84px; color: var(--tk-text-muted); }
.px-field > .tk-input, .px-field > .px-notes { flex: 1 1 120px; width: 0; }
.px-ramp-row { display: flex; align-items: center; gap: 6px; }
.px-label { flex: 0 0 84px; overflow: hidden; text-overflow: ellipsis; color: var(--tk-text-muted); }
.px-add { width: 22px; height: 22px; padding: 0; border: 1px dashed var(--tk-border); border-radius: 4px; background: none; }
.px-empty-note { margin: 0; }
.px-actions { display: flex; flex-direction: column; gap: 6px; width: min(240px, 100%); margin-top: 8px; }
.px-cta { display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px 12px; border: 1px solid var(--tk-border); border-radius: var(--tk-radius-control, 8px); background: var(--tk-surface); color: var(--tk-text); font: inherit; text-align: left; cursor: pointer; transition: background .12s, border-color .12s; }
.px-cta:hover { border-color: var(--tk-accent); background: var(--tk-code-bg); }
.px-cta:focus-visible { outline: 2px solid var(--tk-focus); outline-offset: 1px; }
.px-cta svg { flex: none; opacity: .8; }
.px-primary { border-color: transparent; background: var(--tk-accent); color: var(--tk-on-accent); font-weight: 600; }
.px-primary:hover { background: var(--tk-accent-hover); border-color: transparent; }
.px-inline { display: flex; align-items: center; gap: 4px; }
.px-error { margin: 0; color: var(--tk-danger); }
.px-hint { margin: 0; color: var(--tk-text-muted); }
.px-lessons { display: flex; flex-direction: column; gap: 6px; }
.px-lessons h4 { margin: 8px 0 0; color: var(--tk-text-muted); font-weight: 600; }
.px-lesson { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; padding: 8px; border-radius: var(--tk-radius); background: var(--tk-code-bg); }
.px-lesson-text { min-width: 0; display: flex; flex-direction: column; gap: 2px; overflow-wrap: anywhere; }
.px-lesson-text p { margin: 0; color: var(--tk-text-muted); }
.px-lesson-text small { color: var(--tk-text-muted); opacity: .8; }
.px-lesson .px-inline { flex: none; }
.px-menu { position: absolute; top: 32px; right: 6px; z-index: 5; min-width: 150px; animation: px-in .12s ease-out; }
.px-menu .tk-menu-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; }
.px-menu .px-danger { color: var(--tk-danger); }
.px-menu hr { margin: 3px 0; border: 0; border-top: 1px solid var(--tk-border); }
@keyframes px-in { from { opacity: 0; translate: 0 -3px; } }

/* Short and wide: the timeline goes in a column beside the canvas. */
@container (min-width: 520px) and (max-height: 320px) {
  .px-screen:not(.px-scroll) { display: grid; grid-template-columns: minmax(0, 1fr) 230px; grid-template-rows: minmax(0, 1fr) auto auto; }
  .px-draw { grid-column: 1; grid-row: 1 / 4; }
  .px-problems { grid-column: 2; grid-row: 1; }
  .px-foot { grid-column: 2; grid-row: 2; }
  .px-timeline { grid-column: 2; grid-row: 3; }
}
/* Small: the secondary buttons fold into one menu. */
@container (max-width: 560px) {
  .px-extras { display: none; }
  .px-more { display: contents; }
}
/* Narrow: the rail becomes a row above the canvas, and the reference goes under it. */
@container (max-width: 300px) {
  .px-draw { flex-direction: column; }
  .px-rail { flex-direction: row; flex-wrap: wrap; }
  .px-rail .px-gap { display: none; }
  .px-middle { flex-direction: column; padding: 2px 6px; }
  .px-reference { width: 100%; height: 35%; }
  .px-mini { display: none; }
}
@container (max-height: 260px) {
  .px-palette { max-height: 26px; }
}
@media (prefers-reduced-motion: reduce) {
  .px-screen, .px-menu, .px-problems { animation: none; }
  .px-tab, .px-swatch, .px-card .px-delete { transition: none; }
}
`
