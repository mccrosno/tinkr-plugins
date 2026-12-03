// Prototype 2: modern industrial/djent metal, rendered to a WAV file.
// Low-tuned quad-tracked guitars, synth bass, sub drops, riser, industrial lead, drums.
// Usage: node render2.mjs out.wav
import { writeFileSync } from 'node:fs'

const SR = 44100
const out = process.argv[2]
const BPM = 132
const STEP = 60 / BPM / 4
const ROOT = 30 // F#1, about 46 Hz: the low string of a 9-string tuning
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
const mtof = (m) => 440 * 2 ** ((m - 69) / 12)

// ---- Arrangement --------------------------------------------------------------
// Guitar: semitones above ROOT ('m' = palm-muted chug, '-' = hold, '.' = rest/silence).
const g = (s) => s.trim().split(/\s+/)
const A = [
  g('0m .  .  0m .  .  0m .  .  0m .  .  6  -  -  -'),
  g('0m 0m .  0m 0m .  0m 0m .  0m .  .  1  -  0  -'),
  g('0m .  .  0m .  .  0m .  .  0m .  .  3  -  1  -'),
  g('0m 0m 0m 0m 0m 0m .  .  0m 0m 0m 0m 6  -  12 -'),
]
const B = [
  g('0m .  .  .  .  .  0m .  0m .  .  .  0m .  .  .'),
  g('0m .  .  0m .  .  0m .  .  .  .  .  -2 -  -  -'),
  g('0m .  .  .  .  .  0m .  0m .  .  .  0m .  .  .'),
  g('0m 0m 0m 0m .  .  .  .  0m 0m 0m 0m .  .  .  .'),
]
const REST = g('.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .')
const END = g('0  -  -  -  -  -  -  -  -  -  -  -  -  -  -  -')
// Drums: k kick, s snare, c china, C crash+kick, r snare roll hit.
const dA = ['ck.kskk.cks.ck..', 'ckkk.kk.sk.k..k.', 'ck.kskk.cks.ck..', 'Ckkkkkk.skkkrrrr']
const dB = ['C.....k.s.......', 'k..k..k.s.......', 'C.....k.s.....k.', 'kkkk....skkk.rrr']
const dEnd = ['C...............']
// Lead (semitones above ROOT + 36).
const LEAD = [
  g('12 -  -  -  -  -  -  -  13 -  -  -  15 -  13 -'),
  g('12 -  -  -  -  -  -  -  -  -  -  -  .  .  .  .'),
  g('18 -  -  -  -  -  -  -  17 -  -  -  15 -  13 -'),
  g('12 -  -  -  -  -  -  -  -  -  -  -  -  -  -  -'),
]

const sections = [
  { gtr: [REST, REST], drums: ['................', '............rrrr'], riser: true },
  { gtr: A, drums: dA, drop: true },
  { gtr: B, drums: dB, drop: true },
  { gtr: A, drums: dA, lead: LEAD, drop: true },
  { gtr: [END], drums: dEnd, drop: true },
]
const totalBars = sections.reduce((n, s) => n + s.gtr.length, 0)
const LEN = Math.ceil((totalBars * 16 * STEP + 3) * SR)
const L = new Float32Array(LEN)
const R = new Float32Array(LEN)
const T0 = 0.2

// ---- DSP helpers ------------------------------------------------------------------
function biquad(type, f, q, gainDb = 0, sr = SR) {
  const w = (2 * Math.PI * f) / sr
  const c = Math.cos(w)
  const s = Math.sin(w)
  const a = s / (2 * q)
  const A_ = 10 ** (gainDb / 40)
  let b0, b1, b2, a0, a1, a2
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a }
  if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a }
  if (type === 'bp') { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a }
  if (type === 'pk') { b0 = 1 + a * A_; b1 = -2 * c; b2 = 1 - a * A_; a0 = 1 + a / A_; a1 = -2 * c; a2 = 1 - a / A_ }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  return (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
    x2 = x1; x1 = x; y2 = y1; y1 = y
    return y
  }
}
const chain = (fs) => (x) => { for (const f of fs) x = f(x); return x }

