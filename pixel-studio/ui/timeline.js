// Frames of the animation on screen, as thumbnails.

import { el, button } from './dom.js'
import { sprite } from '../render.js'
import { MAX_FRAMES } from '../model.js'

export function mountTimeline(root, { api, store }) {
  const { view } = store
  const bar = el('div', { class: 'px-timeline' })
  root.append(bar)

  const set = (patch) => () => {
    Object.assign(view, patch)
    store.emit()
  }

  function update() {
    const c = store.active()
    const anim = c.anims[view.anim]
    const frames = anim.frames

    const add = (pixels) => () => {
      if (frames.length >= MAX_FRAMES) return
      store.remember(c)
      c.anims[view.anim].frames.splice(view.frame + 1, 0, pixels)
      view.frame++
      store.changed()
    }
    const remove = () => {
      store.remember(c)
      c.anims[view.anim].frames.splice(view.frame, 1)
      view.frame = Math.max(0, view.frame - 1)
      store.changed()
    }

    const names = el(
      'select',
      {
        class: 'px-select', title: 'Animation', 'aria-label': 'Animation',
        onChange: async (event) => {
          if (event.target.value !== '+') return set({ anim: Number(event.target.value), frame: 0, playing: false })()
          event.target.value = String(view.anim)
          const answer = await api.alerts.fire({ title: 'New animation', input: 'text', confirmButton: 'Create', cancelButton: 'Cancel', validate: (v) => (!v ? 'Give it a name' : c.anims.some((a) => a.name === v) ? 'Already used' : undefined) })
          if (!answer.isConfirmed) return
          store.remember(c)
          c.anims.push({ name: answer.value, fps: 6, frames: [frames[view.frame].slice()] })
          Object.assign(view, { anim: c.anims.length - 1, frame: 0 })
          store.changed()
        },
      },
      c.anims.map((a, i) => el('option', { value: String(i) }, a.name)),
      el('option', { value: '+' }, 'New animation…'),
    )
    names.value = String(view.anim)

    const fps = el('input', {
      class: 'px-fps', type: 'number', min: '1', max: '30', value: String(anim.fps), title: 'Frames a second', 'aria-label': 'Frames a second',
      onChange: (event) => {
        const value = Math.max(1, Math.min(30, Math.round(Number(event.target.value)) || anim.fps))
        store.remember(c)
        c.anims[view.anim] = { ...c.anims[view.anim], fps: value }
        store.changed()
      },
    })

    const strip = el(
      'div',
      { class: 'px-frames' },
      frames.map((pixels, i) => {
        const thumb = el('button', { type: 'button', class: 'px-frame', title: `Frame ${i + 1}`, 'aria-pressed': String(i === view.frame), onClick: set({ frame: i, playing: false }) })
        thumb.append(sprite(c, pixels, 1))
        return thumb
      }),
    )

    bar.replaceChildren(
      button(view.playing ? 'pause' : 'play', view.playing ? 'Stop' : 'Play', set({ playing: !view.playing }), { disabled: frames.length < 2 }),
      names,
      strip,
      button('plus', 'New empty frame', add(new Array(c.w * c.h).fill(''))),
      button('copy', 'Copy this frame', add(frames[view.frame].slice())),
      button('trash', 'Delete this frame', remove, { disabled: frames.length < 2 }),
      button('onion', 'Onion skin: show the frame before', set({ onion: !view.onion }), { pressed: view.onion }),
      fps,
    )
    strip.children[view.frame]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  return { update, destroy() {} }
}
