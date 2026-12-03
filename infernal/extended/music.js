// Infernal's music: four original industrial-metal tracks rendered in code to stereo PCM.
//
// The sound: Karplus-Strong guitars through a high-gain amp (clipping at 4x the sample rate)
// and a cabinet, two takes panned left and right; a synth bass with a sine sub locked to the
// guitar; sub drops on section changes; a filtered-noise riser; a detuned-saw lead with an
// echo; kick, snare, china, crash, hats and toms; an industrial layer (anvils, pistons, a
// resonant synth arp); a formant choir; a small room and a bus compressor.
//
// renderTrack(i) renders in short chunks and yields to the event loop between them, so the
// game keeps running while a track is made. The result loops seamlessly: the intro plays
// once, then [loopStart, loopEnd) repeats (see buildPlan for how the seam is made).
//
// Plain JS, no dependencies: runs in the browser and in Node.

export const MUSIC_RATE = 44100
const TAIL = 3 // seconds rendered past the end of the body, so every tail is inside the loop
const XFADE = 0.02 // seconds crossfaded at the loop point to hide what little differs
const BLOCK = 4096 // samples processed per step by the block effects
const TAU = Math.PI * 2
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12)

// ---------------------------------------------------------------------------
// Notation
//
// Melodic lines (gtr, lead, syn, pad) are tokens on a 16th-note grid, "|" between bars:
//   7      a note, semitones above the track's root (guitar), root + 24 (lead, pad) or root + 12 (syn)
//   0,3,7  several notes at once (pad chords)
//   m      suffix: palm-muted chug          s  suffix: single note (guitar plays no fifth)
//   -      hold the previous note one more step      .  rest one step
//   :N     suffix: the token lasts N steps ("12:8" is 12 then 7 holds, ".:16" a bar's rest)
// Drums: one character per step.
//   k kick  s snare  S kick+snare  r soft snare (rolls)  c china+kick  n china
//   C crash+kick  X crash+kick+snare  h hat  H hat+kick  t high tom  T low tom
// Industrial hits: a anvil  p piston  x machine tick  z servo zap.

const NOTE_RE = /^(\.|-|-?\d+(?:,-?\d+)*)([a-z]*)(?::(\d+))?$/
const DRUM_CHARS = 'ksSrcnCXhHtT'
const IND_CHARS = 'apxz'

function parseLine(str, steps, what) {
  const out = []
  let step = 0
  let cur = null
  for (const tok of str.replace(/\|/g, ' ').trim().split(/\s+/)) {
    if (!tok) continue
    const m = NOTE_RE.exec(tok)
    if (!m) throw new Error(`music: bad token "${tok}" in ${what}`)
    const n = m[3] ? +m[3] : 1
    if (m[1] === '-') {
      if (cur) cur.len += n
    } else if (m[1] === '.') {
      cur = null
    } else {
      cur = { step, len: n, semis: m[1].split(',').map(Number), flags: m[2] }
      out.push(cur)
    }
    step += n
  }
  if (step !== steps) throw new Error(`music: ${what} has ${step} steps, expected ${steps}`)
  return out
}

function parseHits(str, steps, chars, what) {
  const s = str.replace(/[|\s]/g, '')
  if (s.length !== steps) throw new Error(`music: ${what} has ${s.length} steps, expected ${steps}`)
  const out = []
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '.') continue
    if (!chars.includes(s[i])) throw new Error(`music: bad hit "${s[i]}" in ${what}`)
    out.push({ step: i, ch: s[i] })
  }
  return out
}

const bars = (...b) => b.join(' | ')
const rep = (s, n) => Array(n).fill(s).join(' | ')
/** Transposes every note in a line by k semitones. */
const tr = (line, k) =>
  line.replace(/(^|\s)(-?\d+(?:,-?\d+)*)(?=[a-z]*(?::\d+)?(\s|$))/g, (_, pre, notes) =>
    pre + notes.split(',').map((v) => +v + k).join(','))

const REST = (n) => rep('.:16', n)
const LANES = ['gtr', 'lead', 'syn', 'pad']

/** A section: bars plus any of gtr, drm, lead, syn, pad, ind, drop, drops, riser. */
function sec(nBars, o) {
  const steps = nBars * 16
  const s = { bars: nBars, drm: [], ind: [], drops: o.drops || (o.drop ? [0] : []), riser: o.riser || null }
  for (const k of LANES) s[k] = o[k] ? parseLine(o[k], steps, k) : []
  if (o.drm) s.drm = parseHits(o.drm, steps, DRUM_CHARS, 'drums')
  if (o.ind) s.ind = parseHits(o.ind, steps, IND_CHARS, 'industrial')
  return s
}

// ---------------------------------------------------------------------------
// The tracks

// 0 Outpost: galloping drop-C riffs at 140.
const O = (() => {
  const A = bars(
    '0m . 0m 0m 0m . 0m 0m 7 - - - 5 - 6 -',
    '0m . 0m 0m 0m . 0m 0m 3 - - - 1 - 0 -',
    '0m . 0m 0m 0m . 0m 0m 7 - - - 8 - 10 -',
    '12 - - - 10 - - - 8 - 7 - 6 - 1 -')
  const A2 = bars(
    '0m . 0m 0m 0m . 0m 0m 7 - - - 5 - 6 -',
    '0m . 0m 0m 0m . 0m 0m 3 - - - 1 - 0 -',
    '0m . 0m 0m 0m . 0m 0m 10 - - - 8 - 7 -',
    '0m . 0m 0m 6 - 5 - 0m . 0m 0m 3 - 1 -')
  const B = bars(
    '0m . . 0m . . 0m . 0m 0m . . 1 - - -',
    '0m . . 0m . . 0m . 0m 0m . . 6 - 5 -',
    '0m . . 0m . . 0m . 0m 0m . . 1 - - -',
    '0m 0m 0m 0m 0m 0m . . 12 - 10 - 8 - 7 -')
  const C = bars(
    '0 - - - - - 0m 0m 8 - - - - - 7 -',
    '5 - - - - - 5m 5m 3 - - - 1 - - -',
    '0 - - - - - 0m 0m 8 - - - - - 10 -',
    '12 - - - - - 10 - 8 - - - 7 - 6 -')
  const D = bars(
    '0m . . . . . . . 1:8',
    '0m . . . . . . . 6:4 5:4',
    '0m . . . . . . . 1:8',
    rep('0m', 16).replace(/ \| /g, ' '))
  const dA = bars('C.kks.kkc.kks.kk', 'c.kks.kkc.kks.kk', 'c.kks.kkc.kks.kk', 'C...k...s.k.srrr')
  const dA2 = bars('c.kks.kkc.kks.kk', 'c.kks.kkc.kks.kk', 'c.kks.kkc.kks.kk', 'c.kkS.k.c.kkSrrr')
  const dB = bars('C..k..k.skk.....', 'c..k..k.skk.....', 'C..k..k.skk.....', 'kkkkkk..s.k.rrrr')
  const dB2 = bars('C..k..k.skk.....', 'c..k..k.skk.....', 'C..k..k.skk.....', 'kkkkkk..S.S.rrrr')
  const dC = bars('C.k.s.kkc.k.s.kk', 'c.k.s.kkc.k.s.kk', 'c.k.s.kkc.k.s.kk', 'c.k.s.k.C...srrr')
  const dD = bars('C.......s.......', 'k.....k.s.......', 'C.......s.....k.', 'kkkkkkkkSkSkrrrr')
  const LA = bars('12:8 13:4 15:2 13:2', '12:8 10:4 8:2 7:2', '15:8 17:4 18:2 17:2', '15:4 13:4 12:8')
  const LA2 = bars('19:8 20:4 22:2 20:2', '19:8 17:4 15:2 13:2', '15:8 17:4 19:4', '20:4 19:4 18:4 19:4')
  const LC = bars('15:12 13:4', '12:12 10:4', '15:8 17:4 19:4', '20:8 19:4 15:4')
  const LD = bars('12:8 13:8', '18:16', '17:8 13:8', '.:16')
  return {
    name: 'Outpost', bpm: 140, root: 36,
    mix: {},
    intro: [sec(2, { gtr: REST(2), drm: bars('................', '............rrrr'), riser: [0, 2] })],
    body: [
      sec(4, { gtr: A, drm: dA, drop: true }),
      sec(4, { gtr: A2, drm: dA2 }),
      sec(4, { gtr: B, drm: dB, drop: true }),
      sec(4, { gtr: C, drm: dC, lead: LC, drop: true }),
      sec(4, { gtr: A, drm: dA, lead: LA, drop: true }),
      sec(4, { gtr: A2, drm: dA2, lead: LA2 }),
      sec(4, { gtr: D, drm: dD, lead: LD, drop: true, riser: [2, 2] }),
      sec(4, { gtr: B, drm: dB2, drop: true }),
    ],
  }
})()