// Karplus-Strong string with a pick-position comb for a sharper attack.
function pluck(buf, start, freq, dur, { muted = false, bright = 0.7, amp = 1 } = {}) {
  const N = SR / freq
  const n = Math.floor(N)
  const frac = N - n
  const d = new Float32Array(n + 2)
  let lp = 0
  for (let i = 0; i < d.length; i++) { lp += bright * (rnd() - lp); d[i] = lp }
  const pickAt = Math.max(1, Math.floor(n * 0.12))
  for (let i = d.length - 1; i >= pickAt; i--) d[i] -= d[i - pickAt]
  const decay = muted ? 0.975 : 0.9992
  const damp = muted ? 0.3 : 0.5
  const rel = muted ? 0.008 : 0.02
  const total = Math.floor((dur + rel) * SR)
  let idx = 0
  let prev = 0
  for (let k = 0; k < total && start + k < buf.length; k++) {
    const a = d[idx % d.length]
    const b = d[(idx + 1) % d.length]
    const v = a + frac * (b - a)
    d[idx % d.length] = decay * (damp * v + (1 - damp) * prev)
    prev = v
    idx++
    const env = k > dur * SR ? Math.max(0, 1 - (k - dur * SR) / (rel * SR)) : 1
    buf[start + k] += v * amp * env
  }
}

// Tight high-gain amp: boost-style pre-EQ, 4x oversampled two-stage clipping,
// scooped post-EQ, then a steep 4x12-style cabinet.
function amp(dry, gain) {
  const pre = chain([biquad('hp', 140, 0.7), biquad('pk', 900, 0.7, 9), biquad('lp', 7000, 0.7)])
  const OS = 4
  const up = [biquad('lp', 16000, 0.7, 0, SR * OS), biquad('lp', 16000, 0.7, 0, SR * OS)]
  const down = [biquad('lp', 15000, 0.7, 0, SR * OS), biquad('lp', 15000, 0.7, 0, SR * OS)]
  const post = chain([biquad('pk', 100, 1, 4), biquad('pk', 500, 0.9, -7), biquad('pk', 3000, 1.2, 4)])
  const cab = chain([
    biquad('hp', 70, 0.8), biquad('pk', 110, 1.4, 3), biquad('lp', 5000, 0.75), biquad('lp', 5000, 0.75),
    biquad('lp', 6500, 0.7), biquad('pk', 7500, 4, -10),
  ])
  const o = new Float32Array(dry.length)
  let last = 0
  for (let i = 0; i < dry.length; i++) {
    const x = pre(dry[i]) * gain
    let y = 0
    for (let k = 0; k < OS; k++) {
      let s = last + ((x - last) * (k + 1)) / OS
      s = up[1](up[0](s))
      s = Math.tanh(s + 0.2) - Math.tanh(0.2)
      s = Math.tanh(s * 4) * 0.7
      y = down[1](down[0](s))
    }
    last = x
    o[i] = cab(post(y))
  }
  return o
}

// Stereo-linked bus compressor, then a soft limiter.
function master(l, r) {
  let env = 0
  const att = Math.exp(-1 / (0.005 * SR))
  const rel = Math.exp(-1 / (0.12 * SR))
  const thr = 0.35
  for (let i = 0; i < l.length; i++) {
    const lev = Math.max(Math.abs(l[i]), Math.abs(r[i]))
    env = lev > env ? att * env + (1 - att) * lev : rel * env + (1 - rel) * lev
    const gr = env > thr ? (thr / env) ** (1 - 1 / 4) : 1
    l[i] = Math.tanh(l[i] * gr * 1.6)
    r[i] = Math.tanh(r[i] * gr * 1.6)
  }
}

// ---- Sequencing -------------------------------------------------------------------
function notesOf(bars, barStart) {
  const list = []
  let cur = null
  bars.forEach((bar, bi) => bar.forEach((tok, si) => {
    const t = T0 + ((barStart + bi) * 16 + si) * STEP
    if (tok === '-') { if (cur) cur.dur += STEP; return }
    cur = null
    if (tok === '.') return
    cur = { t, semi: parseInt(tok), muted: tok.endsWith('m'), dur: STEP * (tok.endsWith('m') ? 0.8 : 1) }
    list.push(cur)
  }))
  return list
}

const gtrNotes = []
const leadNotes = []
const drumHits = []
const drops = []
let riserAt = -1
let bar = 0
for (const s of sections) {
  gtrNotes.push(...notesOf(s.gtr, bar))
  if (s.lead) leadNotes.push(...notesOf(s.lead, bar))
  s.drums.forEach((pat, bi) => [...pat].forEach((ch, si) => {
    if (ch !== '.') drumHits.push({ t: T0 + ((bar + bi) * 16 + si) * STEP, ch })
  }))
  if (s.drop) drops.push(T0 + bar * 16 * STEP)
  if (s.riser) riserAt = T0 + bar * 16 * STEP
  bar += s.gtr.length
}

