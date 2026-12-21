// The tab that rises from the middle of the message box: the plan's 5-hour and weekly
// limits as rings, then the session's cost, output, cache hits, tool calls and running agents. Context isn't here, since the message
// box shows it already. Click it to open the panel.

import { billedTip, fmtCost, fmtTok, fmtPct, fmtPlanPct, fmtWhen, fmtDur, fmtMoney, monthProgress } from './data.js'
import { h, ring, svgEl } from './dom.js'

/**
 * A curve from the tab's side down onto the box's top edge. It is drawn in real pixels, with
 * whole-pixel edges (the tab's padding edge and bottom), and the line sits half a border inside
 * them, which is the middle of the border it joins. Both sides are built from the same numbers,
 * the right one mirrored by its coordinates, not by a transform, so they match exactly.
 */
function flare(side) {
  const svg = svgEl('svg', { class: `fd-flare fd-flare-${side}`, 'aria-hidden': 'true' })
  const fill = svgEl('path', { class: 'fd-flare-fill' })
  const line = svgEl('path', { class: 'fd-flare-line' })
  svg.append(fill, line)
  /** w: the tab's width, h: its height, border: the line's width, radius: the tab's corner. */
  function shape(width, height, border) {
    svg.style.display = width > 0 && height > 0 ? '' : 'none'
    svg.setAttribute('width', String(width))
    svg.setAttribute('height', String(height))
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
    // Vertical where it leaves the tab, flat where it meets the box: an eased curve, not a corner.
    const x = (v) => (side === 'left' ? v : width - v)
    const half = border / 2
    const arc = `M${x(width - half)} 0C${x(width - half)} ${height * 0.5} ${x(width * 0.6)} ${height - half} ${x(0)} ${height - half}`
    line.setAttribute('d', arc)
    // The fill covers the tab's own side border below where the curve leaves it.
    fill.setAttribute('d', `${arc}V${height + 2}H${x(width + 1)}V0Z`)
  }
  return { el: svg, shape }
}

/**
 * Gives the tab the message box's own outline, corners, fill and glow. Themes restyle the
 * box in different ways, some with rules that only reach the box itself, so they are read
 * off it. Returns what stops watching.
 */
function mirrorComposer(wrap, tab, onChange) {
  const find = () => {
    const slot = wrap.closest('[data-tk-slot]')?.parentElement
    return slot?.nextElementSibling?.querySelector('[data-tk-part="chat.composer"]')
  }
  let last = ''

  function copy() {
    const box = find()
    if (!box) return
    const css = getComputedStyle(box)
    const now = [css.borderTopColor, css.borderTopWidth, css.borderTopLeftRadius, css.boxShadow, css.backgroundImage].join()
    if (now === last) return
    last = now
    const radius = parseFloat(css.borderTopLeftRadius) || 0
    // A gradient outline (a see-through border over a background layer) is copied whole.
    const painted = css.backgroundImage !== 'none'
    const colors = painted ? css.backgroundImage.match(/(?:rgba?|color|oklab|oklch)\([^()]*\)/g) ?? [] : []
    const clear = /(?:, 0\)|\/ 0\)|^transparent)$/.test(css.borderTopColor)
    const set = (name, value) => (value ? wrap.style.setProperty(name, value) : wrap.style.removeProperty(name))
    // The tab's top corners are tighter than the box's, so the corner and the curve below it
    // share the tab's short side without a straight run between them.
    set('--fd-radius', `${Math.min(radius, 10)}px`)
    set('--fd-flare', `${radius < 2 ? 0 : Math.min(radius, 12) + 1}px`)
    set('--fd-width', css.borderTopWidth)
    set('--fd-edge', css.borderTopColor)
    set('--fd-line', clear && colors.length > 1 ? colors[colors.length - 1] : css.borderTopColor)
    set('--fd-fill', painted ? colors[0] : '')
    set('--fd-glow', css.boxShadow === 'none' ? '' : css.boxShadow)
    tab.style.backgroundImage = painted ? css.backgroundImage : ''
    tab.style.backgroundOrigin = painted ? css.backgroundOrigin : ''
    tab.style.backgroundClip = painted ? css.backgroundClip : ''
    onChange?.()
  }

  // A theme can recolor the box at any moment (with what Claude is doing, on focus), and not
  // every such change can be listened for, so look again a few times a second.
  const timer = setInterval(copy, 120)

  return { sync: copy, stop: () => clearInterval(timer) }
}

