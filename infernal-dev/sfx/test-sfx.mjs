// Renders every SFX entry, checks it numerically and writes the new ones as WAVs.
// node test-sfx.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const sfxPath = join(here, '..', '..', 'infernal', 'extended', 'sfx.js')
const { SFX, renderSfx } = await import(pathToFileURL(sfxPath).href)

const RATE = 44100
const NEW = {
  houndSight: [0.2, 1.0], houndPain: [0.08, 0.4], houndDeath: [0.3, 1.2], houndLunge: [0.15, 0.6], houndBite: [0.05, 0.4],
  bruteSight: [0.5, 1.6], brutePain: [0.15, 0.6], bruteDeath: [0.8, 2.0], bruteFire: [0.25, 0.9], bruteStomp: [0.2, 0.8], slagHit: [0.2, 0.9],
  bossSight: [1.2, 3.0], bossPain: [0.3, 1.0], bossDeath: [1.8, 3.5], bossCast: [0.5, 1.3], bossSlam: [0.6, 2.0], bossSummon: [0.8, 2.0],
  chaingun: [0.03, 0.12], chaingunSpin: [0.2, 0.3], launcher: [0.25, 0.8], rocketHit: [0.8, 2.0],
  teleport: [0.4, 1.0], trapDoor: [0.5, 1.3], lavaHurt: [0.1, 0.35], orbPickup: [0.5, 1.3], arenaLock: [0.8, 2.2], arenaClear: [0.3, 1.0],
}

function stats(x) {
  let peak = 0, sum = 0, bad = 0, zc = 0, lowE = 0, lp = 0
  const a = 1 - Math.exp((-2 * Math.PI * 200) / RATE)
  for (let i = 0; i < x.length; i++) {
    const v = x[i]
    if (!Number.isFinite(v) || v < -1 || v > 1) bad++
    peak = Math.max(peak, Math.abs(v))
    sum += v * v
    if (i && (v >= 0) !== (x[i - 1] >= 0)) zc++
    lp += a * (v - lp)
    lowE += lp * lp
  }
  let tail = 0
  for (let i = Math.max(0, x.length - Math.round(0.005 * RATE)); i < x.length; i++) tail = Math.max(tail, Math.abs(x[i]))
  return {
    dur: x.length / RATE, peak, rms: Math.sqrt(sum / x.length), bad,
    zcHz: (zc / 2) / (x.length / RATE), // rough brightness
    low: sum ? lowE / sum : 0, // share of energy under ~200 Hz
    tail,
  }
}

function wav(samples) {
  const n = samples.length
  const buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8)
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(RATE, 24); buf.writeUInt32LE(RATE * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2)
  return buf
}

mkdirSync(here, { recursive: true })
const missing = Object.keys(NEW).filter((k) => !SFX[k])
const failures = []
const rows = []
const all = []
const gap = new Float32Array(Math.round(0.4 * RATE))
for (const name of Object.keys(SFX)) {
  const t0 = performance.now()
  const x = renderSfx(SFX[name], RATE)
  const ms = performance.now() - t0
  const s = stats(x)
  const isNew = name in NEW
  const problems = []
  if (s.bad) problems.push(`${s.bad} samples non-finite or out of range`)
  if (s.rms < 0.01) problems.push(`too quiet (rms ${s.rms.toFixed(4)})`)
  if (Math.abs(s.peak - SFX[name].peak) > 0.01) problems.push(`peak ${s.peak.toFixed(3)} != ${SFX[name].peak}`)
  if (isNew) {
    const [lo, hi] = NEW[name]
    if (s.dur < lo || s.dur > hi) problems.push(`duration ${s.dur.toFixed(3)} outside ${lo}-${hi}`)
    if (s.tail > 0.05) problems.push(`ends abruptly (last 5 ms max ${s.tail.toFixed(3)})`)
    writeFileSync(join(here, `${name}.wav`), wav(x))
    all.push(x, gap)
  }
  if (problems.length) failures.push(`${name}: ${problems.join('; ')}`)
  rows.push(`${isNew ? '+' : ' '} ${name.padEnd(13)} dur ${s.dur.toFixed(3)}s  peak ${s.peak.toFixed(2)}  rms ${s.rms.toFixed(3)}  crest ${(s.peak / s.rms).toFixed(1)}  zc ${Math.round(s.zcHz).toString().padStart(5)}Hz  low ${(s.low * 100).toFixed(0).padStart(3)}%  tail ${s.tail.toFixed(3)}  ${ms.toFixed(1)}ms`)
}
console.log(rows.join('\n'))
const total = all.reduce((n, a) => n + a.length, 0)
const combined = new Float32Array(total)
let o = 0
for (const a of all) { combined.set(a, o); o += a.length }
writeFileSync(join(here, '_all-new.wav'), wav(combined))
console.log(`\n_all-new.wav: ${(total / RATE).toFixed(2)} s, order: ${Object.keys(NEW).join(', ')}`)
if (missing.length) console.log('MISSING:', missing.join(', '))
if (failures.length) { console.log('FAILURES:\n' + failures.join('\n')); process.exitCode = 1 } else console.log('All checks passed.')