// ---- Guitars: four takes, two per side ---------------------------------------------
const takes = [
  { side: 'L', gain: 1, far: 0.05 }, { side: 'L', gain: 0.8, far: 0.12 },
  { side: 'R', gain: 1, far: 0.05 }, { side: 'R', gain: 0.8, far: 0.12 },
]
for (const tk of takes) {
  const dry = new Float32Array(LEN)
  for (const n of gtrNotes) {
    const s = Math.floor(n.t * SR) + Math.floor(Math.abs(rnd()) * 0.005 * SR)
    const f = mtof(ROOT + n.semi) * (1 + rnd() * 0.002)
    const o = { muted: n.muted, bright: n.muted ? 0.85 : 0.75, amp: n.muted ? 1 : 0.7 }
    pluck(dry, s, f, n.dur, o)
    if (n.semi !== 1 && n.semi !== 6) pluck(dry, s + 30, f * 1.4983, n.dur, { ...o, amp: o.amp * 0.7 })
    if (!n.muted) pluck(dry, s + 60, f * 2, n.dur, { ...o, amp: o.amp * 0.5 })
  }
  const wet = amp(dry, 40)
  const near = tk.side === 'L' ? L : R
  const far = tk.side === 'L' ? R : L
  for (let i = 0; i < LEN; i++) { near[i] += wet[i] * 0.42 * tk.gain; far[i] += wet[i] * tk.far }
}

// ---- Synth bass: distorted saw plus a sine sub, locked to the guitar ----------------
{
  const lp = chain([biquad('lp', 320, 0.9), biquad('lp', 600, 0.7)])
  const buf = new Float32Array(LEN)
  for (const n of gtrNotes) {
    const f = mtof(ROOT + n.semi)
    const s0 = Math.floor(n.t * SR)
    const len = Math.floor((n.dur + 0.01) * SR)
    let ph = 0
    for (let k = 0; k < len && s0 + k < LEN; k++) {
      ph += f / SR
      const env = Math.min(1, k / 40) * (k > n.dur * SR ? Math.max(0, 1 - (k - n.dur * SR) / (0.01 * SR)) : 1)
      const saw = 2 * (ph % 1) - 1
      buf[s0 + k] += (Math.tanh(saw * 3) * 0.5 + Math.sin(2 * Math.PI * ph) * 0.8) * env
    }
  }
  for (let i = 0; i < LEN; i++) { const v = lp(buf[i]) * 0.55; L[i] += v; R[i] += v }
}

// ---- Industrial lead: detuned saws through drive, with vibrato and echo ---------------
{
  const buf = new Float32Array(LEN)
  for (const n of leadNotes) {
    const f = mtof(ROOT + 36 + n.semi)
    const s0 = Math.floor(n.t * SR)
    const len = Math.floor((n.dur + 0.05) * SR)
    const ph = [0, 0, 0]
    for (let k = 0; k < len && s0 + k < LEN; k++) {
      const t = k / SR
      const vib = 1 + (t > 0.25 ? Math.sin(t * 2 * Math.PI * 5.5) * 0.006 : 0)
      let v = 0
      ;[1, 1.006, 0.5].forEach((m, j) => { ph[j] += (f * m * vib) / SR; v += 2 * (ph[j] % 1) - 1 })
      const env = Math.min(1, t / 0.02) * (t > n.dur ? Math.max(0, 1 - (t - n.dur) / 0.05) : 1)
      buf[s0 + k] += Math.tanh(v * 2) * env
    }
  }
  const tone = chain([biquad('hp', 250, 0.7), biquad('lp', 3200, 0.8), biquad('pk', 1500, 1, 4)])
  const dl = Math.floor(STEP * 3 * SR)
  const echo = new Float32Array(LEN)
  for (let i = 0; i < LEN; i++) {
    const v = tone(buf[i]) * 0.16
    echo[i] = v + (i >= dl ? echo[i - dl] * 0.35 : 0)
    L[i] += v + (i >= dl ? echo[i - dl] * 0.5 : 0)
    R[i] += v + (i >= dl ? echo[i - dl] * 0.2 : 0)
  }
}

// ---- Sub drops and the noise riser --------------------------------------------------
for (const t of drops) {
  const s0 = Math.floor(t * SR)
  let ph = 0
  for (let k = 0; k < 1.6 * SR && s0 + k < LEN; k++) {
    const tt = k / SR
    ph += (25 + 70 * Math.exp(-tt * 3)) / SR
    const v = Math.tanh(Math.sin(2 * Math.PI * ph) * 1.5) * Math.exp(-tt * 1.8) * 0.55
    L[s0 + k] += v
    R[s0 + k] += v
  }
}
if (riserAt >= 0) {
  const s0 = Math.floor(riserAt * SR)
  const len = Math.floor(32 * STEP * SR)
  let low = 0, band = 0
  for (let k = 0; k < len && s0 + k < LEN; k++) {
    const p = k / len
    const fc = 300 * 20 ** p
    const f = 2 * Math.sin((Math.PI * fc) / SR)
    const x = rnd()
    low += f * band
    const high = x - low - 0.4 * band
    band += f * high
    const v = band * p * p * 0.5
    L[s0 + k] += v * (1 - p * 0.5)
    R[s0 + k] += v * (0.5 + p * 0.5)
  }
}

