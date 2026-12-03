// Infernal v3's music: three composed tracks, each written out bar by bar, in two arrangements.
//
//   heavy (fights):   intro, verse, pre-chorus or breakdown, chorus with its melody, a written solo,
//                     and round again from the verse. About a minute and a half before it repeats.
//   calm (exploring): the same chord progressions played quietly: arpeggios over the bass, palm-muted
//                     chugs on the chord roots, light drums, and the chorus melody hinted at softly.
//
// Nothing is random: every note is written here, in the track's key, and the melodies land on chord
// tones. ../audio.js plays the bars (createAudio({ score })), asking nextBar(fight) at every bar line;
// switching arrangement starts the other one from its top.
//
// A bar is { bpm, root, gtr, bass, lead, drm, gtrMode }. Notes are { step, len, n, muted, vol } in
// semitones above the root: guitar an octave up, bass at the root, lead two octaves up. drm is 16
// drum characters (k kick, s/S snare, h hat, x kick and hat, c crash, t/T toms, o open hat).

/** One bar of notation: 16 tokens, a number (m for palm-muted), - to hold, . to rest. */
export function parseBar(str) {
  const tokens = str.trim().split(/\s+/)
  if (tokens.length !== 16) throw new Error(`music3: expected 16 steps, got ${tokens.length}: ${str}`)
  const notes = []
  let cur = null
  tokens.forEach((tk, step) => {
    if (tk === '-') {
      if (cur) cur.len++
      return
    }
    cur = null
    if (tk === '.') return
    const n = parseInt(tk, 10)
    if (!Number.isFinite(n)) throw new Error(`music3: bad token "${tk}"`)
    cur = { step, len: 1, n, muted: tk.endsWith('m') }
    notes.push(cur)
  })
  return notes
}

// Bar builders for chord rhythms. r is the chord's root in semitones.
const strum = (r) => `${r} - - - - - ${r}m ${r}m ${r} - - - ${r}m ${r}m ${r}m ${r}m`
const doom = (r) => `${r} - - - - - - - ${r}m . ${r}m . ${r}m ${r}m . .`
const hold = (r) => `${r} - - - - - - - - - - - - - - -`
const chug = (r) => `${r}m . . . . . . . ${r}m . . . . . . .`

// A chord: root and quality ('m' minor, 'M' major), as in '0m' or '8M'.
const chord = (c) => ({ r: parseInt(c, 10), minor: c.endsWith('m') })

// Calm: an arpeggio in eighth notes, an octave below the lead's register.
function arp(c) {
  const { r, minor } = chord(c)
  const third = minor ? 3 : 4
  const offs = [0, 7, 12, 12 + third, 12, 7, third, 7]
  return offs.map((o, k) => ({ step: k * 2, len: 2, n: r + o - 12, vol: 0.55 }))
}

// ---------------------------------------------------------------------------
// The tracks

const DRUM = {
  gallop: 'x.kkS.kkx.kkS.kk',
  gallopEnd: 'x.kkS.kkx.kkSsSs',
  rock: 'x.h.S.h.x.hxS.h.',
  beat: 'x.h.S.h.x.h.S.h.',
  half: 'x.h.h.h.S.h.h.h.',
  doom: 'x...h...S...h.k.',
  doomEnd: 'x...h...S...hSkS',
  slow: 'x.......S.......',
  thrash: 'x.k.S.k.x.k.S.k.',
  blast: 'xSxSxSxSxSxSxSxS',
  fill1: 'x.x.SSSSttttTTTT',
  fill2: 'x...S.S.SSttTTTT',
  fill3: 'S.S.S.SSttTTttTT',
  calm: 'k...h...k...h...',
  calm2: 'k.h.h.h.k.h.h.h.',
  calmEnd: 'k...h...k.h.o...',
  drone: 'k...............',
}
const crash = (d) => 'c' + d.slice(1)

