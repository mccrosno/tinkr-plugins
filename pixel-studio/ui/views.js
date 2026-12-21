// The other screens: Compare, Lineup, Style kit and New character.

import { el, button } from './dom.js'
import { sprite, tiled } from '../render.js'
import { checks, changed, newCharacter, defaultKit, hex, seams } from '../model.js'
import { relevant, addLesson, editLesson, removeLesson } from '../lessons.js'

function figure(c, pixels, caption, { mode, onClick, warn } = {}) {
  const canvas = sprite(c, pixels, 4, mode)
  canvas.className = 'px-art'
  return el(onClick ? 'button' : 'figure', { class: `px-figure${warn ? ' px-off' : ''}`, type: onClick ? 'button' : undefined, title: warn, onClick }, canvas, el('span', {}, caption))
}

export function compare(root, { store }) {
  const c = store.active()
  const { anim, frame } = store.view
  const pixels = c.anims[anim].frames[frame]
  const before = store.before(c, anim, frame)
  const actual = el('div', { class: 'px-sizes' }, el('span', {}, 'Actual size'), sprite(c, pixels, 1), sprite(c, pixels, 2))
  const reference = el('img', { class: 'px-art', alt: 'Reference' })
  const holder = el('figure', { class: 'px-figure' }, reference, el('span', {}, 'Reference'))
  root.append(
    el(
      'div',
      { class: 'px-grid' },
      before ? figure(c, before, 'Before') : '',
      figure(c, pixels, before ? `Now · ${changed(before, pixels)} changed` : 'Now'),
      figure(c, pixels, 'Silhouette', { mode: 'silhouette' }),
      figure(c, pixels, 'Values', { mode: 'values' }),
      c.reference ? holder : '',
    ),
    actual,
  )
  store.reference(c).then((url) => url && (reference.src = url)).catch(() => holder.remove())
}

/** Tile: the frame repeated, and again shifted half a tile so the seams are in the middle. */
export function tile(root, { store }) {
  const c = store.active()
  const { anim, frame } = store.view
  const pixels = c.anims[anim].frames[frame]
  const scale = Math.max(1, Math.min(8, Math.floor(260 / c.w)))
  const s = seams(c, pixels)
  const show = (canvas, caption) => {
    canvas.className = 'px-art'
    return el('figure', { class: 'px-figure' }, canvas, el('span', {}, caption))
  }
  root.append(
    el('div', { class: 'px-grid' }, show(tiled(c, pixels, { scale }), 'Tiled 3×3'), show(tiled(c, pixels, { scale, half: true }), 'Shifted half a tile; pink lines are the seams')),
    el('p', { class: 'px-hint' }, s.ratio > 1.3 ? `Visible seam: the edge pixels differ ${s.ratio.toFixed(1)}× as much as neighbours inside the tile.` : `Seams look fine (${s.ratio.toFixed(1)}× the usual step between neighbours).`),
  )
}

export function lineup(root, { store, actions }) {
  root.append(
    el(
      'div',
      { class: 'px-grid' },
      store.doc.characters.map((c) => {
        const found = checks(c, c.anims[0].frames[0], store.kitOf(c))
        const card = figure(c, c.anims[0].frames[0], `${c.name}${found.length ? ` · ${found.length}` : ''}`, {
          warn: found.map((p) => p.text).join('\n') || undefined,
          onClick: () => {
            store.view.screen = 'draw'
            store.select(c)
          },
        })
        return el('div', { class: 'px-card' }, card, button('trash', `Delete ${c.name}`, () => actions.remove(c), { className: 'px-delete' }))
      }),
    ),
  )
}

