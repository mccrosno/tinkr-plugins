export const CSS = `
.vv-root { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; outline: none;
  container-type: size; background: #0d1420; user-select: none; font: 12px/1.4 system-ui, sans-serif; color: #fff; }
.vv-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; image-rendering: pixelated; cursor: crosshair; }
.vv-cross { position: absolute; left: 50%; top: 50%; width: 14px; height: 14px; translate: -50% -50%; pointer-events: none;
  background: linear-gradient(#fff, #fff) center / 2px 100% no-repeat, linear-gradient(#fff, #fff) center / 100% 2px no-repeat;
  mix-blend-mode: difference; opacity: 0.85; }
.vv-info { position: absolute; left: 6px; top: 4px; right: 6px; pointer-events: none; font-size: 11px; opacity: 0.8;
  text-shadow: 0 1px 2px #000; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vv-hotbar { position: absolute; left: 50%; bottom: 6px; translate: -50% 0; display: flex; gap: 3px; padding: 3px;
  background: rgb(10 14 22 / 0.55); border-radius: 6px; max-width: calc(100% - 8px); }
.vv-slot { position: relative; width: min(34px, 9cqw); aspect-ratio: 1; border: 2px solid rgb(255 255 255 / 0.15);
  border-radius: 4px; cursor: pointer; flex: 0 1 auto; min-width: 12px; }
.vv-slot canvas { width: 100%; height: 100%; display: block; image-rendering: pixelated; border-radius: 2px; }
.vv-slot span { position: absolute; left: 2px; top: 0; font-size: 9px; text-shadow: 0 1px 2px #000; }
.vv-slot.vv-sel { border-color: #ffe08a; box-shadow: 0 0 6px #ffcf5a; }
.vv-name { position: absolute; left: 50%; bottom: calc(min(34px, 9cqw) + 46px); translate: -50% 0; pointer-events: none;
  text-shadow: 0 1px 3px #000; font-weight: 600; opacity: 0; white-space: nowrap; }
.vv-name.vv-show { animation: vv-fade 1.6s ease-out forwards; }
@keyframes vv-fade { 0%, 60% { opacity: 1; } 100% { opacity: 0; } }
.vv-cover { position: absolute; inset: 0; display: flex; overflow: auto; background: rgb(8 12 20 / 0.55);
  backdrop-filter: blur(3px); }
.vv-cover[hidden] { display: none; }
.vv-menucard { width: min(460px, calc(100% - 16px)); max-width: none; box-sizing: border-box; margin: auto; padding: 16px 18px 14px;
  background: rgb(14 19 30 / 0.82); border: 1px solid rgb(255 255 255 / 0.12); border-radius: 12px; box-shadow: 0 10px 40px rgb(0 0 0 / 0.45); }
.vv-menucard .vv-title { margin-bottom: 2px; }
.vv-sub { opacity: 0.7; font-size: 12px; margin-bottom: 14px; overflow-wrap: anywhere; }
.vv-menu { display: flex; flex-direction: column; gap: 6px; width: min(260px, 100%); margin: 0 auto; }
.vv-btn { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 8px 14px; border-radius: 8px; cursor: pointer;
  font: 600 13px/1.2 system-ui, sans-serif; color: #fff; background: rgb(255 255 255 / 0.07); border: 1px solid rgb(255 255 255 / 0.16); }
.vv-btn:hover { background: rgb(255 255 255 / 0.14); border-color: rgb(255 255 255 / 0.3); }
.vv-btn em { font-style: normal; font-weight: 500; opacity: 0.6; font-size: 11px; }
.vv-primary { background: #3f9a6e; border-color: #6fd1a0; }
.vv-primary:hover { background: #4bb07f; border-color: #9be8c0; }
.vv-danger { background: #a8413a; border-color: #e0786e; }
.vv-danger:hover { background: #c14d44; }
.vv-small { padding: 5px 10px; font-size: 12px; }
.vv-back { position: absolute; padding: 4px 10px; font-size: 12px; }
.vv-menucard { position: relative; }
.vv-h2 { font-size: 17px; font-weight: 700; color: #ffe08a; margin: 2px 0 12px; }
.vv-hint { margin-top: 12px; font-size: 11px; opacity: 0.45; }
.vv-worlds { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; text-align: left; max-height: 55cqh; overflow: auto; }
.vv-world { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 8px 10px; border-radius: 8px;
  background: rgb(255 255 255 / 0.05); border: 1px solid rgb(255 255 255 / 0.1); }
.vv-world.vv-cur { border-color: rgb(111 209 160 / 0.6); }
.vv-winfo { flex: 1 1 160px; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.vv-winfo b { font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vv-winfo span { font-size: 11px; opacity: 0.6; overflow-wrap: anywhere; }
.vv-wacts { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.vv-warn { font-size: 12px; color: #ffb4a0; margin-right: 4px; }
.vv-form { display: flex; flex-direction: column; gap: 10px; text-align: left; }
.vv-field { display: flex; flex-direction: column; gap: 3px; font-size: 11px; opacity: 0.9; }
.vv-input { font: 13px system-ui, sans-serif; color: #fff; padding: 7px 9px; border-radius: 6px; outline: none;
  background: rgb(0 0 0 / 0.3); border: 1px solid rgb(255 255 255 / 0.2); user-select: text; }
.vv-input:focus { border-color: #6fd1a0; }
.vv-form .vv-modes { margin: 0; }
.vv-keys { display: grid; grid-template-columns: 1fr auto; gap: 5px 14px; text-align: left; font-size: 12px; }
.vv-keys span { opacity: 0.75; }
.vv-keys b { color: #b6f0c8; font-weight: 600; text-align: right; }
.vv-modeline { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; margin-top: 14px; font-size: 12px; opacity: 0.9; }
.vv-menucard .vv-journal { margin-top: 0; max-height: 60cqh; overflow: auto; }
.vv-menucard .vv-jhead { display: none; }
@container (max-width: 300px) { .vv-keys { grid-template-columns: 1fr; } .vv-keys b { text-align: left; margin-bottom: 4px; } }
.vv-card { margin: auto; padding: 14px 16px; max-width: min(420px, 100%); text-align: center; }
.vv-title { font-size: clamp(18px, 7cqw, 34px); font-weight: 800; letter-spacing: 0.04em;
  background: linear-gradient(180deg, #b6f0c8, #4fae84); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 2px 0 #183a2c); }
.vv-play { margin: 6px 0 12px; font-size: 14px; font-weight: 600; color: #ffe08a; }
.vv-help { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 12px; opacity: 0.85; }
.vv-help b { color: #b6f0c8; font-weight: 600; }
.vv-msg { margin-top: 10px; color: #ffb4a0; overflow-wrap: anywhere; }
.vv-msg:empty { display: none; }
.vv-tiny .vv-help, .vv-tiny .vv-info { display: none; }
.vv-grid[hidden], .vv-craft[hidden] { display: none; }
.vv-talk[hidden], .vv-signedit[hidden], .vv-bpedit[hidden] { display: none; }
.vv-bpedit { display: flex; flex-direction: column; gap: 10px; }
.vv-bptext { width: 100%; box-sizing: border-box; background: rgb(0 0 0 / 0.35); border: 1px solid rgb(255 255 255 / 0.18); border-radius: 6px; color: #fff; padding: 8px 10px; font: 12px monospace; resize: vertical; }
.vv-bpname { width: 100%; box-sizing: border-box; background: rgb(0 0 0 / 0.35); border: 1px solid rgb(255 255 255 / 0.18); border-radius: 6px; color: #fff; padding: 8px 10px; font: inherit; }
.vv-bplist { display: flex; flex-direction: column; gap: 6px; max-height: 160px; overflow: auto; }
.vv-bprow { display: flex; gap: 6px; align-items: center; }
.vv-bprow span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vv-signedit { display: flex; flex-direction: column; gap: 10px; }
.vv-signtext { width: 100%; box-sizing: border-box; background: rgb(0 0 0 / 0.35); border: 1px solid rgb(255 255 255 / 0.18); border-radius: 6px; color: #fff; padding: 8px 10px; font: inherit; }
.vv-signbtns { display: flex; gap: 8px; justify-content: center; }
.vv-signlabel { position: absolute; left: 50%; top: 38%; transform: translateX(-50%); max-width: min(80%, 420px); padding: 4px 10px; border-radius: 6px; background: rgb(0 0 0 / 0.55); color: #ffe9b8; font-style: italic; text-align: center; pointer-events: none; overflow-wrap: anywhere; }
.vv-signlabel[hidden] { display: none; }
.vv-pinned { position: absolute; left: 10px; top: 42%; max-width: min(46%, 260px); padding: 6px 9px; border-radius: 8px; background: rgb(0 0 0 / 0.5); color: #fff; font-size: 11px; pointer-events: none; }
.vv-pinned[hidden] { display: none; }
.vv-pinned b { display: block; margin-bottom: 3px; color: #ffe08a; }
.vv-pinrow { display: flex; align-items: center; gap: 5px; opacity: 0.95; }
.vv-pinrow canvas { width: 18px; height: 18px; image-rendering: pixelated; }
.vv-pinrow:not(.vv-got) { color: #ffb3a8; }
.vv-pinrow.vv-got { color: #9be6b0; }
.vv-pin { margin-left: auto; font: inherit; font-size: 10.5px; padding: 2px 7px; border-radius: 5px; cursor: pointer; color: #fff; background: rgb(255 255 255 / 0.08); border: 1px solid rgb(255 255 255 / 0.2); }
.vv-pin:hover, .vv-pin.vv-on { background: rgb(255 224 138 / 0.25); border-color: #ffe08a; }
.vv-talk { display: flex; flex-direction: column; gap: 6px; text-align: left; }
.vv-say { margin: 0 0 4px; font-style: italic; font-size: 13px; color: #f3ead8; }
.vv-note { margin: 0; opacity: 0.8; }
.vv-quest { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 6px 8px; border-radius: 6px;
  background: rgb(255 255 255 / 0.05); border: 1px solid rgb(255 255 255 / 0.1); }
.vv-quest .vv-rname { white-space: normal; font-weight: 500; min-width: 160px; }
.vv-bossbar { position: absolute; left: 50%; top: 24px; translate: -50% 0; width: min(420px, 70%); pointer-events: none;
  display: flex; flex-direction: column; align-items: center; gap: 4px; text-shadow: 0 1px 3px #000; }
.vv-bossbar[hidden] { display: none; }
.vv-bossbar b { color: #ffb070; letter-spacing: 0.08em; font-size: 13px; }
.vv-bosshp { width: 100%; height: 10px; border-radius: 5px; background: rgb(20 10 10 / 0.7); border: 1px solid #ff8a3a; overflow: hidden; }
.vv-bosshp i { display: block; height: 100%; width: 100%; background: linear-gradient(90deg, #ff5a2a, #ffcf5a); transition: width 0.2s; }
.vv-flashlight { position: absolute; inset: 0; pointer-events: none; background: #e8eeff; opacity: 0; }
.vv-cgroup { grid-column: 1 / -1; margin: 6px 0 0; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #b6f0c8; opacity: 0.85; }
.vv-palette .vv-card { max-height: calc(100% - 16px); overflow: auto; }
.vv-k-wisp::before { background: #1a0d2e; box-shadow: inset 0 0 0 2px #b27bff; }
.vv-k-home::before { background: #ffcf5a; }
.vv-mail { display: flex; flex-direction: column; gap: 10px; max-height: 360px; overflow: auto; }
.vv-mail[hidden] { display: none; }
.vv-letter { background: rgb(255 255 255 / 0.06); border: 1px solid rgb(255 255 255 / 0.14); border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
.vv-letter p { margin: 0; }
.vv-letter .vv-signbtns { justify-content: flex-start; }
.vv-k-pet::before { background: #ff9ad5; box-shadow: inset 0 0 0 1px #ffcf5a, 0 0 0 1px #ffcf5a; }
.vv-k-crawler::before { background: #ff4a8c; }
.vv-hrow { display: flex; align-items: center; gap: 4px; }
.vv-tool { width: clamp(12px, 3.6cqw, 18px); height: auto; aspect-ratio: 1; image-rendering: pixelated; filter: drop-shadow(0 1px 1px #000); }
.vv-tool[hidden] { display: none; }
.vv-sleep { position: absolute; inset: 0; pointer-events: none; background: #04060c; opacity: 0; transition: opacity 0.7s ease; }
.vv-sleep.vv-on { opacity: 1; }
.vv-toasts { position: absolute; top: 22px; right: 8px; display: flex; flex-direction: column; align-items: flex-end; gap: 6px;
  pointer-events: none; max-width: calc(100% - 16px); }
.vv-toast { display: flex; flex-direction: column; gap: 1px; padding: 7px 11px; border-radius: 8px; max-width: 260px;
  background: rgb(18 24 36 / 0.9); border: 1px solid #ffe08a; box-shadow: 0 4px 14px rgb(0 0 0 / 0.4);
  animation: vv-toast-in 0.35s cubic-bezier(.2,1.4,.4,1); transition: opacity 0.5s, translate 0.5s; }
.vv-toast b { color: #ffe08a; font-size: 12px; }
.vv-toast span { font-size: 12px; overflow-wrap: anywhere; }
.vv-toast.vv-quiet { border-color: rgb(255 255 255 / 0.2); }
.vv-toast.vv-quiet b { color: #b6f0c8; }
.vv-toast.vv-out { opacity: 0; translate: 20px 0; }
@keyframes vv-toast-in { from { opacity: 0; translate: 30px 0; } to { opacity: 1; translate: 0 0; } }
.vv-journal { margin-top: 14px; text-align: left; }
.vv-jhead { font-weight: 700; color: #ffe08a; margin-bottom: 6px; text-align: center; }
.vv-jlist { display: grid; gap: 3px 14px; grid-template-columns: repeat(auto-fill, minmax(min(190px, 100%), 1fr)); }
.vv-goal { display: flex; gap: 6px; align-items: baseline; font-size: 11.5px; opacity: 0.8; min-width: 0; }
.vv-goal i { font-style: normal; width: 12px; flex: none; color: #9aa3b5; }
.vv-goal span { flex: 1; min-width: 0; }
.vv-goal em { font-style: normal; opacity: 0.7; font-size: 10.5px; }
.vv-goal.vv-done { opacity: 1; }
.vv-goal.vv-done i { color: #7ee2a8; }
.vv-goal.vv-done span { text-decoration: line-through; text-decoration-color: rgb(126 226 168 / 0.6); }
.vv-craft { display: grid; gap: 6px; grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr)); }
.vv-recipe { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 6px 8px; cursor: pointer; color: #fff;
  font: inherit; font-size: 11px; text-align: left; background: rgb(255 255 255 / 0.05); border: 1px solid rgb(255 255 255 / 0.1);
  border-radius: 6px; }
.vv-recipe:hover { background: rgb(255 224 138 / 0.18); border-color: #ffe08a; }
.vv-recipe.vv-cant { opacity: 0.45; cursor: default; }
.vv-recipe.vv-cant:hover { background: rgb(255 255 255 / 0.05); border-color: rgb(255 255 255 / 0.1); }
.vv-ins { display: flex; align-items: center; gap: 3px; }
.vv-ing { position: relative; display: inline-flex; }
.vv-ing canvas { width: 28px; height: 28px; image-rendering: pixelated; }
.vv-ing b { position: absolute; right: -2px; bottom: -3px; font-size: 10px; text-shadow: 0 1px 2px #000, 0 0 2px #000; }
.vv-ing.vv-short b { color: #ff8a8a; }
.vv-arrow { opacity: 0.7; font-size: 14px; }
.vv-rname { flex: 1; min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vv-map { position: absolute; left: 50%; top: 50%; translate: -50% -55%; pointer-events: none; display: flex; flex-direction: column;
  align-items: center; gap: 4px; padding: 6px; border-radius: 10px; background: rgb(10 14 22 / 0.7);
  border: 1px solid rgb(255 255 255 / 0.15); max-width: calc(100% - 12px); }
.vv-map[hidden] { display: none; }
.vv-map canvas { width: min(448px, 70cqmin); aspect-ratio: 1; image-rendering: pixelated; border-radius: 6px; }
.vv-legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 12px; font-size: 11px; opacity: 0.85; }
.vv-legend span::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: 4px; border-radius: 2px; vertical-align: -1px; }
.vv-k-you::before { background: #fff; }
.vv-k-tower::before { background: #c9b8a6; box-shadow: inset 0 0 0 2px #3a2e2a, inset 0 0 0 3px #ffcf5a; }
.vv-k-critter::before { background: #ff9ad5; }
.vv-tiny .vv-legend { display: none; }
.vv-modes { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: -4px 0 14px; }
.vv-mode { display: flex; flex-direction: column; gap: 2px; min-width: 0; max-width: 190px; flex: 1 1 140px; padding: 8px 10px;
  border-radius: 8px; border: 1px solid rgb(255 255 255 / 0.18); background: rgb(255 255 255 / 0.06); color: #fff;
  font: inherit; cursor: pointer; text-align: center; }
.vv-mode b { font-size: 13px; }
.vv-mode span { font-size: 11px; opacity: 0.75; }
.vv-mode:hover { background: rgb(255 224 138 / 0.16); }
.vv-mode.vv-on { border-color: #ffe08a; background: rgb(255 224 138 / 0.2); box-shadow: 0 0 8px rgb(255 207 90 / 0.4); }
.vv-slot em { position: absolute; right: 2px; bottom: 0; font: 600 10px/1 system-ui, sans-serif; font-style: normal;
  text-shadow: 0 1px 2px #000, 0 0 2px #000; }
.vv-status { position: absolute; left: 50%; bottom: calc(min(34px, 9cqw) + 16px); translate: -50% 0; pointer-events: none;
  display: flex; flex-direction: column; align-items: center; gap: 1px; max-width: calc(100% - 8px); }
.vv-status[hidden] { display: none; }
.vv-hearts, .vv-air { display: flex; gap: 1px; }
.vv-heart::before { content: '\\2665'; font-size: clamp(10px, 3.2cqw, 15px); line-height: 1; }
.vv-heart { text-shadow: 0 1px 1px rgb(0 0 0 / 0.7); }
.vv-heart.vv-full { color: #ff5468; }
.vv-heart.vv-half { background: linear-gradient(90deg, #ff5468 50%, rgb(40 20 28 / 0.75) 50%); -webkit-background-clip: text;
  background-clip: text; color: transparent; text-shadow: none; }
.vv-heart.vv-empty { color: rgb(40 20 28 / 0.75); }
.vv-bubble { width: clamp(7px, 2.2cqw, 10px); aspect-ratio: 1; border-radius: 50%; border: 1.5px solid #bfe6ff;
  background: radial-gradient(circle at 35% 35%, #fff 0 20%, rgb(120 190 255 / 0.5) 30%); }
.vv-bubble.vv-gone { opacity: 0.15; }
.vv-hurt { position: absolute; inset: 0; pointer-events: none; opacity: 0;
  background: radial-gradient(ellipse at center, transparent 40%, rgb(220 30 40 / 0.55)); }
.vv-hurt.vv-flash { animation: vv-hurt 0.5s ease-out; }
@keyframes vv-hurt { 0% { opacity: 1; } 100% { opacity: 0; } }
.vv-water { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity 0.25s;
  background: radial-gradient(ellipse at center, rgb(30 110 160 / 0.15), rgb(10 40 80 / 0.55)); }
.vv-water.vv-on { opacity: 1; }
.vv-palette { position: absolute; inset: 0; display: flex; overflow: auto; background: rgb(8 12 20 / 0.6); z-index: 4; }
.vv-palette[hidden] { display: none; }
.vv-palette .vv-card { background: rgb(18 24 36 / 0.92); border: 1px solid rgb(255 255 255 / 0.12); border-radius: 10px;
  width: min(560px, calc(100% - 16px)); max-width: none; }
.vv-ptitle { font-weight: 600; margin-bottom: 8px; color: #ffe08a; }
.vv-psearch { width: 100%; box-sizing: border-box; margin-bottom: 10px; background: rgb(0 0 0 / 0.35); border: 1px solid rgb(255 255 255 / 0.18); border-radius: 6px; color: #fff; padding: 6px 10px; font: inherit; }
.vv-grid { display: grid; gap: 6px; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); }
.vv-pick[hidden] { display: none; }
.vv-pick { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 4px; cursor: pointer;
  background: rgb(255 255 255 / 0.05); border: 1px solid rgb(255 255 255 / 0.08); border-radius: 6px; color: #fff; font: inherit; font-size: 11px; }
.vv-pick:hover { background: rgb(255 224 138 / 0.18); border-color: #ffe08a; }
.vv-pick canvas { width: 36px; height: 36px; image-rendering: pixelated; }
.vv-pick span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* --- interface size: everything on the play screen scales with --s (the "Interface size" setting) --- */
.vv-root { --s: 1.4; --sc: max(1, calc(var(--s) * 0.8)); }
.vv-info { font-size: calc(11px * var(--s)); }
.vv-perf { position: absolute; left: 6px; top: calc(22px * var(--s)); max-width: calc(100% - 12px); margin: 0; padding: 6px 8px;
  pointer-events: none; z-index: 3; white-space: pre-wrap; overflow-wrap: anywhere; font: 11px/1.45 var(--tk-font-mono, monospace);
  color: #fff; background: rgb(6 9 16 / 0.72); border-radius: 6px; }
.vv-perf[hidden] { display: none; }
.vv-hotbar { gap: calc(3px * var(--s)); padding: calc(3px * var(--s)); bottom: calc(6px * var(--s)); border-radius: calc(6px * var(--s)); }
.vv-slot { width: min(calc(34px * var(--s)), 10cqw); border-radius: calc(4px * var(--s)); }
.vv-slot span { font-size: calc(9px * var(--s)); }
.vv-slot em { font-size: calc(10px * var(--s)); }
.vv-status { bottom: calc(min(calc(34px * var(--s)), 10cqw) + 18px * var(--s)); }
.vv-hrow { gap: calc(4px * var(--s)); }
.vv-heart::before { font-size: min(calc(15px * var(--s)), 4.2cqw); }
.vv-bubble { width: min(calc(10px * var(--s)), 2.8cqw); }
.vv-tool { width: min(calc(18px * var(--s)), 5cqw); }
.vv-name { bottom: calc(min(calc(34px * var(--s)), 10cqw) + 50px * var(--s)); font-size: calc(13px * var(--s)); }
.vv-toasts { top: calc(22px * var(--s)); }
.vv-toast { padding: calc(7px * var(--s)) calc(11px * var(--s)); max-width: calc(260px * var(--s)); }
.vv-toast b, .vv-toast span { font-size: calc(12px * var(--s)); }
.vv-bossbar b { font-size: calc(13px * var(--s)); }
.vv-bosshp { height: calc(10px * var(--s)); }
.vv-cross { width: calc(14px * var(--s)); height: calc(14px * var(--s)); }
.vv-menucard, .vv-palette .vv-card { zoom: var(--sc); }
.vv-map { zoom: var(--sc); }
/* the food bar, right of the hearts: little loaves that empty from the left */
.vv-foods { display: flex; gap: 1px; margin-left: calc(6px * var(--s)); }
.vv-food { width: min(calc(12px * var(--s)), 3.4cqw); aspect-ratio: 1.15; border-radius: 45% 45% 30% 30%;
  box-shadow: inset 0 -2px 0 rgb(0 0 0 / 0.25), 0 1px 1px rgb(0 0 0 / 0.6); }
.vv-food.vv-full { background: linear-gradient(180deg, #f6c46a, #c98236); }
.vv-food.vv-half { background: linear-gradient(90deg, rgb(40 28 20 / 0.75) 50%, #e0a24e 50%); }
.vv-food.vv-empty { background: rgb(40 28 20 / 0.75); }
.vv-foods.vv-low .vv-food { animation: vv-shiver 0.5s ease-in-out infinite alternate; }
.vv-foods.vv-low .vv-food:nth-child(2n) { animation-delay: 0.25s; }
@keyframes vv-shiver { from { translate: 0 0; } to { translate: 0 -2px; } }
.vv-deadtitle { background: linear-gradient(180deg, #ffb4a0, #c4453a); -webkit-background-clip: text; background-clip: text; filter: drop-shadow(0 2px 0 #3a1410); }
.vv-deadtext { margin: 4px 0 14px; font-size: 13px; line-height: 1.5; opacity: 0.85; }
.vv-wide { width: 100%; }
.vv-k-lost::before { background: #ff4a4a; border-radius: 0; clip-path: polygon(20% 0, 50% 30%, 80% 0, 100% 20%, 70% 50%, 100% 80%, 80% 100%, 50% 70%, 20% 100%, 0 80%, 30% 50%, 0 20%); }
/* --- the inventory screen --- */
.vv-inv { position: absolute; inset: 0; z-index: 5; display: flex; align-items: center; justify-content: center; gap: 10px;
  padding: 8px; box-sizing: border-box; overflow: auto; background: rgb(6 9 16 / 0.55); }
.vv-inv[hidden] { display: none; }
.vv-invcard, .vv-book { zoom: calc(var(--sc) * var(--fit, 1)); background: rgb(22 28 40 / 0.96); border: 1px solid rgb(255 255 255 / 0.14); border-radius: 10px;
  box-shadow: 0 10px 40px rgb(0 0 0 / 0.5); padding: 12px; }
.vv-invcard { display: flex; flex-direction: column; gap: 6px; flex-shrink: 0; }
.vv-book { width: 260px; max-height: calc(100cqh / (var(--sc) * var(--fit, 1)) - 40px); overflow: auto; display: flex; flex-direction: column; gap: 6px; flex-shrink: 0; }
/* a panel too narrow for the book beside the card (see Inventory.fitBook): a sheet over the lower part, the crafting grid still in view above */
.vv-inv.vv-stack { align-items: flex-start; }
.vv-inv.vv-stack .vv-book { position: absolute; left: 8px; right: 8px; bottom: 8px; width: auto; max-height: calc(54cqh / (var(--sc) * var(--fit, 1))); z-index: 3; }
.vv-book[hidden] { display: none; }
.vv-bsearch { display: flex; flex-direction: column; gap: 6px; }
.vv-bsearch input { background: rgb(0 0 0 / 0.35); border: 1px solid rgb(255 255 255 / 0.18); border-radius: 6px; color: inherit; padding: 4px 8px; font: inherit; }
.vv-bchips { display: flex; flex-wrap: wrap; gap: 4px; }
.vv-invhead { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-weight: 700; color: #ffe08a; font-size: 13px; }
.vv-invhead .vv-on, .vv-bchips .vv-on { border-color: #ffe08a; }
.vv-invtop { display: flex; flex-direction: column; gap: 8px; padding-bottom: 6px; border-bottom: 1px solid rgb(255 255 255 / 0.08); }
.vv-craftrow { display: flex; align-items: center; justify-content: center; gap: 12px; }
.vv-cgrid { display: grid; gap: 3px; }
.vv-g2 { grid-template-columns: repeat(2, 40px); }
.vv-g3 { grid-template-columns: repeat(3, 40px); }
.vv-carrow { font-size: 22px; opacity: 0.7; }
.vv-invnote { font-size: 11px; opacity: 0.55; text-align: center; max-width: 380px; margin: 0 auto; }
.vv-invlabel { font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.6; }
.vv-igrid { display: grid; grid-template-columns: repeat(9, 40px); gap: 3px; }
.vv-ihot { margin-top: 6px; }
.vv-islot { position: relative; width: 40px; height: 40px; box-sizing: border-box; border-radius: 4px; cursor: pointer;
  background: rgb(0 0 0 / 0.35); border: 2px solid rgb(255 255 255 / 0.12); }
.vv-islot:hover { border-color: rgb(255 255 255 / 0.45); background: rgb(255 255 255 / 0.08); }
.vv-islot.vv-sel { border-color: #ffe08a; }
.vv-islot.vv-out { width: 52px; height: 52px; border-color: rgb(255 224 138 / 0.5); }
.vv-islot canvas { position: absolute; inset: 3px; width: calc(100% - 6px); height: calc(100% - 6px); image-rendering: pixelated; }
.vv-islot em, .vv-icursor em { position: absolute; right: 2px; bottom: 1px; font: 700 12px/1 system-ui, sans-serif; font-style: normal; color: #fff;
  text-shadow: 0 1px 2px #000, 0 0 2px #000; }
.vv-islot i, .vv-slot i { position: absolute; left: 8%; bottom: 3px; height: 3px; border-radius: 2px; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.6); }
.vv-slot i[hidden] { display: none; }
.vv-invhelp { font-size: 10.5px; opacity: 0.5; text-align: center; max-width: 380px; margin: 2px auto 0; }
.vv-icursor { position: absolute; width: 40px; height: 40px; translate: -50% -50%; pointer-events: none; zoom: calc(var(--sc) * var(--fit, 1)); z-index: 2; }
.vv-icursor[hidden] { display: none; }
.vv-icursor canvas { width: 100%; height: 100%; image-rendering: pixelated; filter: drop-shadow(0 3px 4px rgb(0 0 0 / 0.6)); }
.vv-blist { display: flex; flex-direction: column; gap: 4px; }
.vv-brow { display: grid; grid-template-columns: 28px 1fr auto; align-items: center; gap: 6px; padding: 4px 6px; border-radius: 6px; cursor: pointer;
  background: rgb(255 255 255 / 0.04); border: 1px solid rgb(255 255 255 / 0.08); font-size: 11.5px; }
.vv-brow:hover { background: rgb(255 224 138 / 0.14); border-color: #ffe08a; }
.vv-brow.vv-cant { opacity: 0.45; cursor: default; }
.vv-brow.vv-cant:hover { background: rgb(255 255 255 / 0.04); border-color: rgb(255 255 255 / 0.08); }
.vv-brow > canvas { width: 28px; height: 28px; image-rendering: pixelated; }
.vv-bname { font-weight: 600; min-width: 0; }
.vv-bname small { font-weight: 400; opacity: 0.7; }
.vv-bshape { display: grid; grid-template-columns: repeat(3, 12px); gap: 1px; padding: 2px; border-radius: 3px; background: rgb(0 0 0 / 0.3); }
.vv-bshape canvas { width: 12px; height: 12px; image-rendering: pixelated; }
/* chests and furnaces: the same card, with their slots in the crafting grid's place */
.vv-fcol { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.vv-fire { position: relative; width: 16px; height: 16px; border-radius: 3px 3px 6px 6px; overflow: hidden;
  background: rgb(0 0 0 / 0.35); box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.12); }
.vv-fire i { position: absolute; left: 0; right: 0; bottom: 0; height: 0; background: linear-gradient(0deg, #ff6a1a, #ffd36a); }
.vv-fprog { position: relative; width: 44px; height: 10px; border-radius: 5px; overflow: hidden;
  background: rgb(0 0 0 / 0.35); box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.12); }
.vv-fprog i { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: linear-gradient(90deg, #e8e2d0, #ffe08a); }
/* a short or narrow panel: smaller slots, and no help line, so the bag still shows under a chest */
@container (max-height: 520px) or (max-width: 480px) {
  .vv-box .vv-igrid { grid-template-columns: repeat(9, 30px); gap: 2px; }
  .vv-box .vv-islot { width: 30px; height: 30px; }
  .vv-box .vv-islot.vv-out { width: 40px; height: 40px; }
  .vv-box .vv-islot em { font-size: 10px; }
  .vv-box .vv-invhelp { display: none; }
  .vv-box.vv-invcard { padding: 8px; gap: 4px; }
}

`
