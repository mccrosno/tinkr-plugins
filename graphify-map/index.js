// Graphify Map: a layered diagram of a graphify knowledge graph.
//
// Graphify does the hard part (parsing the code into graphify-out/graph.json). This plugin
// reads that file, groups the symbols into layers by folder, and draws the layers as boxes
// with arrows: layers that use others first, the foundations they all rest on last. In a
// tall panel it reads top to bottom, in a wide one left to right. Double-click a layer to see
// its files as a graph of their own. Hover a box to light up only its connections.

// Relations that mean "contains" or "is declared in", not "depends on".
const STRUCTURAL = new Set(['contains', 'defines', 'method', 'declares'])

const norm = (p) => String(p || '').replace(/\\/g, '/')
const lineOf = (loc) => {
  const n = parseInt(String(loc || '').replace(/^L/i, ''), 10)
  return Number.isFinite(n) && n > 0 ? n : 1
}
const baseName = (p) => p.slice(p.lastIndexOf('/') + 1)
const dirName = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '')

// ===================================================================== the data
/**
 * Turn graphify's graph.json into layers, files and symbols.
 * Pure (no DOM, no api), so it can be tested on its own.
 */
export function buildModel(graph) {
  const nodes = graph.nodes || []
  const links = graph.links || graph.edges || []
  const byId = new Map()
  let external = 0
  for (const n of nodes) {
    if (n.source_file && n.file_type === 'code') byId.set(n.id, { ...n, file: norm(n.source_file) })
    else external++
  }

  // Layers: the folder a file is in, split further where one folder holds most of the code.
  const files = [...new Set([...byId.values()].map((n) => n.file))]
  const dirs = new Map(files.map((f) => [f, dirName(f).split('/').filter(Boolean)]))
  let strip = 0
  while (
    files.length &&
    files.every((f) => dirs.get(f).length > strip) &&
    new Set(files.map((f) => dirs.get(f)[strip])).size === 1
  ) strip++
  const depth = new Map(files.map((f) => [f, 1]))
  const keyOf = (f) => {
    const d = dirs.get(f)
    return d.length <= strip ? '(top level)' : d.slice(strip, strip + depth.get(f)).join('/')
  }
  const limit = Math.max(12, files.length * 0.3)
  for (let round = 0; round < 6; round++) {
    const groups = new Map()
    for (const f of files) {
      const k = keyOf(f)
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k).push(f)
    }
    const big = [...groups.values()].sort((a, b) => b.length - a.length)[0]
    if (!big || big.length <= limit) break
    let split = false
    for (const f of big) {
      if (dirs.get(f).length > strip + depth.get(f)) { depth.set(f, depth.get(f) + 1); split = true }
    }
    if (!split) break
  }

  const layers = new Map()
  const fileInfo = new Map()
  for (const f of files) {
    const key = keyOf(f)
    if (!layers.has(key)) layers.set(key, { id: key, name: key, files: [], symbols: 0, out: new Map(), in: new Map() })
    layers.get(key).files.push(f)
    fileInfo.set(f, { path: f, layer: key, symbols: [], out: new Map(), in: new Map(), comm: new Map(), ns: new Map(), community: null, namespace: '' })
  }
  const degree = new Map()
  const commNames = new Map()
  let symbolCount = 0
  for (const n of byId.values()) {
    const info = fileInfo.get(n.file)
    // Graphify's own clusters, and the C# namespace, are tallied per file.
    if (n.community != null) {
      info.comm.set(n.community, (info.comm.get(n.community) || 0) + 1)
      if (!commNames.has(n.community)) commNames.set(n.community, n.community_name || `Cluster ${n.community}`)
    }
    const ns = n.metadata && n.metadata.namespace
    if (ns) info.ns.set(ns, (info.ns.get(ns) || 0) + 1)
    if (n.label === baseName(n.file)) continue // the file itself, not something inside it
    symbolCount++
    info.symbols.push({
      id: n.id,
      label: n.label || n.id,
      line: lineOf(n.source_location),
      kind: n._callable_class ? 'class' : n._callable ? 'function' : '',
    })
    layers.get(info.layer).symbols++
  }

  // Dependencies between layers and between files.
  const bump = (map, key) => map.set(key, (map.get(key) || 0) + 1)
  // Who depends on whom, remembering what kind of link it is and whether graphify only guessed it.
  const fOut = new Map()
  const fIn = new Map()
  const lOut = new Map()
  const lIn = new Map()
  const kindCount = new Map()
  const note = (outMap, inMap, from, to, e) => {
    if (!outMap.has(from)) outMap.set(from, new Map())
    if (!inMap.has(to)) inMap.set(to, new Map())
    let p = outMap.get(from).get(to)
    if (!p) { p = { kinds: {}, total: 0, guessed: 0 }; outMap.get(from).set(to, p); inMap.get(to).set(from, p) }
    p.kinds[e.relation] = (p.kinds[e.relation] || 0) + 1
    p.total++
    if (e.confidence && e.confidence !== 'EXTRACTED') p.guessed++
  }
  let edgeCount = 0
  for (const e of links) {
    if (STRUCTURAL.has(e.relation)) continue
    const a = byId.get(e.source)
    const b = byId.get(e.target)
    if (!a || !b) continue
    edgeCount++
    bump(degree, a.id)
    bump(degree, b.id)
    const fa = fileInfo.get(a.file)
    const fb = fileInfo.get(b.file)
    kindCount.set(e.relation, (kindCount.get(e.relation) || 0) + 1)
    if (a.file !== b.file) {
      bump(fa.out, b.file)
      bump(fb.in, a.file)
      note(fOut, fIn, a.file, b.file, e)
    }
    if (fa.layer !== fb.layer) {
      bump(layers.get(fa.layer).out, fb.layer)
      bump(layers.get(fb.layer).in, fa.layer)
      note(lOut, lIn, fa.layer, fb.layer, e)
    }
  }
  for (const info of fileInfo.values()) {
    info.symbols.sort((x, y) => x.line - y.line)
    const top = (m) => [...m].sort((x, y) => y[1] - x[1])[0]
    info.community = info.comm.size ? top(info.comm)[0] : null
    info.namespace = info.ns.size ? top(info.ns)[0] : ''
  }

  // A stable colour number per layer, biggest first.
  const ordered = [...layers.values()].sort((x, y) => y.symbols - x.symbols || x.id.localeCompare(y.id))
  ordered.forEach((l, i) => { l.index = i })

  // Layers that use each other (a loop), and the most connected symbols.
  const mutual = []
  for (const l of ordered) {
    for (const other of l.out.keys()) {
      if (l.id < other && layers.get(other).out.has(l.id)) {
        mutual.push([l.id, other, Math.min(l.out.get(other), layers.get(other).out.get(l.id))])
      }
    }
  }
  mutual.sort((x, y) => y[2] - x[2])
  const hubs = [...degree]
    .sort((x, y) => y[1] - x[1])
    .slice(0, 8)
    .map(([id, d]) => ({ id, degree: d, label: byId.get(id).label, file: byId.get(id).file, line: lineOf(byId.get(id).source_location) }))

  // Short names for the boxes: the last folder, unless two layers end the same way.
  const last = (id) => id.slice(id.lastIndexOf('/') + 1)
  const tally = new Map()
  for (const l of ordered) tally.set(last(l.id), (tally.get(last(l.id)) || 0) + 1)
  for (const l of ordered) l.short = last(l.id) && tally.get(last(l.id)) === 1 ? last(l.id) : l.id

  // Groups drive colour: the top folder (src, electron...), or each layer when they share one.
  const firstCount = new Map()
  for (const l of ordered) firstCount.set(l.id.split('/')[0], (firstCount.get(l.id.split('/')[0]) || 0) + 1)
  const dominant = Math.max(0, ...firstCount.values()) > ordered.length * 0.6 && firstCount.size < 4
  for (const l of ordered) l.group = dominant ? l.id : l.id.split('/')[0]
  const groupSize = new Map()
  for (const l of ordered) groupSize.set(l.group, (groupSize.get(l.group) || 0) + l.symbols)
  const groups = [...groupSize].sort((x, y) => y[1] - x[1]).map(([name, symbols], i) => ({ name, symbols, gi: i < 12 ? i : -1 }))
  const groupInfo = new Map(groups.map((g) => [g.name, g]))

  return {
    fOut, fIn, lOut, lIn,
    kinds: kindCount,
    commNames,
    hasNamespaces: files.some((f) => fileInfo.get(f).namespace),
    groups,
    groupInfo,
    layers: ordered,
    layerById: layers,
    files: fileInfo,
    mutual,
    hubs,
    stats: { symbols: symbolCount, files: files.length, links: edgeCount, external },
  }
}

// ===================================================================== analysis
// A "filter" is { kinds: Set of relation names, or null for all, guessed: false hides links
// graphify only guessed at }. Every function below takes one, so the toggles apply everywhere.

/** How many links a pair of files (or layers) has once the filter is applied. 0 means hidden. */
export function pairWeight(p, f) {
  let w = 0
  for (const k in p.kinds) if (!f || !f.kinds || f.kinds.has(k)) w += p.kinds[k]
  if (!w) return 0
  if (f && f.guessed === false && p.guessed >= p.total) return 0
  return w
}

function adjacency(model, level, dir) {
  const file = level !== 'layer'
  return dir === 'up' ? (file ? model.fIn : model.lIn) : (file ? model.fOut : model.lOut)
}

/**
 * Everything reached from `starts` by following dependency links, with how many steps away.
 * dir 'up' = what depends on them (what a change could break), 'down' = what they depend on.
 */
export function reach(model, starts, dir, level, f) {
  const dist = new Map()
  const run = (d) => {
    const adj = adjacency(model, level, d)
    const local = new Map(starts.map((s) => [s, 0]))
    let frontier = [...starts]
    let depth = 0
    while (frontier.length) {
      depth++
      const next = []
      for (const v of frontier) {
        for (const [n, p] of adj.get(v) || []) {
          if (local.has(n) || !pairWeight(p, f)) continue
          local.set(n, depth)
          next.push(n)
        }
      }
      frontier = next
    }
    for (const [k, v] of local) if (!dist.has(k) || v < dist.get(k)) dist.set(k, v)
  }
  if (dir === 'both') { run('up'); run('down') } else run(dir)
  let max = 0
  for (const v of dist.values()) max = Math.max(max, v)
  return { dist, max }
}

/** Groups of files (or layers) that depend on each other in a circle. Tarjan's algorithm, without recursion. */
export function findCycles(model, level, f) {
  const out = adjacency(model, level, 'down')
  const nodes = new Set(out.keys())
  for (const m of out.values()) for (const k of m.keys()) nodes.add(k)
  const succ = (v) => {
    const r = []
    for (const [n, p] of out.get(v) || []) if (pairWeight(p, f)) r.push(n)
    return r
  }
  const index = new Map()
  const low = new Map()
  const onStack = new Set()
  const stack = []
  const result = []
  let counter = 0
  const open = (v) => { index.set(v, counter); low.set(v, counter); counter++; stack.push(v); onStack.add(v) }
  for (const root of nodes) {
    if (index.has(root)) continue
    open(root)
    const frames = [{ v: root, next: succ(root), i: 0 }]
    while (frames.length) {
      const fr = frames[frames.length - 1]
      if (fr.i < fr.next.length) {
        const w = fr.next[fr.i++]
        if (!index.has(w)) { open(w); frames.push({ v: w, next: succ(w), i: 0 }) }
        else if (onStack.has(w)) low.set(fr.v, Math.min(low.get(fr.v), index.get(w)))
      } else {
        if (low.get(fr.v) === index.get(fr.v)) {
          const comp = []
          let w
          do { w = stack.pop(); onStack.delete(w); comp.push(w) } while (w !== fr.v)
          if (comp.length > 1) result.push(comp)
        }
        frames.pop()
        if (frames.length) {
          const parent = frames[frames.length - 1]
          low.set(parent.v, Math.min(low.get(parent.v), low.get(fr.v)))
        }
      }
    }
  }
  return result.sort((a, b) => b.length - a.length)
}

/** Files ranked by how much of the project depends on them, directly or not. */
export function rankImpact(model, f) {
  const key = `${f && f.kinds ? [...f.kinds].sort().join(',') : '*'}|${f && f.guessed === false ? 'sure' : 'all'}`
  if (!model._rank) model._rank = new Map()
  if (model._rank.has(key)) return model._rank.get(key)
  const total = model.files.size
  const list = []
  for (const path of model.fIn.keys()) {
    const { dist } = reach(model, [path], 'up', 'file', f)
    const count = dist.size - 1
    if (count > 0) {
      let direct = 0
      for (const [, d] of dist) if (d === 1) direct++
      list.push({ path, count, direct, pct: total ? count / total : 0 })
    }
  }
  list.sort((a, b) => b.count - a.count || a.path.localeCompare(b.path))
  model._rank.set(key, list)
  return list
}

/** Files nothing else in the code refers to. Entry points and files a framework calls show up here too. */
export function findUnreferenced(model, f) {
  const out = []
  for (const info of model.files.values()) {
    if (!info.symbols.length) continue
    let used = false
    for (const p of (model.fIn.get(info.path) || new Map()).values()) if (pairWeight(p, f)) { used = true; break }
    if (!used) out.push(info.path)
  }
  return out
}

/** A word for how far a change reaches. */
export function verdict(pct) {
  return pct >= 0.25 ? 'wide' : pct >= 0.08 ? 'moderate' : 'contained'
}

// ===================================================================== what to draw
// A circle's radius grows with the amount of code in it.
const radius = (count) => Math.min(38, Math.max(9, 7 + Math.sqrt(count) * 1.25))
const KIND_ORDER = ['inherits', 'implements', 'calls', 'dispatches_to', 'references', 'imports']

/** One arrow for the graph: the filtered weight, which kinds it is made of, and whether it's all guesswork. */
function arrow(from, to, p, f) {
  const weight = pairWeight(p, f)
  if (!weight) return null
  const kinds = {}
  for (const k in p.kinds) if (!f || !f.kinds || f.kinds.has(k)) kinds[k] = p.kinds[k]
  const dom = KIND_ORDER.find((k) => kinds[k]) || Object.keys(kinds)[0]
  return { from, to, weight, kinds, dom, guessed: p.guessed >= p.total }
}

/** Give each group a colour number by size, biggest first; the rest share the grey. */
function colourGroups(nodes) {
  const size = new Map()
  for (const nd of nodes) if (!nd.ghost) size.set(nd.group, (size.get(nd.group) || 0) + 1)
  const rank = new Map([...size].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map(([g], i) => [g, i < 12 ? i : -1]))
  for (const nd of nodes) if (!nd.ghost) nd.gi = rank.get(nd.group)
}

const clip = (s, n = 24) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

/** The top-level graph: one circle per layer, one arrow per "uses". */
export function buildLayerGraph(model, f) {
  const nodes = model.layers.map((l) => ({
    id: l.id, label: l.short, full: l.id, kind: 'layer', count: l.symbols, group: l.group === l.id ? l.short : l.group, gi: model.groupInfo.get(l.group).gi, r: radius(l.symbols),
  }))
  const edges = []
  for (const [from, m] of model.lOut) for (const [to, p] of m) { const a = arrow(from, to, p, f); if (a) edges.push(a) }
  return { nodes, edges, note: '', hidden: 0 }
}

/**
 * Every file as a circle, clustered and coloured by `groupBy`: its layer, graphify's own
 * cluster, or its namespace. For small projects this says more than the layers do.
 */
export function buildOverview(model, cap = 140, f, groupBy = 'layer') {
  const weight = (i) => {
    let s = 0
    for (const p of (model.fOut.get(i.path) || new Map()).values()) s += pairWeight(p, f)
    for (const p of (model.fIn.get(i.path) || new Map()).values()) s += pairWeight(p, f)
    return s
  }
  const all = [...model.files.values()]
  const shown = all.map((i) => [i, weight(i)]).sort((a, b) => b[1] - a[1] || a[0].path.localeCompare(b[0].path)).slice(0, cap).map((x) => x[0])
  const shownSet = new Set(shown.map((i) => i.path))
  const stem = (p) => baseName(p).replace(/\.[^.]+$/, '')
  const names = new Map()
  for (const i of shown) names.set(stem(i.path), (names.get(stem(i.path)) || 0) + 1)

  const groupOf = (i) => {
    if (groupBy === 'cluster') return i.community == null ? 'unclustered' : clip(model.commNames.get(i.community))
    if (groupBy === 'namespace') return i.namespace ? clip(i.namespace.split('.').slice(-2).join('.')) : 'no namespace'
    return model.layerById.get(i.layer).short
  }
  const counts = new Map()
  for (const i of shown) counts.set(groupOf(i), (counts.get(groupOf(i)) || 0) + 1)
  const nodes = shown.map((i) => {
    const layer = model.layerById.get(i.layer)
    const d = baseName(dirName(i.path))
    const label = names.get(stem(i.path)) > 1 && d ? `${d}/${stem(i.path)}` : stem(i.path)
    let group = groupOf(i)
    if (groupBy !== 'layer' && counts.get(group) < 2) group = 'other'
    return { id: i.path, label, full: i.path, kind: 'file', count: i.symbols.length, group, gi: layer.index < 12 ? layer.index : -1, r: radius(i.symbols.length) }
  })
  if (groupBy !== 'layer') colourGroups(nodes)
  const edges = []
  for (const i of shown) {
    for (const [to, p] of model.fOut.get(i.path) || new Map()) {
      if (!shownSet.has(to)) continue
      const a = arrow(i.path, to, p, f)
      if (a) edges.push(a)
    }
  }
  const hidden = all.length - shown.length
  return { nodes, edges, hidden, note: hidden > 0 ? `Showing the ${shown.length} most connected of ${all.length} files.` : '' }
}

