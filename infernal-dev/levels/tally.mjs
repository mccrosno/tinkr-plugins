// Enemy HP vs ammo damage, per level, with ammo carried from level to level.
export const HP = { c: 20, f: 60, u: 35, z: 220, Q: 2000 }
export const NAMES = { c: 'cultist', f: 'fiend', u: 'hound', z: 'brute', Q: 'boss' }
const AMMO = { a: ['bullets', 10], A: ['bullets', 50], G: ['bullets', 20], s: ['shells', 4], S: ['shells', 8], e: ['rockets', 1], E: ['rockets', 5], L: ['rockets', 2] }
const HEALTH = { h: 10, H: 25, O: 100 }
const ARMOR = { v: 100, w: 10 }
const MAX = { bullets: 200, shells: 50, rockets: 50 }
const THING_CH = 'PcfuzQolhHaAsSvwrbyGLeEO+'
const FLOOR_CH = '.,*~'
// Average damage per unit of ammo: pistol 12, chaingun 9.5, shotgun 59 (all pellets), rocket 100 (40 + splash).
export const DMG = { pistol: 12, chaingun: 9.5, shells: 59, rockets: 100 }
// The boss summons hounds in phase 2; budget for this many.
const BOSS_SUMMONS = 6

export function floorOf(rows, x, y) {
  let k = x - 1
  while (k >= 0 && THING_CH.includes(rows[y][k])) k--
  return k >= 0 && FLOOR_CH.includes(rows[y][k]) ? rows[y][k] : '.'
}

export function tallyLevel(def) {
  const rows = def.rows
  const enemies = {}
  const path = { bullets: 0, shells: 0, rockets: 0, health: 0, armor: 0 }
  const secret = { bullets: 0, shells: 0, rockets: 0, health: 0, armor: 0 }
  const weapons = []
  const add = (ch) => (enemies[ch] = (enemies[ch] || 0) + 1)
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]
      if (!THING_CH.includes(ch)) continue
      if (HP[ch]) add(ch)
      const pool = floorOf(rows, x, y) === '*' ? secret : path
      if (AMMO[ch]) pool[AMMO[ch][0]] += AMMO[ch][1]
      if (HEALTH[ch]) pool.health += HEALTH[ch]
      if (ARMOR[ch]) pool.armor += ARMOR[ch]
      if (ch === 'S') weapons.push('shotgun')
      if (ch === 'G') weapons.push('chaingun')
      if (ch === 'L') weapons.push('launcher')
    }
  })
  for (const tr of def.triggers ?? []) for (const s of tr.spawn ?? []) add(s.ch)
  let hp = 0
  for (const [ch, k] of Object.entries(enemies)) hp += HP[ch] * k
  if (enemies.Q) hp += BOSS_SUMMONS * HP.u
  return { enemies, hp, path, secret, weapons }
}

// Walks the episode: the player starts with 50 bullets, pistol and fist; each level's need is
// its enemy HP; spending is proportional across ammo types; whatever is left carries over.
export function tallyEpisode(levels, withSecrets = false) {
  let carry = { bullets: 50, shells: 0, rockets: 0 }
  const owned = { shotgun: false, chaingun: false, launcher: false }
  return levels.map((def) => {
    const t = tallyLevel(def)
    for (const w of t.weapons) owned[w] = true
    const pool = {}
    for (const k of ['bullets', 'shells', 'rockets']) {
      pool[k] = Math.min(MAX[k], carry[k] + t.path[k] + (withSecrets ? t.secret[k] : 0))
    }
    const per = {
      bullets: owned.chaingun ? DMG.chaingun : DMG.pistol,
      shells: owned.shotgun ? DMG.shells : 0,
      rockets: owned.launcher ? DMG.rockets : 0,
    }
    const dmg = pool.bullets * per.bullets + pool.shells * per.shells + pool.rockets * per.rockets
    const ratio = dmg / t.hp
    const f = Math.min(1, t.hp / dmg)
    const start = carry
    carry = {}
    for (const k of ['bullets', 'shells', 'rockets']) carry[k] = per[k] ? Math.round(pool[k] * (1 - f)) : pool[k]
    return { name: def.name, ...t, start, pool, dmg: Math.round(dmg), ratio, leftover: carry }
  })
}

export function describe(t, ts) {
  const en = Object.entries(t.enemies).map(([ch, k]) => `${k} ${NAMES[ch]}${k > 1 ? 's' : ''}`).join(', ')
  const lines = [
    `Enemies: ${en} = ${t.hp} HP${t.enemies.Q ? ` (includes ${BOSS_SUMMONS} summoned hounds)` : ''}.`,
    `Ammo on the main path: ${t.path.bullets} bullets, ${t.path.shells} shells, ${t.path.rockets} rockets; in secrets: ${t.secret.bullets}/${t.secret.shells}/${t.secret.rockets}.`,
    `Carried in (estimate): ${t.start.bullets}/${t.start.shells}/${t.start.rockets}. Damage available ${t.dmg} vs ${t.hp} HP: ratio ${t.ratio.toFixed(2)} (${ts.ratio.toFixed(2)} with secrets).`,
    `Health on the path: ${t.path.health} HP, ${t.path.armor} armor; in secrets: ${t.secret.health} HP, ${t.secret.armor} armor.`,
  ]
  return lines
}
