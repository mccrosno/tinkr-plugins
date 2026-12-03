const V3 = new URL('../../infernal/v3/', import.meta.url).href
const { createGame } = await import(V3 + 'game.js')
const { LEVELS } = await import(V3 + 'levels.js')
const game = createGame({ levels: LEVELS, settings: () => ({ difficulty: 'normal' }) })
const go = (x, y, secs = 0.5) => { const p = game.G.sim.player; p.x = x + 0.5; p.y = y + 0.5; p.z = game.G.world.floorH[y * game.G.world.mw + x]; for (let t = 0; t < secs; t += 1 / 60) { game.step(1 / 60, {}); game.G.p.hp = 100 } }
let fails = 0
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++ }
// 1-2: no shotgun at the start; picking it up gives it, switches to it, and opens the kennels.
game.loadLevel(1)
const G = game.G
ok(!G.p.owned[2] && G.p.shells === 0, '1-2 starts without the shotgun')
const awakeHounds = () => G.ents.filter((e) => e.kind === 'hound' && e.tag === 'g' && e.awake).length
ok(awakeHounds() === 0, 'kennel hounds asleep before')
go(34, 19, 1)
ok(G.p.owned[2] && G.p.shells === 8, `shotgun picked up (shells ${G.p.shells})`)
ok(awakeHounds() === 3, `kennel hounds woke (${awakeHounds()})`)
// 1-1: the red keycard rolls up the storage shutters; the courtyard wakes the ritual.
game.loadLevel(0)
const amb = () => game.G.ents.filter((e) => e.tag === 'g' && e.awake).length
ok(amb() === 0, '1-1 closet cultists asleep before')
go(14, 5, 1)
ok(amb() === 2, `1-1 closet cultists woke (${amb()})`)
process.exit(fails ? 1 : 0)