// 1 Foundry: slow syncopated chugs with gaps, anvils, pistons and a synth arp, in drop B-flat.
const F = (() => {
  const A = bars(
    '0m . . 0m . . 0m . . . 0m . 0m . . .',
    '0m . . 0m . . 0m . 1:4 . . . .',
    '0m . . 0m . . 0m . . . 0m . 0m . . .',
    '0m 0m . 0m 0m . 0m . 6:4 5:2 . .')
  const A2 = bars(
    '0m . . 0m . . 0m . . . 0m . 0m . . .',
    '0m . . 0m . . 0m . 3:2 1:2 . . . .',
    '0m . . 0m . . 0m . . . 0m . 0m . . .',
    '0m 0m . 0m 0m . 0m . 8:2 7:2 6:2 . .')
  const B = bars(
    '0m . . . . . 0m . 0m . . . . . . .',
    '0m . . . . . 0m . 0m . . . 1:4',
    '0m . . . . . 0m . 0m . . . . . . .',
    '0m . . 0m . . 0m . 0m 0m 0m 0m 0m 0m 0m 0m')
  const D = bars('.:16', '.:16', '0:8 1:8', '3:8 6:4 5:4')
  const dA = bars('C.hk.hk.s.k.k.h.', 'c.hk.hk.S...h.h.', 'c.hk.hk.s.k.k.h.', 'ck.ck.k.S...k.rr')
  const dA2 = bars('c.hk.hk.s.k.k.h.', 'c.hk.hk.S...h.h.', 'c.hk.hk.s.k.k.h.', 'ck.ck.k.S.S.S.rr')
  const dB = bars('C.....k.s.......', 'c.....k.S...k...', 'C.....k.s.......', 'k..k..k.SkSkSkSk')
  const dD = bars('k...h.h.s...h.k.', 'k...h.h.s...h.kk', 'C...h...s...h...', 'k.k.s.k.s.s.rrrr')
  const iA = bars('..............a.', '............p.a.', '..............a.', '..........z.....')
  const iB = bars('....a.......a.p.', '..x.a.....x.....', '....a.......a.p.', '................')
  const iD = bars('p.x.a.x.p.x.a.x.', 'p.x.a.x.p.x.a.xx', 'p...a...p...a...', '................')
  const arp1 = '0 12 0 0 12 0 0 12 0 12 0 0 12 0 7 0'
  const arp2 = '0 12 0 0 12 0 0 12 0 12 0 0 12 0 6 7'
  const SA = bars(arp1, arp1, arp1, arp2)
  const SD = bars(arp1, arp2, '0 12 0 0 12 0 0 12 1 13 1 1 13 1 8 1', '3 15 3 3 15 3 3 15 ' + '6 18 6 6 5 17 5 5')
  const L1 = bars('12:8 13:4 12:4', '10:12 8:4', '7:8 8:4 10:4', '6:16')
  const L2 = bars('12:8 15:4 13:4', '12:12 .:4', '13:8 12:4 10:4', '12:16')
  return {
    name: 'Foundry', bpm: 116, root: 34,
    mix: { syn: 0.16 },
    intro: [sec(2, {
      gtr: REST(2), drm: bars('................', '............rrrr'),
      ind: bars('..x...x...x...x.', '..x...x...x.x.x.'), riser: [0, 2],
    })],
    body: [
      sec(4, { gtr: A, drm: dA, ind: iA, drop: true }),
      sec(4, { gtr: A2, drm: dA2, ind: iA, syn: SA }),
      sec(4, { gtr: B, drm: dB, ind: iB, drop: true }),
      sec(4, { gtr: A, drm: dA, ind: iA, lead: L1, drop: true }),
      sec(4, { gtr: A2, drm: dA2, ind: iA, lead: L2, syn: SA }),
      sec(4, { gtr: D, drm: dD, ind: iD, syn: SD, drops: [0, 2], riser: [2, 2] }),
      sec(4, { gtr: B, drm: dB, ind: iB, syn: SA, drop: true }),
    ],
  }
})()