// ---- Drums ---------------------------------------------------------------------------
function add(start, gen, len, panL = 1, panR = 1) {
  for (let k = 0; k < len * SR && start + k < LEN; k++) {
    const v = gen(k / SR)
    L[start + k] += v * panL
    R[start + k] += v * panR
  }
}
function kick(s) {
  const click = biquad('bp', 4000, 0.8)
  let ph = 0
  add(s, (t) => {
    ph += (45 + 140 * Math.exp(-t * 45)) / SR
    return Math.tanh(Math.sin(2 * Math.PI * ph) * 2) * Math.exp(-t * 14) * 0.7 + click(rnd()) * Math.exp(-t * 300) * 0.9
  }, 0.3)
}
function snare(s, gain = 1) {
  const bp = biquad('bp', 4000, 0.5)
  const hp = biquad('hp', 1200, 0.7)
  let ph = 0
  add(s, (t) => {
    ph += (210 + 90 * Math.exp(-t * 50)) / SR
    return (Math.sin(2 * Math.PI * ph) * Math.exp(-t * 25) * 0.6 + Math.tanh(hp(bp(rnd())) * 3) * Math.exp(-t * 11) * 0.8) * gain
  }, 0.5)
}
function cymbal(s, dur, decay, gain, base, panL, panR) {
  const ratios = [2, 3, 4.16, 5.43, 6.79, 8.21]
  const hp = biquad('hp', 3500, 0.7)
  const bp = biquad('bp', 6000, 0.4)
  const ph = ratios.map(() => Math.abs(rnd()))
  add(s, (t) => {
    let v = 0
    ratios.forEach((r, i) => { ph[i] += (r * base) / SR; v += ph[i] % 1 < 0.5 ? 1 : -1 })
    return Math.tanh(hp(bp(v / 6 + rnd() * 0.7)) * 2) * Math.exp(-t * decay) * gain
  }, dur, panL, panR)
}
for (const h of drumHits) {
  const s = Math.floor(h.t * SR)
  if ('kC'.includes(h.ch)) kick(s)
  if (h.ch === 's') snare(s)
  if (h.ch === 'r') snare(s, 0.6)
  if (h.ch === 'c') { kick(s); cymbal(s, 0.5, 9, 0.35, 330, 0.7, 1) }
  if (h.ch === 'C') cymbal(s, 2.5, 1.3, 0.55, 260, 1, 0.7)
}

// ---- Room reverb (Schroeder) on the whole mix, then the master bus ---------------------
function room(x, mix, sizes) {
  const combs = sizes.map((n) => ({ d: new Float32Array(n), i: 0, lp: 0 }))
  const o = new Float32Array(x.length)
  for (let k = 0; k < x.length; k++) {
    let s = 0
    for (const c of combs) {
      const y = c.d[c.i]
      c.lp = c.lp * 0.3 + y * 0.7
      c.d[c.i] = x[k] + c.lp * 0.78
      c.i = (c.i + 1) % c.d.length
      s += y
    }
    o[k] = x[k] + s * mix * 0.25
  }
  return o
}
const Lw = room(L, 0.14, [1557, 1617, 1491, 1422, 1277, 1356])
const Rw = room(R, 0.14, [1580, 1640, 1514, 1445, 1300, 1379])
master(Lw, Rw)
let peak = 0
for (let i = 0; i < LEN; i++) peak = Math.max(peak, Math.abs(Lw[i]), Math.abs(Rw[i]))

const data = Buffer.alloc(LEN * 4)
for (let i = 0; i < LEN; i++) {
  data.writeInt16LE(Math.round((Lw[i] / peak) * 0.92 * 32767), i * 4)
  data.writeInt16LE(Math.round((Rw[i] / peak) * 0.92 * 32767), i * 4 + 2)
}
const h = Buffer.alloc(44)
h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16)
h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 4, 28)
h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40)
writeFileSync(out, Buffer.concat([h, data]))
console.log('wrote', out, (LEN / SR).toFixed(1) + 's', 'bars', totalBars, 'peak', peak.toFixed(2))