export function buildStrip(host, ctx) {
  const wrap = h('div', 'fd-strip-wrap')
  const tab = h('button', 'fd-strip')
  tab.type = 'button'
  tab.setAttribute('aria-label', 'Open Flight Deck')
  tab.addEventListener('click', () => ctx.openDeck())

  const gauges = [
    ['session', '5h', '5-hour limit'],
    ['weekly_all', 'week', 'Weekly limit'],
  ].map(([kind, short, name]) => {
    const r = ring()
    const pct = h('b')
    const el = h('span', 'fd-gauge', null, [r.el, pct, h('span', null, short)])
    tab.append(el)
    return { kind, name, ring: r, pct, el }
  })
  // When the 5-hour window resets, beside its ring.
  const resets = h('span', 'fd-extra')
  gauges[0].el.append(resets)

  // Monthly credits (enterprise and extra usage): a ring with the month's progress as its notch.
  const creditRing = ring()
  const creditPct = h('b')
  const credits = h('span', 'fd-gauge', null, [creditRing.el, creditPct, h('span', null, 'credits')])
  tab.append(credits)

  const stat = (label, extra) => {
    const value = h('b')
    const name = h('span', null, label)
    const el = h('span', `fd-gauge${extra ? ' fd-extra' : ''}`, null, [value, name])
    tab.append(el)
    return { el, value, name }
  }
  const cost = stat('')
  cost.name.remove()
  const output = stat('out', true)
  const cache = stat('cache', true)
  const tools = stat('tools', true)
  const agents = stat('running', true)
  const flares = [flare('left'), flare('right')]
  tab.append(...flares.map((f) => f.el))
  wrap.append(tab)
  host.append(wrap)

  // The curves take their size from the tab's corner and height, which a theme can change.
  function reshape() {
    const look = getComputedStyle(wrap)
    const radius = parseFloat(look.getPropertyValue('--fd-radius')) || 0
    const border = parseFloat(look.getPropertyValue('--fd-width')) || 1
    const flat = parseFloat(look.getPropertyValue('--fd-flare')) || 0
    const height = Math.round(tab.offsetHeight - radius)
    const width = flat > 0 ? Math.round(flat * 1.6) : 0
    for (const f of flares) f.shape(width, height, border)
  }
  const mirror = mirrorComposer(wrap, tab, reshape)

  // The tab is centered, so at some widths its edges fall between device pixels. Its borders then
  // snap to one pixel while the curves are drawn at the other, and a stray line shows. Give the
  // tab a whole-pixel width and left edge so both land on the same pixels.
  function snap() {
    if (wrap.hidden) return
    const dpr = window.devicePixelRatio || 1
    tab.style.width = ''
    tab.style.marginLeft = ''
    const box = wrap.getBoundingClientRect()
    const width = Math.ceil(tab.getBoundingClientRect().width * dpr - 0.01) / dpr
    const left = Math.round((box.left + (box.width - width) / 2) * dpr) / dpr - box.left
    tab.style.width = `${width}px`
    tab.style.marginLeft = `${left}px`
    reshape()
  }
  const watcher = new ResizeObserver(snap)
  watcher.observe(wrap)

  function render() {
    ctx.applyLook(tab)
    mirror.sync()
    const { usage, data } = ctx.state()
    const read = usage?.fetchedAt ? `\nRead ${fmtDur(Date.now() - usage.fetchedAt)} ago` : ''
    for (const g of gauges) {
      const l = usage?.limits.find((x) => x.kind === g.kind && !x.expired)
      g.el.hidden = !l
      if (!l) continue
      const level = ctx.planLevel(l)
      g.ring.set(l.pct / 100, level, l.elapsed)
      g.pct.textContent = fmtPlanPct(l.pct)
      g.pct.dataset.level = level
      const until = l.resetsAt ? `, resets ${fmtWhen(l.resetsAt)}` : ''
      if (g.kind === 'session') resets.textContent = l.resetsAt ? `· ${fmtWhen(l.resetsAt)}` : ''
      const notch = l.elapsed != null ? `\nThe notch marks ${Math.round(l.elapsed * 100)}% of the window gone by` : ''
      g.el.title = `${g.name}: ${fmtPlanPct(l.pct)} used${until}${notch}${read}`
    }
    const x = usage?.extra
    credits.hidden = !(x?.enabled && x.limit)
    if (!credits.hidden) {
      const used = x.used ?? 0
      const pct = (used / x.limit) * 100
      const { elapsed, end } = monthProgress()
      const level = ctx.planLevel({ pct })
      creditRing.set(used / x.limit, level, elapsed)
      creditPct.textContent = fmtPlanPct(pct)
      creditPct.dataset.level = level
      credits.title = `Credits: ${fmtMoney(used, x.currency)} of ${fmtMoney(x.limit, x.currency)} used, resets ${fmtWhen(end)}\nThe notch marks ${Math.round(elapsed * 100)}% of the month gone by${read}`
    }
    cost.el.hidden = !ctx.showCost() || !data
    for (const s of [output, cache, tools]) s.el.hidden = !data
    if (data) {
      const t = data.totals
      const mode = ctx.costMode()
      const b = mode === 'billed' ? ctx.billed() : null
      if (b) {
        cost.value.textContent = fmtCost(b.cost)
        cost.el.title = `${billedTip(b, t.allCost)}${read}`
      } else {
        // Enterprise with the credits unreadable: the estimate stands in, marked with a ~.
        cost.value.textContent = mode === 'billed' ? `~${fmtCost(t.allCost)}` : fmtCost(t.allCost)
        cost.el.title = 'Estimated cost of this session at API prices'
      }
      output.value.textContent = fmtTok(t.output + t.subOutput)
      output.el.title = 'Output tokens, subagents included'
      cache.value.textContent = fmtPct(t.cacheHit)
      cache.el.title = `${fmtTok(t.read)} read from cache`
      tools.value.textContent = String(data.toolCalls)
      tools.el.title = `${data.toolCalls} tool calls${data.toolErrors ? `, ${data.toolErrors} failed` : ''}`
    }
    const running = ctx.agentGroups().flatMap((g) => g.agents).filter((a) => a.status === 'running').length
    agents.el.hidden = !running
    agents.value.textContent = String(running)
    agents.name.textContent = running === 1 ? 'agent' : 'agents'
    agents.el.title = 'Agents running, in any chat'
    wrap.hidden = gauges.every((g) => g.el.hidden) && credits.hidden && !data
    snap()
  }

  return {
    render,
    restyle: () => ctx.applyLook(tab),
    dispose: () => {
      mirror.stop()
      watcher.disconnect()
      wrap.remove()
    },
  }
}
