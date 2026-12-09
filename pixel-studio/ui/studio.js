// The panel: a top bar, and under it one screen. To add a screen, add it to SCREENS and a
// button in the top bar.

import { el, button, icon } from './dom.js'
import { createActions } from './actions.js'
import { mountDraw } from './draw.js'
import { mountTimeline } from './timeline.js'
import * as views from './views.js'

const SCREENS = { compare: views.compare, lineup: views.lineup, kit: views.kit, new: views.create }

export function mountStudio(root, deps) {
  const { api, store } = deps
  const { view } = store
  const top = el('div', { class: 'px-top' })
  const drawing = el('div', { class: 'px-screen' })
  const other = el('div', { class: 'px-screen px-scroll' })
  const empty = el('div', { class: 'tk-empty' })
  const studio = el('div', { class: 'px-studio' }, el('div', { class: 'px-layout' }, top, drawing, other, empty))
  root.append(studio)
  const sections = [mountDraw(drawing, deps), mountTimeline(drawing, deps)]
  let menu = null
  let shown = null

  const go = (screen) => () => {
    view.screen = view.screen === screen ? 'draw' : screen
    view.playing = false
    store.emit()
  }

  const closeMenu = () => {
    menu?.remove()
    menu = null
  }

  const actions = createActions(deps)
  const screenDeps = { ...deps, actions }

  function openMenu() {
    if (menu) return closeMenu()
    const item = (name, label, run) => el('button', { type: 'button', class: 'tk-menu-item', onClick: () => { closeMenu(); run() } }, el('span', {}, label), icon(name))
    menu = el('div', { class: 'tk-menu px-menu' }, item('save', 'Save sprite file…', actions.save), item('image', 'Export PNG sheet…', actions.exportPng))
    studio.append(menu)
  }
  const outside = (event) => {
    if (menu && !menu.contains(event.target) && !event.target.closest('.px-save')) closeMenu()
  }
  window.addEventListener('pointerdown', outside)

  function update() {
    const c = store.active()
    const screen = !c && view.screen !== 'new' ? 'empty' : view.screen
    top.hidden = screen === 'empty'
    empty.hidden = screen !== 'empty'
    drawing.hidden = screen !== 'draw'
    other.hidden = !SCREENS[screen]

    // The bar is rebuilt, so keep how far the tabs were scrolled.
    const scrolled = top.querySelector('.px-tabs')?.scrollLeft ?? 0
    top.replaceChildren(
      el(
        'div',
        {
          class: 'px-tabs',
          // A mouse wheel only scrolls down, so turn it sideways.
          onWheel: (event) => {
            if (!event.deltaY) return
            event.preventDefault()
            event.currentTarget.scrollLeft += event.deltaY
          },
        },
        store.doc.characters.map((item) =>
          el(
            'span',
            { class: 'px-tab', 'data-on': item === c ? '' : undefined },
            el('button', { type: 'button', class: 'px-name', title: `${item.name} · ${item.w}×${item.h}`, 'aria-pressed': String(item === c), onClick: () => { view.screen = 'draw'; store.select(item) } }, item.name),
            item === c ? button('trash', `Delete ${item.name}`, () => actions.remove(item), { className: 'px-delete' }) : '',
          ),
        ),
      ),
      button('plus', 'New sprite', go('new'), { pressed: screen === 'new' }),
      button('open', 'Open a sprite file or PNG', actions.open),
      ...(c
        ? [
            button('compare', 'Compare: before, silhouette, values, reference', go('compare'), { pressed: screen === 'compare' }),
            button('lineup', 'Lineup: all characters side by side', go('lineup'), { pressed: screen === 'lineup' }),
            button('kit', 'Style kit', go('kit'), { pressed: screen === 'kit' }),
            button('save', 'Save or export', openMenu, { className: 'px-save' }),
          ]
        : []),
    )
    const tabs = top.querySelector('.px-tabs')
    tabs.scrollLeft = scrolled
    tabs.querySelector('[data-on]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })

    if (screen === 'empty') {
      empty.replaceChildren(
        el('strong', {}, 'No characters yet'),
        el('p', {}, 'Draw one, or ask Claude to.'),
        el('div', { class: 'px-inline' }, el('button', { type: 'button', class: 'tk-button', onClick: go('new') }, 'New sprite'), button('open', 'Open a sprite file or PNG', actions.open)),
      )
    } else if (screen === 'draw') {
      for (const section of sections) section.update()
    } else if (screen !== 'new' || shown !== 'new') {
      // The new-character form is left alone while it's open, so typing isn't lost.
      const scroll = shown === screen ? other.scrollTop : 0
      other.replaceChildren()
      SCREENS[screen](other, screenDeps)
      other.scrollTop = scroll
    }
    shown = screen
  }

  const unsubscribe = store.subscribe(update)
  const theme = api.themes.onDidChange(update)
  update()

  return () => {
    unsubscribe()
    theme.dispose?.()
    window.removeEventListener('pointerdown', outside)
    for (const section of sections) section.destroy()
    studio.remove()
  }
}
