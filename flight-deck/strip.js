// The tab that rises from the middle of the message box: the plan's 5-hour and weekly
// limits as rings, then the session's cost, output, cache hits, tool calls and running agents. Context isn't here, since the message
// box shows it already. Click it to open the panel.

import { fmtCost, fmtTok, fmtPct, fmtPlanPct, fmtWhen, fmtDur } from './data.js'
import { h, ring, svgEl } from './dom.js'

/** A curve from the tab's side down onto the box's top edge. */
function flare(side) {
  const arc = 'M12.5 0A12.5 12.5 0 0 1 0 12.5'
  const svg = svgEl('svg', { viewBox: '0 0 13 13', class: `fd-flare fd-flare-${side}`, 'aria-hidden': 'true' })
  svg.append(svgEl('path', { d: `${arc}V15H13V0Z`, class: 'fd-flare-fill' }), svgEl('path', { d: arc, class: 'fd-flare-line' }))
  return svg
}

/**
 * Gives the tab the message box's own outline, corners, fill and glow. Themes restyle the
 * box in different ways, some with rules that only reach the box itself, so they are read
 * off it. Returns what stops watching.
 */
function mirrorComposer(wrap, tab) {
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
    set('--fd-radius', `${Math.min(radius, 16)}px`)
    set('--fd-flare', `${radius < 2 ? 0 : Math.min(radius, 12) + 1}px`)
    set('--fd-width', css.borderTopWidth)
    set('--fd-edge', css.borderTopColor)
    set('--fd-line', clear && colors.length > 1 ? colors[colors.length - 1] : css.borderTopColor)
    set('--fd-fill', painted ? colors[0] : '')
    set('--fd-glow', css.boxShadow === 'none' ? '' : css.boxShadow)
    tab.style.backgroundImage = painted ? css.backgroundImage : ''
    tab.style.backgroundOrigin = painted ? css.backgroundOrigin : ''
    tab.style.backgroundClip = painted ? css.backgroundClip : ''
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
  tab.append(flare('left'), flare('right'))
  wrap.append(tab)
  host.append(wrap)
  const mirror = mirrorComposer(wrap, tab)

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
    cost.el.hidden = !ctx.showCost() || !data
    for (const s of [output, cache, tools]) s.el.hidden = !data
    if (data) {
      const t = data.totals
      cost.value.textContent = fmtCost(t.allCost)
      cost.el.title = 'Estimated cost of this session at API prices'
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
    wrap.hidden = gauges.every((g) => g.el.hidden) && !data
  }

  return {
    render,
    restyle: () => ctx.applyLook(tab),
    dispose: () => {
      mirror.stop()
      wrap.remove()
    },
  }
}