// 2 Hell Gate: frantic tremolo 16ths with flat seconds and tritones, double kick, in drop B.
const H = (() => {
  const A = bars(
    '0m 0m 0m 0m 1 1 1 1 0m 0m 0m 0m 6 6 5 5',
    '0m 0m 0m 0m 1 1 1 1 0m 0m 0m 0m 7 7 6 6',
    '0m 0m 0m 0m 1 1 1 1 0m 0m 0m 0m 6 6 5 5',
    '0m 0m 0m 0m 12 12 11 11 10 10 9 9 8 8 7 7')
  const A2 = bars(
    '0m 0m 0m 0m 6 6 6 6 0m 0m 0m 0m 1 1 1 1',
    '0m 0m 0m 0m 6 6 6 6 0m 0m 0m 0m 7 7 8 8',
    '0m 0m 0m 0m 6 6 6 6 0m 0m 0m 0m 1 1 1 1',
    '0:4 1:4 6:4 7:2 6:2')
  const B = bars(
    '0m . . 0m . . 6:6 0m . 0m .',
    '0m . . 0m . . 1:6 0m . . .',
    '0m . . 0m . . 6:6 0m . 0m .',
    '0m . . 0m . . 7:4 6:2 5:2 1:2')
  const t16 = (a, b = a) => Array(8).fill(a).concat(Array(8).fill(b)).join(' ')
  const BR = bars(t16(0), t16(1), t16(6, 5), Array(8).fill(7).concat(Array(4).fill(6), Array(4).fill(1)).join(' '))
  const BR2 = bars('0:4 .:4 1:4 .:4', '0:4 .:4 6:4 .:4', rep('0m', 16).replace(/ \| /g, ' '), '1:8 6:4 7:4')
  const dA = bars('CkkkSkkkckkkSkkk', 'ckkkSkkkckkkSkkk', 'ckkkSkkkckkkSkkk', 'ckkkSkkkSkSkSrrr')
  const dA2 = bars('c.s.k.s.k.s.k.s.', 'c.s.k.s.k.s.k.s.', 'c.s.k.s.k.s.k.s.', 'C...C...C...C.rr')
  const dB = bars('C..k..k.s...k.k.', 'c..k..k.s...k...', 'C..k..k.s...k.k.', 'c..k..k.s.s.srrr')
  const dBR = bars('XkSkSkSkSkSkSkSk', 'ckSkSkSkSkSkSkSk', 'ckSkSkSkSkSkSkSk', 'ckSkSkSkSkSkSrrr')
  const dBR2 = bars('C...............', 'C...........k.k.', 'kkkkkkkkSkSkSkSk', 'SSSSSSSSrrrrrrrr')
  const L1 = bars(
    '12:2 13:2 12:2 7:2 6:2 7:2 12:2 13:2',
    '15:2 13:2 12:2 13:2 12:2 7:2 6:4',
    '12:2 13:2 12:2 7:2 6:2 7:2 12:2 18:2',
    '17:2 13:2 12:4 13:8')
  const L2 = bars('18:8 17:4 13:4', '12:12 13:4', '18:8 19:4 18:4', '17:8 13:8')
  const LBR = bars('13:8 12:8', '13:8 15:8', '18:16', '17:8 13:8')
  const LB2 = bars('12:16', '13:16', '12:16', '11:8 13:8')
  const L3 = bars('24:4 23:4 22:4 21:4', '20:4 19:4 18:8', '24:4 23:4 22:4 21:4', '19:8 18:8')
  return {
    name: 'Hell Gate', bpm: 166, root: 35,
    mix: { lead: 0.15 },
    intro: [sec(2, { gtr: REST(2), drm: bars('................', '........SkSkrrrr'), riser: [0, 2] })],
    body: [
      sec(4, { gtr: A, drm: dA, drop: true }),
      sec(4, { gtr: A2, drm: dA2 }),
      sec(4, { gtr: B, drm: dB, drop: true }),
      sec(4, { gtr: A, drm: dA, lead: L1, drop: true }),
      sec(4, { gtr: A2, drm: dA2, lead: L2 }),
      sec(4, { gtr: BR, drm: dBR, lead: LBR, drop: true }),
      sec(4, { gtr: BR2, drm: dBR2, riser: [2, 2] }),
      sec(4, { gtr: B, drm: dB, lead: LB2, drop: true }),
      sec(4, { gtr: A, drm: dA, lead: L3, drop: true }),
    ],
  }
})()

// 3 The Warden: fast gallops against half-time breakdowns with a choir, in drop A.
const W = (() => {
  const A = bars(
    '0m . 0m 0m 0m . 0m 0m 1:4 0m . 0m 0m',
    '0m . 0m 0m 0m . 0m 0m 6:4 5:2 3:2',
    '0m . 0m 0m 0m . 0m 0m 1:4 0m . 0m 0m',
    '0m . 0m 0m 8:2 7:2 6:4 1:4')
  const A2 = bars(
    '0m 0m 0m 0m 0m . 0m 0m 1:4 0m 0m 0m 0m',
    '0m 0m 0m 0m 0m . 0m 0m 8:4 7:2 6:2',
    '0m 0m 0m 0m 0m . 0m 0m 1:4 0m 0m 0m 0m',
    '12:4 11:4 8:4 7:2 1:2')
  const BD = bars(
    '0m . . . . . 0m . . . 0m . . . . .',
    '0m . . . . . 0m . . . 1:6',
    '0m . . . . . 0m . . . 0m . . . . .',
    '0m . . 0m . . 0m . . 0m . . 6:2 5:2')
  const BD3 = bars(
    '0m . . . . . 0m . . . 0m . . . . .',
    '0m . . . . . 0m . . . 1:6',
    '0m . . . . . 0m . . . 0m . . . . .',
    '0m 0m 0m 0m 0m 0m 0m 0m 12:2 11:2 7:2 6:2')
  const BR = bars('0:16', '1:16', '0:8 1:8', '6:8 7:8')
  const dA = bars('CkkkSkkkckkkSkkk', 'ckkkSkkkckkkSkkk', 'ckkkSkkkckkkSkkk', 'ckkkSkkkSkSkrrrr')
  const dA2 = bars('c.kkS.kkc.kkS.kk', 'c.kkS.kkc.kkS.kk', 'c.kkS.kkc.kkS.kk', 'C...C...C...S.S.')
  const dBD = bars('C.....k.s.k.....', 'c.....k.s.k.....', 'C.....k.s.k.....', 'C..k..k.sk..S.SS')
  const dBR = bars('C..T..T.t..T..t.', 'c..T..T.t..T.tt.', 'kkkkSkkkSkkkSkkk', 'SkSkSkSkSSSSrrrr')
  const dBD3 = bars('X.....k.s.k.....', 'c.....k.s.k.....', 'C.....k.s.k.....', 'kkkkkkkkSkSkSkSk')
  const iBD = bars('....a.......a...', '....a...........', '....a.......a...', '................')
  const PBD = bars('0,3,7:16', '-4,0,3:16', '1,5,8:16', '-1,2,7:16')
  const PBR = bars('0,3,7:16', '1,5,8:16', '-4,0,3:8 1,5,8:8', '-1,2,7:16')
  const L1 = bars('12:6 13:2 15:4 13:4', '12:8 8:4 7:4', '12:6 13:2 15:4 17:4', '18:8 17:4 13:4')
  const L2 = bars('20:8 19:4 17:4', '15:12 13:4', '20:8 22:4 24:4', '25:8 24:8')
  const LBD = bars('12:16', '15:8 12:8', '13:8 17:8', '14:8 11:8')
  return {
    name: 'The Warden', bpm: 150, root: 33,
    mix: { pad: 0.6 },
    intro: [sec(2, {
      gtr: REST(2), pad: '0,3,7:32', drm: bars('................', 'T...T...T.T.TTTT'), riser: [0, 2],
    })],
    body: [
      sec(4, { gtr: A, drm: dA, drop: true }),
      sec(4, { gtr: A2, drm: dA2 }),
      sec(4, { gtr: BD, drm: dBD, pad: PBD, ind: iBD, drops: [0, 2] }),
      sec(4, { gtr: A, drm: dA, lead: L1, drop: true }),
      sec(4, { gtr: A2, drm: dA2, lead: L2 }),
      sec(4, { gtr: BD, drm: dBD, pad: PBD, lead: LBD, ind: iBD, drops: [0, 2] }),
      sec(4, { gtr: BR, drm: dBR, pad: PBR, drop: true, riser: [2, 2] }),
      sec(4, { gtr: A, drm: dA, lead: tr(L1, 12), drop: true }),
      sec(4, { gtr: BD3, drm: dBD3, pad: PBD, ind: iBD, drops: [0, 2] }),
    ],
  }
})()

const SONGS = [O, F, H, W]
export const TRACK_COUNT = SONGS.length
/** One entry per track: { name, bpm, seconds } (seconds = loop length). */
export const TRACKS = SONGS.map((s) => ({
  name: s.name,
  bpm: s.bpm,
  seconds: (s.body.reduce((n, x) => n + x.bars, 0) * 4 * 60) / s.bpm,
}))

