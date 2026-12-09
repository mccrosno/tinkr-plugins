// Open, save, export and delete: what the panel does with whole sprites.

import { toFile, fromFile, fromImage, uniqueName } from '../files.js'
import { exportSheet, bytes } from '../render.js'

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
    const { character, kit, reference } = fromFile(await file.text())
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

  return {
    open() {
      const input = document.createElement('input')
      Object.assign(input, { type: 'file', multiple: true, accept: '.json,image/png,image/gif,image/webp' })
      input.onchange = async () => {
        for (const file of input.files) await openOne(file).catch(report)
      }
      input.click()
    },
    async save() {
      try {
        const c = store.active()
        const text = toFile(c, store.kitOf(c), await store.reference(c))
        const path = await api.files.save({ name: `${c.name}.sprite.json`, data: new TextEncoder().encode(text) })
        if (path) api.notifications.info(`Saved ${path}`)
      } catch (error) {
        report(error)
      }
    },
    async exportPng() {
      try {
        const c = store.active()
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
        store.setActive(store.doc.characters[0]?.id ?? null)
        Object.assign(store.view, { anim: 0, frame: 0, mark: null, playing: false })
        if (store.view.screen !== 'lineup') store.view.screen = 'draw'
      }
      if (c.reference) api.data.remove(c.reference).catch((e) => api.log.warn(String(e)))
      store.changed()
    },
  }
}
