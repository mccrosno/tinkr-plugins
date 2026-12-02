// Claw'd, a pet that lives in Tinkr's panes, mostly around the message box. This file
// decides what Claw'd is doing and where; world.js is the physics and art.js draws it.

import { drawBarrier, drawClawd, drawDoor, drawGlow, drawLadder, drawPortal, MOODS } from './art.js'
import {
  canChute, covers, diveFrom, diveThrough, glowPath, DOOR_SECONDS, doorFrame, FLING_WINDOW, floorOf, holdArea, jumpTo, ledgeInTheWay, neighbours, reachable, route, stacked, stepBody, throughWalls, thrownAs, throwSpeed, wayDown, waysFrom,
} from './world.js'
import { drawEgg, paneEgg, paneEggDue, themeEgg, themeEggDue } from './eggs.js'
/** Seconds for a ladder to rise, and to fade once climbed. */
const LADDER_RAISE = 0.6
const LADDER_FADE = 0.5
/** Seconds for the hop that takes Claw'd down through a divider. */
const DROP_HOP = 0.5

const SIZES = { small: 3, medium: 4, large: 5 }
/** Room Claw'd keeps from the ends of a ledge (units). Half the width of the feet. */
const MARGIN = 6
/** Tools often finish in a blink, so an outfit stays on at least this long (seconds). */
const TOOL_HOLD = 1.8
const TYPING_HOLD = 2.5
const PET_HOLD = 2.5
/** Claude working this long makes Claw'd sweat (seconds). */
const TIRED_AFTER = 120
/** Landing faster than this leaves Claw'd dazed (pixels a second). */
const HARD_LANDING = 1000
/** How often an idle decision is "go and see another pane". */
const VISIT_CHANCE = 0.12
/** On an idle decision: how often to put up a ladder to something out of jumping
 * reach, or to parachute off one. */
const LADDER_CHANCE = 0.3
const LEAP_CHANCE = 0.2
/** Higher than this above Claw'd, a jump won't do it (pixels). */
const JUMP_HEIGHT = 200
/** Coming down further than this, Claw'd parachutes instead of leaping (pixels). */
const HOP_DOWN = 130
const PORTAL_SECONDS = 0.8
/** How far past a wall a push is followed, to tell which pane it's heading for (pixels). */
const MAX_PUSH = 60
const REACTIONS = { success: ['celebrating', 4], error: ['oops', 5], aborted: ['stopped', 2.5] }

/** Which outfit goes with a tool name. */
function moodForTool(tool = '') {
  if (/screenshot/i.test(tool)) return 'photo'
  if (/^(Bash|PowerShell|Monitor|TaskStop)/.test(tool)) return 'terminal'
  if (/^(Edit|Write|NotebookEdit|MultiEdit|TodoWrite)/.test(tool)) return 'writing'
  if (/^(Grep|Glob|LS|ToolSearch|LSP)/.test(tool)) return 'searching'
  if (/^Web(Search|Fetch)/.test(tool)) return 'browsing'
  if (/^(Agent|Task|SendMessage)/.test(tool)) return 'delegating'
  if (/^Read|_(read|get|list|inspect)|__(read|get|list|inspect)/i.test(tool)) return 'reading'
  if (/search|query|find/i.test(tool)) return 'searching'
  return 'building'
}