// ---------------------------------------------------------------------------
// Planning: every note and hit at an exact sample.
//
// The buffer holds: the intro, the body, then the body again for TAIL seconds. The loop is
// [intro + TAIL, intro + body + TAIL): both ends sit TAIL seconds into a pass of the body,
// where every tail from before has died away, and every random choice is seeded by the
// note's place in the body, so the two ends hold the same sound. A short crossfade at the
// loop end takes care of the rest.

function hash(a, b, c, d) {
  let h = 2166136261
  h = Math.imul(h ^ a, 16777619)
  h = Math.imul(h ^ b, 16777619)
  h = Math.imul(h ^ c, 16777619)
  h = Math.imul(h ^ d, 16777619)
  h ^= h >>> 15
  return h >>> 0
}

/** A seeded generator of numbers in [-1, 1). */
function rng(seed) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1
  }
}

const LANE_ID = { gtr: 1, lead: 2, syn: 3, pad: 4, drm: 5, ind: 6, riser: 7 }

function buildPlan(song, sr) {
  const stepS = (sr * 15) / song.bpm
  const t0 = Math.round(0.05 * sr)
  const count = (secs) => secs.reduce((n, s) => n + s.bars * 16, 0)
  const introLen = t0 + Math.round(count(song.intro) * stepS)
  const bodyLen = Math.round(count(song.body) * stepS)
  const tail = Math.round(TAIL * sr)
  const N = introLen + bodyLen + tail
  const P = {
    stepS, N, loopStart: introLen + tail, loopEnd: introLen + bodyLen + tail,
    gtr: [], lead: [], syn: [], pad: [], drm: [], ind: [], drops: [], risers: [],
  }
  const passes = [[song.intro, t0, 1], [song.body, introLen, 2], [song.body, introLen + bodyLen, 2]]
  const kickAt = []
  for (const [secs, base, kind] of passes) {
    let step = 0
    for (const s of secs) {
      const at = (st) => base + Math.round((step + st) * stepS)
      for (const lane of LANES) {
        for (const n of s[lane]) {
          const a = at(n.step)
          if (a >= N) continue
          const muted = n.flags.includes('m')
          P[lane].push({
            at: a, dur: (n.len - (muted ? 0.2 : 0)) * stepS, semis: n.semis, muted,
            single: n.flags.includes('s'), seed: hash(kind, step + n.step, LANE_ID[lane], 0), step: step + n.step,
          })
        }
      }
      for (const lane of ['drm', 'ind']) {
        for (const h of s[lane]) {
          const a = at(h.step)
          // Every kick counts for the one before it, even past the end, so a kick plays the same in each pass.
          if (lane === 'drm' && KICKS.includes(h.ch)) kickAt.push(a)
          if (a < N) P[lane].push({ at: a, ch: h.ch, seed: hash(kind, step + h.step, LANE_ID[lane], h.ch.charCodeAt(0)), gap: 1 })
        }
      }
      for (const b of s.drops) if (at(b * 16) < N) P.drops.push(at(b * 16))
      if (s.riser) {
        const a = at(s.riser[0] * 16)
        if (a < N) P.risers.push({ at: a, len: Math.round(s.riser[1] * 16 * stepS), seed: hash(kind, step, 7, 0) })
      }
      step += s.bars * 16
    }
  }
  // Seconds from each kick to the next (fast double kicks are played tighter).
  let ki = 0
  for (const h of P.drm) {
    if (!KICKS.includes(h.ch)) continue
    while (ki < kickAt.length && kickAt[ki] <= h.at) ki++
    h.gap = ki < kickAt.length ? (kickAt[ki] - h.at) / sr : 1
  }
  return P
}
const KICKS = 'kScCXH'

// ---------------------------------------------------------------------------
// DSP

function bq(type, f, q, gainDb, sr) {
  f = Math.min(f, sr * 0.45)
  const w = (TAU * f) / sr
  const c = Math.cos(w)
  const s = Math.sin(w)
  const a = s / (2 * q)
  const A = Math.pow(10, (gainDb || 0) / 40)
  let b0 = 0, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a }
  else if (type === 'bp') { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a }
  else if (type === 'pk') { b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * c; a2 = 1 - a / A }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0, x1: 0, x2: 0, y1: 0, y2: 0 }
}

/** Runs a biquad over buf[from, to) in place. */
function bqRun(F, buf, from, to) {
  const { b0, b1, b2, a1, a2 } = F
  let { x1, x2, y1, y2 } = F
  for (let i = from; i < to; i++) {
    const x = buf[i]
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
    x2 = x1; x1 = x; y2 = y1; y1 = y
    buf[i] = y
  }
  // Flush tiny values so long silences don't crawl through denormals.
  F.x1 = Math.abs(x1) < 1e-20 ? 0 : x1; F.x2 = Math.abs(x2) < 1e-20 ? 0 : x2
  F.y1 = Math.abs(y1) < 1e-20 ? 0 : y1; F.y2 = Math.abs(y2) < 1e-20 ? 0 : y2
}
const chainRun = (fs, buf, from, to) => { for (const f of fs) bqRun(f, buf, from, to) }

/** One sample through a biquad (for filters inside a per-sample loop). */
function bqTick(F, x) {
  const y = F.b0 * x + F.b1 * F.x1 + F.b2 * F.x2 - F.a1 * F.y1 - F.a2 * F.y2
  F.x2 = F.x1; F.x1 = x; F.y2 = F.y1; F.y1 = y
  return y
}

// Karplus-Strong string, as in the approved demo; the delay is trimmed for the interpolation
// and the loop filter so notes are in tune with the synth bass.
function pluck(buf, start, end, freq, dur, muted, bright, amp, rnd, sr) {
  const damp = muted ? 0.35 : 0.5
  const N = sr / freq - (1 - damp) // the averaging filter adds (1 - damp) samples of delay
  const n = Math.max(2, Math.ceil(N - 2))
  const frac = n + 2 - N // the reads give a delay of (n + 2 - frac)
  const len = n + 2
  const d = new Float32Array(len)
  let lp = 0
  for (let i = 0; i < len; i++) { lp += bright * (rnd() - lp); d[i] = lp }
  const decay = muted ? 0.982 : 0.9985
  const rel = (muted ? 0.015 : 0.03) * sr
  const total = Math.min(Math.floor(dur + rel), end - start)
  let idx = 0
  let idx1 = 1
  let prev = 0
  for (let k = 0; k < total; k++) {
    const a = d[idx]
    const v = a + frac * (d[idx1] - a)
    d[idx] = decay * (damp * v + (1 - damp) * prev)
    prev = v
    idx = idx1
    if (++idx1 === len) idx1 = 0
    buf[start + k] += k > dur ? v * amp * (1 - (k - dur) / rel) : v * amp
  }
}

