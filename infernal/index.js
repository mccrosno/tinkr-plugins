// Infernal: an original DOOM-style first-person shooter in a Tinkr panel.
// Every texture, sprite, sound and song is generated in code; nothing comes from any existing game.

import { mountPlay } from './v3/play.js'

const ICON = 'M12 2v5M12 17v5M2 12h5M17 12h5M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z'

/** @param {import('../tinkr-api').TinkrApi} api */
export function activate(api) {
  api.panels.register({
    id: 'panel',
    title: 'Infernal',
    location: 'center',
    icon: ICON,
    mount: (el, ctx) => mountPlay(api, el, ctx),
  })
  api.commands.register({
    id: 'open',
    title: 'Infernal: open',
    keybinding: 'Ctrl+Alt+D',
    run: () => api.layout.show('infernal.panel'),
  })
}
