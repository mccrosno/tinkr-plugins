const V3 = new URL('../../infernal/v3/', import.meta.url).href
const { createGame } = await import(V3 + 'game.js')
const { LEVELS } = await import(V3 + 'levels.js')
for (let lv = 0; lv < 4; lv++) {
  const game = createGame({ levels: LEVELS, settings: () => ({ difficulty: 'normal' }) })
  const t0 = performance.now(); game.loadLevel(lv); const t1 = performance.now()
  let worst = 0, total = 0
  for (let i = 0; i < 1200; i++) {
    const a = performance.now()
    game.step(1 / 60, { forward: Math.sin(i / 40), strafe: Math.cos(i / 70), turn: 0.3, fire: i % 30 === 0 })
    game.G.p.hp = 100; game.G.state = 'play'
    const d = performance.now() - a; total += d; worst = Math.max(worst, d)
    game.drainEvents()
  }
  console.log(LEVELS[lv].id, `load ${(t1 - t0).toFixed(0)} ms, step avg ${(total / 1200).toFixed(2)} ms, worst ${worst.toFixed(1)} ms, ents ${game.G.ents.length}`)
}
