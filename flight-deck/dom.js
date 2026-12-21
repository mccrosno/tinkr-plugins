// Small DOM helpers shared by the panel and the strip.

export const KIND_LABEL = { thinking: 'Thinking', replying: 'Replying', tool: 'Running', waiting: 'Waiting for you', idle: 'Idle' }

/** Create an element with a class, optional text and children. Text goes in as textContent. */
export function h(tag, cls, text, kids) {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text != null) el.textContent = text
  if (kids) el.append(...kids)
  return el
}

export function svgEl(tag, attrs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  return el
}

/**
 * A small ring gauge. set(fraction, level, tick) fills it clockwise from the top and colors
 * it by level (ok, warn, danger); tick (0 to 1, optional) puts a notch at that point.
 */
export function ring() {
  const svg = svgEl('svg', { viewBox: '0 0 16 16', class: 'fd-ring', 'aria-hidden': 'true' })
  const circle = (cls) => svgEl('circle', { class: cls, cx: 8, cy: 8, r: 5.8, pathLength: 100, transform: 'rotate(-90 8 8)' })
  const val = circle('fd-ring-val')
  // The tick is a thin light line across the ring, inside a gap cut out of the ring by a
  // mask. The gap is truly see-through, so it shows whatever is behind the pill and the
  // tick stands out against the fill and the track in every theme.
  const id = `fd-ring-cut-${Math.random().toString(36).slice(2, 10)}`
  const mask = svgEl('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 16, height: 16 })
  const cut = svgEl('line', { x1: 8, y1: 0.4, x2: 8, y2: 4.6, stroke: 'black', 'stroke-width': 3.2, 'stroke-linecap': 'round' })
  mask.append(svgEl('rect', { x: 0, y: 0, width: 16, height: 16, fill: 'white' }), cut)
  const defs = svgEl('defs', {})
  defs.append(mask)
  const body = svgEl('g', {})
  body.append(circle('fd-ring-track'), val)
  const tick = svgEl('line', { class: 'fd-ring-tick', x1: 8, y1: 0.8, x2: 8, y2: 4.2 })
  svg.append(defs, body, tick)
  return {
    el: svg,
    set(fraction, level, at) {
      const p = Math.max(0, Math.min(100, (Number(fraction) || 0) * 100))
      val.style.strokeDasharray = `${p} 100`
      val.style.opacity = p < 0.5 ? '0' : '1'
      svg.dataset.level = level
      tick.style.display = at == null ? 'none' : ''
      if (at == null) body.removeAttribute('mask')
      else {
        const turn = `rotate(${Math.max(0, Math.min(1, at)) * 360} 8 8)`
        cut.setAttribute('transform', turn)
        tick.setAttribute('transform', turn)
        body.setAttribute('mask', `url(#${id})`)
      }
    },
  }
}

