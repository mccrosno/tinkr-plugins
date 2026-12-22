// Horde: a roguelike survivor game to play while Claude works. See README.md.
//
// This file is the panel: the canvas, the screens on top of it (title, chapel, upgrade cards, reliquaries, pause, end of
// run), the sounds, and the part that watches Claude. The game is in game.js, the drawing in render.js and the
// content (heroes, weapons, upgrades) in data.js.
import { Game, STEP, EV, fmtTime, DIFFICULTY } from './game.js'
import { Renderer } from './render.js'
import { RELICS, RARITY, RELIC_IDS } from './relics.js'
import { loadArt } from './creatures.js'
import {
  HEROES, HERO_IDS, WEAPONS, WEAPON_IDS, PASSIVES, FORGE, forgeCost, DEFAULT_META, modsFromMeta, migrateMeta, RELIC_COST, START_RELICS, HEAT_NAMES, CURSES, MAX_W,
} from './data.js'

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

const ICONS = {
  panel: 'M12 13m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M5 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M19 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 20m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  pause: 'M9 5v14M15 5v14',
  close: 'M6 6l12 12M18 6L6 18',
  ember: 'M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z',
  heal: 'M12 5v14M5 12h14',
  star: 'M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6L12 16.6 6.7 19.6l1.1-6L3.4 9.4l6-.8z',
}

const CSS = `
.hd { flex: 1; min-width: 0; min-height: 0; position: relative; overflow: hidden; container-type: size; user-select: none;
  background: #05070b; color: var(--tk-text); font-family: var(--tk-font, system-ui, sans-serif); outline: none; }
.hd canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; display: block; }
.hd-pause { position: absolute; top: 7px; right: 6px; z-index: 3; }
.hd-layer { position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; align-items: center; overflow: auto;
  padding: 38px 14px 14px; background: color-mix(in srgb, #05070b 78%, transparent); text-align: center; }
.hd.has-note .hd-layer { padding-top: 84px; }
.hd-layer.hd-light { background: color-mix(in srgb, #05070b 38%, transparent); }
.hd-layer[hidden], .hd-note[hidden] { display: none; }
.hd-box { margin: auto; width: 100%; max-width: 640px; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.hd-title { margin: 0; font-size: 26px; font-weight: 700; letter-spacing: .3em; text-indent: .3em; text-transform: uppercase;
  text-shadow: 0 0 18px color-mix(in srgb, var(--tk-accent) 60%, transparent); }
.hd-h2 { margin: 0; font-size: 17px; font-weight: 700; letter-spacing: .08em; }
.hd-gold { color: #ffd86b; text-shadow: 0 0 14px rgba(255, 200, 80, .5); }
.hd-sub { margin: 0; font-size: 13px; letter-spacing: .08em; opacity: .8; }
.hd-line { margin: 0; max-width: 32em; font-size: 13px; line-height: 1.5; color: var(--tk-text-muted); overflow-wrap: anywhere; }
.hd-small { margin: 0; max-width: 34em; font-size: 11.5px; line-height: 1.45; color: var(--tk-text-muted); opacity: .85; overflow-wrap: anywhere; }
.hd-best { margin: 0; font-size: 12px; color: var(--tk-text); opacity: .85; }
.hd-row { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center; }
.hd-main, .hd-quiet { font: 600 13px var(--tk-font, system-ui, sans-serif); padding: 9px 22px; border-radius: var(--tk-radius-control, 6px); cursor: pointer; }
.hd-main { border: 0; background: var(--tk-accent); color: var(--tk-on-accent); box-shadow: 0 0 16px color-mix(in srgb, var(--tk-accent) 45%, transparent); }
.hd-main:hover { background: var(--tk-accent-hover, var(--tk-accent)); }
.hd-quiet { border: 1px solid var(--tk-border); background: transparent; color: var(--tk-text-muted); font-weight: 500; }
.hd-quiet:hover:not(:disabled) { color: var(--tk-text); border-color: var(--tk-text-muted); }
.hd-quiet:disabled { opacity: .4; cursor: default; }
.hd-main:focus-visible, .hd-quiet:focus-visible, .hd-hero:focus-visible, .hd-item:focus-visible { outline: 2px solid var(--tk-accent); outline-offset: 2px; }
.hd-embers { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: #ffb35c; }
.hd-embers svg { width: 15px; height: 15px; }
.hd-heroes { display: grid; gap: 8px; width: 100%; grid-template-columns: repeat(auto-fit, minmax(min(108px, 100%), 1fr)); }
.hd-hero { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 6px; cursor: pointer; font: inherit; color: var(--tk-text);
  background: color-mix(in srgb, var(--tk-surface) 80%, transparent); border: 1px solid var(--tk-border); border-radius: 12px; }
.hd-hero:hover { border-color: var(--tk-text-muted); }
.hd-hero.sel { border-color: var(--tk-accent); box-shadow: 0 0 14px color-mix(in srgb, var(--tk-accent) 35%, transparent); }
.hd-hero.locked { opacity: .65; }
.hd-hero b { font-size: 13px; }
.hd-hero span { font-size: 11px; color: var(--tk-text-muted); }
.hd-orb { width: 26px; height: 26px; border-radius: 50%; box-shadow: 0 0 14px 2px currentColor; }
.hd-cards { display: grid; gap: 8px; width: 100%; grid-template-columns: repeat(auto-fit, minmax(min(176px, 100%), 1fr)); text-align: left; }
.hd-up-body { display: flex; gap: 10px; align-items: flex-start; font-size: 12.5px; line-height: 1.4; color: var(--tk-text-muted); }
.hd-up-body svg { flex: none; width: 24px; height: 24px; color: var(--tk-accent); }
.hd-up-body svg.gold { color: #ffd86b; }
.hd-up-text { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.hd-up-text em { font-style: normal; font-size: 11px; color: #ffd86b; opacity: .9; }
.hd-up-key { margin-left: auto; font-size: 11px; opacity: .6; }
.hd-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; width: 100%; max-width: 320px; }
@container (min-width: 460px) { .hd-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); max-width: 560px; } }
.hd-list { display: flex; flex-direction: column; gap: 6px; width: 100%; text-align: left; }
.hd-list h3 { margin: 8px 0 0; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--tk-text-muted); font-weight: 600; }
.hd-item { display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px 10px; cursor: pointer; font: inherit; color: var(--tk-text); text-align: left;
  background: color-mix(in srgb, var(--tk-surface) 80%, transparent); border: 1px solid var(--tk-border); border-radius: 10px; }
.hd-item:hover:not(:disabled) { border-color: var(--tk-accent); }
.hd-item:disabled { cursor: default; opacity: .55; }
.hd-item svg { flex: none; width: 22px; height: 22px; color: var(--tk-accent); }
.hd-item .t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.hd-item .t b { font-size: 13px; }
.hd-item .t span { font-size: 11.5px; color: var(--tk-text-muted); line-height: 1.35; }
.hd-item .p { flex: none; font-size: 12px; font-weight: 600; color: #ffb35c; text-align: right; }
.hd-item .p.done { color: var(--tk-text-muted); font-weight: 500; }
.hd-pips { display: inline-flex; gap: 3px; margin-top: 2px; }
.hd-pips i { width: 8px; height: 4px; border-radius: 2px; background: var(--tk-border); }
.hd-pips i.on { background: var(--tk-accent); }
.hd-res { display: flex; flex-direction: column; gap: 6px; width: 100%; text-align: left; }
.hd-note { position: absolute; z-index: 4; top: 8px; left: 8px; right: 42px; display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 12px;
  border-radius: var(--tk-radius-control, 6px); background: var(--tk-surface); border: 1px solid var(--tk-border); border-left: 3px solid var(--tk-accent);
  box-shadow: 0 2px 10px rgba(0,0,0,.35); text-align: left; }
.hd-note-text { flex: 1; min-width: 0; }
.hd-note-text b { display: block; font-size: 13px; }
.hd-note-text span { display: block; font-size: 11.5px; color: var(--tk-text-muted); line-height: 1.35; overflow-wrap: anywhere; }
@container (max-width: 300px) { .hd-title { font-size: 21px; } .hd-line { font-size: 12px; } }
@container (max-height: 360px) { .hd-hint { display: none; } .hd-layer { padding-top: 36px; } .hd-box { gap: 8px; } }
`

