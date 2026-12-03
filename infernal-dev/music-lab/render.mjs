// Prototype: physically modelled metal guitar, bass and drums, rendered to a WAV file.
// Usage: node render.mjs out.wav
import { writeFileSync } from 'node:fs'

const SR = 44100
const out = process.argv[2]
const BPM = 138
const STEP = 60 / BPM / 4
const BARS = 8
const LEN = Math.ceil((BARS * 16 * STEP + 2.5) * SR)
const L = new Float32Array(LEN)
const R = new Float32Array(LEN)
let seed = 1
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
const mtof = (m) => 440 * 2 ** ((m - 69) / 12)

// RBJ biquad filters
function biquad(type, f, q, gainDb = 0) {
  const w = (2 * Math.PI * f) / SR
  const c = Math.cos(w)
  const s = Math.sin(w)
  const a = s / (2 * q)
  const A = 10 ** (gainDb / 40)
  let b0, b1, b2, a0, a1, a2
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a }
  if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a }
  if (type === 'bp') { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a }
  if (type === 'pk') { b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * c; a2 = 1 - a / A }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  return (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
    x2 = x1; x1 = x; y2 = y1; y1 = y
    return y
  }
}
const chain = (fs) => (x) => fs.reduce((v, f) => f(v), x)

// Karplus-Strong plucked string
function pluck(buf, start, freq, dur, { muted = false, bright = 0.6, amp = 1 } = {}) {
  const N = SR / freq
  const n = Math.floor(N)
  const frac = N - n
  const d = new Float32Array(n + 2)
  let lp = 0
  for (let i = 0; i < d.length; i++) {
    lp += bright * (rnd() - lp) // filtered pick noise
    d[i] = lp
  }
  const decay = muted ? 0.982 : 0.9985
  const damp = muted ? 0.35 : 0.5
  const total = Math.floor((dur + (muted ? 0.02 : 0.04)) * SR)
  let idx = 0
  let prev = 0
  for (let k = 0; k < total && start + k < buf.length; k++) {
    const a = d[idx % d.length]
    const b = d[(idx + 1) % d.length]
    const v = a + frac * (b - a)
    d[idx % d.length] = decay * (damp * v + (1 - damp) * prev)
    prev = v
    idx++
    const release = k > dur * SR ? Math.max(0, 1 - (k - dur * SR) / (0.015 * SR)) : 1
    buf[start + k] += v * amp * release
  }
}

// High-gain amp, then a 4x12 cabinet shape
function ampSim(dry, gain, preHz) {
  const pre = chain([biquad('hp', preHz, 0.7), biquad('pk', 750, 0.8, 6)])
  const cab = chain([
    biquad('hp', 85, 0.7), biquad('pk', 120, 1.2, 4), biquad('pk', 420, 1, -5),
    biquad('pk', 2400, 1.2, 5), biquad('lp', 5200, 0.7), biquad('lp', 5200, 0.7), biquad('lp', 7000, 0.7),
  ])
  const o = new Float32Array(dry.length)
  for (let i = 0; i < dry.length; i++) {
    const x = pre(dry[i]) * gain
    const c1 = Math.tanh(x + 0.15) - Math.tanh(0.15) // asymmetric first stage
    o[i] = cab(Math.tanh(c1 * 3) * 0.5)
  }
  return o
}

// Score: the Outpost riff from TODO.md, in drop D
const ROOT = 38
const parse = (s) => s.trim().split(/\s+/)
const A1 = parse('0m . 0m 0m 0m . 0m 0m 7 - - - 5 - 6 -')
const A2 = parse('0m . 0m 0m 0m . 0m 0m 3 - - - 1 - 0 -')
const B1 = parse('10 - - - - - 8 - - - - - 7 - - -')
const B2 = parse('5 - - - - - 3 - - - 5 - 6 - - -')
const gtrBars = [A1, A2, A1, A2, B1, B2, B1, B2]
const drA = ['x.kkS.kkx.kkS.kk', 'x.kkS.kkx.kkSsSs']
const drB = ['c...S...k.k.S...', 'x...S...k.k.SsSs']
const drumBars = [drA[0], drA[1], drA[0], drA[1], drB[0], drB[1], drB[0], drB[1]]
const T0 = 0.3

function notes(bars) {
  const list = []
  bars.forEach((bar, bi) => bar.forEach((tok, si) => {
    const t = T0 + (bi * 16 + si) * STEP
    if (tok === '-') {
      if (list.length && list[list.length - 1]) list[list.length - 1].dur += STEP
      return
    }
    if (tok === '.') { list.push(null); return }
    list.push({ t, semi: parseInt(tok), muted: tok.endsWith('m'), dur: STEP * 0.92 })
  }))
  return list.filter(Boolean)
}
const N = notes(gtrBars)