/** Inside one layer: its files (the most connected, if there are many), and the layers around it. */
export function buildFileGraph(model, layerId, cap = 36, f, ghostCap = 8) {
  const layer = model.layerById.get(layerId)
  const infos = layer.files.map((p) => model.files.get(p))
  const weight = (i) => {
    let s = 0
    for (const p of (model.fOut.get(i.path) || new Map()).values()) s += pairWeight(p, f)
    for (const p of (model.fIn.get(i.path) || new Map()).values()) s += pairWeight(p, f)
    return s
  }
  const shown = infos.map((i) => [i, weight(i)]).sort((a, b) => b[1] - a[1] || a[0].path.localeCompare(b[0].path)).slice(0, cap).map((x) => x[0])
  const shownSet = new Set(shown.map((i) => i.path))
  const names = new Map()
  for (const i of shown) names.set(baseName(i.path), (names.get(baseName(i.path)) || 0) + 1)
  // Files are grouped (and coloured) by the folder they sit in.
  const folderSize = new Map()
  for (const i of shown) folderSize.set(dirName(i.path), (folderSize.get(dirName(i.path)) || 0) + 1)
  const folderRank = new Map([...folderSize].sort((x, y) => y[1] - x[1]).map(([fo], k) => [fo, k < 12 ? k : -1]))
  const nodes = shown.map((i) => {
    const b = baseName(i.path)
    const d = baseName(dirName(i.path))
    const label = names.get(b) > 1 && d ? `${d}/${b}` : b
    const folder = dirName(i.path)
    return { id: i.path, label, full: i.path, kind: 'file', count: i.symbols.length, group: baseName(folder) || layer.short, gi: folderRank.get(folder), r: radius(i.symbols.length) }
  })

  // Links to files outside the layer are drawn to that layer's circle instead.
  const edgeMap = new Map()
  const add = (from, to, p) => {
    const a = arrow(from, to, p, f)
    if (!a) return
    const k = `${from}\u0000${to}`
    const cur = edgeMap.get(k)
    if (!cur) { edgeMap.set(k, { ...a, _g: a.guessed ? 1 : 0, _n: 1 }); return }
    cur.weight += a.weight
    for (const kk in a.kinds) cur.kinds[kk] = (cur.kinds[kk] || 0) + a.kinds[kk]
    cur.dom = KIND_ORDER.find((x) => cur.kinds[x]) || cur.dom
    cur._g += a.guessed ? 1 : 0
    cur._n++
    cur.guessed = cur._g === cur._n
  }
  const ghostTotal = new Map()
  for (const i of shown) {
    for (const [g, p] of model.fOut.get(i.path) || new Map()) {
      const other = model.files.get(g)
      if (other.layer === layerId) { if (shownSet.has(g)) add(i.path, g, p) }
      else { add(i.path, `layer:${other.layer}`, p); ghostTotal.set(other.layer, (ghostTotal.get(other.layer) || 0) + pairWeight(p, f)) }
    }
    for (const [g, p] of model.fIn.get(i.path) || new Map()) {
      const other = model.files.get(g)
      if (other.layer !== layerId) { add(`layer:${other.layer}`, i.path, p); ghostTotal.set(other.layer, (ghostTotal.get(other.layer) || 0) + pairWeight(p, f)) }
    }
  }
  const keep = new Set([...ghostTotal].sort((a, b) => b[1] - a[1]).slice(0, ghostCap).map(([id]) => id))
  for (const id of keep) {
    const l = model.layerById.get(id)
    nodes.push({ id: `layer:${id}`, label: l.short, full: l.id, kind: 'layer', ghost: true, count: l.symbols, group: 'other layers', gi: model.groupInfo.get(l.group).gi, r: radius(l.symbols) })
  }
  const edges = [...edgeMap.values()].filter((e) => {
    for (const end of [e.from, e.to]) if (end.startsWith('layer:') && !keep.has(end.slice(6))) return false
    return true
  })
  const hidden = layer.files.length - shown.length
  return { nodes, edges, hidden, note: hidden > 0 ? `Showing the ${shown.length} most connected of ${layer.files.length} files.` : '' }
}

// ===================================================================== the layout
/**
 * Place the nodes the way a force-directed graph does: every node pushes the others away,
 * every arrow pulls its two ends together, nodes of one group are drawn towards each other,
 * and a weak pull to the middle keeps it all in one piece. The result is clusters: things
 * that depend on each other end up near each other. It runs a fixed number of steps, so
 * the same graph always gives the same picture.
 *
 * Nodes are { id, r, group }, edges { from, to, weight }. `opts.aspect` is the stage's
 * width over height, so a wide panel gets a wide picture.
 * Returns { pos: Map(id -> {x, y, r}), width, height }. Pure, so it can be tested.
 */
export function forceLayout(nodes, edges, opts = {}) {
  const aspect = Math.min(2.2, Math.max(0.45, opts.aspect || 1.3))
  const turn = (opts.seed || 0) * 2.399
  const n = nodes.length
  const idx = new Map(nodes.map((nd, i) => [nd.id, i]))
  const deg = new Array(n).fill(0)
  const merged = new Map()
  for (const e of edges) {
    const a = idx.get(e.from)
    const b = idx.get(e.to)
    if (a == null || b == null || a === b) continue
    const key = a < b ? `${a}|${b}` : `${b}|${a}`
    const cur = merged.get(key)
    if (cur) cur.w += e.weight
    else { merged.set(key, { a: Math.min(a, b), b: Math.max(a, b), w: e.weight }); deg[a]++; deg[b]++ }
  }
  const links = [...merged.values()]

  // Start with each group on its own spot of a circle, so the result doesn't depend on luck.
  const groups = [...new Set(nodes.map((nd) => nd.group))]
  const ring = 70 * Math.sqrt(n) + 120
  const P = nodes.map((nd) => ({ x: 0, y: 0, vx: 0, vy: 0, r: nd.r, g: nd.group }))
  groups.forEach((g, gi) => {
    const ang = turn + (gi / groups.length) * Math.PI * 2
    const cx = Math.cos(ang) * ring * Math.sqrt(aspect)
    const cy = Math.sin(ang) * ring / Math.sqrt(aspect)
    let k = 0
    nodes.forEach((nd, i) => {
      if (nd.group !== g) return
      const a = k * 2.399
      const d = 22 * Math.sqrt(k + 1)
      P[i].x = cx + Math.cos(a) * d
      P[i].y = cy + Math.sin(a) * d
      k++
    })
  })

  const members = new Map(groups.map((g) => [g, []]))
  P.forEach((p, i) => members.get(p.g).push(i))
  const STEPS = 420
  for (let step = 0; step < STEPS; step++) {
    const alpha = Math.max(0.03, 1 - step / STEPS)
    // Everyone pushes everyone away.
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = P[j].x - P[i].x
        const dy = P[j].y - P[i].y
        const d2 = dx * dx + dy * dy + 0.01
        if (d2 > 640000) continue
        const d = Math.sqrt(d2)
        const f = ((820 + (P[i].r + P[j].r) * 16) * alpha) * (P[i].g === P[j].g ? 1 : 2.4) / d2
        const fx = dx * f
        const fy = dy * f
        P[i].vx -= fx; P[i].vy -= fy
        P[j].vx += fx; P[j].vy += fy
      }
    }
    // Arrows pull their ends together, to a distance that is shorter for stronger ties.
    for (const l of links) {
      const A = P[l.a]
      const B = P[l.b]
      const dx = B.x - A.x
      const dy = B.y - A.y
      const d = Math.sqrt(dx * dx + dy * dy) || 1
      const want = A.r + B.r + 46 + 110 / (1 + Math.log2(1 + l.w))
      const f = ((d - want) / d) * 0.075 * alpha / Math.sqrt(Math.max(deg[l.a], deg[l.b]))
      A.vx += dx * f; A.vy += dy * f
      B.vx -= dx * f; B.vy -= dy * f
    }
    // Nodes of a group drift towards their group's middle.
    for (const list of members.values()) {
      if (list.length < 2) continue
      let cx = 0
      let cy = 0
      for (const i of list) { cx += P[i].x; cy += P[i].y }
      cx /= list.length; cy /= list.length
      for (const i of list) { P[i].vx += (cx - P[i].x) * 0.08 * alpha; P[i].vy += (cy - P[i].y) * 0.08 * alpha }
    }
    // A weak pull to the middle; boxes with no arrows at all are pulled harder, so they stay close.
    P.forEach((p, i) => {
      const pull = deg[i] === 0 ? 0.06 : 0.010
      p.vx -= p.x * (pull / Math.sqrt(aspect)) * alpha
      p.vy -= p.y * (pull * Math.sqrt(aspect)) * alpha
    })
    for (const p of P) { p.vx *= 0.6; p.vy *= 0.6; p.x += p.vx; p.y += p.vy }
    // Circles (and the room for their names) must not overlap.
    separate(P, 1)
  }
  for (let pass = 0; pass < 30; pass++) separate(P, 1)

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of P) {
    minX = Math.min(minX, p.x - p.r); maxX = Math.max(maxX, p.x + p.r)
    minY = Math.min(minY, p.y - p.r); maxY = Math.max(maxY, p.y + p.r + 16)
  }
  const pad = 70
  const pos = new Map()
  nodes.forEach((nd, i) => pos.set(nd.id, { x: P[i].x - minX + pad, y: P[i].y - minY + pad + 34, r: P[i].r }))
  return { pos, width: maxX - minX + pad * 2, height: maxY - minY + pad * 2 + 34 }
}

function separate(P, strength) {
  for (let i = 0; i < P.length; i++) {
    for (let j = i + 1; j < P.length; j++) {
      const dx = P[j].x - P[i].x
      const dy = P[j].y - P[i].y
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01
      const min = P[i].r + P[j].r + (P[i].g === P[j].g ? 26 : 50)
      if (d >= min) continue
      const push = ((min - d) / 2) * strength
      const ux = dx / d
      const uy = dy / d
      P[i].x -= ux * push; P[i].y -= uy * push
      P[j].x += ux * push; P[j].y += uy * push
    }
  }
}

/**
 * An arrow from one group's outline to another's, starting and ending exactly on the outlines
 * so it stays attached however the groups are dragged. Each group is { cx, cy, poly }: its
 * centre and the polygon around its circles. `shift` nudges the arrow sideways so two arrows
 * running in opposite directions between the same groups do not sit on top of each other.
 */
export function blobArrow(A, B, shift = 0) {
  const f = (n) => n.toFixed(1)
  const dx = B.cx - A.cx
  const dy = B.cy - A.cy
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const exit = (G, ox, oy, vx, vy) => {
    let best = 0
    const n = G.poly.length
    for (let i = 0; i < n; i++) {
      const a = G.poly[i]
      const b = G.poly[(i + 1) % n]
      const ex = b.x - a.x
      const ey = b.y - a.y
      const den = vx * ey - vy * ex
      if (Math.abs(den) < 1e-9) continue
      const t = ((a.x - ox) * ey - (a.y - oy) * ex) / den
      const u = ((a.x - ox) * vy - (a.y - oy) * vx) / den
      if (u >= 0 && u <= 1 && t > best) best = t
    }
    return { x: ox + vx * best, y: oy + vy * best }
  }
  const nx = -uy * shift
  const ny = ux * shift
  const p1 = exit(A, A.cx + nx, A.cy + ny, ux, uy)
  const p2 = exit(B, B.cx + nx, B.cy + ny, -ux, -uy)
  let c1
  let c2
  if (Math.abs(dy) >= Math.abs(dx) * 0.6) {
    const d = Math.max(24, Math.abs(p2.y - p1.y) * 0.5) * Math.sign(dy || 1)
    c1 = { x: p1.x, y: p1.y + d }
    c2 = { x: p2.x, y: p2.y - d }
  } else {
    const d = Math.max(24, Math.abs(p2.x - p1.x) * 0.5) * Math.sign(dx || 1)
    c1 = { x: p1.x + d, y: p1.y }
    c2 = { x: p2.x - d, y: p2.y }
  }
  let tx = p2.x - c2.x
  let ty = p2.y - c2.y
  const tl = Math.hypot(tx, ty) || 1
  tx /= tl
  ty /= tl
  const base = { x: p2.x - tx * 9, y: p2.y - ty * 9 }
  const px = -ty * 4.8
  const py = tx * 4.8
  return {
    path: `M${f(p1.x)} ${f(p1.y)} C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(base.x)} ${f(base.y)}`,
    tip: `${f(p2.x)},${f(p2.y)} ${f(base.x + px)},${f(base.y + py)} ${f(base.x - px)},${f(base.y - py)}`,
    mid: { x: (p1.x + 3 * c1.x + 3 * c2.x + p2.x) / 8, y: (p1.y + 3 * c1.y + 3 * c2.y + p2.y) / 8 },
  }
}

/**
 * Lay the graph out like an architecture diagram instead of letting it float.
 *
 * Circles are gathered into cards (one per group), the cards are stacked in tiers by who
 * depends on whom, and one bundled arrow joins each pair of cards:
 *   - a card whose code nothing else uses goes at the top, the code everything rests on at the bottom;
 *   - arrows point down the tiers; the few that point back up (loops) go round the right side, dashed;
 *   - inside a card the circles sit in a tidy grid, most connected first.
 *
 * Nodes are { id, r, group }, edges { from, to, weight, guessed, kinds }.
 * `opts.groupOf(node)` picks the card (the group by default; pass the id to make every
 * circle its own, unboxed "card"). `opts.aspect` is the stage's width over height: the rows
 * are wrapped so the whole picture has roughly that shape.
 * Returns { pos, cards, garrows, width, height, redundant }. Pure, so it can be tested.
 */
