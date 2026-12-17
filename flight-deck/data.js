// Turns telemetry.mjs output into the numbers the deck shows: totals, cost, context.
//
// Prices are Anthropic's first-party API rates per million tokens (as of November 2026).
// Cache writes cost 1.25x input (5 minute) or 2x input (1 hour); fast mode doubles the rate.
// On a subscription plan nothing is billed per token, so the deck labels this an estimate
// of the API-equivalent cost.

/** [pattern, input $/MTok, output $/MTok, cache read $/MTok, context window] — first match wins. */
const PRICES = [
  [/fable-5-2|mythos-5-2/, 8, 40, 0.2, 1_000_000],
  [/fable-5|mythos-5/, 10, 50, 1.0, 1_000_000],
  [/opus-5-5/, 4, 20, 0.2, 1_000_000],
  [/opus-(5|4)/, 5, 25, 0.5, 1_000_000],
  [/sonnet-5-5/, 2, 10, 0.1, 1_000_000],
  [/sonnet-5/, 2, 10, 0.2, 1_000_000],
  [/sonnet-4/, 3, 15, 0.3, 1_000_000],
  [/haiku-5-5/, 0.1, 0.5, 0.01, 1_000_000],
  [/haiku-4/, 1, 5, 0.1, 200_000],
]
const FALLBACK = PRICES[2]

/** The auto-compact window that applies to a model: its own entry, else the global one. */
export function compactWindowOf(compact, model) {
  if (!compact || compact.enabled === false || !model) return 0
  const base = model.replace(/\[.*\]$/, '').replace(/-\d{8}$/, '')
  return compact.models?.[model] || compact.models?.[base] || compact.window || 0
}

export function priceOf(model) {
  return PRICES.find(([re]) => re.test(model)) ?? FALLBACK
}

/** Cost of one request in dollars. */
export function costOf(req) {
  const [, inP, outP, readP] = priceOf(req.model)
  const m = req.fast ? 2 : 1
  return (m * (req.in * inP + req.w5 * inP * 1.25 + req.w1 * inP * 2 + req.r * readP + req.out * outP)) / 1e6
}

/** Tokens sent as input to a request: what it had in context. */
export const contextOf = (req) => req.in + req.w5 + req.w1 + req.r

/** "claude-opus-5-5" -> "Opus 5.5". */
export function prettyModel(id) {
  const m = /claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/.exec(id || '')
  if (!m) return id || 'unknown model'
  return `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ''}`
}

/** "C--Users-me-GitHub-BPOS3" or a cwd -> "BPOS3". */
export function prettyProject(cwd, slug) {
  if (cwd) return cwd.split(/[\\/]/).filter(Boolean).pop() || cwd
  return (slug || '').split('-').filter(Boolean).pop() || slug || ''
}

/**
 * Everything the deck draws, from one telemetry snapshot.
 * opts: { window: tokens or 0 for the model's, subTools: count subagents' tool calls too,
 *         staleMs: how long a silent, unfinished agent still counts as running }
 */
