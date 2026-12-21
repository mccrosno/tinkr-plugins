// Open, save, export and delete: what the panel does with whole sprites.

import { toFile, fromFile, fromImage, uniqueName } from '../files.js'
import { exportSheet, bytes } from '../render.js'
import { newId } from '../model.js'

async function readImage(file) {
  const image = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  // Refuse a huge picture before copying its pixels.
  if (image.width > 1024 || image.height > 1024) throw new Error(`The picture is ${image.width}×${image.height}; sprites are at most 128 on a side`)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(image, 0, 0)
  return ctx.getImageData(0, 0, image.width, image.height)
}

export function createActions({ api, store }) {
  const add = (c) => {
    c.name = uniqueName(c.name, store.doc.characters.map((o) => o.name))
    store.doc.characters.push(c)
    store.view.screen = 'draw'
    store.select(c)
  }

  async function openOne(file) {
    if (file.size > 20 * 1024 * 1024) throw new Error('The file is over 20 MB')
    if (file.type.startsWith('image/')) {
      const data = await readImage(file)
      const kit = store.kitOf(store.active()).name
      return add(fromImage(file.name.replace(/\.[^.]+$/, '') || 'Sprite', data.width, data.height, data.data, kit))
    }
    return openText(await file.text())
  }

  async function openText(text) {
    const { character, kit, reference } = fromFile(text)
    const same = store.doc.kits.find((k) => JSON.stringify(k) === JSON.stringify(kit))
    if (!same) {
      kit.name = uniqueName(kit.name, store.doc.kits.map((k) => k.name))
      store.doc.kits.push(kit)
    }
    character.kit = (same ?? kit).name
    add(character)
    if (reference) await store.setReference(character, reference)
  }

  const report = (error) => {
    api.log.error(String(error))
    api.notifications.error(error.message ?? String(error))
  }

  const SAVED = 'saved'

  return {
    /** Every sprite, to the plugin's own folder. */
    async saveAll() {
      try {
        for (const c of store.doc.characters) {
          const name = c.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-')
          await api.data.writeText(`${SAVED}/${name}.sprite.json`, toFile(c, store.kitOf(c), await store.reference(c)))
        }
        api.notifications.info(`Saved ${store.doc.characters.length} sprite(s) in Pixel Studio's saved folder`)
      } catch (error) {
        report(error)
      }
    },
    async open() {
      try {
        // Tinkr 3.5.3 and later: Tinkr's own dialog, opening in the saved sprites folder.
        if (api.files.open) {
          const picked = await api.files.open({
            multiple: true,
            title: 'Open a sprite file or picture',
            startIn: { data: SAVED },
            filters: [{ name: 'Sprites and pictures', extensions: ['json', 'png', 'gif', 'webp'] }],
          })
          for (const item of picked) {
            const type = { png: 'image/png', gif: 'image/gif', webp: 'image/webp' }[item.name.split('.').pop().toLowerCase()] ?? ''
            await openOne(new File([await item.readBytes()], item.name, { type })).catch(report)
          }
          return
        }
        // The browser's own file chooser; it opens in the folder you last used.
        if (window.showOpenFilePicker) {
          const handles = await window.showOpenFilePicker({
            multiple: true,
            types: [{ description: 'Sprites and pictures', accept: { 'application/json': ['.json'], 'image/*': ['.png', '.gif', '.webp'] } }],
          })
          for (const handle of handles) await openOne(await handle.getFile()).catch(report)
          return
        }
      } catch (error) {
        if (error?.name === 'AbortError') return
        api.log.warn('showOpenFilePicker failed, using a file input', String(error))
      }
      const input = document.createElement('input')
      Object.assign(input, { type: 'file', multiple: true, accept: '.json,image/png,image/gif,image/webp' })
      input.style.display = 'none'
      document.body.append(input)
      input.onchange = async () => {
        for (const file of input.files) await openOne(file).catch(report)
        input.remove()
      }
      input.oncancel = () => input.remove()
      input.click()
    },
    async rename(c) {
      const others = store.doc.characters.filter((o) => o !== c).map((o) => o.name.toLowerCase())
      const answer = await api.alerts.fire({
        title: `Rename ${c.name}`, input: 'text', inputValue: c.name, confirmButton: 'Rename', cancelButton: 'Cancel',
        validate: (v) => (!String(v).trim() ? 'Give it a name' : others.includes(String(v).trim().toLowerCase()) ? 'Already used' : undefined),
      })
      if (!answer.isConfirmed) return
      c.name = String(answer.value).trim()
      store.changed()
    },
    async duplicate(c) {
      const copy = structuredClone(c)
      copy.id = newId()
      copy.name = uniqueName(`${c.name} copy`, store.doc.characters.map((o) => o.name))
      copy.reference = null
      const reference = await store.reference(c)
      store.doc.characters.splice(store.doc.characters.indexOf(c) + 1, 0, copy)
      store.view.screen = 'draw'
      store.select(copy)
      if (reference) await store.setReference(copy, reference)
    },
    async save(target) {
      try {
        const c = target ?? store.active()
        const text = toFile(c, store.kitOf(c), await store.reference(c))
        const path = await api.files.save({ name: `${c.name}.sprite.json`, data: new TextEncoder().encode(text), startIn: { data: SAVED } })
        if (path) api.notifications.info(`Saved ${path}`)
      } catch (error) {
        report(error)
      }
    },
    async exportPng(target) {
      try {
        const c = target ?? store.active()
        const path = await api.files.save({ name: `${c.name}.png`, data: await bytes(exportSheet(c).canvas) })
        if (path) api.notifications.info(`Saved ${path}`)
      } catch (error) {
        report(error)
      }
    },
    async remove(c) {
      const answer = await api.alerts.fire({ icon: 'warning', title: `Delete ${c.name}?`, text: "All its frames go. This can't be undone.", confirmButton: 'Delete', cancelButton: 'Cancel' })
      if (!answer.isConfirmed) return
      const wasActive = store.active() === c
      store.doc.characters = store.doc.characters.filter((other) => other !== c)
      if (wasActive) {
        store.setActive(store.doc.characters.find((o) => !o.closed)?.id ?? null)
        Object.assign(store.view, { anim: 0, frame: 0, mark: null, playing: false })
        if (store.view.screen !== 'lineup') store.view.screen = 'draw'
      }
      if (c.reference) api.data.remove(c.reference).catch((e) => api.log.warn(String(e)))
      store.changed()
    },
  }
}
