// Voxel Valley: small sound effects made on the fly with Web Audio (no sound files).

const MATERIAL = {
  soft: { filter: 'lowpass', freq: 650, q: 0.8, dur: 0.13 },
  hard: { filter: 'bandpass', freq: 1700, q: 1.2, dur: 0.09, click: 150 },
  wood: { filter: 'bandpass', freq: 650, q: 4, dur: 0.1, click: 230 },
  sand: { filter: 'highpass', freq: 1800, q: 0.7, dur: 0.12 },
  snow: { filter: 'lowpass', freq: 1300, q: 0.5, dur: 0.14 },
  leaf: { filter: 'highpass', freq: 2800, q: 0.8, dur: 0.08 },
  glass: { filter: 'highpass', freq: 3000, q: 1, dur: 0.06, ring: 1900 },
  water: { filter: 'lowpass', freq: 480, q: 2, dur: 0.3 },
}

export class Sfx {
  constructor() {
    this.ctx = null
    this.volume = 0.5
  }

  /** Call from a click or key press: browsers only start audio after one. */
  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext()
        this.master = this.ctx.createGain()
        this.master.gain.value = this.volume
        this.master.connect(this.ctx.destination)
        const len = this.ctx.sampleRate
        this.noise = this.ctx.createBuffer(1, len, len)
        const d = this.noise.getChannelData(0)
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
      } catch {
        this.ctx = null
        return
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v))
    if (this.master) this.master.gain.value = this.volume
  }

  burst(m, gain, durScale, pitch) {
    const c = this.ctx, t = c.currentTime
    const src = c.createBufferSource()
    src.buffer = this.noise
    src.playbackRate.value = pitch
    const f = c.createBiquadFilter()
    f.type = m.filter
    f.frequency.value = m.freq * pitch
    f.Q.value = m.q
    const g = c.createGain()
    const dur = m.dur * durScale
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    src.connect(f).connect(g).connect(this.master)
    src.start(t, Math.random() * 0.5)
    src.stop(t + dur + 0.02)
  }

  tone(freq, dur, gain, type = 'sine', slideTo) {
    const c = this.ctx, t = c.currentTime
    const o = c.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
    const g = c.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.connect(g).connect(this.master)
    o.start(t)
    o.stop(t + dur + 0.02)
  }

  /** kind: 'dig' | 'place' | 'step' | 'splash'; material: a block's sound name. */
  play(kind, material = 'soft', level = 1) {
    if (!this.ctx || this.ctx.state !== 'running' || this.volume <= 0) return
    const m = MATERIAL[material] || MATERIAL.soft
    const pitch = 0.85 + Math.random() * 0.3
    if (kind === 'whine') {
      // a wisp's warning: a rising, wavering hum just before it strikes
      const c = this.ctx, t = c.currentTime
      const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain()
      o.type = 'sawtooth'
      o.frequency.setValueAtTime(180, t)
      o.frequency.exponentialRampToValueAtTime(720, t + 0.9)
      lfo.frequency.value = 18
      lg.gain.value = 25
      lfo.connect(lg).connect(o.frequency)
      const f = c.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = 1400
      g.gain.setValueAtTime(0.001, t)
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.8)
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.0)
      o.connect(f).connect(g).connect(this.master)
      o.start(t); lfo.start(t)
      o.stop(t + 1.05); lfo.stop(t + 1.05)
      return
    }
    if (kind === 'wisphit') {
      this.burst(MATERIAL.glass, 0.4, 1.5, pitch * 0.6)
      this.tone(520 * pitch, 0.18, 0.12, 'square', 260 * pitch)
      return
    }
    if (kind === 'wispdie' || kind === 'wispfade') {
      const notes = kind === 'wispdie' ? [880, 660, 440, 330] : [660, 494]
      notes.forEach((f, i) => setTimeout(() => this.ctx && this.tone(f * pitch, 0.25, kind === 'wispdie' ? 0.1 : 0.05, 'triangle', f * 0.8), i * 70))
      if (kind === 'wispdie') this.burst(MATERIAL.leaf, 0.35, 3, 0.6)
      return
    }
    if (kind === 'chime') {
      ;[523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.ctx && this.tone(f, 0.5, 0.07, 'sine'), i * 90))
      return
    }
    if (kind === 'roar') {
      const c = this.ctx, t = c.currentTime
      const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter()
      o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(110, t + 0.5); o.frequency.exponentialRampToValueAtTime(45, t + 1.4)
      f.type = 'lowpass'; f.frequency.value = 600
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5)
      o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + 1.55)
      this.burst(MATERIAL.soft, 0.5, 8, 0.4)
      return
    }
    if (kind === 'rumble') {
      // the slam's warning: a deep, building rumble
      const c = this.ctx, t = c.currentTime
      const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 1.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.35)
      src.connect(f).connect(g).connect(this.master); src.start(t); src.stop(t + 1.4)
      return
    }
    if (kind === 'slam') {
      this.tone(90, 0.5, 0.35, 'sine', 30)
      this.burst(MATERIAL.hard, 0.7, 4, 0.5)
      return
    }
    if (kind === 'charge') {
      // the volley's warning: a crackling, rising hiss
      const c = this.ctx, t = c.currentTime
      const src = c.createBufferSource(); src.buffer = this.noise
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(3000, t + 0.9)
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0)
      src.connect(f).connect(g).connect(this.master); src.start(t); src.stop(t + 1.05)
      return
    }
    if (kind === 'fireball') {
      this.burst(MATERIAL.soft, 0.45, 3, 1.4)
      this.tone(300, 0.3, 0.08, 'sawtooth', 120)
      return
    }
    if (kind === 'wardenfall') {
      ;[392, 330, 262, 196, 131].forEach((f, i) => setTimeout(() => this.ctx && this.tone(f, 0.6, 0.12, 'triangle', f * 0.7), i * 140))
      this.burst(MATERIAL.hard, 0.8, 10, 0.35)
      return
    }
    if (kind === 'thunder') {
      const c = this.ctx, t = c.currentTime
      const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900 * level, t); f.frequency.exponentialRampToValueAtTime(120, t + 2.5)
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6 * level, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 3)
      src.connect(f).connect(g).connect(this.master); src.start(t); src.stop(t + 3.1)
      return
    }
    if (kind === 'munch') {
      for (let i = 0; i < 3; i++) setTimeout(() => this.ctx && this.burst(MATERIAL.leaf, 0.3, 0.8, 0.7 + Math.random() * 0.3), i * 140)
      return
    }
    if (kind === 'talk') {
      // a few soft syllables, pitched by the speaker
      const v = typeof material === 'number' ? material : 1
      for (let i = 0; i < 4; i++) setTimeout(() => this.ctx && this.tone((220 + Math.random() * 120) * v, 0.08, 0.06, 'triangle'), i * 85)
      return
    }
    if (kind === 'trade') {
      ;[784, 988].forEach((f, i) => setTimeout(() => this.ctx && this.tone(f, 0.2, 0.07, 'triangle'), i * 90))
      return
    }
    if (kind === 'croak') {
      // two low, rough pulses
      const c = this.ctx, v = level * (typeof material === 'number' ? material : 1)
      for (const [at, f] of [[0, 110], [0.16, 95]]) setTimeout(() => {
        if (!this.ctx) return
        const t = c.currentTime, o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter()
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f * pitch, t); o.frequency.exponentialRampToValueAtTime(f * 0.7 * pitch, t + 0.12)
        fl.type = 'lowpass'; fl.frequency.value = 700
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.13 * level, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13)
        o.connect(fl).connect(g).connect(this.master); o.start(t); o.stop(t + 0.15)
      }, at * 1000)
      void v
      return
    }
    if (kind === 'click') {
      for (let i = 0; i < 3; i++) setTimeout(() => this.ctx && this.burst(MATERIAL.hard, 0.18 * level, 0.25, 2.2), i * 55)
      return
    }
    if (kind === 'snort') {
      this.burst(MATERIAL.soft, 0.4 * level, 1.8, 0.6)
      return
    }
    if (kind === 'chirp') {
      // a few quick, sliding whistles
      const n = 2 + Math.floor(Math.random() * 3), base = 2600 + Math.random() * 900
      for (let i = 0; i < n; i++) setTimeout(() => this.ctx && this.tone(base * (0.9 + Math.random() * 0.3), 0.07, 0.05 * level, 'sine', base * 1.35), i * 95)
      return
    }
    if (kind === 'cricket') {
      // a rapid trill
      const f = 4200 + Math.random() * 600
      for (let i = 0; i < 6; i++) setTimeout(() => this.ctx && this.tone(f, 0.025, 0.025 * level, 'square'), i * 32)
      return
    }
    if (kind === 'treasure') {
      ;[659, 784, 988, 1319, 1568].forEach((f, i) => setTimeout(() => this.ctx && this.tone(f, 0.35, 0.07, 'triangle'), i * 70))
      this.burst(MATERIAL.wood, 0.4, 1.2, 0.9)
      return
    }
    if (kind === 'grow') {
      ;[392, 523, 659].forEach((f, i) => setTimeout(() => this.ctx && this.tone(f, 0.4, 0.05, 'sine', f * 1.05), i * 110))
      this.burst(MATERIAL.leaf, 0.35, 2, 0.8)
      return
    }
    if (kind === 'yawn') {
      this.tone(220, 1.2, 0.08, 'sine', 140)
      return
    }
    if (kind === 'squeak') {
      // material is the creature's voice pitch here
      const v = typeof material === 'number' ? material : 1
      this.tone(900 * v * pitch, 0.12, 0.12, 'triangle', 1500 * v * pitch)
      setTimeout(() => this.ctx && this.tone(1300 * v * pitch, 0.1, 0.08, 'triangle', 1000 * v * pitch), 90)
      return
    }
    // --- gloomcrawlers (material is a pitch here) ---
    if (kind === 'hiss') {
      // the crawler's warning: a rising hiss with a rattle under it
      const v = typeof material === 'number' ? material : 1
      const c = this.ctx, t = c.currentTime
      const src = c.createBufferSource()
      src.buffer = this.noise
      const f = c.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.setValueAtTime(2500 * v, t)
      f.frequency.exponentialRampToValueAtTime(5200 * v, t + 0.7)
      f.Q.value = 1.4
      const g = c.createGain()
      g.gain.setValueAtTime(0.001, t)
      g.gain.exponentialRampToValueAtTime(0.32 * level, t + 0.55)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.8)
      src.connect(f).connect(g).connect(this.master)
      src.start(t, Math.random() * 0.5)
      src.stop(t + 0.85)
      for (let i = 0; i < 6; i++) setTimeout(() => this.ctx && this.burst(MATERIAL.hard, 0.08 * level, 0.18, 1.6 * v), i * 110)
      return
    }
    if (kind === 'chitter') {
      const v = typeof material === 'number' ? material : 1
      const n = 4 + Math.floor(Math.random() * 4)
      for (let i = 0; i < n; i++) setTimeout(() => this.ctx && this.burst(MATERIAL.hard, 0.12 * level, 0.15, (1.8 + Math.random() * 0.6) * v), i * 45)
      return
    }
    if (kind === 'leap') {
      this.burst(MATERIAL.leaf, 0.3 * level, 0.8, 1.4)
      this.tone(420 * pitch, 0.18, 0.05, 'sawtooth', 900)
      return
    }
    if (kind === 'crawlerhit') {
      this.burst(MATERIAL.hard, 0.45, 0.5, 1.1 * pitch)
      this.tone(700 * pitch, 0.1, 0.07, 'square', 380)
      return
    }
    if (kind === 'crawlerdie') {
      this.burst(MATERIAL.hard, 0.5, 1.2, 0.8)
      ;[520, 390, 260, 170].forEach((f, i) => setTimeout(() => this.ctx && this.tone(f * pitch, 0.12, 0.06, 'square', f * 0.7), i * 60))
      return
    }
    // --- fishing ---
    if (kind === 'cast') {
      this.burst(MATERIAL.leaf, 0.25, 0.9, 1.8)
      this.tone(1400 * pitch, 0.3, 0.025, 'sine', 500)
      return
    }
    if (kind === 'plip') {
      const v = typeof material === 'number' ? material : 1
      this.tone(900 * v * pitch, 0.08, 0.06 * level, 'sine', 1600 * v)
      this.burst(MATERIAL.water, 0.12 * level, 0.4, 1.6)
      return
    }
    if (kind === 'bite') {
      this.burst(MATERIAL.water, 0.6, 1.8, 1.1)
      this.tone(260, 0.22, 0.08, 'sine', 110)
      setTimeout(() => this.ctx && this.tone(1200, 0.08, 0.06, 'triangle', 1800), 60)
      return
    }
    if (kind === 'reel') {
      for (let i = 0; i < 7; i++) setTimeout(() => this.ctx && this.burst(MATERIAL.wood, 0.07, 0.12, 2.4), i * 40)
      return
    }
    if (kind === 'catch') {
      ;[523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.ctx && this.tone(f, 0.25, 0.07, 'triangle'), i * 60))
      this.burst(MATERIAL.water, 0.45, 1.3, 1.2)
      return
    }
    if (kind === 'pickup') {
      this.tone(880 * pitch, 0.06, 0.05, 'triangle', 1500 * pitch)
      return
    }
    // --- companions ---
    if (kind === 'purr') {
      const v = typeof material === 'number' ? material : 1
      ;[1, 1.25, 1.5].forEach((k, i) => setTimeout(() => this.ctx && this.tone(700 * v * k, 0.14, 0.07, 'triangle', 900 * v * k), i * 80))
      return
    }
    if (kind === 'sniff') {
      for (let i = 0; i < 3; i++) setTimeout(() => this.ctx && this.burst(MATERIAL.soft, 0.18, 0.35, 1.5), i * 120)
      return
    }
    if (kind === 'splash') {
      this.burst(MATERIAL.water, 0.5, 1.6, pitch)
      this.tone(300 * pitch, 0.18, 0.06, 'sine', 120)
      return
    }
    const gain = kind === 'dig' ? 0.55 : kind === 'place' ? 0.4 : 0.14
    const durScale = kind === 'dig' ? 1.4 : kind === 'place' ? 0.8 : 0.6
    this.burst(m, gain, durScale, kind === 'place' ? pitch * 0.8 : pitch)
    if (m.click && kind !== 'step') this.tone(m.click * pitch, 0.07, kind === 'dig' ? 0.12 : 0.18, 'triangle', m.click * 0.6)
    if (m.ring && kind !== 'step') {
      this.tone(m.ring * pitch, kind === 'dig' ? 0.35 : 0.12, 0.05)
      if (kind === 'dig') this.tone(m.ring * 1.5 * pitch, 0.25, 0.04)
    }
    if (material === 'water' && kind === 'dig') this.tone(500 * pitch, 0.15, 0.05, 'sine', 900)
  }

  /** A soft hiss for rain, from 0 (none) to 1. */
  setRain(level) {
    if (!this.ctx || this.ctx.state !== 'running') return
    if (!this.rain) {
      const c = this.ctx
      const src = c.createBufferSource()
      src.buffer = this.noise
      src.loop = true
      const hp = c.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 900
      const lp = c.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 5000
      const g = c.createGain()
      g.gain.value = 0
      src.connect(hp).connect(lp).connect(g).connect(this.master)
      src.start()
      this.rain = g
    }
    this.rain.gain.setTargetAtTime(level * 0.16, this.ctx.currentTime, 0.5)
  }

  /**
   * Fight music while a boss is awake: a driving beat with a bass line, and an arpeggio
   * on top once it's angry (phase 2). It builds as the fight goes on. Call every frame.
   */
  tickBoss(dt, on, phase) {
    if (!this.ctx || this.ctx.state !== 'running' || this.volume <= 0) return
    if (!on) { this.bossBeat = null; return }
    const c = this.ctx
    if (!this.bossBeat) { this.bossBeat = { next: c.currentTime + 0.1, step: 0 }; this.bossGain = this.bossGain || (() => { const g = c.createGain(); g.gain.value = 0.55; g.connect(this.master); return g })() }
    const B = this.bossBeat
    const sixteenth = phase === 2 ? 0.105 : 0.125
    const bass = [55, 55, 65.4, 55, 73.4, 55, 65.4, 49]
    const arp = [220, 262, 330, 392, 330, 262]
    while (B.next < c.currentTime + 0.15) {
      const t = B.next, s = B.step
      // kick on the beat
      if (s % 4 === 0) {
        const o = c.createOscillator(), g = c.createGain()
        o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12)
        g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
        o.connect(g).connect(this.bossGain); o.start(t); o.stop(t + 0.2)
      }
      // hat on the off-beats
      if (s % 4 === 2) {
        const src = c.createBufferSource(); src.buffer = this.noise
        const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000
        const g = c.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
        src.connect(f).connect(g).connect(this.bossGain); src.start(t, Math.random() * 0.5); src.stop(t + 0.06)
      }
      // bass on the eighths
      if (s % 2 === 0) {
        const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain()
        o.type = 'sawtooth'; o.frequency.value = bass[(s >> 2) % bass.length]
        f.type = 'lowpass'; f.frequency.value = phase === 2 ? 700 : 420
        g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + sixteenth * 1.8)
        o.connect(f).connect(g).connect(this.bossGain); o.start(t); o.stop(t + sixteenth * 2)
      }
      // angry: an arpeggio over the top
      if (phase === 2) {
        const o = c.createOscillator(), g = c.createGain()
        o.type = 'square'; o.frequency.value = arp[s % arp.length] * (s % 16 < 8 ? 1 : 1.122)
        g.gain.setValueAtTime(0.035, t); g.gain.exponentialRampToValueAtTime(0.001, t + sixteenth * 0.9)
        o.connect(g).connect(this.bossGain); o.start(t); o.stop(t + sixteenth)
      }
      B.next += sixteenth
      B.step++
    }
  }

  /** Gentle background music, a few soft notes at a time. Call every frame. */
  tickMusic(dt, on, night) {
    if (!this.ctx || this.ctx.state !== 'running' || !on || this.volume <= 0) return
    if (this.bossBeat) return // the fight music has the floor
    this.musicWait = (this.musicWait ?? 3) - dt
    if (this.musicWait > 0) return
    const c = this.ctx
    if (!this.echo) {
      // a soft echo makes single notes feel like a space
      const d = c.createDelay(1)
      d.delayTime.value = 0.42
      const fb = c.createGain()
      fb.gain.value = 0.38
      const wet = c.createGain()
      wet.gain.value = 0.5
      d.connect(fb).connect(d)
      d.connect(wet).connect(this.master)
      this.echo = d
      this.musicGain = c.createGain()
      this.musicGain.gain.value = 0.5
      this.musicGain.connect(this.master)
      this.musicGain.connect(d)
    }
    // day: bright major pentatonic; night: lower and minor
    const scale = night ? [0, 3, 5, 7, 10, 12, 15] : [0, 2, 4, 7, 9, 12, 14, 16]
    const root = night ? 196 : 261.63
    const phrase = 1 + Math.floor(Math.random() * 3)
    let t = c.currentTime + 0.05
    let step = Math.floor(Math.random() * scale.length)
    for (let i = 0; i < phrase; i++) {
      step = Math.max(0, Math.min(scale.length - 1, step + Math.floor(Math.random() * 5) - 2))
      const f = root * Math.pow(2, scale[step] / 12)
      this.note(f, t, 2.4)
      if (Math.random() < 0.25) this.note(f / 2, t, 3.2, 0.5)
      t += 0.45 + Math.random() * 0.5
    }
    this.musicWait = 4 + Math.random() * 7
  }

  note(freq, t, dur, level = 1) {
    const c = this.ctx
    for (const [type, mult, amp] of [['sine', 1, 0.09], ['triangle', 2, 0.02]]) {
      const o = c.createOscillator()
      o.type = type
      o.frequency.value = freq * mult
      const g = c.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(amp * level, t + 0.08)
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur)
      o.connect(g).connect(this.musicGain)
      o.start(t)
      o.stop(t + dur + 0.05)
    }
  }

  dispose() {
    this.ctx?.close().catch(() => {})
    this.ctx = null
  }
}