// Builds bars from parallel lists; g and l are notation strings, d drum strings, c chords.
function bars(g, d, l = [], c = []) {
  return g.map((gs, k) => ({ g: gs, d: d[k] ?? d[d.length - 1], l: l[k] || null, c: c[k] || null }))
}

const OUTPOST = (() => {
  const A1 = '0m . 0m 0m 0m . 0m 0m 0m . 0m 0m 3 - 5 -'
  const A2 = '0m . 0m 0m 0m . 0m 0m 0m . 0m 0m 1 - 0 -'
  const A3 = '0m . 0m 0m 0m . 0m 0m 8 - - - 7 - 5 -'
  const A4 = '0m . 0m 0m 0m . 0m 0m 10 - - - 12 - - -'
  const gallop = '0m . 0m 0m 0m . 0m 0m 0m . 0m 0m 0m . 0m 0m'
  const chorusChords = ['0m', '8M', '10M', '7M', '0m', '8M', '10M', '7M']
  const theme = [
    '12 - - - 10 - 12 - 15 - - - 14 - 12 -',
    '15 - - - 14 - 12 - 8 - - - 10 - 8 -',
    '10 - 12 - 14 - - - 17 - - - 15 - 14 -',
    '19 - - - 17 - 14 - 11 - - - - - - -',
    '12 - - - 10 - 12 - 15 - - - 17 - 19 -',
    '20 - - - 19 - 17 - 15 - - - 14 - 12 -',
    '10 - 12 - 14 - 15 - 17 - - - 19 - - -',
    '19 - - - 14 - - - 11 - - - - - - -',
  ]
  const verse = bars([A1, A2, A1, A3, A1, A2, A1, A4], [crash(DRUM.gallop), DRUM.gallop, DRUM.gallop, DRUM.gallop, DRUM.gallop, DRUM.gallop, DRUM.gallop, DRUM.gallopEnd])
  return {
    name: 'Outpost', root: 38, bpm: 138,
    heavy: {
      intro: bars([hold(0), gallop, gallop, '0m . 0m 0m 0m . 0m 0m 3 - - - 5 - - -'], ['c...............', 'x.kkx.kkx.kkx.kk', 'x.kkx.kkx.kkx.kk', DRUM.fill1]),
      verse,
      pre: bars([strum(8), strum(10), strum(5), '7 - - - - - - - 7m 7m 7m 7m 7m 7m 7m 7m'], [crash(DRUM.rock), DRUM.rock, DRUM.rock, DRUM.fill3]),
      chorus: bars(chorusChords.map((c) => strum(chord(c).r)), [crash(DRUM.beat), DRUM.beat, DRUM.beat, DRUM.beat, crash(DRUM.beat), DRUM.beat, DRUM.beat, DRUM.fill2], theme, chorusChords),
      breakdown: bars(['0m . . 0m . . 0m . 0m . . . 1 - - -', '0m . . 0m . . 0m . 0m . . . 1 - - -', '0m . . 0m . . 0m . 0m . . . 1 - - -', '1 - - - - - - - 0 - - - - - - -'], [crash(DRUM.half), DRUM.half, DRUM.half, DRUM.fill1]),
      solo: bars([A1, A2, A1, A3, A1, A2, A1, A4], [crash(DRUM.gallop), DRUM.gallop, DRUM.gallop, DRUM.gallop, DRUM.gallop, DRUM.gallop, DRUM.gallop, DRUM.fill2], [
        '12 . 15 . 17 . 19 . 20 - 19 - 17 - 15 -',
        '17 - 15 - 14 - 12 - 13 - 12 - 10 - - -',
        '12 15 17 19 20 19 17 15 17 - - - 19 - 20 -',
        '22 - - - 20 - 19 - 20 - 19 - 17 - 15 -',
        '24 - - - 22 - 24 - 27 - - - 24 - 22 -',
        '20 - 19 - 17 - 15 - 17 - - - 13 - 12 -',
        '12 13 15 17 19 20 22 24 22 20 19 17 15 17 19 20',
        '24 - - - - - - - 22 - - - 24 - - -',
      ]),
    },
    heavyOrder: ['intro', 'verse', 'pre', 'chorus', 'breakdown', 'solo', 'pre', 'chorus'],
    loopFrom: 1,
    calm: {
      a: ['0m', '0m', '8M', '10M', '0m', '0m', '5m', '7M'],
      b: chorusChords,
      bTheme: theme,
      drone: 0,
    },
  }
})()

