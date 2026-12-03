// Easter eggs Claude designs for plugins' panels and themes: all of the outfits, or, where
// there are hand-made ones, enough more to make up the number. A theme works as a panel
// does below, under its theme id.
//
// When Claw'd stands in another plugin's panel, it starts the "egg" background task
// (declared in plugin.json): Claude reads that plugin and answers with an outfit. The
// outfit is data, never code: frames of rectangles [x, y, w, h, "#rrggbb"], checked here
// before anything is drawn. It's saved in the other plugin's folder
// (<plugin>/.tinkr/clawd/<panel>.json), so removing that plugin removes its egg too.
// There are as many outfits per panel as the "Easter egg outfits" setting says (3 by
// default), all designed in one run; each visit, each Claw'd wears one of them.
// Claw'd wears "tourist" until the outfit is ready.

/** The recommended size of an outfit, relative to the top of Claw'd's head (units). It
 * may reach past this (a long fishing line, something far overhead): Claw'd is drawn over
 * the whole window, so nothing clips it short of the window's edges. */
export const BOUNDS = { minX: -16, maxX: 20, minY: -22, maxY: 14 }
/** The furthest a rectangle may reach at all: far past any window, only to keep out nonsense. */
export const LIMIT = 600
const MAX_FRAMES = 4
const MAX_RECTS = 80
const FRAME_MS = { min: 100, max: 2000, default: 400 }
/** Wait this long before the one automatic retry after a failed design. */
const RETRY_AFTER_MS = 60_000
const COLOR = /^#[0-9a-f]{6}([0-9a-f]{2})?$/
/** An outfit with more than this share of its rectangles unusable is thrown away. */
const MAX_DROPPED = 0.25

// Kept simple: checkOutfit is what counts, whatever the schema lets through.
const RECT = { type: 'array', items: { type: ['integer', 'string'] }, description: '[x, y, w, h, "#rrggbb"]' }
/** The shape Claude must answer with (the run's JSON schema). */
export const OUTFIT_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string', description: 'A short name for the outfit, e.g. "chef".' },
    frameMs: { type: 'integer', description: `Milliseconds each frame shows (${FRAME_MS.min} to ${FRAME_MS.max}).` },
    frames: {
      type: 'array',
      description: `1 to ${MAX_FRAMES} frames of at most ${MAX_RECTS} rectangles each.`,
      items: { type: 'array', items: RECT },
    },
  },
  required: ['name', 'frames'],
  additionalProperties: false,
}

/**
 * The outfit in `value`, cleaned, or a string saying what's wrong. Nothing from a session
 * is trusted: only whole numbers within LIMIT and plain colours get through. A design run
 * costs the user something, so one stray rectangle doesn't lose the whole outfit: it's
 * trimmed to the edge, or left out if it can't be read.
 */
export function checkOutfit(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 'not an object'
  const name = typeof value.name === 'string' ? value.name.slice(0, 40) : 'outfit'
  const frameMs = value.frameMs === undefined ? FRAME_MS.default : value.frameMs
  if (!Number.isInteger(frameMs) || frameMs < FRAME_MS.min || frameMs > FRAME_MS.max) return `frameMs must be ${FRAME_MS.min} to ${FRAME_MS.max}`
  const frames = value.frames
  if (!Array.isArray(frames) || frames.length < 1 || frames.length > MAX_FRAMES) return `frames must be a list of 1 to ${MAX_FRAMES}`
  const clean = []
  let total = 0
  let dropped = 0
  for (const [i, frame] of frames.entries()) {
    if (!Array.isArray(frame) || frame.length > MAX_RECTS) return `frame ${i + 1} must be a list of at most ${MAX_RECTS} rectangles`
    const rects = frame.map(cleanRect).filter(Boolean)
    total += frame.length
    dropped += frame.length - rects.length
    clean.push(rects)
  }
  if (dropped > total * MAX_DROPPED) return `${dropped} of ${total} rectangles are unusable`
  if (clean.every((frame) => frame.length === 0)) return 'every frame is empty'
  return { name, frameMs, frames: clean }
}

