// The Draw screen: tool rail, canvas (with actual size and reference), palette and status.

import { el, button } from './dom.js'
import { drawPixels, inspection } from '../render.js'
import { linePoints, setPixel, floodFill, kitColors, checks, colorKeys } from '../model.js'

const TOOLS = [
  ['pencil', 'Pencil (B)', 'b'],
  ['eraser', 'Eraser (E)', 'e'],
  ['fill', 'Fill (G)', 'g'],
  ['line', 'Line (L)', 'l'],
  ['hand', 'Pan (H, or hold Space, or drag with the middle button)', 'h'],
]

const MAX_ZOOM = 64
const MINI = 88 // the biggest the overview gets on either side, however large the sprite
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

export function mountDraw(root, { api, store }) {
  const { view } = store
  const rail = el('div', { class: 'px-rail' })
  const canvas = el('canvas', { class: 'px-canvas' })
  const actual = el('canvas', { class: 'px-actual' })
  const viewBox = el('div', { class: 'px-viewbox' })
  const mini = el('div', { class: 'px-mini', title: 'Overview: click or drag to move around' }, actual, viewBox)
  const zoomLabel = el('span', { class: 'px-zoom-label' })
  const zoomBar = el(
    'div',
    { class: 'px-zoombar' },
    button('zoomOut', 'Zoom out', () => zoomBy(-1)),
    zoomLabel,
    button('zoomIn', 'Zoom in (or scroll the wheel)', () => zoomBy(1)),
    button('fit', 'Fit the whole sprite', () => {
      view.zoom = 0
      paint()
    }),
  )
  const stage = el('div', { class: 'px-stage', tabindex: '0' }, canvas, mini, zoomBar)
  const reference = el('img', { class: 'px-reference', alt: 'Reference' })
  const middle = el('div', { class: 'px-middle' }, stage, reference)
  const palette = el('div', { class: 'px-palette' })
  const status = el('div', { class: 'px-status' })
  const problems = el('div', { class: 'px-problems', hidden: true })
  root.append(el('div', { class: 'px-draw' }, rail, middle), problems, el('div', { class: 'px-foot' }, palette, status))

  let zoom = 1
  let seen = null // how much of the sprite shows, in sprite pixels
  let offset = { x: 0, y: 0 } // how far the view is scrolled, in screen pixels
  let shownSprite = null
  let spaceDown = false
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
    if (c !== shownSprite) {
      shownSprite = c
      view.zoom = 0
      view.ox = view.oy = undefined
    }
    const box = stage.getBoundingClientRect()
    const ratio = window.devicePixelRatio || 1
    const fit = Math.max(1, Math.floor(Math.min((box.width - 16) / c.w, (box.height - 16) / c.h)))
    zoom = view.zoom ? clamp(view.zoom, 1, MAX_ZOOM) : fit

    // The canvas is only as big as what shows: the whole sprite, or the part of it that fits the stage.
    const cw = Math.max(1, Math.min(c.w * zoom, Math.floor(box.width - 4)))
    const ch = Math.max(1, Math.min(c.h * zoom, Math.floor(box.height - 4)))
    seen = { w: cw / zoom, h: ch / zoom }
    const ox = clamp(view.ox ?? (c.w - seen.w) / 2, 0, Math.max(0, c.w - seen.w))
    const oy = clamp(view.oy ?? (c.h - seen.h) / 2, 0, Math.max(0, c.h - seen.h))
    view.ox = ox
    view.oy = oy
    // Whole device pixels, so the sprite's pixels stay sharp while panning.
    offset = { x: Math.round(ox * zoom * ratio) / ratio, y: Math.round(oy * zoom * ratio) / ratio }

    canvas.style.width = `${cw}px`
    canvas.style.height = `${ch}px`
    canvas.width = Math.round(cw * ratio)
    canvas.height = Math.round(ch * ratio)
    const ctx = canvas.getContext('2d')
    ctx.scale(ratio, ratio)
    ctx.translate(-offset.x, -offset.y)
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
    stage.toggleAttribute('data-pan', view.tool === 'hand' || spaceDown)

    // The overview never grows past MINI on a side, and goes away when it would crowd the stage.
    const scale = Math.min(1, MINI / Math.max(c.w, c.h))
    const mw = Math.max(1, Math.round(c.w * scale))
    const mh = Math.max(1, Math.round(c.h * scale))
    mini.hidden = box.width < mw * 3 + 24 || box.height < mh * 2.5 + 24
    actual.width = c.w
    actual.height = c.h
    actual.style.width = `${mw}px`
    actual.style.height = `${mh}px`
    drawPixels(actual.getContext('2d'), c, pixels, 1)
    const cropped = seen.w < c.w - 0.001 || seen.h < c.h - 0.001
    viewBox.hidden = !cropped
    if (cropped) {
      Object.assign(viewBox.style, {
        left: `${(ox / c.w) * 100}%`, top: `${(oy / c.h) * 100}%`,
        width: `${Math.min(1, seen.w / c.w) * 100}%`, height: `${Math.min(1, seen.h / c.h) * 100}%`,
      })
    }
    zoomLabel.textContent = `${zoom}×`
    zoomLabel.title = view.zoom ? 'Zoom' : 'Zoom (fitted to the window)'
  }

  // Zoom one step, keeping the sprite point under (dx, dy) from the stage's middle where it is.
  function zoomBy(direction, dx = 0, dy = 0) {
    const c = store.active()
    if (!c || !seen) return
    const next = clamp(direction > 0 ? Math.max(zoom + 1, Math.round(zoom * 1.25)) : Math.min(zoom - 1, Math.round(zoom / 1.25)), 1, MAX_ZOOM)
    if (next === zoom) return
    const box = stage.getBoundingClientRect()
    const ax = view.ox + seen.w / 2 + dx / zoom
    const ay = view.oy + seen.h / 2 + dy / zoom
    const nw = Math.min(c.w * next, Math.floor(box.width - 4)) / next
    const nh = Math.min(c.h * next, Math.floor(box.height - 4)) / next
    view.zoom = next
    view.ox = ax - dx / next - nw / 2
    view.oy = ay - dy / next - nh / 2
    paint()
  }

  const at = (event) => {
    const box = canvas.getBoundingClientRect()
    return { x: Math.floor((event.clientX - box.left + offset.x) / zoom), y: Math.floor((event.clientY - box.top + offset.y) / zoom) }
  }

  // Moving around: the hand tool, Space held down, or the middle button.
  let pan = null
  const beginPan = (event) => {
    pan = { x: event.clientX, y: event.clientY, ox: view.ox, oy: view.oy }
    stage.setAttribute('data-panning', '')
    canvas.setPointerCapture(event.pointerId)
  }
  const movePan = (event) => {
    view.ox = pan.ox - (event.clientX - pan.x) / zoom
    view.oy = pan.oy - (event.clientY - pan.y) / zoom
    paint()
  }
  const endPan = () => {
    pan = null
    stage.removeAttribute('data-panning')
  }

  // The overview: click or drag to centre the view on a spot.
  const jump = (event) => {
    const c = store.active()
    const box = mini.getBoundingClientRect()
    view.ox = ((event.clientX - box.left) / box.width) * c.w - seen.w / 2
    view.oy = ((event.clientY - box.top) / box.height) * c.h - seen.h / 2
    paint()
  }
  let jumping = false
  mini.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    jumping = true
    mini.setPointerCapture(event.pointerId)
    jump(event)
  })
  mini.addEventListener('pointermove', (event) => jumping && jump(event))
  mini.addEventListener('pointerup', () => (jumping = false))
  mini.addEventListener('pointercancel', () => (jumping = false))

  stage.addEventListener(
    'wheel',
    (event) => {
      if (!event.deltaY || view.playing) return
      event.preventDefault()
      const box = stage.getBoundingClientRect()
      zoomBy(event.deltaY < 0 ? 1 : -1, event.clientX - (box.left + box.width / 2), event.clientY - (box.top + box.height / 2))
    },
    { passive: false },
  )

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
    if (view.playing || (event.button !== 0 && event.button !== 1)) return
    event.preventDefault()
    stage.focus()
    if (event.button === 1 || view.tool === 'hand' || spaceDown) return void beginPan(event)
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
    if (pan) return movePan(event)
    const point = at(event)
    where.textContent = `${point.x},${point.y}`
    if (!stroke || view.tool === 'fill') return
    apply(view.tool === 'line' ? stroke.from : stroke.last, point)
    stroke.last = point
    paint()
  })
  canvas.addEventListener('pointerleave', () => (where.textContent = ''))
  const finish = () => {
    if (pan) return endPan()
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
    if (key === ' ' || event.code === 'Space') {
      event.preventDefault()
      spaceDown = true
      stage.setAttribute('data-pan', '')
      return
    }
    if (key === '+' || key === '=' || key === '-') return zoomBy(key === '-' ? -1 : 1)
    if (key === '0') {
      view.zoom = 0
      return paint()
    }
    const tool = !event.ctrlKey && !event.altKey && !event.metaKey && TOOLS.find((t) => t[2] === key)
    if (tool) {
      view.tool = tool[0]
      store.emit()
    }
  })
  stage.addEventListener('keyup', (event) => {
    if (event.code !== 'Space') return
    spaceDown = false
    paint()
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