const OUTCOME_TEXT = {
  success: ['Claude is done', 'The game is paused. Have a look at the chat, then come back.'],
  aborted: ['Claude stopped', 'The reply was stopped. The game is paused.'],
  error: ['Claude hit an error', 'Something went wrong in the chat. The game is paused.'],
  question: ['Claude has a question', 'Claude is waiting for you in the chat. The game is paused.'],
}

// The kind of tool decides who comes: reading and searching bring ghosts and bats, editing brings zombies,
// running commands brings skeleton archers. Anything else (agents, other tools) brings drifting ghosts.
function toolKind(name) {
  const n = String(name).toLowerCase()
  if (/^(grep|glob|search|websearch|toolsearch|ls)$|search|find/.test(n)) return 1
  if (/^(read|webfetch|fetch)$|read|fetch|view|screenshot/.test(n)) return 0
  if (/edit|write|notebook|patch|save|draw/.test(n)) return 2
  if (/bash|powershell|shell|run|exec|command|terminal/.test(n)) return 9
  return 0
}

function h(tag, cls, text) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text != null) node.textContent = text
  return node
}

function iconSvg(path, cls) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  if (cls) svg.setAttribute('class', cls)
  const p = document.createElementNS(ns, 'path')
  p.setAttribute('d', path)
  p.setAttribute('fill', 'none')
  p.setAttribute('stroke', 'currentColor')
  p.setAttribute('stroke-width', '1.7')
  p.setAttribute('stroke-linecap', 'round')
  p.setAttribute('stroke-linejoin', 'round')
  svg.append(p)
  return svg
}

