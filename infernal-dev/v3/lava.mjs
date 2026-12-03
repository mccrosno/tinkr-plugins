const V3 = new URL('../../infernal/v3/', import.meta.url).href
const { createGame } = await import(V3 + 'game.js')
const { LEVELS } = await import(V3 + 'levels.js')
const { parseWorld, LAVA_TEX } = await import(V3 + 'world.js')
let fails = 0
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++ }
for (const id of [2, 3]) {
  const w = parseWorld(LEVELS[id])
  let rows = []
  for (let y = 0; y < w.mh; y++) {
    let r = ''
    for (let x = 0; x < w.mw; x++) {
      const i = y * w.mw + x
      r += w.lava[i] ? '~' : w.tile[i] === 1 ? '#' : w.tile[i] === 0 ? (w.floorH[i] > 1.4 ? '^' : '.') : 'D'
    }
    rows.push(r)
  }
  console.log(LEVELS[id].name + '\n' + rows.join('\n'))
  const n = w.lava.reduce((a, b) => a + b, 0)
  ok(n > 30 && w.lava.every((v, i) => !v || w.floorTex[i] === LAVA_TEX), `${LEVELS[id].name}: ${n} lava cells, all textured`)
}
// Standing in lava hurts about 15 a second; stepping out stops it.
const game = createGame({ levels: LEVELS, settings: () => ({ difficulty: 'normal' }) })
game.loadLevel(2)
const G = game.G, p = G.sim.player
G.ents = G.ents.filter((e) => e.type !== "enemy"); p.x = 25.5; p.y = 14.5; p.z = 0.5
for (let t = 0; t < 2; t += 1 / 60) game.step(1 / 60, {})
ok(G.p.hp < 100 && G.p.hp >= 65 && G.p.hp <= 75, `2 s in lava: hp ${G.p.hp}`)
const hp = G.p.hp
p.x = 23.5
for (let t = 0; t < 1; t += 1 / 60) game.step(1 / 60, {})
ok(G.p.hp === hp, 'on the rim it stops')
process.exit(fails ? 1 : 0)