const FOUNDRY = (() => {
  const R1 = '0m 0m . 0m 0m . 0m 0m . 0m . 3 - - 2 -'
  const R2 = '0m 0m . 0m 0m . 0m 0m . 0m . 6 - - 5 -'
  const R3 = '0m 0m . 0m 0m . 0m 0m 8 - - - 7 - - -'
  const R4 = '0m 0m . 0m 0m . 0m 0m 1 - - - - - - -'
  const chorusChords = ['0m', '8M', '5m', '7M', '0m', '8M', '1M', '7M']
  const theme = [
    '12 - - - - - - - 15 - - - 14 - 12 -',
    '12 - - - - - 10 - 8 - - - - - - -',
    '8 - - - 10 - 12 - 17 - - - 15 - - -',
    '14 - - - - - 11 - 7 - - - - - - -',
    '12 - - - - - - - 15 - - - 19 - - -',
    '20 - - - - - 19 - 15 - - - 17 - - -',
    '13 - - - 15 - 17 - 20 - - - 17 - - -',
    '19 - - - 17 - 14 - 11 - - - - - - -',
  ]
  return {
    name: 'Foundry', root: 36, bpm: 112,
    heavy: {
      intro: bars([hold(0), '0 - - - - - - - 1 - - - - - - -', '0 - - - - - - - 8 - - - 7 - - -', R1], ['c...............', DRUM.slow, DRUM.slow, DRUM.fill2]),
      verse: bars([R1, R2, R1, R3, R1, R2, R1, R4], [crash(DRUM.doom), DRUM.doom, DRUM.doom, DRUM.doom, DRUM.doom, DRUM.doom, DRUM.doom, DRUM.doomEnd]),
      chorus: bars(chorusChords.map((c) => doom(chord(c).r)), ['c...h...S...h...', DRUM.doom, DRUM.doom, DRUM.doom, crash(DRUM.doom), DRUM.doom, DRUM.doom, DRUM.fill2], theme, chorusChords),
      breakdown: bars(['0m . . . 0m . . . 0m . 0m . 6 - - -', '0m . . . 0m . . . 0m . 0m . 6 - - -', '0m . . . 0m . . . 0m . 0m . 6 - - -', '6 - - - - - - - 7 - - - - - - -'], [crash(DRUM.half), DRUM.half, DRUM.half, DRUM.fill1]),
      solo: bars([R1, R2, R1, R3, R1, R2, R1, R4], [crash(DRUM.doom), DRUM.doom, DRUM.doom, DRUM.doom, DRUM.doom, DRUM.doom, DRUM.doom, DRUM.fill2], [
        '15 - - - 14 - 12 - 15 - 17 - 19 - - -',
        '18 - - - 17 - 15 - 14 - 12 - - - - -',
        '12 - 15 - 17 - 19 - 20 - 19 - 17 - 15 -',
        '20 - - - 19 - - - 17 - - - 15 - 14 -',
        '24 - - - 22 - 24 - 27 - - - 24 - - -',
        '22 - 20 - 19 - 17 - 18 - 17 - 15 - - -',
        '12 14 15 17 19 20 22 24 22 20 19 17 15 14 12 11',
        '12 - - - - - - - - - - - - - - -',
      ]),
    },
    heavyOrder: ['intro', 'verse', 'chorus', 'breakdown', 'solo', 'verse', 'chorus'],
    loopFrom: 1,
    calm: {
      a: ['0m', '0m', '8M', '7M', '0m', '0m', '1M', '7M'],
      b: chorusChords,
      bTheme: theme,
      drone: 0,
    },
  }
})()