export function summarize(raw, opts = {}) {
  const windowOverride = opts.window || 0
  const now = Date.now()
  const main = raw.requests.filter((r) => !r.side).sort((a, b) => a.t - b.t)
  const side = raw.requests.filter((r) => r.side)
  const sub = raw.subagents.flatMap((s) => s.requests).concat(side)

  const sum = (list, f) => list.reduce((a, r) => a + f(r), 0)
  const last = main.at(-1) ?? null
  const model = last?.model ?? ''
  // Prices and window sizes here are Claude's. Another agent's log says its window, and has
  // no cost rather than a made-up one.
  const priced = !raw.agent || raw.agent === 'claude'
  const modelWindow = priced ? priceOf(model)[4] : raw.contextWindow || 0
  // The panel's own setting first, then the auto-compact window from Tinkr's or Claude
  // Code's settings (compaction happens there, so that is the real budget), then the model's.
  // A value at or above the model's window changes nothing (a top-level one can be set
  // with a bigger model in mind), so it only counts when it is smaller.
  const configured = priced ? compactWindowOf(raw.compact, model) : 0
  const compactWindow = configured < modelWindow ? configured : 0
  const window = windowOverride > 0 ? windowOverride : compactWindow || modelWindow
  // A log that records usage per turn says how full the context is itself.
  const context = raw.perTurn ? (raw.context ?? 0) : last ? contextOf(last) : 0

  const totals = {
    requests: main.length,
    input: sum(main, (r) => r.in),
    write: sum(main, (r) => r.w5 + r.w1),
    read: sum(main, (r) => r.r),
    output: sum(main, (r) => r.out),
    thinking: sum(main, (r) => r.think),
    cost: priced ? sum(main, costOf) : null,
    subCost: priced ? sum(sub, costOf) : null,
    subOutput: sum(sub, (r) => r.out),
    subRequests: sub.length,
  }
  const allInput = totals.input + totals.write + totals.read
  totals.cacheHit = allInput ? totals.read / allInput : 0
  totals.allCost = priced ? totals.cost + totals.subCost : null

  const toolMap = {}
  const addTools = (map) => {
    for (const [name, t] of Object.entries(map || {})) {
      const into = (toolMap[name] ??= { n: 0, err: 0 })
      into.n += t.n
      into.err += t.err
    }
  }
  addTools(raw.tools)
  if (opts.subTools) for (const a of raw.subagents) addTools(a.tools)
  const tools = Object.entries(toolMap)
    .map(([name, t]) => ({ name, n: t.n, err: t.err }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))

  const staleMs = opts.staleMs ?? 90_000
  const agents = raw.subagents.map((a) => {
    const tl = Object.values(a.tools || {})
    const status = a.finished ? 'done' : now - (a.modified || a.end) < staleMs ? 'running' : 'stalled'
    return {
      id: a.id,
      type: a.type || 'agent',
      description: a.description || a.id,
      model: a.requests.at(-1)?.model || a.model || '',
      modelName: prettyModel(a.requests.at(-1)?.model || a.model || ''),
      background: !!a.background,
      start: a.start,
      end: status === 'running' ? now : a.end,
      status,
      requests: a.requests.length,
      output: sum(a.requests, (r) => r.out),
      context: a.requests.length ? contextOf(a.requests.at(-1)) : 0,
      cost: sum(a.requests, costOf),
      toolCalls: tl.reduce((x, t) => x + t.n, 0),
      toolErrors: tl.reduce((x, t) => x + t.err, 0),
    }
  })

  return {
    agent: raw.agent ?? 'claude',
    perTurn: !!raw.perTurn,
    logTurns: raw.turns ?? [],
    sessionId: raw.sessionId,
    title: raw.title,
    project: prettyProject(raw.cwd, raw.project),
    branch: raw.branch,
    effort: raw.effort,
    model,
    modelName: prettyModel(model),
    fast: !!last?.fast,
    window,
    windowSource: windowOverride > 0 ? 'panel' : compactWindow ? 'compact' : 'model',
    context,
    contextPct: window ? context / window : 0,
    prompts: raw.prompts,
    subagents: raw.subagents.length,
    agents,
    agentsRunning: agents.filter((a) => a.status === 'running').length,
    compactions: raw.compactions,
    main,
    totals,
    tools,
    toolCalls: tools.reduce((a, t) => a + t.n, 0),
    toolErrors: tools.reduce((a, t) => a + t.err, 0),
  }
}

/**
 * Subscription usage, from one usage.mjs snapshot.
 * Plan limits keep the reading's percentages; a limit whose window has reset since the
 * reading is marked `expired`, because its usage since then is unknown.
 */
export function summarizeUsage(raw) {
  const now = Date.now()
  const plan = raw.plan
  const limits = (plan?.limits ?? []).map((l) => {
    const span = l.minutes ? l.minutes * 60_000 : l.group === 'session' || l.kind === 'session' ? 5 * 3_600_000 : 7 * 24 * 3_600_000
    const label =
      l.name || (l.kind === 'session' ? 'Session (5 h)' : l.model || l.surface ? `Weekly · ${l.model || l.surface}` : 'Weekly')
    const expired = !!l.resetsAt && l.resetsAt <= now
    const through = (t) => (l.resetsAt ? Math.min(1, Math.max(0, 1 - (l.resetsAt - t) / span)) : null)
    // Usage at the reading, spread over the part of the window that had gone by then.
    const atReading = plan?.fetchedAt ? through(plan.fetchedAt) : null
    return {
      ...l,
      label,
      expired,
      // How far through its window we are now, for the pace tick on the bar.
      elapsed: expired ? null : through(now),
      projected: !expired && atReading >= 0.1 ? l.pct / atReading : null,
    }
  })

  const windowOf = (w) => {
    const models = w.models
      .map((m) => ({ model: m.model, name: prettyModel(m.model) + (m.fast ? ' (fast)' : ''), n: m.n, out: m.out, cost: costOf(m) }))
      .sort((a, b) => b.cost - a.cost)
    return {
      start: w.start,
      end: w.end,
      source: w.source,
      requests: w.requests,
      sessions: w.sessions,
      output: models.reduce((a, m) => a + m.out, 0),
      cost: models.reduce((a, m) => a + m.cost, 0),
      models,
    }
  }

  const current = limits.filter((l) => !l.expired)
  const session = limits.find((l) => l.kind === 'session') ?? null
  const weekly = limits.find((l) => l.kind === 'weekly_all') ?? limits.find((l) => l.group === 'weekly' && !l.model) ?? null
  return {
    fetchedAt: plan?.fetchedAt ?? null,
    hasPlan: !!plan && plan.limitsAvailable !== false,
    planName: plan?.name ?? null,
    fromTurn: !!plan?.fromTurn,
    // Signed in with an API key or a cloud provider: no plan limits exist.
    noLimits: plan?.limitsAvailable === false,
    unavailable: plan?.unavailable ?? null,
    limits,
    session,
    weekly,
    // The fullest limit that's still current: what the tile and the strip lead with.
    top: current.reduce((a, l) => (!a || l.pct > a.pct ? l : a), null),
    extra: plan?.extra ?? null,
    // Measured from this machine's transcripts, which only Claude's reader does.
    windows: raw.windows ? { session: windowOf(raw.windows.session), day: windowOf(raw.windows.day), week: windowOf(raw.windows.week) } : null,
  }
}

