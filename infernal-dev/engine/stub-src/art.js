// STUB art.js for engine tests: the real art.js (copied as art-real.js) plus the v0.3 exports from SPEC-v3,
// with checks on what the engine passes them.
export * from './art-real.js'
import * as R from './art-real.js'

const LOG = (globalThis.__ART_LOG ||= { chaingun: 0, launcher: 0, bossBar: 0, bar: 0, errors: [] })
const bad = (msg) => { if (LOG.errors.length < 30) LOG.errors.push(msg) }
const fin = (name, ...a) => a.forEach((v, i) => { if (typeof v !== 'number' || !Number.isFinite(v)) bad(`${name} arg ${i} = ${v}`) })

const solid = (n, c) => new Uint32Array(n).fill(c)
export function buildTextures() {
  const t = R.buildTextures()
  while (t.walls.length < 13) t.walls.push(solid(64 * 64, 0xff4060a0))
  while (t.floors.length < 6) t.floors.push(solid(64 * 64, 0xff1060ff))
  return t
}

const KEYS = [
  ...['walk0', 'walk1', 'wind', 'lunge', 'pain', 'die0', 'die1', 'die2'].map((f) => 'hound_' + f),
  ...['walk0', 'walk1', 'aim', 'fire', 'pain', 'die0', 'die1', 'die2'].map((f) => 'brute_' + f),
  ...['walk0', 'walk1', 'cast', 'slam', 'pain', 'die0', 'die1', 'die2', 'die3'].map((f) => 'boss_' + f),
  'slag0', 'slag1', 'rocket0', 'rocket1', 'shock0', 'shock1', 'shock2', 'tele0', 'tele1', 'tele2',
  'chaingun', 'launcher', 'rocket', 'rocketbox', 'orb',
]
export function buildSprites() {
  const s = R.buildSprites()
  for (const k of KEYS) {
    if (s[k]) continue
    const size = k.startsWith('boss') ? 128 : ['chaingun', 'launcher', 'rocket', 'rocketbox', 'orb'].includes(k) ? 64 : 96
    const d = new Uint32Array(size * size)
    for (let y = size >> 2; y < size; y++) for (let x = size >> 2; x < size - (size >> 2); x++) d[y * size + x] = 0xff2040c0
    s[k] = { s: size, d }
  }
  return s
}

export function drawChaingun(g, cx, by, u, spin, firing) {
  LOG.chaingun++
  fin('drawChaingun', cx, by, u, spin)
  if (!(spin >= 0 && spin <= 1)) bad(`drawChaingun spin ${spin}`)
  if (typeof firing !== 'boolean') bad(`drawChaingun firing ${firing}`)
  g.fillStyle = '#555'
  g.fillRect(cx - 10 * u, by - 70 * u, 20 * u, 70 * u)
}
export function drawLauncher(g, cx, by, u, recoil) {
  LOG.launcher++
  fin('drawLauncher', cx, by, u, recoil)
  if (!(recoil >= 0 && recoil <= 1)) bad(`drawLauncher recoil ${recoil}`)
  g.fillStyle = '#444'
  g.fillRect(cx - 12 * u, by - 80 * u, 24 * u, 80 * u)
}
export function drawBossBar(g, x, y, w, frac, name, t) {
  LOG.bossBar++
  fin('drawBossBar', x, y, w, frac, t)
  if (!(frac >= 0 && frac <= 1)) bad(`drawBossBar frac ${frac}`)
  if (typeof name !== 'string') bad('drawBossBar name')
  g.fillRect(x, y, w * frac, 6)
}
export function drawStatusBar(g, st) {
  LOG.bar++
  if (!Array.isArray(st.owned) || st.owned.length !== 5) bad(`status owned ${st.owned}`)
  if (!(st.weapon >= 1 && st.weapon <= 5)) bad(`status weapon ${st.weapon}`)
  for (const k of ['rockets', 'maxRockets', 'bullets', 'shells', 'hp', 'armor', 'hurtDirT']) fin('status.' + k, st[k])
  if (st.hurtDir !== null && !(Math.abs(st.hurtDir) <= Math.PI + 1e-9)) bad(`status hurtDir ${st.hurtDir}`)
  if (!(st.hurtDirT >= 0 && st.hurtDirT <= 1)) bad(`status hurtDirT ${st.hurtDirT}`)
  if (st.weapon === 1 ? st.ammo !== null : typeof st.ammo !== 'number') bad(`status ammo ${st.ammo} for weapon ${st.weapon}`)
  LOG.lastBar = { ...st }
  return R.drawStatusBar(g, st)
}