export function tierLayout(nodes, edges, opts = {}) {
  const aspect = Math.min(2.4, Math.max(0.5, opts.aspect || 1.3))
  const groupOf = opts.groupOf || ((nd) => nd.group)
  const groups = []
  const gIdx = new Map()
  const gOfNode = new Map()
  for (const nd of nodes) {
    const key = groupOf(nd)
    let gi = gIdx.get(key)
    if (gi == null) { gi = groups.length; gIdx.set(key, gi); groups.push({ key, nodes: [] }) }
    groups[gi].nodes.push(nd)
    gOfNode.set(nd.id, gi)
  }
  const G = groups.length
  if (!G) return { pos: new Map(), cards: [], garrows: [], width: 0, height: 0, redundant: true }

  // How connected each circle is: the most connected go first inside their card.
  const nodeWeight = new Map(nodes.map((nd) => [nd.id, 0]))
  for (const e of edges) {
    nodeWeight.set(e.from, (nodeWeight.get(e.from) || 0) + e.weight)
    nodeWeight.set(e.to, (nodeWeight.get(e.to) || 0) + e.weight)
  }

  // One arrow between two cards, however many links run between their circles.
  const merged = new Map()
  for (const e of edges) {
    const a = gOfNode.get(e.from)
    const b = gOfNode.get(e.to)
    if (a == null || b == null || a === b) continue
    const k = `${a}|${b}`
    let ge = merged.get(k)
    if (!ge) { ge = { a, b, weight: 0, n: 0, guessed: 0, kinds: {}, from: e.from, to: e.to, best: 0 }; merged.set(k, ge) }
    if (e.weight > ge.best) { ge.best = e.weight; ge.from = e.from; ge.to = e.to }
    ge.weight += e.weight
    ge.n++
    if (e.guessed) ge.guessed++
    for (const kk in e.kinds || {}) ge.kinds[kk] = (ge.kinds[kk] || 0) + e.kinds[kk]
  }
  const gedges = [...merged.values()]
  const out = groups.map(() => new Map())
  const inn = groups.map(() => new Map())
  for (const ge of gedges) { out[ge.a].set(ge.b, ge.weight); inn[ge.b].set(ge.a, ge.weight) }

  // 1. An order in which most arrows point forward; the ones that don't are the loops.
  const left = new Set()
  const loose = []
  groups.forEach((_, i) => { if (out[i].size || inn[i].size) left.add(i); else loose.push(i) })
  const front = []
  const back = []
  const sums = (v, map) => { let w = 0, c = 0; for (const [u, x] of map[v]) if (left.has(u)) { w += x; c++ } return [w, c] }
  while (left.size) {
    let moved = true
    while (moved) {
      moved = false
      for (const v of [...left]) if (sums(v, out)[1] === 0) { back.unshift(v); left.delete(v); moved = true }
      for (const v of [...left]) if (sums(v, inn)[1] === 0) { front.push(v); left.delete(v); moved = true }
    }
    if (!left.size) break
    let best = -1
    let bestScore = -Infinity
    for (const v of left) {
      const score = sums(v, out)[0] - sums(v, inn)[0]
      if (score > bestScore) { bestScore = score; best = v }
    }
    front.push(best)
    left.delete(best)
  }
  const order = [...front, ...back]
  const at = new Array(G)
  order.forEach((v, i) => { at[v] = i })

  // 2. Tiers: as far down as the longest chain of users above it, then pull cards nothing uses
  //    down next to what they use, so their arrows stay short.
  const rank = new Array(G).fill(0)
  for (const v of order) for (const u of out[v].keys()) if (at[u] > at[v]) rank[u] = Math.max(rank[u], rank[v] + 1)
  for (let i = order.length - 1; i >= 0; i--) {
    const v = order[i]
    let used = false
    for (const u of inn[v].keys()) if (at[u] < at[v]) { used = true; break }
    if (used) continue
    let m = Infinity
    for (const u of out[v].keys()) if (at[u] > at[v]) m = Math.min(m, rank[u])
    if (m < Infinity) rank[v] = Math.max(rank[v], m - 1)
  }
  const R = order.length ? Math.max(...order.map((v) => rank[v])) + 1 : 0
  const tiers = Array.from({ length: R }, () => [])
  for (const v of order) tiers[rank[v]].push(v)

  // 3. Order within a tier so arrows cross as little as possible.
  const frac = new Array(G)
  const settle = (t) => t.forEach((v, i) => { frac[v] = (i + 0.5) / t.length })
  tiers.forEach(settle)
  const sweep = (r, dir) => {
    const t = tiers[r]
    const key = new Map()
    for (const v of t) {
      let s = 0
      let c = 0
      for (const map of [out[v], inn[v]]) {
        for (const [u, w] of map) if (dir < 0 ? rank[u] < r : rank[u] > r) { s += frac[u] * Math.sqrt(w); c += Math.sqrt(w) }
      }
      key.set(v, c ? s / c : frac[v])
    }
    t.sort((a, b) => key.get(a) - key.get(b) || a - b)
    settle(t)
  }
  for (let it = 0; it < 10; it++) {
    for (let r = 1; r < R; r++) sweep(r, -1)
    for (let r = R - 2; r >= 0; r--) sweep(r, 1)
  }

  // 4. Card sizes: circles in a grid, a name above.
  const hideSingle = !!opts.hideSingle
  const dims = groups.map((g) => {
    const n = g.nodes.length
    const maxr = Math.max(...g.nodes.map((nd) => nd.r))
    const single = hideSingle && n === 1
    const cellW = Math.max(96, 2 * maxr + 34)
    const cellH = 2 * maxr + 40
    const cols = single ? 1 : Math.max(1, Math.min(7, Math.round(Math.sqrt(n * 1.7))))
    const rows = Math.ceil(n / cols)
    const padX = single ? 8 : 16
    const padTop = single ? 6 : 38
    const padBot = single ? 4 : 12
    return { n, maxr, cols, rows, cellW, cellH, single, padX, padTop, w: cols * cellW + padX * 2, h: rows * cellH + padTop + padBot }
  })

  // 5. Stack the tiers, wrapping a wide tier into several rows, to roughly the stage's shape.
  const GAP_X = 52
  const GAP_RANK = 92
  const GAP_ROW = 40
  const pack = (maxRowW) => {
    const rowsOut = []
    const lists = [...tiers.map((t, r) => ({ r, list: t })), ...(loose.length ? [{ r: R, list: loose }] : [])]
    for (const { r, list } of lists) {
      let cur = []
      let used = 0
      const flush = () => { if (cur.length) { rowsOut.push({ r, groups: cur, w: used - GAP_X, h: Math.max(...cur.map((v) => dims[v].h)) }); cur = []; used = 0 } }
      for (const v of list) {
        if (cur.length && used + dims[v].w > maxRowW) flush()
        cur.push(v)
        used += dims[v].w + GAP_X
      }
      flush()
    }
    let W = 0
    let H = 0
    rowsOut.forEach((row, i) => { W = Math.max(W, row.w); H += row.h + (i ? (row.r === rowsOut[i - 1].r ? GAP_ROW : GAP_RANK) : 0) })
    return { rows: rowsOut, W, H }
  }
  let best = null
  for (const maxW of [480, 640, 820, 1040, 1320, 1700, 2200]) {
    const p = pack(maxW)
    const score = Math.abs(Math.log(((p.W + 160) / (p.H + 120)) / aspect)) + (p.W > maxW * 1.6 ? 1 : 0)
    if (!best || score < best.score - 0.001) best = { ...p, score }
  }

  const PAD_L = 60
  const PAD_T = 46
  const PAD_R = 90
  const cards = new Array(G)
  let y = PAD_T
  best.rows.forEach((row, i) => {
    if (i) y += row.r === best.rows[i - 1].r ? GAP_ROW : GAP_RANK
    let x = PAD_L + (best.W - row.w) / 2
    for (const v of row.groups) {
      cards[v] = { key: groups[v].key, x, y: y + (row.h - dims[v].h) / 2, w: dims[v].w, h: dims[v].h, show: !dims[v].single }
      x += dims[v].w + GAP_X
    }
    y += row.h
  })

  // 6. Circles inside their cards, most connected first, the last row centred.
  const pos = new Map()
  groups.forEach((g, v) => {
    const d = dims[v]
    const c = cards[v]
    const members = [...g.nodes].sort((a, b) => (nodeWeight.get(b.id) || 0) - (nodeWeight.get(a.id) || 0) || a.id.localeCompare(b.id))
    members.forEach((nd, i) => {
      if (d.single) { pos.set(nd.id, { x: c.x + c.w / 2, y: c.y + d.padTop + nd.r, r: nd.r }); return }
      const row = Math.floor(i / d.cols)
      const inRow = row === d.rows - 1 ? d.n - row * d.cols : d.cols
      const off = ((d.cols - inRow) * d.cellW) / 2
      pos.set(nd.id, {
        x: c.x + d.padX + off + (i % d.cols) * d.cellW + d.cellW / 2,
        y: c.y + d.padTop + row * d.cellH + nd.r + 8,
        r: nd.r,
      })
    })
    c.ids = g.nodes.map((nd) => nd.id)
  })

  // 7. The bundled arrows. Where several meet one side of a card, spread them along it.
  const rect = (v) => cards[v]
  const kindOf = (ge) => {
    const A = rect(ge.a)
    const B = rect(ge.b)
    if (B.y >= A.y + A.h - 1) return 'down'
    if (B.y + B.h <= A.y + 1) return 'up'
    return 'side'
  }
  const slotMap = new Map()
  const reserve = (v, side, ge, which, sortKey) => {
    const k = `${v}|${side}`
    if (!slotMap.has(k)) slotMap.set(k, [])
    slotMap.get(k).push({ ge, which, sortKey })
  }
  const lanes = { n: 0 }
  for (const ge of gedges) {
    ge.kind = kindOf(ge)
    const A = rect(ge.a)
    const B = rect(ge.b)
    if (ge.kind === 'down') { reserve(ge.a, 'bottom', ge, 'p1', B.x + B.w / 2); reserve(ge.b, 'top', ge, 'p2', A.x + A.w / 2) }
    else if (ge.kind === 'up') { ge.lane = lanes.n++; reserve(ge.a, 'right', ge, 'p1', B.y); reserve(ge.b, 'right', ge, 'p2', A.y) }
    else {
      const toRight = B.x > A.x
      ge.dir = toRight ? 1 : -1
      reserve(ge.a, toRight ? 'right' : 'left', ge, 'p1', B.y)
      reserve(ge.b, toRight ? 'left' : 'right', ge, 'p2', A.y)
    }
  }
  for (const [k, list] of slotMap) {
    const [vs, side] = k.split('|')
    const c = rect(Number(vs))
    list.sort((p, q) => p.sortKey - q.sortKey)
    list.forEach((s, i) => {
      const t = (i + 1) / (list.length + 1)
      s.ge[s.which] = side === 'bottom' || side === 'top' ? { x: c.x + c.w * t, y: side === 'bottom' ? c.y + c.h : c.y } : { x: side === 'right' ? c.x + c.w : c.x, y: c.y + c.h * t }
    })
  }
  const f1 = (n) => n.toFixed(1)
  const garrows = gedges.map((ge) => {
    const { p1, p2 } = ge
    let path
    let tip
    let mid
    if (ge.kind === 'down') {
      const d = Math.max(26, (p2.y - p1.y) * 0.5)
      path = `M${f1(p1.x)} ${f1(p1.y)} C${f1(p1.x)} ${f1(p1.y + d)} ${f1(p2.x)} ${f1(p2.y - d)} ${f1(p2.x)} ${f1(p2.y - 9)}`
      tip = `${f1(p2.x)},${f1(p2.y)} ${f1(p2.x - 4.8)},${f1(p2.y - 9)} ${f1(p2.x + 4.8)},${f1(p2.y - 9)}`
      mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }
    } else if (ge.kind === 'up') {
      const ox = 36 + 12 * (ge.lane % 4)
      path = `M${f1(p1.x)} ${f1(p1.y)} C${f1(p1.x + ox)} ${f1(p1.y)} ${f1(p2.x + ox)} ${f1(p2.y)} ${f1(p2.x + 9)} ${f1(p2.y)}`
      tip = `${f1(p2.x)},${f1(p2.y)} ${f1(p2.x + 9)},${f1(p2.y - 4.8)} ${f1(p2.x + 9)},${f1(p2.y + 4.8)}`
      mid = { x: Math.max(p1.x, p2.x) + ox * 0.75, y: (p1.y + p2.y) / 2 }
    } else {
      const mx = (p1.x + p2.x) / 2
      const e = ge.dir
      path = `M${f1(p1.x)} ${f1(p1.y)} C${f1(mx)} ${f1(p1.y)} ${f1(mx)} ${f1(p2.y)} ${f1(p2.x - e * 9)} ${f1(p2.y)}`
      tip = `${f1(p2.x)},${f1(p2.y)} ${f1(p2.x - e * 9)},${f1(p2.y - 4.8)} ${f1(p2.x - e * 9)},${f1(p2.y + 4.8)}`
      mid = { x: mx, y: (p1.y + p2.y) / 2 }
    }
    return {
      from: ge.from, to: ge.to, a: ge.a, b: ge.b, weight: ge.weight, kinds: ge.kinds, guessed: ge.guessed >= ge.n,
      back: ge.kind === 'up' || at[ge.b] < at[ge.a], path, tip, mid,
      fromKey: groups[ge.a].key, toKey: groups[ge.b].key,
      single: dims[ge.a].single && dims[ge.b].single ? [groups[ge.a].nodes[0].id, groups[ge.b].nodes[0].id] : null,
    }
  })

  let width = 0
  let height = 0
  for (const c of cards) { width = Math.max(width, c.x + c.w); height = Math.max(height, c.y + c.h) }
  return { pos, cards, garrows, width: width + PAD_R, height: height + 40, redundant: dims.every((d) => d.single) }
}

/** The outline of a set of points (Andrew's monotone chain). */
export function hull(points) {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  if (pts.length < 3) return pts
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const lower = []
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop()
    lower.push(p)
  }
  const upper = []
  for (const p of [...pts].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop()
    upper.push(p)
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1))
}

/** An arrow between two circles: a gentle curve that starts and ends at the circles' edges. */
export function edgeShape(a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const d = Math.hypot(dx, dy) || 1
  const bend = Math.min(46, d * 0.16)
  const cx = (a.x + b.x) / 2 - (dy / d) * bend
  const cy = (a.y + b.y) / 2 + (dx / d) * bend
  const unit = (x, y) => { const m = Math.hypot(x, y) || 1; return [x / m, y / m] }
  const [sx, sy] = unit(cx - a.x, cy - a.y)
  const [ex, ey] = unit(cx - b.x, cy - b.y)
  const x1 = a.x + sx * (a.r + 1)
  const y1 = a.y + sy * (a.r + 1)
  const x2 = b.x + ex * (b.r + 3)
  const y2 = b.y + ey * (b.r + 3)
  // The arrowhead points back along the curve's last bit.
  const tx = -ex
  const ty = -ey
  const bx = x2 - tx * 9
  const by = y2 - ty * 9
  return {
    path: `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`,
    tip: `${x2.toFixed(1)},${y2.toFixed(1)} ${(bx - ty * 4.2).toFixed(1)},${(by + tx * 4.2).toFixed(1)} ${(bx + ty * 4.2).toFixed(1)},${(by - tx * 4.2).toFixed(1)}`,
    mid: { x: (x1 + 2 * cx + bx) / 4, y: (y1 + 2 * cy + by) / 4 },
  }
}

// ===================================================================== the panel
export function activate(api) {
  api.styles.add(CSS)

  const ICON = {
    refresh: 'M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5',
    fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
    build: 'M13 3L5 14h6l-1 7 8-11h-6z',
    open: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
    shuffle: 'M4 7h3c4 0 5 10 9 10h4M4 17h3c1.6 0 2.7-1.4 3.6-3M13.4 10c.9-1.6 2-3 3.6-3h3M17 4l3 3-3 3M17 14l3 3-3 3',
    reset: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5',
    search: 'M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14zM21 21l-5-5',
    grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
    sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6',
    impact: 'M12 9.5a2.5 2.5 0 1 1 0 5a2.5 2.5 0 0 1 0-5zM12 4a8 8 0 1 1 0 16a8 8 0 0 1 0-16z',
    branch: 'M6 3v12M18 9a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9',
    flame: 'M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4.2 0 2 1 3 2 3 0-3-1-5.600 1-8.800z',
    warn: 'M12 4l9 16H3zM12 10v4M12 17.500v.01',
    link: 'M10 14l4-4M8 12l-2 2a3 3 0 0 0 4 4l2-2M16 12l2-2a3 3 0 0 0-4-4l-2 2',
    back: 'M15 5l-7 7 7 7',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    copy: 'M9 9h10v11H9zM5 15V4h10',
  }

  api.panels.register({
    id: 'panel',
    title: 'Code map',
    location: 'right',
    icon: 'M4 6h5v4H4zM15 4h5v4h-5zM15 14h5v4h-5zM4 14h5v4H4zM9 8h6M9 16h6M12 8v8',
    isEnabled: () => !!api.workspace.root(),
    mount(el, ctx) {
      return mountPanel(api, el, ctx, ICON)
    },
  })

  api.commands.register({
    id: 'open',
    title: 'Code map: open',
    run: () => api.layout.show('graphify-map.panel'),
  })

  // Tools for Claude: the same analysis the panel does, so an agent can check what a change reaches.
  async function readModel() {
    if (!api.workspace.root()) return null
    try {
      return buildModel(JSON.parse(await api.workspace.readText(String(api.settings.get('graphPath') || 'graphify-out/graph.json'))))
    } catch {
      return null
    }
  }
  api.agent.registerTool({
    name: 'code_map_impact',
    description: 'Blast radius from graphify\'s code graph of the open project: what depends on a file (what a change to it could break), or what it depends on. Give a file path (or a layer, meaning a folder) to see how much of the project a change reaches, nearest first. Leave `path` out to list the riskiest shared files, the ones the most code depends on. Needs graphify-out/graph.json.',
    input: {
      path: { type: 'string', description: 'A file path relative to the project (a unique ending such as "Services/CityService.cs" works), or a layer name. Leave out for the riskiest shared files.', optional: true },
      direction: { type: 'string', description: '"up" (default): what depends on it. "down": what it depends on. "both".', enum: ['up', 'down', 'both'], optional: true },
    },
    run: async (input) => {
      const model = await readModel()
      if (!model) return { ok: false, message: 'No graph found. Run "graphify update ." in the project first (or use the Update graph button in the Code map panel).' }
      return impactReport(model, input.path ? norm(String(input.path)) : '', input.direction || 'up')
    },
  })
  api.agent.registerTool({
    name: 'code_map_view',
    description: 'Drive the Code map panel the user can see: select a file or layer to light up its blast radius, turn overlays on or off, switch what the circles are. Answers what the panel now shows.',
    input: {
      select: { type: 'string', description: 'A file path or layer to select, or "none" to clear the selection.', optional: true },
      direction: { type: 'string', description: 'Blast radius direction.', enum: ['up', 'down', 'both'], optional: true },
      overlay: { type: 'string', description: 'An overlay to switch.', enum: ['impact', 'branch', 'heat', 'issues', 'guessed'], optional: true },
      on: { type: 'boolean', description: 'With `overlay`: true to turn it on, false to turn it off.', optional: true },
      mode: { type: 'string', description: 'What the circles are: one per file or one per layer.', enum: ['files', 'layers'], optional: true },
      group: { type: 'string', description: 'How files are clustered.', enum: ['layer', 'cluster', 'namespace'], optional: true },
      zoom: { type: 'number', description: 'Multiply the zoom by this, about the point `at`.', optional: true },
      at: { type: 'array', items: 'number', description: 'Where to zoom about, as [x, y] fractions of the canvas (default [0.5, 0.5]).', optional: true },
      display: { type: 'boolean', description: 'Show or hide the display options (grouping, arrows, link kinds).', optional: true },
      reset: { type: 'boolean', description: 'True to put every circle and card back in its original tiered position.', optional: true },
      probe: { type: 'string', description: 'Self-test: "dblclick" double-clicks the first circle.', enum: ['dblclick', 'drag'], optional: true },
    },
    run: async (input) => {
      if (!controller) return { ok: false, message: 'The Code map panel is not open. Open it first (command "Code map: open").' }
      return { ok: true, message: await controller.drive(input) }
    },
  })
}

// The panel that is open, if any, so a tool can drive it.
let controller = null

