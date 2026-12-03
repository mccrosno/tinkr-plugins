// The three original heavy-metal tracks from Infernal 0.2, scheduled live with Web Audio.
// They play on the original Outpost, Foundry and Hell Gate maps; music.js has the newer
// rendered tracks. The song data, instruments and scheduler are 0.2's, unchanged; they're
// wrapped in createClassicPlayer so audio.js can switch between the two kinds of music.

const white = () => Math.random() * 2 - 1

// ---------------------------------------------------------------------------
// Music notation: 16 steps a bar, "|" between bars.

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
export const CLASSIC_SONGS = SONGS.map((s) => {
  const A = { gtr: parseLine(s.A.gtr), drm: parseDrums(s.A.drm), lead: [] }
  const B = { gtr: parseLine(s.B.gtr), drm: parseDrums(s.B.drm), lead: [] }
  const C = { gtr: A.gtr, drm: A.drm, lead: parseLine(s.lead) }
  return { ...s, sections: { A, B, C } }
})

// ---------------------------------------------------------------------------
// The player

/**
 * Plays the classic songs into `out` (an AudioNode) on the context `ac`.
 * volume() returns the music volume 0..1; at 0 the scheduler keeps time but makes no sound.
 */
export function createClassicPlayer(ac, out, volume) {
  let gtrBus = null
  let leadBus = null
  let bus = null
  let noise = null

  let song = -1
  let nextTime = 0
  let section = 0
  let step = 0
  let timer = 0
  let running = false

  // Built on first use: 0.2's guitar, lead and drum chain.
  function build() {
    if (bus) return
    bus = ac.createGain()
    bus.gain.value = 1
    bus.connect(out)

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
    gtrOut.connect(bus)

    // Lead with an echo
    leadBus = ac.createGain()
    leadBus.gain.value = 0.16
    const delay = ac.createDelay(1)
    delay.delayTime.value = 0.3
    const fb = ac.createGain()
    fb.gain.value = 0.33
    leadBus.connect(bus)
    leadBus.connect(delay)
    delay.connect(fb)
    fb.connect(delay)
    delay.connect(bus)

    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = white()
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
    g.connect(bus)
    o.start(t)
    o.stop(end + 0.01)
  }

  function lead(t, midi, dur) {
    const g = ac.createGain()
    const end = t + dur * 0.97
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(1, t + 0.02)
    g.gain.setValueAtTime(1, Math.max(t + 0.021, end - 0.05))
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
    g.connect(bus)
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
    g.connect(bus)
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
    g.connect(bus)
    o.start(t)
    o.stop(t + 0.11)
  }
  const hat = (t) => noiseHit(t, 'highpass', 7000, 0.04, 0.22)
  const crash = (t) => noiseHit(t, 'highpass', 4000, 1.2, 0.3)

  function drum(t, ch) {
    if (ch === 'k' || ch === 'x' || ch === 'c') kick(t)
    if (ch === 's' || ch === 'S') snare(t)
    if (ch === 'h' || ch === 'x' || ch === 'S') hat(t)
    if (ch === 'c') crash(t)
  }

  // --- Scheduler --------------------------------------------------------
  function scheduleStep(t, s, sec, st) {
    if (volume() <= 0) return // keep time, create nothing
    const stepDur = 60 / s.bpm / 4
    for (const n of sec.gtr) {
      if (n.step !== st) continue
      guitar(t, s.root + 12 + n.n, n.len * stepDur, n.muted)
      bass(t, s.root + n.n, n.len * stepDur, n.muted)
    }
    for (const n of sec.lead) if (n.step === st) lead(t, s.root + 24 + n.n, n.len * stepDur)
    const d = sec.drm[st]
    if (d && d !== '.') drum(t, d)
  }

  function tick() {
    if (song < 0) return
    const s = CLASSIC_SONGS[song]
    const stepDur = 60 / s.bpm / 4
    if (nextTime < ac.currentTime) nextTime = ac.currentTime + 0.02
    let guard = 0
    while (nextTime < ac.currentTime + 0.12 && guard++ < 64) {
      const sec = s.sections[ORDER[section]]
      scheduleStep(nextTime, s, sec, step)
      nextTime += stepDur
      step++
      if (step >= 32) {
        step = 0
        section = (section + 1) % ORDER.length
      }
    }
  }

  function start() {
    if (running || song < 0) return
    build()
    running = true
    tick()
    timer = setInterval(tick, 40)
  }
  function halt() {
    running = false
    if (timer) clearInterval(timer)
    timer = 0
  }

  /** Starts song 0..2 from the top (or keeps it going if it's already playing). */
  function play(i) {
    if (i === song && running) return
    if (i !== song) {
      song = i
      section = 0
      step = 0
      nextTime = ac.currentTime + 0.05
    }
    halt()
    start()
  }
  /** Stops the song; notes already scheduled ring out (at most ~0.12 s ahead). */
  function stop() {
    song = -1
    halt()
  }

  return {
    play,
    stop,
    /** Stops scheduling but remembers the song and where it was. */
    pause: halt,
    /** Carries on after pause(). */
    resume: start,
    get song() { return song },
    // For tests
    _tick: tick,
  }
}
