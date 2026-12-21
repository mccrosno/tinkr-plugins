// The panel. What the agent is doing, context, plan limits and four numbers are always in
// view; everything else is a section that opens and closes. The chart and the limits have a
// hover card of their own; other hover text is a `title`, which Tinkr draws as its tooltip.

import { billedTip, contextOf, costOf, fmtTok, fmtCost, fmtPct, fmtDur, fmtClock, fmtWhen, fmtMoney, fmtPlanPct, monthProgress } from './data.js'
import { h, svgEl, KIND_LABEL } from './dom.js'

const CHART_POINTS = 120
const RECENT_TURNS = 5
const MAX_AGENTS = 6
const SECTIONS = [
  ['activity', 'Activity'],
  ['agents', 'Agents'],
  ['tokens', 'Tokens'],
  ['tools', 'Tools'],
  ['turns', 'Turns'],
  ['machine', 'This machine'],
]
const PILL_TONE = { thinking: 'running', replying: 'info', tool: 'running', waiting: 'warn', idle: 'neutral' }
const OUTCOME = { success: '✓', aborted: '■', error: '✗', running: '●' }

/** Build the deck in `host`. `ctx` is what index.js knows; see the calls to it below. */
export function buildDeck(host, ctx) {
  const root = h('div', 'fd')
  const status = h('div', 'fd-status')
  status.setAttribute('role', 'status')
  const { components } = ctx
  // What the agent is doing, as a pill: thinking and tools pulse, waiting for you is a warning.
  const pill = components.create('tk-status-pill', { label: '', tone: 'neutral', live: true, size: 's' })
  const elapsed = h('span', 'fd-elapsed')
  status.append(pill.el, elapsed)
  const about = h('div', 'fd-about')
  const notice = h('div', 'fd-notice')
  const context = h('div', 'fd-context')
  const limits = h('div', 'fd-limits')
  const stats = h('div', 'fd-stats')
  const top = h('div', 'fd-top', null, [status, about, notice, context, limits, stats])
  const tip = h('div', 'fd-tip')
  tip.hidden = true
  root.append(top, tip)

  /** A card of name and value rows beside the pointer. */
  function showTip(e, title, rows) {
    tip.replaceChildren(h('b', null, title), ...rows.map(([k, v]) => h('div', null, null, [h('span', null, k), h('span', null, v)])))
    tip.hidden = false
    const box = root.getBoundingClientRect()
    const x = e.clientX - box.left
    const y = e.clientY - box.top
    const left = x + 12 + tip.offsetWidth > box.width - 4 ? x - 12 - tip.offsetWidth : x + 12
    const above = y + 12 + tip.offsetHeight > box.height - 4
    tip.style.left = `${Math.max(4, left)}px`
    tip.style.top = `${root.scrollTop + Math.max(4, above ? y - 12 - tip.offsetHeight : y + 12)}px`
  }
  const hideTip = () => (tip.hidden = true)

  // Hover cards for everything but the chart (which follows the pointer along its line).
  // An element says what to show by being passed through hoverable(); one tk-hover on the
  // panel finds it again when the pointer or the keyboard lands on it.
  const cards = new WeakMap()
  const hoverable = (el, title, rows) => {
    el.dataset.tkHover = ''
    cards.set(el, { title, rows: rows.map(([label, value]) => ({ label, value })) })
    return el
  }
  components.attach('tk-hover', root, { resolve: (target) => cards.get(target) ?? null })

  const open = { activity: true, agents: true, ...ctx.openSections() }
  const sections = {}
  for (const [id, title] of SECTIONS) {
    const section = components.create('tk-section', {
      title,
      collapsible: true,
      open: !!open[id],
      density: 'compact',
      onToggle: (isOpen) => {
        state.open = typeof isOpen === 'boolean' ? isOpen : !state.open
        ctx.setSectionOpen(id, state.open)
      },
    })
    const body = section.slot('body')
    body.classList.add('fd-body')
    // The count beside the title: the draw functions set `note.textContent` as before.
    const note = {
      set textContent(text) {
        section.update({ count: text || null })
      },
    }
    const state = { open: !!open[id] }
    root.append(section.el)
    sections[id] = { el: section.el, note, body, state }
  }
  host.append(root)

  /** Chats folded or unfolded by hand in the agent tree, by chat id. */
  const folds = new Map()

  const kv = (name, value, tip) => {
    const row = h('div', 'fd-kv', null, [h('span', null, name), h('b', null, value)])
    if (tip) row.title = tip
    return row
  }
  const empty = (text) => components.create('tk-empty-state', { title: text }).el
  const meter = (fraction, level, tick) => {
    const fill = h('i')
    fill.style.width = `${Math.max(0, Math.min(1, fraction || 0)) * 100}%`
    const bar = h('div', 'fd-meter', null, [fill])
    bar.dataset.level = level
    if (tick != null) {
      const u = h('u')
      u.style.left = `${tick * 100}%`
      bar.append(u)
    }
    return bar
  }

  function drawStatus() {
    const { activity, turn, loading, data, error } = ctx.state()
    pill.update({
      label: !data && !error && loading ? 'Reading session data…' : KIND_LABEL[activity.kind] + (activity.tool ? ` ${activity.tool.split('__').pop()}` : ''),
      tone: PILL_TONE[activity.kind] ?? 'neutral',
    })
    elapsed.textContent = turn ? fmtDur(Date.now() - turn.start) : ''
  }

  function drawAbout() {
    const { data, error } = ctx.state()
    about.textContent = data
      ? [data.modelName + (data.fast ? ' (fast)' : ''), data.effort, data.project, data.branch !== 'HEAD' && data.branch].filter(Boolean).join(' · ')
      : ''
    about.title = data ? `Session ${data.sessionId}` : ''
    notice.textContent = error || (data ? '' : ctx.noDataNote())
    notice.classList.toggle('fd-error', !!error)
    notice.hidden = !notice.textContent
  }

  function drawContext() {
    const { data } = ctx.state()
    context.replaceChildren()
    if (!data) return
    const level = ctx.levelOf(data.contextPct)
    const compact = data.compactions.at(-1)
    const big = h('div', 'fd-big', null, [
      h('b', null, data.window ? fmtPct(data.contextPct) : fmtTok(data.context)),
      h('span', null, 'context'),
      h('em', null, data.window ? `${fmtTok(data.context)} of ${fmtTok(data.window)}` : 'window size unknown'),
    ])
    big.title = [data.windowSource === 'compact' && 'Measured against your auto-compact window.', compact?.pre && `Last compacted at ${fmtTok(compact.pre)}.`].filter(Boolean).join(' ')
    context.append(big)
    if (data.window) context.append(meter(data.contextPct, level))
    const reqs = data.perTurn ? [] : data.main.slice(-CHART_POINTS)
    if (reqs.length > 1) context.append(chart(reqs, data))
  }

  /** Context size per request, as a small area, with a dashed line where it was compacted. */
  function chart(reqs, data) {
    const vals = reqs.map(contextOf)
    // The room above the highest point is where "compacted" is written.
    const max = Math.max(...vals) * 1.28 || 1
    const W = 300
    const H = 34
    const line = vals.map((v, i) => `${i ? 'L' : 'M'}${((i / (vals.length - 1)) * W).toFixed(1)},${(H - (v / max) * H).toFixed(1)}`).join('')
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' })
    svg.append(svgEl('path', { d: `${line}L${W},${H}L0,${H}Z`, class: 'fd-area' }), svgEl('path', { d: line, class: 'fd-line' }))
    const first = data.main.length - reqs.length
    const across = (i) => `${(i / (vals.length - 1)) * 100}%`
    const box = h('div', 'fd-chart', null, [svg])
    for (const c of data.compactions) {
      const i = c.at - first
      if (i <= 0 || i >= vals.length) continue
      const mark = h('div', 'fd-compacted', null, [h('span', null, 'compacted')])
      mark.style.left = across(i - 0.5)
      // Near the right edge the word goes on the other side of the line.
      if (i > vals.length * 0.7) mark.classList.add('fd-before')
      box.append(mark)
    }
    const cross = h('div', 'fd-cross')
    const spot = h('div', 'fd-spot')
    cross.hidden = spot.hidden = true
    box.append(cross, spot)
    box.addEventListener('mousemove', (e) => {
      const r = box.getBoundingClientRect()
      const i = Math.max(0, Math.min(vals.length - 1, Math.round(((e.clientX - r.left) / r.width) * (vals.length - 1))))
      const q = reqs[i]
      cross.hidden = spot.hidden = false
      cross.style.left = spot.style.left = across(i)
      spot.style.top = `${(1 - vals[i] / max) * 100}%`
      showTip(e, `Request #${first + i + 1} · ${fmtClock(q.t)}`, [
        ['Context', data.window ? `${fmtTok(vals[i])} (${fmtPct(vals[i] / data.window)})` : fmtTok(vals[i])],
        ['Cache read', fmtTok(q.r)],
        ['Cache write', fmtTok(q.w5 + q.w1)],
        ['Uncached in', fmtTok(q.in)],
        ['Output', fmtTok(q.out)],
        ...(ctx.showCost() ? [['Cost', fmtCost(costOf(q))]] : []),
      ])
    })
    box.addEventListener('mouseleave', () => {
      cross.hidden = spot.hidden = true
      hideTip()
    })
    box.setAttribute('role', 'img')
    box.setAttribute('aria-label', `Context per request, latest ${fmtTok(vals.at(-1))} tokens`)
    return box
  }

  function limitRow(name, when, value, bar, rows) {
    const row = h('div', 'fd-limit', null, [h('div', 'fd-limit-top', null, [h('span', null, name), h('small', null, when), h('b', null, value)]), bar])
    return hoverable(row, name, rows)
  }

  function drawLimits() {
    limits.replaceChildren()
    const { usage: u, usageError } = ctx.state()
    if (usageError) limits.append(h('div', 'fd-empty fd-error-text', usageError))
    if (!u) return
    if (!u.hasPlan) {
      if (u.noLimits) limits.append(empty(u.unavailable || 'No plan limits for this sign-in.'))
      return
    }
    for (const l of u.limits) {
      limits.append(
        limitRow(
          l.label,
          l.expired ? 'reset since last read' : l.resetsAt ? `resets ${fmtWhen(l.resetsAt)}` : '',
          l.expired ? '–' : fmtPlanPct(l.pct),
          meter(l.expired ? 0 : l.pct / 100, ctx.planLevel(l), l.elapsed),
          [
            ['Used', l.expired ? 'unknown since the reset' : fmtPlanPct(l.pct)],
            ...(l.resetsAt ? [[l.expired ? 'Reset at' : 'Resets', fmtWhen(l.resetsAt)]] : []),
            ...(l.elapsed != null ? [['Window gone by', fmtPct(l.elapsed)]] : []),
            ...(l.projected != null ? [['At this pace, by reset', fmtPlanPct(l.projected)]] : []),
            ...(u.fetchedAt ? [['Reading from', fmtWhen(u.fetchedAt)]] : []),
          ],
        ),
      )
    }
    const x = u.extra
    if (x?.enabled && x.limit) {
      const used = x.used ?? 0
      // Credits reset on the 1st (UTC), so the notch marks how much of the month has gone by.
      const { elapsed: monthGone, end } = monthProgress()
      limits.append(
        limitRow(
          'Credits',
          `${fmtMoney(used, x.currency)} of ${fmtMoney(x.limit, x.currency)}`,
          fmtPlanPct((used / x.limit) * 100),
          meter(used / x.limit, ctx.planLevel({ pct: (used / x.limit) * 100 }), monthGone),
          [
            ['Used this month', fmtMoney(used, x.currency)],
            ['Limit', fmtMoney(x.limit, x.currency)],
            ['Month gone by', fmtPct(monthGone)],
            ['Resets', fmtWhen(end)],
          ],
        ),
      )
    }
    if (!u.limits.length && !(x?.enabled && x.limit)) limits.append(empty('No limits reported yet. They appear after your next message.'))
  }

  function drawStats() {
    stats.replaceChildren()
    const { data } = ctx.state()
    if (!data) return
    const t = data.totals
    const stat = (value, label, tip, note) => {
      const el = components.create('tk-kpi', { label, value, note, align: 'center' }).el
      el.title = tip
      stats.append(el)
    }
    const mode = ctx.costMode()
    const b = mode === 'billed' ? ctx.billed() : null
    if (b) stat(fmtCost(b.cost), 'billed', billedTip(b, t.allCost))
    else if (mode === 'billed') stat(`~${fmtCost(t.allCost)}`, 'est. cost', `The credits can't be read, so this is the session's tokens at API prices${t.subCost ? `, ${fmtCost(t.subCost)} of it subagents` : ''}.`)
    else if (ctx.showCost()) stat(fmtCost(t.allCost), 'est. cost', `At API prices${t.subCost ? `, ${fmtCost(t.subCost)} of it subagents` : ''}. A subscription isn't billed per token.`)
    else stat(data.perTurn ? '–' : String(t.requests + t.subRequests), 'requests', 'Model requests, subagents included.')
    stat(fmtTok(t.output + t.subOutput), 'output', t.thinking ? `${fmtTok(t.thinking)} of it thinking.` : 'Output tokens.')
    stat(fmtPct(t.cacheHit), 'cache hits', `${fmtTok(t.read)} read from cache.`)
    stat(String(data.toolCalls), 'tool calls', 'Tool calls in this session.', data.toolErrors ? `${data.toolErrors} failed` : '')
  }

  // ---- agents: a tree like the chat list's, each agent under the chat that started it

  const treeLine = (cls) => {
    const el = h('span', cls)
    el.setAttribute('aria-hidden', 'true')
    return el
  }
  const treeRow = (state, name, sub, tip) => {
    const mark = h('span', 'tk-status-dot')
    mark.dataset.status = state === 'running' ? 'running' : 'idle'
    if (state === 'failed' || state === 'stalled') mark.dataset.bad = state
    const row = h('button', 'fd-open', null, [mark, h('span', 'fd-words', null, [h('span', 'fd-name', name), h('span', 'fd-when', sub)])])
    row.type = 'button'
    if (tip) row.title = tip
    return row
  }

  function drawAgents() {
    const s = sections.agents
    const groups = ctx.agentGroups()
    const all = groups.flatMap((g) => g.agents)
    const running = all.filter((a) => a.status === 'running').length
    s.note.textContent = all.length ? `${running ? `${running} running · ` : ''}${all.length} total` : 'none'
    s.body.replaceChildren()
    if (!all.length) return void s.body.append(empty('No agents yet.'))
    const now = Date.now()
    const list = h('ul', 'fd-tree')
    for (const g of groups) {
      const isOpen = folds.get(g.chatId) ?? g.current
      const busy = g.agents.some((a) => a.status === 'running')
      const row = treeRow(busy ? 'running' : 'idle', g.title, g.current ? 'This chat' : busy ? 'Running…' : 'Idle')
      row.setAttribute('aria-expanded', String(isOpen))
      row.addEventListener('click', () => {
        folds.set(g.chatId, !isOpen)
        drawAgents()
      })
      const li = h('li', g.current ? 'fd-active' : '', null, [row])
      if (isOpen) li.prepend(treeLine('fd-stem'))
      else li.append(h('span', 'fd-inside', String(g.agents.length)))
      const caret = svgEl('svg', { viewBox: '0 0 24 24', class: `fd-caret${isOpen ? '' : ' fd-shut'}`, 'aria-hidden': 'true' })
      caret.append(svgEl('path', { d: 'M6 9l6 6 6-6' }))
      li.append(caret)
      list.append(li)
      if (!isOpen) continue
      // Everything running, then the newest of the rest, in the order they started.
      const keep = new Set([...g.agents].sort((a, b) => (b.status === 'running') - (a.status === 'running') || (b.start ?? 0) - (a.start ?? 0)).slice(0, MAX_AGENTS))
      const shown = g.agents.filter((a) => keep.has(a))
      shown.forEach((a, i) => {
        const ran = a.start ? fmtDur((a.status === 'running' ? now : (a.end ?? now)) - a.start) : ''
        const sub = [
          a.status === 'failed' ? 'failed' : a.status === 'stalled' ? 'quiet' : '',
          a.modelName,
          ran,
          a.toolCalls != null ? `${a.toolCalls} tools` : '',
          ctx.showCost() && a.cost != null ? fmtCost(a.cost) : '',
        ].filter(Boolean).join(' · ')
        const agentRow = treeRow(a.status, a.description, sub, [a.description, a.type, a.output != null && `${fmtTok(a.output)} out`, 'Click to open the Tasks panel.'].filter(Boolean).join('\n'))
        agentRow.addEventListener('click', () => ctx.openTasks())
        const child = h('li', 'fd-child', null, [treeLine('fd-elbow'), agentRow])
        if (i < shown.length - 1) child.prepend(treeLine('fd-rail'))
        list.append(child)
      })
    }
    s.body.append(list)
  }

  function drawTokens() {
    const s = sections.tokens
    const { data } = ctx.state()
    s.body.replaceChildren()
    s.note.textContent = ''
    if (!data) return
    const t = data.totals
    const parts = [
      ['Cache read', t.read, 'var(--tk-accent)'],
      ['Cache write', t.write, 'var(--tk-syntax-function)'],
      ['Uncached input', t.input, 'var(--tk-syntax-string)'],
      ['Output', t.output, 'var(--tk-syntax-number)'],
    ]
    const total = parts.reduce((a, p) => a + p[1], 0)
    s.note.textContent = fmtTok(total)
    const stack = h('div', 'fd-stack')
    const rows = []
    parts.forEach(([name, v, color]) => {
      if (v > 0) {
        const seg = h('i')
        seg.style.cssText = `flex:${v} 1 0;background:${color}`
        seg.title = `${name}: ${fmtTok(v)} (${fmtPct(v / total)})`
        stack.append(seg)
      }
      const key = h('i', 'fd-key')
      key.style.background = color
      const row = kv(name, fmtTok(v))
      row.firstChild.prepend(key)
      rows.push(row)
    })
    s.body.append(stack, ...rows, kv('Requests · prompts · compactions', `${data.perTurn ? '–' : t.requests} · ${data.prompts} · ${data.compactions.length}`))
    if (t.subRequests) s.body.append(kv('Subagents (not in the bar)', `${fmtTok(t.subOutput)} out${ctx.showCost() ? ` · ${fmtCost(t.subCost)}` : ''}`))
  }

  function drawTools() {
    const s = sections.tools
    const { data } = ctx.state()
    s.body.replaceChildren()
    s.note.textContent = data ? `${data.toolCalls} calls${data.toolErrors ? ` · ${data.toolErrors} failed` : ''}` : ''
    if (!data?.tools.length) return void s.body.append(empty('No tool calls yet.'))
    const list = data.tools.slice(0, 8)
    for (const t of list) s.body.append(kv(t.name.split('__').pop(), t.err ? `${t.n} · ${t.err} failed` : String(t.n), t.name))
    const rest = data.tools.slice(8)
    if (rest.length) s.body.append(kv(`${rest.length} others`, String(rest.reduce((a, t) => a + t.n, 0))))
  }

  function drawTurns() {
    const s = sections.turns
    const { data, turns } = ctx.state()
    s.body.replaceChildren()
    // Until a turn is seen live, show the ones the log records.
    const listed = turns.length
      ? turns
      : (data?.logTurns ?? []).map((t) => ({ start: t.start, end: t.end ?? t.start, outcome: t.outcome })).reverse()
    const last = listed[0]
    s.note.textContent = last ? `last ${fmtDur((last.end ?? Date.now()) - last.start)}` : ''
    if (!listed.length) s.body.append(empty('Turns appear here as you chat.'))
    for (const t of listed.slice(0, RECENT_TURNS)) {
      const tools = t.calls ?? t.tools
      const row = kv(
        `${OUTCOME[t.outcome] ?? ''} ${fmtClock(t.start)}${tools != null ? ` · ${tools} tools` : ''}`,
        [fmtDur((t.end ?? Date.now()) - t.start), t.cost != null && ctx.showCost() ? fmtCost(t.cost) : ''].filter(Boolean).join(' · '),
        [t.outcome, t.firstReply && `first reply after ${fmtDur(t.firstReply - t.start)}`, t.out != null && `${fmtTok(t.out)} out`].filter(Boolean).join(', '),
      )
      row.dataset.outcome = t.outcome
      s.body.append(row)
    }
  }

  /** What the agent has been doing: a timeline, and the time spent in each state. */
  function drawActivity() {
    const s = sections.activity
    const { segments } = ctx.state()
    const minutes = ctx.timelineMinutes()
    const span = minutes * 60_000
    const now = Date.now()
    const from = now - span
    s.note.textContent = `last ${minutes} min`
    s.body.replaceChildren()
    const line = h('div', 'fd-timeline')
    const spent = { thinking: 0, replying: 0, tool: 0, waiting: 0, idle: 0 }
    for (const seg of segments) {
      const end = seg.end ?? now
      if (end < from) continue
      const a = Math.max(seg.start, from)
      spent[seg.kind] += end - a
      if (seg.kind === 'idle') continue
      const el = h('i')
      el.dataset.kind = seg.kind
      el.style.left = `${((a - from) / span) * 100}%`
      el.style.width = `max(1px, ${((end - a) / span) * 100}%)`
      hoverable(el, KIND_LABEL[seg.kind] + (seg.tool ? ` ${seg.tool.split('__').pop()}` : ''), [
        ['Started', fmtClock(seg.start)],
        ['Lasted', fmtDur(end - seg.start)],
      ])
      line.append(el)
    }
    const axis = h('div', 'fd-axis', null, [h('span', null, `−${minutes}m`), h('span', null, 'now')])
    const legend = h('div', 'fd-legend')
    for (const [kind, ms] of Object.entries(spent)) {
      const key = h('i', 'fd-key')
      key.dataset.kind = kind
      const row = kv(kind === 'tool' ? 'Running tools' : KIND_LABEL[kind], fmtDur(ms))
      row.firstChild.prepend(key)
      legend.append(row)
    }
    line.setAttribute('role', 'img')
    line.setAttribute('aria-label', `Activity, last ${minutes} minutes`)
    s.body.append(line, axis, legend)
  }

  function drawMachine() {
    const s = sections.machine
    const windows = ctx.state().usage?.windows
    s.el.hidden = !windows
    s.body.replaceChildren()
    if (!windows) return
    const value = (w) => `${fmtTok(w.output)} out${ctx.showCost() ? ` · ${fmtCost(w.cost)}` : ''}`
    const tip = (w) => [`${w.requests} requests in ${w.sessions} sessions`, w.start && `from ${fmtWhen(w.start)}`, w.source === 'estimate' && 'window estimated'].filter(Boolean).join(', ')
    s.note.textContent = ctx.showCost() ? `${fmtCost(windows.session.cost)} in 5 h` : `${fmtTok(windows.session.output)} out in 5 h`
    s.body.append(
      kv('5-hour window', value(windows.session), tip(windows.session)),
      kv('Last 24 h', value(windows.day), tip(windows.day)),
      kv('This week', value(windows.week), tip(windows.week)),
    )
    const models = windows.week.models.filter((m) => m.out > 0)
    if (models.length) s.body.append(h('div', 'fd-empty', 'This week by model'))
    for (const m of models) s.body.append(kv(m.name, ctx.showCost() ? fmtCost(m.cost) : `${fmtTok(m.out)} out`, `${m.n} requests, ${fmtTok(m.out)} out`))
  }

  let slowDrawnAt = 0
  function render() {
    slowDrawnAt = Date.now()
    hideTip() // what it pointed at is about to be redrawn
    ctx.applyLook(root)
    drawStatus()
    drawAbout()
    drawContext()
    drawLimits()
    drawStats()
    drawActivity()
    drawAgents()
    drawTokens()
    drawTools()
    drawTurns()
    drawMachine()
  }

  return {
    render,
    restyle: () => ctx.applyLook(root),
    tick() {
      if (!ctx.visible()) return
      drawStatus()
      // Not under the pointer: redrawing would take its hover card away.
      if (sections.activity.state.open && !sections.activity.body.matches(':hover')) drawActivity()
      if (ctx.agentGroups().some((g) => g.agents.some((a) => a.status === 'running'))) drawAgents()
      // Reset times, notches and the timeline move with the clock; twice a minute is enough.
      if (Date.now() - slowDrawnAt > 30_000) {
        slowDrawnAt = Date.now()
        drawLimits()
        drawTurns()
      }
    },
    dispose() {
      root.remove()
    },
  }
}
