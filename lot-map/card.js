// The card that tells about a node: a short one on hover or keyboard focus, and a fuller
// one, with recent activity, that stays after a click. Listens on the whole drawing, so
// redrawing the nodes doesn't matter.

const MARKS = { running: '●', done: '·', error: '✕', switch: '◆' }
/** How many facts the hover card shows. */
const BRIEF = 3

function el(tag, className, text, parent) {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  parent?.append(node)
  return node
}

/** `describe(id)` is details.js's, or null for a node that's gone. */
export function createCard(host, svg, describe) {
  const card = el('div', 'lot-map-info', undefined, host)
  card.hidden = true
  // Made once, so a click on × isn't lost to the numbers changing under it.
  const head = el('div', 'lot-map-info-head', undefined, card)
  const title = el('span', 'lot-map-info-title', '', head)
  const closer = el('button', 'tk-icon-button lot-map-info-close', '×', head)
  closer.setAttribute('aria-label', 'Close')
  const body = el('div', 'lot-map-info-body', undefined, card)
  let pinned = null
  let hovered = null
  let shown = '' // what the card says now, so it isn't rebuilt for nothing

  const idAt = (target) => target.closest?.('[data-node]')?.getAttribute('data-node') ?? null

  function update() {
    const id = pinned ?? hovered
    const info = id ? describe(id) : null
    if (!info) {
      pinned = hovered = null
      card.hidden = true
      shown = ''
      return
    }
    const full = id === pinned
    const facts = full ? info.facts : info.facts.slice(0, BRIEF)
    const recent = full ? info.recent : []
    const says = JSON.stringify([id, full, info.title, facts, recent.map((r) => [r.label, r.state])])
    if (says !== shown) {
      const scrolled = card.dataset.about === id ? card.scrollTop : 0
      shown = says
      card.dataset.about = id
      card.toggleAttribute('data-pinned', full)
      title.textContent = info.title
      closer.hidden = !full
      body.replaceChildren()
      if (full) el('div', 'lot-map-info-about', info.about, body)
      for (const [label, value] of facts) {
        const line = el('div', 'lot-map-info-fact', undefined, body)
        el('span', '', label, line)
        el('b', '', String(value), line)
      }
      if (recent.length) {
        el('div', 'lot-map-info-label', 'Recent', body)
        for (const row of recent) {
          const line = el('div', 'lot-map-info-row', undefined, body)
          line.dataset.state = row.state
          el('span', '', MARKS[row.state], line)
          el('span', '', row.label, line).title = row.label
        }
      }
      if (!full) el('div', 'lot-map-info-hint', 'Click for more', body)
      card.hidden = false
      card.scrollTop = scrolled
    }
    place(id)
  }

  /** Beside the node, on the side facing the middle, and inside the picture. */
  function place(id) {
    const node = svg.querySelector(`[data-node="${CSS.escape(id)}"] circle:not([class*="halo"])`)
    if (!node) return
    const around = host.getBoundingClientRect()
    const at = node.getBoundingClientRect()
    const { offsetWidth: width, offsetHeight: height } = card
    const x = at.left + at.width / 2 - around.left
    const y = at.top + at.height / 2 - around.top
    const clamp = (v, max) => Math.max(4, Math.min(v, max - 4))
    const side = x < around.width / 2 ? at.right - around.left + 8 : at.left - around.left - width - 8
    // No room beside it: above or below instead.
    const fits = side >= 4 && side + width <= around.width - 4
    const left = fits ? side : clamp(x - width / 2, around.width - width)
    const top = fits ? y - height / 2 : y < around.height / 2 ? at.bottom - around.top + 8 : at.top - around.top - height - 8
    card.style.left = `${left}px`
    card.style.top = `${clamp(top, around.height - height)}px`
  }

  const hover = (id) => {
    if (hovered === id) return
    hovered = id
    update()
  }
  const pin = (id) => {
    pinned = pinned === id ? null : id
    hovered = null
    update()
  }
  const close = () => {
    pinned = hovered = null
    update()
  }

  svg.addEventListener('pointerover', (e) => hover(idAt(e.target)))
  svg.addEventListener('pointerleave', () => hover(null))
  svg.addEventListener('focusin', (e) => hover(idAt(e.target)))
  svg.addEventListener('focusout', () => hover(null))
  svg.addEventListener('click', (e) => (idAt(e.target) ? pin(idAt(e.target)) : close()))
  host.addEventListener('keydown', (e) => {
    const id = idAt(e.target)
    if (e.key === 'Escape' && (pinned || hovered)) close()
    else if ((e.key === 'Enter' || e.key === ' ') && id) pin(id)
    else return
    e.preventDefault()
  })
  closer.addEventListener('click', close)

  return { update, close, dispose: () => card.remove() }
}
