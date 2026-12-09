// What the chat's agent can do in the studio. Every change answers with pictures and a
// text grid, so it can see exactly what it did.

import * as m from './model.js'
import { CORE, SECTIONS } from './guide.js'
import { matchView } from './match.js'
import { layersOf, runLayered, flatten, LAYER_COMMANDS } from './layers.js'
import { inspection, sheet, attachment, exportSheet, bytes, sprite } from './render.js'

const text = (description, optional = false, extra = {}) => ({ type: 'string', description, optional, ...extra })
const number = (description, optional = false) => ({ type: 'number', description, optional })
const WHO = text('Character name; the one on screen if left out', true)
const ANIM = text('Animation name; the one on screen if left out', true)
const FRAME = number('Frame number from 1; the one on screen if left out', true)

export function registerTools(api, store) {
  const target = ({ character, animation, frame }) => {
    const c = store.find(character)
    if (!c) throw new Error(character ? `No character "${character}"` : 'No characters yet: use studio_new')
    const onScreen = c.id === store.doc.activeId
    let anim = onScreen ? store.view.anim : 0
    if (animation) anim = c.anims.findIndex((a) => a.name === animation)
    if (anim < 0 || !c.anims[anim]) throw new Error(`No animation "${animation}". It has: ${c.anims.map((a) => a.name).join(', ')}`)
    const index = frame === undefined ? (onScreen && !animation ? store.view.frame : 0) : frame - 1
    if (!c.anims[anim].frames[index]) throw new Error(`${c.anims[anim].name} has ${c.anims[anim].frames.length} frame(s)`)
    return { c, anim, index, pixels: c.anims[anim].frames[index], kit: store.kitOf(c) }
  }

  const report = async ({ c, anim, index }, lead, focus) => {
    const kit = store.kitOf(c)
    const pixels = c.anims[anim].frames[index]
    const problems = m.checks(c, pixels, kit)
    const reference = await store.reference(c)
    const attachments = [attachment(inspection(c, pixels), 'enlarged, with actual size')]
    let match = null
    if (reference) {
      const box = focus ? focus.trim().split(/\s+/).map(Number) : [0, 0, c.w, c.h]
      if (box.length !== 4 || !box.every(Number.isInteger) || box[2] < 4 || box[3] < 4 || box[2] > 128 || box[3] > 128) throw new Error('focus is "X Y W H"')
      match = await matchView(reference, c, pixels, box)
      attachments.push(attachment(match.canvas, 'original, yours, shape difference'))
    }
    return {
      ok: true,
      message: [
        lead,
        match?.summary ?? '',
        `Layers, bottom to top: ${layersOf(c, anim, index).map((l) => l.name).join(', ')}.${reference ? ' The second picture compares with the reference: judge each part, then the whole.' : ''}`,
        `${c.name} (${c.w}x${c.h}), ${c.anims[anim].name} frame ${index + 1} of ${c.anims[anim].frames.length}. Kit "${kit.name}": outline ${kit.outline || 'none'}, light from ${kit.light}. ${kit.notes}`,
        m.textGrid(c, pixels, kit),
        problems.length ? `Checks:\n- ${problems.map((p) => p.text).join('\n- ')}` : 'Checks: nothing found.',
      ].join('\n\n'),
      attachments,
    }
  }

  const tool = (definition) =>
    api.agent.registerTool({
      ...definition,
      async run(input, context) {
        try {
          return await definition.run(input, context)
        } catch (error) {
          return { ok: false, message: error.message ?? String(error) }
        }
      },
    })

  tool({
    name: 'studio_status',
    description: 'Pixel Studio: list its characters, sizes, animations and style kits. Start here for any pixel art or sprite work.',
    readOnly: true,
    run: () => ({
      ok: true,
      message: [
        `Characters: ${store.doc.characters.map((c) => `${c.name} ${c.w}x${c.h} kit "${c.kit}" [${c.anims.map((a) => `${a.name}:${a.frames.length}`).join(' ')}]${c.reference ? ' has reference' : ''}`).join('; ') || 'none'}`,
        `On screen: ${store.active()?.name ?? 'none'}`,
        ...store.doc.kits.map((k) => `Kit "${k.name}": outline ${k.outline || 'none'}, light ${k.light}, ${k.ramps.map((r) => `${r.name} ${r.colors.join(' ')}`).join(' | ')}. ${k.notes}`),
        CORE,
      ].join('\n'),
    }),
  })

  tool({
    name: 'studio_guide',
    description: `Pixel Studio: the pixel art rules. Read the topics for what you are about to draw, before drawing it. Topics: ${Object.keys(SECTIONS).join(', ')}.`,
    readOnly: true,
    input: { topics: text('One or more topic names separated by spaces, or "all"') },
    run({ topics }) {
      const names = topics.trim() === 'all' ? Object.keys(SECTIONS) : topics.split(/[\s,]+/).filter(Boolean)
      const unknown = names.filter((n) => !Object.hasOwn(SECTIONS, n))
      if (unknown.length || !names.length) throw new Error(`Topics: ${Object.keys(SECTIONS).join(', ')}, all`)
      return { ok: true, message: names.map((n) => SECTIONS[n]).join('\n\n') }
    },
  })

  tool({
    name: 'studio_new',
    description: 'Pixel Studio: make a new character or sprite on an empty canvas.',
    input: {
      name: text('Its name'),
      width: number('4 to 128'),
      height: number('4 to 128'),
      kit: text('Style kit name; the first kit if left out', true),
    },
    async run({ name, width, height, kit }) {
      if (store.find(name)) throw new Error(`"${name}" already exists`)
      const style = kit ? store.doc.kits.find((k) => k.name === kit) : store.doc.kits[0]
      if (!style) throw new Error(`No kit "${kit}": make it with studio_kit`)
      const c = m.newCharacter(name, width, height, style.name)
      store.doc.characters.push(c)
      store.view.screen = 'draw'
      store.select(c)
      return report({ c, anim: 0, index: 0 }, `Made.\n\n${CORE}`)
    },
  })

  tool({
    name: 'studio_window',
    description: 'Pixel Studio: open another Pixel Studio panel that stays on one character, so the user can watch it beside others. Make the character first.',
    input: { character: text('Character name') },
    async run({ character }) {
      const c = store.find(character)
      if (!c) throw new Error(`No character "${character}"`)
      const id = await api.commands.execute('pixel-studio.panel.another')
      if (!id) throw new Error('No more Pixel Studio panels can be opened (8 at most)')
      store.showIn(id, c)
      api.layout.show(id)
      return { ok: true, message: `Opened a panel showing ${c.name}.` }
    },
  })

  tool({
    name: 'studio_kit',
    description: "Pixel Studio: make or change a style kit, the shared palette and rules that keep a set of sprites looking alike. Only the fields you give change.",
    input: {
      name: text('Kit name'),
      ramps: {
        type: 'array',
        optional: true,
        description: 'Color ramps by material, darkest first. Replaces all ramps.',
        items: { type: 'object', properties: { name: text('Material'), colors: { type: 'array', items: 'string', description: 'Hex colors' } } },
      },
      outline: text('Hex color of outlines, or "none"', true),
      light: text('Where the light comes from, e.g. "top left"', true),
      notes: text('Proportions and style rules in words', true),
    },
    run({ name, ramps, outline, light, notes }) {
      const color = (value) => {
        const result = m.hex(value)
        if (!result) throw new Error(`"${value}" is not a hex color`)
        return result
      }
      const checked = ramps?.map((r) => ({ name: r.name, colors: r.colors.map(color) }))
      const line = outline === undefined ? undefined : outline === 'none' ? '' : color(outline)
      let kit = store.doc.kits.find((k) => k.name === name)
      if (!kit) store.doc.kits.push((kit = m.defaultKit(name)))
      if (checked) kit.ramps = checked
      if (line !== undefined) kit.outline = line
      if (light !== undefined) kit.light = light
      if (notes !== undefined) kit.notes = notes
      store.changed()
      return { ok: true, message: `Kit "${name}" saved: outline ${kit.outline || 'none'}, light ${kit.light}, ${kit.ramps.map((r) => `${r.name} ${r.colors.join(' ')}`).join(' | ')}` }
    },
  })

  tool({
    name: 'studio_draw',
    description: `Pixel Studio: draw on one frame and get back an enlarged picture with coordinates, the pixels as text and checks. x goes right and y down, from 0. COLOR is a key letter from the grid, #hex or . for empty. One command a line:\n${LAYER_COMMANDS}\n${m.COMMANDS}\nDrawing commands change only the current layer; the grid shows all layers together. Keep parts that overlap (body, held object, arms) on their own layers.`,
    input: {
      commands: text('The commands, one a line'), character: WHO, animation: ANIM, frame: FRAME,
      focus: text('"X Y W H": compare just this box with the reference, enlarged. Use it on the part being drawn.', true),
    },
    run(input) {
      const t = target(input)
      const layers = runLayered(t.c, layersOf(t.c, t.anim, t.index), t.kit, input.commands)
      const next = flatten(layers, t.c.w * t.c.h)
      const count = m.changed(t.pixels, next)
      // Saved even when nothing visible changed: hidden pixels and layer order matter.
      store.remember(t.c)
      const a = t.c.anims[t.anim]
      a.stacks = { ...a.stacks, [t.index]: layers }
      if (count) a.frames[t.index] = next
      store.view.screen = 'draw'
      store.select(t.c, t.anim, t.index)
      return report(t, `${count} pixel(s) changed.`, input.focus)
    },
  })

  tool({
    name: 'studio_look',
    description:
      'Pixel Studio: look without changing. "frame" is the enlarged picture and text grid; "compare" shows before the last edit, now, silhouette, grayscale values and the reference; "frames" all frames of an animation; "lineup" every character side by side, to catch style drift.',
    readOnly: true,
    input: { view: text('What to see', false, { enum: ['frame', 'compare', 'frames', 'lineup'] }), character: WHO, animation: ANIM, frame: FRAME },
    async run(input) {
      if (input.view === 'lineup') {
        if (!store.doc.characters.length) throw new Error('No characters yet')
        const items = store.doc.characters.map((c) => ({ c, pixels: c.anims[0].frames[0], label: c.name }))
        const notes = items.map(({ c, pixels }) => `${c.name} (${c.w}x${c.h}, kit "${c.kit}"): ${m.checks(c, pixels, store.kitOf(c)).map((p) => p.text).join('; ') || 'ok'}`)
        const groups = []
        for (let i = 0; i < items.length && groups.length < 4; i += 12) groups.push(attachment(sheet(items.slice(i, i + 12)), 'lineup'))
        return { ok: true, message: notes.join('\n'), attachments: groups }
      }
      const t = target(input)
      if (input.view === 'frame') return report(t, '')
      const { c, anim, index, pixels } = t
      if (input.view === 'frames') {
        const frames = c.anims[anim].frames
        return {
          ok: true,
          message: `${c.anims[anim].name}: ${frames.length} frame(s) at ${c.anims[anim].fps} fps. Changed from the frame before: ${frames.slice(1).map((f, i) => m.changed(frames[i], f)).join(', ') || 'n/a'}`,
          attachments: [attachment(sheet(frames.map((f, i) => ({ c, pixels: f, label: String(i + 1) }))), 'frames')],
        }
      }
      const before = store.before(c, anim, index)
      const items = [
        ...(before ? [{ c, pixels: before, label: 'before' }] : []),
        { c, pixels, label: 'now' },
        { c, pixels, label: 'silhouette', mode: 'silhouette' },
        { c, pixels, label: 'values', mode: 'values' },
      ]
      const attachments = [attachment(sheet(items), 'compare')]
      const reference = await store.reference(c)
      if (reference) attachments.push(await asAttachment(reference))
      return { ok: true, message: `${before ? `${m.changed(before, pixels)} pixels differ from before.` : 'No earlier version this session.'}${reference ? ' The reference is the second picture.' : ''}`, attachments }
    },
  })

  tool({
    name: 'studio_frames',
    description: 'Pixel Studio: add, copy or delete animation frames, make an animation, set its speed, or undo and redo changes to a character.',
    input: {
      action: text('What to do', false, { enum: ['add', 'duplicate', 'delete', 'new_animation', 'set_fps', 'undo', 'redo'] }),
      character: WHO,
      animation: text('Animation name; for new_animation, the new name', true),
      frame: FRAME,
      fps: number('1 to 30, for set_fps', true),
    },
    run({ action, character, animation, frame, fps }) {
      const t = target({ character, animation: action === 'new_animation' ? undefined : animation, frame })
      const { c } = t
      let { anim, index } = t
      if (action === 'undo' || action === 'redo') {
        if (!store.undo(c, action === 'redo')) throw new Error(`Nothing to ${action}`)
        store.select(c)
        return report({ c, anim: 0, index: 0 }, `Did ${action}.`)
      }
      const frames = c.anims[anim].frames
      if (action === 'new_animation') {
        if (!animation || c.anims.some((a) => a.name === animation)) throw new Error('Give a new animation name')
        store.remember(c)
        c.anims.push({ name: animation, fps: 6, frames: [t.pixels.slice()] })
        anim = c.anims.length - 1
        index = 0
      } else if (action === 'set_fps') {
        if (!(fps >= 1 && fps <= 30)) throw new Error('fps is 1 to 30')
        store.remember(c)
        c.anims[anim] = { ...c.anims[anim], fps }
      } else if (action === 'delete') {
        if (frames.length === 1) throw new Error("An animation's only frame can't be deleted")
        store.remember(c)
        // Layers are kept by frame number, so they move along with their frames.
        const stacks = frames.map((_, i) => layersOf(c, anim, i))
        frames.splice(index, 1)
        stacks.splice(index, 1)
        c.anims[anim].stacks = Object.fromEntries(stacks.map((s, i) => [i, s]))
        index = Math.max(0, index - 1)
      } else {
        if (frames.length >= m.MAX_FRAMES) throw new Error(`At most ${m.MAX_FRAMES} frames`)
        store.remember(c)
        const stacks = frames.map((_, i) => layersOf(c, anim, i))
        const added = action === 'add' ? m.blank(c.w, c.h) : t.pixels.slice()
        frames.splice(index + 1, 0, added)
        stacks.splice(index + 1, 0, action === 'add' ? [{ name: 'base', pixels: added }] : stacks[index])
        c.anims[anim].stacks = Object.fromEntries(stacks.map((s, i) => [i, s]))
        index++
      }
      store.select(c, anim, index)
      return report({ c, anim, index }, 'Done.')
    },
  })

  tool({
    name: 'studio_reference',
    description: 'Pixel Studio: set the reference image a character is drawn from. The user attaches it, or it is an image in the chat folder.',
    input: { picture: { type: 'picture', description: '"attached:1" or a path' }, character: WHO },
    async run({ picture, character }) {
      const c = store.find(character)
      if (!c) throw new Error('No such character')
      await store.setReference(c, `data:${picture.mediaType};base64,${picture.data}`)
      return { ok: true, message: `Reference set for ${c.name}.` }
    },
  })

  tool({
    name: 'studio_trace',
    description: "Pixel Studio: shrink the character's reference picture onto the canvas as a new layer \"trace\", with few colors and an outline, as a faithful start to clean up by hand. The reference needs a see-through background.",
    input: { character: WHO, colors: number('4 to 40, default 20', true), brighten: number('1 keeps the colors; default 1.2', true) },
    async run({ character, colors = 20, brighten = 1.2 }) {
      const t = target({ character })
      const reference = await store.reference(t.c)
      if (!reference) throw new Error('Set a reference first with studio_reference')
      if (!(colors >= 4 && colors <= 40)) throw new Error('colors is 4 to 40')
      const traced = await trace(reference, t.c, Math.round(colors), brighten, t.kit.outline)
      const layers = [...layersOf(t.c, t.anim, t.index).filter((l) => l.name !== 'trace'), { name: 'trace', pixels: traced }]
      store.remember(t.c)
      const a = t.c.anims[t.anim]
      a.stacks = { ...a.stacks, [t.index]: layers }
      a.frames[t.index] = flatten(layers, t.c.w * t.c.h)
      store.view.screen = 'draw'
      store.select(t.c, t.anim, t.index)
      return report(t, 'Traced.')
    },
  })

  tool({
    name: 'studio_export',
    description: "Pixel Studio: write a character's sprite sheet (PNG, one row per animation) and a JSON map into the open folder.",
    input: { character: WHO, folder: text('Folder inside the open folder, e.g. "art"') },
    async run({ character, folder }, context) {
      const c = store.find(character)
      if (!c) throw new Error('No such character')
      const root = api.workspace.root()
      if (!root || (context?.chat?.folder && context.chat.folder !== root)) throw new Error("This chat's folder isn't the one open in Tinkr")
      const { canvas, map } = exportSheet(c)
      const dir = folder.replace(/\\/g, '/').replace(/\/+$/, '') || '.'
      const name = c.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-')
      if (dir !== '.') await api.workspace.createDir(dir)
      await api.workspace.writeBytes(`${dir}/${name}.png`, await bytes(canvas))
      await api.workspace.writeText(`${dir}/${name}.json`, JSON.stringify(map, null, 2))
      return { ok: true, message: `Wrote ${dir}/${name}.png and ${name}.json`, attachments: [attachment(sprite(c, c.anims[0].frames[0], 4), 'first frame')] }
    },
  })
}

