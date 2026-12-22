import { Game } from './game.js'
import { CSS } from './styles.js'
import { registerTools } from './agent-tools.js'

let putAwayTestGame = () => {}
// The game running in the open panel, so Claude's tools can drive what the player sees.
const live = { game: null }

/** @param {import('../tinkr-api').TinkrApi} api */
export function activate(api) {
  api.styles.add(CSS)
  putAwayTestGame = registerTools(api, live)

  const readOpts = () => ({
    seed: api.settings.get('seed'), // only to name the first world, from before there was a list
    showDebug: api.settings.get('showDebug'),
    uiScale: api.settings.get('uiScale'),
    openSettings: () => api.commands.execute('view.pluginSettings', api.plugin.name),
    renderDistance: api.settings.get('renderDistance'),
    farDistance: api.settings.get('farDistance'),
    sensitivity: api.settings.get('sensitivity'),
    rawMouse: api.settings.get('rawMouse'),
    renderScale: api.settings.get('renderScale'),
    fov: api.settings.get('fov'),
    volume: api.settings.get('volume'),
    music: api.settings.get('music'),
    load: (key) => api.settings.get(key),
    save: (key, value) => { api.settings.set(key, value) },
    log: api.log,
  })
  const OPTION_KEYS = new Set(['renderDistance', 'sensitivity', 'fov', 'volume', 'music', 'showDebug', 'uiScale', 'rawMouse', 'renderScale', 'farDistance'])

  api.panels.register({
    id: 'panel',
    title: 'Voxel Valley',
    location: 'center',
    icon: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12L4 7.5M12 12v9',
    mount(el, ctx) {
      const game = new Game(el, readOpts())
      live.game = game
      game.setVisible(ctx.visible)
      const vis = ctx.onDidChangeVisibility((v) => game.setVisible(v))
      const set = api.settings.onDidChange((key) => { if (OPTION_KEYS.has(key)) game.setOptions(readOpts()) })
      return () => { vis.dispose(); set.dispose(); if (live.game === game) live.game = null; game.dispose() }
    },
  })

  api.commands.register({
    id: 'open',
    title: 'Voxel Valley: open',
    run: () => api.layout.show('voxel-valley.panel'),
  })
}

export function deactivate() {
  putAwayTestGame()
}
