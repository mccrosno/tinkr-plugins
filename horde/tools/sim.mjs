// Headless balance and speed check:
//   node tools/sim.mjs [runs] [claudeTarget 0-1] [hero] [heat 0-3] [skill 0|1] [smart|random] [forgeRank 0-5] [normal|hard|brutal]
// A simple bot kites away from the nearest enemies, drifts towards gems and chests, dashes when cornered, and
// picks upgrades (smart: weapons and the passive that evolves them first; random: anything).
import { Game, STEP, ARENA, DIFFICULTY } from '../game.js'
import { WEAPONS, PASSIVES, WEAPON_IDS, modsFromMeta, DEFAULT_META } from '../data.js'
import { RELIC_IDS } from '../relics.js'

const runs = Number(process.argv[2] || 10)
const claude = Number(process.argv[3] || 0)
const hero = process.argv[4] || 'ember'
const heat = Number(process.argv[5] || 0)
const botSkill = Number(process.argv[6] ?? 1)
const smart = process.argv[7] !== 'random'
const rank = Number(process.argv[8] || 0)
const diff = process.argv[9] || 'normal'
const evolvedStart = process.argv[10] || '' // e.g. bolt,blades,pulse,arc

const ranks = { vigor: rank, might: rank, swift: rank, magnet: rank, learn: rank, greed: rank, reroll: Math.min(3, rank), revive: 0 }
const mods = modsFromMeta({ ...DEFAULT_META, ranks })
const g = new Game()
g.setView(360, 520)
const rows = []
let minHp = 1, stepMs = 0, steps = 0, worst = 0

function scoreChoice(c) {
  if (c.k === 'heal') return 0
  if (c.k === 'r') return 5
  if (c.k === 'w') {
    if (c.isNew) return g.wOrder.length < 3 ? 9 : 5
    return 7 + c.lv * 0.1
  }
  // passives: ones that evolve a carried weapon first, then the useful stats
  for (const id of g.wOrder) if (WEAPONS[id].evo.passive === c.id) return c.isNew ? 8 : 4
  const base = { might: 6, haste: 6, vitality: 5, fortune: 4, reach: 4, growth: 3, swift: 3, magnet: 2, armor: 5, leech: 3, edge: 3 }
  return (base[c.id] || 2) - c.lv * 0.5
}

