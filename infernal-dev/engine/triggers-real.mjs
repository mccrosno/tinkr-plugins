import fs from 'node:fs'
import * as FB from './fakebrowser.mjs'
FB.install()
const real = new URL('../../infernal/extended/', import.meta.url)
const pj = JSON.parse(fs.readFileSync(new URL('../plugin.json', real) /* the plugin's manifest, one folder up */, 'utf8'))
const { api, logs, getPanel } = FB.makeApi(pj)
const mod = await import(new URL('index.js', real).href)
const LV = await import(new URL('levels.js', real).href)
mod.activate(api)
const M = FB.mountPanel(getPanel()); const H = M.hook; H.setFocused(true)
for (let L = 0; L < LV.LEVELS.length; L++) {
  H.loadLevel(L, { hp: 100, armor: 0, bullets: 200, shells: 50, rockets: 50, owned: [1,1,1,1,1].map(Boolean), weapon: 2 })
  const g = H.G
  const trs = g.triggers
  for (let round = 0; round < 12; round++) {
    for (const tr of trs) if (!g.fired.has(tr.id) && Array.isArray(tr.area)) { g.p.x = Math.min(tr.area[0], tr.area[2]) + 0.5; g.p.y = Math.min(tr.area[1], tr.area[3]) + 0.5; for (let i = 0; i < 3; i++) { g.p.hp = 100; H.update(1/60) } }
    for (const tr of trs) if (!g.fired.has(tr.id) && tr.onPickup) { const it = g.ents.find((e) => e.type === 'item' && e.ch === tr.onPickup); if (it) { g.p.x = it.x; g.p.y = it.y; for (let i = 0; i < 3; i++) { g.p.hp = 100; H.update(1/60) } } }
    for (const e of g.ents) if (e.type === 'enemy') H.hurtEnemy(e, 99999)
    for (let i = 0; i < 90; i++) { g.p.hp = 100; H.update(1/60) }
  }
  const unfired = trs.filter((t) => !g.fired.has(t.id)).map((t) => t.id)
  const traps = [...g.tile].filter((t) => t === (LV.T.TRAP ?? 5)).length
  console.log(`${g.def.name}: ${g.mw}x${g.mh}, ${trs.length} triggers, unfired: ${unfired.join(',') || 'none'}, traps left: ${traps}, lava cells: ${g.hazard.reduce((a, b) => a + b, 0)}, par ${g.def.par}, music ${g.def.music}, state ${g.state}`)
}
console.log('warnings:', [...new Set(logs.warn)].join(' | ') || 'none', 'errors:', logs.error.length)