/** Lessons: what Claude learned from mistakes and corrections. Read, edit, add, delete. */
export function lessons(root, { api, store }) {
  const c = store.active()
  const kit = c ? store.kitOf(c).name : ''
  const { general, forKit } = relevant(store.lessons, kit)
  const elsewhere = store.lessons.filter((l) => l.scope === 'kit' && l.kit !== kit)
  const kits = store.doc.kits
  const fail = (error) => api.notifications.error(error.message ?? String(error))
  const ask = (title, value = '', confirmButton = 'Save') =>
    api.alerts.fire({ title, input: 'text', inputValue: value, confirmButton, cancelButton: 'Cancel', validate: (v) => (v.trim() ? undefined : 'Write something') })

  const edit = (l, field, title) => async () => {
    const answer = await ask(title, l[field])
    if (!answer.isConfirmed) return
    try {
      editLesson(store.lessons, l.id, { [field]: answer.value }, kits)
      store.lessonsChanged()
    } catch (error) { fail(error) }
  }
  const remove = (l) => async () => {
    const answer = await api.alerts.fire({ title: 'Delete this lesson?', text: l.rule, confirmButton: 'Delete', cancelButton: 'Keep' })
    if (!answer.isConfirmed) return
    removeLesson(store.lessons, l.id)
    store.lessonsChanged()
  }
  const add = async () => {
    const rule = await ask('New lesson: what should be done or avoided?', '', 'Next')
    if (!rule.isConfirmed) return
    const check = await ask('How would you notice it, in any style?', '', 'Save')
    if (!check.isConfirmed) return
    try {
      addLesson(store.lessons, { rule: rule.value, check: check.value, source: 'user' }, kits)
      store.lessonsChanged()
    } catch (error) { fail(error) }
  }

  const card = (l) =>
    el(
      'div',
      { class: 'px-lesson' },
      el(
        'div',
        { class: 'px-lesson-text' },
        el('strong', {}, l.rule),
        l.wrong ? el('p', {}, `Went wrong: ${l.wrong}`) : '',
        l.check ? el('p', {}, `Check: ${l.check}`) : '',
        el('small', {}, `${l.source === 'user' ? 'Your correction' : 'Noticed by Claude'} · ${l.date}${l.scope === 'kit' ? ` · kit ${l.kit}` : ''}`),
      ),
      el('span', { class: 'px-inline' }, button('rename', 'Edit the rule', edit(l, 'rule', 'Edit the rule')), button('trash', 'Delete this lesson', remove(l))),
    )
  const section = (title, list) => (list.length ? el('section', { class: 'px-lessons' }, el('h4', {}, title), list.map(card)) : '')

  root.append(
    el('p', { class: 'px-hint' }, 'What Claude has learned from mistakes and corrections. General lessons apply to every style; kit lessons only to that kit. Claude reads them before it draws.'),
    el('div', { class: 'px-inline' }, el('button', { type: 'button', class: 'tk-button', onClick: add }, 'Add a lesson')),
    section('Any style', general),
    section(`Only for kit "${kit}"`, forKit),
    section('Other kits', elsewhere),
    store.lessons.length ? '' : el('p', { class: 'px-hint' }, 'No lessons yet.'),
  )
}

