// Infernal's sound: effects designed with ZzFX (see sfx.js), and three original heavy-metal
// tracks scheduled live with Web Audio.

import { SFX, renderSfx } from './sfx.js'

/** The rate the effects are rendered at. */
export const SFX_RATE = 44100
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const white = () => Math.random() * 2 - 1

// ---------------------------------------------------------------------------
// Music notation (see TODO.md): 16 steps a bar, "|" between bars.

const SONGS = [
  {
    name: 'Outpost', root: 38, bpm: 138,
    A: {
      gtr: '0m . 0m 0m 0m . 0m 0m 7 - - - 5 - 6 - | 0m . 0m 0m 0m . 0m 0m 3 - - - 1 - 0 -',
      drm: 'x.kkS.kkx.kkS.kk|x.kkS.kkx.kkSsSs',
    },
    B: {
      gtr: '10 - - - - - 8 - - - - - 7 - - - | 5 - - - - - 3 - - - 5 - 6 - - -',
      drm: 'c...S...k.k.S...|x...S...k.k.SsSs',
    },
    lead: '7 - - 5 - - 3 - 5 - - - - - . . | 3 - 1 - 0 - - - - - - - . . . .',
  },
  {
    name: 'Foundry', root: 36, bpm: 112,
    A: {
      gtr: '0m 0m . 0m 0m . 0m 0m . 0m . 3 - - 2 - | 0m 0m . 0m 0m . 0m 0m . 0m . 6 - - 5 -',
      drm: 'x...h...S...h.k.|x...h...S...hSkS',
    },
    B: {
      gtr: '6 - - - - - - - 5 - - - 3 - 1 - | 0 - - - - - - - - - - - . . . .',
      drm: 'c...h...S...h...|x...h...S...SSSS',
    },
    lead: '12 - - - 11 - - - 8 - - - 7 - - - | 8 - - - 7 - 6 - 5 - - - - - . .',
  },
  {
    name: 'Hell Gate', root: 35, bpm: 162,
    A: {
      gtr: '0m 0m 0m 0m 1 - 0m 0m 0m 0m 4 - 3 - 1 - | 0m 0m 0m 0m 1 - 0m 0m 7 - 6 - 5 - 4 -',
      drm: 'x.k.S.k.x.k.S.k.|x.k.S.k.x.k.SSSS',
    },
    B: {
      gtr: '5 - - - - - - - 6 - - - - - - - | 8 - - - 7 - - - 6 - - - 6 - 7 -',
      drm: 'c.h.S.h.k.h.S.h.|x.h.S.h.k.h.SSSS',
    },
    lead: '12 - 10 - 8 - 7 - 8 - 10 - 12 - - - | 13 - 12 - 10 - 8 - 7 - - - - - - -',
  },
]

/** Parses a melodic line into notes: { step, len, n, muted }. */
export function parseLine(str) {
  const tokens = str.replace(/\|/g, ' ').trim().split(/\s+/)
  if (tokens.length !== 32) throw new Error(`music: expected 32 steps, got ${tokens.length}: ${str}`)
  const notes = []
  let cur = null
  tokens.forEach((tk, step) => {
    if (tk === '-') {
      if (cur) cur.len++
      return
    }
    cur = null
    if (tk === '.') return
    const muted = tk.endsWith('m')
    const n = parseInt(tk, 10)
    if (!Number.isFinite(n)) throw new Error(`music: bad token "${tk}"`)
    cur = { step, len: 1, n, muted }
    notes.push(cur)
  })
  return notes
}

function parseDrums(str) {
  const s = str.replace(/\|/g, '')
  if (s.length !== 32) throw new Error(`music: expected 32 drum steps, got ${s.length}`)
  return s.split('')
}

