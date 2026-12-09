/** @param {import('../tinkr-api').TinkrApi} api */
import { createStore } from './store.js'
import { registerTools } from './agent-tools.js'
import { mountStudio } from './ui/studio.js'
import { CSS } from './styles.js'

let store = null

export async function activate(api) {
  api.styles.add(CSS)
  store = await createStore(api)
  registerTools(api, store)

  api.panels.register({
    id: 'panel',
    title: 'Pixel Studio',
    location: 'right',
    icon: 'M4 4h6v6H4zM14 4h6v6h-6zM9 14h6v6H9zM10 10h4v4h-4z',
    multiple: true,
    mount: (el, ctx) => {
      // The first panel follows what Claude draws; a copy keeps its own character.
      if (!ctx.id.includes('#')) return mountStudio(el, { api, store })
      const panel = store.forPanel(ctx.id)
      const retitle = () => ctx.setTitle(panel.active()?.name ?? 'Pixel Studio')
      const stop = panel.subscribe(retitle)
      retitle()
      const unmount = mountStudio(el, { api, store: panel })
      return () => {
        stop()
        unmount()
      }
    },
  })

  api.commands.register({
    id: 'open',
    title: 'Pixel Studio: open',
    keybinding: 'Ctrl+Alt+P',
    run: () => api.layout.show('pixel-studio.panel'),
  })

  api.settings.onDidChange((key) => {
    if (key !== 'grid') return
    store.view.grid = api.settings.get('grid') !== false
    store.emit()
  })
}

export const deactivate = () => store?.flush()
