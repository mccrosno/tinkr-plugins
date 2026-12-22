// What the chat's agent can do in the studio. Every change answers with pictures and a
// text grid, so it can see exactly what it did.

import * as m from './model.js'
import { CORE, SECTIONS, STEPS, STEP_CHECKS, REQUIRED_TOPICS } from './guide.js'
import { lessonsText, addLesson, editLesson, removeLesson, relevant } from './lessons.js'
import { matchView } from './match.js'
import { layersOf, runLayered, flatten, LAYER_COMMANDS } from './layers.js'
import { inspection, sheet, attachment, exportSheet, bytes, sprite, tileSheet } from './render.js'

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

  // What this session has done, so the process can be enforced. Lost when the plugin
  // reloads, which is fine: a new session reads the guide again.
  const read = new Set()
  const progress = new Map() // character id -> { reached: index in STEPS or -1, compared: looked since the last edit }

  const progressOf = (c) => {
    let s = progress.get(c.id)
    if (!s) {
      // Art that was there before this session counts as finished.
      const drawn = c.anims.some((a) => a.frames.some((f) => f.some(Boolean)))
      s = { reached: drawn ? STEPS.length - 1 : -1, compared: true }
      progress.set(c.id, s)
    }
    return s
  }

  /** Throws unless this edit follows the process. */
  const gate = (c, step) => {
    const missing = REQUIRED_TOPICS.filter((n) => !read.has(n))
    if (missing.length) throw new Error(`Read the rules before drawing: studio_guide with topics "${missing.join(' ')}". Real pixel artists decide the silhouette, palette and light first; this takes one call.`)
    const s = progressOf(c)
    // Steps may be skipped (a rock has no face, a tile no silhouette step), but moving
    // on to a later one means looking at the work so far first.
    const at = STEPS.indexOf(step)
    if (at > s.reached && !s.compared) {
      throw new Error(`Before moving on to "${step}", look at what you have: studio_look with view "compare" (silhouette and grayscale values). Say what is weak, fix it with step "${STEPS[s.reached] ?? 'fix'}", then continue.`)
    }
    return s
  }

  const report = async ({ c, anim, index }, lead, focus, { step, marks = [] } = {}) => {
    const kit = store.kitOf(c)
    const pixels = c.anims[anim].frames[index]
    const problems = m.checks(c, pixels, kit)
    const reference = await store.reference(c)
    // A focus box ("X Y W H") zooms in: the enlarged picture shows just that part, as big as it will go.
    let region = null
    if (focus) {
      const n = focus.trim().split(/\s+/).map(Number)
      if (n.length !== 4 || !n.every(Number.isInteger) || n[2] < 2 || n[3] < 2) throw new Error('The box is "X Y W H": whole numbers, at least 2 wide and tall, in sprite pixels (see the numbers on the picture edges)')
      const [x, y] = [Math.max(0, Math.min(c.w - 1, n[0])), Math.max(0, Math.min(c.h - 1, n[1]))]
      region = { x, y, w: Math.min(n[2], c.w - x), h: Math.min(n[3], c.h - y) }
    }
    const attachments = [attachment(inspection(c, pixels, { marks, box: region }), `${region ? `zoomed on ${region.x},${region.y} ${region.w}x${region.h} (yellow boxes at right show where it sits); ` : ''}enlarged, with actual size${marks.length ? '; pink boxes are the pixels this edit changed' : ''}`)]
    if (kit.tileable) attachments.push(attachment(tileSheet(c, pixels), 'tiled 3x3, shifted half a tile with the seams marked, and each block turned at random'))
    if (step === 'silhouette') attachments.push(attachment(sheet([{ c, pixels, label: 'silhouette', mode: 'silhouette' }]), 'silhouette'))
    else if (step && step !== 'fix') attachments.push(attachment(sheet([{ c, pixels, label: 'values', mode: 'values' }]), 'grayscale values'))
    let match = null
    if (reference) {
      const box = region && region.w >= 4 && region.h >= 4 ? [region.x, region.y, region.w, region.h] : [0, 0, c.w, c.h]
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
        step
          ? `Step "${step}". ${STEP_CHECKS[step]}\nNext: judge it (studio_look view "compare"), fix what is weak, and only then ${step === 'fix' ? 'finish' : STEPS[STEPS.indexOf(step) + 1] ? `move on (usually "${STEPS[STEPS.indexOf(step) + 1]}"; skip steps this piece doesn't need)` : 'say what is still weak'}.`
          : '',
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
        ...store.doc.kits.map((k) => `Kit "${k.name}": outline ${k.outline || 'none'}${k.outlineCheck === false ? ' (warning off)' : ''}, ${k.paletteLock === false ? 'palette lock off, ' : ''}light ${k.light}, ${k.ramps.map((r) => `${r.name} ${r.colors.join(' ')}`).join(' | ')}. ${k.notes}`),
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
      names.forEach((n) => read.add(n))
      // Lessons come with every read, for the character on screen, so the required read
      // always includes them.
      return { ok: true, message: [...names.map((n) => SECTIONS[n]), lessonsText(store.lessons, store.active()?.kit)].join('\n\n') }
    },
  })

  tool({
    name: 'studio_lesson',
    description: 'Pixel Studio: the lessons list, what went wrong before so it is not repeated. studio_guide shows the relevant ones. Save one when the user corrects you, or when you only spot a weak spot on a second look. Write it as a check that holds in any style (general); a preference for how ONE style kit should look goes in with "kit". Keep them short, and edit an existing lesson instead of adding a near copy.',
    input: {
      action: text('What to do', false, { enum: ['add', 'edit', 'remove', 'list'] }),
      id: text('Lesson id, for edit and remove', true),
      rule: text('One sentence: what to do or avoid (add; edit to change)', true),
      wrong: text('What went wrong, concretely (optional)', true),
      check: text('How to notice it in any style; required for a general lesson', true),
      kit: text('A kit name makes it a lesson for that kit only; leave out for a general one', true),
      source: text('"user" if the user corrected this, "self" if you noticed it (default)', true, { enum: ['user', 'self'] }),
    },
    run(input) {
      const { action, id } = input
      if (action === 'list') {
        const kit = store.active()?.kit
        const { general, forKit } = relevant(store.lessons, kit)
        const others = store.lessons.filter((l) => l.scope === 'kit' && l.kit !== kit)
        const show = (l) => `[${l.id}] ${l.rule} | went wrong: ${l.wrong || '-'} | check: ${l.check || '-'} | ${l.source} ${l.date}`
        return {
          ok: true,
          message: [`General (${general.length}):`, ...general.map(show), `Kit "${kit}" (${forKit.length}):`, ...forKit.map(show), others.length ? `Other kits (${others.length}):` : '', ...others.map((l) => `[${l.id}] (${l.kit}) ${show(l)}`)].filter(Boolean).join('\n'),
        }
      }
      let lesson
      if (action === 'add') lesson = addLesson(store.lessons, input, store.doc.kits)
      else if (action === 'edit') {
        if (!id) throw new Error('Give the lesson "id" (studio_lesson list shows them)')
        lesson = editLesson(store.lessons, id, input, store.doc.kits)
      } else if (action === 'remove') {
        if (!id) throw new Error('Give the lesson "id" (studio_lesson list shows them)')
        lesson = removeLesson(store.lessons, id)
      } else throw new Error('action is add, edit, remove or list')
      store.lessonsChanged()
      return { ok: true, message: `${action === 'add' ? 'Saved' : action === 'edit' ? 'Changed' : 'Removed'} lesson [${lesson.id}] (${lesson.scope === 'kit' ? `kit "${lesson.kit}"` : 'any style'}): ${lesson.rule}` }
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
    name: 'studio_resize',
    description: "Pixel Studio: change a character's canvas size, any time, without scaling the art. Existing pixels keep their size and are placed with their top-left corner at offset_x, offset_y on the new canvas (default 0, 0); use offsets to add room on the left or top. Refuses if it would cut off drawn pixels. Cannot be undone with undo. Don't squeeze a design into a canvas that is too small: make it bigger (up to 128) when detail needs room, and bigger early is cheaper than late.",
    input: {
      character: WHO,
      width: number('New width, 4 to 128'),
      height: number('New height, 4 to 128'),
      offset_x: number('Where the old canvas starts on the new one, from the left (default 0)', true),
      offset_y: number('Where the old canvas starts on the new one, from the top (default 0)', true),
    },
    run({ character, width, height, offset_x = 0, offset_y = 0 }) {
      const c = store.find(character)
      if (!c) throw new Error(character ? `No character "${character}"` : 'No characters yet: use studio_new')
      const was = `${c.w}x${c.h}`
      m.resizeCharacter(c, width, height, offset_x, offset_y)
      // Undo snapshots hold pixels of the old size, so they can't be used any more.
      const h = store.history(c)
      h.undo.length = 0
      h.redo.length = 0
      store.changed()
      return { ok: true, message: `${c.name} is now ${c.w}x${c.h} (was ${was}). Pixels were moved by ${offset_x},${offset_y}; nothing was scaled. Undo history for it was cleared.` }
    },
  })

  tool({
    name: 'studio_delete',
    description: "Pixel Studio: delete a character and all its frames. This can't be undone, so only use it when the user has asked for that character to go. The exact name is required; there is no default.",
    input: { character: text('Exact name of the character to delete') },
    async run({ character }) {
      const c = store.doc.characters.find((item) => item.name.toLowerCase() === character.trim().toLowerCase())
      if (!c) throw new Error(`No character "${character}". Characters: ${store.doc.characters.map((item) => item.name).join(', ') || 'none'}`)
      const wasActive = store.active() === c
      store.doc.characters = store.doc.characters.filter((other) => other !== c)
      if (wasActive) {
        store.setActive(store.doc.characters[0]?.id ?? null)
        Object.assign(store.view, { anim: 0, frame: 0, mark: null, playing: false })
        if (store.view.screen !== 'lineup') store.view.screen = 'draw'
      }
      if (c.reference) await api.data.remove(c.reference).catch((e) => api.log.warn(String(e)))
      store.changed()
      return { ok: true, message: `Deleted ${c.name}. Left: ${store.doc.characters.map((item) => item.name).join(', ') || 'none'}.` }
    },
  })

  tool({
    name: 'studio_close',
    description: 'Pixel Studio: close tabs without deleting anything (the sprites are kept and can be reopened). Give a character name, or "all". Drawing on a closed sprite reopens it.',
    input: { character: text('Exact name, or "all"') },
    run({ character }) {
      const all = character.trim().toLowerCase() === 'all'
      const list = all ? store.doc.characters : [store.doc.characters.find((c) => c.name.toLowerCase() === character.trim().toLowerCase())].filter(Boolean)
      if (!list.length) throw new Error(`No character "${character}"`)
      const n = store.close(list)
      return { ok: true, message: `Closed ${n} tab(s). Open: ${store.tabs().map((c) => c.name).join(', ') || 'none'}. Closed: ${store.doc.characters.filter((c) => c.closed).map((c) => c.name).join(', ') || 'none'}.` }
    },
  })

  tool({
    name: 'studio_open',
    description: 'Pixel Studio: reopen closed tabs (a name, or "all"), or load a .sprite.json file from the open folder as a new tab (file).',
    input: {
      character: text('Closed sprite name, or "all"', true),
      file: text('Path of a .sprite.json inside the open folder, or "data:path" inside the plugin data folder', true),
      files: { type: 'array', items: 'string', optional: true, description: 'Several .sprite.json paths (as for file), all opened as new tabs' },
      replace: { type: 'boolean', optional: true, description: 'With files: a sprite that already has the same name is updated in place (new pixels, same tabs) instead of added again' },
    },
    async run({ character, file, files, replace }) {
      if (files?.length) {
        const { fromFile, uniqueName } = await import('./files.js')
        let n = 0
        for (const f of files) {
          const { character: c, kit } = fromFile(f.startsWith('data:') ? await api.data.readText(f.slice(5)) : await api.workspace.readText(f))
          // replace: a sprite with this name keeps its place and tabs, and takes the new pixels
          const have = replace ? store.doc.characters.find((o) => o.name === c.name) : null
          if (have) {
            have.anims = c.anims
            n++
            continue
          }
          const same = store.doc.kits.find((k) => JSON.stringify(k) === JSON.stringify(kit))
          if (!same) {
            kit.name = uniqueName(kit.name, store.doc.kits.map((k) => k.name))
            store.doc.kits.push(kit)
          }
          c.kit = (same ?? kit).name
          c.name = uniqueName(c.name, store.doc.characters.map((o) => o.name))
          store.doc.characters.push(c)
          n++
        }
        store.changed()
        return { ok: true, message: `Opened ${n} sprite(s).` }
      }
      if (file) {
        const { fromFile, uniqueName } = await import('./files.js')
        const { character: c, kit, reference } = fromFile(file.startsWith('data:') ? await api.data.readText(file.slice(5)) : await api.workspace.readText(file))
        const same = store.doc.kits.find((k) => JSON.stringify(k) === JSON.stringify(kit))
        if (!same) {
          kit.name = uniqueName(kit.name, store.doc.kits.map((k) => k.name))
          store.doc.kits.push(kit)
        }
        c.kit = (same ?? kit).name
        c.name = uniqueName(c.name, store.doc.characters.map((o) => o.name))
        store.doc.characters.push(c)
        store.view.screen = 'draw'
        store.select(c)
        if (reference) await store.setReference(c, reference)
        return { ok: true, message: `Opened ${c.name} from ${file}.` }
      }
      if (!character) throw new Error('Give a character name, "all", or a file')
      const closed = store.doc.characters.filter((c) => c.closed)
      const list = character.trim().toLowerCase() === 'all' ? closed : closed.filter((c) => c.name.toLowerCase() === character.trim().toLowerCase())
      if (!list.length) throw new Error(`No closed sprite "${character}". Closed: ${closed.map((c) => c.name).join(', ') || 'none'}`)
      store.reopen(list)
      return { ok: true, message: `Reopened ${list.map((c) => c.name).join(', ')}.` }
    },
  })

  tool({
    name: 'studio_save',
    description: 'Pixel Studio: write sprites as .sprite.json files (art, kit and reference) into a folder inside the open folder, so they can be loaded again with studio_open. Give a name or "all".',
    input: { character: text('Exact name, or "all"'), folder: text('Folder inside the open folder, e.g. "art/sprites". Left out: kept in the plugin data folder (saved/)', true) },
    async run({ character, folder }, context) {
      const root = api.workspace.root()
      if (folder && (!root || (context?.chat?.folder && context.chat.folder !== root))) throw new Error("This chat's folder isn't the one open in Tinkr; leave folder out to save in the plugin's data")
      const all = character.trim().toLowerCase() === 'all'
      const list = all ? store.doc.characters : [store.doc.characters.find((c) => c.name.toLowerCase() === character.trim().toLowerCase())].filter(Boolean)
      if (!list.length) throw new Error(`No character "${character}"`)
      const { toFile } = await import('./files.js')
      const dir = folder ? folder.replace(/\\/g, '/').replace(/\/+$/, '') || '.' : null
      if (dir && dir !== '.') await api.workspace.createDir(dir)
      for (const c of list) {
        const name = c.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-')
        const body = toFile(c, store.kitOf(c), await store.reference(c))
        if (dir) await api.workspace.writeText(`${dir}/${name}.sprite.json`, body)
        else await api.data.writeText(`saved/${name}.sprite.json`, body)
      }
      return { ok: true, message: `Saved ${list.length} sprite(s) to ${dir ? `${dir}/` : 'the plugin data folder (saved/)'}.` }
    },
  })

  tool({
    name: 'studio_window',
    description: 'Pixel Studio: open another Pixel Studio panel that stays on one character, so the user can watch it beside others. Make the character first.',
    input: {
      character: text('Character name (the first tab)'),
      also: { type: 'array', items: 'string', optional: true, description: 'More character names, each a tab of its own in the same panel' },
      into: text('An existing Pixel Studio panel id (e.g. pixel-studio.panel#3) to give these tabs to, instead of opening a new panel', true),
    },
    async run({ character, also, into }, ctx) {
      // character "none" with `into` empties that panel's tabs (nothing is deleted).
      if (into && character === 'none') {
        store.showIn(into, [])
        return { ok: true, message: `${into} has no tabs now.` }
      }
      const c = store.find(character)
      if (!c) throw new Error(`No character "${character}"`)
      const list = [c]
      for (const n of also ?? []) {
        const o = store.find(n)
        if (!o) throw new Error(`No character "${n}"`)
        list.push(o)
      }
      if (into) {
        store.showIn(into, list)
        return { ok: true, message: `${into} now has ${list.length} tab(s).` }
      }
      // The command opens the copy in whichever chat is on screen, which may not be the
      // chat that asked. Put it in the asking chat (as a small window there) and take it
      // out of the one on screen if that is a different chat.
      const caller = ctx?.chat?.chatId ?? null
      const onScreen = api.app.chat().id
      const id = await api.commands.execute('pixel-studio.panel.another')
      if (!id) throw new Error('No more Pixel Studio panels can be opened (8 at most)')
      store.showIn(id, list)
      if (caller && caller !== onScreen) api.layout.hide(id)
      api.layout.float(id, { scope: 'chat', ...(caller ? { chatId: caller } : {}) })
      return { ok: true, message: `Opened a panel with ${list.length} tab(s) starting at ${c.name}, in the chat that asked.` }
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
      outline_check: { type: 'boolean', optional: true, description: 'false stops the "edge pixels lack the outline" warning, for styles with no plain outline (none, selective, colored). Default true.' },
      tileable: { type: 'boolean', optional: true, description: 'true for tiles that repeat (blocks, floors): every draw then also shows the tile repeated and shifted half a tile, and the checks flag a visible seam. Default false.' },
      palette_lock: { type: 'boolean', optional: true, description: 'false lets studio_draw use colors that are not in the kit (and stops the off-kit warning), for sketching or styles with many colors. Default true.' },
    },
    run({ name, ramps, outline, light, notes, outline_check, palette_lock, tileable }) {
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
      // Kept only when off, so a kit that never touched them stays as it was.
      for (const [key, value] of [['outlineCheck', outline_check], ['paletteLock', palette_lock]]) {
        if (value === undefined) continue
        if (value === false) kit[key] = false
        else delete kit[key]
      }
      if (tileable !== undefined) {
        if (tileable) kit.tileable = true
        else delete kit.tileable
      }
      store.changed()
      return { ok: true, message: `Kit "${name}" saved: outline ${kit.outline || 'none'}${kit.outlineCheck === false ? ' (outline warning off)' : ''}, light ${kit.light}, ${kit.paletteLock === false ? 'palette lock off, ' : ''}${kit.ramps.map((r) => `${r.name} ${r.colors.join(' ')}`).join(' | ')}` }
    },
  })

  tool({
    name: 'studio_draw',
    description: `Pixel Studio: draw on one frame and get back an enlarged picture with coordinates, the pixels as text and checks. x goes right and y down, from 0. COLOR is a key letter from the grid, #hex or . for empty. One command a line:\n${LAYER_COMMANDS}\n${m.COMMANDS}\nDrawing commands change only the current layer; the grid shows all layers together. Keep parts that overlap (body, held object, arms) on their own layers.\nProcess, enforced: read studio_guide (process silhouette lines color light) first; every draw names its step (${STEPS.join(' > ')}, or "fix" for changing finished work); skip steps the piece doesn't need (no face on a rock), but run studio_look view "compare" before moving to a later step; colors must already be in the character's style kit unless the kit turned palette_lock off (studio_kit). A kit can also turn off the outline warning (outline_check false).`,
    input: {
      commands: text('The commands, one a line'),
      step: text(`Which step this edit belongs to: ${STEPS.join(', ')}, or fix`, false, { enum: [...STEPS, 'fix'] }),
      character: WHO, animation: ANIM, frame: FRAME,
      focus: text('"X Y W H": zoom in on this box of the sprite (enlarged as far as it goes, and compared with the reference if there is one). Use it on the part being drawn, especially in a big scene.', true),
    },
    run(input) {
      const t = target(input)
      const state = gate(t.c, input.step)
      const layers = runLayered(t.c, layersOf(t.c, t.anim, t.index), t.kit, input.commands)
      const next = flatten(layers, t.c.w * t.c.h)
      // The palette is locked to the kit; colors already in the picture may stay.
      const allowed = new Set([...m.kitColors(t.kit), t.kit.outline].filter(Boolean))
      const there = new Set(t.pixels.filter(Boolean))
      const fresh = t.kit.paletteLock === false ? [] : [...new Set(next.filter(Boolean))].filter((p) => !allowed.has(p) && !there.has(p))
      if (fresh.length) {
        throw new Error(`Colors not in the kit "${t.kit.name}": ${fresh.slice(0, 8).join(' ')}. Choose the palette first: add them to a ramp with studio_kit (it replaces all ramps, so send the existing ones too), then draw. Or, if this style should not lock its palette, turn it off with studio_kit palette_lock false.`)
      }
      const count = m.changed(t.pixels, next)
      const marks = []
      if (count <= 40) next.forEach((p, i) => { if (p !== t.pixels[i]) marks.push({ x: i % t.c.w, y: Math.floor(i / t.c.w) }) })
      const at = STEPS.indexOf(input.step)
      if (at > state.reached) state.reached = at
      state.compared = false
      // Saved even when nothing visible changed: hidden pixels and layer order matter.
      store.remember(t.c)
      const a = t.c.anims[t.anim]
      a.stacks = { ...a.stacks, [t.index]: layers }
      if (count) a.frames[t.index] = next
      store.view.screen = 'draw'
      store.select(t.c, t.anim, t.index)
      return report(t, `${count} pixel(s) changed.`, input.focus, { step: input.step, marks })
    },
  })

  tool({
    name: 'studio_look',
    description:
      'Pixel Studio: look without changing. "frame" is the enlarged picture and text grid; "compare" shows before the last edit, now, silhouette, grayscale values and the reference; "frames" all frames of an animation; "tile" the frame repeated 3x3 and shifted half a tile with the seams marked, plus a seam measurement, for blocks and floors that must repeat; "lineup" every character side by side, to catch style drift; "zoom" is one part of the sprite (give box) enlarged as far as it goes: use it to check one object at a time in a big scene.',
    readOnly: true,
    input: {
      view: text('What to see', false, { enum: ['frame', 'zoom', 'compare', 'tile', 'frames', 'lineup'] }),
      box: text('For "zoom": "X Y W H" in sprite pixels, e.g. "70 40 30 24"', true),
      character: WHO, animation: ANIM, frame: FRAME,
    },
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
      if (input.view === 'tile') {
        const s = m.seams(t.c, t.pixels)
        const b = m.blockSeams(t.c, t.pixels)
        const turned = b ? `Block borders when each block is turned at random (Voxel Valley ground blocks are): brightness jumps ${b.ratio.toFixed(2)}x as much across a border as inside a block (1.0 or less is invisible; over 1.08 shows as a grid, usually from big smooth shapes or lone bright/dark pixels; fine grain and pebble-size shapes pass). ` : ''
        return {
          ok: true,
          message: `${turned}Seams: pixels across the wrap-around edge differ ${s.ratio.toFixed(2)}x as much as neighbours inside the tile (1.0 is seamless; over 1.3 shows). Worst: ${s.worst.map((w) => `${w.x},${w.y} ${w.label === 'x' ? 'right edge' : 'bottom edge'}`).join('; ')}. To test other joins without redrawing, use "wrap 8 8" to shift the layer with wrap-around, then "wrap -8 -8" to put it back.`,
          attachments: [attachment(tileSheet(t.c, t.pixels), 'tiled 3x3, shifted half a tile with the seams marked, and each block turned at random')],
        }
      }
      if (input.view === 'zoom') {
        if (!input.box) throw new Error('view "zoom" needs box: "X Y W H"')
        return report(t, `Zoomed on ${input.box}.`, input.box)
      }
      const { c, anim, index, pixels } = t
      if (input.view === 'frames') {
        const frames = c.anims[anim].frames
        return {
          ok: true,
          message: `${c.anims[anim].name}: ${frames.length} frame(s) at ${c.anims[anim].fps} fps. Changed from the frame before: ${frames.slice(1).map((f, i) => m.changed(frames[i], f)).join(', ') || 'n/a'}`,
          attachments: [attachment(sheet(frames.map((f, i) => ({ c, pixels: f, label: String(i + 1) }))), 'frames')],
        }
      }
      progressOf(c).compared = true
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
      // A trace is a silhouette with flat colors: the next step is the face.
      const state = progressOf(t.c)
      state.reached = Math.max(state.reached, STEPS.indexOf('flat'))
      state.compared = false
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
