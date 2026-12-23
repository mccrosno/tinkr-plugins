// Voxel Valley: the inventory screen (Survival). Your hotbar and bag as a grid of slots, a crafting
// grid (2x2 in your hands, 3x3 at a crafting table) and a recipe book.
//
// Mouse: left click picks up or puts down a whole stack (or swaps), right click splits a stack in half
// or puts down one, Shift+click sends a stack between hotbar and bag (or out of the crafting grid).
// Click outside the window to drop what you're holding. 1–9 over a slot swaps it with that hotbar slot.
//
// The same screen opens a chest or a furnace (showContainer): its slots take the crafting grid's place
// and work the same way, with Shift+click moving things between it and your bag.
import { BLOCKS, AIR } from './world.js'
import { HOTBAR_SLOTS, BAG_SLOTS, stackOf, toolOf } from './survival.js'
import { RECIPES, matchRecipe, recipeSize, layout, recipeGroups, searchRecipes, isKnown } from './recipes.js'
import { F_IN, F_FUEL, F_OUT, accepts, isFuel, smeltOf, furnaceLevels, S_IN, CUTS, sawCut, sawProcess, isFurnace, isStation, tickStation } from './containers.js'
import { STATIONS, stationProgress } from './stations.js'
import { displayName, masterwork } from './itemextra.js'

const el = (tag, cls, text) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text != null) e.textContent = text
  return e
}
const empty = () => ({ id: AIR, count: 0, wear: 0 })
const isEmpty = (s) => !s || !s.count || s.id === AIR

