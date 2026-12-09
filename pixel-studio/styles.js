// Theme tokens only. The sprite's own colors are the only fixed ones.

export const CSS = `
.px-studio { position: relative; flex: 1; min-width: 0; min-height: 0; display: flex; container-type: size; font-size: 12px; }
.px-layout { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.px-studio [hidden] { display: none !important; }
.px-top { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; padding: 2px 6px; }
.px-tabs { flex: 1 1 100px; min-width: 0; display: flex; gap: 2px; overflow-x: auto; scrollbar-width: none; }
.px-tab { flex: none; display: flex; align-items: center; border-radius: var(--tk-tab-radius); color: var(--tk-text-muted); transition: background-color .15s, color .15s; }
.px-tab:hover { color: var(--tk-text); }
.px-tab[data-on] { background: var(--tk-tab-bg-active); color: var(--tk-text); }
.px-name { max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 3px 10px; border: 0; background: none; color: inherit; }
.px-tab[data-on] .px-name { padding-right: 4px; }
.px-tab .px-delete { min-width: 22px; height: 22px; margin-right: 1px; }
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
.px-actual { position: absolute; top: 6px; right: 6px; image-rendering: pixelated; pointer-events: none; }
.px-reference { width: 40%; min-width: 0; min-height: 0; object-fit: contain; border-radius: var(--tk-radius-sm); background: var(--tk-code-bg); }
.px-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; padding: 4px 6px; }
.px-palette { flex: 1 1 160px; min-width: 0; max-height: 52px; overflow: auto; display: flex; flex-wrap: wrap; gap: 3px 8px; padding: 2px; }
.px-ramp { display: flex; flex-wrap: wrap; gap: 3px; align-items: center; }
.px-extra { border-left: 2px solid var(--tk-warn); padding-left: 6px; }
.px-swatch { flex: none; width: 16px; height: 16px; padding: 0; border: 1px solid var(--tk-border); border-radius: 4px; transition: scale .12s; }
.px-swatch:hover { scale: 1.15; }
.px-swatch[aria-pressed='true'] { outline: 2px solid var(--tk-accent); outline-offset: 1px; }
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
.px-inline { display: flex; align-items: center; gap: 4px; }
.px-error { margin: 0; color: var(--tk-danger); }
.px-menu { position: absolute; top: 32px; right: 6px; z-index: 5; animation: px-in .12s ease-out; }
@keyframes px-in { from { opacity: 0; translate: 0 -3px; } }

/* Short and wide: the timeline goes in a column beside the canvas. */
@container (min-width: 520px) and (max-height: 320px) {
  .px-screen:not(.px-scroll) { display: grid; grid-template-columns: minmax(0, 1fr) 230px; grid-template-rows: minmax(0, 1fr) auto auto; }
  .px-draw { grid-column: 1; grid-row: 1 / 4; }
  .px-problems { grid-column: 2; grid-row: 1; }
  .px-foot { grid-column: 2; grid-row: 2; }
  .px-timeline { grid-column: 2; grid-row: 3; }
}
/* Narrow: the rail becomes a row above the canvas, and the reference goes under it. */
@container (max-width: 300px) {
  .px-draw { flex-direction: column; }
  .px-rail { flex-direction: row; flex-wrap: wrap; }
  .px-rail .px-gap { display: none; }
  .px-middle { flex-direction: column; padding: 2px 6px; }
  .px-reference { width: 100%; height: 35%; }
  .px-actual { display: none; }
}
@container (max-height: 260px) {
  .px-palette { max-height: 22px; }
}
@media (prefers-reduced-motion: reduce) {
  .px-screen, .px-menu, .px-problems { animation: none; }
  .px-tab, .px-swatch, .px-card .px-delete { transition: none; }
}
`
