// Voxel Valley: the title screen and pause menu — play, your worlds, field notes, controls.

const CONTROLS = [
  ['Move', 'W A S D'],
  ['Sprint', 'Double-tap W, or hold Shift'],
  ['Jump · swim up', 'Space'],
  ['Fly (Creative)', 'F, or double-tap Space'],
  ['Fly down', 'Shift'],
  ['Dig · attack · hunt', 'Left click (hold to keep digging)'],
  ['Place · use · talk', 'Right click'],
  ['Copy the block you look at', 'Middle click'],
  ['Choose a slot', '1–9 or the mouse wheel'],
  ['Inventory and crafting (Survival) · every block (Creative)', 'E'],
  ['Craft bigger things', 'Right click a crafting table'],
  ['Cook', 'Right click a campfire holding raw food'],
  ['Map', 'M'],
  ['Performance readout', 'F3'],
  ['Eat (when hungry)', 'Hold right click with food'],
  ['Drop one · drop the stack', 'Q · Shift+Q'],
  ['Undo your last change (Creative)', 'Ctrl+Z'],
  ['Pick things up', 'Walk over them'],
  ['Cast and reel a fishing line', 'Right click holding a rod (or R)'],
  ['Tame a creature', 'Right click it holding its favourite food'],
  ['Sleep', 'Right click a bed at night'],
  ['Pause', 'Esc'],
]

const ago = (t) => {
  if (!t) return 'never played'
  const s = Math.max(0, (Date.now() - t) / 1000)
  if (s < 90) return 'played just now'
  if (s < 3600) return `played ${Math.round(s / 60)} min ago`
  if (s < 86400 * 2) return `played ${Math.round(s / 3600)} h ago`
  return `played ${Math.round(s / 86400)} days ago`
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text != null) e.textContent = text
  return e
}

export class Menu {
  /**
   * @param {HTMLElement} card where the menu is drawn
   * @param {{ paused(): boolean, play(): void, worlds(): any[], current(): any, playWorld(id: string): void,
   *   createWorld(o: { name: string, seed: string, mode: string }): void, resetWorld(id: string): void,
   *   deleteWorld(id: string): void, setMode(mode: string): void, mode(): string, renderNotes(el: HTMLElement): void,
   *   notesCount(): string, openSettings?: () => void, message(): string,
   *   exportWorld(id: string): { backup?: string, error?: string },
   *   importWorld(text: string): { worldId?: string, error?: string } }} host
   */
  constructor(card, host) {
    this.card = card
    this.host = host
    this.screen = 'main'
    this.confirm = null // world id and what's being confirmed
    card.addEventListener('mousedown', (e) => { if (e.target.closest('button, input, label')) e.stopPropagation() })
  }