// The demo's amp and cabinet, clipping at 4x the sample rate to cut fizz.
const OS = 4
function makeAmp(sr, gain) {
  return {
    gain, last: 0,
    pre: [bq('hp', 110, 0.7, 0, sr), bq('pk', 750, 0.8, 6, sr)],
    up0: bq('lp', 16000, 0.7, 0, sr * OS), up1: bq('lp', 16000, 0.7, 0, sr * OS),
    dn0: bq('lp', 15000, 0.7, 0, sr * OS), dn1: bq('lp', 15000, 0.7, 0, sr * OS),
    cab: [
      bq('hp', 85, 0.7, 0, sr), bq('pk', 120, 1.2, 4, sr), bq('pk', 420, 1, -5, sr),
      bq('pk', 2400, 1.2, 5, sr), bq('lp', 5200, 0.7, 0, sr), bq('lp', 5200, 0.7, 0, sr), bq('lp', 7000, 0.7, 0, sr),
    ],
  }
}
const BIAS = Math.tanh(0.15)
function ampRun(A, buf, from, to) {
  chainRun(A.pre, buf, from, to)
  const { up0, up1, dn0, dn1, gain } = A
  // All four oversampling filters share one design, so one set of coefficients.
  const ub0 = up0.b0, ub1 = up0.b1, ub2 = up0.b2, ua1 = up0.a1, ua2 = up0.a2
  const db0 = dn0.b0, db1 = dn0.b1, db2 = dn0.b2, da1 = dn0.a1, da2 = dn0.a2
  let p1 = up0.x1, p2 = up0.x2, p3 = up0.y1, p4 = up0.y2
  let q1 = up1.x1, q2 = up1.x2, q3 = up1.y1, q4 = up1.y2
  let r1 = dn0.x1, r2 = dn0.x2, r3 = dn0.y1, r4 = dn0.y2
  let s1 = dn1.x1, s2 = dn1.x2, s3 = dn1.y1, s4 = dn1.y2
  let last = A.last
  for (let i = from; i < to; i++) {
    const x = buf[i] * gain
    const dx = (x - last) / OS
    let y = 0
    for (let k = 1; k <= OS; k++) {
      let s = last + dx * k
      let u = ub0 * s + ub1 * p1 + ub2 * p2 - ua1 * p3 - ua2 * p4
      p2 = p1; p1 = s; p4 = p3; p3 = u
      s = ub0 * u + ub1 * q1 + ub2 * q2 - ua1 * q3 - ua2 * q4
      q2 = q1; q1 = u; q4 = q3; q3 = s
      s = Math.tanh(s + 0.15) - BIAS
      s = Math.tanh(s * 3) * 0.5
      u = db0 * s + db1 * r1 + db2 * r2 - da1 * r3 - da2 * r4
      r2 = r1; r1 = s; r4 = r3; r3 = u
      y = db0 * u + db1 * s1 + db2 * s2 - da1 * s3 - da2 * s4
      s2 = s1; s1 = u; s4 = s3; s3 = y
    }
    last = x
    buf[i] = y
  }
  up0.x1 = p1; up0.x2 = p2; up0.y1 = p3; up0.y2 = p4
  up1.x1 = q1; up1.x2 = q2; up1.y1 = q3; up1.y2 = q4
  dn0.x1 = r1; dn0.x2 = r2; dn0.y1 = r3; dn0.y2 = r4
  dn1.x1 = s1; dn1.x2 = s2; dn1.y1 = s3; dn1.y2 = s4
  A.last = last
  chainRun(A.cab, buf, from, to)
}

// Schroeder room: six damped combs per side.
function makeRoom(sizes) {
  return sizes.map((n) => ({ d: new Float32Array(n), i: 0, lp: 0 }))
}
function roomRun(combs, buf, from, to, mix) {
  const g = mix * 0.25
  // Comb by comb over the block (each reads only the dry input); the sum waits in a scratch array.
  const n = to - from
  const wet = roomScratch.length >= n ? roomScratch : (roomScratch = new Float32Array(n))
  wet.fill(0, 0, n)
  for (const c of combs) {
    const d = c.d
    const L = d.length
    let i = c.i
    let lp = c.lp
    for (let k = 0; k < n; k++) {
      const y = d[i]
      lp = lp * 0.3 + y * 0.7
      d[i] = buf[from + k] + lp * 0.78
      if (++i === L) i = 0
      wet[k] += y
    }
    c.i = i
    c.lp = Math.abs(lp) < 1e-20 ? 0 : lp
  }
  for (let k = 0; k < n; k++) buf[from + k] += wet[k] * g
}
let roomScratch = new Float32Array(BLOCK)

// ---------------------------------------------------------------------------
// The renderer

const DEFAULT_MIX = {
  drive: 28, gtr: 0.55, gtrFar: 0.08, bass: 0.55, lead: 0.16, syn: 0.1, pad: 0.3,
  drop: 0.55, riser: 0.5, room: 0.14, ind: 1,
}

/**
 * Renders track `index` step by step: a generator that yields often (every note, hit or
 * block of samples) and finally returns the result. Drive it with runChunked, or use
 * renderTrack. opts.layers (optional) limits the render to some layers, for tests:
 * 'gtr', 'bass', 'lead', 'syn', 'pad', 'drums', 'ind', 'fx'.
 */
