// The panel: a top bar, and under it one screen. To add a screen, add it to SCREENS and a
// button in the top bar.

import { el, button, icon } from './dom.js'
import { createActions } from './actions.js'
import { mountDraw } from './draw.js'
import { mountTimeline } from './timeline.js'
import * as views from './views.js'

const SCREENS = { compare: views.compare, tile: views.tile, lineup: views.lineup, kit: views.kit, lessons: views.lessons, new: views.create }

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

  // Items are [icon, label, run] (a falsy entry is a divider; a fourth value 'danger' reddens it).
  // With a point the menu opens there (a right-click); without, under the top bar's button.
  function openMenu(items, point) {
    closeMenu()
    menu = el(
      'div',
      { class: 'tk-menu px-menu', role: 'menu' },
      items.map((entry) =>
        entry
          ? el('button', { type: 'button', role: 'menuitem', class: `tk-menu-item ${entry[3] === 'danger' ? 'px-danger' : ''}`, onClick: () => { closeMenu(); entry[2]() } }, el('span', {}, entry[1]), icon(entry[0]))
          : el('hr'),
      ),
    )
    studio.append(menu)
    if (point) {
      const area = studio.getBoundingClientRect()
      const size = menu.getBoundingClientRect()
      menu.style.right = 'auto'
      menu.style.left = `${Math.max(2, Math.min(point.x - area.left, area.width - size.width - 2))}px`
      menu.style.top = `${Math.max(2, Math.min(point.y - area.top, area.height - size.height - 2))}px`
    }
    menu.querySelector('button')?.focus()
  }
  const toggleMenu = (items) => (menu ? closeMenu() : openMenu(items))
  const outside = (event) => {
    if (menu && !menu.contains(event.target) && !event.target.closest('.px-menu-button')) closeMenu()
  }
  const escape = (event) => event.key === 'Escape' && menu && closeMenu()
  window.addEventListener('pointerdown', outside)
  window.addEventListener('keydown', escape)

  const saveItems = (c) => [['save', 'Save sprite file…', () => actions.save(c)], ['image', 'Export PNG sheet…', () => actions.exportPng(c)]]
  const tabItems = (c, active) => [
    ...(active ? [] : [['pencil', 'Open', () => { view.screen = 'draw'; store.select(c) }]]),
    ['x', 'Close tab', () => store.close([c])],
    ['rename', 'Rename…', () => actions.rename(c)],
    ['copy', 'Duplicate', () => actions.duplicate(c)],
    ...saveItems(c),
    null,
    ['trash', 'Delete…', () => actions.remove(c), 'danger'],
  ]

  function update() {
    const c = store.active()
    const closed = store.doc.characters.filter((k) => k.closed)
    const screen = !c && view.screen !== 'new' ? 'empty' : view.screen
    top.hidden = screen === 'empty' && !closed.length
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
        store.tabs().map((item) =>
          el(
            'span',
            {
              class: 'px-tab', 'data-on': item === c ? '' : undefined,
              onContextmenu: (event) => {
                event.preventDefault()
                openMenu(tabItems(item, item === c), { x: event.clientX, y: event.clientY })
              },
            },
            el('button', { type: 'button', class: 'px-name', title: `${item.name} · ${item.w}×${item.h}`, 'aria-pressed': String(item === c), onClick: () => { view.screen = 'draw'; store.select(item) } }, item.name),
            item === c ? button('x', `Close ${item.name}`, () => store.close([item]), { className: 'px-close' }) : '',
            item === c ? button('trash', `Delete ${item.name}`, () => actions.remove(item), { className: 'px-delete' }) : '',
          ),
        ),
      ),
      button('plus', 'New sprite', go('new'), { pressed: screen === 'new' }),
      // Wide: every button. Small: just the ones above, plus a menu holding the rest.
      el(
        'span',
        { class: 'px-extras' },
        button('open', 'Open a sprite file or PNG', actions.open),
        ...(c
          ? [
              button('compare', 'Compare: before, silhouette, values, reference', go('compare'), { pressed: screen === 'compare' }),
              button('tile', 'Tile: repeat the sprite to check its seams', go('tile'), { pressed: screen === 'tile' }),
              button('lineup', 'Lineup: all characters side by side', go('lineup'), { pressed: screen === 'lineup' }),
              button('kit', 'Style kit', go('kit'), { pressed: screen === 'kit' }),
              button('lessons', 'Lessons Claude has learned', go('lessons'), { pressed: screen === 'lessons' }),
              button('save', 'Save or export', () => toggleMenu(saveItems(c)), { className: 'px-menu-button' }),
            ]
          : []),
      ),
      el(
        'span',
        { class: 'px-more' },
        button('more', 'More', () => toggleMenu([
          // Wide: the other buttons are already in the bar, so the menu is about tabs.
          ...(studio.getBoundingClientRect().width > 560
            ? []
            : [
                ['open', 'Open a file…', actions.open],
                ...(c
                  ? [
                      ['compare', 'Compare', go('compare')],
                      ['tile', 'Tile (seams)', go('tile')],
                ['lineup', 'Lineup', go('lineup')],
                      ['kit', 'Style kit', go('kit')],
                      ['lessons', 'Lessons', go('lessons')],
                      null,
                      ...saveItems(c),
                    ]
                  : []),
                null,
              ]),
          ...(store.doc.characters.length ? [['save', 'Save all sprites', actions.saveAll]] : []),
          null,
          ...(c ? [['x', `Close all tabs (${store.tabs().length})`, () => store.close(store.doc.characters)]] : []),
          ...closed.slice(0, 8).map((k) => ['pencil', `Reopen ${k.name}`, () => { view.screen = 'draw'; store.select(k) }]),
          ...(closed.length > 8 ? [['pencil', `Reopen all ${closed.length} closed`, () => store.reopen(closed)]] : closed.length > 1 ? [['pencil', 'Reopen all closed', () => store.reopen(closed)]] : []),
          ...(!c && !closed.length ? [['open', 'Open a file…', actions.open]] : []),
        ]), { className: 'px-menu-button' }),
      ),
    )
    const tabs = top.querySelector('.px-tabs')
    tabs.scrollLeft = scrolled
    tabs.querySelector('[data-on]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })

    if (screen === 'empty') {
      empty.replaceChildren(
        el('strong', {}, store.doc.characters.length ? 'All tabs are closed' : 'No characters yet'),
        el('p', {}, store.doc.characters.length ? 'Reopen one from the … menu, or open or start another.' : 'Draw one, or ask Claude to.'),
        el(
          'div',
          { class: 'px-actions' },
          el('button', { type: 'button', class: 'px-cta px-primary', onClick: go('new') }, icon('plus'), el('span', {}, 'New sprite')),
          el('button', { type: 'button', class: 'px-cta', onClick: actions.open }, icon('image'), el('span', {}, 'Open a file or PNG…')),
        ),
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
    window.removeEventListener('keydown', escape)
    for (const section of sections) section.destroy()
    studio.remove()
  }
}