  show(screen = this.screen) {
    this.screen = screen
    const h = this.host
    const parts = []
    const back = () => { const b = el('button', 'vv-btn vv-back', '‹ Back'); b.onclick = () => this.show('main'); return b }
    if (screen === 'main') {
      parts.push(el('div', 'vv-title', h.paused() ? 'Paused' : 'Voxel Valley'))
      const w = h.current()
      const sub = el('div', 'vv-sub', `${w.name} · ${w.mode === 'survival' ? 'Survival' : 'Creative'}`)
      parts.push(sub)
      const list = el('div', 'vv-menu')
      const play = el('button', 'vv-btn vv-primary', h.paused() ? 'Resume' : 'Play')
      play.onclick = () => h.play()
      list.append(play)
      const worlds = el('button', 'vv-btn', 'Worlds')
      worlds.onclick = () => this.show('worlds')
      const notes = el('button', 'vv-btn')
      notes.append(el('span', null, 'Field notes'), el('em', null, h.notesCount()))
      notes.onclick = () => this.show('notes')
      const controls = el('button', 'vv-btn', 'Controls')
      controls.onclick = () => this.show('controls')
      list.append(worlds, notes, controls)
      if (h.openSettings) {
        const s = el('button', 'vv-btn', 'Settings')
        s.onclick = () => h.openSettings()
        list.append(s)
      }
      parts.push(list)
      const msg = h.message()
      if (msg) parts.push(el('div', 'vv-msg', msg))
      parts.push(el('div', 'vv-hint', h.paused() ? 'Enter to resume' : 'Enter to play'))
    } else if (screen === 'dead') {
      const d = h.dead()
      parts.push(el('div', 'vv-title vv-deadtitle', 'You fainted'))
      if (d.cause) parts.push(el('div', 'vv-sub', d.cause))
      parts.push(el('p', 'vv-deadtext', `Everything you carried is lying where you fell, at ${d.where}. It's marked on your map (M) and will wait there for ten minutes of play.`))
      const wake = el('button', 'vv-btn vv-primary vv-wide', `Wake up ${d.wake}`)
      wake.onclick = () => h.play()
      parts.push(wake, el('div', 'vv-hint', 'Enter to wake up'))
    } else if (screen === 'worlds') {
      parts.push(back(), el('div', 'vv-h2', 'Worlds'))
      const list = el('div', 'vv-worlds')
      const cur = h.current()
      for (const w of [...h.worlds()].sort((a, b) => (b.played || 0) - (a.played || 0))) {
        const row = el('div', 'vv-world' + (w.id === cur.id ? ' vv-cur' : ''))
        const info = el('div', 'vv-winfo')
        info.append(el('b', null, w.name), el('span', null, `${w.mode === 'survival' ? 'Survival' : 'Creative'} · seed “${w.seed}” · ${w.id === cur.id ? 'open now' : ago(w.played)}`))
        row.append(info)
        const acts = el('div', 'vv-wacts')
        if (this.confirm?.id === w.id) {
          const what = this.confirm.what
          acts.append(el('span', 'vv-warn', what === 'delete' ? 'Delete it for good?' : 'Wipe it and start fresh?'))
          const yes = el('button', 'vv-btn vv-small vv-danger', what === 'delete' ? 'Delete' : 'Start over')
          yes.onclick = () => { this.confirm = null; what === 'delete' ? h.deleteWorld(w.id) : h.resetWorld(w.id); this.show('worlds') }
          const no = el('button', 'vv-btn vv-small', 'Cancel')
          no.onclick = () => { this.confirm = null; this.show('worlds') }
          acts.append(yes, no)
        } else {
          const play = el('button', 'vv-btn vv-small vv-primary', w.id === cur.id ? (h.paused() ? 'Resume' : 'Play') : 'Play')
          play.onclick = () => { if (w.id !== cur.id) h.playWorld(w.id); h.play() }
          const reset = el('button', 'vv-btn vv-small', 'Start over')
          reset.title = 'Same land, back to how it was: your building, bag and progress are wiped'
          reset.onclick = () => { this.confirm = { id: w.id, what: 'reset' }; this.show('worlds') }
          const exp = el('button', 'vv-btn vv-small', 'Backup')
          exp.title = 'Get this world as text you can keep somewhere safe'
          exp.onclick = () => {
            const result = h.exportWorld(w.id)
            this.backup = { name: w.name, text: result.backup || '', error: result.error || '' }
            this.show('export')
          }
          const del = el('button', 'vv-btn vv-small', 'Delete')
          del.onclick = () => { this.confirm = { id: w.id, what: 'delete' }; this.show('worlds') }
          acts.append(play, exp, reset, del)
        }
        row.append(acts)
        list.append(row)
      }
      const add = el('button', 'vv-btn vv-primary', '+ New world')
      add.onclick = () => this.show('new')
      const imp = el('button', 'vv-btn', 'Import from backup')
      imp.onclick = () => this.show('import')
      const acts = el('div', 'vv-menu')
      acts.style.marginTop = '10px'
      acts.append(add, imp)
      parts.push(list, acts)
    } else if (screen === 'new') {
      parts.push(back(), el('div', 'vv-h2', 'New world'))
      const form = el('div', 'vv-form')
      const name = el('input', 'vv-input')
      name.placeholder = 'Name'
      name.maxLength = 40
      name.value = `World ${h.worlds().length + 1}`
      const seed = el('input', 'vv-input')
      seed.placeholder = 'Seed (leave empty for a random one)'
      seed.maxLength = 40
      const lab = (text, input) => { const l = el('label', 'vv-field'); l.append(el('span', null, text), input); return l }
      form.append(lab('Name', name), lab('Seed', seed))
      let mode = 'survival'
      const modes = el('div', 'vv-modes')
      const mk = (m, title, text) => {
        const b = el('button', 'vv-mode')
        b.dataset.mode = m
        b.append(el('b', null, title), el('span', null, text))
        b.onclick = () => { mode = m; for (const x of modes.children) x.classList.toggle('vv-on', x.dataset.mode === m) }
        return b
      }
      modes.append(mk('survival', 'Survival', 'Gather, craft, fight. Health, night and monsters.'), mk('creative', 'Creative', 'Every block, flying, instant digging. No danger.'))
      modes.firstChild.classList.add('vv-on')
      form.append(modes)
      const go = el('button', 'vv-btn vv-primary', 'Create and play')
      const create = () => {
        const s = seed.value.trim() || Math.random().toString(36).slice(2, 8)
        h.createWorld({ name: name.value.trim() || 'New world', seed: s, mode })
        h.play()
      }
      go.onclick = create
      for (const i of [name, seed]) i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') create() })
      form.append(go)
      parts.push(form)
      queueMicrotask(() => { name.focus(); name.select() })
    } else if (screen === 'export') {
      // the text is shown as well as copied, in case the window won't give out the clipboard
      parts.push(back(), el('div', 'vv-h2', `Backup of ${this.backup.name}`))
      const form = el('div', 'vv-form')
      const msg = el('div', 'vv-msg', this.backup.error)
      if (!this.backup.error) {
        const text = el('textarea', 'vv-input')
        text.rows = 8
        text.readOnly = true
        text.value = this.backup.text
        text.addEventListener('keydown', (e) => { e.stopPropagation() })
        const copy = el('button', 'vv-btn vv-primary', 'Copy')
        copy.onclick = async () => {
          text.select()
          try {
            await navigator.clipboard.writeText(this.backup.text)
            msg.textContent = 'Copied. Paste it into a file and save it.'
          } catch {
            msg.textContent = 'Could not copy for you: the text is selected, so press Ctrl+C.'
          }
        }
        form.append(text, copy)
        queueMicrotask(() => text.select())
      }
      form.append(msg)
      parts.push(form)
    } else if (screen === 'import') {
      parts.push(back(), el('div', 'vv-h2', 'Import world'))
      const form = el('div', 'vv-form')
      const text = el('textarea', 'vv-input')
      text.placeholder = 'Paste a world backup here'
      text.rows = 10
      const lab = el('label', 'vv-field')
      lab.append(el('span', null, 'Backup data'), text)
      form.append(lab)
      const go = el('button', 'vv-btn vv-primary', 'Import')
      const msg = el('div', 'vv-msg')
      go.onclick = () => {
        const result = h.importWorld(text.value)
        if (result.error) msg.textContent = `Error: ${result.error}`
        else this.show('worlds')
      }
      text.addEventListener('keydown', (e) => { e.stopPropagation() })
      form.append(go, msg)
      parts.push(form)
      queueMicrotask(() => text.focus())
    } else if (screen === 'notes') {
      parts.push(back(), el('div', 'vv-h2', `Field notes · ${h.notesCount()}`))
      const box = el('div', 'vv-journal')
      h.renderNotes(box)
      parts.push(box)
    } else if (screen === 'controls') {
      parts.push(back(), el('div', 'vv-h2', 'Controls'))
      const t = el('div', 'vv-keys')
      for (const [what, key] of CONTROLS) t.append(el('span', null, what), el('b', null, key))
      parts.push(t)
      const w = h.current()
      const mode = el('div', 'vv-modeline')
      mode.append(el('span', null, `This world is in ${w.mode === 'survival' ? 'Survival' : 'Creative'}.`))
      const sw = el('button', 'vv-btn vv-small', w.mode === 'survival' ? 'Switch it to Creative' : 'Switch it to Survival')
      sw.onclick = () => { h.setMode(w.mode === 'survival' ? 'creative' : 'survival'); this.show('controls') }
      mode.append(sw)
      parts.push(mode)
    }
    this.card.replaceChildren(...parts)
  }
}