export function* renderSteps(index, sampleRate = MUSIC_RATE, opts = {}) {
  const song = SONGS[index]
  if (!song) throw new Error(`music: no track ${index}`)
  const sr = sampleRate
  const mix = { ...DEFAULT_MIX, ...song.mix }
  const want = (k) => !opts.layers || opts.layers.includes(k)
  const P = buildPlan(song, sr)
  const N = P.N
  const L = new Float32Array(N)
  const R = new Float32Array(N)
  const S = new Float32Array(N) // scratch, reused by each layer
  const root = song.root
  yield

  // Runs fn(from, to) over [0, N) in blocks, yielding between them.
  function* blocks(fn, from = 0, to = N) {
    for (let i = from; i < to; i += BLOCK) {
      fn(i, Math.min(to, i + BLOCK))
      yield
    }
  }

  // ---- Guitars: two takes, one per side ----
  if (want('gtr')) {
    for (let take = 0; take < 2; take++) {
      S.fill(0)
      for (const n of P.gtr) {
        const rnd = rng(n.seed ^ (take * 0x9e3779b1))
        const start = n.at + Math.floor(Math.abs(rnd()) * 0.004 * sr)
        const detune = 1 + rnd() * 0.0015
        const bright = n.muted ? 0.45 : 0.75
        const amp = n.muted ? 0.9 : 0.7
        const gap = Math.round(0.0009 * sr) // 40 samples at 44.1k, as in the demo
        for (const semi of n.semis) {
          const f = mtof(root + semi) * detune
          pluck(S, start, N, f, n.dur, n.muted, bright, amp, rnd, sr)
          if (n.semis.length === 1 && !n.single) {
            pluck(S, start + gap, N, f * 1.4983, n.dur, n.muted, bright, amp * 0.8, rnd, sr)
            if (!n.muted) pluck(S, start + gap * 2, N, f * 2, n.dur, n.muted, bright, amp * 0.5, rnd, sr)
          }
        }
        yield
      }
      const A = makeAmp(sr, mix.drive)
      const near = take === 0 ? L : R
      const far = take === 0 ? R : L
      const gn = mix.gtr
      const gf = mix.gtrFar
      yield* blocks((a, b) => {
        ampRun(A, S, a, b)
        for (let i = a; i < b; i++) { near[i] += S[i] * gn; far[i] += S[i] * gf }
      })
    }
  }

  // ---- Synth bass: distorted saw plus a sine sub, locked to the guitar ----
  if (want('bass')) {
    S.fill(0)
    for (const n of P.gtr) {
      const f = mtof(root + n.semis[0])
      const inc = f / sr
      const rel = 0.01 * sr
      const len = Math.min(Math.floor(n.dur + rel), N - n.at)
      let ph = 0
      for (let k = 0; k < len; k++) {
        ph += inc
        if (ph >= 1) ph -= 1
        let env = k < 40 ? k / 40 : 1
        if (k > n.dur) env *= 1 - (k - n.dur) / rel
        S[n.at + k] += (Math.tanh((2 * ph - 1) * 3) * 0.5 + Math.sin(TAU * ph) * 0.8) * env
      }
      yield
    }
    const lp = [bq('lp', 320, 0.9, 0, sr), bq('lp', 600, 0.7, 0, sr)]
    const g = mix.bass
    yield* blocks((a, b) => {
      chainRun(lp, S, a, b)
      for (let i = a; i < b; i++) { const v = S[i] * g; L[i] += v; R[i] += v }
    })
  }

  // ---- Industrial lead: detuned saws through drive, with vibrato and an echo ----
  if (want('lead') && P.lead.length) {
    S.fill(0)
    const vibW = (TAU * 5.5) / sr
    for (const n of P.lead) {
      const f = mtof(root + 24 + n.semis[0])
      const rel = 0.05 * sr
      const att = 0.02 * sr
      const vibStart = 0.25 * sr
      const len = Math.min(Math.floor(n.dur + rel), N - n.at)
      let p0 = 0, p1 = 0, p2 = 0
      for (let k = 0; k < len; k++) {
        const vib = k > vibStart ? 1 + Math.sin(k * vibW) * 0.006 : 1
        const inc = (f * vib) / sr
        p0 += inc; if (p0 >= 1) p0 -= 1
        p1 += inc * 1.006; if (p1 >= 1) p1 -= 1
        p2 += inc * 0.5; if (p2 >= 1) p2 -= 1
        const v = 2 * p0 - 1 + 2 * p1 - 1 + 2 * p2 - 1
        let env = k < att ? k / att : 1
        if (k > n.dur) env *= 1 - (k - n.dur) / rel
        S[n.at + k] += Math.tanh(v * 2) * env
      }
      yield
    }
    const tone = [bq('hp', 250, 0.7, 0, sr), bq('lp', 2800, 0.8, 0, sr), bq('pk', 1500, 1, 4, sr)]
    const dl = Math.floor(P.stepS * 3)
    const ring = new Float32Array(dl)
    let p = 0
    const g = mix.lead
    yield* blocks((a, b) => {
      chainRun(tone, S, a, b)
      for (let i = a; i < b; i++) {
        const v = S[i] * g
        const e = ring[p]
        ring[p] = v + e * 0.35
        if (++p === dl) p = 0
        L[i] += v + e * 0.5
        R[i] += v + e * 0.2
      }
    })
  }

  // ---- Industrial synth arp: saw and square through a resonant filter that snaps shut ----
  if (want('syn') && P.syn.length) {
    const g = mix.syn
    for (const n of P.syn) {
      const f = mtof(root + 12 + n.semis[0])
      const inc = f / sr
      const rel = 0.01 * sr
      const len = Math.min(Math.floor(n.dur + rel), N - n.at)
      const panR = n.step % 2 ? 1 : 0.55
      const panL = n.step % 2 ? 0.55 : 1
      const envD = Math.exp(-18 / sr)
      let fe = 1
      let ph = 0
      let low = 0, band = 0
      for (let k = 0; k < len; k++) {
        ph += inc
        if (ph >= 1) ph -= 1
        const x = 2 * ph - 1 + (ph < 0.5 ? 0.5 : -0.5)
        fe *= envD
        const fc = 180 + 2800 * fe
        const ff = (TAU * fc) / sr
        low += ff * band
        const high = x - low - 0.28 * band
        band += ff * high
        let env = k < 30 ? k / 30 : 1
        if (k > n.dur) env *= 1 - (k - n.dur) / rel
        const v = Math.tanh(low * 1.6) * env * g
        L[n.at + k] += v * panL
        R[n.at + k] += v * panR
      }
      yield
    }
  }

  // ---- Choir: detuned saws through vowel formants, widened with a short delay ----
  if (want('pad') && P.pad.length) {
    S.fill(0)
    const detunes = [-0.007, -0.0025, 0.003, 0.0075]
    for (const n of P.pad) {
      const rnd = rng(n.seed)
      const att = 0.35 * sr
      const rel = 0.5 * sr
      const len = Math.min(Math.floor(n.dur + rel), N - n.at)
      for (const semi of n.semis) {
        const f = mtof(root + 24 + semi)
        for (const dt of detunes) {
          let ph = Math.abs(rnd())
          // Vibrato from a rotating pair (cheaper than a sine per sample).
          const vw = (TAU * (4.6 + rnd() * 0.6)) / sr
          const vp = Math.abs(rnd()) * TAU
          let vs = Math.sin(vp), vc = Math.cos(vp)
          const base = (f * (1 + dt)) / sr
          const depth = base * 0.003
          for (let k = 0; k < len; k++) {
            vs += vw * vc
            vc -= vw * vs
            ph += base + vs * depth
            if (ph >= 1) ph -= 1
            let env = k < att ? k / att : 1
            if (k > n.dur) env *= 1 - (k - n.dur) / rel
            S[n.at + k] += (2 * ph - 1) * env * 0.12
            if ((k & 65535) === 65535) yield
          }
          yield
        }
      }
    }
    const fm = [[300, 2, 0.5], [700, 6, 1], [1220, 7, 0.7], [2600, 8, 0.35]].map(([f, q, gg]) => [bq('bp', f, q, 0, sr), gg])
    const lp = bq('lp', 3500, 0.7, 0, sr)
    const delay = Math.round(0.013 * sr)
    const g = mix.pad
    yield* blocks((a, b) => {
      for (let i = a; i < b; i++) {
        const x = S[i]
        let y = 0
        for (const [F, gg] of fm) y += bqTick(F, x) * gg
        S[i] = bqTick(lp, y) * g
        L[i] += S[i]
        R[i] += i >= delay ? S[i - delay] : 0
      }
    })
  }

  // ---- Sub drops and risers ----
  if (want('fx')) {
    for (const at of P.drops) {
      let ph = 0
      const len = Math.min(Math.floor(1.6 * sr), N - at)
      for (let k = 0; k < len; k++) {
        const t = k / sr
        ph += (25 + 70 * Math.exp(-t * 3)) / sr
        const v = Math.tanh(Math.sin(TAU * ph) * 1.5) * Math.exp(-t * 1.8) * mix.drop
        L[at + k] += v
        R[at + k] += v
      }
      yield
    }
    for (const r of P.risers) {
      const rnd = rng(r.seed)
      let low = 0, band = 0
      const len = Math.min(r.len, N - r.at)
      for (let k = 0; k < len; k++) {
        const p = k / r.len
        const fc = 300 * Math.pow(20, p)
        const f = 2 * Math.sin((Math.PI * fc) / sr)
        low += f * band
        const high = rnd() - low - 0.4 * band
        band += f * high
        const v = band * p * p * mix.riser
        L[r.at + k] += v * (1 - p * 0.5)
        R[r.at + k] += v * (0.5 + p * 0.5)
        if ((k & 32767) === 32767) yield
      }
      yield
    }
  }

  // ---- Industrial hits ----
  if (want('ind') && P.ind.length) {
    const g = mix.ind
    for (const h of P.ind) {
      const rnd = rng(h.seed)
      const side = rnd() // -1..1
      const pl = 1 - Math.max(0, side) * 0.45
      const pr = 1 + Math.min(0, side) * 0.45
      if (h.ch === 'a') anvil(h.at, 430, 0.24 * g, pl, pr, rnd)
      else if (h.ch === 'p') piston(h.at, 0.4 * g, rnd)
      else if (h.ch === 'x') tick(h.at, 0.2 * g, 0.7, 1, rnd)
      else if (h.ch === 'z') servo(h.at, 0.12 * g, pl, pr)
      yield
    }
  }

  // ---- Drums ----
  if (want('drums')) {
    for (const h of P.drm) {
      const rnd = rng(h.seed)
      const ch = h.ch
      if (KICKS.includes(ch)) kick(h.at, h.gap, rnd)
      if (ch === 's' || ch === 'S' || ch === 'X') snare(h.at, 1, rnd)
      if (ch === 'r') snare(h.at, 0.55, rnd)
      if (ch === 'c' || ch === 'n') yield* cymbal(h.at, 0.5, 9, 0.35, 330, 0.7, 1, rnd)
      if (ch === 'C' || ch === 'X') yield* cymbal(h.at, 2.5, 1.3, 0.55, 260, 1, 0.7, rnd)
      if (ch === 'h' || ch === 'H') hat(h.at, rnd)
      if (ch === 't') tom(h.at, 150, 112, 9, 0.45, 0.8, 1, rnd)
      if (ch === 'T') tom(h.at, 100, 72, 7, 0.55, 1, 0.8, rnd)
      yield
    }
  }

  // ---- Room, then the bus compressor and soft limiter ----
  {
    const rl = makeRoom([1557, 1617, 1491, 1422, 1277, 1356].map((n) => Math.round((n * sr) / 44100)))
    const rr = makeRoom([1580, 1640, 1514, 1445, 1300, 1379].map((n) => Math.round((n * sr) / 44100)))
    yield* blocks((a, b) => { roomRun(rl, L, a, b, mix.room); roomRun(rr, R, a, b, mix.room) })
    let env = 0
    const att = Math.exp(-1 / (0.005 * sr))
    const rel = Math.exp(-1 / (0.12 * sr))
    const thr = 0.35
    yield* blocks((a, b) => {
      for (let i = a; i < b; i++) {
        const l = L[i], r = R[i]
        const lev = Math.max(Math.abs(l), Math.abs(r))
        env = lev > env ? att * env + (1 - att) * lev : rel * env + (1 - rel) * lev
        const gr = env > thr ? Math.pow(thr / env, 0.75) : 1
        L[i] = Math.tanh(l * gr * 1.6)
        R[i] = Math.tanh(r * gr * 1.6)
      }
    })
  }

  // ---- The loop seam: fade the end into what comes just before the loop start ----
  {
    const F = Math.round(XFADE * sr)
    const e = P.loopEnd
    const s = P.loopStart
    for (let i = 0; i < F; i++) {
      const w = (i + 1) / F
      // The two sides hold nearly the same sound, so a linear fade keeps the level.
      L[e - F + i] = L[e - F + i] * (1 - w) + L[s - F + i] * w
      R[e - F + i] = R[e - F + i] * (1 - w) + R[s - F + i] * w
    }
  }

  // ---- Level: peak-normalize to just under full scale ----
  let peak = 0
  yield* blocks((a, b) => {
    for (let i = a; i < b; i++) {
      const v = Math.max(Math.abs(L[i]), Math.abs(R[i]))
      if (v > peak) peak = v
    }
  })
  const k = opts.normalize === false ? 1 : peak > 0 ? 0.9 / Math.max(peak, 0.5) : 1
  yield* blocks((a, b) => {
    for (let i = a; i < b; i++) { L[i] *= k; R[i] *= k }
  })

  // What lies after the loop end is never played.
  const left = L.subarray(0, P.loopEnd)
  const right = R.subarray(0, P.loopEnd)
  return {
    index, name: song.name, sampleRate: sr, left, right, length: P.loopEnd,
    loopStartFrame: P.loopStart, loopEndFrame: P.loopEnd,
    loopStart: P.loopStart / sr, loopEnd: P.loopEnd / sr,
  }

  // ---- Instruments that write straight into L and R ----

  function kick(at, gap, rnd) {
    const tight = gap < 0.2
    const len = Math.min(Math.floor((tight ? Math.min(0.3, gap + 0.04) : 0.3) * sr), N - at)
    const fade = Math.floor(0.006 * sr)
    const click = bq('bp', 4000, 0.8, 0, sr)
    const dBody = Math.exp(-(tight ? 22 : 14) / sr)
    const dPitch = Math.exp(-45 / sr)
    const dClick = Math.exp(-300 / sr)
    const clickLen = Math.floor(0.03 * sr)
    let ph = 0, eb = 0.7, ep = 140, ec = 0.9
    for (let k = 0; k < len; k++) {
      ph += (45 + ep) / sr
      ep *= dPitch
      let v = Math.tanh(Math.sin(TAU * ph) * 2) * eb
      eb *= dBody
      if (k < clickLen) { v += bqTick(click, rnd()) * ec; ec *= dClick }
      if (k > len - fade) v *= (len - k) / fade
      L[at + k] += v
      R[at + k] += v
    }
  }

  function snare(at, gain, rnd) {
    const bp = bq('bp', 4000, 0.5, 0, sr)
    const hp = bq('hp', 1200, 0.7, 0, sr)
    const len = Math.min(Math.floor(0.5 * sr), N - at)
    const dTone = Math.exp(-25 / sr)
    const dNoise = Math.exp(-11 / sr)
    const dPitch = Math.exp(-50 / sr)
    let ph = 0, et = 0.6 * gain, en = 0.8 * gain, ep = 90
    for (let k = 0; k < len; k++) {
      ph += (210 + ep) / sr
      ep *= dPitch
      const v = Math.sin(TAU * ph) * et + Math.tanh(bqTick(hp, bqTick(bp, rnd())) * 3) * en
      et *= dTone
      en *= dNoise
      L[at + k] += v
      R[at + k] += v
    }
  }

  function* cymbal(at, dur, decay, gain, base, pl, pr, rnd) {
    const ratios = [2, 3, 4.16, 5.43, 6.79, 8.21]
    const hp = bq('hp', 3500, 0.7, 0, sr)
    const bp = bq('bp', 6000, 0.4, 0, sr)
    const ph = ratios.map(() => Math.abs(rnd()))
    const inc = ratios.map((r) => (r * base) / sr)
    const len = Math.min(Math.floor(dur * sr), N - at)
    const d = Math.exp(-decay / sr)
    let e = gain
    for (let k = 0; k < len; k++) {
      let v = 0
      for (let j = 0; j < 6; j++) {
        let p = ph[j] + inc[j]
        if (p >= 1) p -= 1
        ph[j] = p
        v += p < 0.5 ? 1 : -1
      }
      const y = Math.tanh(bqTick(hp, bqTick(bp, v / 6 + rnd() * 0.7)) * 2) * e
      e *= d
      L[at + k] += y * pl
      R[at + k] += y * pr
      if ((k & 16383) === 16383) yield
    }
  }

  function hat(at, rnd) {
    const hp = bq('hp', 7000, 0.7, 0, sr)
    const len = Math.min(Math.floor(0.06 * sr), N - at)
    const d = Math.exp(-70 / sr)
    let e = 0.17
    for (let k = 0; k < len; k++) {
      const v = bqTick(hp, rnd()) * e
      e *= d
      L[at + k] += v * 0.75
      R[at + k] += v
    }
  }

  function tom(at, f0, f1, decay, dur, pl, pr, rnd) {
    const len = Math.min(Math.floor(dur * sr), N - at)
    const d = Math.exp(-decay / sr)
    const dp = Math.exp(-20 / sr)
    const click = bq('bp', 2500, 0.8, 0, sr)
    let ph = 0, e = 0.75, ep = f0 - f1, ec = 0.4
    const dc = Math.exp(-250 / sr)
    for (let k = 0; k < len; k++) {
      ph += (f1 + ep) / sr
      ep *= dp
      let v = Math.tanh(Math.sin(TAU * ph) * 1.5) * e
      e *= d
      if (k < 0.02 * sr) { v += bqTick(click, rnd()) * ec; ec *= dc }
      L[at + k] += v * pl
      R[at + k] += v * pr
    }
  }

  function anvil(at, f, gain, pl, pr, rnd) {
    const parts = [[1, 1, 7], [2.31, 0.7, 10], [3.89, 0.5, 13], [5.52, 0.35, 17], [7.07, 0.25, 22]]
    const len = Math.min(Math.floor(0.6 * sr), N - at)
    const ph = parts.map(() => Math.abs(rnd()))
    const inc = parts.map(([r]) => (f * r) / sr)
    const amp = parts.map(([, a]) => a)
    const dec = parts.map(([, , d]) => Math.exp(-d / sr))
    const click = bq('hp', 2000, 0.7, 0, sr)
    let ec = 0.8
    const dc = Math.exp(-200 / sr)
    for (let k = 0; k < len; k++) {
      let v = 0
      for (let j = 0; j < 5; j++) {
        ph[j] += inc[j]
        if (ph[j] >= 1) ph[j] -= 1
        v += Math.sin(TAU * ph[j]) * amp[j]
        amp[j] *= dec[j]
      }
      if (k < 0.03 * sr) { v += bqTick(click, rnd()) * ec; ec *= dc }
      const y = Math.tanh(v * 1.5) * gain
      L[at + k] += y * pl
      R[at + k] += y * pr
    }
  }

  function piston(at, gain, rnd) {
    const len = Math.min(Math.floor(0.3 * sr), N - at)
    const bp = bq('bp', 900, 1.2, 0, sr)
    const hp = bq('hp', 3000, 0.7, 0, sr)
    const dT = Math.exp(-18 / sr), dP = Math.exp(-30 / sr), dB = Math.exp(-25 / sr), dH = Math.exp(-9 / sr)
    let ph = 0, et = 1, ep = 35, eb = 0.7, eh = 0.25
    for (let k = 0; k < len; k++) {
      ph += (35 + ep) / sr
      ep *= dP
      const n = rnd()
      const v = (Math.sin(TAU * ph) * et + bqTick(bp, n) * eb + bqTick(hp, n) * eh) * gain
      et *= dT; eb *= dB; eh *= dH
      L[at + k] += v
      R[at + k] += v
    }
  }

  function tick(at, gain, pl, pr, rnd) {
    const len = Math.min(Math.floor(0.03 * sr), N - at)
    const bp = bq('bp', 2500, 3, 0, sr)
    const d = Math.exp(-120 / sr)
    let e = gain * 2
    for (let k = 0; k < len; k++) {
      const v = bqTick(bp, rnd()) * e
      e *= d
      L[at + k] += v * pl
      R[at + k] += v * pr
    }
  }

  function servo(at, gain, pl, pr) {
    const len = Math.min(Math.floor(0.16 * sr), N - at)
    const lp = bq('lp', 3000, 0.7, 0, sr)
    let ph = 0
    for (let k = 0; k < len; k++) {
      const t = k / len
      ph += (1800 * Math.pow(250 / 1800, t)) / sr
      if (ph >= 1) ph -= 1
      const v = bqTick(lp, ph < 0.5 ? 1 : -1) * gain * (1 - t)
      L[at + k] += v * pl
      R[at + k] += v * pr
    }
  }
}