/** The text a tool gives Claude for a file or layer's reach. */
export function impactReport(model, path, dir) {
  const f = null
  if (!path) {
    const rank = rankImpact(model, f).slice(0, 15)
    if (!rank.length) return { ok: true, message: 'No file in this graph has anything depending on it.' }
    return { ok: true, message: `Riskiest shared files (how much of the ${model.files.size}-file project depends on each):\n${rank.map((r) => `- ${r.path}: ${r.count} files (${pctText(r.pct)}), ${r.direct} directly`).join('\n')}` }
  }
  let file = model.files.has(path) ? path : null
  if (!file) {
    const ends = [...model.files.keys()].filter((p) => p.endsWith(`/${path}`) || baseName(p) === path)
    if (ends.length === 1) file = ends[0]
    else if (ends.length > 1) return { ok: false, message: `"${path}" matches ${ends.length} files; give more of the path:\n${ends.slice(0, 12).join('\n')}` }
  }
  const layer = !file ? [...model.layerById.keys()].find((l) => l === path || model.layerById.get(l).short === path) : null
  if (!file && !layer) return { ok: false, message: `"${path}" is not a file or layer in the graph.` }
  const level = file ? 'file' : 'layer'
  const id = file || layer
  const { dist, max } = reach(model, [id], dir, level, f)
  const total = level === 'file' ? model.files.size : model.layers.length
  const count = dist.size - 1
  const pct = total ? count / total : 0
  const word = dir === 'down' ? 'are depended on by it' : dir === 'both' ? 'are connected to it' : 'depend on it, directly or not (a change to it can reach them)'
  const lines = [`${id} (${level}): ${count} of ${total} ${level}s (${pctText(pct)}) ${word}, up to ${max} steps away.${dir !== 'down' ? ` Verdict: ${verdict(pct)}.` : ''}`]
  const byStep = new Map()
  for (const [k, d] of dist) if (d > 0) { if (!byStep.has(d)) byStep.set(d, []); byStep.get(d).push(k) }
  for (const [d, list] of [...byStep].sort((a, b) => a[0] - b[0])) {
    lines.push(`${d === 1 ? 'Directly' : `${d} steps away`} (${list.length}): ${list.sort().slice(0, 20).join(', ')}${list.length > 20 ? `, and ${list.length - 20} more` : ''}`)
  }
  if (level === 'file' && count) {
    const byLayer = new Map()
    for (const k of dist.keys()) if (k !== id) { const l = model.files.get(k).layer; byLayer.set(l, (byLayer.get(l) || 0) + 1) }
    lines.push(`By layer: ${[...byLayer].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([l, c]) => `${l} ${c}`).join(', ')}`)
  }
  return { ok: true, message: lines.join('\n') }
}