export class Inventory {
  /**
   * @param {HTMLElement} root the game's root element
   * @param {{ survival: any, icon(canvas: HTMLCanvasElement, id: number): void, dropAtFeet(id: number, n: number, wear: number, extra?: object): void,
   *   crafted(id: number): void, sound(kind: string, mat?: string): void, changed(): void, slot(): number }} host
   */
  constructor(root, host) {
    this.host = host
    this.open = false
    this.size = 2
    this.grid = []
    this.container = null
    this.cursor = null
    this.book = false
    this.hover = null
    this.el = el('div', 'vv-inv')
    this.el.hidden = true
    this.card = el('div', 'vv-invcard')
    this.bookEl = el('div', 'vv-book')
    this.cursorEl = el('div', 'vv-icursor')
    this.cursorEl.append(el('canvas'), el('em'))
    this.cursorEl.firstChild.width = this.cursorEl.firstChild.height = 32
    this.el.append(this.bookEl, this.card, this.cursorEl)
    root.append(this.el)
    // the window or the panel changed size: the book may or may not fit beside the card now
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.fit()).observe(this.el)
    this.el.addEventListener('contextmenu', (e) => e.preventDefault())
    this.el.addEventListener('mousemove', (e) => this.follow(e))
    this.el.addEventListener('mousedown', (e) => {
      // a click on the dark space around the window throws what you're holding
      if (e.target !== this.el) return
      e.preventDefault()
      if (!this.cursor) return
      const n = e.button === 2 ? 1 : this.cursor.count
      this.host.dropAtFeet(this.cursor.id, n, this.cursor.wear, this.cursor.extra)
      this.cursor.count -= n
      if (!this.cursor.count) this.cursor = null
      this.render()
    })
  }

  get bag() {
    return this.host.survival.bag
  }

  show(size) {
    this.size = size
    this.grid = Array.from({ length: size * size }, empty)
    this.container = null
    this.cursor = null
    // at a crafting table the recipe book can also draw on the chests close by
    this.nearby = size === 3 && this.host.nearbyChests ? this.host.nearbyChests() : []
    this.open = true
    this.el.hidden = false
    this.render()
  }

  /** Opens a chest or furnace. Its slots are changed in place, so there's nothing to hand back but the cursor. */
  showContainer(c) {
    this.hide()
    this.size = 0
    this.grid = []
    this.container = c
    this.cursor = null
    this.open = true
    this.el.hidden = false
    this.render()
  }

  /** Closing hands back whatever's in the crafting grid and in your hand (or drops it if there's no room). */
  hide() {
    if (!this.open) return
    for (const s of [...this.grid, this.cursor]) if (!isEmpty(s)) this.giveBack(s)
    this.grid = []
    this.cursor = null
    this.container = null
    this.open = false
    this.el.hidden = true
    this.host.changed()
  }

  /** Whether anything is out of the bag and not yet put anywhere: on the cursor or in the crafting grid. */
  get holding() {
    return this.open && [...this.grid, this.cursor].some((s) => !isEmpty(s))
  }

  /** The open container's slots (or null). */
  get box() {
    return this.container ? this.container.slots : null
  }

  /** Whether `id` may be put into slot `i` of `arr` (a furnace's output only gives, its fuel slot only takes fuel). */
  allowed(arr, i, id) {
    return arr !== this.box || accepts(this.container, i, id)
  }

  /** The furnace ran for a frame: its bars move, and the slots are drawn again if they changed. */
  tick(changed) {
    if (!this.open || !this.container || !(isFurnace(this.container) || isStation(this.container))) return
    if (changed) { this.render(); return }
    this.drawLevels()
  }

  drawLevels() {
    if (!this.progEl) return
    if (isStation(this.container)) { this.progEl.style.width = `${Math.round(stationProgress(this.container) * 100)}%`; return }
    if (!this.fireEl) return
    const { fire, done } = furnaceLevels(this.container)
    this.fireEl.style.height = `${Math.round(fire * 100)}%`
    this.progEl.style.width = `${Math.round(done * 100)}%`
  }

  giveBack(s) {
    let left = s.count
    while (left > 0 && this.host.survival.add(s.id, s.wear || 0, s.extra)) left--
    if (left > 0) this.host.dropAtFeet(s.id, left, s.wear || 0, s.extra)
  }

  follow(e) {
    const r = this.el.getBoundingClientRect()
    this.cursorEl.style.left = `${e.clientX - r.left}px`
    this.cursorEl.style.top = `${e.clientY - r.top}px`
  }

  /** Keys while open: 1–9 swaps the hovered slot with a hotbar slot. Returns true if it used the key. */
  key(e) {
    const d = /^Digit([1-9])$/.exec(e.code)
    if (!d || !this.hover) return false
    const h = +d[1] - 1
    const { arr, i } = this.hover
    if (arr === this.bag && i === h) return true
    const a = arr[i], b = this.bag[h]
    if (!isEmpty(b) && !this.allowed(arr, i, b.id)) return true
    arr[i] = b
    this.bag[h] = a
    this.after()
    return true
  }

  // ---------- clicks ----------

  clickSlot(arr, i, e) {
    const s = arr[i]
    const c = this.cursor
    if (e.shiftKey && e.button === 0) { this.quickMove(arr, i); this.after(); return }
    if (c && !this.allowed(arr, i, c.id)) {
      // a slot that won't take what you hold (a furnace's output): a left click can still add its stack to your hand
      if (e.button === 0 && !isEmpty(s) && s.id === c.id && stackOf(s.id) > 1) {
        const k = Math.min(s.count, stackOf(s.id) - c.count)
        c.count += k
        s.count -= k
        if (!s.count) arr[i] = empty()
      }
      this.after()
      return
    }
    if (e.button === 0) {
      if (!c) { if (!isEmpty(s)) { this.cursor = { ...s }; arr[i] = empty() } }
      else if (isEmpty(s)) { arr[i] = { ...c }; this.cursor = null }
      else if (s.id === c.id && stackOf(s.id) > 1) {
        const k = Math.min(c.count, stackOf(s.id) - s.count)
        s.count += k
        c.count -= k
        if (!c.count) this.cursor = null
      } else { arr[i] = { ...c }; this.cursor = { ...s } }
    } else if (e.button === 2) {
      if (!c) {
        if (isEmpty(s)) return
        const k = Math.ceil(s.count / 2)
        this.cursor = { id: s.id, count: k, wear: s.wear || 0, ...(s.extra ? { extra: s.extra } : {}) }
        s.count -= k
        if (!s.count) arr[i] = empty()
      } else if (isEmpty(s)) { arr[i] = { id: c.id, count: 1, wear: c.wear || 0, ...(c.extra ? { extra: c.extra } : {}) }; if (!--c.count) this.cursor = null }
      else if (s.id === c.id && s.count < stackOf(s.id)) { s.count++; if (!--c.count) this.cursor = null }
    }
    this.after()
  }

  /**
   * Shift+click: hotbar ⇄ bag, or out of the crafting grid into your bag. With a chest open, between
   * it and your bag; with a furnace, things that smelt go on top and fuel goes underneath.
   */
  quickMove(arr, i) {
    const s = arr[i]
    if (isEmpty(s)) return
    const box = this.box
    const toBag = [[HOTBAR_SLOTS, BAG_SLOTS], [0, HOTBAR_SLOTS]]
    if (arr === this.grid || (box && arr === box)) this.pour(s, this.bag, toBag)
    else if (box && this.container.kind === 'chest') this.pour(s, box, [[0, box.length]])
    else if (box && isStation(this.container)) {
      // anything goes into the inputs; the rest moves between hotbar and bag
      const ins = STATIONS[this.container.kind].ins
      this.pour(s, box, [[0, ins]])
      if (s.count && s === arr[i]) this.pour(s, this.bag, i < HOTBAR_SLOTS ? [[HOTBAR_SLOTS, BAG_SLOTS]] : [[0, HOTBAR_SLOTS]])
    }
    else if (box && this.container.kind === 'sawbench') {
      // anything the saw can cut goes in its top slot; the rest moves between hotbar and bag
      if (CUTS[s.id]) this.pour(s, box, [[S_IN, S_IN + 1]])
      if (s.count && s === arr[i] && !CUTS[s.id]) this.pour(s, this.bag, i < HOTBAR_SLOTS ? [[HOTBAR_SLOTS, BAG_SLOTS]] : [[0, HOTBAR_SLOTS]])
    }
    else {
      const before = s.count
      if (box && smeltOf(s.id) != null) this.pour(s, box, [[F_IN, F_IN + 1]])
      if (box && s.count && isFuel(s.id)) this.pour(s, box, [[F_FUEL, F_FUEL + 1]])
      // nothing went into the furnace: hotbar ⇄ bag as usual
      if (s.count === before) this.pour(s, this.bag, i < HOTBAR_SLOTS ? [[HOTBAR_SLOTS, BAG_SLOTS]] : [[0, HOTBAR_SLOTS]])
    }
    if (!s.count) arr[i] = empty()
  }

  /** Moves as much of stack `s` as fits into `to`'s slots in these [from, to) ranges: matching stacks first, then empty slots. */
  pour(s, to, ranges) {
    const max = stackOf(s.id)
    for (const pass of ['merge', 'empty'])
      for (const [a, b] of ranges)
        for (let k = a; k < b && s.count; k++) {
          const t = to[k]
          if (pass === 'merge' && t.id === s.id && t.count && t.count < max) { const n = Math.min(s.count, max - t.count); t.count += n; s.count -= n }
          if (pass === 'empty' && isEmpty(t)) { to[k] = { ...s }; s.count = 0 }
        }
  }

  /** The output slot: take one batch, or (Shift) as many as you can into your bag. */
  clickOutput(e) {
    const r = this.result()
    if (!r) return
    if (e.shiftKey) {
      let made = 0
      while (made < 64 && this.result() === r && this.host.survival.hasRoom(r.out)) {
        const mw = this.lucky(r.out)
        let left = r.n + (mw?.bonus || 0)
        if (mw?.extra && this.host.survival.add(r.out, 0, mw.extra)) left--
        while (left > 0 && this.host.survival.add(r.out)) left--
        if (left > 0) this.host.dropAtFeet(r.out, left, 0)
        this.consume()
        this.host.crafted(r.out)
        made++
      }
    } else {
      const c = this.cursor
      if (c && (c.id !== r.out || c.count + r.n > stackOf(r.out))) return
      const mw = this.lucky(r.out)
      const n = Math.min(stackOf(r.out), r.n + (mw?.bonus || 0) + (c ? c.count : 0))
      if (c) c.count = n
      else this.cursor = { id: r.out, count: n, wear: 0, ...(mw?.extra ? { extra: mw.extra } : {}) }
      this.consume()
      this.host.crafted(r.out)
    }
    this.host.sound('place', BLOCKS[r.out].sound)
    this.after()
  }

  /** The chance of a masterwork for what is being crafted: null for an ordinary result (and says so when it is lucky). */
  lucky(id) {
    if (!this.host.survival?.on) return null
    const mw = masterwork(!!toolOf(id), BLOCKS[id].name, this.host.random ? this.host.random() : Math.random())
    if (mw) this.host.masterwork?.(id, mw)
    return mw
  }

  consume() {
    for (let i = 0; i < this.grid.length; i++) {
      const s = this.grid[i]
      if (isEmpty(s)) continue
      if (!--s.count) this.grid[i] = empty()
    }
  }

  result() {
    return matchRecipe(this.grid.map((s) => (isEmpty(s) ? AIR : s.id)), this.size, this.host.known?.())
  }

  after() {
    if (this.container?.kind === 'sawbench') sawProcess(this.container)
    else if (this.container && isStation(this.container)) tickStation(this.container, 0)
    this.host.changed()
    this.render()
  }

  // ---------- recipe book ----------

  /** How many of an id you have, in your bag, the crafting grid and any chests nearby. */
  have(id) {
    let n = 0
    for (const s of [...this.bag, ...this.grid, ...(this.nearby || []).flat()]) if (!isEmpty(s) && s.id === id) n += s.count
    return n
  }

  canMake(r) {
    if (recipeSize(r) > this.size) return false
    const counts = new Map()
    for (const [, opts] of layout(r, 3)) {
      const pick = opts.find((id) => this.have(id) - (counts.get(id) || 0) > 0)
      if (pick == null) return false
      counts.set(pick, (counts.get(pick) || 0) + 1)
    }
    return true
  }

  /** Clears the grid back into your bag and lays out one batch of a recipe from what you have. */
  fill(r) {
    if (!this.canMake(r)) return
    for (let i = 0; i < this.grid.length; i++) if (!isEmpty(this.grid[i])) { this.giveBack(this.grid[i]); this.grid[i] = empty() }
    for (const [cell, opts] of layout(r, this.size)) {
      // your bag first, then the chests nearby
      const slot = [this.bag, ...(this.nearby || [])].map((a) => a.find((s) => !isEmpty(s) && opts.includes(s.id))).find(Boolean)
      if (!slot) continue
      this.grid[cell] = { id: slot.id, count: 1, wear: 0 }
      if (!--slot.count) Object.assign(slot, empty())
    }
    this.after()
  }

  // ---------- drawing ----------

  slotEl(arr, i, extra = '') {
    const s = arr[i]
    const b = el('div', 'vv-islot' + extra)
    const c = el('canvas')
    c.width = c.height = 32
    this.host.icon(c, isEmpty(s) ? AIR : s.id)
    b.append(c)
    if (!isEmpty(s)) {
      if (s.count > 1) b.append(el('em', null, String(s.count)))
      const t = toolOf(s.id)
      if (t && s.wear) {
        const bar = el('i')
        const left = 1 - s.wear / t.uses
        bar.style.width = `${Math.max(6, left * 100)}%`
        bar.style.background = left > 0.5 ? '#6fd16f' : left > 0.2 ? '#e8c44a' : '#e0584a'
        b.append(bar)
      }
      b.title = displayName(s, BLOCKS[s.id].name) + (t ? ` (${t.uses - (s.wear || 0)} uses left)` : '')
    }
    b.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); this.clickSlot(arr, i, e) })
    b.addEventListener('mouseenter', () => { this.hover = { arr, i } })
    b.addEventListener('mouseleave', () => { if (this.hover?.arr === arr && this.hover.i === i) this.hover = null })
    return b
  }

  render() {
    if (!this.open) return
    this.card.classList.toggle('vv-box', !!this.container)
    const top = this.container ? this.boxTop() : this.craftTop()
    // the bag, then the hotbar
    const main = el('div', 'vv-igrid')
    for (let i = HOTBAR_SLOTS; i < BAG_SLOTS; i++) main.append(this.slotEl(this.bag, i))
    const hot = el('div', 'vv-igrid vv-ihot')
    for (let i = 0; i < HOTBAR_SLOTS; i++) hot.append(this.slotEl(this.bag, i, i === this.host.slot() ? ' vv-sel' : ''))
    this.card.replaceChildren(top, el('div', 'vv-invlabel', 'Inventory'), main, hot,
      el('div', 'vv-invhelp', 'Left click: take or place a stack · Right click: split, or place one · Shift+click: move · 1–9: swap with the hotbar · Click outside: drop'))
    // the cursor
    const cc = this.cursorEl.firstChild
    this.host.icon(cc, this.cursor ? this.cursor.id : AIR)
    this.cursorEl.lastChild.textContent = this.cursor && this.cursor.count > 1 ? String(this.cursor.count) : ''
    this.cursorEl.hidden = !this.cursor
    // the recipe book
    this.bookEl.hidden = !this.book || !!this.container
    if (!this.bookEl.hidden) this.renderBook()
    this.fit()
  }

  /**
   * Makes the window fit the panel. The recipe book sits beside the crafting window when there is room for both;
   * in a narrow panel it would be squeezed until its names were cut off, so it becomes a sheet over the lower part
   * (the crafting grid stays in view above it). And if the window itself is bigger than the panel, it is shrunk
   * to fit (--fit, never below a third of the size) instead of being cut off.
   */
  fit() {
    if (!this.open) return
    const el = this.el
    el.style.setProperty('--fit', '1') // measure at full size, side by side, whatever the last answer was
    el.classList.remove('vv-stack')
    const gap = 10, pad = 16 // .vv-inv's gap and its padding on both sides
    const card = this.card.getBoundingClientRect()
    const book = this.bookEl.hidden ? null : this.bookEl.getBoundingClientRect()
    const stack = !!book && el.clientWidth < card.width + book.width + gap + pad
    el.classList.toggle('vv-stack', stack)
    const fit = Math.min(1, (el.clientWidth - pad) / card.width, (el.clientHeight - pad) / card.height)
    el.style.setProperty('--fit', String(Number.isFinite(fit) && fit > 0 ? Math.max(0.35, fit) : 1))
  }

  /** A chest's slots, or a furnace's three with its fire and progress. */
  boxTop() {
    const c = this.container, box = c.slots
    const top = el('div', 'vv-invtop')
    const head = el('div', 'vv-invhead')
    head.append(el('b', null, c.kind === 'chest' ? 'Chest' : c.kind === 'sawbench' ? 'Sawbench' : c.kind === 'blast' ? 'Blast furnace' : STATIONS[c.kind]?.name || 'Furnace'))
    top.append(head)
    this.fireEl = this.progEl = null
    if (c.kind === 'chest') {
      const grid = el('div', 'vv-igrid')
      for (let i = 0; i < box.length; i++) grid.append(this.slotEl(box, i))
      top.append(grid)
      return top
    }
    if (isStation(c)) {
      const st = STATIONS[c.kind]
      const row = el('div', 'vv-craftrow')
      for (let i = 0; i < st.ins; i++) row.append(this.slotEl(box, i))
      const prog = el('div', 'vv-fprog')
      this.progEl = el('i')
      prog.append(this.progEl)
      row.append(prog, this.slotEl(box, st.ins, ' vv-out'))
      top.append(row, el('div', 'vv-invnote', st.hint))
      this.drawLevels()
      return top
    }
    if (c.kind === 'sawbench') {
      const row = el('div', 'vv-craftrow')
      const inEl = this.slotEl(box, S_IN)
      if (isEmpty(box[S_IN])) inEl.title = 'A block to cut: planks of either kind, stone, brick, stone tiles, basalt or mossy brick'
      const cut = sawCut(c)
      const options = isEmpty(box[S_IN]) ? null : CUTS[box[S_IN].id]
      const btn = el('button', 'vv-btn vv-small', cut ? `Cutting: ${BLOCKS[cut[0]].name}${cut[1] > 1 ? ` ×${cut[1]}` : ''}` : 'Saw: put a block in')
      btn.title = 'Click to change what the saw cuts'
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault(); e.stopPropagation()
        c.cut = (c.cut + 1) % (options ? options.length : 3)
        this.after()
      })
      row.append(inEl, btn, this.slotEl(box, 1, ' vv-out'))
      top.append(row)
      return top
    }
    const row = el('div', 'vv-craftrow')
    const col = el('div', 'vv-fcol')
    const fire = el('div', 'vv-fire')
    fire.title = 'Fire: lit while it has something to smelt and fuel to burn'
    this.fireEl = el('i')
    fire.append(this.fireEl)
    const inEl = this.slotEl(box, F_IN), fuelEl = this.slotEl(box, F_FUEL)
    if (isEmpty(box[F_IN])) inEl.title = 'Something to smelt: raw meat or fish, sand, clay, mud, rubble or logs'
    if (isEmpty(box[F_FUEL])) fuelEl.title = 'Fuel: coal, logs, planks or sticks'
    col.append(inEl, fire, fuelEl)
    const prog = el('div', 'vv-fprog')
    this.progEl = el('i')
    prog.append(this.progEl)
    const outEl = this.slotEl(box, F_OUT, ' vv-out')
    row.append(col, prog, outEl)
    top.append(row)
    this.drawLevels()
    return top
  }

  craftTop() {
    const r = this.result()
    const top = el('div', 'vv-invtop')
    const head = el('div', 'vv-invhead')
    head.append(el('b', null, this.size === 3 ? 'Crafting table' : 'Crafting'))
    const bookBtn = el('button', 'vv-btn vv-small' + (this.book ? ' vv-on' : ''), this.book ? 'Hide recipes' : 'Recipe book')
    bookBtn.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); this.book = !this.book; this.render() })
    head.append(bookBtn)
    const craft = el('div', 'vv-craftrow')
    const grid = el('div', `vv-cgrid vv-g${this.size}`)
    for (let i = 0; i < this.grid.length; i++) grid.append(this.slotEl(this.grid, i))
    const outEl = el('div', 'vv-islot vv-out')
    const oc = el('canvas')
    oc.width = oc.height = 32
    this.host.icon(oc, r ? r.out : AIR)
    outEl.append(oc)
    if (r && r.n > 1) outEl.append(el('em', null, String(r.n)))
    if (r) outEl.title = `${BLOCKS[r.out].name} · click to take, Shift+click to make as many as you can`
    outEl.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); this.clickOutput(e) })
    craft.append(grid, el('span', 'vv-carrow', '→'), outEl)
    top.append(head, craft)
    if (this.size === 2) top.append(el('div', 'vv-invnote', 'Bigger things need a crafting table: craft one, place it and right-click it.'))
    else if (this.nearby?.length) top.append(el('div', 'vv-invnote', `The recipe book also uses what is in the ${this.nearby.length === 1 ? 'chest' : this.nearby.length + ' chests'} nearby.`))
    return top
  }

  renderBook() {
    const list = el('div', 'vv-blist')
    const find = this.find || (this.find = { query: '', mode: 'makes', group: '' })
    // search, "makes" or "uses", and a button for each group of recipes
    const bar = el('div', 'vv-bsearch')
    const input = el('input')
    input.type = 'text'
    input.placeholder = find.mode === 'uses' ? 'What uses…' : 'Search recipes…'
    input.value = find.query
    input.addEventListener('mousedown', (e) => e.stopPropagation())
    input.addEventListener('keydown', (e) => e.stopPropagation())
    input.addEventListener('input', () => { find.query = input.value; this.fillBook(list, find) })
    const chips = el('div', 'vv-bchips')
    const chip = (text, on, click, title) => {
      const b = el('button', 'vv-btn vv-small' + (on ? ' vv-on' : ''), text)
      if (title) b.title = title
      b.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); click(); this.renderBook() })
      chips.append(b)
    }
    chip('Makes', find.mode === 'makes', () => { find.mode = 'makes' }, 'Search by what a recipe makes')
    chip('Uses', find.mode === 'uses', () => { find.mode = 'uses' }, 'Search by what a recipe needs')
    chip('All', !find.group, () => { find.group = '' })
    for (const g of recipeGroups()) chip(g, find.group === g, () => { find.group = g })
    bar.append(input, chips)
    this.fillBook(list, find)
    this.bookEl.replaceChildren(el('div', 'vv-invhead', 'Recipe book'), bar, list)
  }

  /** Fills the recipe list for the current search, what you can make first within each group. */
  fillBook(list, find) {
    list.replaceChildren()
    let group = ''
    const shown = new Set(searchRecipes(find, (id) => BLOCKS[id].name, this.host.known?.()))
    const sorted = RECIPES.map((r, i) => ({ r, i, ok: this.canMake(r) })).filter((x) => shown.has(x.r)).sort((a, b) => (a.r.group === b.r.group ? b.ok - a.ok || a.i - b.i : 0))
    if (!sorted.length) list.append(el('div', 'vv-invnote', 'No recipe matches that.'))
    for (const { r, ok } of sorted) {
      if (r.group !== group) { group = r.group; list.append(el('div', 'vv-cgroup', group)) }
      const big = recipeSize(r) > this.size
      const row = el('div', 'vv-brow' + (ok ? '' : ' vv-cant'))
      const ic = el('canvas')
      ic.width = ic.height = 32
      this.host.icon(ic, r.out)
      // a little picture of the layout
      const shape = el('div', 'vv-bshape')
      const cells = Array(9).fill(null)
      for (const [cell, opts] of layout(r, 3)) cells[cell] = opts[0]
      for (const id of cells) {
        const c = el('canvas')
        c.width = c.height = 32
        this.host.icon(c, id ?? AIR)
        shape.append(c)
      }
      const name = el('span', 'vv-bname', `${BLOCKS[r.out].name}${r.n > 1 ? ` ×${r.n}` : ''}`)
      if (big) name.append(el('small', null, ' · needs a crafting table'))
      const pinned = this.host.pinned?.() === r.out
      const pin = el('button', 'vv-pin' + (pinned ? ' vv-on' : ''), pinned ? 'Unpin' : 'Pin')
      pin.title = 'Pin this recipe: what it needs, and what you are missing, stays on screen while you play'
      pin.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); this.host.setPin?.(pinned ? null : r.out); this.renderBook() })
      row.append(ic, name, shape, pin)
      row.title = ok ? 'Click to lay it out in the grid' : big ? 'Use a crafting table for this one' : 'You don\'t have what it takes yet'
      row.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); if (ok) this.fill(r) })
      list.append(row)
    }
  }
}