/** @param {import('../tinkr-api').TinkrApi} api */
export function activate(api) {
  api.styles.add(CSS)

  // One dot on the panel's icon while there is a "Claude is done" note nobody has looked at.
  let notePending = false

  api.panels.register({
    id: 'panel',
    title: 'Horde',
    location: 'right',
    icon: ICONS.panel,
    badge: () => notePending,
    mount(host, ctx) {
      const g = new Game()
      const R = new Renderer()
      loadArt().then(() => R.buildSprites()) // the pixel art decodes in a moment; until then the vector fallbacks show
      const disposers = [] // things to undo when the panel goes
      const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); disposers.push(() => target.removeEventListener(type, fn, opts)) }
      const sub = (d) => { disposers.push(() => d.dispose()); return d }

      // ---- Settings and saved progress -----------------------------------------------------------------------
      // Automatic quality: 0 is full, 1 drops the bloom, 2 draws at no more than one pixel per CSS pixel, 3 at three quarters of that.
      // It only ever goes down, and only when frames run slow.
      let quality = 0
      const cfg = { sound: true, chime: true, tieIn: true, strength: 1, grace: 180, watchAny: false, nums: true, shake: true, glow: true, autoPause: true, diff: 'hard' }
      const claudeOn = () => cfg.tieIn && g.t >= cfg.grace
      const readCfg = () => {
        const s = (k, d) => api.settings.get(k, d)
        cfg.sound = s('sound', true) !== false; cfg.chime = s('chime', true) !== false
        // Claude strength: how much its work swells the horde. Old saves had an on/off switch called claudeHorde.
        const str = s('claudeStrength', null) || (s('claudeHorde', true) === false ? 'off' : 'normal')
        cfg.tieIn = str !== 'off'; cfg.strength = { low: 0.5, normal: 1, high: 1.4 }[str] || 1
        cfg.grace = Math.max(0, Number(s('claudeGrace', '3')) || 0) * 60
        cfg.watchAny = s('watch', 'current') === 'any'; cfg.nums = s('damageNumbers', true) !== false
        cfg.diff = s('difficulty', 'hard'); cfg.shake = s('shake', true) !== false; cfg.glow = s('glow', true) !== false; cfg.autoPause = s('autoPause', true) !== false
        R.opts.glow = cfg.glow && quality < 1; R.opts.shake = cfg.shake; g.showNums = cfg.nums
      }
      readCfg()
      sub(api.settings.onDidChange(readCfg))
      const meta = api.settings.store('meta', DEFAULT_META)
      const prefs = api.settings.store('prefs', { hero: 'ember', heat: 0, curse: 'none', start: '' })
      { const patch = migrateMeta(meta.get()); if (patch) meta.set(patch) } // older saves: refund the stat ranks, add the free relics

      // ---- DOM ------------------------------------------------------------------------------------------------
      const root = h('div', 'hd')
      root.tabIndex = 0
      root.setAttribute('aria-label', 'Horde. Move the mouse to steer. Click or Space to dash. P pauses.')
      const canvas = h('canvas')
      const c2d = canvas.getContext('2d', { alpha: false })
      const layer = h('div', 'hd-layer')
      layer.hidden = true
      const noteEl = h('div', 'hd-note')
      noteEl.hidden = true
      const pauseBtn = api.components.create('tk-icon-button', { icon: ICONS.pause, label: 'Pause', size: 18, onClick: () => togglePause() })
      // The component's own element can't be positioned reliably, so it sits in a wrapper of ours.
      const pauseWrap = h('div', 'hd-pause')
      pauseWrap.append(pauseBtn.el)
      root.append(canvas, layer, noteEl, pauseWrap)
      host.append(root)
      g.hudPadR = 34

      const readTheme = () => {
        const cs = getComputedStyle(root)
        const v = (n, d) => cs.getPropertyValue(n).trim() || d
        R.theme = { text: v('--tk-text', '#e8edf5'), muted: v('--tk-text-muted', '#8d99ad'), accent: v('--tk-accent', '#6ff2de') }
      }
      readTheme()
      if (api.theme && api.theme.onDidChange) sub(api.theme.onDidChange(readTheme))

      // ---- State of the panel -----------------------------------------------------------------------------------
      let visible = ctx ? ctx.visible : true
      let manual = false // paused by the user (or because the panel was hidden)
      let claudeHold = false // paused because Claude finished
      let doneNote = null // { outcome } while the "Claude is done" banner is up
      let retired = false // the user ended the run from the pause screen
      let away = '' // why a pause happened: '' | 'hidden' | 'pointer'
      let lastResult = null // { isNew, embers, ... }
      let screen = 'title' // title | forge (while no run is on)
      let shown = '' // which screen is drawn now
      let screenParts = [] // components on that screen, disposed when it changes
      let noteParts = [] // the banner's close button
      let readyAt = 0
      let dpr = 1
      let raf = 0, last = 0, acc = 0, slowAvg = 1 / 60, slowFrames = 0
      let leaveTimer = 0
      let reduced = api.app.reducedMotion()

      const isHeld = () => manual || claudeHold

      // ---- Sound ------------------------------------------------------------------------------------------------
      const lastPlayed = {}
      let gemCombo = 0, gemAt = 0
      const SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3]
      const play = (key, gap, notes) => {
        if (!cfg.sound) return
        const t = performance.now()
        if (t - (lastPlayed[key] || 0) < gap) return
        lastPlayed[key] = t
        try { api.sounds.play({ notes }) } catch { /* sounds are optional */ }
      }
      const arpeggio = (freqs, step, dur, vol, wave = 'sine') => freqs.map((f, k) => ({ frequency: f, duration: dur, at: k * step, volume: vol, wave }))
      const sound = {
        shoot: () => play('shoot', 130, [{ frequency: 620 + Math.random() * 80, duration: 35, volume: 0.022, wave: 'triangle' }]),
        kill: () => play('kill', 110, [{ frequency: 230 + Math.random() * 90, duration: 45, volume: 0.05, wave: 'triangle' }]),
        crit: () => play('crit', 90, [{ frequency: 1040, duration: 50, volume: 0.05 }]),
        gem: () => {
          const t = performance.now()
          gemCombo = t - gemAt < 450 ? gemCombo + 1 : 0
          gemAt = t
          const k = Math.min(gemCombo, 9)
          play('gem', 60, [{ frequency: 520 * SCALE[k % 5] * 2 ** Math.floor(k / 5), duration: 70, volume: 0.07 }])
        },
        hurt: () => play('hurt', 200, [{ frequency: 140, duration: 160, volume: 0.18, wave: 'triangle' }]),
        level: () => play('level', 200, arpeggio([392, 494, 587, 784], 80, 170, 0.15)),
        wave: () => play('wave', 400, arpeggio([220, 262], 130, 260, 0.1, 'triangle')),
        elite: () => play('elite', 500, arpeggio([165, 196], 160, 320, 0.14, 'triangle')),
        boss: () => play('boss', 400, [{ frequency: 98, duration: 600, volume: 0.2, wave: 'triangle' }, { frequency: 147, duration: 500, at: 220, volume: 0.15, wave: 'triangle' }]),
        pulse: () => play('pulse', 300, [{ frequency: 170, duration: 220, volume: 0.07 }]),
        arc: () => play('arc', 140, [{ frequency: 880, duration: 60, volume: 0.04, wave: 'square' }]),
        splash: () => play('splash', 160, [{ frequency: 620, duration: 70, volume: 0.05, wave: 'triangle' }, { frequency: 420, duration: 90, at: 40, volume: 0.04, wave: 'triangle' }]),
        crow: () => play('crow', 200, [{ frequency: 300, duration: 70, volume: 0.05, wave: 'sawtooth' }, { frequency: 230, duration: 90, at: 60, volume: 0.04, wave: 'sawtooth' }]),
        meteor: () => play('meteor', 160, [{ frequency: 70, duration: 240, volume: 0.17, wave: 'triangle' }]),
        dash: () => play('dash', 150, [{ frequency: 330, duration: 90, volume: 0.07, wave: 'triangle' }, { frequency: 520, duration: 80, at: 40, volume: 0.05, wave: 'triangle' }]),
        chest: () => play('chest', 300, arpeggio([523, 659, 784], 70, 220, 0.14)),
        evolve: () => play('evolve', 500, arpeggio([392, 494, 587, 784, 988, 1175], 90, 300, 0.16)),
        heart: () => play('heart', 200, arpeggio([660, 880], 70, 160, 0.09)),
        win: () => play('win', 500, arpeggio([392, 494, 587, 784, 988], 110, 260, 0.16)),
        lose: () => play('lose', 500, arpeggio([330, 262, 196], 180, 360, 0.13, 'triangle')),
      }
      // The chime when Claude finishes: two soft bells. It has its own switch, apart from the game's sounds.
      const chime = (outcome) => {
        if (!cfg.chime) return
        const notes = outcome === 'success'
          ? [{ frequency: 880, duration: 520, volume: 0.2 }, { frequency: 1318, duration: 760, at: 170, volume: 0.16 }]
          : [{ frequency: 440, duration: 500, volume: 0.18 }, { frequency: 330, duration: 600, at: 180, volume: 0.14 }]
        try { api.sounds.play({ notes }) } catch { /* sounds are optional */ }
      }

      // ---- Watching Claude -----------------------------------------------------------------------------------
      // busy: whether Claude is replying in the chat we watch. since: when this turn began (as far as we know).
      const claude = { busy: false, since: 0, tool: '', lastEvent: 0, quietUntil: 0, surgeAt: 0, gemAt: 0, eliteAt: 0 }
      const nowMs = () => performance.now()
      const watched = (e) => cfg.watchAny || !e.chatId || e.chatId === api.app.chat().id
      const markBusy = () => { if (!claude.busy) { claude.busy = true; claude.since = nowMs() } claude.lastEvent = nowMs() }
      const markIdle = () => { claude.busy = false; claude.tool = '' }

      sub(api.agent.onDidReceive((e) => {
        if (!watched(e)) return
        if (e.type === 'text') markBusy()
        else if (e.type === 'done') {
          markIdle()
          claude.quietUntil = nowMs() + 2000 // busy() may lag a moment behind the event
          onClaudeDone(e.outcome)
        }
      }))
      sub(api.agent.onDidRunTool((t) => {
        if (!watched(t)) return
        if (t.status === 'running') {
          markBusy()
          claude.tool = String(t.name).replace(/^mcp__[^_]+(?:_[^_]+)*__/, '').slice(0, 24) // "mcp__server__tool" becomes "tool"
          // A tool call sends a few extra drifters. Gently: at most one pack every five seconds.
          if (claudeOn() && g.state === 'play' && !isHeld() && nowMs() - claude.surgeAt > 5000) { claude.surgeAt = nowMs(); g.claudeSpawn(toolKind(t.name), 4) }
        } else if (t.status === 'error') {
          // A failed tool sends something worse: an elite, at most one every twenty seconds.
          if (claudeOn() && g.state === 'play' && !isHeld() && nowMs() - claude.eliteAt > 20000) { claude.eliteAt = nowMs(); g.claudeElite() }
        } else if (t.status === 'done') {
          // A finished tool is a small gift: a few gems land near you. At most one shower every two seconds.
          if (cfg.tieIn && g.state === 'play' && !isHeld() && nowMs() - claude.gemAt > 2000) { claude.gemAt = nowMs(); g.sprinkle(3) }
        }
      }))
      // The user sending a message is the real start of a turn, so it gives the true "since".
      sub(api.app.onDidSendMessage((s) => {
        if (!cfg.watchAny && s.chatId !== api.app.chat().id) return
        claude.busy = true; claude.since = nowMs(); claude.lastEvent = nowMs()
      }))
      // The events can be missed (the panel mounted mid-turn), so also ask now and then.
      const poll = setInterval(() => {
        const t = nowMs()
        if (!cfg.watchAny) {
          const b = api.agent.busy()
          if (b && !claude.busy && t > claude.quietUntil) markBusy()
          else if (!b && claude.busy && t - claude.lastEvent > 1500) markIdle()
        } else if (claude.busy && t - claude.lastEvent > 60000) markIdle()
      }, 500)
      disposers.push(() => clearInterval(poll))
      if (api.agent.busy()) markBusy()

      // Claude is waiting on a question, a plan or a permission: stop the night until it is answered.
      sub(api.app.onDidNeedAttention((r) => {
        if (!watched(r) || !cfg.tieIn) return
        if (doneNote) return
        doneNote = { outcome: 'question' }
        notePending = true
        if (g.state === 'play' || g.state === 'levelup' || g.state === 'relic') claudeHold = true
        renderNote()
        sync()
      }))

      function onClaudeDone(outcome) {
        // A long task that ended well drops a chest by your feet (it waits for you through the pause).
        if (claudeOn() && outcome === 'success' && claude.since && nowMs() - claude.since > 60000 && g.state === 'play') g.claudeChest()
        doneNote = { outcome: OUTCOME_TEXT[outcome] ? outcome : 'success' }
        notePending = true
        chime(doneNote.outcome)
        // Stop the game where it is. If a choice is open, the pause starts after it.
        if (g.state === 'play' || g.state === 'levelup' || g.state === 'relic') claudeHold = true
        renderNote()
        sync()
      }

      const renderNote = () => {
        for (const p of noteParts) p.dispose()
        noteParts = []
        noteEl.hidden = !doneNote
        root.classList.toggle('has-note', !!doneNote)
        noteEl.replaceChildren()
        if (!doneNote) return
        const [title, text] = OUTCOME_TEXT[doneNote.outcome]
        const body = h('div', 'hd-note-text')
        body.append(h('b', null, title), h('span', null, claudeHold ? text : 'Back to the chat when you are ready.'))
        const close = api.components.create('tk-icon-button', { icon: ICONS.close, label: 'Dismiss', size: 16, onClick: () => dismissNote() })
        noteParts.push(close)
        noteEl.append(body, close.el)
      }
      const dismissNote = () => { doneNote = null; notePending = false; renderNote() }

      // ---- Run control ----------------------------------------------------------------------------------------
      const focusGame = () => root.focus({ preventScroll: true })
      const m = () => meta.get()
      const selHero = () => (m().heroes.includes(prefs.get().hero) ? prefs.get().hero : 'ember')
      const selHeat = () => clamp(prefs.get().heat | 0, 0, m().heatMax)
      const selCurse = () => (m().wins > 0 && CURSES.some((c) => c.id === prefs.get().curse) ? prefs.get().curse : 'none')

      const rank = (id) => (m().ranks || {})[id] || 0
      const ownedRelics = () => m().relics || START_RELICS
      const keepsakes = () => (m().keepsakes || []).filter((id) => RELICS[id] && ownedRelics().includes(id)).slice(0, rank('keepsake'))
      const startWeapon = () => (rank('armory') && m().weapons.includes(prefs.get().start) ? prefs.get().start : '')
      const runOpts = () => ({
        hero: selHero(), heat: selHeat(), curse: selCurse(), diff: DIFFICULTY[cfg.diff] || DIFFICULTY.hard, mods: modsFromMeta(m()),
        weapons: m().weapons, relics: ownedRelics(), keepsakes: keepsakes(), startWeapon: startWeapon(),
      })

      function startRun() {
        g.reset(runOpts())
        g.hudPadR = 34
        manual = false; claudeHold = false; retired = false; lastResult = null; acc = 0; away = ''
        if (doneNote) dismissNote()
        screen = 'title'
        sync(); focusGame()
      }
      /** Back to the title with a clean, empty arena behind it. */
      function toTitle() {
        g.reset(runOpts())
        g.state = 'title'; g.hudPadR = 34
        manual = false; claudeHold = false; retired = false; away = ''
      }
      function resume() {
        manual = false; claudeHold = false; away = ''
        if (g.state === 'play') g.inv = Math.max(g.inv, 1.4) // a moment to get your bearings
        if (doneNote) dismissNote()
        acc = 0
        sync(); focusGame()
      }
      function togglePause() {
        if (g.state !== 'play') return
        if (isHeld()) resume()
        else { manual = true; away = ''; sync() }
      }
      function endRun() {
        retired = true; manual = false; claudeHold = false
        g.finish(false)
        sync()
      }

      /** The run is over: pay out embers, keep the records, and see what it unlocked. */
      const recordRun = () => {
        const mm = m()
        const isNew = g.score > mm.bestScore
        const patch = {
          embers: mm.embers + g.embers, runs: mm.runs + (g.endlessOn ? 0 : 1), wins: mm.wins + (g.won ? 1 : 0), kills: mm.kills + g.kills,
          bestTime: Math.max(mm.bestTime, Math.round(g.t)), bestScore: Math.max(mm.bestScore, g.score),
        }
        let heatUp = false
        if (g.won && g.heat >= mm.heatMax && mm.heatMax < 3) { patch.heatMax = mm.heatMax + 1; heatUp = true }
        meta.set(patch)
        lastResult = { isNew, embers: g.embers, heatUp, heatName: HEAT_NAMES[Math.min(3, mm.heatMax + 1)] }
      }

      // ---- Screens on top of the game ---------------------------------------------------------------------------
      const button = (cls, text, fn) => { const b = h('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b }
      const bestLine = () => {
        const mm = m()
        if (!mm.runs) return null
        return `Best: ${mm.bestScore} points, ${fmtTime(mm.bestTime)} survived. ${mm.runs} run${mm.runs === 1 ? '' : 's'}, ${mm.wins} won.`
      }
      const embersChip = () => {
        const e = h('span', 'hd-embers')
        e.append(iconSvg(ICONS.ember), document.createTextNode(`${m().embers} embers`))
        return e
      }

      function buildTitle(box) {
        box.append(h('h2', 'hd-title', 'Horde'))
        const mm = m()
        box.append(embersChip())
        const heroes = h('div', 'hd-heroes')
        for (const id of HERO_IDS) {
          const hero = HEROES[id]
          const owned = mm.heroes.includes(id)
          const b = h('button', `hd-hero${selHero() === id ? ' sel' : ''}${owned ? '' : ' locked'}`)
          b.type = 'button'
          const orb = h('div', 'hd-orb'); orb.style.color = hero.color; orb.style.background = hero.color
          b.append(orb, h('b', null, hero.name), h('span', null, owned ? hero.trait : `Unlock: ${hero.cost} embers`))
          b.addEventListener('click', () => {
            if (owned) { prefs.set({ hero: id }); shown = ''; sync() } else { screen = 'forge'; sync() }
          })
          heroes.append(b)
        }
        box.append(heroes)
        const hero = HEROES[selHero()]
        box.append(h('p', 'hd-line', `${hero.name}: ${hero.text}`))
        if (mm.heatMax > 0) {
          const seg = api.components.create('tk-segmented', {
            options: HEAT_NAMES.slice(0, mm.heatMax + 1).map((n, i) => ({ value: String(i), label: n })),
            value: String(selHeat()), label: 'Heat', size: 's',
            onChange: (v) => prefs.set({ heat: Number(v) }),
          })
          screenParts.push(seg)
          box.append(seg.el)
        }
        if (mm.wins > 0) {
          const cs = api.components.create('tk-segmented', {
            options: CURSES.map((c) => ({ value: c.id, label: c.name })),
            value: selCurse(), label: 'Curse', size: 's',
            onChange: (v) => { prefs.set({ curse: v }); shown = ''; sync() },
          })
          screenParts.push(cs)
          box.append(cs.el)
          const cur = CURSES.find((c) => c.id === selCurse())
          if (cur && cur.id !== 'none') box.append(h('p', 'hd-small', cur.text))
        }
        const row = h('div', 'hd-row')
        row.append(button('hd-main', 'Start', startRun), button('hd-quiet', 'Chapel', () => { screen = 'forge'; sync() }))
        box.append(row)
        const best = bestLine()
        if (best) box.append(h('p', 'hd-best', best))
        box.append(h('p', 'hd-small hd-hint', "Hallow's End: hold the churchyard until dawn. Steer with the mouse; your hero fights on its own. Click or press Space to dash, E for your hero's special."))
        box.append(h('p', 'hd-small hd-hint', 'The longer Claude works, the more the dead rise, and the more experience you earn. When Claude finishes, the game pauses and chimes. Win a run to unlock the next Heat.'))
      }

      let forgeTab = 'relics' // relics | weapons | heroes | boons
      let forgeScroll = 0
      function buildForge(box) {
        const mm = m()
        box.append(h('h2', 'hd-h2', 'The Chapel'))
        box.append(embersChip())
        box.append(h('p', 'hd-small', 'Embers are what the night leaves behind. Spend them on new things to find in a run: relics, weapons, heroes and a few ways to begin.'))
        const tabs = api.components.create('tk-segmented', {
          options: [{ value: 'relics', label: 'Relics' }, { value: 'weapons', label: 'Weapons' }, { value: 'heroes', label: 'Heroes' }, { value: 'boons', label: 'Boons' }],
          value: forgeTab, size: 's', onChange: (v) => { forgeTab = v; forgeScroll = 0; shown = ''; sync() },
        })
        screenParts.push(tabs)
        box.append(tabs.el)
        const list = h('div', 'hd-list')
        const item = (icon, name, text, price, canBuy, onBuy, pips) => {
          const b = h('button', 'hd-item'); b.type = 'button'
          const t = h('div', 't'); t.append(h('b', null, name), h('span', null, text))
          if (pips) {
            const p = h('div', 'hd-pips')
            for (let k = 0; k < pips.max; k++) p.append(h('i', k < pips.n ? 'on' : ''))
            t.append(p)
          }
          const p = h('div', typeof price === 'number' ? 'p' : 'p done', typeof price === 'number' ? String(price) : price)
          b.append(iconSvg(icon), t, p)
          b.disabled = !canBuy
          if (canBuy) b.addEventListener('click', onBuy)
          return b
        }
        const redraw = () => { forgeScroll = layer.scrollTop; shown = ''; sync() }

        if (forgeTab === 'relics') {
          const owned = ownedRelics(), keep = keepsakes(), slots = rank('keepsake')
          list.append(h('p', 'hd-small', slots
            ? `Keepsakes (${keep.length} of ${slots}): click an unlocked relic to begin every run holding it.`
            : 'Only unlocked relics turn up in a reliquary. Buy the Keepsake boon to begin runs holding one.'))
          const ids = RELIC_IDS.slice().sort((x, y) => RELICS[x].rarity - RELICS[y].rarity)
          for (const id of ids) {
            const r = RELICS[id], has = owned.includes(id), cost = RELIC_COST[r.rarity]
            const isKeep = keep.includes(id)
            const text = `${RARITY[r.rarity]}: ${r.text}`
            if (!has) {
              list.append(item(r.icon, r.name, text, cost, mm.embers >= cost, () => { meta.set({ embers: mm.embers - cost, relics: [...owned, id] }); redraw() }))
            } else if (slots) {
              const can = isKeep || keep.length < slots
              list.append(item(r.icon, r.name, text, isKeep ? 'Keepsake' : 'Unlocked', can, () => {
                const cur = m().keepsakes || []
                meta.set({ keepsakes: isKeep ? cur.filter((k) => k !== id) : [...cur, id] }); redraw()
              }))
            } else list.append(item(r.icon, r.name, text, 'Unlocked', false, null))
          }
        } else if (forgeTab === 'weapons') {
          const armory = rank('armory')
          if (armory) list.append(h('p', 'hd-small', 'Armory: click an unlocked weapon to start runs with it instead of your hero\'s own.'))
          for (const id of WEAPON_IDS) {
            const w = WEAPONS[id], has = mm.weapons.includes(id)
            if (!has) { list.append(item(w.icon, w.name, w.levels[0], w.cost, mm.embers >= w.cost, () => { meta.set({ embers: mm.embers - w.cost, weapons: [...mm.weapons, id] }); redraw() })); continue }
            if (armory) {
              const sel = prefs.get().start === id
              list.append(item(w.icon, w.name, w.levels[0], sel ? 'Start with' : 'Unlocked', true, () => { prefs.set({ start: sel ? '' : id }); redraw() }))
            } else list.append(item(w.icon, w.name, w.levels[0], 'Unlocked', false, null))
          }
        } else if (forgeTab === 'heroes') {
          for (const id of HERO_IDS) {
            const hero = HEROES[id], has = mm.heroes.includes(id)
            if (id === 'ember') continue
            list.append(item(ICONS.star, hero.name, hero.text, has ? 'Unlocked' : hero.cost, !has && mm.embers >= hero.cost, () => {
              meta.set({ embers: mm.embers - hero.cost, heroes: [...mm.heroes, id] })
              prefs.set({ hero: id }); redraw()
            }))
          }
        } else {
          for (const u of FORGE) {
            const rk = rank(u.id), full = rk >= u.max, cost = forgeCost(u, rk)
            list.append(item(u.icon, u.name, u.text(rk + (full ? 0 : 1)), full ? 'Owned' : cost, !full && mm.embers >= cost, () => {
              meta.set({ embers: mm.embers - cost, ranks: { ...mm.ranks, [u.id]: rk + 1 } }); redraw()
            }, u.max > 1 ? { n: rk, max: u.max } : null))
          }
        }
        box.append(list)
        requestAnimationFrame(() => { layer.scrollTop = forgeScroll })
        box.append(button('hd-quiet', 'Back', () => { screen = 'title'; sync() }))
      }

      function upgradeCard(c, index) {
        const isW = c.k === 'w'
        let name, sub, text, icon, evoLine = ''
        if (c.k === 'heal') { name = 'Recover'; sub = 'Rest'; text = 'Restore 40% of your health.'; icon = ICONS.heal }
        else if (isW) {
          const w = WEAPONS[c.id]
          name = w.name; icon = w.icon
          sub = c.lv === 0 ? 'New weapon' : `Level ${c.lv} to ${c.lv + 1}`
          text = w.levels[Math.min(c.lv, MAX_W - 1)]
        } else if (c.k === 'r') {
          const r = RELICS[c.id]
          name = r.name; icon = r.icon
          text = c.lv ? `${r.stack} You carry ${c.lv}.` : r.text
          sub = RARITY[r.rarity]
        } else {
          const p = PASSIVES[c.id]
          name = p.name; icon = p.icon; text = p.text
          sub = c.lv === 0 ? 'New' : `Level ${c.lv} to ${c.lv + 1}`
        }
        const card = api.components.create('tk-card', { title: name, subtitle: sub, interactive: true, tone: isW || (c.k === 'r' && RELICS[c.id].rarity >= 2) ? 'accent' : 'default', padding: 's', onActivate: () => choose(index) })
        const body = h('div', 'hd-up-body')
        const tx = h('div', 'hd-up-text'); tx.append(h('span', null, text))
        if (evoLine) tx.append(h('em', null, evoLine))
        body.append(iconSvg(icon), tx, h('span', 'hd-up-key', String(index + 1)))
        card.slot('body').append(body)
        screenParts.push(card)
        return card.el
      }

      function buildLayer() {
        for (const p of screenParts) p.dispose()
        screenParts = []
        layer.replaceChildren()
        const box = h('div', 'hd-box')
        const key = shown
        if (key === '') { layer.hidden = true; pauseWrap.style.display = g.state === 'play' ? '' : 'none'; return }
        layer.hidden = false
        layer.classList.toggle('hd-light', g.state === 'title' && screen === 'title')
        pauseWrap.style.display = 'none'

        if (g.state === 'title') {
          if (screen === 'forge') buildForge(box); else buildTitle(box)
        } else if (g.state === 'levelup') {
          box.append(h('h2', 'hd-h2', `Level ${g.level}`))
          const cards = h('div', 'hd-cards')
          g.choices.forEach((c, i) => cards.append(upgradeCard(c, i)))
          box.append(cards)
          const row = h('div', 'hd-row')
          const rr = button('hd-quiet', `Reroll (${g.rerolls})`, () => { if (g.reroll()) { shown = ''; sync() } })
          rr.disabled = g.rerolls <= 0
          row.append(rr, button('hd-quiet', 'Skip, heal a little', () => { if (g.skip()) { acc = 0; sync(); focusGame() } }))
          box.append(row)
          box.append(h('p', 'hd-small hd-hint', 'Keys: 1 to 6 to choose, R to reroll.'))
          readyAt = nowMs() + 350
        } else if (g.state === 'relic') {
          box.append(h('h2', 'hd-title hd-gold', 'Reliquary'))
          box.append(h('p', 'hd-small', 'Choose one relic to carry. Copies of the same relic stack.'))
          const cards = h('div', 'hd-cards')
          g.choices.forEach((c, i) => cards.append(upgradeCard(c, i)))
          box.append(cards)
          const row = h('div', 'hd-row')
          const rr = button('hd-quiet', `Reroll (${g.rerolls})`, () => { if (g.reroll()) { shown = ''; sync() } })
          rr.disabled = g.rerolls <= 0
          row.append(rr)
          box.append(row)
          box.append(h('p', 'hd-small hd-hint', 'Keys: 1 to 6 to choose, R to reroll.'))
          readyAt = nowMs() + 450
        } else if (g.state === 'over') {
          box.append(h('h2', g.won ? 'hd-title hd-gold' : 'hd-h2', g.won ? 'Dawn breaks' : retired ? 'Run ended' : 'The night took you'))
          const stats = h('div', 'hd-stats')
          for (const [label, value] of [['Time', fmtTime(g.t)], ['Banished', String(g.kills)], ['Level', String(g.level)], ['Score', String(g.score)]]) {
            const kpi = api.components.create('tk-kpi', { label, value, align: 'center' })
            screenParts.push(kpi)
            stats.append(kpi.el)
          }
          box.append(stats)
          if (lastResult) {
            const e = h('span', 'hd-embers'); e.append(iconSvg(ICONS.ember), document.createTextNode(`+${lastResult.embers} embers`))
            box.append(e)
            if (lastResult.isNew) {
              const chip = api.components.create('tk-chip', { label: 'New best run', tone: 'ok' })
              screenParts.push(chip)
              box.append(chip.el)
            }
            if (lastResult.heatUp) box.append(h('p', 'hd-best', `${lastResult.heatName} heat unlocked. Harder, and it pays more.`))
          }
          const built = [
            ...g.wOrder.map((id) => `${WEAPONS[id].name} ${g.wl[id]}`),
            ...g.pOrder.map((id) => `${PASSIVES[id].name} ${g.pl[id]}`),
            ...g.rOrder.map((id) => `${RELICS[id].name}${g.rl[id] > 1 ? ' x' + g.rl[id] : ''}`),
          ].join(' · ')
          if (built) box.append(h('p', 'hd-small', `Build: ${built}`))
          const row = h('div', 'hd-row')
          if (g.won && !g.endlessOn) row.append(button('hd-main', 'Keep going (endless)', () => { if (g.goEndless()) { shown = ''; acc = 0; sync(); focusGame() } }))
          row.append(button(g.won && !g.endlessOn ? 'hd-quiet' : 'hd-main', 'Play again', startRun), button('hd-quiet', 'Chapel', () => { toTitle(); screen = 'forge'; sync() }))
          box.append(row)
        } else {
          box.append(h('h2', 'hd-h2', 'Paused'))
          let line = 'The night waits. Move the mouse to steer when you carry on.'
          if (claudeHold) line = 'Claude is done. Go and look at the chat; the night will wait.'
          else if (away === 'pointer') line = 'The mouse left the panel, so the game paused. You get a moment of safety when you resume.'
          box.append(h('p', 'hd-line', line))
          const carried = [
            ...g.wOrder.map((id) => `${WEAPONS[id].name} ${g.wl[id]}/${MAX_W}`),
            ...g.pOrder.map((id) => `${PASSIVES[id].name} ${g.pl[id]}`),
            ...g.rOrder.map((id) => `${RELICS[id].name}${g.rl[id] > 1 ? ' x' + g.rl[id] : ''}`),
          ].join(' � ')
          if (carried) box.append(h('p', 'hd-small', `Build: ${carried}`))
          box.append(h('p', 'hd-small', `${fmtTime(g.t)} survived � ${g.kills} banished � level ${g.level}`))
          const row = h('div', 'hd-row')
          const main = button('hd-main', 'Resume', resume)
          row.append(main, button('hd-quiet', 'End run', endRun))
          box.append(row)
          queueMicrotask(() => main.isConnected && main.focus({ preventScroll: true }))
        }
        layer.append(box)
      }

      function choose(i) {
        if (nowMs() < readyAt) return // a click a moment after the cards appear is an accident
        if (g.pick(i)) { acc = 0; sync(); focusGame() }
      }

      /** Decide which screen should be showing, and rebuild it only when that changes. */
      function sync() {
        let key = ''
        if (g.state === 'title') key = `title-${screen}-${selHero()}-${selHeat()}-${selCurse()}-${m().embers}-${m().heatMax}`
        else if (g.state === 'levelup') key = `up${g.level}-${g.rerolls}-${g.choices.map((c) => c.id).join()}`
        else if (g.state === 'relic') key = `rel${g.t.toFixed(2)}-${g.rerolls}-${g.choices.map((c) => c.id).join()}`
        else if (g.state === 'over') key = `over${g.won ? 1 : 0}${retired ? 1 : 0}${Math.round(g.t * 10)}-${screen}`
        else if (isHeld()) key = claudeHold ? 'pause-c' : `pause-${away}`
        if (key.startsWith('over') && !key.endsWith('forge') && shown !== key && !shown.startsWith('over')) {
          recordRun()
          // The run is over, so there is nothing left to hold paused.
          if (claudeHold || manual) { claudeHold = false; manual = false; renderNote() }
        }
        if (key === shown) return
        shown = key
        buildLayer()
      }

      // ---- Input ----------------------------------------------------------------------------------------------------
      const keys = new Set()
      const steerKeys = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r', arrowup: 'u', w: 'u', arrowdown: 'd', s: 'd' }
      const applyKeys = () => {
        g.kx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0)
        g.ky = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0)
      }
      on(root, 'keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return
        const k = e.key.toLowerCase()
        const onButton = e.target instanceof Element && e.target.closest('button, [role="button"], [tabindex="0"]:not(.hd)')
        if ((g.state === 'levelup' || g.state === 'relic') && (k.length === 1 && k >= '1' && k <= '6')) { choose(Number(k) - 1); e.preventDefault(); return }
        if ((g.state === 'levelup' || g.state === 'relic') && k === 'r') { if (g.reroll()) { shown = ''; sync() } e.preventDefault(); return }
        if (g.state === 'play' && k in steerKeys) { keys.add(steerKeys[k]); applyKeys(); e.preventDefault(); return }
        if (onButton && (k === ' ' || k === 'enter')) return // let the focused button take it
        if (g.state === 'play' && k === 'e') { if (!isHeld()) g.special(); e.preventDefault(); return }
        if (g.state === 'play' && k === ' ') { if (!isHeld()) g.dash(); e.preventDefault(); return }
        if (k === 'p' || k === 'escape') { if (g.state === 'play') togglePause(); e.preventDefault(); return }
        if ((k === ' ' || k === 'enter') && g.state === 'title' && screen === 'title') { startRun(); e.preventDefault() }
        else if ((k === ' ' || k === 'enter') && g.state === 'over') { startRun(); e.preventDefault() }
      })
      on(root, 'keyup', (e) => { const k = steerKeys[e.key.toLowerCase()]; if (k) { keys.delete(k); applyKeys() } })
      on(root, 'blur', () => { keys.clear(); applyKeys() })

      const aim = (e) => { const r = canvas.getBoundingClientRect(); g.aimAt(e.clientX - r.left, e.clientY - r.top); clearTimeout(leaveTimer) }
      on(canvas, 'pointermove', aim)
      on(canvas, 'pointerdown', (e) => { aim(e); focusGame(); if (e.pointerType !== 'mouse') canvas.setPointerCapture(e.pointerId); if (g.state === 'play' && !isHeld()) g.dash() })
      on(canvas, 'pointerup', (e) => { if (e.pointerType !== 'mouse') g.aimAt(null) })
      on(canvas, 'pointercancel', () => g.aimAt(null))
      // Leaving the panel: the hero stops at once, and if you stay away for a moment the game pauses itself,
      // because walking off to read the chat should never get you killed.
      on(canvas, 'pointerleave', () => {
        g.aimAt(null)
        clearTimeout(leaveTimer)
        if (!cfg.autoPause) return
        leaveTimer = setTimeout(() => {
          if (g.state === 'play' && !isHeld() && !g.hasTarget && !g.kx && !g.ky && g.t > 1) { manual = true; away = 'pointer'; sync() }
        }, 900)
      })
      disposers.push(() => clearTimeout(leaveTimer))

      // ---- Size -----------------------------------------------------------------------------------------------------
      const measure = () => {
        const r = root.getBoundingClientRect()
        const w = Math.floor(r.width), hgt = Math.floor(r.height)
        if (w < 20 || hgt < 20) return // a hidden panel has no size: keep what was there
        // Pixel budget: a big panel on a sharp screen would otherwise be millions of pixels to repaint 60 times a second.
        const budget = Math.sqrt(1.6e6 / (w * hgt))
        dpr = Math.max(0.75, Math.min(window.devicePixelRatio || 1, budget, [2, 2, 1, 0.75][quality]))
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(hgt * dpr)
        g.setView(w, hgt)
        R.resize(canvas, w, hgt, dpr)
        readTheme()
        R.draw(c2d, g, performance.now() / 1000)
      }
      const observer = new ResizeObserver(measure)
      observer.observe(root)

      // ---- The loop ------------------------------------------------------------------------------------------------
      const feedClaude = () => {
        const work = claude.busy ? (nowMs() - claude.since) / 1000 : 0
        g.cl.busy = claude.busy; g.cl.work = work; g.cl.tool = claude.busy ? claude.tool : ''
        // Busy for 100 seconds is the full horde; idle lets it thin out. With the tie-in off, a steady middle.
        // During the grace period at the start of a run Claude has no effect, same as with the setting off.
        const live = claudeOn()
        g.claudeLive = live
        g.claudeTarget = live ? (claude.busy ? clamp(work / 100, 0, 1) * cfg.strength : 0) : 0.3
      }

      const drain = () => {
        for (let i = 0; i < g.evN; i++) {
          switch (g.ev[i]) {
            case EV.SHOOT: sound.shoot(); break
            case EV.KILL: sound.kill(); break
            case EV.CRIT: sound.crit(); break
            case EV.GEM: sound.gem(); break
            case EV.HURT: sound.hurt(); break
            case EV.LEVEL: sound.level(); break
            case EV.WAVE: sound.wave(); break
            case EV.ELITE: sound.elite(); break
            case EV.BOSS: sound.boss(); break
            case EV.PULSE: sound.pulse(); break
            case EV.ARC: sound.arc(); break
            case EV.METEOR: sound.meteor(); break
            case EV.SPLASH: sound.splash(); break
            case EV.CROW: sound.crow(); break
            case EV.DASH: sound.dash(); break
            case EV.CHEST: sound.chest(); break
            case EV.EVOLVE: sound.evolve(); break
            case EV.HEART: sound.heart(); break
            case EV.WIN: sound.win(); break
            case EV.LOSE: sound.lose(); break
            default: break
          }
        }
        g.evN = 0
      }

      const frame = (ts) => {
        raf = requestAnimationFrame(frame)
        const now = ts / 1000
        const raw = now - last
        let dt = raw
        last = now
        if (g.state === "play" && !isHeld() && raw > 0 && raw < 0.5) {
          slowAvg = slowAvg * 0.97 + raw * 0.03
          if (slowAvg > 0.021 && quality < 3 && ++slowFrames > 90) { quality++; slowFrames = 0; slowAvg = 1 / 60; readCfg(); if (quality >= 2) measure() }
          else if (slowAvg <= 0.021) slowFrames = 0
        }
        if (dt > 0.1) dt = 0.1
        else if (dt < 0) dt = 0
        g.reduced = reduced
        feedClaude()
        if (g.state === 'play' && !isHeld()) {
          // A fixed timestep: the game always advances in 1/60 s slices, however fast the screen refreshes.
          acc += dt
          let n = 0
          while (acc >= STEP && n < 6 && g.state === 'play') { g.step(STEP); acc -= STEP; n++ }
          if (n === 6) acc = 0
        } else acc = 0
        drain()
        sync()
        R.draw(c2d, g, now)
      }
      const start = () => { if (!raf) { last = performance.now() / 1000; raf = requestAnimationFrame(frame) } }
      const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = 0 } }

      // Hidden panel or hidden window: stop the loop, and if a run was going, hold it paused.
      const setVisible = (v) => {
        visible = v
        if (!v) {
          stop()
          if (g.state === 'play') { manual = true; away = 'hidden' }
          keys.clear(); applyKeys(); g.aimAt(null)
        } else { measure(); sync(); start() }
      }
      if (ctx && ctx.onDidChangeVisibility) sub(ctx.onDidChangeVisibility((v) => setVisible(v && !document.hidden)))
      on(document, 'visibilitychange', () => setVisible(!document.hidden && (ctx ? ctx.visible : true)))
      sub(api.app.onDidChangeReducedMotion((r) => { reduced = r }))

      measure()
      sync()
      if (visible) start()

      return () => {
        stop()
        observer.disconnect()
        for (const fn of disposers) { try { fn() } catch { /* already gone */ } }
        for (const p of screenParts) p.dispose()
        for (const p of noteParts) p.dispose()
        pauseBtn.dispose()
        notePending = false
        root.remove()
      }
    },
  })

  api.commands.register({
    id: 'open',
    title: 'Horde: open the game',
    run: () => api.layout.show('horde.panel'),
  })
}
