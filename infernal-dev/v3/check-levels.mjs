import { LEVELS } from '../../infernal/v3/levels.js'
import { checkLevel } from '../../infernal/v3/check.js'
let bad = 0
for (const def of LEVELS) {
  const probs = checkLevel(def)
  const items = def.rows.join('').split('').filter((c) => 'hHaAsSvwrby'.includes(c)).length
  console.log(def.id, def.name, 'items:', items, probs.length ? probs : 'ok')
  bad += probs.length
}
process.exit(bad ? 1 : 0)