/** A rectangle trimmed to LIMIT, its colour written in full, or null if there's nothing to draw. */
function cleanRect(rect) {
  if (!Array.isArray(rect) || rect.length !== 5 || typeof rect[4] !== 'string') return null
  // The run's schema lets numbers arrive as text.
  const [x, y, w, h] = rect.slice(0, 4).map((n) => (typeof n === 'number' || (typeof n === 'string' && n.trim()) ? Number(n) : NaN))
  if (![x, y, w, h].every(Number.isInteger) || w < 1 || h < 1) return null
  let color = rect[4].trim().toLowerCase()
  if (/^#[0-9a-f]{3}$/.test(color)) color = color.replace(/[0-9a-f]/g, '$&$&')
  if (!COLOR.test(color)) return null
  const [left, top] = [Math.max(x, -LIMIT), Math.max(y, -LIMIT)]
  const [right, bottom] = [Math.min(x + w, LIMIT), Math.min(y + h, LIMIT)]
  return right > left && bottom > top ? [left, top, right - left, bottom - top, color] : null
}

/** The ground, in an outfit's coordinates: where Claw'd's feet end. */
const FEET = 10

/**
 * How far (units) to lift Claw'd so that whatever a designed outfit puts under the feet
 * (a skateboard, a cloud) rests on the ground instead of sinking into it. Hand-made eggs
 * (they have an id) are drawn as their maker placed them.
 */
export const raise = (outfit) =>
  // Something reaching past the recommended size is meant to hang below the ground.
  outfit.id ? 0 : Math.max(0, ...outfit.frames.flat().map(([, y, , h]) => y + h).filter((end) => end <= BOUNDS.maxY).map((end) => end - FEET))

/** Draw an outfit with the helpers drawClawd hands out (r mirrors with Claw'd's facing). */
export function drawOutfit(outfit, { r, t, top, still, role = 0 }) {
  // The second Claw'd of a duo egg has frames of its own.
  const second = role === 1 && !!outfit.partnerFrames
  const frames = second ? outfit.partnerFrames : outfit.frames
  const index = Math.floor((t * 1000) / outfit.frameMs) % frames.length
  // Reduced motion holds one frame: the outfit's own choice, if it has one.
  const frame = still ? ((second ? outfit.partnerStillFrame : outfit.stillFrame) ?? frames[0]) : frames[index]
  for (const [x, y, w, h, color] of frame) r(x, top + y, w, h, color)
}

/** The file an outfit is kept in, inside the other plugin's folder. */
export const outfitPath = (panel) => `.tinkr/clawd/${panel.replace(/[^A-Za-z0-9._-]/g, '_')}.json`

/** The (non-built-in) plugin a panel belongs to: the longest name that prefixes "<name>.". */
export function ownerOf(panel, plugins) {
  let best = null
  for (const p of plugins) {
    if (p.builtIn || !panel.startsWith(`${p.name}.`)) continue
    if (!best || p.name.length > best.name.length) best = p
  }
  return best
}

/** How many outfits to design for each panel: the "Easter egg outfits" setting. */
const MAX_OUTFITS = 6
/** The shape Claude must answer with: several outfits at once. */
const schemaFor = (count) => ({
  type: 'object',
  properties: {
    outfits: { type: 'array', description: `${count} different outfits.`, items: OUTFIT_SCHEMA },
  },
  required: ['outfits'],
  additionalProperties: false,
})

/** The saved outfits in a file's text: a { outfits } list, or one outfit from before. */
function savedOutfits(text, warn) {
  const value = safeParse(text)
  const list = Array.isArray(value?.outfits) ? value.outfits : value ? [value] : []
  const out = []
  for (const item of list.slice(0, MAX_OUTFITS)) {
    const outfit = checkOutfit(item)
    if (typeof outfit === 'object') out.push(outfit)
    else warn(outfit)
  }
  return out
}

function prompt(panel, plugin, count, have, theme) {
  const { minX, maxX, minY, maxY } = BOUNDS
  const others = have.length ? ` It already has ${have.map((name) => `"${name}"`).join(', ')}: make the new ones different ideas.` : ''
  return [
    `Claw'd is a small pixel-art pet: an orange (#d97757) block 12 units wide and 8 tall, with two black eyes, little arms and four short legs. ${theme ? `The app is wearing the color theme "${panel}"` : `It is visiting the panel "${panel}"`} of the plugin "${plugin.displayName}" (folder: this one).`,
    `Read this plugin's files (start with plugin.json, then ${theme ? 'the theme\'s colors, pictures and styles) to see what the theme looks and feels like' : `the code that draws the panel "${panel}") to see what the panel is about`}. Then design ${count} different outfit${count === 1 ? '' : 's'} for Claw'd that fit it: a hat, a prop to hold, a costume, something going on in the air around it. Each should be its own idea, playful and recognisable at a tiny size.${others}`,
    `Coordinates are in units, relative to the top-left of Claw'd's head: x = 0 is the middle of the body, which spans x -6..6 and y 0..8; the eyes are at about x -3 and x 3, y 1..3; arms at x -8 and x 6, y 3..5; legs y 8..10. Negative y is above the head. Rectangles are [x, y, w, h, "#rrggbb"], with whole numbers and w, h >= 1. The recommended size is x ${minX}..${maxX} and y ${minY}..${maxY}; keep the costume inside it, but something may reach well past it when the idea calls for it (a line dangling far below, a kite high above), up to ${LIMIT} units. Rectangles are drawn in order over Claw'd, so later ones cover earlier ones. Don't cover the eyes. Claw'd's feet end at y = ${FEET}, which is the ground. If something goes under the feet (a skateboard, a hoverboard, a cloud, a boat), draw it between y = ${FEET} and y = ${maxY} and Claw'd is lifted to stand on it. Anything else that ends in that band lifts Claw'd too, so end it above y = ${FEET}, or past y = ${maxY} if it is meant to hang below the ground.`,
    `Give each outfit 1 to ${MAX_FRAMES} frames (at most ${MAX_RECTS} rectangles each) for a small loop of animation (steam rising, a blink of light, a wobble), and frameMs for how long each shows. Don't write any files: just answer with the outfits.`,
  ].join('\n\n')
}