// Sections play A A B C C B; C is A's guitar and drums with the lead on top.
const ORDER = ['A', 'A', 'B', 'C', 'C', 'B']
// v3 asks for a calm arrangement while exploring (setFight(false): the riff's palm mutes, bass, kick and
// hat) and a heavy one in fights (setFight(true): only the big sections, with the lead).
const CALM_ORDER = ['A']
const FIGHT_ORDER = ['C', 'C', 'B']
export const SONG_DATA = SONGS.map((s) => {
  const A = { gtr: parseLine(s.A.gtr), drm: parseDrums(s.A.drm), lead: [] }
  const B = { gtr: parseLine(s.B.gtr), drm: parseDrums(s.B.drm), lead: [] }
  const C = { gtr: A.gtr, drm: A.drm, lead: parseLine(s.lead) }
  return { ...s, sections: { A, B, C } }
})

// ---------------------------------------------------------------------------
// The audio engine

/**
 * extraSfx: more effect designs. score: v3's self-writing score (v3/music3.js); without one the three
 * tracks above play exactly as they always have.
 */
export function createAudio({ extraSfx, score = null } = {}) {
  let ac = null
  let sfxBus = null
  let musicBus = null
  let levelBus = null
  let gtrBus = null
  let leadBus = null
  let noise = null
  const buffers = {}
  let raw = null
  const lastPlayed = {}
  let musicVol = 0.5
  let sfxVol = 0.7
  let disposed = false

  // Music state
  let track = -1
  let nextTime = 0
  let section = 0
  let step = 0
  let timer = 0
  let running = false
  let fight = null // what's playing: null as written, false calm, true heavy
  let wantFight = null // what setFight asked for; taken up at the next bar

  // The effects are rendered once, on the first click or key press.
  function sounds() {
    if (!raw) {
      raw = {}
      const allSfx = { ...SFX, ...extraSfx }
      for (const k in allSfx) raw[k] = renderSfx(allSfx[k], SFX_RATE)
    }
    return raw
  }

  function ensure() {
    if (ac || disposed) return ac
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Ctx) return null
    try {
      ac = new Ctx()
    } catch {
      ac = null
      return null
    }
    sfxBus = ac.createGain()
    sfxBus.gain.value = sfxVol
    sfxBus.connect(ac.destination)
    musicBus = ac.createGain()
    musicBus.gain.value = musicVol * 0.55
    if (score) {
      // The score sets a level per bar (calm is quieter than a fight), through its own gain.
      levelBus = ac.createGain()
      musicBus.connect(levelBus)
      levelBus.connect(ac.destination)
    } else musicBus.connect(ac.destination)

    // Guitar: distortion, a highpass, a scooped middle and a cabinet lowpass.
    const shaper = ac.createWaveShaper()
    const curve = new Float32Array(1024)
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1
      curve[i] = Math.tanh(x * 9) * 0.8
    }
    shaper.curve = curve
    shaper.oversample = '2x'
    const hp = ac.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 90
    const mid = ac.createBiquadFilter()
    mid.type = 'peaking'
    mid.frequency.value = 800
    mid.Q.value = 1
    mid.gain.value = -7
    const cab = ac.createBiquadFilter()
    cab.type = 'lowpass'
    cab.frequency.value = 3200
    cab.Q.value = 0.9
    gtrBus = ac.createGain()
    gtrBus.gain.value = 1.4
    const gtrOut = ac.createGain()
    gtrOut.gain.value = 0.28
    gtrBus.connect(shaper)
    shaper.connect(hp)
    hp.connect(mid)
    mid.connect(cab)
    cab.connect(gtrOut)
    gtrOut.connect(musicBus)

    // Lead with an echo
    leadBus = ac.createGain()
    leadBus.gain.value = 0.16
    const delay = ac.createDelay(1)
    delay.delayTime.value = 0.3
    const fb = ac.createGain()
    fb.gain.value = 0.33
    leadBus.connect(musicBus)
    leadBus.connect(delay)
    delay.connect(fb)
    fb.connect(delay)
    delay.connect(musicBus)

    // 2 s, so the longest hit (the 1.2 s crash) still fits after a random start offset of up to 0.5 s.
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = white()

    const S = sounds()
    for (const k in S) {
      const b = ac.createBuffer(1, S[k].length, SFX_RATE)
      b.getChannelData(0).set(S[k])
      buffers[k] = b
    }
    return ac
  }

  /** Call on a user gesture: creates or wakes the AudioContext. */
  function unlock() {
    const a = ensure()
    if (a && a.state === 'suspended' && !pausedByUs) a.resume().catch(() => {})
    if (a && track >= 0 && !running && !pausedByUs) startScheduler()
  }

  /** Plays an effect. dist in map units (quieter with distance), pan -1..1. */
  function play(name, dist = 0, pan = 0) {
    if (!ac || pausedByUs || !buffers[name] || sfxVol <= 0) return
    const now = ac.currentTime
    if (lastPlayed[name] !== undefined && now - lastPlayed[name] < 0.03) return
    const k = clamp(1 - dist / 24, 0, 1) ** 1.5
    if (k <= 0.01) return
    lastPlayed[name] = now
    const src = ac.createBufferSource()
    src.buffer = buffers[name]
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * 0.05
    const g = ac.createGain()
    g.gain.value = k
    let out = g
    if (ac.createStereoPanner) {
      const p = ac.createStereoPanner()
      p.pan.value = clamp(pan, -1, 1) * 0.8
      g.connect(p)
      out = p
    }
    out.connect(sfxBus)
    src.connect(g)
    src.start(now)
  }

  function setSfxVolume(v) {
    sfxVol = clamp(v, 0, 100) / 100
    if (sfxBus) sfxBus.gain.value = sfxVol
  }
  function setMusicVolume(v) {
    musicVol = clamp(v, 0, 100) / 100
    if (musicBus) musicBus.gain.value = musicVol * 0.55
  }

  // --- Instruments ------------------------------------------------------
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12)

  function guitar(t, midi, dur, muted) {
    const g = ac.createGain()
    const end = t + (muted ? Math.min(dur, 0.09) : dur * 0.95)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(1, t + 0.005)
    g.gain.setValueAtTime(1, Math.max(t + 0.006, end - 0.03))
    g.gain.exponentialRampToValueAtTime(0.0001, end)
    let dest = g
    if (muted) {
      const f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = 900
      g.connect(f)
      f.connect(gtrBus)
    } else g.connect(gtrBus)
    for (const [iv, det, lvl] of [[0, -7, 0.5], [0, 7, 0.5], [7, -5, 0.4], [7, 5, 0.4], [12, 0, 0.3]]) {
      const o = ac.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = hz(midi + iv)
      o.detune.value = det
      const og = ac.createGain()
      og.gain.value = lvl * 0.3
      o.connect(og)
      og.connect(dest)
      o.start(t)
      o.stop(end + 0.01)
    }
  }

  function bass(t, midi, dur, muted) {
    const o = ac.createOscillator()
    o.type = 'square'
    o.frequency.value = hz(midi)
    const f = ac.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = muted ? 350 : 600
    const g = ac.createGain()
    const end = t + (muted ? Math.min(dur, 0.1) : dur * 0.95)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.008)
    g.gain.setValueAtTime(0.32, Math.max(t + 0.009, end - 0.03))
    g.gain.exponentialRampToValueAtTime(0.0001, end)
    o.connect(f)
    f.connect(g)
    g.connect(musicBus)
    o.start(t)
    o.stop(end + 0.01)
  }

  function lead(t, midi, dur, vol = 1) {
    const g = ac.createGain()
    const end = t + dur * 0.97
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02)
    g.gain.setValueAtTime(vol, Math.max(t + 0.021, end - 0.05))
    g.gain.exponentialRampToValueAtTime(0.0001, end)
    g.connect(leadBus)
    const lfo = ac.createOscillator()
    lfo.frequency.value = 5.5
    const lfoG = ac.createGain()
    lfoG.gain.value = 18 // cents
    lfo.connect(lfoG)
    for (const type of ['square', 'sawtooth']) {
      const o = ac.createOscillator()
      o.type = type
      o.frequency.value = hz(midi)
      lfoG.connect(o.detune)
      const og = ac.createGain()
      og.gain.value = 0.4
      o.connect(og)
      og.connect(g)
      o.start(t)
      o.stop(end + 0.01)
    }
    lfo.start(t)
    lfo.stop(end + 0.01)
  }

  function noiseHit(t, type, freq, dur, level) {
    const s = ac.createBufferSource()
    s.buffer = noise
    const f = ac.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = ac.createGain()
    g.gain.setValueAtTime(level, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    s.connect(f)
    f.connect(g)
    g.connect(musicBus)
    s.start(t, Math.random() * 0.5)
    s.stop(t + dur + 0.01)
  }

  function kick(t) {
    const o = ac.createOscillator()
    o.frequency.setValueAtTime(130, t)
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12)
    const g = ac.createGain()
    g.gain.setValueAtTime(0.9, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25)
    o.connect(g)
    g.connect(musicBus)
    o.start(t)
    o.stop(t + 0.26)
  }
  function snare(t) {
    noiseHit(t, 'highpass', 1200, 0.16, 0.55)
    const o = ac.createOscillator()
    o.type = 'triangle'
    o.frequency.setValueAtTime(200, t)
    o.frequency.exponentialRampToValueAtTime(140, t + 0.08)
    const g = ac.createGain()
    g.gain.setValueAtTime(0.4, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1)
    o.connect(g)
    g.connect(musicBus)
    o.start(t)
    o.stop(t + 0.11)
  }
  const hat = (t) => noiseHit(t, 'highpass', 7000, 0.04, 0.22)
  const crash = (t) => noiseHit(t, 'highpass', 4000, 1.2, 0.3)

  function tom(t, f) {
    const o = ac.createOscillator()
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.2)
    const g = ac.createGain()
    g.gain.setValueAtTime(0.6, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)
    o.connect(g)
    g.connect(musicBus)
    o.start(t)
    o.stop(t + 0.27)
  }

  function drum(t, ch) {
    if (ch === 'k' || ch === 'x' || ch === 'c') kick(t)
    if (ch === 's' || ch === 'S') snare(t)
    if (ch === 'h' || ch === 'x' || ch === 'S') hat(t)
    if (ch === 'c') crash(t)
    // Only v3's score uses these: high and low toms, and an open hat.
    if (ch === 't') tom(t, 190)
    if (ch === 'T') tom(t, 115)
    if (ch === 'o') noiseHit(t, 'highpass', 6000, 0.2, 0.2)
  }

  // --- Scheduler --------------------------------------------------------
  function scheduleStep(t, song, sec, st) {
    if (musicVol <= 0) return // keep time, create nothing
    const stepDur = 60 / song.bpm / 4
    const calm = fight === false
    for (const n of sec.gtr) {
      if (n.step !== st) continue
      if (!calm || n.muted) guitar(t, song.root + 12 + n.n, n.len * stepDur, n.muted)
      bass(t, song.root + n.n, n.len * stepDur, n.muted)
    }
    if (!calm) for (const n of sec.lead) if (n.step === st) lead(t, song.root + 24 + n.n, n.len * stepDur)
    let d = sec.drm[st]
    // Calm keeps the kick and hat, without snare or crash.
    if (calm) d = { c: 'k', S: 'h', s: '.' }[d] ?? d
    if (d && d !== '.') drum(t, d)
  }

  const order = () => (fight === true ? FIGHT_ORDER : fight === false ? CALM_ORDER : ORDER)

  // v3: the score hands over a bar at a time; a change of arrangement is taken up at the bar line.
  let bar = null
  function scheduleScoreStep(t, b, st, stepDur) {
    if (musicVol <= 0) return
    for (const n of b.gtr) {
      if (n.step !== st) continue
      if (b.gtrMode === 'full' || (b.gtrMode === 'muted' && n.muted)) guitar(t, b.root + 12 + n.n, n.len * stepDur, n.muted)
    }
    for (const n of b.bass) if (n.step === st) bass(t, b.root + n.n, n.len * stepDur, n.muted)
    for (const n of b.lead) if (n.step === st) lead(t, b.root + 24 + n.n, n.len * stepDur, n.vol ?? 1)
    const d = b.drm[st]
    if (d && d !== '.') drum(t, d)
  }
  function tickScore() {
    if (nextTime < ac.currentTime) nextTime = ac.currentTime + 0.02
    let guard = 0
    while (nextTime < ac.currentTime + 0.12 && guard++ < 64) {
      if (!bar || step >= 16) {
        fight = wantFight
        bar = score.nextBar(fight === true)
        step = 0
        if (levelBus) levelBus.gain.setTargetAtTime(bar.level ?? 1, nextTime, 0.25)
      }
      const stepDur = 60 / bar.bpm / 4
      scheduleScoreStep(nextTime, bar, step, stepDur)
      nextTime += stepDur
      step++
    }
  }

  function tick() {
    if (!ac || track < 0) return
    if (score) return tickScore()
    const song = SONG_DATA[track]
    const stepDur = 60 / song.bpm / 4
    if (nextTime < ac.currentTime) nextTime = ac.currentTime + 0.02
    let guard = 0
    while (nextTime < ac.currentTime + 0.12 && guard++ < 64) {
      const sec = song.sections[order()[section % order().length]]
      scheduleStep(nextTime, song, sec, step)
      nextTime += stepDur
      step++
      // A change of arrangement starts it from the top, on a bar line.
      if (step % 16 === 0 && wantFight !== fight) {
        fight = wantFight
        step = 0
        section = 0
      } else if (step >= 32) {
        step = 0
        section = (section + 1) % order().length
      }
    }
  }

  function startScheduler() {
    if (running || !ac || track < 0) return
    running = true
    tick()
    timer = setInterval(tick, 40)
  }
  function stopScheduler() {
    running = false
    if (timer) clearInterval(timer)
    timer = 0
  }

  /** Starts track 0..2 from the top (or keeps it going if it's already playing). */
  function playMusic(i) {
    if (i === track) return
    track = i
    fight = wantFight
    section = 0
    step = 0
    if (score) {
      score.start(i, fight === true)
      bar = null
    }
    nextTime = ac ? ac.currentTime + 0.05 : 0
    if (ac && !pausedByUs) {
      stopScheduler()
      startScheduler()
    }
  }
  function stopMusic() {
    track = -1
    stopScheduler()
  }

  let pausedByUs = false
  /** The panel lost focus: suspend everything. */
  function suspend() {
    pausedByUs = true
    stopScheduler()
    if (ac && ac.state === 'running') ac.suspend().catch(() => {})
  }
  /** Focus came back. */
  function resume() {
    pausedByUs = false
    if (!ac) return
    if (ac.state === 'suspended') ac.resume().catch(() => {})
    startScheduler()
  }

  function dispose() {
    disposed = true
    stopScheduler()
    if (ac) ac.close().catch(() => {})
    ac = null
  }

  /** null plays the track as written, false calm, true heavy. Takes effect at the next bar. */
  function setFight(state) {
    wantFight = state === null ? null : !!state
    if (!running) fight = wantFight
  }

  return {
    unlock, play, setSfxVolume, setMusicVolume, playMusic, stopMusic, suspend, resume, dispose, setFight,
    get context() { return ac },
    get track() { return track },
    // For tests
    _sounds: sounds,
    _tick: tick,
  }
}