/** A picture shrunk to fit the canvas (1px margin, standing on the bottom), in few colors. */
async function trace(dataUrl, c, count, brighten, outline) {
  const image = new Image()
  image.src = dataUrl
  await image.decode()
  const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
  const full = canvasOf(image.width, image.height)
  const fullCtx = full.getContext('2d', { willReadFrequently: true })
  fullCtx.drawImage(image, 0, 0)
  // Crop to what isn't see-through.
  const alpha = fullCtx.getImageData(0, 0, full.width, full.height).data
  let [x0, y0, x1, y1] = [full.width, full.height, 0, 0]
  for (let y = 0; y < full.height; y++) {
    for (let x = 0; x < full.width; x++) {
      if (alpha[(y * full.width + x) * 4 + 3] < 128) continue
      ;[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)]
    }
  }
  const scale = Math.min((c.w - 2) / (x1 - x0), (c.h - 2) / (y1 - y0))
  const [w, h] = [Math.max(1, Math.round((x1 - x0) * scale)), Math.max(1, Math.round((y1 - y0) * scale))]
  const small = canvasOf(c.w, c.h)
  const ctx = small.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(full, x0, y0, x1 - x0, y1 - y0, Math.floor((c.w - w) / 2), c.h - 1 - h, w, h)
  const data = ctx.getImageData(0, 0, c.w, c.h).data
  const solid = []
  for (let i = 0; i < c.w * c.h; i++) {
    if (data[i * 4 + 3] >= 128) solid.push({ i, rgb: [0, 1, 2].map((j) => Math.min(255, data[i * 4 + j] * brighten)) })
  }
  if (!solid.length) throw new Error('The reference is empty')
  // Median cut: keep splitting the group that varies most.
  const spread = (group) => {
    const ranges = [0, 1, 2].map((j) => Math.max(...group.map((p) => p.rgb[j])) - Math.min(...group.map((p) => p.rgb[j])))
    const range = Math.max(...ranges)
    return { range, channel: ranges.indexOf(range) }
  }
  const groups = [solid]
  while (groups.length < count) {
    const ranked = groups.map((g) => ({ g, ...spread(g) })).filter((s) => s.range > 8).sort((a, b) => b.range * Math.sqrt(b.g.length) - a.range * Math.sqrt(a.g.length))
    if (!ranked.length) break
    const { g, channel } = ranked[0]
    const sorted = [...g].sort((a, b) => a.rgb[channel] - b.rgb[channel])
    groups.splice(groups.indexOf(g), 1, sorted.slice(0, sorted.length >> 1), sorted.slice(sorted.length >> 1))
  }
  const pixels = m.blank(c.w, c.h)
  for (const group of groups) {
    const color = '#' + [0, 1, 2].map((j) => Math.round(group.reduce((n, p) => n + p.rgb[j], 0) / group.length).toString(16).padStart(2, '0')).join('')
    for (const p of group) pixels[p.i] = color
  }
  return outline ? m.runCommands(c, pixels, { ramps: [], outline }, 'outline') : pixels
}

/** A reference as a PNG no larger than a result may carry. */
async function asAttachment(dataUrl) {
  const image = new Image()
  image.src = dataUrl
  await image.decode()
  const scale = Math.min(1, 1000 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
  return attachment(canvas, 'reference')
}