// Two takes of rhythm guitar, panned left and right
for (const side of ['L', 'R']) {
  const dry = new Float32Array(LEN)
  for (const n of N) {
    const s = Math.floor(n.t * SR) + Math.floor(Math.abs(rnd()) * 0.004 * SR)
    const f = mtof(ROOT + n.semi) * (1 + rnd() * 0.0015)
    const o = { muted: n.muted, bright: n.muted ? 0.45 : 0.75, amp: n.muted ? 0.9 : 0.7 }
    pluck(dry, s, f, n.dur, o)
    pluck(dry, s + 40, f * 1.4983, n.dur, { ...o, amp: o.amp * 0.8 })
    if (!n.muted) pluck(dry, s + 80, f * 2, n.dur, { ...o, amp: o.amp * 0.5 })
  }
  const wet = ampSim(dry, 28, 110)
  const near = side === 'L' ? L : R
  const far = side === 'L' ? R : L
  for (let i = 0; i < LEN; i++) { near[i] += wet[i] * 0.55; far[i] += wet[i] * 0.08 }
}

// Bass: plucked string an octave down, lightly driven
{
  const dry = new Float32Array(LEN)
  for (const n of N) pluck(dry, Math.floor(n.t * SR), mtof(ROOT - 12 + n.semi), n.dur, { muted: n.muted, bright: 0.5, amp: 1 })
  const tone = chain([biquad('lp', 900, 0.7), biquad('pk', 80, 1, 4)])
  for (let i = 0; i < LEN; i++) {
    const v = Math.tanh(tone(dry[i]) * 2.5) * 0.32
    L[i] += v
    R[i] += v
  }
}

// Drums
function add(start, gen, len, pan = 0) {
  for (let k = 0; k < len * SR && start + k < LEN; k++) {
    const v = gen(k / SR)
    L[start + k] += v * (1 - Math.max(0, pan))
    R[start + k] += v * (1 + Math.min(0, pan))
  }
}
function kick(s) {
  const click = biquad('hp', 2000, 0.7)
  let ph = 0
  add(s, (t) => {
    ph += (2 * Math.PI * (50 + 110 * Math.exp(-t * 35))) / SR
    return Math.sin(ph) * Math.exp(-t * 9) * 0.9 + click(rnd()) * Math.exp(-t * 250) * 0.35
  }, 0.45)
}
function snare(s) {
  const bp = biquad('bp', 3500, 0.6)
  const hp = biquad('hp', 800, 0.7)
  let ph = 0
  add(s, (t) => {
    ph += (2 * Math.PI * (190 + 60 * Math.exp(-t * 40))) / SR
    return Math.sin(ph) * Math.exp(-t * 22) * 0.45 + hp(bp(rnd())) * Math.exp(-t * 14) * 0.9
  }, 0.35)
}
function metal(s, dur, decay, gain, pan) {
  const ratios = [2, 3, 4.16, 5.43, 6.79, 8.21]
  const hp = biquad('hp', 7000, 0.7)
  const bp = biquad('bp', 9000, 0.5)
  const ph = ratios.map(() => Math.abs(rnd()))
  add(s, (t) => {
    let v = 0
    ratios.forEach((r, i) => { ph[i] += (r * 205) / SR; v += ph[i] % 1 < 0.5 ? 1 : -1 })
    return hp(bp(v / 6 + rnd() * 0.5)) * Math.exp(-t * decay) * gain
  }, dur, pan)
}
drumBars.forEach((bar, bi) => [...bar].forEach((ch, si) => {
  const s = Math.floor((T0 + (bi * 16 + si) * STEP) * SR)
  if ('kxc'.includes(ch)) kick(s)
  if ('sS'.includes(ch)) snare(s)
  if ('hxS'.includes(ch)) metal(s, 0.08, 60, 0.5, 0.3)
  if (ch === 'c') metal(s, 2, 1.6, 0.8, -0.3)
}))

// Small room reverb and a soft limiter
function room(x, mix) {
  const combs = [1557, 1617, 1491, 1422].map((n) => ({ d: new Float32Array(n), i: 0 }))
  const o = new Float32Array(x.length)
  for (let k = 0; k < x.length; k++) {
    let s = 0
    for (const c of combs) {
      const y = c.d[c.i]
      c.d[c.i] = x[k] + y * 0.72
      c.i = (c.i + 1) % c.d.length
      s += y
    }
    o[k] = x[k] + s * mix * 0.25
  }
  return o
}
const Lw = room(L, 0.18)
const Rw = room(R, 0.18)
let peak = 0
for (let i = 0; i < LEN; i++) {
  Lw[i] = Math.tanh(Lw[i] * 1.1)
  Rw[i] = Math.tanh(Rw[i] * 1.1)
  peak = Math.max(peak, Math.abs(Lw[i]), Math.abs(Rw[i]))
}

// 16-bit stereo WAV
const data = Buffer.alloc(LEN * 4)
for (let i = 0; i < LEN; i++) {
  data.writeInt16LE(Math.round((Lw[i] / peak) * 0.9 * 32767), i * 4)
  data.writeInt16LE(Math.round((Rw[i] / peak) * 0.9 * 32767), i * 4 + 2)
}
const h = Buffer.alloc(44)
h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16)
h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 4, 28)
h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40)
writeFileSync(out, Buffer.concat([h, data]))
console.log('wrote', out, (LEN / SR).toFixed(1) + 's', 'peak', peak.toFixed(2))