/** How far through the calendar month (UTC) we are, 0 to 1, and when it ends: credits reset on the 1st. */
export function monthProgress(now = new Date()) {
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
  return { elapsed: (now.getTime() - start) / (end - start), end }
}

// ---- Formatting ----

/** A time of day, with the weekday when it isn't today. */
export function fmtWhen(t) {
  const d = new Date(t)
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString([], { weekday: 'short' })} ${time}`
}

export function fmtMoney(amount, currency = 'USD') {
  if (amount == null || !isFinite(amount)) return '–'
  try {
    return amount.toLocaleString([], { style: 'currency', currency })
  } catch {
    return `${amount.toFixed(2)} ${currency}`
  }
}

/** A plan percentage (0–100), with a decimal under 10. */
export function fmtPlanPct(p) {
  if (p == null || !isFinite(p)) return '–'
  return `${p < 10 && p % 1 ? p.toFixed(1) : Math.round(p)}%`
}

export function fmtTok(n) {
  if (n == null || !isFinite(n)) return '–'
  if (n < 1000) return String(Math.round(n))
  if (n < 1e6) return `${(n / 1e3).toFixed(n < 1e4 ? 1 : 0)}k`
  return `${(n / 1e6).toFixed(n < 1e7 ? 2 : 1)}M`
}

export function fmtCost(d) {
  if (d == null || !isFinite(d)) return '–'
  if (d === 0) return '$0.00'
  if (d < 0.01) return '<$0.01'
  return `$${d < 100 ? d.toFixed(2) : Math.round(d).toLocaleString()}`
}

/** What an Enterprise chat's billed figure (index.js billed()) means, for its tooltip. */
export function billedTip(b, estimate) {
  const since = `since ${fmtWhen(b.since)}`
  // The tokens haven't been measured yet, so this is the whole account movement.
  if (b.tokens == null) {
    return `Billed to your credits ${since}: ${fmtCost(b.moved)} of movement on the account's credits meter. Splitting it between chats is still loading, so anything else run on the account meanwhile is included for now.`
  }
  const lines = []
  if (b.others < 0.005) {
    lines.push(`Billed to your credits ${since}: the credits meter moved ${fmtCost(b.moved)} and no other chat on this machine ran in that time.`)
  } else {
    lines.push(
      `This chat's share of what your credits moved ${since}: ${fmtCost(b.moved)} in all, split between the chats that ran, by what their tokens cost at API prices (this chat ${fmtCost(b.tokens)} of ${fmtCost(b.tokens + b.others)}).`,
    )
  }
  if (b.outside) lines.push('The credits moved more than the chats on this machine explain, so something else on the account (another device or app) is included in the split.')
  if (estimate != null) lines.push(`This chat's whole session at API prices: about ${fmtCost(estimate)}.`)
  lines.push('Credits show whole cents and are read about once a minute.')
  return lines.join('\n')
}

export function fmtPct(p) {
  if (!isFinite(p)) return '–'
  return `${(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`
}

export function fmtDur(ms) {
  if (ms == null || ms < 0) return '–'
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

export function fmtClock(t) {
  return new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

/** ok under 60%, warn under 85%, danger above. */
export const levelOf = (p) => (p >= 0.85 ? 'danger' : p >= 0.6 ? 'warn' : 'ok')