// ---------------------------------------------------------------------------
// Running work in chunks

/**
 * A function that resolves on a later turn of the event loop. It posts to a MessageChannel
 * (not slowed down like nested timers), but at least every 12 ms it waits for a timer
 * instead, so timers and frames always get their turn.
 */
export function makeTicker() {
  if (typeof MessageChannel === 'function') {
    const ch = new MessageChannel()
    const waiting = []
    let lastTimer = now()
    ch.port1.onmessage = () => { const r = waiting.shift(); if (r) r() }
    const tick = () => new Promise((res) => {
      if (now() - lastTimer >= 12) {
        setTimeout(() => { lastTimer = now(); res() }, 0)
        return
      }
      waiting.push(res)
      ch.port2.postMessage(0)
    })
    tick.close = () => {
      ch.port1.onmessage = null
      ch.port1.close()
      ch.port2.close()
      for (const r of waiting.splice(0)) r()
    }
    return tick
  }
  const tick = () => new Promise((res) => setTimeout(res, 0))
  tick.close = () => {}
  return tick
}

// Milliseconds on a clock that always moves: performance.now(), or Date.now() while that one
// stands still (a test may fake it).
const perfNow = () => (globalThis.performance && performance.now ? performance.now() : 0)
let clockP = perfNow()
let clockD = Date.now()
let clock = 0
function now() {
  const p = perfNow()
  const d = Date.now()
  clock += p > clockP ? p - clockP : Math.max(0, d - clockD)
  clockP = p
  clockD = d
  return clock
}

