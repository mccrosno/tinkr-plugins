const V3 = new URL('../../infernal/v3/', import.meta.url).href
const { createGame } = await import(V3 + 'game.js')
const { LEVELS } = await import(V3 + 'levels.js')
const game = createGame({ levels: LEVELS, settings: () => ({ difficulty: 'normal' }) })
game.loadLevel(1)
const G = game.G, p = G.sim.player
G.ents = G.ents.filter((e) => e.type !== 'enemy')
p.x = 46.5; p.y = 20.5; p.z = 1
let fails = 0
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++ }
const seen = []
for (let t = 0; t < 30 && G.lockdowns[0].state !== 'done'; t += 1 / 60) {
  game.step(1 / 60, {})
  G.p.hp = 100
  const alive = G.ents.filter((e) => e.type === 'enemy' && e.state !== 'dead')
  for (const e of alive) if (!e.noted) { e.noted = true; seen.push(`${e.kind}@${e.x.toFixed(1)},${e.y.toFixed(1)} z${e.z}`) }
  // Kill each wave a second after it appears.
  for (const e of alive) { e.age = (e.age || 0) + 1 / 60; if (e.age > 1) game.hurtEnemy(e, 999) }
}
console.log(seen.join('\n'))
ok(G.lockdowns[0].state === 'done', `lockdown finished (${G.lockdowns[0].state})`)
ok(seen.filter((s) => s.startsWith('cultist') && s.endsWith('z2')).length === 4, 'four cultists appeared on the balcony')
process.exit(fails ? 1 : 0)