const HELL_GATE = (() => {
  const T1 = '0m 0m 0m 0m 1 - 0m 0m 0m 0m 4 - 5 - 4 -'
  const T2 = '0m 0m 0m 0m 1 - 0m 0m 0m 0m 7 - 5 - 4 -'
  const T3 = '0m 0m 0m 0m 1 - 0m 0m 8 - 7 - 5 - 4 -'
  const T4 = '0m 0m 0m 0m 1 - 0m 0m 10 - - - 12 - - -'
  const pedal = '0m 0m 0m 0m 0m 0m 0m 0m 0m 0m 0m 0m 0m 0m 0m 0m'
  const chorusChords = ['0M', '1M', '5m', '10m', '0M', '1M', '10m', '0M']
  const theme = [
    '12 - - - 16 - 19 - 16 - 17 - 13 - 12 -',
    '13 - - - 17 - 20 - 17 - - - 13 - - -',
    '17 - 20 - 24 - - - 20 - 17 - - - - -',
    '22 - - - 20 - 17 - 13 - - - 12 - 10 -',
    '12 - - - 16 - 19 - 24 - - - 22 - 20 -',
    '20 - - - 17 - 20 - 25 - - - 24 - 20 -',
    '22 - 20 - 17 - 13 - 17 - 13 - 12 - 10 -',
    '24 - - - - - - - 19 - - - 12 - - -',
  ]
  return {
    name: 'Hell Gate', root: 35, bpm: 162,
    heavy: {
      intro: bars([hold(0), pedal, pedal, '1 - - - - - - - 0 - - - - - - -'], ['c...............', 'x.x.x.x.x.x.x.x.', 'x.x.S.x.x.x.S.x.', DRUM.fill1]),
      verse: bars([T1, T2, T1, T3, T1, T2, T1, T4], [crash(DRUM.thrash), DRUM.thrash, DRUM.thrash, DRUM.thrash, DRUM.thrash, DRUM.thrash, DRUM.thrash, 'x.k.S.k.x.k.SSSS']),
      chorus: bars(chorusChords.map((c) => strum(chord(c).r)), [crash(DRUM.beat), DRUM.beat, DRUM.beat, DRUM.beat, crash(DRUM.beat), DRUM.beat, DRUM.beat, DRUM.fill1], theme, chorusChords),
      blast: bars([T1, T2, T1, T4], [crash(DRUM.blast), DRUM.blast, DRUM.blast, DRUM.fill3]),
      breakdown: bars(['0m . . 0m . . 0m . 1 - - - 0m . 0m .', '0m . . 0m . . 0m . 1 - - - 0m . 0m .', '0m . . 0m . . 0m . 1 - - - 0m . 0m .', '1 - - - - - - - 0 - - - - - - -'], [crash(DRUM.half), DRUM.half, DRUM.half, DRUM.fill2]),
      solo: bars([T1, T2, T1, T3, T1, T2, T1, T4], [crash(DRUM.thrash), DRUM.thrash, DRUM.thrash, DRUM.thrash, DRUM.thrash, DRUM.thrash, DRUM.thrash, DRUM.fill1], [
        '12 13 16 17 19 20 22 24 22 20 19 17 16 13 12 -',
        '24 - - - 25 - 24 - 22 - 20 - 19 - - -',
        '19 20 19 17 16 17 16 13 12 13 16 17 19 - - -',
        '20 - - - 19 - - - 17 - - - 16 - 13 -',
        '24 25 24 22 24 25 28 29 28 25 24 22 20 22 24 -',
        '29 - - - 28 - 25 - 24 - - - 22 - 20 -',
        '19 - 20 - 22 - 24 - 25 - 24 - 22 - 20 -',
        '24 - - - - - - - - - - - - - - -',
      ]),
    },
    heavyOrder: ['intro', 'verse', 'chorus', 'blast', 'solo', 'breakdown', 'chorus'],
    loopFrom: 1,
    calm: {
      a: ['0M', '0M', '1M', '0M', '0M', '0M', '5m', '1M'],
      b: chorusChords,
      bTheme: theme,
      drone: 0,
    },
  }
})()