/**
 * The made eggs, for index.js. `egg(panel, seed)` answers at once: one of the panel's
 * outfits (`seed` picks which, so it stays the same for a visit), or null (wear "tourist").
 * Behind it, it loads the saved outfits and, when there are fewer than the setting asks
 * for, starts a run for the rest: at most one per panel at a time, and one retry per
 * session after a failure. `taken(panel)` names the hand-made eggs a panel has already:
 * each counts towards the number asked for.
 */
export function madeEggs(api, taken = () => []) {
  const background = api.agent?.background
  /** panel or theme id -> { theme, outfits, loaded, loading, busy, job, failures, retryAt, stopped } */
  const known = new Map()
  const entryFor = (panel) => {
    if (!known.has(panel)) known.set(panel, { outfits: [], loaded: false, loading: false, busy: false, job: null, failures: 0, retryAt: 0, stopped: false })
    return known.get(panel)
  }
  /** How many outfits to design for a panel: none once its hand-made ones are enough. */
  const wanted = (panel) =>
    Math.max(0, Math.max(1, Math.min(MAX_OUTFITS, Math.round(api.settings.get('eggCount') ?? 3))) - taken(panel).length)
  const usable = () => !!background && background.status('egg') === 'allowed'
  /** One of the outfits worn, chosen by `seed`; the setting may have lowered how many. */
  const pick = (panel, entry, seed) => {
    const list = entry.outfits.slice(0, wanted(panel))
    return list.length ? list[Math.abs(Math.floor(seed)) % list.length] : null
  }

  function egg(panel, seed = 0, theme = false) {
    if (!panel || !wanted(panel)) return null
    if (!usable()) return known.has(panel) ? pick(panel, known.get(panel), seed) : null
    const plugin = ownerOf(panel, api.plugins.list())
    if (!plugin) return null
    const entry = entryFor(panel)
    entry.theme = theme
    if (!entry.loaded && !entry.loading) load(panel, plugin, entry)
    else if (entry.loaded && !entry.busy && !entry.stopped && entry.outfits.length < wanted(panel)) {
      // Fewer than asked for (the setting went up, or a run failed): design the rest. After
      // a failure, once more a while later; a run the user stopped isn't restarted.
      if (entry.failures === 0 || (entry.failures === 1 && Date.now() >= entry.retryAt)) design(panel, plugin, entry)
    }
    return pick(panel, entry, seed)
  }

  async function load(panel, plugin, entry) {
    entry.loading = true
    try {
      const text = await background.readFile('egg', { plugin: plugin.name, path: outfitPath(panel) })
      if (text) entry.outfits = savedOutfits(text, (problem) => api.log.warn(`A saved outfit for ${panel} isn't usable (${problem}).`))
    } catch (err) {
      api.log.warn(`Couldn't read the outfits for ${panel}: ${err?.message ?? err}`)
    } finally {
      entry.loading = false
      entry.loaded = true
    }
    if (entry.outfits.length < wanted(panel)) design(panel, plugin, entry)
  }

  async function design(panel, plugin, entry, { loud = false, fresh = false } = {}) {
    // `busy` is set before the first await, so two calls in a row can't both start a run.
    if (entry.busy) return
    entry.busy = true
    try {
      const problem = await runDesign(panel, plugin, entry, fresh)
      if (problem === 'cancelled') entry.stopped = true
      else if (problem) {
        entry.failures++
        entry.retryAt = Date.now() + RETRY_AFTER_MS
        api.log.warn(`No outfits for ${panel}: ${problem}`)
      }
      if (loud) api.notifications.info(
        !problem ? `Claw'd has new outfits for ${plugin.displayName}: ${entry.outfits.map((o) => o.name).join(', ')}.`
        : problem === 'cancelled' ? "Claw'd's new outfits were stopped. The old ones stay."
        : `Claw'd's new outfits didn't work out (${problem}). The old ones stay.`)
    } finally {
      entry.busy = false
      entry.job = null
    }
  }

  /**
   * One run: null when the new outfits are on, else what went wrong ("cancelled" if
   * stopped). `fresh` replaces every outfit; otherwise only the missing ones are designed.
   */
  async function runDesign(panel, plugin, entry, fresh) {
    const keep = fresh ? [] : entry.outfits.slice(0, wanted(panel))
    const count = wanted(panel) - keep.length
    if (count <= 0) return null
    const have = [...taken(panel), ...keep.map((o) => o.name)]
    try {
      entry.job = await background.run('egg', { plugin: plugin.name, prompt: prompt(panel, plugin, count, have, entry.theme), schema: schemaFor(count) })
    } catch (err) {
      return err?.message ?? String(err)
    }
    const result = await entry.job.done
    if (result.cancelled) return 'cancelled'
    if (!result.ok) return result.error ?? 'the run failed'
    const made = []
    for (const item of Array.isArray(result.result?.outfits) ? result.result.outfits.slice(0, count) : []) {
      const outfit = checkOutfit(item)
      if (typeof outfit === 'object') made.push(outfit)
      else api.log.warn(`One new outfit for ${panel} didn't pass the checks: ${outfit}`)
    }
    if (!made.length) return 'no outfit passed the checks'
    entry.outfits = [...keep, ...made]
    try {
      await background.writeFile('egg', { plugin: plugin.name, path: outfitPath(panel) }, JSON.stringify({ outfits: entry.outfits }, null, 1))
    } catch (err) {
      api.log.warn(`Couldn't save the outfits for ${panel}: ${err?.message ?? err}`)
    }
    // Some didn't pass: the rest are tried again on a later visit, like after a failure.
    if (made.length < count) {
      entry.failures++
      entry.retryAt = Date.now() + RETRY_AFTER_MS
    }
    return null
  }

  /** Design the panel's outfits again; the old ones are worn until the new ones are ready. */
  function redesign(panel, theme = false) {
    if (!background) return "This version of Tinkr can't run background tasks."
    const status = background.status('egg')
    if (status !== 'allowed') return `Claw'd's "egg" task isn't allowed (${status}). You can allow it in the Plugins panel.`
    const plugin = panel && ownerOf(panel, api.plugins.list())
    if (!plugin) return "That isn't another plugin's panel or theme: only plugins' panels and themes get designed outfits."
    if (!wanted(panel)) return `${plugin.displayName} has enough hand-made eggs here already.`
    const entry = entryFor(panel)
    if (entry.busy) return `Claw'd is already designing outfits for ${plugin.displayName}.`
    // Asked for by name: forget earlier failures and stops.
    Object.assign(entry, { theme, failures: 0, stopped: false })
    design(panel, plugin, entry, { loud: true, fresh: true })
    return null
  }

  /** The outfits a panel has now, for the wardrobe. Only reads: never starts a design. */
  async function saved(panel) {
    const plugin = ownerOf(panel, api.plugins.list())
    if (!plugin || !wanted(panel)) return []
    const have = known.get(panel)
    if (have?.outfits.length) return have.outfits.slice(0, wanted(panel))
    if (!usable()) return []
    try {
      const text = await background.readFile('egg', { plugin: plugin.name, path: outfitPath(panel) })
      return text ? savedOutfits(text, (problem) => api.log.warn(`A saved outfit for ${panel} isn't usable (${problem}).`)).slice(0, wanted(panel)) : []
    } catch (err) {
      api.log.warn(`Couldn't read the outfits for ${panel}: ${err?.message ?? err}`)
      return []
    }
  }

  // Runs stop by themselves when Claw'd is unloaded (Tinkr cancels a plugin's runs).
  return { egg, redesign, saved, wanted }
}

function safeParse(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