for (let r = 0; r < runs; r++) {
  g.reset({ hero, heat, diff: DIFFICULTY[diff], mods, relics: process.env.COMMONS ? undefined : RELIC_IDS, keepsakes: (process.env.KEEP || '').split(',').filter(Boolean), startWeapon: process.env.START || '', weapons: [...DEFAULT_META.weapons, 'arc', 'glaive', 'meteor', ...(process.env.NONEW ? [] : ['water', 'crows', 'beam', 'trail', 'chime'])] })
  g.claudeTarget = claude
  for (const id of (process.env.RELICS || '').split(',').filter(Boolean)) { g.applyChoice({ k: 'r', id }) } // RELICS=salt,wax,... starts the run holding them
  if (evolvedStart) { // late-game stress test: start as a finished build (4 weapons at 8, evolved, with their passives)
    g.wOrder.length = 0; g.wl = {}; g.wev = {}; g.wcd = {}
    for (const id of evolvedStart.split(',')) { g.addWeapon(id); g.wl[id] = 8; g.wev[id] = true; g.evolutions++; g.pl[WEAPONS[id].evo.passive] = 3; if (!g.pOrder.includes(WEAPONS[id].evo.passive)) g.pOrder.push(WEAPONS[id].evo.passive) }
    g.recalc(); g.php = g.pmax; g.t = Number(process.argv[11] || 0); g.level = 25; g.need = g.needFor(25)
  }
  let safety = 0
  while (g.state !== 'over' && g.t < 420 && safety++ < 60 * 600) {
    if (g.state === 'levelup') {
      let idx = Math.floor(Math.random() * g.choices.length)
      if (smart) { let best = -1; g.choices.forEach((c, k) => { const s = scoreChoice(c); if (s > best) { best = s; idx = k } }) }
      g.pick(idx); continue
    }
    if (g.state === 'relic') { g.pick(Math.floor(Math.random() * g.choices.length)); continue }
    let ax = 0, ay = 0, crowd = 0
    if (botSkill > 0) {
      for (let i = 0; i < g.n; i++) {
        const dx = g.px - g.ex[i], dy = g.py - g.ey[i]
        const d2 = dx * dx + dy * dy
        if (d2 < 150 * 150) { const d = Math.sqrt(d2) || 1; const w = (150 - d) / 150; ax += (dx / d) * w * w; ay += (dy / d) * w * w; if (d < 40) crowd++ }
      }
      for (let b = 0; b < g.bn; b++) {
        const dx = g.px - g.bx[b], dy = g.py - g.by[b]
        const d2 = dx * dx + dy * dy
        if (d2 < 70 * 70) { const d = Math.sqrt(d2) || 1; ax += (dx / d) * 1.5; ay += (dy / d) * 1.5 }
      }
      let best = 1e9, bx = 0, by = 0
      for (let i = 0; i < g.gn; i++) {
        const dx = g.gx[i] - g.px, dy = g.gy[i] - g.py
        const d2 = dx * dx + dy * dy
        if (d2 < best) { best = d2; bx = dx; by = dy }
      }
      if (best < 220 * 220) { const d = Math.sqrt(best) || 1; ax += (bx / d) * 0.35; ay += (by / d) * 0.35 }
      for (let i = 0; i < g.chn; i++) { // a person goes for the chest
        const dx = g.cx_[i] - g.px, dy = g.cy_[i] - g.py, d = Math.hypot(dx, dy) || 1
        if (d < 420) { ax += (dx / d) * 0.8; ay += (dy / d) * 0.8 }
      }
      const m = 160
      if (g.px < m) ax += (m - g.px) / m; if (g.px > ARENA - m) ax -= (g.px - (ARENA - m)) / m
      if (g.py < m) ay += (m - g.py) / m; if (g.py > ARENA - m) ay -= (g.py - (ARENA - m)) / m
      ax += (ARENA / 2 - g.px) / ARENA * 0.4; ay += (ARENA / 2 - g.py) / ARENA * 0.4
      if (crowd >= 4 && g.dashCd <= 0) g.dash()
      if (crowd >= 6 && g.spCd <= 0) g.special() // the hero's special, used when crowded
    }
    g.kx = ax; g.ky = ay
    const t0 = performance.now()
    g.step(STEP)
    const dt = performance.now() - t0
    minHp = Math.min(minHp, g.php / g.pmax)
    stepMs += dt; steps++; if (dt > worst) worst = dt
    g.evN = 0
  }
  if (g.state !== 'over') g.finish(false)
  rows.push({
    run: r + 1, time: Math.round(g.t), won: g.won, kills: g.kills, level: g.level, peak: g.peak, relics: g.relicCount(),
    bosses: g.bossKills, score: g.score, embers: g.embers,
    build: g.wOrder.map((id) => `${id}${g.wl[id]}${g.wev[id] ? '*' : ''}`).join(' '),
  })
}

console.table(rows)
const avg = (k) => (rows.reduce((a, x) => a + x[k], 0) / rows.length).toFixed(1)
console.log(`hero=${hero} heat=${heat} claude=${claude} forgeRank=${rank} skill=${botSkill} ${smart ? 'smart' : 'random'} runs=${runs}`)
console.log(`avg time ${avg('time')}s | wins ${rows.filter((x) => x.won).length}/${rows.length} | avg kills ${avg('kills')} | avg level ${avg('level')} | avg peak enemies ${avg('peak')} | avg relics ${avg('relics')} | avg embers ${avg('embers')}`)
console.log(`lowest health reached across all runs: ${(minHp * 100).toFixed(0)}%`)
console.log(`step cost: avg ${(stepMs / steps).toFixed(3)} ms, worst ${worst.toFixed(2)} ms over ${steps} steps`)
void PASSIVES; void WEAPON_IDS
