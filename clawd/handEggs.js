// Hand-made easter eggs that live with the plugin they belong to, so deleting that plugin
// deletes them. Nothing about any particular plugin is written here.
//
// A plugin keeps them in <plugin>/.tinkr/clawd/hand.json as { eggs: [...] }. Each egg is
// data, never code: an id, a name, frames of rectangles [x, y, w, h, "#rrggbb(aa)"]
// relative to the top of Claw'd's head, and where it turns up:
//   panel     a panel id, or "<plugin>." for every panel of that plugin
//   theme     a theme id (any pane), instead of `panel`
//   text      only while this pattern is the first of the panel's patterns on screen
//   alarm     { after, atLeast }: only while a percentage after the word `after` is that high

const PATH = '.tinkr/clawd/hand.json'
const COLOR = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/
const MAX = { eggs: 12, frames: 200, rects: 100, reach: 64 }

const word = (value, limit) => typeof value === 'string' && value.length > 0 && value.length <= limit

const isRect = (rect) =>
  Array.isArray(rect) &&
  rect.length === 5 &&
  rect.slice(0, 4).every((n) => Number.isFinite(n) && Math.abs(n) <= MAX.reach) &&
  typeof rect[4] === 'string' &&
  COLOR.test(rect[4])

const isFrame = (frame) => Array.isArray(frame) && frame.length <= MAX.rects && frame.every(isRect)

/** The egg in `value` with only known fields, or null if anything is off. */
function checkEgg(value) {
  const { id, name, when, panel, theme, text, alarm, frameMs, frames, stillFrame } = value ?? {}
  if (!word(id, 40) || id.includes(':') || !word(name, 40)) return null
  if (!word(panel, 80) && !word(theme, 80)) return null
  if (!Number.isInteger(frameMs) || frameMs < 50 || frameMs > 5000) return null
  if (!Array.isArray(frames) || !frames.length || frames.length > MAX.frames || !frames.every(isFrame)) return null
  const egg = { id, name, frameMs, frames, stillFrame: isFrame(stillFrame) ? stillFrame : frames[0] }
  if (word(when, 60)) egg.when = when
  if (word(panel, 80)) egg.panel = panel
  else egg.theme = theme
  if (word(text, 100)) {
    try {
      egg.text = new RegExp(text, 'i')
    } catch {
      return null
    }
  }
  if (word(alarm?.after, 40) && Number.isFinite(alarm.atLeast)) egg.alarm = { after: alarm.after.toLowerCase(), atLeast: alarm.atLeast }
  return egg
}

const claims = (egg, panel) => !!egg.panel && (egg.panel === panel || (egg.panel.endsWith('.') && panel.startsWith(egg.panel)))

function alarmed({ after, atLeast }, lines) {
  const from = lines.findIndex((line) => line.toLowerCase().includes(after))
  const found = from < 0 ? null : lines.slice(from).join(' ').match(/(\d+)\s*%/)
  return !!found && Number(found[1]) >= atLeast
}

export function handEggs(api) {
  const background = api.agent?.background
  /** [{ plugin, eggs }], for the installed plugins that have any. */
  let packs = []
  let ready = false
  let loading = null

  async function read() {
    const found = []
    if (background && background.status('egg') === 'allowed') {
      for (const plugin of api.plugins.list().filter((p) => !p.builtIn)) {
        try {
          const text = await background.readFile('egg', { plugin: plugin.name, path: PATH })
          if (!text) continue
          const list = JSON.parse(text)?.eggs
          const eggs = (Array.isArray(list) ? list.slice(0, MAX.eggs) : []).map(checkEgg).filter(Boolean)
          if (eggs.length) found.push({ plugin, eggs })
        } catch (err) {
          api.log.warn(`Couldn't read the easter eggs of ${plugin.name}: ${err?.message ?? err}`)
        }
      }
    }
    packs = found
    ready = true
  }

  /** Read them all again. Calls made while one is running share it. */
  const load = () => (loading ??= read().finally(() => (loading = null)))

  const all = () => packs.flatMap((pack) => pack.eggs)
  const claimed = (panel) => (panel ? all().filter((egg) => claims(egg, panel)) : [])

  return {
    load,
    /** False until the first read is over: until then nobody knows which panels have eggs. */
    ready: () => ready,
    packs: () => packs,
    /** Does a hand-made egg belong to this panel? */
    has: (panel) => claimed(panel).length > 0,
    /** The names of the hand-made eggs of a panel, or of a theme. */
    names: (id) => all().filter((egg) => claims(egg, id) || egg.theme === id).map((egg) => egg.name),
    /** Where a panel's designed outfits are kept. Panels that share hand-made eggs
     * ("<plugin>.") share one set of designs too. */
    designPanel(panel) {
      const shared = claimed(panel).find((egg) => egg.panel.endsWith('.'))
      return shared ? `${shared.panel}panel` : panel
    },
    /** Do this panel's eggs depend on the words on screen? */
    reads: (panel) => claimed(panel).some((egg) => egg.text || egg.alarm),
    /** The egg for a panel given the lines of text showing in it, or null. */
    forPanel(panel, lines) {
      const eggs = claimed(panel)
      for (const line of lines) {
        const match = eggs.find((egg) => egg.text?.test(line))
        if (match) return match
      }
      return eggs.find((egg) => egg.alarm && alarmed(egg.alarm, lines)) ?? eggs.find((egg) => !egg.text && !egg.alarm) ?? null
    },
    forTheme: (theme) => all().find((egg) => egg.theme === theme) ?? null,
  }
}
