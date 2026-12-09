// The Draw screen: tool rail, canvas (with actual size and reference), palette and status.

import { el, button } from './dom.js'
import { drawPixels, inspection } from '../render.js'
import { linePoints, setPixel, floodFill, kitColors, checks, colorKeys } from '../model.js'

const TOOLS = [
  ['pencil', 'Pencil (B)', 'b'],
  ['eraser', 'Eraser (E)', 'e'],
  ['fill', 'Fill (G)', 'g'],
  ['line', 'Line (L)', 'l'],
]

export function mountDraw(root, { api, store }) {
  const { view } = store
  const rail = el('div', { class: 'px-rail' })
  const canvas = el('canvas', { class: 'px-canvas' })
  const actual = el('canvas', { class: 'px-actual', title: 'Actual size' })
  const stage = el('div', { class: 'px-stage', tabindex: '0' }, canvas, actual)
  const reference = el('img', { class: 'px-reference', alt: 'Reference' })
  const middle = el('div', { class: 'px-middle' }, stage, reference)
  const palette = el('div', { class: 'px-palette' })
  const status = el('div', { class: 'px-status' })
  const problems = el('div', { class: 'px-problems', hidden: true })
  root.append(el('div', { class: 'px-draw' }, rail, middle), problems, el('div', { class: 'px-foot' }, palette, status))

  let zoom = 1
  let stroke = null
  let showProblems = false
  let timer = null
  let playing = 0
  const where = el('span', { class: 'px-where' })

  const current = () => {
    const c = store.active()
    return { c, frames: c.anims[view.anim].frames, pixels: stroke?.pixels ?? c.anims[view.anim].frames[view.frame] }
  }

  function paint() {
    const c = store.active()
    if (!c) return
    const { frames } = current()
    const index = view.playing ? playing % frames.length : view.frame
    const pixels = view.playing ? frames[index] : current().pixels
    const box = stage.getBoundingClientRect()
    zoom = Math.max(1, Math.floor(Math.min((box.width - 16) / c.w, (box.height - 16) / c.h)))
    const ratio = window.devicePixelRatio || 1
    canvas.style.width = `${c.w * zoom}px`
    canvas.style.height = `${c.h * zoom}px`
    canvas.width = Math.round(c.w * zoom * ratio)
    canvas.height = Math.round(c.h * zoom * ratio)
    const ctx = canvas.getContext('2d')
    ctx.scale(ratio, ratio)
    ctx.imageSmoothingEnabled = false
    if (view.onion && !view.playing && view.frame > 0) drawPixels(ctx, c, frames[view.frame - 1], zoom, { alpha: 0.3 })
    drawPixels(ctx, c, pixels, zoom)
    if (view.grid && zoom >= 4 && !view.playing) {
      ctx.fillStyle = api.themes.token('border')
      for (let x = 0; x <= c.w; x++) ctx.fillRect(x * zoom - (x === c.w ? 1 : 0), 0, 1, c.h * zoom)
      for (let y = 0; y <= c.h; y++) ctx.fillRect(0, y * zoom - (y === c.h ? 1 : 0), c.w * zoom, 1)
    }
    if (view.mark) {
      ctx.strokeStyle = api.themes.token('accent')
      ctx.lineWidth = 2
      ctx.strokeRect(view.mark.x * zoom, view.mark.y * zoom, zoom, zoom)
    }
    actual.width = c.w
    actual.height = c.h
    drawPixels(actual.getContext('2d'), c, pixels, 1)
  }

  const at = (event) => {
    const box = canvas.getBoundingClientRect()
    return { x: Math.floor((event.clientX - box.left) / zoom), y: Math.floor((event.clientY - box.top) / zoom) }
  }

  function apply(from, to) {
    const c = store.active()
    const color = view.tool === 'eraser' ? '' : view.color
    if (view.tool === 'line') stroke.pixels = stroke.base.slice()
    for (const [x, y] of linePoints(from.x, from.y, to.x, to.y)) {
      setPixel(c, stroke.pixels, x, y, color)
      if (view.mirror) setPixel(c, stroke.pixels, c.w - 1 - x, y, color)
    }
  }

  async function mark(point) {
    const { c, pixels } = current()
    if (point.x < 0 || point.y < 0 || point.x >= c.w || point.y >= c.h) return
    view.mark = point
    view.tool = 'pencil'
    store.emit()
    const picture = inspection(c, pixels, { marks: [point] })
    picture.toBlob((blob) => blob && api.agent.attach(blob, `${c.name}-mark.png`))
    api.agent.setDraft(`In Pixel Studio, ${c.name}, ${c.anims[view.anim].name} frame ${view.frame + 1}, at ${point.x},${point.y}: `)
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || view.playing) return
    event.preventDefault()
    stage.focus()
    const point = at(event)
    if (view.tool === 'pin') return void mark(point)
    const { c, pixels } = current()
    const base = pixels
    stroke = { c, anim: view.anim, frame: view.frame, base, pixels: base.slice(), from: point, last: point }
    canvas.setPointerCapture(event.pointerId)
    if (view.tool === 'fill') floodFill(c, stroke.pixels, point.x, point.y, view.color)
    else apply(point, point)
    paint()
  })
  canvas.addEventListener('pointermove', (event) => {
    const point = at(event)
    where.textContent = `${point.x},${point.y}`
    if (!stroke || view.tool === 'fill') return
    apply(view.tool === 'line' ? stroke.from : stroke.last, point)
    stroke.last = point
    paint()
  })
  canvas.addEventListener('pointerleave', () => (where.textContent = ''))
  const finish = () => {
    if (!stroke) return
    const done = stroke
    stroke = null
    if (done.pixels.some((p, i) => p !== done.base[i])) {
      store.remember(done.c)
      done.c.anims[done.anim].frames[done.frame] = done.pixels
      store.changed()
    } else paint()
  }
  canvas.addEventListener('pointerup', finish)
  canvas.addEventListener('pointercancel', finish)

  stage.addEventListener('keydown', (event) => {
    const c = store.active()
    const key = event.key.toLowerCase()
    if ((event.ctrlKey || event.metaKey) && (key === 'z' || key === 'y')) {
      event.preventDefault()
      event.stopPropagation()
      store.undo(c, key === 'y' || event.shiftKey)
      return
    }
    const tool = !event.ctrlKey && !event.altKey && !event.metaKey && TOOLS.find((t) => t[2] === key)
    if (tool) {
      view.tool = tool[0]
      store.emit()
    }
  })

  function draw() {
    const c = store.active()
    const { pixels } = current()
    const kit = store.kitOf(c)
    const set = (patch) => () => {
      Object.assign(view, patch)
      store.emit()
    }
    const history = store.history(c)
    rail.replaceChildren(
      ...TOOLS.map(([name, title]) => button(name, title, set({ tool: name }), { pressed: view.tool === name })),
      button('mirror', 'Mirror left and right', set({ mirror: !view.mirror }), { pressed: view.mirror }),
      button('pin', 'Mark a spot for Claude', set({ tool: 'pin' }), { pressed: view.tool === 'pin' }),
      el('span', { class: 'px-gap' }),
      button('undo', 'Undo', () => store.undo(c), { disabled: !history.undo.length }),
      button('redo', 'Redo', () => store.undo(c, true), { disabled: !history.redo.length }),
    )

    const swatch = (color) =>
      el('button', {
        type: 'button', class: 'px-swatch', style: `background:${color}`, title: `${color} (${colorKeys(kit).get(color) ?? ''})`,
        'aria-label': color, 'aria-pressed': String(view.color === color),
        onClick: set({ color, tool: view.tool === 'eraser' || view.tool === 'pin' ? 'pencil' : view.tool }),
      })
    const extra = [...new Set(pixels.filter((p) => p && !kitColors(kit).includes(p)))]
    palette.replaceChildren(
      ...kit.ramps.map((ramp) => el('span', { class: 'px-ramp', 'aria-label': ramp.name }, ramp.colors.map(swatch))),
      extra.length ? el('span', { class: 'px-ramp px-extra', title: 'Outside the kit' }, extra.map(swatch)) : '',
    )

    const found = checks(c, pixels, kit)
    if (!found.length) showProblems = false
    status.replaceChildren(
      el('span', { class: 'px-size' }, `${c.w}×${c.h}`),
      where,
      el('span', { class: 'px-gap' }),
      button('image', c.reference ? 'Reference beside the canvas' : 'Add a reference: paste or drop a picture here', () => (c.reference ? set({ reference: !view.reference })() : pick.click()), { pressed: view.reference && !!c.reference }),
      button('grid', 'Grid', set({ grid: !view.grid }), { pressed: view.grid }),
      button('warn', found.length ? `Checks: ${found.length} to look at` : 'Checks: nothing found', () => {
        showProblems = !showProblems && found.length > 0
        draw()
      }, { pressed: showProblems, className: found.length ? 'px-warn' : '' }),
    )
    problems.hidden = !showProblems
    problems.replaceChildren(
      ...found.map((p) =>
        el('div', { class: 'px-problem' }, el('span', {}, p.text), p.x === undefined ? '' : button('pin', 'Show it', set({ mark: { x: p.x, y: p.y } }))),
      ),
    )

    reference.hidden = !(view.reference && c.reference)
    if (!reference.hidden) store.reference(c).then((url) => url && store.active() === c && (reference.src = url)).catch((e) => api.log.error(String(e)))

    clearInterval(timer)
    if (view.playing) {
      timer = setInterval(() => {
        playing++
        paint()
      }, 1000 / c.anims[view.anim].fps)
    }
    paint()
  }

  async function useReference(file) {
    const c = store.active()
    if (!c || !file?.type.startsWith('image/')) return
    if (file.size > 10 * 1024 * 1024) return void api.notifications.error('That picture is over 10 MB')
    const reader = new FileReader()
    reader.onload = async () => {
      view.reference = true
      await store.setReference(c, reader.result)
    }
    reader.readAsDataURL(file)
  }
  const pick = el('input', { type: 'file', accept: 'image/*', hidden: true, onChange: () => useReference(pick.files[0]) })
  root.append(pick)
  stage.addEventListener('paste', (event) => {
    const file = [...event.clipboardData.files][0]
    if (!file) return
    event.preventDefault()
    useReference(file)
  })
  stage.addEventListener('dragover', (event) => event.preventDefault())
  stage.addEventListener('drop', (event) => {
    event.preventDefault()
    useReference(event.dataTransfer.files[0])
  })

  const resize = new ResizeObserver(paint)
  resize.observe(stage)

  return {
    update: draw,
    destroy() {
      resize.disconnect()
      clearInterval(timer)
    },
  }
}
