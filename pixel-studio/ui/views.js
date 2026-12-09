// The other screens: Compare, Lineup, Style kit and New character.

import { el, button } from './dom.js'
import { sprite } from '../render.js'
import { checks, changed, newCharacter, defaultKit, hex } from '../model.js'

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
