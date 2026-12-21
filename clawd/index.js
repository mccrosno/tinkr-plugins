// Claw'd, a pet that lives in Tinkr's panes, mostly around the message box. This file
// decides what Claw'd is doing and where; world.js is the physics and art.js draws it.

import { drawBarrier, drawClawd, drawDoor, drawGlow, drawPortal, HURT_SECONDS, MOODS } from './art.js'
import {
  canChute, covers, diveFrom, diveThrough, glowPath, DOOR_SECONDS, doorFrame, FLING_WINDOW, floorOf, holdArea, jumpTo, ledgeInTheWay, neighbours, reachable, route, stacked, stepBody, throughWalls, thrownAs, throwSpeed, wayDown, waysFrom,
} from './world.js'
import { DUOS, EGG_GROUPS, drawEgg, eggVariant, paneDuo, paneEgg, paneEggDue, themeEggDue } from './eggs.js'
import { handEggs } from './handEggs.js'
import { drawOutfit, madeEggs, ownerOf, raise } from './madeEggs.js'
import { climbPoint, GEAR, gearChoices, pickGear } from './gear.js'
import { PASTIMES, pickCanopy, pickPastime } from './pastimes.js'
import { sceneryLedges } from './scenery.js'
/** Seconds for the hop that takes Claw'd down through a divider. */
const DROP_HOP = 0.5

const SIZES = { small: 3, medium: 4, large: 5 }
/** Room Claw'd keeps from the ends of a ledge (units). Half the width of the feet. */
const MARGIN = 6
/** Tools often finish in a blink, so an outfit stays on at least this long (seconds). */
const TOOL_HOLD = 1.8
const TYPING_HOLD = 2.5
const PET_HOLD = 2.5
/** How long two Claw'ds keep up a duo egg once in place, and how long before either of
 * them starts another, or puts a solo egg back on (seconds). */
