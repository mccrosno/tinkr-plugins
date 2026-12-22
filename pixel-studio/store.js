// The one copy of the studio's data and view state. Sections subscribe; saving is to
// api.data. A frame's pixel array is never changed once it's in the document (edits put
// a new one in), so history can share them.

import { emptyDoc, defaultKit, VERSION } from './model.js'
import { seedLessons } from './lessons.js'
import { pack, unpack } from './pack.js'

const FILE = 'studio.json'
const LESSONS = 'lessons.json'
const HISTORY = 60

// A copy's tab list is kept as JSON text in its settings; anything unreadable counts as none saved.
const readTabs = (text) => {
  try {
    const list = JSON.parse(text)
    return Array.isArray(list) ? list : null
  } catch {
    return null
  }
}

const snapshot = (c) => c.anims.map((a) => ({ ...a, frames: a.frames.slice() }))

export async function createStore(api) {
  const files = await api.data.list()
  let doc = emptyDoc()
  if (files.some((f) => f.name === FILE)) {
    // A file that can't be read throws here, so it is never saved over.
    doc = JSON.parse(await api.data.readText(FILE), unpack)
    if (doc.version !== VERSION) throw new Error(`studio.json is version ${doc.version}, this plugin reads ${VERSION}`)
  }

  // Lessons live in their own file. A first run starts from the seed lessons; after that
  // whatever is in the file (even nothing) is what there is.
  let lessons
  if (files.some((f) => f.name === LESSONS)) lessons = JSON.parse(await api.data.readText(LESSONS))
  else {
    lessons = seedLessons()
    await api.data.writeText(LESSONS, JSON.stringify(lessons))
  }

  const listeners = new Set()
  const histories = new Map()
  const references = new Map()
  const copies = new Map()
  let timer = null
  let saving = Promise.resolve()

  const view = {
    screen: 'draw', anim: 0, frame: 0, tool: 'pencil', color: doc.kits[0].ramps[0].colors[0],
    mirror: false, onion: false, playing: false, reference: false,
    grid: api.settings.get('grid') !== false, hover: null, mark: null,
  }

  const write = () => {
    timer = null
    saving = saving
      .then(() => api.data.writeText(FILE, JSON.stringify(doc, pack)))
      .catch((error) => {
        api.log.error('Saving failed', String(error))
        api.notifications.error('Pixel Studio could not save. See the Console.')
      })
  }

  const store = {
    view,
    get doc() { return doc },
    /** The tabs that are open; a closed sprite is kept, just not shown as a tab. */
    tabs: () => doc.characters.filter((c) => !c.closed),
    /** Sprites with no tab here, for the reopen menu. */
    closedTabs: () => doc.characters.filter((c) => c.closed),
    active: () => doc.characters.find((c) => c.id === doc.activeId && !c.closed) ?? doc.characters.find((c) => !c.closed) ?? null,
    kitOf: (c) => doc.kits.find((k) => k.name === c?.kit) ?? doc.kits[0] ?? defaultKit(),
    find(name) {
      if (!name) return store.active()
      const wanted = name.toLowerCase()
      const found = doc.characters.find((c) => c.id === name || c.name.toLowerCase() === wanted) ?? null
      // Working on a closed sprite brings its tab back.
      if (found?.closed) {
        delete found.closed
        store.changed()
      }
      return found
    },
    /** Close tabs (nothing is deleted). Returns how many were closed. */
    close(list) {
      let n = 0
      for (const c of list) if (!c.closed) (c.closed = true), n++
      if (n) {
        Object.assign(view, { anim: 0, frame: 0, mark: null, playing: false })
        store.changed()
      }
      return n
    },
    reopen(list) {
      let n = 0
      for (const c of list) if (c.closed) delete c.closed, n++
      if (n) store.changed()
      return n
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    /** Redraw, without saving: view state only. */
    emit() {
      const c = store.active()
      if (c) {
        view.anim = Math.min(view.anim, c.anims.length - 1)
        view.frame = Math.min(view.frame, c.anims[view.anim].frames.length - 1)
      }
      for (const fn of listeners) fn()
    },
    /** The document changed. */
    changed() {
      clearTimeout(timer)
      timer = setTimeout(write, 400)
      store.emit()
    },
    setActive(id) {
      doc.activeId = id
    },
    get lessons() { return lessons },
    /** The lessons list changed: save it and redraw. */
    lessonsChanged() {
      saving = saving
        .then(() => api.data.writeText(LESSONS, JSON.stringify(lessons)))
        .catch((error) => {
          api.log.error('Saving lessons failed', String(error))
          api.notifications.error('Pixel Studio could not save its lessons. See the Console.')
        })
      store.emit()
    },
    /**
     * The store as a copy of the panel sees it: the same artwork, history and saving, with
     * its own character and view. The first panel uses the store itself, which is the one
     * Claude's tools follow.
     */
    forPanel(key) {
      const saved = `panel:${key}`
      // A copy opened before: closing and reopening reuses its number.
      copies.delete(key)
      let id = api.settings.get(saved) ?? store.active()?.id ?? null
      const own = { ...view, screen: 'draw', anim: 0, frame: 0, playing: false, hover: null, mark: null }
      const panel = Object.create(store)
      panel.view = own
      // A copy has tabs of its own: only the sprites opened in it, not everything open elsewhere.
      const tabKey = `${saved}:tabs`
      let open = readTabs(api.settings.get(tabKey)) ?? (id ? [id] : [])
      const saveOpen = () => api.settings.set(tabKey, JSON.stringify(open))
      const present = () => open.map((i) => doc.characters.find((c) => c.id === i)).filter(Boolean)
      panel.tabs = present
      panel.closedTabs = () => doc.characters.filter((c) => !open.includes(c.id))
      panel.active = () => present().find((c) => c.id === id) ?? present()[0] ?? null
      panel.close = (list) => {
        const gone = list.filter((c) => open.includes(c.id))
        if (!gone.length) return 0
        open = open.filter((i) => !gone.some((c) => c.id === i))
        saveOpen()
        Object.assign(own, { anim: 0, frame: 0, mark: null, playing: false })
        store.emit()
        return gone.length
      }
      // Show exactly these sprites in this copy (a new window for one character).
      panel.only = (list) => {
        open = list.map((c) => c.id)
        saveOpen()
        panel.setActive(list[0]?.id ?? null)
        Object.assign(own, { anim: 0, frame: 0, mark: null, playing: false })
        store.changed()
      }
      panel.reopen = (list) => {
        const back = list.filter((c) => !open.includes(c.id))
        if (back.length) {
          open = [...open, ...back.map((c) => c.id)]
          saveOpen()
          store.emit()
        }
        return back.length
      }
      // Another panel may have removed the frame or animation this one was on.
      const clamp = () => {
        const c = panel.active()
        if (!c) return
        own.anim = Math.min(own.anim, c.anims.length - 1)
        own.frame = Math.min(own.frame, c.anims[own.anim].frames.length - 1)
      }
      panel.setActive = (next) => {
        id = next
        api.settings.set(saved, next)
      }
      panel.select = (c, anim = 0, frame = 0) => {
        // Choosing a sprite adds its tab to this panel only.
        if (!open.includes(c.id)) {
          open = [...open, c.id]
          saveOpen()
        }
        panel.setActive(c.id)
        Object.assign(own, { anim, frame, mark: null, playing: false })
        store.changed()
      }
      panel.subscribe = (fn) =>
        store.subscribe(() => {
          clamp()
          fn()
        })
      copies.set(key, panel)
      return panel
    },
    /** Put a character in a copy, whether or not it has been built yet. */
    showIn(key, what) {
      const list = Array.isArray(what) ? what : [what]
      const panel = copies.get(key)
      if (panel) {
        panel.view.screen = 'draw'
        panel.only(list)
      } else {
        api.settings.set(`panel:${key}`, list[0]?.id ?? null)
        api.settings.set(`panel:${key}:tabs`, JSON.stringify(list.map((c) => c.id)))
      }
    },
    select(c, anim = 0, frame = 0) {
      delete c.closed
      doc.activeId = c.id
      Object.assign(view, { anim, frame, mark: null, playing: false })
      store.changed()
    },
    history(c) {
      if (!histories.has(c.id)) histories.set(c.id, { undo: [], redo: [] })
      return histories.get(c.id)
    },
    /** Call before changing a character's frames or animations. */
    remember(c) {
      const h = store.history(c)
      h.undo.push(snapshot(c))
      if (h.undo.length > HISTORY) h.undo.shift()
      h.redo.length = 0
    },
    undo(c, redo = false) {
      const h = store.history(c)
      const next = (redo ? h.redo : h.undo).pop()
      if (!next) return false
      ;(redo ? h.undo : h.redo).push(snapshot(c))
      c.anims = next
      store.changed()
      return true
    },
    /** The frame as it was before the last change, for comparing. */
    before(c, anim, frame) {
      const undo = store.history(c).undo
      const now = c.anims[anim].frames[frame]
      for (let i = undo.length - 1; i >= 0; i--) {
        const old = undo[i][anim]?.frames[frame]
        if (old && old !== now) return old
      }
      return null
    },
    async reference(c) {
      if (!c.reference) return null
      if (!references.has(c.id)) references.set(c.id, await api.data.readText(c.reference))
      return references.get(c.id)
    },
    async setReference(c, dataUrl) {
      const path = `references/${c.id}.txt`
      await api.data.writeText(path, dataUrl)
      references.set(c.id, dataUrl)
      c.reference = path
      store.changed()
    },
    async flush() {
      if (timer) {
        clearTimeout(timer)
        write()
      }
      await saving
    },
  }
  return store
}