/** @param {import('../tinkr-api').TinkrApi} api */
export function activate(api) {
  // Over the whole window, so Claw'd can be in any pane.
  const overlay = api.ui.overlay()

  // What has happened, as times on `now`'s clock.
  let now = 0
  let lastBusy = 0
  let typingUntil = 0
  let pettedUntil = 0
  let squashUntil = 0
  let dazedUntil = 0
  let winceUntil = 0
  let workingSince = null
  let reaction = null // { mood, until }
  let lastTool = null // { mood, until }

  // Where Claw'd is.
  /** Everything there is to stand on, in the overlay's coordinates. */
  let platforms = []
  let composer = null
  let covered = false
  /** The panes on screen, { id, x, y, width, height }; `id` is the card's element. */
  let panes = []
  let chatPane = null
  /** On the way to the next pane, by door, ladder or parachute: see `visit`. */
  let trip = null
  /** The pane Claw'd was sent to, until they get there (its card's element), or null. */
  let errand = null
  /** When the parachute came out, or null. */
  let chuteSince = null
  let portals = []
  /** The divider pushing back on Claw'd right now, or null. */
  let barrier = null
  /** The pane Claw'd is in: its card's element. */
  let homePane = null
  /** Claw'd's feet; null until the message box is first seen. See world.js. */
  let body = null
  let dir = 1
  let walking = false
  let mood = 'idle'
  let moodSince = 0
  /** While idle: where Claw'd is off to ({ x, key }), and when to decide again. */
  let goal = null
  let decideAt = 2
  /** While the mouse has hold of Claw'd. */
  let drag = null
  let input = null

  const unit = () => SIZES[api.settings.get('size')] ?? SIZES.medium
  /** May Claw'd climb around in this part of Tinkr? `where` is 'chat' or 'panels'. */
  const climbs = (where) => ['everywhere', where].includes(api.settings.get('climbing'))
  const climbsIn = (pane) => climbs(pane === chatPane ? 'chat' : 'panels')

  // ---- Petting and throwing ----

  // An invisible button over Claw'd: click to pet, drag to pick up and throw.
  const hit = document.createElement('div')
  hit.className = 'clawd-hit'
  hit.addEventListener('mousedown', (e) => e.preventDefault()) // keep focus in the message box

  const inOverlay = (e) => {
    const box = overlay.el.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  hit.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !body) return
    hit.setPointerCapture(e.pointerId)
    // Taken out of a doorway or off a ladder: whatever is underneath decides.
    if (trip) body.on = null
    trip = null
    Object.assign(body, { chute: false, open: false, fell: 0, dive: null })
    const at = inOverlay(e)
    drag = { start: at, at, samples: [{ ...at, time: e.timeStamp }], dx: body.x - at.x, dy: body.y - at.y, moved: false, hold: null }
    lastBusy = now
  })
  hit.addEventListener('pointermove', (e) => {
    if (!drag) return
    const at = inOverlay(e)
    if (!drag.moved && Math.hypot(at.x - drag.start.x, at.y - drag.start.y) < 5) return
    const first = !drag.moved
    drag.moved = true
    // Being picked up ends wherever Claw'd was going.
    errand = null
    drag.at = at
    lastBusy = now
    const want = { x: at.x + drag.dx, y: at.y + drag.dy }
    if (drag.hold) {
      // The pointer is held at the dividers, so this only follows it. Getting through
      // is decided by what the mouse tried to do: see `pushed`.
      drag.over = { x: 0, y: 0 }
      const place = keepIn(want, { x: 0, y: 0 }, Infinity)
      Object.assign(body, { x: place.x, y: place.y, on: null, vx: 0, vy: 0 })
      return
    }
    // Remember where the hand has just been, to know how hard it flings.
    const speed = handSpeed({ ...at, time: e.timeStamp })
    const place = keepIn(want, speed, api.settings.get('portalSpeed'))
    Object.assign(body, { x: place.x, y: place.y, on: null, vx: 0, vy: 0 })
    showBarrier(place.blocked)
    // Once, as the drag starts: if it's refused or lost, carry on without.
    if (first) takeHold()
  })

  /** Add where the hand is now, and give its speed ({ x, y }, pixels a second). */
  function handSpeed(sample) {
    drag.samples.push(sample)
    // Keep one sample older than the window to measure from.
    while (drag.samples.length > 1 && sample.time - drag.samples[1].time >= FLING_WINDOW) drag.samples.shift()
    const from = drag.samples[0]
    const seconds = Math.max(0.016, (sample.time - from.time) / 1000)
    return { x: (sample.x - from.x) / seconds, y: (sample.y - from.y) / seconds }
  }

  function showBarrier(blocked) {
    barrier = blocked
    // Says why Claw'd isn't going any further.
    hit.style.cursor = barrier ? 'not-allowed' : ''
  }

  /** The room Claw'd takes, as `throughWalls` and `holdArea` want it. */
  const room = () => ({ half: 7 * unit(), tall: 10 * unit() })

  /**
   * Hold the real pointer inside Claw'd's pane, where Tinkr can: it needs Tinkr 0.6.0,
   * the "pointer" permission and Windows. Without it the pointer carries on alone.
   */
  function takeHold() {
    if (!api.pointer?.available()) return
    const pane = panes.find((p) => p.id === homePane)
    if (!pane) return
    const hold = overlay.confinePointer(holdArea(pane, drag, room()))
    if (!hold) return
    const held = drag
    Object.assign(held, {
      hold,
      // How far past the pointer the mouse has pushed.
      over: { x: 0, y: 0 },
      // Where the hand would be if nothing stopped it, for measuring speed.
      hand: { ...held.at },
    })
    hold.onPush((push) => drag === held && held.hold === hold && pushed(push))
    hold.onRelease((reason) => {
      // Letting go of the button ends the drag itself; keep what's needed for the throw.
      if (reason === 'buttonUp' || drag !== held) return
      // Escape, a card for you, and so on: carry on as without a hold.
      held.hold = null
      held.hand = null
      held.samples = [{ ...held.at, time: performance.now() }]
    })
  }

  /** The mouse tried to move by (dx, dy), whether or not the pointer could. */
  function pushed({ dx, dy, time }) {
    drag.hand = { x: drag.hand.x + dx, y: drag.hand.y + dy }
    const speed = handSpeed({ ...drag.hand, time })
    const limit = (v) => Math.max(-MAX_PUSH, Math.min(v, MAX_PUSH))
    drag.over = { x: limit(drag.over.x + dx), y: limit(drag.over.y + dy) }
    const want = { x: drag.at.x + drag.over.x + drag.dx, y: drag.at.y + drag.over.y + drag.dy }
    const from = homePane
    const place = keepIn(want, speed, api.settings.get('portalSpeed'))
    showBarrier(place.blocked)
    if (homePane === from) return
    // Through! Claw'd goes, and the pointer with them.
    Object.assign(body, { x: place.x, y: place.y })
    const pane = panes.find((p) => p.id === homePane)
    if (!pane || !drag.hold.set(holdArea(pane, drag, room()))) {
      drag.hold.release()
      return
    }
    drag.at = { x: place.x - drag.dx, y: place.y - drag.dy }
    drag.over = { x: 0, y: 0 }
    drag.hold.moveTo(drag.at)
  }

  /** Apply the dividers to a move to `want`, opening a portal on getting through one. */
  function keepIn(want, speed, needed) {
    const home = panes.find((p) => p.id === homePane)
    if (!home) {
      homePane = paneAt(want.x, want.y - 6 * unit())
      return { ...want, blocked: null }
    }
    const result = throughWalls(want, speed, home, panes, needed, room())
    homePane = result.pane.id
    if (result.crossed && !api.app.reducedMotion()) portals.push({ ...result.crossed, born: now })
    return result
  }
  const letGo = (e) => {
    if (!drag) return
    if (!drag.moved) pettedUntil = now + PET_HOLD
    else {
      // After a hold, the hand's own path says how hard it was flung, not the pointer's.
      const end = drag.hand ?? inOverlay(e)
      const { vx, vy } = throwSpeed(drag.samples, { x: end.x, y: end.y, time: e.timeStamp })
      // Flung hard downwards with a pane underneath: straight for the divider.
      const home = panes.find((p) => p.id === homePane)
      const dive = api.app.reducedMotion() ? null : diveFrom(home, panes, vy, thrownAs(api.settings.get('portalSpeed')))
      Object.assign(body, { vx, vy, thrown: true, dive, chute: !dive && canChute(vx, vy), open: false })
    }
    drag.hold?.release()
    drag = null
    showBarrier(null)
    goal = null
    decideAt = now + 3
    lastBusy = now
  }
  hit.addEventListener('pointerup', letGo)
  hit.addEventListener('pointercancel', letGo)
  overlay.el.append(hit)

  api.styles.add(`
    .clawd-hit { position: absolute; left: 0; top: 0; pointer-events: auto; cursor: grab; touch-action: none; }
    .clawd-hit:active { cursor: grabbing; }
    .clawd-wardrobe { box-sizing: border-box; width: 100%; height: 100%; overflow: auto; padding: 12px;
      display: grid; align-content: start; gap: 10px;
      grid-template-columns: repeat(auto-fill, minmax(min(170px, 100%), 1fr)); }
    .clawd-card { margin: 0; padding: 8px; text-align: center; border-radius: 10px;
      background: var(--tk-surface-2); border: 1px solid var(--tk-border); color: var(--tk-text); }
    .clawd-card canvas { display: block; margin: 0 auto 6px; max-width: 100%; }
  `)

  // ---- Looking around ----

  // Other plugins can add things above the message box (a stats strip, say). This hidden
  // element finds that area, so Claw'd can look for what's drawn in it. It relies on how
  // Tinkr nests those additions; if that changes, Claw'd just won't see them.
  let shelf = null
  api.ui.mount('chat.aboveComposer', (el) => {
    el.style.display = 'none'
    shelf = el.closest('[data-tk-slot]')?.parentElement ?? null
    return () => (shelf = null)
  })

  /** Does this element draw something you could stand on (a fill or a top edge)? */
  function painted(el) {
    const style = getComputedStyle(el)
    // A fill so faint it can't be seen would make an invisible perch.
    const clear = (color) => {
      if (color === 'transparent') return true
      const alpha = color.match(/(?:\/|rgba\([^,]+,[^,]+,[^,]+,)\s*([\d.]+)\s*\)$/)
      return alpha !== null && Number(alpha[1]) < 0.1
    }
    return !clear(style.backgroundColor) || (parseFloat(style.borderTopWidth) > 0 && !clear(style.borderTopColor))
  }

  /** The outermost visible things inside `el`; invisible wrappers are looked through. */
  function solidThings(el, found = [], depth = 0) {
    for (const child of el.children) {
      if (painted(child)) found.push(child)
      else if (depth < 4) solidThings(child, found, depth + 1)
    }
    return found
  }

  // Things to stand on inside the other panels. Finding them means asking how each element
  // looks, so it's done at most once a second and gives up after a fixed number.
  const MAX_LOOKED_AT = 700
  const MAX_LEDGES = 20
  let found = [] // { el, pane }
  let foundAt = -Infinity

  function findLedges() {
    foundAt = now
    found = []
    let budget = MAX_LOOKED_AT
    const u = unit()
    for (const panel of api.ui.findAll('panel')) {
      if (panel.dataset.tkPanel === 'chat') continue
      const pane = panes.find((p) => p.id.contains(panel))
      if (!pane || !overlay.rect(panel)) continue
      const top = panel.getBoundingClientRect().top
      let count = 0
      const look = (el, depth) => {
        for (const child of el.children) {
          if (count >= MAX_LEDGES || budget-- <= 0) return
          const box = child.getBoundingClientRect()
          // Not drawn at all, or far out of view.
          if (box.bottom < pane.y || box.top > pane.y + pane.height) continue
          // A ledge is wide enough to stand on, has room above, and isn't the whole panel.
          const fits = box.width >= 10 * u && box.height >= 8 && box.height < pane.height * 0.7 && box.top >= top + 8 * u
          if (fits && painted(child) && getComputedStyle(child).visibility !== 'hidden') {
            found.push({ el: child, pane: pane.id })
            count++
          } else if (depth < 7) look(child, depth + 1)
        }
      }
      look(panel, 0)
    }
  }

  function addPanelLedges(add) {
    if (!climbs('panels')) return
    if (now - foundAt >= 1) findLedges()
    for (const { el, pane } of found) {
      if (!el.isConnected) continue
      const box = overlay.rect(el)
      // Scrolled partly out of view, its visible top isn't a real edge.
      const offset = overlay.el.getBoundingClientRect().top
      if (box && Math.abs(el.getBoundingClientRect().top - offset - box.y) < 2) add(el, box, { pane })
    }
  }

  /** The corner rounding of the ledge underfoot, looked up once per ledge. */
  let rounded = { key: null, radius: 0 }

  /** Light up the edge Claw'd stands on, where it might not be easy to see. */
  function glowUnderfoot(ctx) {
    const ledge = !trip && !drag?.moved && platforms.find((p) => p.key === body.on)
    // Floors and the things around the message box (`step`) are plain enough already.
    if (!ledge || ledge.step || ledge.key === 'bottom') return
    if (rounded.key !== ledge.key) {
      let radius = 0
      let height = 0
      if (ledge.key instanceof Element) {
        height = ledge.key.getBoundingClientRect().height
        // A pill's radius is given as something huge: it can't be more than half its height.
        radius = Math.min(parseFloat(getComputedStyle(ledge.key).borderTopLeftRadius) || 0, height / 2)
      }
      rounded = { key: ledge.key, radius, height }
    }
    const pane = panes.find((p) => p.id === ledge.pane)
    drawGlow(ctx, glowPath(body.x, ledge, pane, rounded.radius, 22 * unit(), rounded.height), api.themes.token('accent'))
  }

  function survey() {
    composer = overlay.rect('chat.composer')
    // Stay out of the way of the "/" list.
    covered = !!overlay.rect('chat.slashMenu')
    platforms = []

    const headroom = 12 * unit()
    panes = api.ui
      .findAll('card')
      .map((el) => ({ id: el, ...overlay.rect(el) }))
      .filter((p) => p.width >= 24 * unit() && p.height >= 20 * unit())
    const chat = overlay.rect('chat')
    chatPane = (chat && paneAt(chat.x + chat.width / 2, chat.y + chat.height / 2)) ?? null

    // `step` marks what Claw'd hops onto by itself when it's in the way.
    const add = (key, box, { minY = headroom, step = false, pane = chatPane } = {}) => {
      if (box && box.width >= 8 * unit() && box.y >= minY) {
        platforms.push({ key, x: box.x, y: box.y, width: box.width, step, pane })
      }
    }
    // Every pane has a floor. The chat's is below the message box: a place to get out of.
    for (const pane of panes) {
      const low = pane.id === chatPane && !!composer
      platforms.push({ key: pane.id, x: pane.x, y: pane.y + pane.height - 3, width: pane.width, step: true, solid: true, low, pane: pane.id })
    }
    // The bottom of the window catches anything that misses every pane.
    platforms.push({ key: 'bottom', x: 0, y: overlay.height - 2, width: overlay.width, low: true, pane: null })
    add('composer', composer, { minY: 0, step: true })
    if (shelf?.isConnected) for (const el of solidThings(shelf)) add(el, overlay.rect(el), { step: true })
    for (const part of ['chat.changes', 'chat.queue']) for (const el of api.ui.findAll(part)) add(el, overlay.rect(el))
    addPanelLedges(add)

    const messages = overlay.rect('chat.messages')
    if (messages && climbs('chat')) {
      // A message scrolled half out of view has no real top edge: leave room above.
      for (const part of ['chat.bubble', 'chat.artifact']) {
        for (const el of api.ui.findAll(part)) add(el, overlay.rect(el), { minY: messages.y + headroom })
      }
    }
  }

  /** The pane a point is in, or null (between panes, or on the title bar). */
  function paneAt(x, y) {
    const pane = panes.find((p) => x >= p.x && x <= p.x + p.width && y >= p.y && y <= p.y + p.height)
    return pane?.id ?? null
  }

  /** A command that failed makes Claw'd wince. Old failures in the chat don't count. */
  // Counted rather than remembered one by one: Tinkr may redraw an old row as a new element.
  let errorCount = null
  function noticeErrors() {
    const count = ['chat.tool', 'chat.toolGroup']
      .flatMap((part) => api.ui.findAll(part))
      .filter((el) => el.matches('[data-tk-state~="error"]')).length
    if (errorCount !== null && count > errorCount && api.app.activity().kind !== 'idle') winceUntil = now + 2.5
    errorCount = count
  }

  overlay.onDidChange(() => {
    survey()
    noticeErrors()
  })
  api.settings.onDidChange(survey)

  api.ui.watch('chat.input', (el) => {
    input = el
    const onInput = () => {
      typingUntil = now + TYPING_HOLD
      lastBusy = now
      reaction = null
    }
    el.addEventListener('input', onInput)
    return () => {
      el.removeEventListener('input', onInput)
      if (input === el) input = null
    }
  })

  /** Roughly where the text cursor is across the chat, so Claw'd can watch you type. */
  const ruler = document.createElement('canvas').getContext('2d')
  function caretX() {
    const box = input && overlay.rect(input)
    if (!box) return null
    if (typeof input.value !== 'string') return box.x + box.width / 2
    const line = input.value.slice(0, input.selectionStart ?? input.value.length).split('\n').pop()
    ruler.font = getComputedStyle(input).font
    return box.x + (ruler.measureText(line).width % box.width)
  }

  // ---- What's happening ----

  api.app.onDidChangeActivity(({ kind, tool }) => {
    lastBusy = now
    if (kind === 'idle') return
    reaction = null
    if (kind === 'tool') lastTool = { mood: moodForTool(tool), until: now + TOOL_HOLD }
  })

  api.app.onDidFinishTurn(({ outcome }) => {
    const [name, seconds] = REACTIONS[outcome] ?? REACTIONS.success
    reaction = { mood: name, until: now + seconds }
    lastTool = null
    lastBusy = now
  })

  /** The most important thing going on wins. */
  /** The easter egg showing now (see eggs.js), looked at once a second. */
  let egg = null
  let eggPane = null
  let arrived = 0
  let eggChecked = 0

  function lookForEgg() {
    if (now - eggChecked < 1) return
    eggChecked = now
    egg = null
    if (!api.settings.get('eggs') || trip || errand || !body || body.on === null) return
    if (homePane !== eggPane) [eggPane, arrived] = [homePane, now]
    const panel = homePane?.dataset?.tkPanel
    // Only these two need the words on screen.
    const reads = panel === 'weather.panel' || panel === 'flight-deck.deck'
    const here = paneEgg(panel, reads ? overlay.textRects(homePane).map((box) => box.text) : [])
    if (here) egg = paneEggDue(now - arrived) ? here : null
    else if (themeEggDue(now)) egg = themeEgg(api.themes.current())
  }

  /** Is Claw'd standing in a pane belonging to the Infernal game? */
  function inInfernal() {
    // A pane's id is its card element, which says which panel is in front.
    return !trip && !!body && body.on !== null && !!homePane?.dataset?.tkPanel?.startsWith('infernal.')
  }

  function currentMood() {
    const { kind, tool } = api.app.activity()
    if (drag?.moved) return 'held'
    if (now < dazedUntil) return 'stopped'
    if (kind === 'waiting') return 'waiting'
    // Standing in an Infernal pane beats everything but you: typing still calls Claw'd home.
    if (now >= typingUntil && api.settings.get('eggs') && inInfernal()) return 'hunting'
    if (kind !== 'idle' && now < winceUntil) return 'oops'
    if (kind === 'tool') return moodForTool(tool)
    if (kind === 'thinking' || kind === 'replying') {
      return lastTool && now < lastTool.until ? lastTool.mood : kind
    }
    if (reaction && now < reaction.until) return reaction.mood
    if (now < typingUntil) return 'listening'
    if (now - lastBusy > api.settings.get('sleepAfter')) return 'sleeping'
    // Eggs only fill quiet moments: never over work, typing or a question for you.
    if (egg && body?.on !== null) return 'egg'
    return 'idle'
  }

  // ---- Getting around ----

  /** The stretch of a ledge Claw'd's middle can be on. */
  function span(p) {
    const margin = Math.min(MARGIN * unit(), p.width / 2)
    return [p.x + margin, p.x + p.width - margin]
  }

  /** Step towards `to`; true once there. */
  function walk(to, speed, seconds) {
    const gap = to - body.x
    if (Math.abs(gap) < 1) return true
    dir = gap < 0 ? -1 : 1
    body.x += dir * Math.min(Math.abs(gap), speed * seconds)
    walking = true
    return false
  }

  /** Somewhere to be: a spot on this ledge, or on another within jumping distance. */
  function wander(here) {
    const choices = platforms.filter((p) => {
      const [from, to] = span(p)
      // Jumps stay within a pane; getting to another takes a door.
      return !p.low && p.pane === here.pane && p !== here && reachable(body, Math.max(from, Math.min(body.x, to)), p.y)
    })
    // Off the bottom of the chat as soon as possible; otherwise mostly stay put.
    const away = choices.length && (here.low || Math.random() < 0.35)
    const p = away ? choices[Math.floor(Math.random() * choices.length)] : here
    const [from, to] = span(p)
    const x = from + Math.random() * (to - from)
    return { x: Math.max(from, body.x - 340, Math.min(x, body.x + 340, to)), key: p.key }
  }

  /** The ways out of the pane Claw'd is in: doors to the sides, ladder up, parachute down. */
  function ways() {
    const home = panes.find((p) => p.id === homePane)
    return home ? waysFrom(home, panes) : []
  }

  /**
   * Set off towards a pane. One further away is reached a pane at a time. False if
   * there's no way there.
   */
  function visit(paneId) {
    const here = body && platforms.find((p) => p.key === body.on)
    const home = panes.find((p) => p.id === homePane)
    const target = panes.find((p) => p.id === paneId)
    if (!here || !home || !target || home === target) return false
    // The first step of the shortest route, so a long trip never runs into a dead end.
    const way = route(home, target, panes)?.[0]
    if (!way) return false
    if (here.key !== home.id && floorOf(home) - body.y > HOP_DOWN) {
      stepOff()
      return true
    }

    const stand = 12 * unit()
    trip = {
      kind: way.kind,
      from: home.id,
      to: way.pane.id,
      floor: floorOf(home),
      toFloor: floorOf(way.pane),
      // All of these start from the floor: from higher up, walk off whatever this is first.
      phase: here.key === home.id ? 'approach' : 'leave',
      ledge: here.key,
      t: 0,
    }
    if (way.kind === 'door') {
      // Where to stand before the door, and where to stop on the far side.
      Object.assign(trip, {
        side: way.side,
        divider: way.divider,
        startX: way.divider - way.side * stand,
        endX: way.divider + way.side * stand,
      })
    } else {
      // The nearest spot the two panes share.
      const from = way.left + stand
      const to = way.right - stand
      trip.startX = from > to ? (way.left + way.right) / 2 : Math.max(from, Math.min(body.x, to))
    }
    goal = null
    return true
  }

  /**
   * Send Claw'd to the pane showing a panel, however many panes away. Answers what
   * Claude's tool answers: { ok, message }.
   */
  function sendToPanel(panel) {
    const no = (message) => ({ ok: false, message })
    if (api.app.reducedMotion()) return no("Claw'd doesn't travel while reduced motion is on.")
    if (drag) return no("The user is holding Claw'd. Try again once they've let go.")
    const home = panes.find((p) => p.id === homePane)
    if (!body || !home) return no("Claw'd isn't on screen right now.")
    const card = api.ui.findAll({ part: 'card', panel }).find((el) => overlay.rect(el))
    if (!card) return no(`The panel "${panel}" isn't on screen. It may be closed, hidden, or a tab behind another; show it first.`)
    const target = panes.find((p) => p.id === card)
    if (!target) return no(`The panel "${panel}" is too small for Claw'd to be in.`)
    if (target === home) {
      errand = null
      return { ok: true, message: `Claw'd is already in ${panel}.` }
    }
    const path = route(home, target, panes)
    if (!path) return no(`There's no route to "${panel}": Claw'd can only go between panes that are side by side or one above the other.`)
    errand = target.id
    goal = null
    // Wakes Claw'd if they're asleep.
    lastBusy = now
    return { ok: true, message: `Claw'd is on the way to ${panel}, ${path.length} pane${path.length === 1 ? '' : 's'} away.` }
  }

  // Claude can send Claw'd somewhere, on a Tinkr that lets plugins offer tools (0.7.0)
  // and with the permission. Without either, everything else works as before.
  if (typeof api.agent?.registerTool === 'function') {
    try {
      api.agent.registerTool({
        name: 'send_to_panel',
        description: "Send Claw'd, the user's pet, to a panel. They travel there by door, ladder or parachute, one pane at a time. Use it when the user asks for Claw'd to go somewhere.",
        input: { panel: { type: 'string', description: 'A panel id from list_panels, such as "chats"', maxLength: 100 } },
        run: ({ panel }) => sendToPanel(panel),
      })
    } catch (e) {
      api.log.warn(`Claude can't send Claw'd places: ${e.message}`)
    }
  }

  function visitSomewhere() {
    const found = ways()
    return found.length > 0 && visit(found[Math.floor(Math.random() * found.length)].pane.id)
  }

  /**
   * Put up a ladder to a box in this pane that's too high to jump to. False if there's
   * no such box.
   */
  function climbSomething() {
    const here = body && platforms.find((p) => p.key === body.on)
    if (!here || !here.pane || !climbsIn(here.pane)) return false
    const stand = 6 * unit()
    const choices = platforms
      .filter((p) => p.pane === here.pane && p !== here && here.y - p.y > JUMP_HEIGHT)
      .map((p) => ({ p, from: Math.max(p.x, here.x) + stand, to: Math.min(p.x + p.width, here.x + here.width) - stand }))
      .filter((c) => c.from <= c.to)
    if (!choices.length) return false
    const { p, from, to } = choices[Math.floor(Math.random() * choices.length)]
    trip = {
      kind: 'ledge',
      from: here.pane,
      to: here.pane,
      base: here.key,
      onTop: p.key,
      floor: here.y,
      toFloor: p.y,
      startX: Math.max(from, Math.min(body.x, to)),
      phase: 'approach',
      t: 0,
    }
    goal = null
    return true
  }

  /** Step off whatever Claw'd is on and float down. */
  function stepOff() {
    Object.assign(body, { y: body.y + 2, vx: 0, vy: 0, on: null, chute: true, open: false, fell: 0 })
    goal = null
    decideAt = now + 4
  }

  function endTrip() {
    trip = null
    decideAt = now + 2
  }

  /** Is the way Claw'd set out on still there? */
  function stillOpen() {
    const from = panes.find((p) => p.id === trip.from)
    if (!from) return false
    if (trip.kind === 'ledge') {
      // Both ends of the ladder still where they were (a panel may redraw or scroll).
      const still = (key, y) => platforms.some((p) => p.key === key && Math.abs(p.y - y) < 6 && covers(p, trip.startX))
      return still(trip.base, trip.floor) && still(trip.onTop, trip.toFloor)
    }
    if (trip.kind === 'door') {
      return neighbours(from, panes).some((d) => d.pane.id === trip.to && Math.abs(d.divider - trip.divider) < 2)
    }
    return stacked(from, panes).some(
      (d) => d.pane.id === trip.to && d.up === (trip.kind === 'ladder') && trip.startX >= d.left && trip.startX <= d.right,
    )
  }

  /** Walk to the spot, then go through the door, up the ladder or down through the divider. */
  function travel(seconds) {
    walking = false
    // A pane closed or moved on the way: drop the plan and let gravity sort it out.
    if (!stillOpen()) {
      Object.assign(body, { on: null, chute: true })
      return endTrip()
    }
    const speed = api.settings.get('speed')
    trip.t += seconds
    const next = (phase) => Object.assign(trip, { phase, t: 0 })

    if (trip.phase === 'leave') {
      // Walk to the end of this ledge (or to the spot, if it's underneath).
      const here = platforms.find((p) => p.key === trip.ledge)
      const floor = platforms.find((p) => p.key === trip.from)
      if (!here || !floor) {
        Object.assign(body, { on: null, chute: true })
        return endTrip()
      }
      Object.assign(body, { y: here.y, on: here.key })
      const down = wayDown(here, platforms, floor, trip.startX)
      if (walk(down.walkTo, speed * 3, seconds)) {
        Object.assign(trip, { hop: { x: body.x, y: body.y }, down, ledge: down.key })
        if (down.landX !== body.x) dir = down.landX < body.x ? -1 : 1
        next('down')
      }
    } else if (trip.phase === 'down') {
      const k = Math.min(1, trip.t / 0.45)
      body.x = trip.hop.x + (trip.down.landX - trip.hop.x) * k
      body.y = trip.hop.y + (trip.down.landY - trip.hop.y) * k - Math.sin(k * Math.PI) * 24
      body.on = null
      if (k === 1) next(trip.down.key === trip.from ? 'approach' : 'leave')
    } else if (trip.phase === 'approach') {
      Object.assign(body, { y: trip.floor, on: trip.base ?? trip.from })
      if (walk(trip.startX, speed * 3, seconds)) {
        next({ door: 'opening', ladder: 'raise', ledge: 'raise', drop: 'hop' }[trip.kind])
        if (trip.kind === 'door') dir = trip.side
      }
    } else if (trip.phase === 'opening') {
      if (trip.t >= DOOR_SECONDS) next('through')
    } else if (trip.phase === 'through') {
      const arrived = walk(trip.endX, speed * 1.6, seconds)
      const progress = (body.x - trip.startX) / (trip.endX - trip.startX)
      body.y = trip.floor + (trip.toFloor - trip.floor) * Math.max(0, Math.min(1, progress))
      if (progress > 0.5) {
        homePane = trip.to
        body.on = trip.to
      }
      if (arrived) next('closing')
    } else if (trip.phase === 'closing') {
      if (trip.t >= DOOR_SECONDS) endTrip()
    } else if (trip.phase === 'raise') {
      if (trip.t >= LADDER_RAISE) next('climb')
    } else if (trip.phase === 'climb') {
      // Tall panes are climbed faster, so it never takes more than a few seconds.
      body.y -= Math.max(speed * 2.5, (trip.floor - trip.toFloor) / 5) * seconds
      body.on = null
      if (body.y <= trip.toFloor) {
        homePane = trip.to
        Object.assign(body, { y: trip.toFloor, vx: 0, vy: 0, on: trip.onTop ?? trip.to })
        next('stepOff')
      }
    } else if (trip.phase === 'stepOff') {
      if (trip.t >= LADDER_FADE) endTrip()
    } else if (trip.phase === 'hop') {
      // Up a little, then down through the divider and out of the top of the pane below.
      const k = Math.min(1, trip.t / DROP_HOP)
      const below = panes.find((p) => p.id === trip.to)
      const out = below.y + 10 * unit()
      body.y = trip.floor + (out - trip.floor) * k * k - Math.sin(k * Math.PI) * 40
      body.on = null
      if (k === 1) {
        homePane = trip.to
        Object.assign(body, { vx: 0, vy: 60, thrown: false, chute: true, open: false })
        endTrip()
      }
    }
  }

  /** Decide what the legs do. Each mood has its own way of getting around. */
  function move(seconds) {
    walking = false
    const here = platforms.find((p) => p.key === body.on)
    if (!here || api.app.reducedMotion() || now < pettedUntil) return

    // Fallen into the gap between panes: hop back into the nearest one.
    if (here.key === 'bottom') {
      const off = (p) => Math.abs(p.x + p.width / 2 - body.x) - p.width / 2
      const p = [...panes].sort((a, b) => off(a) - off(b))[0]
      if (p) {
        homePane = p.id
        Object.assign(body, { x: Math.max(p.x + 7 * unit(), Math.min(body.x, p.x + p.width - 7 * unit())), y: floorOf(p) - 1, on: null })
      }
      return
    }

    // Sent somewhere: that comes first, a pane at a time, until there.
    if (errand) {
      if (homePane === errand) {
        errand = null
        goal = null
        // Stay and look around before wandering off.
        decideAt = now + 8
      } else if (visit(errand)) return
      // The pane has gone, or there's no way any more.
      else errand = null
    }

    // Something just overhead (a stats pill above the message box): get up on top of it.
    const ledge = ledgeInTheWay(body, platforms, 26 * unit())
    if (ledge) {
      jumpTo(body, body.x, ledge.y)
      return
    }

    // Your answer is wanted, or you're typing: come back to the message box.
    const wanted = mood === 'listening' || mood === 'waiting'
    if (wanted && chatPane && here.pane !== chatPane && visit(chatPane)) return
    if (wanted && composer && here.pane === chatPane && body.y < composer.y - 26 * unit()) {
      if (composer.y - body.y > HOP_DOWN) return stepOff()
      const x = Math.max(composer.x + 40, Math.min(body.x, composer.x + composer.width - 40))
      if (Math.abs(x - body.x) <= 140) jumpTo(body, x, composer.y)
      else {
        // Too far sideways for one jump: walk closer, or drop off the end of this ledge.
        const [from, to] = span(here)
        if (walk(Math.max(from, Math.min(x, to)), api.settings.get('speed') * 3, seconds)) stepOff()
      }
      return
    }

    const speed = api.settings.get('speed')
    const pace = { thinking: 0.6, searching: 1.2, browsing: 3, delegating: 1 }[mood]
    const [from, to] = span(here)

    if (pace) {
      // Back and forth along this ledge.
      body.x += dir * speed * pace * seconds
      walking = true
      if (body.x >= to) dir = -1
      if (body.x <= from) dir = 1
      body.x = Math.max(from, Math.min(body.x, to))
    } else if (mood === 'listening') {
      goal = null
      const caret = caretX()
      // Stand a little to the right of the cursor, looking back at it.
      if (caret !== null && walk(Math.max(from, Math.min(caret + 14 * unit(), to)), speed * 3, seconds)) dir = -1
    } else if (mood === 'idle') {
      if (goal === null && now >= decideAt) {
        if (api.settings.get('roam') && Math.random() < VISIT_CHANCE && visitSomewhere()) return
        if (Math.random() < LADDER_CHANCE && climbSomething()) return
        // Up on a message or a box: now and then, off it and float down. (`step` ledges
        // are the floors and the things around the message box, which don't count.)
        if (!here.step && climbsIn(here.pane) && Math.random() < LEAP_CHANCE) {
          stepOff()
          return
        }
        if (here.low || Math.random() < 0.75) goal = wander(here)
        else dir = -dir
        decideAt = now + 3 + Math.random() * 5
      }
      if (goal === null) return
      const target = platforms.find((p) => p.key === goal.key)
      if (target && target !== here && covers(target, goal.x)) {
        dir = goal.x < body.x ? -1 : 1
        jumpTo(body, goal.x, target.y)
        goal = null
      } else if (!target || walk(Math.max(from, Math.min(goal.x, to)), speed, seconds)) {
        goal = null
        decideAt = now + 2 + Math.random() * 4
      }
    } else {
      // Standing still, but not with feet over the edge.
      body.x = Math.max(from, Math.min(body.x, to))
    }
  }

  /** Idle and listening Claw'd watches the mouse when it comes close. */
  function lookAtMouse(cx, cy) {
    const mouse = overlay.pointer()
    if (!mouse || mood !== 'idle') return { x: 0, y: 0 }
    const dx = mouse.x - cx
    const dy = mouse.y - cy
    if (Math.hypot(dx, dy) > 260) return { x: 0, y: 0 }
    return { x: Math.abs(dx) < 30 ? 0 : Math.sign(dx), y: Math.abs(dy) < 30 ? 0 : Math.sign(dy) }
  }

  overlay.onFrame((seconds) => {
    now += seconds
    const ctx = overlay.canvas()
    ctx.clearRect(0, 0, overlay.width, overlay.height)

    const busy = api.app.activity().kind !== 'idle'
    workingSince = busy ? (workingSince ?? now) : null

    lookForEgg()
    const next = currentMood()
    if (next !== mood) {
      mood = next
      moodSince = now
      goal = null
      decideAt = now + 2
    }

    const u = unit()
    const still = api.app.reducedMotion()
    if (!body && composer) body = { x: composer.x + composer.width - 20 * u, y: composer.y, vx: 0, vy: 0, on: 'composer' }
    // The "/" list only gets in the way of a Claw'd in the chat.
    const hidden = !body || !panes.length || (covered && paneAt(body.x, body.y - 6 * u) === chatPane)

    hit.style.display = !hidden && api.settings.get('clickable') ? '' : 'none'
    if (hidden) return

    if (still) trip = errand = null
    if (trip) travel(seconds)
    else if (!drag?.moved) {
      move(seconds)
      const impact = stepBody(body, platforms, seconds, { width: overlay.width, ceiling: 10 * u, still })
      if (impact > 250) squashUntil = now + 0.15
      if (impact > HARD_LANDING) dazedUntil = now + 1.5
      if (body.vx) dir = body.vx < 0 ? -1 : 1
      // Reaching the divider below: through it, with a portal.
      const through = body.dive && diveThrough(body, panes)
      if (through) {
        homePane = through.pane.id
        body.y = Math.max(body.y, through.pane.y + room().tall)
        portals.push({ ...through.spot, born: now })
      }
    }
    // Standing on something says which pane Claw'd is in.
    const underfoot = !trip && platforms.find((p) => p.key === body.on)
    if (underfoot && underfoot.pane) homePane = underfoot.pane
    else if (!panes.some((p) => p.id === homePane)) homePane = paneAt(body.x, body.y - 6 * u)

    // A thrown Claw'd bounces off a divider, unless going fast enough to get through.
    if (!trip && !drag?.moved && body.on === null && body.thrown) {
      const place = keepIn({ x: body.x, y: body.y }, { x: body.vx, y: body.vy }, thrownAs(api.settings.get('portalSpeed')))
      if (place.blocked) {
        if (place.x < body.x) body.vx = -Math.abs(body.vx) * 0.5
        if (place.x > body.x) body.vx = Math.abs(body.vx) * 0.5
        // Only the top: the floors below are platforms, and landing is the physics' job.
        if (place.y > body.y) [body.y, body.vy] = [place.y, Math.abs(body.vy) * 0.5]
      }
      body.x = place.x
    }
    // A throw can't leave through the top of the window.
    body.y = Math.max(body.y, 10 * u)

    // The mouse coming close wakes a sleeping Claw'd.
    const mouse = overlay.pointer()
    if (mood === 'sleeping' && mouse && Math.hypot(mouse.x - body.x, mouse.y - body.y) < 60) lastBusy = now

    // Dividers: the portals torn through them, or the push back when too slow.
    portals = portals.filter((p) => now - p.born < PORTAL_SECONDS)
    for (const p of portals) drawPortal(ctx, { ...p, unit: u, age: (now - p.born) / PORTAL_SECONDS })
    if (drag?.moved && barrier) drawBarrier(ctx, { ...barrier, unit: u, t: now })

    glowUnderfoot(ctx)

    // The ladder: rising, being climbed, then fading away behind.
    if (trip && ['raise', 'climb', 'stepOff'].includes(trip.phase)) {
      drawLadder(ctx, {
        x: trip.startX,
        bottom: trip.floor,
        top: trip.toFloor,
        unit: u,
        grow: trip.phase === 'raise' ? Math.min(1, trip.t / LADDER_RAISE) : 1,
        alpha: trip.phase === 'stepOff' ? Math.max(0, 1 - trip.t / LADDER_FADE) : 1,
      })
    }

    chuteSince = body.open && !drag?.moved ? (chuteSince ?? now) : null
    const chute = chuteSince === null ? 0 : Math.min(1, 0.3 + (now - chuteSince) * 4)
    // A parachute swings a little from side to side.
    const sway = chute ? Math.round(Math.sin(now * 3) * 2) * u : 0

    const door = trip && ['opening', 'through', 'closing'].includes(trip.phase) ? doorFrame(trip.phase, trip.t) : null
    const doorway = door && { ...door, x: trip.divider, floor: trip.floor, side: trip.side, unit: u }
    if (doorway) drawDoor(ctx, { ...doorway, layer: 'back' })

    // Hunting, Claw'd faces the roomier side, so the imp turns up inside the pane.
    const arena = (mood === 'hunting' || mood === 'egg') && panes.find((p) => p.id === homePane)
    if (arena) dir = body.x < arena.x + arena.width / 2 ? 1 : -1


    drawClawd(ctx, {
      x: body.x + sway,
      floor: body.y,
      unit: u,
      mood,
      extra: mood === 'egg' ? (kit) => drawEgg(egg, kit) : undefined,
      t: (now - moodSince) * (still ? 0.25 : 1),
      dir,
      walking,
      petted: now < pettedUntil,
      still,
      air: body.on === null && !chute && trip?.phase !== 'through' && trip?.phase !== 'climb',
      chute,
      climbing: trip?.phase === 'climb',
      squash: now < squashUntil,
      tired: workingSince !== null && now - workingSince > TIRED_AFTER,
      look: lookAtMouse(body.x, body.y - 6 * u),
    })
    if (doorway) drawDoor(ctx, { ...doorway, layer: 'front' })




    // Only touch the page when something moved.
    const place = `translate(${Math.round(body.x - 7 * u)}px, ${Math.round(body.y - 11 * u)}px)`
    if (hit.style.transform !== place) hit.style.transform = place
    const size = `${14 * u}px`
    if (hit.style.width !== size) {
      hit.style.width = size
      hit.style.height = `${11 * u}px`
    }
    const title = `Claw'd is ${MOODS[mood] ?? 'up to something'}. Click to pet, drag to move.`
    if (hit.title !== title) hit.title = title
  })

  /** Every outfit side by side, for looking at without waiting for it to happen. */
  function showWardrobe() {
    api.ui.showViewer({
      title: "Claw'd's wardrobe",
      mount(el) {
        const grid = document.createElement('div')
        grid.className = 'clawd-wardrobe'
        const ratio = window.devicePixelRatio || 1
        const cards = Object.entries(MOODS).filter(([name]) => name !== 'hunting').map(([name, label]) => {
          const card = document.createElement('figure')
          card.className = 'clawd-card'
          const canvas = document.createElement('canvas')
          canvas.width = 156 * ratio
          canvas.height = 104 * ratio
          canvas.style.width = '156px'
          const caption = document.createElement('figcaption')
          caption.textContent = label
          card.append(canvas, caption)
          grid.append(card)
          return { name, ctx: canvas.getContext('2d') }
        })
        el.append(grid)

        let frame = 0
        const draw = (ms) => {
          const still = api.app.reducedMotion()
          for (const { name, ctx } of cards) {
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
            ctx.clearRect(0, 0, 156, 104)
            // Delegating has helpers behind it, so it stands further right.
            const cx = name === 'delegating' ? 108 : 72
            drawClawd(ctx, { x: cx, floor: 100, unit: 4, mood: name, t: (ms / 1000) * (still ? 0.25 : 1), dir: 1, walking: false, petted: false, still })
          }
          frame = requestAnimationFrame(draw)
        }
        frame = requestAnimationFrame(draw)
        return () => {
          cancelAnimationFrame(frame)
          grid.remove()
        }
      },
    })
  }

  api.commands.register({ id: 'wardrobe',title: "Claw'd: show wardrobe", run: showWardrobe })
  api.slashCommands.register({ name: 'clawd', description: "See all of Claw'd's outfits", run: showWardrobe })
  api.commands.register({
    id: 'visit',
    title: "Claw'd: visit another pane",
    run: () => {
      lastBusy = now
      const here = body && platforms.find((p) => p.key === body.on)
      if (api.app.reducedMotion() || !here || !visitSomewhere()) {
        api.notifications.info("Claw'd can't take a door right now: it needs a pane next to this one, and motion turned on.")
      }
    },
  })
  api.commands.register({
    id: 'climb',
    title: "Claw'd: climb something",
    run: () => {
      lastBusy = now
      if (api.app.reducedMotion() || trip || !climbSomething()) {
        api.notifications.info("Nothing to put a ladder to: Claw'd needs something high above, in a place the Climb around setting allows.")
      }
    },
  })
  api.commands.register({
    id: 'pet',
    title: "Claw'd: pet",
    run: () => {
      pettedUntil = now + PET_HOLD
      lastBusy = now
    },
  })
}