export function kit(root, { api, store }) {
  const c = store.active()
  const current = store.kitOf(c)
  const save = () => store.changed()
  const field = (label, control) => el('label', { class: 'px-field' }, el('span', {}, label), control)

  const picker = el(
    'select',
    {
      class: 'px-select',
      onChange: async (event) => {
        if (event.target.value !== '+') {
          c.kit = event.target.value
          return save()
        }
        event.target.value = current.name
        const answer = await api.alerts.fire({ title: 'New style kit', input: 'text', confirmButton: 'Create', cancelButton: 'Cancel', validate: (v) => (!v ? 'Give it a name' : store.doc.kits.some((k) => k.name === v) ? 'Already used' : undefined) })
        if (!answer.isConfirmed) return
        store.doc.kits.push(defaultKit(answer.value))
        c.kit = answer.value
        save()
      },
    },
    store.doc.kits.map((k) => el('option', { value: k.name }, k.name)),
    el('option', { value: '+' }, 'New kit…'),
  )
  picker.value = current.name

  const addColor = (ramp) =>
    el('input', {
      type: 'color', class: 'px-add', title: `Add a color to ${ramp.name}`, 'aria-label': `Add a color to ${ramp.name}`,
      onChange: (event) => {
        ramp.colors.push(hex(event.target.value))
        save()
      },
    })

  const outline = el('input', {
    type: 'color', class: 'px-add', value: current.outline || '#000000',
    onChange: (event) => {
      current.outline = hex(event.target.value)
      save()
    },
  })

  root.append(
    el(
      'div',
      { class: 'px-form' },
      field(`Kit for ${c.name}`, picker),
      current.ramps.map((ramp, r) =>
        el(
          'div',
          { class: 'px-ramp-row' },
          el('span', { class: 'px-label' }, ramp.name),
          el(
            'span',
            { class: 'px-ramp' },
            ramp.colors.map((color, i) =>
              el('button', {
                type: 'button', class: 'px-swatch', style: `background:${color}`, title: `${color}: click to remove`, 'aria-label': `Remove ${color}`,
                onClick: () => {
                  ramp.colors.splice(i, 1)
                  if (!ramp.colors.length) current.ramps.splice(r, 1)
                  save()
                },
              }),
            ),
            addColor(ramp),
          ),
        ),
      ),
      el('div', {}, button('plus', 'New ramp', async () => {
        const answer = await api.alerts.fire({ title: 'New color ramp', input: 'text', inputPlaceholder: 'Material', confirmButton: 'Add', cancelButton: 'Cancel', validate: (v) => (v ? undefined : 'Give it a name') })
        if (!answer.isConfirmed) return
        current.ramps.push({ name: answer.value, colors: ['#808080'] })
        save()
      })),
      field('Outline', el('span', { class: 'px-inline' }, outline, button('x', 'No outline', () => {
        current.outline = ''
        save()
      }, { pressed: !current.outline }))),
      field('Outline warning', el('span', { class: 'px-inline' }, button('warn', current.outlineCheck === false ? 'Outline warning is off: click to turn on' : 'Outline warning is on: click to turn off', () => {
        if (current.outlineCheck === false) delete current.outlineCheck
        else current.outlineCheck = false
        save()
      }, { pressed: current.outlineCheck !== false }))),
      field('Lock the palette', el('span', { class: 'px-inline' }, button('kit', current.paletteLock === false ? 'Palette lock is off: any color may be drawn. Click to turn on' : "Palette lock is on: Claude can only draw the kit's colors. Click to turn off", () => {
        if (current.paletteLock === false) delete current.paletteLock
        else current.paletteLock = false
        save()
      }, { pressed: current.paletteLock !== false }))),
      field('Light from', el('input', { class: 'tk-input', value: current.light, onChange: (e) => { current.light = e.target.value; save() } })),
      field('Style notes', el('textarea', { class: 'px-notes', rows: '3', placeholder: 'Proportions, eye style…', onChange: (e) => { current.notes = e.target.value; save() } }, current.notes)),
    ),
  )
}

export function create(root, { api, store }) {
  const size = String(api.settings.get('size') ?? 32)
  const name = el('input', { class: 'tk-input', placeholder: 'Name', 'aria-label': 'Name' })
  const width = el('input', { class: 'tk-input', type: 'number', min: '4', max: '128', value: size })
  const height = el('input', { class: 'tk-input', type: 'number', min: '4', max: '128', value: size })
  const kits = el('select', { class: 'px-select' }, store.doc.kits.map((k) => el('option', { value: k.name }, k.name)))
  if (store.active()) kits.value = store.active().kit
  const error = el('p', { class: 'px-error', role: 'alert' })
  const field = (label, control) => el('label', { class: 'px-field' }, el('span', {}, label), control)

  const submit = (event) => {
    event.preventDefault()
    const wanted = name.value.trim()
    try {
      if (!wanted) throw new Error('Give it a name')
      if (store.find(wanted)) throw new Error('That name is already used')
      const c = newCharacter(wanted, Number(width.value), Number(height.value), kits.value)
      store.doc.characters.push(c)
      store.view.screen = 'draw'
      store.select(c)
    } catch (e) {
      error.textContent = e.message
    }
  }

  root.append(
    el(
      'form',
      { class: 'px-form', onSubmit: submit },
      field('Name', name),
      field('Width', width),
      field('Height', height),
      field('Style kit', kits),
      error,
      el(
        'div',
        { class: 'tk-confirm' },
        el('button', { type: 'button', class: 'tk-button', onClick: () => { store.view.screen = 'draw'; store.emit() } }, 'Cancel'),
        el('button', { type: 'submit', class: 'tk-button primary' }, 'Create'),
      ),
    ),
  )
  queueMicrotask(() => name.focus())
}