const TRACKS = [OUTPOST, FOUNDRY, HELL_GATE]

// ---------------------------------------------------------------------------
// Turning the written bars into what audio.js plays

function heavyBar(b) {
  const gtr = parseBar(b.g)
  return { gtr, bass: gtr.map((n) => ({ ...n })), lead: b.l ? parseBar(b.l).map((n) => ({ ...n, vol: 0.85 })) : [], drm: b.d, gtrMode: 'full', chord: b.c }
}

// The calm arrangement of one chord: arpeggio, bass, palm-muted chugs on the root.
function calmBar(c, drm, theme = null) {
  const { r } = chord(c)
  return {
    gtr: parseBar(chug(r)),
    bass: [{ step: 0, len: 16, n: r, muted: false }],
    lead: theme ? parseBar(theme).map((n) => ({ ...n, n: n.n - 12, vol: 0.6 })) : arp(c),
    drm, gtrMode: 'muted', chord: c,
  }
}

function heavyForm(t, fromTop) {
  const order = fromTop ? t.heavyOrder : t.heavyOrder.slice(t.loopFrom)
  return order.flatMap((name) => t.heavy[name].map(heavyBar))
}

// Calm: the verse progression twice, the chorus progression with its melody played softly over the
// second half, the verse progression again, then four bars of the bass alone on the root.
function calmForm(t) {
  const c = t.calm
  const out = []
  const run = (chords, themeFrom = null) =>
    chords.forEach((ch, k) => {
      const drm = k === chords.length - 1 ? DRUM.calmEnd : k % 2 ? DRUM.calm2 : DRUM.calm
      out.push(calmBar(ch, drm, themeFrom !== null && k >= themeFrom ? c.bTheme[k] : null))
    })
  run(c.a)
  run(c.a)
  run(c.b, 4)
  run(c.a)
  for (let k = 0; k < 4; k++) {
    out.push({ gtr: [], bass: [{ step: 0, len: 16, n: c.drone, muted: false }], lead: [], drm: k === 3 ? DRUM.calmEnd : DRUM.drone, gtrMode: 'none', chord: null })
  }
  return out
}

/** The tracks as written, and the forms built from them (for tests). */
export const TRACK_DATA = TRACKS.map((t) => ({ name: t.name, root: t.root, bpm: t.bpm, heavy: heavyForm(t, true), heavyLoop: heavyForm(t, false), calm: calmForm(t) }))

export function createScore() {
  let track = 0
  let heavy = null
  let queue = []
  let cycle = 0

  function refill(fromTop) {
    const t = TRACK_DATA[track]
    queue.push(...(heavy ? (fromTop ? t.heavy : t.heavyLoop) : t.calm))
    cycle++
  }

  return {
    /** Starts a track from the top. */
    start(i, fight) {
      track = Math.max(0, Math.min(TRACKS.length - 1, i | 0))
      heavy = !!fight
      queue = []
      refill(true)
    },
    /** The next bar; fight true for the heavy arrangement. Changing it starts that one from the top. */
    nextBar(fight) {
      if (!!fight !== heavy) {
        heavy = !!fight
        queue = []
        refill(true)
      }
      if (!queue.length) refill(false)
      const t = TRACK_DATA[track]
      const bar = queue.shift()
      // Calm plays at under half the level of a fight.
      return { bpm: t.bpm, root: t.root, gtr: bar.gtr, bass: bar.bass, lead: bar.lead, drm: bar.drm, gtrMode: bar.gtrMode, level: heavy ? 1 : 0.45 }
    },
    get cycle() {
      return cycle
    },
  }
}
