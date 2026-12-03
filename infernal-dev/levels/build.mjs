// Builds infernal/levels.js: the header and parser come from parser.part.js, the maps from lv*.mjs.
// Run: node build.mjs   (then node validate.mjs)
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
import { tallyEpisode, describe } from './tally.mjs'
import { classics } from './classic.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const install = process.argv.includes('--install')
const out = install ? join(here, '..', '..', 'infernal', 'levels.js') : join(here, 'levels.out.js')

// 0.2's three maps (classic.mjs) open the episode; the 0.3 maps follow, the first three
// being redraws of them under new names.
const levels = classics()
for (const [file, fn] of [['lv0.mjs', 'outpost'], ['lv1.mjs', 'foundry'], ['lv2.mjs', 'hellGate'], ['lv3.mjs', 'maw']]) {
  if (!existsSync(join(here, file))) { console.warn('skipping', file); continue }
  levels.push((await import('./' + file))[fn]())
}
const defs = levels.map((l) => ({ ...l.meta, rows: l.rows, triggers: l.triggers }))
const plain = tallyEpisode(defs, false)
const secret = tallyEpisode(defs, true)

const HEADER = `// The seven maps of Infernal, and the parser that turns one into grids the game can use.
//
// Legend
//   Walls:  # stone   B brick   M metal   T tech panel   R hell rock   W wood   K flesh   N bone
//   Doors:  D door    1 red-key door   2 blue-key door   3 yellow-key door
//           % secret door (looks like the wall beside it; opens with E)
//           & trap wall (looks like the wall beside it; only a trigger opens it)
//   X       exit switch (a wall you press E on)
//   Floors: . indoor   , outdoor (open sky)   * secret area (counts when you walk in)
//           ~ lava (indoor floor that burns; it glows)
//   Things: P player start   + ceiling lamp   o barrel   l torch (blocks movement, not sight:
//           a torch in a one-cell gap in a wall is a window)
//           Enemies: c cultist   f fiend   u hound   z brute   Q the Warden (boss)
//           Items:   h health vial   H medkit   O blood orb   v armor vest   w armor bonus
//                    a magazine   A ammo box   s shells   e rocket   E box of rockets
//                    S shotgun   G chaingun   L launcher   r red key   b blue key   y yellow key
// A thing stands on the same kind of floor as the nearest floor character to its left.
//
// Triggers (see SPEC-v3.md): coordinates are map cells (x right, y down; rectangles inclusive).
// A spawn's x, y is the cell it appears in; the enemy stands at its center (x + 0.5, y + 0.5).
// An arena lock lists the cells it closes in \`closes\`; the trigger that ends the fight lists
// them again in \`opens\` (as well as anything else it opens).
//
// Balance notes per level count enemies against ammo at Normal, with average damage per unit:
// pistol 12, chaingun 9.5, shotgun 59 (every pellet), rocket 100 (40 direct + splash). Ammo
// carries over between levels; "carried in" assumes the previous level was played to the ratio.

export const T = { FLOOR: 0, WALL: 1, DOOR: 2, SECRET: 3, EXIT: 4, TRAP: 5 }

// Indexes into the wall textures built in art.js.
export const WALL_TEX = { '#': 0, B: 1, M: 2, T: 3, R: 4, W: 5, K: 11, N: 12 }
export const DOOR_TEX = 6 // + lock (0 plain, 1 red, 2 blue, 3 yellow)
export const EXIT_TEX = 10
// Floor and ceiling texture indexes.
export const FLOOR_TEX = { tiles: 0, grate: 1, wood: 2, rock: 3, dirt: 4, lava: 5 }
export const CEIL_TEX = { panel: 0, rock: 1, lamp: 2 }

const MAX_W = 64
const MAX_H = 48
const DOOR_LOCK = { D: 0, 1: 1, 2: 2, 3: 3 }
const FLOOR_CH = '.,*~'
const ENEMY_CH = 'cfuzQ'
const ITEM_CH = 'hHaAsSvwrbyGLeEO'
const THING_CH = 'P+ol' + ENEMY_CH + ITEM_CH
`

const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
const cells = (list) => `[${list.map(([x, y]) => `[${x}, ${y}]`).join(', ')}]`

function trigger(tr) {
  const parts = [`id: ${q(tr.id)}`]
  if (tr.area) parts.push(`area: [${tr.area.join(', ')}]`)
  if (tr.onPickup) parts.push(`onPickup: ${q(tr.onPickup)}`)
  if (tr.onClear) parts.push(`onClear: ${q(tr.onClear)}`)
  if (tr.onKill) parts.push(`onKill: ${q(tr.onKill)}`)
  if (tr.opens) parts.push(`opens: ${cells(tr.opens)}`)
  if (tr.closes) parts.push(`closes: ${cells(tr.closes)}`)
  if (tr.spawn) parts.push(`spawn: [${tr.spawn.map((s) => `{ ch: ${q(s.ch)}, x: ${s.x}, y: ${s.y} }`).join(', ')}]`)
  if (tr.wake) parts.push(`wake: [${tr.wake.join(', ')}]`)
  if (tr.message) parts.push(`message: ${q(tr.message)}`)
  if (tr.music !== undefined) parts.push(`music: ${tr.music}`)
  const one = `      { ${parts.join(', ')} },`
  if (one.length <= 110) return one
  return `      {\n${parts.map((p) => `        ${p},`).join('\n')}\n      },`
}

let body = 'export const LEVELS = [\n'
levels.forEach((l, i) => {
  const mt = l.meta
  body += `  // ${i} ${mt.name} (${l.rows[0].length} x ${l.rows.length})\n`
  for (const line of l.about) body += `  //   ${line}\n`
  for (const line of describe(plain[i], secret[i])) body += `  //   ${line}\n`
  body += '  {\n'
  body += `    name: ${q(mt.name)},\n    music: ${mt.music},\n    ambient: ${mt.ambient},\n`
  body += `    floor: ${q(mt.floor)},\n    ceil: ${q(mt.ceil)},\n    outdoorFloor: ${q(mt.outdoorFloor)},\n`
  body += `    angle: ${mt.angle},\n`
  if (typeof mt.par === 'number') body += `    par: ${mt.par},\n` // 0.2's maps have none
  body += '    rows: [\n'
  for (const r of l.rows) body += `      ${q(r)},\n`
  body += '    ],\n    triggers: [\n'
  for (const tr of l.triggers) body += trigger(tr) + '\n'
  body += '    ],\n  },\n'
})
body += ']\n'

writeFileSync(out, HEADER + '\n' + body + '\n' + readFileSync(join(here, 'parser.part.js'), 'utf8'))
console.log('wrote', out)