/**
 * Drives a generator in chunks of about budgetMs, yielding to the event loop between them.
 * opts: budgetMs (default 8), signal ({ aborted }), pause (called between chunks; may
 * return a promise to wait for), tick (custom yield). Resolves to the generator's return
 * value with stats { chunks, maxChunkMs, cpuMs }; rejects with an AbortError if aborted.
 */
export async function runChunked(gen, opts = {}) {
  const budget = opts.budgetMs ?? 8
  const tick = opts.tick || makeTicker()
  const stats = { chunks: 0, maxChunkMs: 0, cpuMs: 0 }
  try {
    for (;;) {
      if (opts.signal && opts.signal.aborted) {
        gen.return()
        const e = new Error('aborted')
        e.name = 'AbortError'
        throw e
      }
      const t0 = now()
      let r
      do r = gen.next()
      while (!r.done && now() - t0 < budget)
      const dt = now() - t0
      stats.chunks++
      stats.cpuMs += dt
      if (dt > stats.maxChunkMs) stats.maxChunkMs = dt
      if (r.done) return { value: r.value, stats }
      await tick()
      if (opts.pause) await opts.pause()
    }
  } finally {
    if (!opts.tick && tick.close) tick.close()
  }
}

/**
 * Renders track `index` (0 Outpost, 1 Foundry, 2 Hell Gate, 3 The Warden) without blocking:
 * resolves to { index, name, sampleRate, left, right, length, loopStart, loopEnd (seconds),
 * loopStartFrame, loopEndFrame, stats }. Play from 0; loop [loopStart, loopEnd).
 */
export async function renderTrack(index, sampleRate = MUSIC_RATE, opts = {}) {
  const { value, stats } = await runChunked(renderSteps(index, sampleRate, opts), opts)
  value.stats = stats
  return value
}