const NS = 'http://www.w3.org/2000/svg'
function h(tag, cls, text) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text != null) node.textContent = text
  return node
}
function svg(tag, attrs, text) {
  const node = document.createElementNS(NS, tag)
  for (const k in attrs || {}) node.setAttribute(k, attrs[k])
  if (text != null) node.textContent = text
  return node
}
const colorOf = (gi) => (gi == null || gi < 0 ? 'var(--tk-text-muted)' : gi < 7 ? `var(--tk-chart-${gi + 1}, var(--tk-accent))` : `color-mix(in srgb, var(--tk-chart-${gi - 6}, var(--tk-accent)) 55%, var(--tk-text))`)
const stem = (p) => baseName(p).replace(/\.[^.]+$/, '')
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || `${one}s`}`
const pctText = (x) => `${x >= 0.1 || x === 0 ? Math.round(x * 100) : (x * 100).toFixed(1)}%`

function mountPanel(api, el, ctx, ICON) {
  const state = {
    model: null,
    layerId: null, // null: the whole project; otherwise the files inside this layer
    mode: null, // the whole project as 'layers' or as every 'files'; chosen by size when first read
    layout: 'tiers', // circles start stacked by who uses whom, then move freely
    offsets: new Map(), // per view: how far the user dragged each circle and card from its tiered spot
    group: 'layer', // how files are clustered: 'layer' | 'cluster' | 'namespace'
    selected: null,
    hover: null,
    query: '',
    detail: 'key', // how many arrows to draw: 'focus' | 'key' | 'all'
    seed: 0, // changes when the user asks for a different arrangement
    cap: 36, // files drawn inside a layer
    impact: true, // light up what a selected circle reaches
    impactDir: 'up', // 'up' = what depends on it, 'down' = what it depends on, 'both'
    branch: false, // mark the files changed on this branch, and what they reach
    heat: false, // mark files that change often
    issues: false, // mark circular dependencies and files nothing refers to
    guessed: true, // include links graphify only guessed at
    kinds: null, // the relation kinds drawn (a Set); all of them at first
    git: null, // { branch, base, changed, churn } once read
    gitBusy: false,
    gitError: '',
    notice: null, // { text, tone }
    busy: false,
    loaded: false,
    stale: false,
  }
  const disposers = []
  const inspParts = []
  let timer = null
  let alive = true
  let scene = null // what is drawn now
  let inspectorEl = null
  const view = { k: 1, x: 0, y: 0, moved: false }

  const sigOf = () => `${state.layerId || ''}|${state.mode}|${state.group}`
  const graphPath = () => String(api.settings.get('graphPath') || 'graphify-out/graph.json')
  const baseSetting = () => String(api.settings.get('baseBranch') || '').trim()
  const filt = () => {
    const m = state.model
    const all = !m || !state.kinds || state.kinds.size >= m.kinds.size
    return { kinds: all ? null : state.kinds, guessed: state.guessed }
  }

  // ---------------------------------------------------------------- frame
  // Tinkr's own panel frame: a slim top bar, then the canvas and the details.
  const shell = api.components.create('tk-panel-shell', { padding: 'none', scroll: false })
  const root = h('div', 'gmap')
  root.setAttribute('data-tk-part', 'graphify-map.root')
  const head = h('div', 'gmap-top')

  const backBtn = api.components.create('tk-icon-button', { icon: ICON.back, label: 'All layers', title: 'Back to every layer' })
  backBtn.el.addEventListener('tk-click', () => goTo(null))
  const nameEl = h('span', 'gmap-name', 'Code map')
  const statsEl = h('span', 'gmap-stats')
  const crumbs = h('div', 'gmap-crumbs')
  crumbs.append(backBtn.el, nameEl, statsEl)

  const search = h('input', 'gmap-search')
  search.type = 'search'
  search.placeholder = 'Search'
  search.setAttribute('aria-label', 'Search files and symbols')
  search.addEventListener('input', () => {
    state.query = search.value.trim()
    renderMain()
  })
  const searchBox = h('label', 'gmap-searchbox')
  const searchIcon = svg('svg', { viewBox: '0 0 24 24', class: 'gmap-ico', 'aria-hidden': 'true' })
  searchIcon.append(svg('path', { d: ICON.search }))
  searchBox.append(searchIcon, search)

  const modeSeg = api.components.create('tk-segmented', {
    options: [
      { value: 'files', label: 'Files', icon: ICON.grid, title: 'Files: every file is a circle' },
      { value: 'layers', label: 'Layers', icon: ICON.layers, title: 'Layers: one circle per layer' },
    ],
    value: 'files',
    size: 's',
    label: 'What the circles are',
    onChange: (value) => { state.mode = value; state.selected = null; view.moved = false; renderHead(); renderMain() },
  })
  const optsBtn = api.components.create('tk-icon-button', { icon: ICON.sliders, label: 'Display', title: 'Grouping, arrows and link kinds', pressed: false })
  const reload = api.components.create('tk-icon-button', { icon: ICON.refresh, label: 'Reload', title: 'Read graph.json again' })
  const build = api.components.create('tk-icon-button', { icon: ICON.build, label: 'Update graph', title: 'Run "graphify update ." in this folder (code only, no model)' })
  reload.el.addEventListener('tk-click', () => { state.git = null; load() })
  build.el.addEventListener('tk-click', () => updateGraph())
  const tools = h('div', 'gmap-tools')
  tools.append(modeSeg.el, optsBtn.el, reload.el, build.el)
  head.append(crumbs, searchBox, tools)

  // Display options: out of the way until asked for.
  const opts = h('div', 'gmap-opts')
  opts.hidden = true
  optsBtn.el.addEventListener('tk-click', () => { opts.hidden = !opts.hidden; optsBtn.update({ pressed: !opts.hidden }) })
  const optRow = (label, ...parts) => {
    const box = h('div', 'gmap-optrow')
    box.append(h('span', 'gmap-optlabel', label), ...parts)
    return box
  }
  const groupSeg = api.components.create('tk-segmented', {
    options: [
      { value: 'layer', label: 'Layer', title: 'Group files by the folder they are in' },
      { value: 'cluster', label: 'Cluster', title: 'Group files the way graphify did, by how they connect' },
      { value: 'namespace', label: 'Namespace', title: 'Group files by their C# namespace' },
    ],
    value: state.group,
    size: 's',
    label: 'Group files by',
    onChange: (value) => { state.group = value; view.moved = false; renderMain() },
  })
  const detail = api.components.create('tk-segmented', {
    options: [
      { value: 'focus', label: 'Focus', title: 'Draw arrows only for the circle you hover or select' },
      { value: 'key', label: 'Key', title: 'Draw the strongest arrows' },
      { value: 'all', label: 'All', title: 'Draw every arrow' },
    ],
    value: state.detail,
    size: 's',
    label: 'Arrows drawn',
    onChange: (value) => { state.detail = value; if (scene) { scene.keep = pickKeep(scene.graph, scene.edgeEls); paint() } },
  })
  const kindChips = h('div', 'gmap-kindchips')
  const groupField = optRow('Group by', groupSeg.el)
  opts.append(groupField, optRow('Arrows', detail.el), optRow('Links', kindChips))

  // Overlays: a column of icon toggles on the canvas.
  const rail = h('div', 'gmap-rail')
  const toggleEls = []
  const toggleHandles = []
  function toggle(icon, label, title, key, after) {
    const b = api.components.create('tk-icon-button', { icon, label, title, pressed: !!state[key], size: 18 })
    b.el.addEventListener('tk-click', () => { state[key] = !state[key]; sync(); after() })
    const sync = () => b.update({ pressed: !!state[key] })
    toggleEls.push(sync)
    toggleHandles.push(b)
    rail.append(b.el)
  }
  toggle(ICON.impact, 'Impact', 'Impact: select a circle to light up everything that depends on it', 'impact', () => { paint(); refreshInspector() })
  toggle(ICON.branch, 'Branch', 'Branch: mark the files changed on this branch, and what they reach', 'branch', () => { if (state.branch) loadGit(); paint(); refreshInspector() })
  toggle(ICON.flame, 'Hotspots', 'Hotspots: mark files that change often', 'heat', () => { if (state.heat) loadGit(); paint(); refreshInspector() })
  toggle(ICON.warn, 'Issues', 'Issues: circular dependencies and files nothing refers to', 'issues', () => { paint(); refreshInspector() })
  toggle(ICON.link, 'Guessed links', 'Guessed links: include links graphify only guessed at (dashed)', 'guessed', () => { renderMain() })

  const notice = h('div', 'gmap-notice')
  const main = h('div', 'gmap-main')
  root.append(opts, notice, main)
  shell.slot('top').append(head)
  shell.slot('body').append(root)
  el.append(shell.el)

  function buildKindChips() {
    kindChips.replaceChildren()
    const m = state.model
    if (!m) return
    const handles = []
    for (const [kind, count] of [...m.kinds].sort((a, b) => b[1] - a[1])) {
      const chip = api.components.create('tk-chip', { label: `${kind.replace(/_/g, ' ')} ${count}`, pressed: state.kinds.has(kind), title: `Show "${kind.replace(/_/g, ' ')}" links` })
      handles.push([kind, chip])
      chip.el.addEventListener('tk-click', () => {
        if (state.kinds.has(kind)) { if (state.kinds.size > 1) state.kinds.delete(kind) } else state.kinds.add(kind)
        for (const [k, c] of handles) c.update({ pressed: state.kinds.has(k) })
        renderMain()
      })
      kindChips.append(chip.el)
    }
  }

  // ---------------------------------------------------------------- data
  async function load() {
    if (!alive) return
    if (!api.workspace.root()) {
      state.model = null
      state.loaded = true
      render()
      return
    }
    try {
      const text = await api.workspace.readText(graphPath())
      const started = performance.now()
      const model = buildModel(JSON.parse(text))
      if (!alive) return
      state.model = model
      state.stale = false
      if (!state.mode) state.mode = model.stats.files <= 120 ? 'files' : 'layers'
      modeSeg.update({ value: state.mode })
      if (!state.kinds || ![...state.kinds].every((k) => model.kinds.has(k))) state.kinds = new Set(model.kinds.keys())
      if (state.group === 'namespace' && !model.hasNamespaces) state.group = 'layer'
      groupSeg.update({ value: state.group })
      buildKindChips()
      mapGit()
      if (state.layerId && !model.layerById.has(state.layerId)) state.layerId = null
      if (state.selected && !model.layerById.has(state.selected) && !model.files.has(state.selected) && !String(state.selected).startsWith('layer:')) state.selected = null
      api.log.info(`Read ${model.stats.symbols} symbols into ${model.layers.length} layers in ${Math.round(performance.now() - started)} ms`)
    } catch (err) {
      if (!alive) return
      state.model = null
      api.log.info(`No graph read: ${err?.message ?? err}`)
    }
    state.loaded = true
    view.moved = false
    render()
    if ((state.branch || state.heat) && !state.git) loadGit()
  }

  async function updateGraph() {
    const folder = api.workspace.root()
    if (!folder || state.busy) return
    state.busy = true
    state.notice = { text: 'Building the graph with graphify (code only, nothing leaves this computer)…', tone: 'info' }
    renderNotice()
    build.update({ disabled: true })
    try {
      const result = await api.programs.run('graphify', ['update', '.'], { cwd: folder, timeoutMs: 600000 })
      if (result.code !== 0) {
        const tail = (result.stderr || result.stdout || '').trim().split('\n').slice(-3).join(' ')
        state.notice = { text: `graphify stopped with code ${result.code}. ${tail}`, tone: 'warn' }
      } else {
        state.notice = null
      }
    } catch (err) {
      state.notice = { text: `Couldn't run graphify: ${err?.message ?? err}. Install it with "pipx install graphifyy".`, tone: 'warn' }
    }
    state.busy = false
    build.update({ disabled: false })
    await load()
    renderNotice()
  }

  // ---------------------------------------------------------------- git
  // What changed on this branch, and how often each file changes. Read through the git program.
  async function loadGit() {
    const cwd = api.workspace.root()
    if (!cwd || state.gitBusy || state.git) return
    state.gitBusy = true
    state.gitError = ''
    refreshInspector()
    const run = async (args, ms = 60000) => {
      const r = await api.programs.run('git', args, { cwd, timeoutMs: ms })
      return r.code === 0 ? r.stdout : null
    }
    try {
      const top = await run(['rev-parse', '--show-toplevel'])
      if (top == null) throw new Error('This folder is not a git repository.')
      const prefix = norm((await run(['rev-parse', '--show-prefix'])) || '').trim()
      const branch = ((await run(['rev-parse', '--abbrev-ref', 'HEAD'])) || 'HEAD').trim()
      let base = ''
      let baseLabel = ''
      for (const cand of [baseSetting(), 'origin/main', 'main', 'origin/master', 'master', 'origin/release', 'release'].filter(Boolean)) {
        const mb = ((await run(['merge-base', 'HEAD', cand])) || '').trim()
        if (mb) { base = mb; baseLabel = cand; break }
      }
      const raw = new Set()
      const addLines = (text) => { for (const line of (text || '').split('\n')) { const p = norm(line.trim()); if (p) raw.add(p) } }
      if (base) addLines(await run(['diff', '--name-only', base, 'HEAD']))
      for (const line of ((await run(['status', '--porcelain'])) || '').split('\n')) {
        if (line.length < 4) continue
        let p = line.slice(3)
        if (p.includes(' -> ')) p = p.split(' -> ').pop()
        raw.add(norm(p.replace(/^"|"$/g, '')))
      }
      const churn = new Map()
      for (const line of ((await run(['log', '--since=180.days', '--name-only', '--pretty=format:', '--no-renames'], 90000)) || '').split('\n')) {
        const p = norm(line.trim())
        if (p) churn.set(p, (churn.get(p) || 0) + 1)
      }
      state.git = { branch, base: baseLabel, prefix, rawChanged: raw, rawChurn: churn, changed: new Set(), churn: new Map() }
      mapGit()
    } catch (err) {
      state.gitError = String(err?.message ?? err)
    }
    state.gitBusy = false
    if (!alive) return
    paint()
    refreshInspector()
  }

  // Git paths are relative to the repository, graphify's to the open folder: line them up.
  function mapGit() {
    const g = state.git
    const m = state.model
    if (!g || !m) return
    const strip = (p) => (g.prefix && p.startsWith(g.prefix) ? p.slice(g.prefix.length) : p)
    g.changed = new Set()
    g.churn = new Map()
    for (const p of g.rawChanged) { const q = strip(p); if (m.files.has(q)) g.changed.add(q) }
    for (const [p, c] of g.rawChurn) { const q = strip(p); if (m.files.has(q)) g.churn.set(q, c) }
    g.changedOutside = g.rawChanged.size - g.changed.size
  }

  // ---------------------------------------------------------------- frame rendering
  function render() {
    renderHead()
    renderNotice()
    renderMain()
  }

  function resetLayout() { state.offsets.delete(sigOf()); view.moved = false; renderMain() }

  function renderHead() {
    const m = state.model
    optsBtn.el.hidden = !m
    modeSeg.el.hidden = !m || !!state.layerId
    searchBox.hidden = !m
    if (!m) { backBtn.el.hidden = true; nameEl.textContent = 'Code map'; statsEl.textContent = ''; return }
    groupField.hidden = !!state.layerId || state.mode !== 'files'
    backBtn.el.hidden = !state.layerId
    nameEl.textContent = state.layerId || 'Code map'
    nameEl.title = nameEl.textContent
    statsEl.textContent = state.layerId ? '' : `${m.stats.files} files`
    statsEl.title = `${m.layers.length} layers · ${m.stats.files} files · ${m.stats.symbols} symbols`
  }

  function renderNotice() {
    notice.textContent = state.notice ? state.notice.text : ''
    notice.dataset.tone = state.notice ? state.notice.tone : ''
    notice.hidden = !state.notice
  }

  function empty(title, text, withButton) {
    const box = h('div', 'gmap-empty')
    const es = api.components.create('tk-empty-state', { title, text, icon: ICON.layers, action: withButton ? 'Build the graph' : '', onAction: () => updateGraph() })
    box.append(es.el)
    return box
  }

  function openFile(path, line = 1) {
    api.editor.open(path, { line }).catch((err) => api.notifications.info(`Couldn't open ${path}: ${err?.message ?? err}`))
  }

  function goTo(layerId) {
    state.layerId = layerId
    state.selected = null
    state.hover = null
    state.cap = 36
    view.moved = false
    renderHead()
    renderMain()
  }

  function renderMain() {
    scene?.dispose?.()
    main.replaceChildren()
    scene = null
    inspectorEl = null
    if (!state.loaded) { main.append(empty('Reading the graph…', '')); return }
    if (!api.workspace.root()) { main.append(empty('No folder open', 'Open a folder to see its code map.')); return }
    const m = state.model
    if (!m) { main.append(empty('No code map yet', `Nothing at ${graphPath()}. Graphify reads your code and writes the map there.`, true)); return }
    if (state.query.length >= 2) { main.append(searchResults(m)); return }

    const stage = h('div', 'gmap-stage')
    const inspector = h('div', 'gmap-inspector')
    const caption = h('div', 'gmap-caption')
    const legend = h('div', 'gmap-legend')
    const float = h('div', 'gmap-float')
    float.append(legend, caption)
    stage.append(rail, float)
    const stageWrap = h('div', 'gmap-stagewrap')
    stageWrap.append(stage)
    main.append(stageWrap, inspector)
    inspectorEl = inspector
    drawScene(m, stage, caption, legend)
    renderInspector(inspector)
  }

  function refreshInspector() { if (inspectorEl && scene) renderInspector(inspectorEl) }

  // ---------------------------------------------------------------- the graph
  function pickKeep(graph, edgeEls) {
    const sorted = edgeEls.map((x) => x.e).sort((a, b) => b.weight - a.weight)
    const total = sorted.length
    const limit = state.detail === 'all' || total <= 40 ? total
      : state.detail === 'focus' ? 0
      : Math.max(16, Math.ceil(graph.nodes.length * 1.5))
    return new Set(sorted.slice(0, limit))
  }

  const edgeTitle = (e) => {
    const kinds = Object.entries(e.kinds || {}).sort((a, b) => b[1] - a[1]).map(([k, c]) => `${k.replace(/_/g, ' ')} ${c}`).join(', ')
    return `${e.from.replace(/^layer:/, '')} → ${e.to.replace(/^layer:/, '')}: ${plural(e.weight, 'link')}${kinds ? ` (${kinds})` : ''}${e.guessed ? ', guessed by graphify' : ''}`
  }

  function drawScene(m, stage, caption, legend) {
    const f = filt()
    const graph = state.layerId ? buildFileGraph(m, state.layerId, state.cap, f)
      : state.mode === 'files' ? buildOverview(m, state.cap > 36 ? state.cap + 100 : 140, f, state.group)
      : buildLayerGraph(m, f)
    const level = !state.layerId && state.mode !== 'files' ? 'layer' : 'file'
    const rect = stage.getBoundingClientRect()
    const aspect = rect.width > 20 && rect.height > 20 ? rect.width / rect.height : 1.3
    const tiers = state.layout === 'tiers'
    const layout = tiers
      ? tierLayout(graph.nodes, graph.edges, { aspect, hideSingle: true, groupOf: !state.layerId && state.mode !== 'files' ? (nd) => nd.id : (nd) => nd.group })
      : forceLayout(graph.nodes, graph.edges, { aspect, seed: state.seed })
    // Where the tiers put things, and where the user has since dragged them.
    const sig = sigOf()
    if (!state.offsets.has(sig)) state.offsets.set(sig, { nodes: new Map(), cards: new Map() })
    const saved = state.offsets.get(sig)
    const baseNode = new Map([...layout.pos].map(([id, q]) => [id, { x: q.x, y: q.y }]))
    for (const [id, q] of layout.pos) { const o = saved.nodes.get(id); if (o) { q.x += o.dx; q.y += o.dy } }
    caption.replaceChildren()
    caption.hidden = !graph.note
    if (graph.note) {
      caption.append(h('span', null, graph.note))
      const more = api.components.create('tk-chip', { label: 'Show more', icon: ICON.plus, clickable: true })
      more.el.addEventListener('tk-click', () => { state.cap += 40; renderMain() })
      caption.append(more.el)
    }

    // While something is selected, what each tier of colour means. (Group names are on the canvas itself.)
    legend.replaceChildren()
    const groupLegend = h('div', 'gmap-legend-row')
    groupLegend.hidden = true
    const impactLegend = h('div', 'gmap-legend-row')
    impactLegend.hidden = true
    legend.append(groupLegend, impactLegend)
    legend.hidden = true

    const svgRoot = svg('svg', { class: 'gmap-svg', role: 'img', 'aria-label': 'Dependency graph' })
    const world = svg('g')
    const hullLayer = svg('g', { 'pointer-events': 'none' })
    const gEdgeLayer = svg('g', { 'pointer-events': 'none' })
    const edgeLayer = svg('g')
    const nodeLayer = svg('g')
    const labelLayer = svg('g', { 'pointer-events': 'none' })
    const weightLayer = svg('g', { 'pointer-events': 'none' })
    const gLabelLayer = svg('g', { 'pointer-events': 'none' })
    world.append(hullLayer, gEdgeLayer, gLabelLayer, edgeLayer, nodeLayer, labelLayer, weightLayer)
    svgRoot.append(world)
    stage.append(svgRoot)
    const zoomBy = (factor) => {
      const r = stage.getBoundingClientRect()
      const next = Math.min(5, Math.max(0.05, view.k * factor))
      view.x = r.width / 2 - (r.width / 2 - view.x) * (next / view.k)
      view.y = r.height / 2 - (r.height / 2 - view.y) * (next / view.k)
      view.k = next
      view.moved = true
      scene?.applyView()
    }
    const zoomBox = h('div', 'gmap-zoom')
    const zoomParts = []
    for (const [icon, label, run] of [[ICON.plus, 'Zoom in', () => zoomBy(1.3)], [ICON.minus, 'Zoom out', () => zoomBy(1 / 1.3)], [ICON.fit, 'Fit everything', () => { view.moved = false; fitView() }], [ICON.reset, 'Reset layout', resetLayout]]) {
      const b = api.components.create('tk-icon-button', { icon, label, size: 16 })
      b.el.addEventListener('tk-click', run)
      zoomParts.push(b)
      zoomBox.append(b.el)
    }
    stage.append(zoomBox)

    const P = layout.pos // id -> { x, y, r }, moved when a circle is dragged
    const byId = new Map(graph.nodes.map((nd) => [nd.id, nd]))

    const edgeEls = []
    const gaByPair = new Map()
    if (tiers && layout.redundant) for (const ga of layout.garrows) gaByPair.set(`${ga.single[0]}|${ga.single[1]}`, ga)
    for (const e of graph.edges) {
      if (!P.has(e.from) || !P.has(e.to)) continue
      const g = svg('g', { class: 'gmap-e' })
      if (e.dom) g.dataset.kind = e.dom
      if (e.guessed) g.setAttribute('data-guess', '')
      const width = Math.min(4, 0.8 + Math.log2(e.weight + 1) * 0.42)
      const path = svg('path', { 'stroke-width': width.toFixed(2) })
      const tip = svg('polygon')
      g.append(svg('title', null, edgeTitle(e)), path, tip)
      edgeLayer.append(g)
      const ga = gaByPair.get(`${e.from}|${e.to}`)
      if (ga?.back) g.setAttribute('data-back', '')
      edgeEls.push({ e, g, path, tip, ga, mid: { x: 0, y: 0 } })
    }
    const placeEdge = (rec) => {
      const s = edgeShape(P.get(rec.e.from), P.get(rec.e.to))
      rec.path.setAttribute('d', s.path)
      rec.tip.setAttribute('points', s.tip)
      rec.mid = s.mid
    }

    const adj = new Map(graph.nodes.map((nd) => [nd.id, new Set()]))
    for (const e of graph.edges) { adj.get(e.from)?.add(e.to); adj.get(e.to)?.add(e.from) }
    const touching = new Map(graph.nodes.map((nd) => [nd.id, []]))
    for (const rec of edgeEls) { touching.get(rec.e.from)?.push(rec); touching.get(rec.e.to)?.push(rec) }

    const nodeEls = new Map()
    const labelEls = new Map()
    for (const nd of graph.nodes) {
      const g = svg('g', { class: 'gmap-node', tabindex: '0', role: 'button', 'data-id': nd.id })
      if (nd.ghost) g.setAttribute('data-ghost', '')
      g.style.setProperty('--c', colorOf(nd.gi))
      g.append(
        svg('title', null, `${nd.full} · ${plural(nd.count, 'symbol')}`),
        svg('circle', { class: 'gmap-ring-cy', r: nd.r + 9 }),
        svg('circle', { class: 'gmap-ring-ch', r: nd.r + 5 }),
        svg('circle', { class: 'gmap-dot', r: nd.r }),
      )
      nodeLayer.append(g)
      nodeEls.set(nd.id, g)
      const label = svg('text', { class: 'gmap-label', 'text-anchor': 'middle' }, nd.label.length > 21 ? nd.label.slice(0, 20) + '…' : nd.label)
      if (nd.ghost) label.setAttribute('data-ghost', '')
      labelLayer.append(label)
      labelEls.set(nd.id, label)
    }
    const placeNode = (id) => {
      const p = P.get(id)
      nodeEls.get(id).setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`)
    }

    // Soft coloured areas behind each group, with its name.
    const groupOf = new Map()
    for (const nd of graph.nodes) {
      if (!groupOf.has(nd.group)) groupOf.set(nd.group, [])
      groupOf.get(nd.group).push(nd)
    }
    const blobs = []
    const cardEls = [] // the groups drawn as outlines (tiers)
    const gArrowEls = [] // one bundled arrow per pair of groups
    const cardOfNode = new Map() // circle id -> index in layout.cards
    const geoOf = [] // per group: centre and the polygon around its circles
    const refreshGeo = (i) => {
      const pts = [...layout.cards[i].ids].map((id) => P.get(id))
      const pad = pts.length === 1 ? pts[0].r + 8 : Math.max(...pts.map((q) => q.r)) + 22
      const ring = []
      for (const q of pts) for (let a = 0; a < 12; a++) ring.push({ x: q.x + Math.cos((a * Math.PI) / 6) * pad, y: q.y + Math.sin((a * Math.PI) / 6) * pad })
      geoOf[i] = { poly: hull(ring), cx: pts.reduce((t, q) => t + q.x, 0) / pts.length, cy: pts.reduce((t, q) => t + q.y, 0) / pts.length }
    }
    // An arrow runs from one real circle to another, over whatever shaded areas lie between.
    const dotGeo = (id) => {
      const q = P.get(id)
      const ring = []
      for (let a = 0; a < 12; a++) ring.push({ x: q.x + Math.cos((a * Math.PI) / 6) * (q.r + 3), y: q.y + Math.sin((a * Math.PI) / 6) * (q.r + 3) })
      return { poly: ring, cx: q.x, cy: q.y }
    }
    const touchCard = (i) => {
      refreshGeo(i)
      for (const g of gArrowEls) if (g.ga.a === i || g.ga.b === i) g.place()
    }
    // Soft areas that follow the shape of each group's circles, whatever the user drags.
    for (const [name, list] of groupOf) {
      if (list.length < 2) continue
      const path = svg('path', { class: 'gmap-blob' })
      path.style.setProperty('--c', colorOf(list[0].ghost ? -1 : list[0].gi))
      const text = svg('text', { class: 'gmap-group', 'text-anchor': 'middle' }, name)
      text.style.setProperty('--c', colorOf(list[0].ghost ? -1 : list[0].gi))
      hullLayer.append(path)
      labelLayer.append(text)
      blobs.push({ list, path, text })
      const idx = tiers ? layout.cards.findIndex((c) => c.key === name) : -1
      if (idx >= 0) {
        path.setAttribute('pointer-events', 'all')
        path.dataset.card = String(cardEls.length)
        cardEls.push({ idx, ids: new Set(list.map((nd) => nd.id)), full: String(name).replace(/^layer:/, ''), rectEl: path, text })
      }
    }
    if (tiers) {
      layout.cards.forEach((c, i) => { for (const id of c.ids) cardOfNode.set(id, i); refreshGeo(i) })
      if (!layout.redundant) {
        const top = new Set([...layout.garrows].sort((a, b) => b.weight - a.weight).slice(0, 60))
        const pairs = new Set(layout.garrows.map((ga) => `${ga.a}|${ga.b}`))
        for (const ga of layout.garrows) {
          const g = svg('g', { class: 'gmap-ge' })
          if (ga.back) g.setAttribute('data-back', '')
          if (ga.guessed) g.setAttribute('data-guess', '')
          const pathEl = svg('path', { 'stroke-width': (1.2 + Math.log2(ga.weight + 1) * 0.55).toFixed(2) })
          const tipEl = svg('polygon')
          g.append(pathEl, tipEl, svg('title', null, `${ga.fromKey} → ${ga.toKey}: ${plural(ga.weight, 'link')}${ga.back ? ' (points back up the tiers)' : ''}`))
          gEdgeLayer.append(g)
          let label = null
          if (top.has(ga)) {
            label = svg('text', { class: 'gmap-weight', 'text-anchor': 'middle' }, String(ga.weight))
            gLabelLayer.append(label)
          }
          const shift = pairs.has(`${ga.b}|${ga.a}`) ? (ga.a < ga.b ? 7 : -7) : 0
          const rec = { ga, g, label, a: new Set(layout.cards[ga.a].ids), b: new Set(layout.cards[ga.b].ids) }
          rec.place = () => {
            const sh = blobArrow(dotGeo(ga.from), dotGeo(ga.to), shift)
            pathEl.setAttribute('d', sh.path)
            tipEl.setAttribute('points', sh.tip)
            if (label) { label.setAttribute('x', sh.mid.x.toFixed(1)); label.setAttribute('y', (sh.mid.y + 4).toFixed(1)) }
          }
          rec.place()
          gArrowEls.push(rec)
        }
      }
    }
    const placeBlobs = () => {
      for (const b of blobs) {
        if (b.fixed) continue
        const pts = b.list.map((nd) => P.get(nd.id))
        const outline = hull(pts)
        const pad = Math.max(...pts.map((p) => p.r)) + 22
        b.pad = pad
        b.top = Math.min(...pts.map((p) => p.y - p.r)) - pad
        b.cx = pts.reduce((s, p) => s + p.x, 0) / pts.length
        b.path.setAttribute('stroke-width', (pad * 2).toFixed(1))
        b.path.setAttribute('d', outline.length === 1 ? `M${outline[0].x} ${outline[0].y}h0.01` : `M${outline.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}Z`)
      }
    }

    for (const rec of edgeEls) placeEdge(rec)
    for (const nd of graph.nodes) placeNode(nd.id)
    placeBlobs()

    scene = {
      graph, layout, P, byId, edgeEls, nodeEls, labelEls, adj, weightLayer, world, stage, blobs, level, f,
      cardEls, gArrowEls, tiers, groupLegend, impactLegend, impact: null, hops: new Map(), memo: new Map(),
      keep: new Set(), raf: 0, width: layout.width, height: layout.height,
    }
    scene.keep = tiers && !layout.redundant ? new Set() : pickKeep(graph, edgeEls)
    const applyView = () => {
      world.setAttribute('transform', `translate(${view.x.toFixed(1)} ${view.y.toFixed(1)}) scale(${view.k.toFixed(4)})`)
      queueLabels()
    }
    scene.applyView = applyView

    // Labels keep the same size on screen whatever the zoom, and the ones that would
    // overlap a bigger circle's name are left out until you zoom in.
    function queueLabels() {
      if (!scene || scene.raf) return
      scene.raf = requestAnimationFrame(updateLabels)
    }
    function updateLabels() {
      if (!scene) return
      scene.raf = 0
      const { k, x, y } = view
      const box = stage.getBoundingClientRect()
      const focus = state.hover ?? (scene.impact ? null : state.selected)
      const near = focus ? adj.get(focus) : null
      const hops = scene.hops
      const rank = (nd) => (nd.id === focus ? 1e6 : near && near.has(nd.id) ? 1e5 : hops.has(nd.id) ? 5e4 - hops.get(nd.id) * 100 : 0) + nd.r
      const placed = []
      for (const nd of [...graph.nodes].sort((a, b) => rank(b) - rank(a))) {
        const label = labelEls.get(nd.id)
        const p = P.get(nd.id)
        const sx = p.x * k + x
        const sy = p.y * k + y
        const forced = nd.id === focus || (near && near.has(nd.id))
        const w = Math.min(nd.label.length, 21) * 6.4 + 10
        const rx = sx - w / 2
        const ry = sy + p.r * k + 2
        const off = sx < -40 || sx > box.width + 40 || sy < -40 || sy > box.height + 40
        const dim = (focus && !forced) || (!focus && scene.impact && !hops.has(nd.id))
        const hit = placed.some((q) => rx < q.x + q.w && rx + w > q.x && ry < q.y + 15 && ry + 15 > q.y)
        const cramped = tiers && !layout.redundant && !forced && w > 100 * k * 1.3
        const show = !off && !dim && !cramped && (forced || !hit)
        label.style.display = show ? '' : 'none'
        if (!show) continue
        placed.push({ x: rx, y: ry, w })
        label.setAttribute('x', p.x.toFixed(1))
        label.setAttribute('y', (p.y + p.r + 13 / k).toFixed(1))
        label.style.fontSize = `${(11.5 / k).toFixed(2)}px`
        label.style.strokeWidth = `${(3.5 / k).toFixed(2)}px`
      }
      for (const g of gArrowEls) {
        if (g.label) {
          g.label.style.display = focus || scene.impact ? 'none' : ''
          g.label.style.fontSize = `${(11 / k).toFixed(2)}px`
          g.label.style.strokeWidth = `${(3.5 / k).toFixed(2)}px`
        }
      }
      for (const b of blobs) {
        if (b.fixed) {
          const c = b.card
          const fs = Math.max(11, Math.min(13 / k, 24))
          const room = Math.max(4, Math.floor((c.w - 22) / (fs * 0.78)))
          b.text.textContent = b.full.length > room ? b.full.slice(0, Math.max(1, room - 1)) + '…' : b.full
          b.text.setAttribute('x', (c.x + 12).toFixed(1))
          b.text.setAttribute('y', (c.y + 10 + fs * 0.85).toFixed(1))
          b.text.style.fontSize = `${fs.toFixed(2)}px`
          b.text.style.strokeWidth = `${(4 / k).toFixed(2)}px`
          continue
        }
        const sy = b.top * k + y
        const sx = b.cx * k + x
        const show = sy > -30 && sy < box.height + 30 && sx > -100 && sx < box.width + 100
        b.text.style.display = show ? '' : 'none'
        b.text.setAttribute('x', b.cx.toFixed(1))
        b.text.setAttribute('y', (b.top - 6 / k).toFixed(1))
        b.text.style.fontSize = `${(12.5 / k).toFixed(2)}px`
      }
    }
    scene.updateLabels = updateLabels

    // Moving around: the wheel zooms, dragging the background pans, dragging a circle moves it.
    const toWorld = (ev) => {
      const r = svgRoot.getBoundingClientRect()
      return { x: (ev.clientX - r.left - view.x) / view.k, y: (ev.clientY - r.top - view.y) / view.k }
    }
    svgRoot.addEventListener('wheel', (ev) => {
      ev.preventDefault()
      const r = svgRoot.getBoundingClientRect()
      const mx = ev.clientX - r.left
      const my = ev.clientY - r.top
      const next = Math.min(5, Math.max(0.05, view.k * Math.exp(-ev.deltaY * 0.0016)))
      view.x = mx - (mx - view.x) * (next / view.k)
      view.y = my - (my - view.y) * (next / view.k)
      view.k = next
      view.moved = true
      applyView()
    }, { passive: false })

    // Cards and circles can be dragged; the background pans. Arrows follow.
    const moveCard = (rec, dx, dy) => {
      for (const id of rec.ids) {
        const p = P.get(id)
        p.x += dx
        p.y += dy
        const b0 = baseNode.get(id)
        if (b0) saved.nodes.set(id, { dx: p.x - b0.x, dy: p.y - b0.y })
        placeNode(id)
        for (const e of touching.get(id)) placeEdge(e)
      }
      touchCard(rec.idx)
      placeBlobs()
      queueLabels()
    }
    const exploreCard = (rec) => {
      const layer = state.model.layers.find((l) => l.id === rec.full || l.short === rec.full)
      if (layer && !state.layerId) goTo(layer.id)
    }
    let drag = null
    svgRoot.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) return
      const node = ev.target.closest('.gmap-node')
      const box = !node && tiers ? ev.target.closest('.gmap-blob[data-card]') : null
      const card = box ? cardEls[Number(box.dataset.card)] : null
      drag = { x: ev.clientX, y: ev.clientY, vx: view.x, vy: view.y, moved: false, id: node ? node.dataset.id : null, card, key: node ? node.dataset.id : card ? `card:${card.full}` : '' }
      if (node) { const w = toWorld(ev); const p = P.get(drag.id); drag.dx = p.x - w.x; drag.dy = p.y - w.y }
      if (card) { const w = toWorld(ev); drag.lx = w.x; drag.ly = w.y }
    })
    svgRoot.addEventListener('pointermove', (ev) => {
      if (!drag) return
      const dx = ev.clientX - drag.x
      const dy = ev.clientY - drag.y
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 4) {
        drag.moved = true
        try { svgRoot.setPointerCapture(ev.pointerId) } catch { /* the pointer is already gone */ }
      }
      if (!drag.moved) return
      if (drag.id) {
        const w = toWorld(ev)
        const p = P.get(drag.id)
        p.x = w.x + drag.dx
        p.y = w.y + drag.dy
        const b0 = baseNode.get(drag.id)
        if (b0) saved.nodes.set(drag.id, { dx: p.x - b0.x, dy: p.y - b0.y })
        placeNode(drag.id)
        for (const rec of touching.get(drag.id)) placeEdge(rec)
        const home = cardOfNode.get(drag.id)
        if (home != null) touchCard(home)
        placeBlobs()
        queueLabels()
      } else if (drag.card) {
        const w = toWorld(ev)
        moveCard(drag.card, w.x - drag.lx, w.y - drag.ly)
        drag.lx = w.x
        drag.ly = w.y
      } else {
        view.x = drag.vx + dx
        view.y = drag.vy + dy
        view.moved = true
        applyView()
      }
    })
    svgRoot.addEventListener('pointerup', () => {
      if (drag && !drag.moved && !drag.card) select(drag.id) // a click: on a circle, or on empty space
      drag = null
    })
    svgRoot.addEventListener('pointercancel', () => { drag = null })
    // A double-click opens a layer's files, or a file in the editor.
    svgRoot.addEventListener('dblclick', (ev) => {
      const under = document.elementFromPoint(ev.clientX, ev.clientY) || ev.target
      const node = under.closest?.('.gmap-node')
      if (node) { explore(node.dataset.id); return }
      const box = under.closest?.('.gmap-blob[data-card]')
      if (box && tiers) exploreCard(cardEls[Number(box.dataset.card)])
    })

    // Hover, explore.
    svgRoot.addEventListener('pointerover', (ev) => {
      if (drag?.moved) return
      const node = ev.target.closest('.gmap-node')
      const id = node ? node.dataset.id : null
      if (id !== state.hover) { state.hover = id; paint() }
    })
    svgRoot.addEventListener('pointerleave', () => { if (state.hover) { state.hover = null; paint() } })
    svgRoot.addEventListener('keydown', (ev) => {
      const node = ev.target.closest('.gmap-node')
      if (!node) return
      if (ev.key === 'Enter') { ev.preventDefault(); explore(node.dataset.id) }
      else if (ev.key === ' ') { ev.preventDefault(); select(node.dataset.id) }
    })

    const ro = new ResizeObserver(() => { if (scene && !view.moved) fitView(); else queueLabels() })
    ro.observe(stage)
    scene.dispose = () => { ro.disconnect(); cancelAnimationFrame(scene.raf); for (const b of zoomParts) b.dispose?.() }
    paint()
    fitView()
  }

  function fitView() {
    if (!scene) return
    const r = scene.stage.getBoundingClientRect()
    if (r.width < 20 || r.height < 20) return
    const k = Math.min((r.width - 70) / Math.max(1, scene.width), (r.height - 20) / Math.max(1, scene.height), 1.6)
    view.k = Math.max(0.05, k)
    view.x = (r.width - scene.width * view.k) / 2
    view.y = (r.height - scene.height * view.k) / 2
    scene.applyView()
  }

  // ---------------------------------------------------------------- impact and overlays
  // The model's name for a circle: a file path, or a layer id (ghost circles carry a "layer:" prefix).
  const layerKey = (nd) => nd.id.replace(/^layer:/, '')

  // What the current selection (or, with Branch on, the changed files) reaches.
  function getImpact() {
    const m = state.model
    if (!m || !scene || !state.impact) return null
    const f = scene.f
    const sel = state.selected ? scene.byId.get(state.selected) : null
    const key = `${state.selected}|${state.impactDir}|${state.branch}|${state.git ? state.git.changed.size : -1}|${scene.level}`
    if (scene.memo.has(key)) return scene.memo.get(key)
    let out = null
    if (sel) {
      const level = sel.kind === 'layer' ? 'layer' : 'file'
      const id = level === 'layer' ? layerKey(sel) : sel.id
      const r = reach(m, [id], state.impactDir, level, f)
      out = { ...r, level, sources: [id], kind: 'selection', dir: state.impactDir }
    } else if (state.branch && state.git && state.git.changed.size) {
      if (scene.level === 'layer') {
        const starts = [...new Set([...state.git.changed].map((p) => m.files.get(p).layer))]
        out = { ...reach(m, starts, 'up', 'layer', f), level: 'layer', sources: starts, kind: 'branch', dir: 'up' }
      } else {
        const starts = [...state.git.changed]
        out = { ...reach(m, starts, 'up', 'file', f), level: 'file', sources: starts, kind: 'branch', dir: 'up' }
      }
    }
    scene.memo.set(key, out)
    return out
  }

  // How many steps from the source a circle is, if it is reached at all.
  function hopOf(nd, impact) {
    const m = state.model
    if (impact.level === 'file') {
      if (nd.kind === 'file') return impact.dist.get(nd.id)
      let best
      for (const p of m.layerById.get(layerKey(nd))?.files || []) { const d = impact.dist.get(p); if (d != null && (best == null || d < best)) best = d }
      return best
    }
    const key = nd.kind === 'layer' ? layerKey(nd) : m.files.get(nd.id)?.layer
    return impact.dist.get(key)
  }

  function cyclesFor(level) {
    const key = `cycles|${level}`
    if (!scene.memo.has(key)) scene.memo.set(key, findCycles(state.model, level, scene.f))
    return scene.memo.get(key)
  }

  // Paint the focus, the impact tiers and the overlays onto what is drawn. Cheap: no layout.
  function paint() {
    if (!scene) return
    const m = state.model
    const impact = getImpact()
    scene.impact = impact
    const focus = state.hover ?? (impact ? null : state.selected)
    const near = focus ? scene.adj.get(focus) : null

    const hops = new Map()
    if (impact) for (const nd of scene.graph.nodes) { const d = hopOf(nd, impact); if (d != null) hops.set(nd.id, d) }
    scene.hops = hops
    scene.stage.dataset.dir = impact ? impact.dir : ''

    // Arrows.
    const hot = []
    for (const rec of scene.edgeEls) {
      const e = rec.e
      const on = !!focus && (e.from === focus || e.to === focus)
      let reachEdge = false
      if (impact) {
        const a = hops.get(e.from)
        const b = hops.get(e.to)
        if (a != null && b != null) reachEdge = impact.dir === 'up' ? a === b + 1 : impact.dir === 'down' ? b === a + 1 : Math.abs(a - b) === 1
      }
      rec.g.toggleAttribute('data-off', !on && !reachEdge && !scene.keep.has(e))
      rec.g.toggleAttribute('data-hot', on)
      rec.g.toggleAttribute('data-reach', reachEdge)
      rec.g.toggleAttribute('data-dim', focus ? !on && !reachEdge : !!impact && !reachEdge)
      if (on) hot.push(rec)
    }

    // Cards and bundled arrows (tiers).
    for (const c of scene.cardEls) {
      let lit = !focus && !impact
      if (!lit) for (const id of c.ids) if (id === focus || near?.has(id) || hops.has(id)) { lit = true; break }
      c.rectEl.toggleAttribute('data-dim', !lit)
      c.text.toggleAttribute('data-dim', !lit)
    }
    for (const ga of scene.gArrowEls) {
      let on = false
      if (focus) on = ga.a.has(focus) || ga.b.has(focus)
      else if (impact) { let ha = false; let hb = false; for (const id of ga.a) if (hops.has(id)) { ha = true; break } for (const id of ga.b) if (hops.has(id)) { hb = true; break } on = ha && hb }
      ga.g.toggleAttribute('data-dim', (!!focus || !!impact) && !on)
      ga.g.toggleAttribute('data-hot', on)
    }

    // Circles and their rings.
    const git = state.git
    const level = scene.level
    const cycleSet = new Set()
    const orphans = new Set()
    if (state.issues) {
      for (const comp of cyclesFor(level)) for (const k of comp) cycleSet.add(k)
      if (level === 'file') for (const p of findUnreferenced(m, scene.f)) orphans.add(p)
    }
    let maxHeat = 0
    const heatOf = new Map()
    if (state.heat && git) {
      for (const nd of scene.graph.nodes) {
        let c = 0
        if (nd.kind === 'file') c = git.churn.get(nd.id) || 0
        else for (const p of m.layerById.get(layerKey(nd))?.files || []) c += git.churn.get(p) || 0
        heatOf.set(nd.id, c)
        maxHeat = Math.max(maxHeat, c)
      }
    }
    for (const [id, g] of scene.nodeEls) {
      const nd = scene.byId.get(id)
      const hop = hops.get(id)
      const isNear = id === focus || (near && near.has(id))
      g.toggleAttribute('data-dim', focus ? !isNear && hop == null : !!impact && hop == null)
      if (hop == null) g.removeAttribute('data-hop')
      else g.setAttribute('data-hop', String(Math.min(hop, 4)))
      g.toggleAttribute('data-selected', id === state.selected)
      g.toggleAttribute('data-focus', id === focus)
      let changed = false
      if (state.branch && git) {
        if (nd.kind === 'file') changed = git.changed.has(id)
        else for (const p of m.layerById.get(layerKey(nd))?.files || []) if (git.changed.has(p)) { changed = true; break }
      }
      g.toggleAttribute('data-changed', changed)
      const key = nd.kind === 'file' ? id : layerKey(nd)
      g.toggleAttribute('data-cycle', cycleSet.has(key))
      g.toggleAttribute('data-orphan', orphans.has(id))
      const c = heatOf.get(id) || 0
      const tier = maxHeat && c ? (c / maxHeat > 0.66 ? 3 : c / maxHeat > 0.33 ? 2 : 1) : 0
      if (tier) g.setAttribute('data-heat', String(tier))
      else g.removeAttribute('data-heat')
    }

    // The legend: tiers while something is lit, colours otherwise.
    scene.impactLegend.hidden = !impact
    scene.impactLegend.parentElement.hidden = !impact
    if (impact) {
      scene.impactLegend.replaceChildren()
      const steps = new Map()
      for (const d of impact.dist.values()) steps.set(Math.min(d, 4), (steps.get(Math.min(d, 4)) || 0) + 1)
      const add = (hopValue, text) => {
        const chip = h('span', 'gmap-chip')
        const dot = h('i', 'gmap-tier')
        dot.dataset.hop = String(hopValue)
        chip.append(dot, document.createTextNode(text))
        scene.impactLegend.append(chip)
      }
      const noun = impact.dir === 'down' ? 'depends on it' : impact.dir === 'both' ? 'connected' : 'depends on it'
      if (impact.kind === 'branch') add(0, 'changed')
      else add(0, 'selected')
      for (let d = 1; d <= 4; d++) if (steps.get(d)) add(d, `${d === 1 ? 'directly' : d === 4 ? '4+ steps away' : `${d} steps away`} (${steps.get(d)})`)
      if (!steps.size || (steps.size === 1 && steps.has(0))) scene.impactLegend.append(h('span', 'gmap-chip', `nothing ${noun}`))
    }

    scene.weightLayer.replaceChildren()
    if (hot.length && hot.length <= 30) {
      for (const rec of hot) {
        const t = svg('text', { x: rec.mid.x, y: rec.mid.y + 4, class: 'gmap-weight', 'text-anchor': 'middle' }, String(rec.e.weight))
        t.style.fontSize = `${(11 / view.k).toFixed(2)}px`
        t.style.strokeWidth = `${(3.5 / view.k).toFixed(2)}px`
        scene.weightLayer.append(t)
      }
    }
    scene.updateLabels()
  }

  function select(id) {
    state.selected = id
    paint()
    refreshInspector()
  }

  function explore(id) {
    const nd = scene?.byId.get(id)
    if (!nd) return
    if (nd.kind === 'layer') goTo(layerKey(nd))
    else openFile(id, 1)
  }

  // Select a file or layer if it is drawn, otherwise open it.
  function pickFile(path) {
    if (scene?.nodeEls.has(path)) select(path)
    else openFile(path, 1)
  }
  function pickLayer(id) {
    const key = state.layerId ? `layer:${id}` : id
    if (scene?.nodeEls.has(key)) select(key)
    else goTo(id)
  }

  // ---------------------------------------------------------------- the side panel
  function renderInspector(box) {
    while (inspParts.length) inspParts.pop().dispose?.()
    box.replaceChildren()
    const m = state.model
    if (!m || !scene) return
    const sel = state.selected
    const nd = sel ? scene.byId.get(sel) : null
    const f = scene.f
    const nameOf = (path) => stem(path)
    const rankMap = () => new Map(rankImpact(m, f).map((r) => [r.path, r]))
    const make = (name, props) => { const c = api.components.create(name, props); inspParts.push(c); return c }
    const para = (text, cls) => box.append(h('p', cls || 'gmap-hint', text))

    // A collapsible block: a title with a count, the rows inside.
    const section = (title, count, open = true) => {
      const sec = make('tk-section', { title, count, collapsible: true, open, density: 'compact' })
      box.append(sec.el)
      return sec.slot('body')
    }
    // A list of rows: [name, value, pick, tooltip, tier, bar 0..1].
    const rows = (title, entries, more, open = true) => {
      if (!entries.length) return
      const body = section(title, entries.length, open)
      const list = h('div', 'gmap-list')
      for (const [name, count, pick, tip, hopTier, bar] of entries) {
        const b = h('button', 'gmap-row')
        b.type = 'button'
        if (tip) b.title = tip
        if (hopTier != null) { const dot = h('i', 'gmap-tier'); dot.dataset.hop = String(Math.min(hopTier, 4)); b.append(dot) }
        b.append(h('span', 'gmap-row-name', name))
        if (bar != null) { const ib = make('tk-inline-bar', { value: bar.value, max: bar.max, tone: bar.tone, height: 's' }); ib.el.classList.add('gmap-row-bar'); b.append(ib.el) }
        b.append(h('span', 'gmap-row-count', count))
        b.addEventListener('click', pick)
        list.append(b)
      }
      body.append(list)
      if (more) body.append(h('p', 'gmap-hint', more))
    }
    let actionsEl = null
    const action = (icon, label, run) => {
      const b = make('tk-icon-button', { icon, label })
      b.el.addEventListener('tk-click', run)
      actionsEl.append(b.el)
    }
    const headline = (title, meta) => {
      const row = h('div', 'gmap-insp-head')
      const t = h('div', 'gmap-title', title)
      t.title = title
      actionsEl = h('div', 'gmap-insp-actions')
      row.append(t, actionsEl)
      box.append(row, h('div', 'gmap-meta', meta))
    }

    // The blast radius of the selected circle, or of the whole branch.
    const blast = (impact, subject) => {
      const total = impact.level === 'file' ? m.files.size : m.layers.length
      const count = impact.dist.size - impact.sources.length
      const pct = total ? count / total : 0
      const unit = impact.level === 'file' ? 'file' : 'layer'
      const v = verdict(pct)
      const tone = v === 'wide' ? 'danger' : v === 'moderate' ? 'warn' : 'ok'
      const card = make('tk-card', { title: impact.kind === 'branch' ? 'Branch reach' : 'Blast radius', tone: v === 'wide' ? 'danger' : v === 'moderate' ? 'warn' : 'default', padding: 's' })
      if (impact.dir !== 'down') card.slot('actions').append(make('tk-status-pill', { label: v, tone, size: 's' }).el)
      if (impact.kind === 'selection') {
        const copy = make('tk-icon-button', { icon: ICON.copy, label: 'Copy report', title: 'Copy this blast radius as text, for a pull request or a message' })
        copy.el.addEventListener('tk-click', async () => {
          try {
            await navigator.clipboard.writeText(impactReport(m, impact.sources[0], impact.dir).message)
            api.notifications.info('Blast radius report copied')
          } catch {
            api.notifications.info('Could not copy the report')
          }
        })
        card.slot('actions').append(copy.el)
      }
      const body = card.slot('body')
      if (impact.kind === 'selection') {
        const seg = make('tk-segmented', {
          options: [
            { value: 'up', label: 'Affects', title: 'What depends on this: what a change here could break' },
            { value: 'down', label: 'Uses', title: 'What this depends on' },
            { value: 'both', label: 'Both', title: 'Both directions' },
          ],
          value: state.impactDir,
          size: 's',
          label: 'Direction',
          onChange: (value) => { state.impactDir = value; paint(); refreshInspector() },
        })
        body.append(seg.el)
      }
      const verb = impact.dir === 'down' ? 'depends on' : impact.dir === 'both' ? 'is connected to' : impact.kind === 'branch' ? 'are reached by changes to' : 'is affected by a change here'
      let sentence
      if (!count) sentence = impact.dir === 'down' ? 'Nothing else in the code is used by this.' : `Nothing else in the code depends on ${subject}. A change here stays contained.`
      else if (impact.kind === 'branch') sentence = `Your ${plural(impact.sources.length, unit)} changed on this branch reach ${count} more of ${total} (${pctText(pct)}).`
      else if (impact.dir === 'down') sentence = `This depends on ${plural(count, unit)} of ${total} (${pctText(pct)}), directly or through others.`
      else if (impact.dir === 'both') sentence = `This is tied to ${plural(count, unit)} of ${total} (${pctText(pct)}).`
      else sentence = `${plural(count, unit)} of ${total} (${pctText(pct)}) ${verb}, directly or through others.`
      body.append(h('p', 'gmap-card-text', sentence))
      if (count) {
        body.append(make('tk-inline-bar', { value: count, max: total, tone: tone === 'ok' ? 'accent' : tone, height: 'm' }).el)
        const steps = new Map()
        for (const [, d] of impact.dist) if (d > 0) steps.set(d, (steps.get(d) || 0) + 1)
        body.append(h('p', 'gmap-hint', [...steps].sort((a, b) => a[0] - b[0]).map(([d, c]) => `${c} ${d === 1 ? 'directly' : `at ${d} steps`}`).join(' · ')))
      }
      box.append(card.el)
      if (!count) return
      const entries = [...impact.dist].filter(([, d]) => d > 0).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
      const title = impact.dir === 'down' ? 'Depends on' : 'Affected'
      if (impact.level === 'file') {
        const byLayer = new Map()
        for (const [p] of entries) { const l = m.files.get(p).layer; byLayer.set(l, (byLayer.get(l) || 0) + 1) }
        const where = section('Where it lands', byLayer.size, true)
        const chips = h('div', 'gmap-chips')
        for (const [l, c] of [...byLayer].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
          const chip = make('tk-chip', { label: `${m.layerById.get(l).short} ${c}`, clickable: true, title: `Look inside ${l}` })
          chip.el.addEventListener('tk-click', () => goTo(l))
          chips.append(chip.el)
        }
        where.append(chips)
        rows(title, entries.slice(0, 14).map(([p, d]) => [nameOf(p), `${d}`, () => pickFile(p), p, d]), entries.length > 14 ? `${entries.length - 14} more not listed.` : '', false)
      } else {
        rows(title, entries.slice(0, 14).map(([l, d]) => [m.layerById.get(l).short, `${d}`, () => pickLayer(l), l, d]), '', true)
      }
    }

    // ---- nothing selected
    if (!nd) {
      const impact = scene.impact
      if (state.branch) {
        const git = state.git
        if (state.gitBusy) para('Reading git…')
        else if (state.gitError) para(state.gitError)
        else if (git) {
          const where = git.base ? `${git.branch} compared with ${git.base}` : `${git.branch} (no base branch found; showing uncommitted changes only)`
          para(`${where}. ${plural(git.changed.size, 'changed file')} in this graph${git.changedOutside ? `, ${git.changedOutside} more outside it` : ''}.`)
          if (impact && impact.kind === 'branch') blast(impact, 'your changes')
          else if (!git.changed.size) para('Nothing in the graph has changed on this branch yet. Set "Compare with" in the plugin settings to pick another base branch.')
          const rm = rankMap()
          rows('Changed, biggest reach first', [...git.changed].map((p) => [p, rm.get(p)?.count || 0]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([p, c]) => [nameOf(p), c ? `${c}` : '', () => pickFile(p), p]))
        }
      }
      if (state.heat) {
        const git = state.git
        if (state.gitBusy) para('Reading git history…')
        else if (state.gitError) para(state.gitError)
        else if (git) {
          const rm = rankMap()
          const list = [...git.churn].map(([p, c]) => ({ p, c, reach: rm.get(p)?.count || 0 }))
          rows('Often changed and widely used', list.filter((x) => x.reach > 0).sort((a, b) => b.c * (1 + b.reach) - a.c * (1 + a.reach)).slice(0, 8).map((x) => [nameOf(x.p), `${x.c}×`, () => pickFile(x.p), `${x.p}: ${x.c} commits, reaches ${x.reach} files`]))
          rows('Changed most in 6 months', list.sort((a, b) => b.c - a.c).slice(0, 8).map((x) => [nameOf(x.p), `${x.c}×`, () => pickFile(x.p), x.p]), '', false)
        }
      }
      const rank = rankImpact(m, f)
      const top = rank.length ? Math.max(0.01, rank[0].pct) : 1
      rows('Riskiest shared code', rank.slice(0, 8).map((r) => [nameOf(r.path), pctText(r.pct), () => pickFile(r.path), `${r.path}: ${r.count} files depend on it (${r.direct} directly)`, null, { value: r.pct, max: top, tone: r.pct >= 0.25 ? 'danger' : r.pct >= 0.08 ? 'warn' : 'muted' }]), rank.length ? 'The share of the project that depends on each file.' : '')
      const cycles = findCycles(m, 'file', f)
      if (cycles.length) {
        rows('Circular dependencies', cycles.slice(0, 5).map((c) => [`${plural(c.length, 'file')} that depend on each other`, '', () => { const first = c.find((p) => scene.nodeEls.has(p)) || c[0]; pickFile(first) }, c.slice(0, 6).join('\n')]), cycles.length > 5 ? `${cycles.length - 5} more groups.` : '', false)
      }
      if (state.issues) {
        const un = findUnreferenced(m, f)
        rows('Nothing refers to these', un.slice(0, 8).map((p) => [nameOf(p), '', () => pickFile(p), p]), `${un.length} files. Entry points and files a framework calls (controllers, pages) show up here too, so treat it as a lead, not a verdict.`, false)
      }
      if (!impact && state.mode !== 'files' && !state.layerId) {
        const loops = m.mutual.length
        if (loops) para(`${plural(loops, 'pair')} of layers use each other. The strongest: ${m.mutual.slice(0, 3).map(([a, b]) => `${a} ↔ ${b}`).join(', ')}.`)
      }
      const tipsBody = section('How to use', null, false)
      const tips = h('div', 'gmap-tips')
      for (const [key, text] of [
        ['Hover', 'See what a circle uses and what uses it.'],
        ['Click', 'Light up everything a change to it could reach.'],
        ['Double-click', state.layerId ? 'Open the file.' : 'Look inside a layer, or open a file.'],
        ['Drag', 'Move a circle or a group. Drag the background to pan, scroll to zoom.'],
      ]) {
        const row = h('div', 'gmap-tip')
        row.append(h('kbd', null, key), h('span', null, text))
        tips.append(row)
      }
      tipsBody.append(tips, h('p', 'gmap-hint', 'Bigger circles hold more code.'))
      return
    }

    // ---- something selected
    const impact = scene.impact
    if (nd.kind === 'layer') {
      const layerId = layerKey(nd)
      const layer = m.layerById.get(layerId)
      headline(nd.full, `${plural(layer.files.length, 'file')} · ${plural(layer.symbols, 'symbol')}`)
      action(ICON.open, 'Look inside', () => goTo(layerId))
      if (impact) blast(impact, layer.short)
      rows('Uses', [...layer.out].sort((a, b) => b[1] - a[1]).map(([id, c]) => [m.layerById.get(id).short, String(c), () => pickLayer(id)]), '', !impact)
      rows('Used by', [...layer.in].sort((a, b) => b[1] - a[1]).map(([id, c]) => [m.layerById.get(id).short, String(c), () => pickLayer(id)]), '', !impact)
      return
    }

    const info = m.files.get(nd.id)
    const extras = [plural(info.symbols.length, 'symbol'), m.layerById.get(info.layer).short]
    if (info.namespace) extras.push(info.namespace)
    if (state.git && state.git.churn.has(info.path)) extras.push(`changed in ${plural(state.git.churn.get(info.path), 'commit')} lately`)
    if (state.git && state.git.changed.has(info.path)) extras.push('changed on this branch')
    headline(nd.full, extras.join(' · '))
    action(ICON.open, 'Open file', () => openFile(info.path, 1))
    if (impact) blast(impact, stem(info.path))
    const usesRows = (map) => [...map].map(([p, pr]) => [p, pairWeight(pr, f), pr]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 12)
    rows('Uses', usesRows(m.fOut.get(info.path) || new Map()).map(([p, w, pr]) => [nameOf(p), String(w), () => pickFile(p), `${p} (${Object.keys(pr.kinds).join(', ')})`]), '', !impact)
    rows('Used by', usesRows(m.fIn.get(info.path) || new Map()).map(([p, w, pr]) => [nameOf(p), String(w), () => pickFile(p), `${p} (${Object.keys(pr.kinds).join(', ')})`]), '', !impact)
    rows('Symbols', info.symbols.slice(0, 150).map((sy) => [sy.label, `L${sy.line}`, () => openFile(info.path, sy.line)]), info.symbols.length > 150 ? `${info.symbols.length - 150} more not shown.` : '', false)
  }

  function searchResults(m) {
    const needle = state.query.toLowerCase()
    const results = h('div', 'gmap-results')
    const hits = []
    for (const info of m.files.values()) {
      if (info.path.toLowerCase().includes(needle)) hits.push({ path: info.path, line: 1, label: baseName(info.path), kind: 'file' })
      for (const s of info.symbols) {
        if (s.label.toLowerCase().includes(needle)) hits.push({ path: info.path, line: s.line, label: s.label, kind: s.kind })
      }
      if (hits.length > 400) break
    }
    results.append(h('div', 'gmap-label-s', hits.length ? `${Math.min(hits.length, 80)} of ${hits.length}${hits.length > 400 ? '+' : ''} matches` : 'No matches'))
    for (const hit of hits.slice(0, 80)) {
      const b = h('button', 'gmap-hit')
      b.type = 'button'
      b.title = `${hit.path}:${hit.line}`
      b.append(h('span', 'gmap-hit-name', hit.label))
      if (hit.kind) b.append(h('span', 'gmap-badge', hit.kind))
      b.append(h('span', 'gmap-hit-where', `${hit.path}${hit.kind === 'file' ? '' : ':' + hit.line}`))
      b.addEventListener('click', () => openFile(hit.path, hit.line))
      results.append(b)
    }
    return results
  }

  // ---------------------------------------------------------------- keeping it current
  disposers.push(
    api.workspace.onDidChangeFiles((paths) => {
      if (!paths.some((p) => norm(p).endsWith('/graph.json') && norm(p).includes('graphify-out'))) return
      if (!ctx.visible) { state.stale = true; return }
      clearTimeout(timer)
      timer = setTimeout(load, 800)
    }),
    api.workspace.onDidChangeRoot(() => { state.model = null; state.git = null; state.loaded = false; state.layerId = null; state.selected = null; load() }),
    ctx.onDidChangeVisibility((visible) => { if (visible && (state.stale || !state.loaded)) load() }),
    api.settings.onDidChange((key) => {
      if (key === 'graphPath') load()
      if (key === 'baseBranch') { state.git = null; if (state.branch || state.heat) loadGit() }
    }),
  )

  render()
  load()

  // What `code_map_view` drives.
  const ctl = {
    async drive(input) {
      const m = state.model
      if (!m) return 'The panel has no graph loaded.'
      if (input.mode) { state.mode = input.mode; state.layerId = null; modeSeg.update({ value: state.mode }) }
      if (input.display !== undefined) { opts.hidden = !input.display; optsBtn.update({ pressed: !!input.display }) }
      if (input.zoom && scene) { const r = scene.stage.getBoundingClientRect(); const k2 = Math.min(5, Math.max(0.05, view.k * input.zoom)); const fx = input.at?.[0] ?? 0.5; const fy = input.at?.[1] ?? 0.5; view.x = r.width * fx - (r.width * fx - view.x) * (k2 / view.k); view.y = r.height * fy - (r.height * fy - view.y) * (k2 / view.k); view.k = k2; view.moved = true; scene.applyView() }
      if (input.reset) { state.offsets.delete(sigOf()); view.moved = false }
      if (input.group) { state.group = input.group; groupSeg.update({ value: state.group }) }
      if (input.direction) state.impactDir = input.direction
      if (input.overlay) {
        const key = input.overlay === 'heat' ? 'heat' : input.overlay
        state[key] = input.on !== false
        if ((key === 'branch' || key === 'heat') && state[key]) await loadGit()
      }
      for (const sync of toggleEls) sync()
      if (input.mode || input.group || input.reset || input.overlay === 'guessed') { view.moved = false; renderMain() }
      if (input.probe === 'dblclick') {
        const first = scene && [...scene.nodeEls.values()][0]
        if (!first) return 'nothing drawn'
        const before = `${state.layerId || 'all'}`
        first.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX: first.getBoundingClientRect().x + 4, clientY: first.getBoundingClientRect().y + 4 }))
        return `double-click sent: view ${before} -> ${state.layerId || 'all'}${state.layerId ? '' : ' (opened a file instead, or nothing)'}`
      }
      if (input.probe === 'drag') {
        const first = scene && [...scene.nodeEls.values()][0]
        const svgEl = scene && scene.stage.querySelector('svg')
        if (!first || !svgEl) return 'nothing drawn'
        const r = first.getBoundingClientRect()
        const at = (type, dx) => svgEl.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, clientX: r.x + r.width / 2 + dx, clientY: r.y + r.height / 2 + dx * 0.4 }))
        first.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 0, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }))
        for (const dx of [10, 60, 140, 220]) at('pointermove', dx)
        at('pointerup', 220)
        return 'dragged the first circle 220px right'
      }
      if (input.select !== undefined) {
        const want = norm(input.select)
        state.selected = null
        if (want && want !== 'none') {
          const files = [...m.files.keys()]
          const hit = m.files.has(want) ? want : files.find((p) => p.endsWith(`/${want}`) || baseName(p) === want) || (m.layerById.has(want) ? want : null)
          if (!hit) return `"${input.select}" is not in the graph.`
          if (m.layerById.has(hit) && state.mode === 'files' && !state.layerId) state.mode = 'layers'
          if (!scene || !scene.nodeEls.has(hit)) { modeSeg.update({ value: state.mode }); renderMain() }
          state.selected = scene && scene.nodeEls.has(hit) ? hit : null
          if (!state.selected) return `"${hit}" is in the graph but not drawn (only the most connected files are).`
        }
      }
      paint()
      refreshInspector()
      const impact = scene && scene.impact
      const parts = [`mode ${state.mode}${state.mode === 'files' ? `, clustered by ${state.group}` : ''}`, `selected ${state.selected || 'nothing'}`]
      parts.push(`overlays: ${['impact', 'branch', 'heat', 'issues', 'guessed'].filter((k) => state[k]).join(', ') || 'none'}`)
      if (impact) parts.push(`impact (${impact.dir}): ${impact.dist.size - impact.sources.length} reached, ${impact.max} steps deep`)
      if (state.git) parts.push(`git: ${state.git.branch} vs ${state.git.base || 'no base'}, ${state.git.changed.size} changed files in the graph`)
      if (state.gitError) parts.push(`git error: ${state.gitError}`)
      return parts.join('; ')
    },
  }
  controller = ctl

  return () => {
    if (controller === ctl) controller = null
    alive = false
    clearTimeout(timer)
    scene?.dispose?.()
    while (inspParts.length) inspParts.pop().dispose?.()
    for (const d of disposers) d?.dispose?.()
    for (const sync of toggleHandles) sync.dispose?.()
    for (const part of [detail, modeSeg, groupSeg, backBtn, optsBtn, reload, build]) part.dispose?.()
    shell.dispose?.()
    shell.el.remove()
  }
}

const CSS = `
.gmap { flex: 1; min-height: 0; display: flex; flex-direction: column; container-type: size; color: var(--tk-text); font-size: 13px; }
.gmap [hidden], .gmap-top [hidden] { display: none !important; }
.gmap-top { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 6px 8px; }
.gmap-crumbs { flex: 1 1 120px; min-width: 0; display: flex; align-items: center; gap: 4px; }
.gmap-name { font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gmap-stats { color: var(--tk-text-muted); font-size: 12px; white-space: nowrap; }
.gmap-stats::before { content: "·"; margin-right: 6px; }
.gmap-stats:empty { display: none; }
.gmap-searchbox { flex: 1 1 110px; max-width: 220px; min-width: 90px; display: flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--tk-border); background: var(--tk-surface-2); color: var(--tk-text-muted); transition: border-color 0.15s; }
.gmap-searchbox:focus-within { border-color: var(--tk-accent); color: var(--tk-text); }
.gmap-ico { width: 14px; height: 14px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.gmap-search { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--tk-text); font: inherit; padding: 0; }
.gmap-search::placeholder { color: var(--tk-text-muted); }
.gmap-search::-webkit-search-cancel-button { display: none; }
.gmap-tools { display: flex; align-items: center; gap: 2px; }
.gmap-opts { display: flex; flex-direction: column; gap: 8px; padding: 8px 12px 10px; border-bottom: 1px solid var(--tk-border); background: var(--tk-surface-2); }
.gmap-optrow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; }
.gmap-optlabel { flex: 0 0 76px; color: var(--tk-text-muted); font-size: 12px; }
.gmap-kindchips { display: flex; flex-wrap: wrap; gap: 4px; flex: 1 1 200px; }
.gmap-notice { padding: 6px 12px; font-size: 12px; color: var(--tk-text-muted); border-bottom: 1px solid var(--tk-border); overflow-wrap: anywhere; }
.gmap-notice[data-tone="warn"] { color: var(--tk-warn); }
.gmap-main { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.gmap-stagewrap { flex: 1 1 62%; min-height: 0; display: flex; flex-direction: column; }
.gmap-stage { flex: 1; min-height: 0; position: relative; overflow: hidden;
  background: radial-gradient(ellipse at 50% 30%, color-mix(in srgb, var(--tk-accent) 6%, transparent), transparent 70%); }
.gmap-svg { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; touch-action: none; user-select: none; }
.gmap-svg:active { cursor: grabbing; }
.gmap-rail, .gmap-zoom { position: absolute; z-index: 3; display: flex; flex-direction: column; gap: 1px; padding: 3px; border-radius: 10px; border: 1px solid var(--tk-border); background: color-mix(in srgb, var(--tk-surface) 90%, transparent); }
.gmap-rail { left: 10px; top: 10px; }
.gmap-zoom { right: 10px; bottom: 10px; }
.gmap-float { position: absolute; z-index: 3; left: 10px; bottom: 10px; right: 56px; display: flex; flex-direction: column-reverse; align-items: flex-start; gap: 6px; pointer-events: none; }
.gmap-float > * { pointer-events: auto; }
.gmap-legend, .gmap-caption { display: flex; align-items: center; gap: 8px; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--tk-border); background: color-mix(in srgb, var(--tk-surface) 90%, transparent); font-size: 12px; color: var(--tk-text-muted); }
.gmap-legend-row { display: flex; flex-wrap: wrap; gap: 2px 12px; }
.gmap-chip { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.gmap-chip i { width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
.gmap-inspector { flex: 0 1 38%; min-height: 0; overflow: auto; padding: 8px 10px 12px; border-top: 1px solid var(--tk-border); display: flex; flex-direction: column; gap: 8px; }
@container (min-width: 640px) {
  .gmap-main { flex-direction: row; }
  .gmap-inspector { flex: 0 0 300px; border-top: 0; border-left: 1px solid var(--tk-border); }
}
@container (max-height: 260px) { .gmap-inspector { display: none; } }
.gmap-empty { flex: 1; display: grid; place-items: center; padding: 16px; }
.gmap-inspector > * { flex: none; }
.gmap-inspector [data-tk-part~="component.tk-card"] { height: auto; min-height: max-content; overflow: visible; }
.gmap-inspector [data-tk-part~="component.tk-card.body"] { overflow: visible; min-height: max-content; }
.gmap-insp-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.gmap-insp-actions { display: flex; flex: none; }
.gmap-title { font-size: 14px; font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gmap-meta { color: var(--tk-text-muted); font-size: 12px; overflow-wrap: anywhere; margin-top: -4px; }
.gmap-hint { margin: 4px 0 0; color: var(--tk-text-muted); font-size: 12px; line-height: 1.45; overflow-wrap: anywhere; }
.gmap-card-text { margin: 0; line-height: 1.4; overflow-wrap: anywhere; }
.gmap-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.gmap-list { display: flex; flex-direction: column; }
.gmap-row { display: flex; align-items: center; gap: 8px; width: 100%; padding: 4px 6px; background: none; border: 0; border-radius: 6px; color: var(--tk-text); font: inherit; text-align: left; cursor: pointer; min-width: 0; }
.gmap-row:hover { background: var(--tk-surface-2); }
.gmap-row-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gmap-row-bar { flex: 0 0 56px; }
.gmap-row-count { color: var(--tk-text-muted); font-size: 12px; font-variant-numeric: tabular-nums; flex: none; min-width: 28px; text-align: right; }
.gmap-tips { display: flex; flex-direction: column; gap: 6px; }
.gmap-tip { display: grid; grid-template-columns: 84px 1fr; align-items: baseline; gap: 8px; font-size: 12px; line-height: 1.4; }
.gmap-tip kbd { justify-self: start; padding: 0 7px; border-radius: 5px; border: 1px solid var(--tk-border); background: var(--tk-surface-2); color: var(--tk-text); font: inherit; font-size: 11px; }
.gmap-tip span { color: var(--tk-text-muted); }
.gmap-tier { flex: none; width: 9px; height: 9px; border-radius: 50%; background: var(--tk-text-muted); }
.gmap-tier[data-hop="0"] { background: var(--tk-accent); box-shadow: 0 0 6px var(--tk-accent); }
.gmap-tier[data-hop="1"] { background: var(--tk-danger); }
.gmap-tier[data-hop="2"] { background: var(--tk-warn); }
.gmap-tier[data-hop="3"] { background: color-mix(in srgb, var(--tk-warn) 60%, var(--tk-text-muted)); }
.gmap-tier[data-hop="4"] { background: color-mix(in srgb, var(--tk-warn) 30%, var(--tk-text-muted)); }
.gmap-stage[data-dir="down"] .gmap-tier[data-hop="1"] { background: var(--tk-accent); }
.gmap-e[data-kind="inherits"] { color: var(--tk-chart-5, var(--tk-accent)); }
.gmap-e[data-kind="implements"] { color: var(--tk-chart-6, var(--tk-accent)); }
.gmap-e[data-kind="calls"], .gmap-e[data-kind="indirect_call"] { color: var(--tk-chart-2, var(--tk-accent)); }
.gmap-e[data-kind="dispatches_to"] { color: var(--tk-chart-4, var(--tk-accent)); }

.gmap-blob { fill: var(--c); stroke: var(--c); stroke-linejoin: round; stroke-linecap: round; opacity: 0.17; }
.gmap-group { fill: var(--c); font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; opacity: 0.9; paint-order: stroke; stroke: var(--tk-surface); stroke-width: 4px; stroke-linejoin: round; }
.gmap-blob[data-card] { cursor: grab; }
.gmap-blob[data-dim] { opacity: 0.05; }
.gmap-group[data-dim] { opacity: 0.2; }
.gmap-ge { color: var(--tk-text-muted); opacity: 0.55; }
.gmap-ge path { fill: none; stroke: currentColor; stroke-linecap: round; }
.gmap-ge polygon { fill: currentColor; stroke: none; }
.gmap-ge[data-back] { color: var(--tk-warn); opacity: 0.8; }
.gmap-ge[data-back] path, .gmap-e[data-back] path { stroke-dasharray: 6 4; }
.gmap-e[data-back] { color: var(--tk-warn); }
.gmap-ge[data-guess] path { stroke-dasharray: 3 4; }
.gmap-ge[data-hot] { color: var(--tk-accent); opacity: 1; }
.gmap-stage[data-dir="up"] .gmap-ge[data-hot] { color: var(--tk-danger); }
.gmap-ge[data-dim] { opacity: 0.08; }
.gmap-e { color: var(--tk-text-muted); opacity: 0.34; }
.gmap-e path { fill: none; stroke: currentColor; stroke-linecap: round; }
.gmap-e polygon { fill: currentColor; stroke: none; }
.gmap-e[data-kind="inherits"], .gmap-e[data-kind="implements"] { opacity: 0.6; }
.gmap-e[data-guess] path { stroke-dasharray: 5 4; }
.gmap-e[data-reach] { color: var(--tk-danger); opacity: 0.95; }
.gmap-stage[data-dir="down"] .gmap-e[data-reach] { color: var(--tk-accent); }
.gmap-e[data-hot] { color: var(--tk-accent); opacity: 1; }
.gmap-e[data-hot] path { stroke-width: 2.4px; }
.gmap-e[data-dim] { opacity: 0.05; }
.gmap-e[data-off] { display: none; }
.gmap-node { cursor: pointer; outline: none; }
.gmap-dot { fill: color-mix(in srgb, var(--c) 72%, var(--tk-surface)); stroke: var(--c); stroke-width: 1.5; transition: filter 0.15s;
  filter: drop-shadow(0 0 6px color-mix(in srgb, var(--c) 55%, transparent)); }
.gmap-node[data-ghost] .gmap-dot { fill: transparent; stroke-dasharray: 4 3; filter: none; }
.gmap-node:hover .gmap-dot, .gmap-node:focus-visible .gmap-dot, .gmap-node[data-focus] .gmap-dot { stroke-width: 3; filter: drop-shadow(0 0 12px var(--c)); }
.gmap-node[data-selected] .gmap-dot { stroke: var(--tk-text); stroke-width: 3; filter: drop-shadow(0 0 14px var(--c)); }
.gmap-node[data-dim] { opacity: 0.16; }
.gmap-node[data-hop="0"] .gmap-dot { fill: var(--tk-accent); stroke: var(--tk-text); stroke-width: 3; filter: drop-shadow(0 0 14px var(--tk-accent)); }
.gmap-node[data-hop="1"] .gmap-dot { fill: color-mix(in srgb, var(--tk-danger) 85%, var(--tk-surface)); stroke: var(--tk-danger); filter: drop-shadow(0 0 10px var(--tk-danger)); }
.gmap-node[data-hop="2"] .gmap-dot { fill: color-mix(in srgb, var(--tk-warn) 80%, var(--tk-surface)); stroke: var(--tk-warn); filter: drop-shadow(0 0 8px var(--tk-warn)); }
.gmap-node[data-hop="3"] .gmap-dot { fill: color-mix(in srgb, var(--tk-warn) 50%, var(--tk-surface)); stroke: color-mix(in srgb, var(--tk-warn) 70%, var(--tk-text-muted)); filter: none; }
.gmap-node[data-hop="4"] .gmap-dot { fill: color-mix(in srgb, var(--tk-warn) 25%, var(--tk-surface)); stroke: color-mix(in srgb, var(--tk-warn) 40%, var(--tk-text-muted)); filter: none; }
.gmap-stage[data-dir="down"] .gmap-node[data-hop="1"] .gmap-dot { fill: color-mix(in srgb, var(--tk-accent) 80%, var(--tk-surface)); stroke: var(--tk-accent); filter: drop-shadow(0 0 10px var(--tk-accent)); }
.gmap-stage[data-dir="down"] .gmap-node[data-hop="2"] .gmap-dot { fill: color-mix(in srgb, var(--tk-accent) 55%, var(--tk-surface)); stroke: var(--tk-accent); filter: none; }
.gmap-stage[data-dir="down"] .gmap-node[data-hop="3"] .gmap-dot, .gmap-stage[data-dir="down"] .gmap-node[data-hop="4"] .gmap-dot { fill: color-mix(in srgb, var(--tk-accent) 30%, var(--tk-surface)); stroke: color-mix(in srgb, var(--tk-accent) 60%, var(--tk-text-muted)); filter: none; }
.gmap-ring-ch, .gmap-ring-cy { fill: none; display: none; pointer-events: none; }
.gmap-node[data-changed] .gmap-ring-ch { display: block; stroke: var(--tk-ok); stroke-width: 3; filter: drop-shadow(0 0 6px var(--tk-ok)); }
.gmap-node[data-cycle] .gmap-ring-cy { display: block; stroke: var(--tk-warn); stroke-width: 2; stroke-dasharray: 5 4; }
.gmap-node[data-orphan] .gmap-dot { stroke-dasharray: 2 3; opacity: 0.6; }
.gmap-node[data-heat="1"] .gmap-dot { filter: drop-shadow(0 0 7px var(--tk-warn)); }
.gmap-node[data-heat="2"] .gmap-dot { filter: drop-shadow(0 0 11px var(--tk-warn)) drop-shadow(0 0 4px var(--tk-warn)); stroke: var(--tk-warn); }
.gmap-node[data-heat="3"] .gmap-dot { filter: drop-shadow(0 0 16px var(--tk-danger)) drop-shadow(0 0 6px var(--tk-danger)); stroke: var(--tk-danger); stroke-width: 3; }
.gmap-label { fill: var(--tk-text); paint-order: stroke; stroke: var(--tk-surface); stroke-linejoin: round; font-weight: 500; }
.gmap-label[data-ghost] { fill: var(--tk-text-muted); font-style: italic; }
.gmap-weight { fill: var(--tk-text); font-weight: 700; paint-order: stroke; stroke: var(--tk-surface); stroke-linejoin: round; }

.gmap-results { flex: 1; min-height: 0; overflow: auto; padding: 10px 14px; display: flex; flex-direction: column; }
.gmap-hit { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; width: 100%; padding: 4px 6px; background: none; border: 0; border-radius: 4px; color: var(--tk-text); font: inherit; text-align: left; cursor: pointer; min-width: 0; }
.gmap-hit:hover { background: var(--tk-surface-2); }
.gmap-hit-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gmap-hit-where { flex: 1 0 100%; color: var(--tk-text-muted); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gmap-badge { color: var(--tk-text-muted); font-size: 11px; border: 1px solid var(--tk-border); border-radius: 4px; padding: 0 4px; flex: none; }
`