const DUO_SECONDS = 13
const DUO_AGAIN = 60
const DUO_REST = 15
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
/** On an idle decision: how often to take up a pastime (pastimes.js). */
const PASTIME_CHANCE = 0.35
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
  /** When a big fall laid Claw'd out, until they've brushed themselves off; or null. */
  let hurtSince = null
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
  /** What Claw'd is doing for fun (pastimes.js), or null. Shared by two in a social one. */
  let pastime = null
  /** An easter egg for two (see `startDuo`), shared by both of them, or null. */
  let duo = null
  /** No new duo egg before `duoAfter`, and no solo one before `eggAfter`. */
  let duoAfter = 0
  let eggAfter = 0
  let input = null

  const unit = () => SIZES[api.settings.get('size')] ?? SIZES.medium
  /** May Claw'd climb around in this part of Tinkr? `where` is 'chat' or 'panels'. */
  const climbs = (where) => ['everywhere', where].includes(api.settings.get('climbing'))
  const climbsIn = (pane) => climbs(pane === chatPane ? 'chat' : 'panels')

  // ---- Petting and throwing ----

  // An invisible button over each Claw'd: click to pet, drag to pick up and throw. The
  // handlers below work on the Claw'd loaded into the variables (see `withPet`).
  let hit = null
  /** A handle for one Claw'd, whose events run with that Claw'd loaded. */
  function makeHandle(pet) {
    const el = document.createElement('div')
    el.className = 'clawd-hit'
    el.addEventListener('mousedown', (e) => e.preventDefault()) // keep focus in the message box
    el.addEventListener('pointerdown', (e) => withPet(pet, () => grab(e)))
    el.addEventListener('pointermove', (e) => withPet(pet, () => carry(e)))
    el.addEventListener('pointerup', (e) => withPet(pet, () => letGo(e)))
    el.addEventListener('pointercancel', (e) => withPet(pet, () => letGo(e)))
    overlay.el.append(el)
    return el
  }

  const inOverlay = (e) => {
    const box = overlay.el.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  function grab(e) {
    if (e.button !== 0 || !body) return
    hit.setPointerCapture(e.pointerId)
    // Taken out of a doorway or off a ladder: whatever is underneath decides.
    if (trip) body.on = null
    trip = null
    Object.assign(body, { chute: false, open: false, fell: 0, dive: null })
    const at = inOverlay(e)
    drag = { start: at, at, samples: [{ ...at, time: e.timeStamp }], dx: body.x - at.x, dy: body.y - at.y, moved: false, hold: null }
    lastBusy = now
  }
  function carry(e) {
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
  }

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
    // These come later, so they load this Claw'd again.
    const pet = current
    Object.assign(held, {
      hold,
      // How far past the pointer the mouse has pushed.
      over: { x: 0, y: 0 },
      // Where the hand would be if nothing stopped it, for measuring speed.
      hand: { ...held.at },
    })
    hold.onPush((push) => withPet(pet, () => drag === held && held.hold === hold && pushed(push)))
    hold.onRelease((reason) => withPet(pet, () => {
      // Letting go of the button ends the drag itself; keep what's needed for the throw.
      if (reason === 'buttonUp' || drag !== held) return
      // Escape, a card for you, and so on: carry on as without a hold.
      held.hold = null
      held.hand = null
      held.samples = [{ ...held.at, time: performance.now() }]
    }))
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
  function letGo(e) {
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

  api.styles.add(`
    .clawd-hit { position: absolute; left: 0; top: 0; pointer-events: auto; cursor: grab; touch-action: none; }
    .clawd-hit:active { cursor: grabbing; }
    .clawd-wardrobe { box-sizing: border-box; width: 100%; height: 100%; overflow: auto; padding: 12px;
      display: grid; align-content: start; gap: 10px;
      grid-template-columns: repeat(auto-fill, minmax(min(170px, 100%), 1fr)); }
    .clawd-card { margin: 0; padding: 8px; text-align: center; border-radius: 10px;
      background: var(--tk-surface-2); border: 1px solid var(--tk-border); color: var(--tk-text); }
    .clawd-card canvas { display: block; margin: 0 auto 6px; max-width: 100%; }
    .clawd-card-wide { grid-column: 1 / -1; }
    .clawd-showcase { box-sizing: border-box; width: 100%; height: 100%; overflow: auto; padding: 0 12px 12px; color: var(--tk-text); }
    .clawd-showcase h3 { margin: 14px 0 8px; font-size: 13px; font-weight: 600; }
    .clawd-showcase .clawd-wardrobe { height: auto; overflow: visible; padding: 0; }
    .clawd-tabs { display: flex; flex-wrap: wrap; gap: 6px; padding-top: 12px; }
    .clawd-tabs [aria-selected="true"] { border-color: var(--tk-accent); color: var(--tk-accent); }
    .clawd-egg-groups { display: flex; flex-wrap: wrap; align-items: flex-start; column-gap: 20px; }
    .clawd-egg-group { max-width: 100%; }
    .clawd-showcase .clawd-egg-group .clawd-wardrobe { display: flex; flex-wrap: wrap; }
    .clawd-egg-group .clawd-card { box-sizing: border-box; width: 208px; max-width: 100%; }
    .clawd-secret { position: relative; }
    .clawd-reveal { position: absolute; inset: 0; width: 100%; border: 0; border-radius: inherit; cursor: pointer;
      background: var(--tk-surface-2); color: var(--tk-text); font: inherit; }
    .clawd-reveal:hover { color: var(--tk-accent); }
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

  /** The corner rounding of each ledge stood on, looked up once per ledge (until the next survey). */
  let rounded = new Map()

  /** Light up the edge Claw'd stands on, where it might not be easy to see. */
  function glowUnderfoot(ctx) {
    if (!trip && !drag?.moved) glowUnder(ctx, body)
  }

  /** The same for any Claw'd's `feet` ({ x, on }). */
  function glowUnder(ctx, feet) {
    const ledge = feet.on !== null && platforms.find((p) => p.key === feet.on)
    // Floors and the things around the message box (`step`) are plain enough already.
    if (!ledge || ledge.step || ledge.key === 'bottom') return
    let shape = rounded.get(ledge.key)
    if (!shape) {
      shape = { radius: 0, height: 0 }
      if (ledge.key instanceof Element) {
        shape.height = ledge.key.getBoundingClientRect().height
        // A pill's radius is given as something huge: it can't be more than half its height.
        shape.radius = Math.min(parseFloat(getComputedStyle(ledge.key).borderTopLeftRadius) || 0, shape.height / 2)
      }
      rounded.set(ledge.key, shape)
    }
    const pane = panes.find((p) => p.id === ledge.pane)
    drawGlow(ctx, glowPath(feet.x, ledge, pane, shape.radius, 22 * unit(), shape.height), api.themes.token('accent'))
  }

  function survey() {
    composer = overlay.rect('chat.composer')
    // Stay out of the way of the "/" list.
    covered = !!overlay.rect('chat.slashMenu')
    platforms = []
    rounded.clear()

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
    // Panels that draw on a canvas have their ledges listed in scenery.js instead.
    if (climbs('panels')) {
      for (const l of sceneryLedges(api.ui.findAll('panel'), overlay.el.getBoundingClientRect())) {
        const pane = panes.find((p) => p.id.contains(l.panel))
        if (pane) add(`${l.panel.dataset.tkPanel}:${l.name}`, l, { pane: pane.id })
      }
    }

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
  function caretX() {
    const box = input && overlay.rect(input)
    if (!box) return null
    // The message box is an editor, not a textarea: ask the page where its caret is.
    const selection = getSelection()
    if (!selection?.focusNode || !input.contains(selection.focusNode)) return box.x + box.width / 2
    const range = document.createRange()
    range.setStart(selection.focusNode, selection.focusOffset)
    // An empty line gives no rectangle of its own; its element does.
    const node = selection.focusNode.nodeType === 1 ? selection.focusNode : selection.focusNode.parentElement
    const caret = range.getClientRects()[0] ?? node.getBoundingClientRect()
    const x = box.x + (caret.left - input.getBoundingClientRect().left)
    return Math.max(box.x, Math.min(x, box.x + box.width))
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
  /** The easter egg showing now, looked at once a second: an id from eggs.js, or an
   * outfit saved with another plugin, hand-made (handEggs.js) or designed (madeEggs.js). */
  let egg = null
  /** Ids of the eggs that have played at least once, kept between sessions. */
  const discovered = new Set(api.settings.get('discoveredEggs', []))
  const hand = handEggs(api)
  const designed = madeEggs(api, (panel) => hand.names(panel))
  hand.load()
  api.plugins.onDidChange(() => hand.load())
  /** Which panel each designed outfit that's been picked belongs to. */
  const outfitPanel = new WeakMap()
  /** What a designed outfit is called in `discovered`. */
  const outfitKey = (panel, outfit) => `${panel}:${outfit.name}`
  /** Drop what's noted about designed outfits of plugins that are no longer installed. */
  function forgetDeleted() {
    const plugins = api.plugins.list()
    for (const list of ['outfitPanels', 'outfitThemes']) {
      const ids = api.settings.get(list, [])
      const kept = ids.filter((id) => ownerOf(id, plugins))
      if (kept.length < ids.length) api.settings.set(list, kept)
    }
    const gone = [...discovered].filter((key) => key.includes(':') && !ownerOf(key.split(':')[0], plugins))
    for (const key of gone) discovered.delete(key)
    if (gone.length) api.settings.set('discoveredEggs', [...discovered])
  }
  let eggPane = null
  let arrived = 0
  let eggChecked = 0

  /**
   * The outfits designed for a panel or theme take turns with its everyday hand-made egg,
   * `mine` (or null); `seed` says whose turn it is. Asking starts the design, if needed.
   */
  function takeTurns(id, seed, mine, theme = false) {
    const everyday = mine ? 1 : 0
    const turn = seed % (designed.wanted(id) + everyday || 1)
    const outfit = designed.egg(id, turn - everyday, theme)
    if (!outfit) return mine
    // The wardrobe can't list a plugin's panels or themes, so note the ones with outfits.
    const list = theme ? 'outfitThemes' : 'outfitPanels'
    const known = api.settings.get(list, [])
    if (!known.includes(id)) api.settings.set(list, [...known, id])
    if (turn < everyday) return mine
    outfitPanel.set(outfit, id)
    return outfit
  }

  // ---- Easter eggs for two ----
  // Two Claw'ds on one ledge walk to a set distance apart, face each other, and each draws
  // its half of the egg. `duo` is the same object in both of them.

  const isDuo = (which) => (typeof which === 'string' ? !!DUOS[which] : !!which?.partnerFrames)

  /** Is Claw'd `o` standing on this one's ledge, with nothing that rules out joining in? */
  const canJoin = (o) =>
    o !== current && !o.trip && !o.errand && !o.drag && !o.duo && o.hurtSince === null && !!body && body.on !== null && o.body?.on === body.on

  /** Pair this Claw'd with `partner` for `which`. False if the ledge is too narrow. */
  function startDuo(which, partner, seconds, forced = false) {
    const here = platforms.find((p) => p.key === body.on)
    if (!here) return false
    const gap = (typeof which === 'string' ? DUOS[which].gap : which.gap) * unit()
    const [from, to] = span(here)
    if (to - from < gap) return false
    const middle = Math.max(from + gap / 2, Math.min((body.x + partner.body.x) / 2, to - gap / 2))
    if (pastime) endPastime()
    // A forced one may interrupt the partner's pastime (and whoever shared it).
    for (const o of partner.pastime?.with ?? [partner]) {
      if (o === current) pastime = null
      else o.pastime = null
    }
    duo = {
      egg: which,
      // Left, then right: a Claw'd's place in this list is its role.
      with: body.x <= partner.body.x ? [current, partner] : [partner, current],
      ledge: here.key,
      // Where each stands, from the ledge's left end (a panel may move or scroll).
      spots: [middle - gap / 2 - here.x, middle + gap / 2 - here.x],
      seconds,
      forced,
      since: now,
      ready: false,
      until: Infinity,
    }
    partner.duo = duo
    partner.goal = null
    goal = null
    return true
  }

  /** For a forced duo with no two together: put a second Claw'd right where one is
   * standing, then pair them. False if that can't be done. */
  function bringTogether(which, seconds) {
    const gap = (typeof which === 'string' ? DUOS[which].gap : which.gap) * unit()
    // Who could host: standing somewhere wide enough. The floor under the message box last.
    const hosts = eachPet(() => {
      const here = !duo && !trip && !errand && !drag && hurtSince === null && body && platforms.find((p) => p.key === body.on)
      if (!here) return null
      const [from, to] = span(here)
      return to - from >= gap ? { pet: current, low: !!here.low } : null
    }).filter(Boolean)
    for (const { pet } of hosts.sort((a, b) => a.low - b.low)) {
      const paired = withPet(pet, () => {
        const guest = pets.find((o) => o !== current && o.body && !o.drag && !o.duo)
        if (!guest) return false
        const here = platforms.find((p) => p.key === body.on)
        Object.assign(guest, { trip: null, errand: null, hurtSince: null, goal: null, homePane: here.pane })
        Object.assign(guest.body, { x: body.x, y: here.y, on: here.key, vx: 0, vy: 0, thrown: false, chute: false, open: false, dive: null, peak: null })
        return startDuo(which, guest, seconds, true)
      })
      if (paired) return true
    }
    return false
  }

  /** Call the duo off, for both. */
  function endDuo() {
    if (!duo) return
    for (const o of duo.with) {
      if (o !== current && o.duo === duo) Object.assign(o, { duo: null, egg: null, duoAfter: now + DUO_AGAIN, eggAfter: now + DUO_REST, decideAt: now + 2 })
    }
    duo = null
    egg = null
    duoAfter = now + DUO_AGAIN
    eggAfter = now + DUO_REST
    decideAt = now + 2
  }

  /** End a duo that can't go on: over, or one of the two is wanted elsewhere. */
  function keepDuo() {
    if (!duo) return
    const other = duo.with.find((o) => o !== current)
    const over =
      now >= duo.until || (!duo.ready && now - duo.since > 10) || !pets.includes(other) || other.duo !== duo ||
      trip || errand || drag || hurtSince !== null || body?.on !== duo.ledge || api.app.reducedMotion() ||
      (!duo.forced && !api.settings.get('eggs'))
    if (over) endDuo()
  }

  /** Walk to this Claw'd's spot; the egg starts once both are on theirs. */
  function doDuo(seconds, here) {
    const role = duo.with.indexOf(current)
    const other = duo.with[1 - role]
    if (!walk(here.x + duo.spots[role], api.settings.get('speed') * 2, seconds)) return
    dir = role ? -1 : 1
    if (Math.abs(other.body.x - (here.x + duo.spots[1 - role])) < 2) {
      Object.assign(duo, { ready: true, since: now, until: now + duo.seconds })
    }
  }

  function lookForEgg() {
    if (duo) {
      egg = duo.ready ? duo.egg : null
      return
    }
    if (isForced()) {
      egg = forced.egg
      return
    }
    if (now - eggChecked < 1) return
    eggChecked = now
    egg = null
    if (!api.settings.get('eggs') || trip || errand || !body || body.on === null) return
    if (homePane !== eggPane) [eggPane, arrived] = [homePane, now]
    const panel = homePane?.dataset?.tkPanel
    // A plugin's own hand-made eggs come first; some depend on the words on screen.
    const own = hand.has(panel)
    const lines = hand.reads(panel) ? overlay.textRects(homePane).map((box) => box.text) : []
    // An egg for two comes first when there's someone to do it with.
    const together = hand.duoFor(panel, lines) ?? paneDuo(panel)
    const free = (o) => (o.mood === 'idle' || o.mood === 'egg') && !o.pastime && now >= o.duoAfter
    if (together && paneEggDue(now - arrived) && free({ mood, pastime, duoAfter }) && !api.app.reducedMotion()) {
      const partner = pets.find((o) => canJoin(o) && free(o))
      if (partner && startDuo(together, partner, DUO_SECONDS)) return
    }
    if (now < eggAfter) return
    let here = own ? (hand.forPanel(panel, lines) ?? 'tourist') : paneEgg(panel)
    // Another plugin's panel: outfits Claude designed make up the number, once they're
    // there (asking for one starts the design). Not while an egg that depends on the words
    // on screen is showing. A different pick for each Claw'd and each visit.
    const wordy = typeof here === 'object' && !!(here?.text || here?.alarm)
    if (hand.ready() && !wordy && (own || here === 'tourist')) {
      const seed = Math.floor(arrived * 7 + current.index)
      here = takeTurns(hand.designPanel(panel), seed, typeof here === 'object' ? here : null) ?? here
    }
    // A built-in panel has three of its own: a different pick for each visit.
    if (typeof here === 'string') here = eggVariant(here, arrived * 7 + current.index)
    if (here) egg = paneEggDue(now - arrived) ? here : null
    else if (hand.ready()) {
      // Elsewhere it's the theme's turn, now and then: a different pick each time.
      const theme = api.themes.current()
      const pick = takeTurns(theme, Math.floor(now / 75) + current.index, hand.forTheme(theme), true)
      egg = themeEggDue(now) ? pick : null
    }
  }

  /** An egg asked for by name (the force_egg tool): { egg, until }, or null. */
  let forced = null
  const isForced = () => forced !== null && now < forced.until

  /** The egg with this name or id, wherever it's from, or null. */
  async function findEgg(name) {
    const wanted = name.trim().toLowerCase()
    const matches = (egg) => egg.name.toLowerCase() === wanted || egg.id?.toLowerCase() === wanted
    for (const group of EGG_GROUPS) {
      const found = group.eggs.find(matches)
      if (found) return { egg: found.id, name: found.name }
    }
    await hand.load()
    for (const { eggs } of hand.packs()) {
      const found = eggs.find(matches)
      if (found) return { egg: found, name: found.name }
    }
    for (const id of [...api.settings.get('outfitPanels', []), ...api.settings.get('outfitThemes', [])]) {
      const found = (await designed.saved(id)).find(matches)
      if (found) {
        outfitPanel.set(found, id)
        return { egg: found, name: found.name }
      }
    }
    return null
  }

  /** Put an egg on every Claw'd now, over whatever else is going on, for `seconds`. */
  async function forceEgg(name, seconds = 15) {
    const found = await findEgg(name)
    if (!found) return { ok: false, message: `No saved easter egg is called "${name}".` }
    const time = Math.max(1, Math.min(600, seconds))
    eachPet(endDuo)
    if (isDuo(found.egg)) {
      if (api.app.reducedMotion()) return { ok: false, message: `"${found.name}" is for two Claw'ds walking up to each other, and reduced motion is on.` }
      forced = null
      let pairs = eachPet(() => {
        if (duo || trip || errand || drag || hurtSince !== null) return false
        const partner = pets.find(canJoin)
        return !!partner && startDuo(found.egg, partner, time, true)
      }).filter(Boolean).length
      if (!pairs && bringTogether(found.egg, time)) pairs = 1
      if (!pairs) return { ok: false, message: `"${found.name}" needs two Claw'ds and a wide enough ledge. Check that the Number of Claw'ds setting is at least 2, or try again once they've landed.` }
      return { ok: true, message: `${pairs * 2} Claw'ds are doing "${found.name}" for ${time} seconds.` }
    }
    forced = { egg: found.egg, until: now + time }
    return { ok: true, message: `Claw'd is wearing "${found.name}" for ${time} seconds.` }
  }

  /** Does the "Come when you type" setting call this Claw'd to the message box? */
  function comesWhenCalled() {
    const who = api.settings.get('comeWhenTyping')
    return who === 'all' || (who === 'first' && current.index === 0)
  }

  /** Does the "Match what Claude is doing" setting have this Claw'd dress for Claude's work? */
  function followsClaude() {
    return api.settings.get('mirrorClaude') === 'all' || current.index === 0
  }

  function currentMood() {
    const { kind, tool } = api.app.activity()
    if (drag?.moved) return 'held'
    if (hurtSince !== null) return 'hurt'
    // A forced duo walks into place first.
    if (duo?.forced) return duo.ready ? 'egg' : 'idle'
    if (isForced() && body?.on !== null) return 'egg'
    if (now < dazedUntil) return 'stopped'
    // What Claude is doing: only for those the "Match what Claude is doing" setting picks.
    // The rest carry on exploring and amusing themselves.
    if (followsClaude()) {
      if (kind === 'waiting') return 'waiting'
      if (kind !== 'idle' && now < winceUntil) return 'oops'
      if (kind === 'tool') return moodForTool(tool)
      if (kind === 'thinking' || kind === 'replying') {
        return lastTool && now < lastTool.until ? lastTool.mood : kind
      }
      if (reaction && now < reaction.until) return reaction.mood
    }
    if (now < typingUntil && comesWhenCalled()) return 'listening'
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
    if (!here || !home || !target || home === target || hurtSince !== null) return false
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
      // Only a climb up to the pane above uses it.
      gear: pickGear(api.settings.get('gear'), floorOf(home) - floorOf(way.pane)),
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

  /** Send every Claw'd to a panel; each goes its own way. */
  function sendAll(panel) {
    const results = eachPet(() => sendToPanel(panel))
    const going = results.filter((r) => r.ok)
    if (!going.length) return results[0]
    if (pets.length === 1) return going[0]
    return { ok: true, message: `${going.length} of ${pets.length} Claw'ds are going to ${panel} (or already there).` }
  }

  // Claude can send Claw'd somewhere, on a Tinkr that lets plugins offer tools (0.7.0)
  // and with the permission. Without either, everything else works as before.
  if (typeof api.agent?.registerTool === 'function') {
    try {
      api.agent.registerTool({
        name: 'send_to_panel',
        description: "Send Claw'd, the user's pet, to a panel. They travel there by door, ladder or parachute, one pane at a time. Use it when the user asks for Claw'd to go somewhere.",
        input: { panel: { type: 'string', description: 'A panel id from list_panels, such as "chats"', maxLength: 100 } },
        run: ({ panel }) => sendAll(panel),
      })
      api.agent.registerTool({
        name: 'fling_all',
        description: "Throw every Claw'd (the user's pets, including the extra ones from the Number of Claw'ds setting) up into the air in random directions. Use it when the user asks to fling or throw the Claw'ds.",
        input: {},
        run: () => flingAll(),
      })
      api.agent.registerTool({
        name: 'show_wardrobe',
        description: "Open Claw'd's wardrobe: a viewer showing, animated, every outfit of the user's pet Claw'd, each climbing gear, each pastime and each way of floating down, plus a tab of easter eggs. Use it when the user asks to see Claw'd's outfits, tricks, gear or easter eggs.",
        input: { section: { type: 'string', enum: ['outfits', 'gear', 'pastimes', 'down', 'eggs'], description: 'Which part to scroll to, or the easter eggs tab', optional: true } },
        run: ({ section }) => {
          showWardrobe(section)
          return { ok: true, message: "Opened Claw'd's wardrobe." }
        },
      })
      api.agent.registerTool({
        name: 'force_egg',
        description: "Put one of Claw'd's easter egg outfits on the user's pet right now, by its name, for a number of seconds. Use it when the user asks to see or force a particular easter egg or outfit.",
        input: {
          name: { type: 'string', description: "The outfit's name, as the wardrobe shows it", maxLength: 100 },
          seconds: { type: 'number', description: 'How long to wear it: 1 to 600, 15 if left out', optional: true },
        },
        run: ({ name, seconds }) => forceEgg(name, seconds),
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
   * Climb up to a box in this pane that's too high to jump to, with whatever gear can reach
   * one (gear.js). False if there's no such box.
   */
  function climbSomething() {
    const here = body && platforms.find((p) => p.key === body.on)
    if (!here || !here.pane || !climbsIn(here.pane) || hurtSince !== null) return false
    const stand = 6 * unit()
    const [baseFrom, baseTo] = [here.x + stand, here.x + here.width - stand]
    // Try the gear in a random order (gear.js) and use the first that can reach something:
    // some only go straight up, some reach off to the side (`angle`), some not so high.
    for (const gearName of gearChoices(api.settings.get('gear'))) {
      const gear = GEAR[gearName]
      const slope = Math.tan(((gear.angle ?? 0) * Math.PI) / 180)
      const choices = []
      for (const p of platforms) {
        const height = here.y - p.y
        if (p.pane !== here.pane || p === here || height <= JUMP_HEIGHT || height > (gear.maxHeight ?? Infinity)) continue
        const [topFrom, topTo] = [p.x + stand, p.x + p.width - stand]
        const reach = slope * height
        // Where on this ledge Claw'd can stand and still reach some of that one.
        const from = Math.max(baseFrom, topFrom - reach)
        const to = Math.min(baseTo, topTo + reach)
        if (from <= to && topFrom <= topTo) choices.push({ p, from, to, topFrom, topTo, reach })
      }
      if (!choices.length) continue
      const { p, from, to, topFrom, topTo, reach } = choices[Math.floor(Math.random() * choices.length)]
      const startX = Math.max(from, Math.min(body.x, to))
      // Anywhere on the top ledge within reach of the spot, so some climbs go at an angle.
      const lo = Math.max(topFrom, startX - reach)
      const hi = Math.min(topTo, startX + reach)
      trip = {
        kind: 'ledge',
        gear: gearName,
        from: here.pane,
        to: here.pane,
        base: here.key,
        onTop: p.key,
        floor: here.y,
        toFloor: p.y,
        startX,
        topX: lo + Math.random() * (hi - lo),
        phase: 'approach',
        t: 0,
      }
      goal = null
      return true
    }
    return false
  }

  /** The climbing gear a trip uses (see gear.js). */
  const gearOf = (t) => GEAR[t.gear] ?? GEAR.ladder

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
      const still = (key, y, x) => platforms.some((p) => p.key === key && Math.abs(p.y - y) < 6 && covers(p, x))
      return still(trip.base, trip.floor, trip.startX) && still(trip.onTop, trip.toFloor, trip.topX ?? trip.startX)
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
      // The climbing gear (gear.js) decides how long each part of a climb takes, and may
      // hold Claw'd off the floor while getting ready (bouncing on a trampoline).
      const gear = gearOf(trip)
      body.y = trip.floor - (gear.lift ? gear.lift(trip.t, unit()) : 0)
      const topX = trip.topX ?? trip.startX
      if (topX !== trip.startX) dir = topX < trip.startX ? -1 : 1
      if (trip.t >= gear.raise) next('climb')
    } else if (trip.phase === 'climb') {
      // Up along the gear's path, which may slant (`angle`) or curve (`path`).
      const gear = gearOf(trip)
      const rise = Math.max(1, trip.floor - trip.toFloor)
      trip.k = Math.min(1, (trip.t * gear.climbSpeed(rise, speed)) / rise)
      const at = climbPoint(gear, { x: trip.startX, y: trip.floor }, { x: trip.topX ?? trip.startX, y: trip.toFloor }, trip.k)
      Object.assign(body, { x: at.x, y: at.y, on: null })
      if (trip.k >= 1) {
        homePane = trip.to
        Object.assign(body, { x: trip.topX ?? body.x, y: trip.toFloor, vx: 0, vy: 0, on: trip.onTop ?? trip.to })
        next('stepOff')
      }
    } else if (trip.phase === 'stepOff') {
      if (trip.t >= gearOf(trip).fade) endTrip()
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

    // In a duo egg: get into place, then stay put (no hopping up onto things overhead).
    if (duo) {
      if (!duo.ready) doDuo(seconds, here)
      return
    }

    // Something just overhead (a stats pill above the message box): get up on top of it.
    const ledge = ledgeInTheWay(body, platforms, 26 * unit())
    if (ledge) {
      jumpTo(body, body.x, ledge.y)
      return
    }

    // Your answer is wanted, or you're typing: come back to the message box.
    // Only those the "Come when you type" setting calls; the rest stay where they are.
    const wanted = (mood === 'listening' || mood === 'waiting') && comesWhenCalled()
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
      // Stand by the cursor (each Claw'd at a spot of its own), looking back at it.
      const spot = caret === null ? null : Math.max(from, Math.min(caret + (14 + current.near * 60) * unit(), to))
      if (spot !== null && walk(spot, speed * 3, seconds)) dir = caret < body.x ? -1 : 1
    } else if (mood === 'idle') {
      if (pastime) return doPastime(seconds, here, from, to)
      if (goal === null && now >= decideAt) {
        if (api.settings.get('roam') && Math.random() < VISIT_CHANCE && visitSomewhere()) return
        if (Math.random() < LADDER_CHANCE && climbSomething()) return
        // Up on a message or a box: now and then, off it and float down. (`step` ledges
        // are the floors and the things around the message box, which don't count.)
        if (!here.step && climbsIn(here.pane) && Math.random() < LEAP_CHANCE) {
          stepOff()
          return
        }
        if (api.settings.get('pastimes') && Math.random() < PASTIME_CHANCE && startPastime(here, from, to)) return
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

  // ---- Pastimes (pastimes.js) ----

  /** Another idle Claw'd on the same ledge, near enough to do something together. */
  function partnerFor(here) {
    return pets.find(
      (o) => o !== current && o.mood === 'idle' && !o.trip && !o.errand && !o.pastime && !o.duo && !o.drag && o.body?.on === here.key && Math.abs(o.body.x - body.x) < 260,
    )
  }

  /** Take up a pastime that suits where Claw'd is. False if none does. */
  function startPastime(here, from, to) {
    const u = unit()
    const partner = partnerFor(here)
    const fits = Object.keys(PASTIMES).filter((name) => {
      const p = PASTIMES[name]
      // The end of a real ledge: not a floor, and not the message box.
      if (p.spot === 'edge' && (here.step || here.low || here.solid)) return false
      if (p.rides && to - from < 40 * u) return false
      if (p.social && !partner) return false
      return true
    })
    const name = pickPastime(fits)
    if (!name) return false
    const p = PASTIMES[name]
    const [shortest, longest] = p.seconds
    pastime = {
      name,
      since: now,
      // How long it goes on once under way; walking to the spot comes first.
      length: shortest + Math.random() * (longest - shortest),
      until: Infinity,
      ready: !p.spot && !p.social,
    }
    if (pastime.ready) pastime.until = now + pastime.length
    if (p.social) {
      pastime.with = [current, partner]
      partner.pastime = pastime
      partner.goal = null
    }
    goal = null
    return true
  }

  /** Stop the pastime (for both, in a social one), and decide again soon. */
  function endPastime() {
    for (const other of pastime?.with ?? []) if (other !== current && other.pastime === pastime) other.pastime = null
    pastime = null
    decideAt = now + 2 + Math.random() * 3
  }

  function doPastime(seconds, here, from, to) {
    const p = PASTIMES[pastime.name]
    // Over, or it's taking too long to get going (the spot can't be reached, say).
    if (!p || now >= pastime.until || (!pastime.ready && now - pastime.since > 10)) return endPastime()
    const speed = api.settings.get('speed')
    const start = () => {
      pastime.ready = true
      pastime.until = now + pastime.length
      pastime.since = now
    }
    if (p.social) {
      const other = pastime.with.find((o) => o !== current)
      if (!other || other.pastime !== pastime || other.body?.on !== here.key) return endPastime()
      const side = other.body.x >= body.x ? 1 : -1
      // The one who asked walks over; the other waits. Then they face each other.
      if (current === pastime.with[0] && !pastime.ready) {
        const spot = Math.max(from, Math.min(other.body.x - side * 16 * unit(), to))
        if (walk(spot, speed * 1.5, seconds)) start()
      }
      if (!walking) dir = side
      return
    }
    if (p.spot === 'edge' && !pastime.ready) {
      // To whichever end is nearer, then look out over it.
      pastime.end ??= body.x - from < to - body.x ? -1 : 1
      if (walk(pastime.end < 0 ? from : to, speed, seconds)) {
        dir = pastime.end
        start()
      }
      return
    }
    if (p.rides) {
      // Along the ledge and back, turning at the ends.
      body.x += dir * speed * p.rides * seconds
      if (body.x >= to) dir = -1
      if (body.x <= from) dir = 1
      body.x = Math.max(from, Math.min(body.x, to))
      return
    }
    body.x = Math.max(from, Math.min(body.x, to))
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

  // ---- Every Claw'd ----
  // There can be several Claw'ds ("Number of Claw'ds"), and each can do everything. The
  // variables at the top of activate (body, trip, mood, drag...) hold whichever Claw'd is
  // loaded; `withPet` loads one, runs some code, and saves it again. Everything else
  // (the ledges, the panes, what Claude is doing, your typing) is shared.

  /** A new Claw'd's own state. The first is the original; the others drop in. */
  const freshPet = (index) => ({
    index,
    pettedUntil: 0, squashUntil: 0, dazedUntil: 0, hurtSince: null,
    trip: null, errand: null, chuteSince: null, barrier: null, homePane: null,
    body: null, dir: index % 2 ? -1 : 1, walking: false, mood: 'idle', moodSince: 0,
    goal: null, decideAt: 2 + index * 0.6, drag: null, hit: null, pastime: null,
    duo: null, duoAfter: 0, eggAfter: 0,
    egg: null, eggPane: null, arrived: 0, eggChecked: -index / 20,
    // So they don't all move in step, and don't all stand on the same spot by the cursor.
    lag: index ? Math.random() * 5 : 0,
    near: index ? Math.random() * 2 - 1 : 0,
  })
  /** The Claw'd in the variables now. */
  let current = null
  function save(p) {
    Object.assign(p, { pettedUntil, squashUntil, dazedUntil, hurtSince, trip, errand, chuteSince, barrier, homePane, body, dir, walking, mood, moodSince, goal, decideAt, drag, hit, pastime, duo, duoAfter, eggAfter, egg, eggPane, arrived, eggChecked })
  }
  function load(p) {
    ;({ pettedUntil, squashUntil, dazedUntil, hurtSince, trip, errand, chuteSince, barrier, homePane, body, dir, walking, mood, moodSince, goal, decideAt, drag, hit, pastime, duo, duoAfter, eggAfter, egg, eggPane, arrived, eggChecked } = p)
    current = p
  }
  /** Run `fn` with Claw'd `p` loaded, then put back whichever was loaded before. */
  function withPet(p, fn) {
    if (current === p) return fn()
    const before = current
    if (before) save(before)
    load(p)
    try {
      return fn()
    } finally {
      save(p)
      if (before) load(before)
    }
  }
  /** Do `fn` for every Claw'd in turn. */
  const eachPet = (fn) => pets.map((p) => withPet(p, fn))

  const pets = [freshPet(0)]
  load(pets[0])
  hit = makeHandle(pets[0])
  save(pets[0])

  /** As many Claw'ds as the setting says. The original is never the one taken away. */
  function syncPets() {
    const want = Math.max(1, Math.round(api.settings.get('clawds') ?? 1))
    while (pets.length < want) {
      const p = freshPet(pets.length)
      p.hit = makeHandle(p)
      pets.push(p)
    }
    for (const gone of pets.splice(want)) {
      gone.drag?.hold?.release()
      gone.hit.remove()
    }
  }

  /** Throw every Claw'd into the air at random. Not with reduced motion on. */
  function flingAll() {
    if (api.app.reducedMotion()) return { ok: false, message: "Reduced motion is on, so the Claw'ds stay where they are." }
    const toss = () => {
      // A random direction between 10 and 60 degrees off straight up, either way, a bit
      // faster the wider it goes so wide throws still get some height. About two in three
      // get a parachute, which opens on the way down (and slows the sideways drift).
      const chute = Math.random() < 0.65
      const angle = ((10 + Math.random() * 50) * Math.PI) / 180
      const speed = (1000 + Math.random() * 500) * (1 + (angle / Math.PI) * 1.2)
      const vx = (Math.random() < 0.5 ? -1 : 1) * Math.sin(angle) * speed
      const vy = -Math.cos(angle) * speed
      return { vx, vy, on: null, thrown: true, chute, open: false, fell: 0, dive: null }
    }
    const count = eachPet(() => {
      if (drag || !body) return 0
      // Whatever trip or errand it was on ends here.
      trip = errand = goal = hurtSince = null
      Object.assign(body, toss())
      decideAt = now + 3
      return 1
    }).reduce((a, b) => a + b, 0)
    lastBusy = now
    if (!count) return { ok: false, message: "No Claw'd is on screen to fling." }
    return { ok: true, message: `Flung ${count} Claw'd${count === 1 ? '' : 's'}.` }
  }

  overlay.onFrame((seconds) => {
    now += seconds
    const ctx = overlay.canvas()
    ctx.clearRect(0, 0, overlay.width, overlay.height)

    const busy = api.app.activity().kind !== 'idle'
    workingSince = busy ? (workingSince ?? now) : null

    syncPets()
    // A viewer of Claw'd's is open: everyone waits out of sight (and out of the way).
    if (viewing) {
      for (const p of pets) p.hit.style.display = 'none'
      return
    }
    // The portals torn through dividers, by any Claw'd.
    portals = portals.filter((p) => now - p.born < PORTAL_SECONDS)
    for (const p of portals) drawPortal(ctx, { ...p, unit: unit(), age: (now - p.born) / PORTAL_SECONDS })
    // The original last, so it stands in front.
    for (let i = pets.length - 1; i >= 0; i--) withPet(pets[i], () => petFrame(ctx, seconds))
  })

  /** One Claw'd's frame, with it loaded: what it's doing, moving it, and drawing it. */
  function petFrame(ctx, seconds) {
    // Over the fall.
    if (hurtSince !== null && now - hurtSince >= HURT_SECONDS) {
      hurtSince = null
      decideAt = now + 2
    }
    keepDuo()
    lookForEgg()
    const next = currentMood()
    // Work, typing or sleep take one of them away from a duo.
    if (duo && !duo.forced && next !== 'idle' && next !== 'egg') endDuo()
    if (next !== mood) {
      mood = next
      moodSince = now
      goal = null
      if (pastime) endPastime()
      decideAt = now + 2
    }

    const u = unit()
    const still = api.app.reducedMotion()
    if (!body && composer) {
      // The original starts at the right of the message box; the others drop in along it.
      body = current.index === 0
        ? { x: composer.x + composer.width - 20 * u, y: composer.y, vx: 0, vy: 0, on: 'composer' }
        : { x: composer.x + 20 * u + Math.random() * Math.max(0, composer.width - 40 * u), y: composer.y - (20 + Math.random() * 40) * u, vx: 0, vy: 0, on: null }
    }
    // The "/" list only gets in the way of a Claw'd in the chat.
    const hidden = !body || !panes.length || (covered && paneAt(body.x, body.y - 6 * u) === chatPane)

    hit.style.display = !hidden && api.settings.get('clickable') ? '' : 'none'
    if (hidden) return
    // Picked up: that's the end of lying there.
    if (drag?.moved) hurtSince = null
    // Off on a trip, picked up, or knocked off the ledge: the pastime is over.
    if (pastime && (trip || errand || drag || body.on === null || !api.settings.get('pastimes'))) endPastime()

    if (still) trip = errand = null
    // `peak` is the highest point since Claw'd last stood on something (or had hold of
    // something): how far there is to fall.
    if (trip || drag?.moved) body.peak = null
    if (trip) travel(seconds)
    else if (!drag?.moved) {
      // Laid out or brushing off: going nowhere.
      if (hurtSince === null) move(seconds)
      else walking = false
      if (body.on === null) body.peak = Math.min(body.peak ?? body.y, body.y)
      // From this high up, Claw'd flops where they land: no bouncing.
      const splat = api.settings.get('fallHurt') ? api.settings.get('fallHurtHeight') : Infinity
      const impact = stepBody(body, platforms, seconds, { width: overlay.width, ceiling: 10 * u, still, splat })
      if (impact > 250) squashUntil = now + 0.15
      if (impact > HARD_LANDING) dazedUntil = now + 1.5
      // A parachute (or the like) makes it a soft landing from wherever it is.
      if (body.open) body.peak = body.y
      // Knocked into the air again: no more lying about.
      if (body.on === null) hurtSince = null
      else if (body.peak != null) {
        // Landed for good. Too far down?
        if (!still && body.y - body.peak >= splat) {
          hurtSince = now
          dazedUntil = 0
          goal = null
        }
        body.peak = null
      }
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

    // A divider pushing back, when dragged at it too slowly.
    if (drag?.moved && barrier) drawBarrier(ctx, { ...barrier, unit: u, t: now })

    glowUnderfoot(ctx)

    // The climbing gear (see gear.js): set up, climbed, then put away, behind Claw'd.
    const gear = trip && ['raise', 'climb', 'stepOff'].includes(trip.phase) ? gearOf(trip) : null
    if (gear) {
      const k = trip.phase === 'raise' ? 0 : trip.phase === 'climb' ? (trip.k ?? 0) : 1
      gear.draw(ctx, { x: trip.startX, topX: trip.topX ?? trip.startX, bottom: trip.floor, top: trip.toFloor, feet: body.y, feetX: body.x, dir, unit: u, phase: trip.phase, t: trip.t, k, still })
    }
    const climbPose = gear && trip.phase === 'climb' ? (gear.pose ?? 'climbing') : null

    chuteSince = body.open && !drag?.moved ? (chuteSince ?? now) : null
    // Each fall picks what to float down on (pastimes.js): parachute, umbrella or balloons.
    if (body.open && !body.canopy) body.canopy = pickCanopy()
    if (body.on !== null) body.canopy = null
    const chute = chuteSince === null ? 0 : Math.min(1, 0.3 + (now - chuteSince) * 4)
    // A parachute swings a little from side to side.
    const sway = chute ? Math.round(Math.sin(now * 3) * 2) * u : 0

    const door = trip && ['opening', 'through', 'closing'].includes(trip.phase) ? doorFrame(trip.phase, trip.t) : null
    const doorway = door && { ...door, x: trip.divider, floor: trip.floor, side: trip.side, unit: u }
    if (doorway) drawDoor(ctx, { ...doorway, layer: 'back' })

    // With an egg, Claw'd faces the roomier side, so its props turn up inside the pane.
    const arena = mood === 'egg' && panes.find((p) => p.id === homePane)
    if (arena) dir = body.x < arena.x + arena.width / 2 ? 1 : -1
    // Except in a duo egg, where the two face each other.
    const pair = mood === 'egg' && duo?.ready ? duo : null
    if (pair) dir = pair.with.indexOf(current) ? -1 : 1

    // A pastime under way (pastimes.js) poses the arms, lifts the body and adds props.
    const fun = pastime?.ready && mood === 'idle' ? PASTIMES[pastime.name] : null
    // `drop` is how far below the feet the window ends (for a fishing line), `seed` varies
    // what happens from one go to the next.
    const f = fun && { t: (now - pastime.since) * (still ? 0.25 : 1), still, role: Math.max(0, pastime.with?.indexOf(current) ?? 0), drop: (overlay.height - body.y) / u, seed: Math.floor(pastime.since * 10) + current.index }
    // An egg that's really on screen counts as discovered. (Its props are put away while
    // parachuting or climbing.)
    const playing =
      mood !== 'egg' || !egg ? null
      : typeof egg === 'string' ? egg
      : (egg.id ?? outfitKey(outfitPanel.get(egg), egg))
    if (playing && !chute && climbPose !== 'climbing' && !discovered.has(playing)) {
      discovered.add(playing)
      api.settings.set('discoveredEggs', [...discovered])
    }
    drawClawd(ctx, {
      x: body.x + sway,
      floor: body.y,
      unit: u,
      mood,
      extra:
        mood === 'egg'
          ? (kit) => {
              // Both of a duo run on the same clock.
              const own = pair ? { ...kit, role: pair.with.indexOf(current), t: now - pair.since } : kit
              if (typeof egg === 'string') drawEgg(egg, own)
              else drawOutfit(egg, own)
            }
          : fun?.draw
            ? (kit) => fun.draw(kit, f)
            : undefined,
      // Getting over a fall is timed from the landing itself.
      t: mood === 'hurt' ? now - (hurtSince ?? now) : (now - moodSince + current.lag) * (still ? 0.25 : 1),
      dir,
      walking: walking && !fun?.rides,
      petted: now < pettedUntil && mood !== 'hurt',
      still,
      air: body.on === null && !chute && trip?.phase !== 'through' && climbPose !== 'climbing',
      chute,
      canopy: body.canopy,
      climbing: climbPose === 'climbing',
      squash: now < squashUntil,
      tired: workingSince !== null && now - workingSince > TIRED_AFTER && followsClaude(),
      look: fun?.look ?? lookAtMouse(body.x, body.y - 6 * u),
      arms: fun?.arms?.(f.t, f),
      // An outfit with something underfoot lifts Claw'd onto it.
      bounce: mood === 'egg' && typeof egg === 'object' && egg ? raise(egg) : (fun?.bounce?.(f.t, f) ?? 0),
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
  }

  /** Is the wardrobe open? The Claw'ds hide meanwhile, so they don't walk over it. */
  let viewing = 0

  /**
   * The wardrobe: everything Claw'd can wear and get up to, side by side. The outfits,
   * each climbing gear (live, then stopped at four moments of a climb), each pastime, and
   * each thing to float down on. `start` scrolls to a part: outfits, gear, pastimes, down.
   * A second tab (`eggs`) holds the easter eggs by panel: the ones that have played are
   * shown, and the rest are covered until clicked.
   */
  function showWardrobe(start) {
    api.ui.showViewer({
      title: "Claw'd's wardrobe",
      mount(el) {
        const root = document.createElement('div')
        root.className = 'clawd-showcase'
        const ratio = window.devicePixelRatio || 1
        const cards = []

        // ---- Two tabs. The covered easter eggs start covered every time it's opened. ----
        const tabs = document.createElement('div')
        tabs.className = 'clawd-tabs'
        tabs.setAttribute('role', 'tablist')
        root.append(tabs)
        const pages = []
        const showPage = (chosen) => {
          for (const { tab, page } of pages) {
            page.hidden = page !== chosen
            tab.setAttribute('aria-selected', String(page === chosen))
          }
        }
        const addPage = (title) => {
          const tab = document.createElement('button')
          tab.type = 'button'
          tab.className = 'tk-button'
          tab.setAttribute('role', 'tab')
          tab.textContent = title
          const page = document.createElement('div')
          page.setAttribute('role', 'tabpanel')
          tab.addEventListener('click', () => showPage(page))
          tabs.append(tab)
          root.append(page)
          pages.push({ tab, page })
          return page
        }
        const wardrobePage = addPage('Wardrobe')
        const eggPage = addPage('Easter eggs')
        showPage(start === 'eggs' ? eggPage : wardrobePage)

        const section = (title, key) => {
          const h = document.createElement('h3')
          h.textContent = title
          h.dataset.section = key
          const grid = document.createElement('div')
          grid.className = 'clawd-wardrobe'
          wardrobePage.append(h, grid)
          return grid
        }
        const card = (grid, label, width, height, draw, wide) => {
          const fig = document.createElement('figure')
          fig.className = 'clawd-card' + (wide ? ' clawd-card-wide' : '')
          const canvas = document.createElement('canvas')
          canvas.width = width * ratio
          canvas.height = height * ratio
          canvas.style.width = `${width}px`
          const caption = document.createElement('figcaption')
          caption.textContent = label
          fig.append(canvas, caption)
          grid.append(fig)
          cards.push({ ctx: canvas.getContext('2d'), width, height, draw, page: grid.closest('[role="tabpanel"]') })
          return { fig, caption }
        }
        const ink = getComputedStyle(el).color
        const U = 3
        const ground = (ctx, x, y, w) => {
          ctx.fillStyle = '#8a93a0'
          ctx.fillRect(x, y, w, 3)
        }

        // ---- Outfits: one for each mood ----
        const outfits = section('Outfits', 'outfits')
        for (const [name, label] of Object.entries(MOODS)) {
          card(outfits, label, 156, 104, (ctx, s, still) => {
            // Delegating has helpers behind it, so it stands further right.
            drawClawd(ctx, { x: name === 'delegating' ? 108 : 72, floor: 100, unit: 4, mood: name, t: s, dir: 1, walking: false, petted: false, still })
          })
        }

        // ---- Climbing gear: a live climb, then four moments of one ----
        const FRAME = 150
        const H = 196
        const gearScene = (ctx, name, phase, tt, k, still) => {
          const g = GEAR[name]
          const floor = 186
          const top = 66
          const x = 40
          const topX = x + Math.tan(((g.angle ?? 0) * Math.PI) / 180) * (floor - top) * 0.6
          ground(ctx, 0, floor, FRAME)
          ground(ctx, topX - 28, top, 56)
          const feet =
            phase === 'raise'
              ? { x, y: floor - (g.lift ? g.lift(tt, U) : 0) }
              : phase === 'climb'
                ? climbPoint(g, { x, y: floor }, { x: topX, y: top }, k)
                : { x: topX, y: top }
          const d = topX < x ? -1 : 1
          g.draw(ctx, { x, topX, bottom: floor, top, feetX: feet.x, feet: feet.y, dir: d, unit: U, phase, t: tt, k: phase === 'raise' ? 0 : phase === 'climb' ? k : 1, still })
          drawClawd(ctx, {
            x: feet.x, floor: feet.y, unit: U, mood: 'idle', t: tt, dir: d, walking: false, petted: false, still,
            air: phase === 'climb' && g.pose === 'held', climbing: phase === 'climb' && g.pose === 'climbing',
          })
        }
        const gears = section('Climbing gear', 'gear')
        for (const name of Object.keys(GEAR)) {
          const g = GEAR[name]
          const rise = 120
          const climb = rise / g.climbSpeed(rise, api.settings.get('speed'))
          const moments = [
            ['getting ready', 'raise', g.raise * 0.7, 0],
            ['on the way', 'climb', climb * 0.35, 0.35],
            ['nearly there', 'climb', climb * 0.75, 0.75],
            ['up!', 'stepOff', g.fade * 0.3, 1],
          ]
          card(gears, `${g.label}${g.angle ? ` (reaches ${g.angle}° to the side)` : ''}`, FRAME * 5, H, (ctx, s, still) => {
            const frames = [['live'], ...moments]
            frames.forEach(([label, phase, tt, k], i) => {
              ctx.save()
              ctx.translate(i * FRAME, 0)
              ctx.beginPath()
              ctx.rect(0, 0, FRAME, H)
              ctx.clip()
              if (i === 0) {
                // The whole climb, over and over, with a pause at the end.
                const cycle = g.raise + climb + g.fade + 0.8
                const c = s % cycle
                if (c < g.raise) gearScene(ctx, name, 'raise', c, 0, still)
                else if (c < g.raise + climb) gearScene(ctx, name, 'climb', c - g.raise, (c - g.raise) / climb, still)
                else gearScene(ctx, name, 'stepOff', Math.min(c - g.raise - climb, g.fade), 1, still)
              } else gearScene(ctx, name, phase, tt, k, still)
              ctx.fillStyle = ink
              ctx.font = '11px sans-serif'
              ctx.fillText(label, 6, 14)
              if (i) {
                ctx.fillStyle = '#8a93a0'
                ctx.fillRect(0, 22, 1, H - 30)
              }
              ctx.restore()
            })
          }, true)
        }

        // ---- Pastimes ----
        const fun = section('Pastimes', 'pastimes')
        for (const [name, p] of Object.entries(PASTIMES)) {
          card(fun, p.label, 220, 210, (ctx, s, still) => {
            const f = (role) => ({ t: s, still, role })
            const pose = (x, floorY, d, role) => ({
              x, floor: floorY, unit: U, mood: 'idle', t: s, dir: d, walking: false, petted: false, still,
              look: p.look, arms: p.arms?.(s, f(role)), bounce: p.bounce?.(s, f(role)) ?? 0,
              extra: p.draw ? (kit) => p.draw(kit, f(role)) : undefined,
            })
            if (p.social) {
              ground(ctx, 0, 150, 220)
              drawClawd(ctx, pose(86, 150, 1, 0))
              drawClawd(ctx, pose(134, 150, -1, 1))
            } else if (p.spot === 'edge') {
              // Out over the end of a ledge, line dangling below.
              ground(ctx, 0, 90, 118)
              drawClawd(ctx, pose(100, 90, 1, 0))
            } else if (p.rides) {
              ground(ctx, 0, 150, 220)
              const k = still ? 0 : Math.sin(s * 1.2)
              drawClawd(ctx, pose(110 + k * 70, 150, Math.cos(s * 1.2) >= 0 ? 1 : -1, 0))
            } else {
              ground(ctx, 0, 150, 220)
              drawClawd(ctx, pose(110, 150, 1, 0))
            }
          })
        }

        // ---- Ways down ----
        const down = section('Ways down', 'down')
        for (const [canopy, label] of [['parachute', 'Parachute'], ['umbrella', 'Umbrella'], ['balloons', 'Balloons']]) {
          card(down, label, 160, 160, (ctx, s, still) => {
            const sway = still ? 0 : Math.round(Math.sin(s * 3) * 2) * U
            const fall = still ? 0 : (s * 18) % 30
            drawClawd(ctx, { x: 80 + sway, floor: 128 + fall, unit: U, mood: 'idle', t: s, dir: 1, walking: false, petted: false, still, chute: 1, canopy })
          })
        }

        // ---- Easter eggs, by panel. Undiscovered ones aren't drawn or named until their
        // card is clicked; that's only a peek, and doesn't mark them discovered. ----
        let number = 0
        const groups = document.createElement('div')
        groups.className = 'clawd-egg-groups'
        eggPage.append(groups)
        /** One panel's eggs: `items` are { key (as in `discovered`), label, extra }, with
         * `gap` for the ones two Claw'ds do. */
        const addGroup = (title, items) => {
          const found = items.filter(({ key }) => discovered.has(key)).length
          const heading = document.createElement('h3')
          heading.textContent = `${title} (${found} of ${items.length} discovered)`
          const grid = document.createElement('div')
          grid.className = 'clawd-wardrobe'
          const box = document.createElement('div')
          box.className = 'clawd-egg-group'
          box.append(heading, grid)
          groups.append(box)
          for (const { key, label, extra, bounce, gap } of items) {
            let revealed = discovered.has(key)
            let since = null
            const { fig, caption } = card(grid, revealed ? label : '???', 190, 146, (ctx, s, still) => {
              if (!revealed) return
              since ??= s
              // From the start each time round, as long as a real visit's egg stays on.
              const t = (s - since) % 14
              ground(ctx, 0, 130, 190)
              const clawd = (x, dir, draw) => drawClawd(ctx, { x, floor: 130, unit: U, mood: 'egg', t, dir, walking: false, petted: false, still, extra: draw, bounce })
              if (!gap) return clawd(76, 1, extra)
              for (const role of [0, 1]) clawd(95 + (role - 0.5) * gap * U, role ? -1 : 1, (kit) => extra({ ...kit, role }))
            })
            number++
            if (revealed) continue
            fig.classList.add('clawd-secret')
            const cover = document.createElement('button')
            cover.type = 'button'
            cover.className = 'clawd-reveal'
            cover.textContent = 'Click to reveal'
            cover.setAttribute('aria-label', `Reveal easter egg ${number}`)
            cover.addEventListener('click', () => {
              revealed = true
              caption.textContent = label
              cover.remove()
            })
            fig.append(cover)
          }
        }
        // A plugin that's been deleted takes its eggs with it, as they're saved in its
        // folder. Forget the notes kept here about its designed outfits too.
        forgetDeleted()
        for (const group of EGG_GROUPS) {
          addGroup(group.panel, group.eggs.map(({ id, name, duo }) => ({
            key: id,
            label: duo ? `${name} (two Claw'ds)` : name,
            extra: (kit) => drawEgg(id, kit),
            gap: DUOS[id]?.gap,
          })))
        }

        // Then other plugins' own eggs, read from where they're saved: the hand-made ones,
        // then the outfits Claude designed. Looking never starts a design.
        let closed = false
        const plugins = api.plugins.list().filter((p) => !p.builtIn)
        hand.load().then(async () => {
          const themes = api.settings.get('outfitThemes', [])
          const panels = new Set([...plugins.map((p) => `${p.name}.panel`), ...api.settings.get('outfitPanels', []), ...themes].map(hand.designPanel))
          const designable = [...panels].filter((panel) => paneEgg(panel) === 'tourist').sort()
          let made = await Promise.all(designable.map(async (panel) => ({ panel, outfits: await designed.saved(panel) })))
          made = made.filter(({ outfits }) => outfits.length)
          if (closed) return
          const designedItems = ({ panel, outfits }) => outfits.map((outfit) => ({
            key: outfitKey(panel, outfit),
            label: outfit.name,
            extra: (kit) => drawOutfit(outfit, kit),
            bounce: raise(outfit),
          }))
          for (const { plugin, eggs } of hand.packs()) {
            const theme = eggs.every((e) => e.theme)
            // Outfits designed to go with a plugin's hand-made eggs share its section.
            const extra = made.filter(({ panel }) => ownerOf(panel, plugins)?.name === plugin.name)
            made = made.filter((entry) => !extra.includes(entry))
            addGroup(theme ? `${plugin.displayName} theme` : plugin.displayName, [
              ...eggs.map((e) => ({
                key: e.id,
                label: [e.name, e.partnerFrames && "(two Claw'ds)", e.when && `(${e.when})`].filter(Boolean).join(' '),
                extra: (kit) => drawOutfit(e, kit),
                gap: e.partnerFrames ? e.gap : undefined,
              })),
              ...extra.flatMap(designedItems),
            ])
          }
          for (const entry of made) {
            const owner = ownerOf(entry.panel, plugins)
            const rest = entry.panel.slice(owner.name.length + 1)
            const title = themes.includes(entry.panel) ? `${owner.displayName} theme` : rest === 'panel' ? owner.displayName : `${owner.displayName}: ${rest}`
            addGroup(title, designedItems(entry))
          }
        })

        el.append(root)
        if (start && start !== 'eggs') root.querySelector(`[data-section="${start}"]`)?.scrollIntoView()
        viewing++
        let frame = 0
        const draw = (ms) => {
          const still = api.app.reducedMotion()
          const s = (ms / 1000) * (still ? 0.25 : 1)
          for (const c of cards) {
            if (c.page.hidden) continue
            c.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
            c.ctx.clearRect(0, 0, c.width, c.height)
            c.draw(c.ctx, s, still)
          }
          frame = requestAnimationFrame(draw)
        }
        frame = requestAnimationFrame(draw)
        return () => {
          closed = true
          cancelAnimationFrame(frame)
          root.remove()
          viewing--
        }
      },
    })
  }

  api.commands.register({ id: 'wardrobe', title: "Claw'd: show wardrobe (outfits, climbing gear, pastimes)", run: () => showWardrobe() })
  /** Have Claude design the outfits for a panel or theme again (default: the panel Claw'd
   * is in, or the theme where that panel has none of its own, as in the chat). */
  function redesign(id) {
    const theme = api.themes.current()
    const panel = homePane?.dataset?.tkPanel
    const target = id ?? (paneEgg(panel) ? panel : theme)
    const isTheme = target === theme || api.settings.get('outfitThemes', []).includes(target)
    const problem = designed.redesign(hand.designPanel(target), isTheme)
    api.notifications.info(problem ?? "Claw'd is having new outfits designed. The old ones stay on until they're ready.")
  }
  api.commands.register({ id: 'redesign', title: "Claw'd: Redesign the easter eggs here", run: () => redesign() })
  api.slashCommands.register({
    name: 'clawd',
    description: "See all of Claw'd's outfits, \"tricks\" for the climbing gear and pastimes, \"eggs\" for the easter eggs, or \"redesign\" the outfits for where Claw'd is",
    argumentHint: '[tricks | eggs | redesign [panel or theme id]]',
    run: (args) => {
      const [word, panel] = args.trim().split(/\s+/)
      if (word === 'redesign') redesign(panel || undefined)
      else if (word === 'tricks' || word === 'gear') showWardrobe('gear')
      else if (word === 'eggs') showWardrobe('eggs')
      else showWardrobe()
    },
  })
  api.commands.register({
    id: 'visit',
    title: "Claw'd: visit another pane",
    run: () => {
      lastBusy = now
      const went = eachPet(() => {
        const here = body && platforms.find((p) => p.key === body.on)
        return !api.app.reducedMotion() && !!here && !trip && visitSomewhere()
      })
      if (!went.some(Boolean)) {
        api.notifications.info("Claw'd can't take a door right now: it needs a pane next to this one, and motion turned on.")
      }
    },
  })
  api.commands.register({
    id: 'climb',
    title: "Claw'd: climb something",
    run: () => {
      lastBusy = now
      const climbed = eachPet(() => !api.app.reducedMotion() && !trip && climbSomething())
      if (!climbed.some(Boolean)) {
        api.notifications.info("Nothing to put a ladder to: Claw'd needs something high above, in a place the Climb around setting allows.")
      }
    },
  })
  // A button in the title bar that flings everyone, when the setting is on.
  let flingButton = null
  const showFlingButton = () => {
    const want = !!api.settings.get('flingButton')
    if (want === !!flingButton) return
    if (want) {
      flingButton = api.actions.register({
        id: 'fling',
        slot: 'titlebar',
        title: "Fling the Claw'ds",
        // A throw: an arc with an arrowhead at the end.
        icon: 'M4 20C6 12 11 7 19 6M14 3l5 3-3 5',
        run: () => {
          const { ok, message } = flingAll()
          if (!ok) api.notifications.info(message)
        },
      })
    } else {
      flingButton.dispose()
      flingButton = null
    }
  }
  showFlingButton()
  api.settings.onDidChange(showFlingButton)
  api.commands.register({
    id: 'fling',
    title: "Claw'd: fling everyone",
    run: () => {
      const { ok, message } = flingAll()
      if (!ok) api.notifications.info(message)
    },
  })
  api.commands.register({
    id: 'pet',
    title: "Claw'd: pet",
    run: () => {
      eachPet(() => (pettedUntil = now + PET_HOLD))
      lastBusy = now
    },
  })
}
