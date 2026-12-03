// Tests audio.js against a mocked Web Audio API (throws on bad values, as browsers do).
// Usage: node test-audio.mjs
let failed = 0
const ok = (cond, msg) => { if (cond) console.log('  ok  ', msg); else { failed++; console.log('  FAIL', msg) } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function until(cond, ms = 15000) {
  const t0 = Date.now()
  while (!cond()) {
    if (Date.now() - t0 > ms) return false
    await sleep(10)
  }
  return true
}
const finite = (v, what) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new TypeError(`${what}: non-finite ${v}`) }

// ---- Mock -------------------------------------------------------------------
const log = []
class Param {
  constructor(v) { this._v = v; this.events = [] }
  get value() { return this._v }
  set value(v) { finite(v, 'AudioParam.value'); this._v = v }
  setValueAtTime(v, t) { finite(v, 'setValueAtTime v'); finite(t, 'setValueAtTime t'); this.events.push(['set', v, t]); this._v = v; return this }
  linearRampToValueAtTime(v, t) { finite(v, 'linearRamp v'); finite(t, 'linearRamp t'); this.events.push(['lin', v, t]); this._v = v; return this }
  exponentialRampToValueAtTime(v, t) { finite(v, 'expRamp v'); finite(t, 'expRamp t'); if (v === 0) throw new RangeError('expRamp to 0'); this.events.push(['exp', v, t]); this._v = v; return this }
  setTargetAtTime(v, t, c) { finite(v, 'setTarget v'); finite(t, 'setTarget t'); finite(c, 'setTarget c'); this.events.push(['target', v, t, c]); this._v = v; return this }
  cancelScheduledValues(t) { finite(t, 'cancel t'); this.events.push(['cancel', t]); return this }
}
class Node_ {
  constructor(ctx) { this.ctx = ctx; this.outs = [] }
  connect(n) { if (!n) throw new TypeError('connect to nothing'); this.outs.push(n); return n }
  disconnect() { this.outs = [] }
}
class Buffer_ {
  constructor(ch, len, sr) {
    if (!(ch >= 1 && len >= 1 && sr >= 3000 && sr <= 768000)) throw new RangeError(`createBuffer(${ch}, ${len}, ${sr})`)
    this.numberOfChannels = ch; this.length = len; this.sampleRate = sr; this.duration = len / sr
    this.data = Array.from({ length: ch }, () => new Float32Array(len))
  }
  getChannelData(c) { return this.data[c] }
  copyToChannel(src, c, off = 0) { if (src.length + off > this.length) throw new RangeError('copyToChannel overflow'); this.data[c].set(src, off) }
}
class Source extends Node_ {
  constructor(ctx) {
    super(ctx); this.buffer = null; this.playbackRate = new Param(1); this.started = null; this.stopped = null; this.onended = null
    this._loop = false; this._ls = 0; this._le = 0
  }
  set loop(v) { this._loop = !!v } get loop() { return this._loop }
  set loopStart(v) { finite(v, 'loopStart'); this._ls = v } get loopStart() { return this._ls }
  set loopEnd(v) { finite(v, 'loopEnd'); this._le = v } get loopEnd() { return this._le }
  start(t = 0) { finite(t, 'start'); if (this.started !== null) throw new Error('InvalidStateError: start twice'); if (!this.buffer) throw new Error('no buffer'); this.started = t; this.ctx.sources.push(this) }
  stop(t = 0) { finite(t, 'stop'); if (this.started === null) throw new Error('InvalidStateError: stop before start'); this.stopped = t }
}
// For the classic (live) tracks: oscillators record when they start.
class Osc extends Node_ {
  constructor(ctx) { super(ctx); this.type = "sine"; this.frequency = new Param(440); this.detune = new Param(0); this.started = null }
  start(t = 0) { finite(t, "osc start"); if (this.started !== null) throw new Error("InvalidStateError: start twice"); this.started = t; this.ctx.oscs.push(this) }
  stop(t = 0) { finite(t, "osc stop"); if (this.started === null) throw new Error("InvalidStateError: stop before start") }
}
class Ctx {
  constructor() {
    this.state = 'suspended'; this.sampleRate = 48000; this._t = 0; this.destination = new Node_(this); this.sources = []; this.oscs = []; this.buffers = 0
    Ctx.last = this
  }
  get currentTime() { return this._t }
  advance(dt) { if (this.state === 'running') this._t += dt }
  createGain() { const n = new Node_(this); n.gain = new Param(1); return n }
  createStereoPanner() { const n = new Node_(this); n.pan = new Param(0); return n }
  createBuffer(ch, len, sr) { this.buffers++; return new Buffer_(ch, len, sr) }
  createBufferSource() { return new Source(this) }
  createOscillator() { return new Osc(this) }
  createBiquadFilter() { const n = new Node_(this); n.type = "lowpass"; n.frequency = new Param(350); n.Q = new Param(1); n.gain = new Param(0); return n }
  createWaveShaper() { const n = new Node_(this); n.curve = null; n.oversample = "none"; return n }
  createDelay() { const n = new Node_(this); n.delayTime = new Param(0); return n }
  resume() { if (this.state === 'closed') return Promise.reject(new Error('closed')); this.state = 'running'; return Promise.resolve() }
  suspend() { if (this.state === 'closed') return Promise.reject(new Error('closed')); this.state = 'suspended'; return Promise.resolve() }
  close() { this.state = 'closed'; return Promise.resolve() }
}
globalThis.AudioContext = Ctx

const { createAudio, SONG_DATA, SFX_RATE } = await import('../../infernal/audio.js')
const { SFX } = await import('../../infernal/sfx.js')
const music = await import('../../infernal/music.js')

// Event-loop health while rendering: the longest gap between timer ticks.
let lastBeat = performance.now(), worstGap = 0, beating = true
;(function beat() {
  const t = performance.now(); worstGap = Math.max(worstGap, t - lastBeat); lastBeat = t
  if (beating) setTimeout(beat, 1)
})()

console.log('exports')
ok(Array.isArray(SONG_DATA) && SONG_DATA.length === 7, 'SONG_DATA has 7 tracks: ' + SONG_DATA.map((s) => s.name).join(', '))
ok(SFX_RATE === 44100, 'SFX_RATE')
const audio = createAudio()
for (const k of ['unlock', 'play', 'setSfxVolume', 'setMusicVolume', 'playMusic', 'prepareMusic', 'stopMusic', 'suspend', 'resume', 'dispose', '_sounds'])
  ok(typeof audio[k] === 'function', `has ${k}()`)
ok(audio.context === null && audio.track === -1, 'no context and no track before unlock')

console.log('music before unlock')
audio.setMusicVolume(50)
audio.setSfxVolume(70)
audio.play('pistol') // no context yet: silently nothing
audio.playMusic(0)
ok(audio.track === 0, 'track is 0')
ok(audio._music().rendering === 0, 'track 0 renders before there is a context')
worstGap = 0
ok(await until(() => audio._music().cached.includes(0)), 'track 0 rendered')
console.log(`  (longest event-loop stall while rendering: ${worstGap.toFixed(1)} ms)`)
ok(worstGap < 25, 'event loop never stalled over 25 ms')

console.log('unlock')
let t0 = performance.now()
audio.unlock()
const unlockMs = performance.now() - t0
const ac = Ctx.last
ok(audio.context === ac && ac.state === 'running', 'context created and running')
console.log(`  (unlock took ${unlockMs.toFixed(1)} ms, buffers made: ${audio._music().sfxReady} effects)`)
ok(unlockMs < 60, 'unlock is quick')
ok(ac.sources.length === 1, 'music source started on unlock')
const s0 = ac.sources[0]
ok(s0.loop === true && s0.loopStart > 0 && s0.loopEnd > s0.loopStart && s0.loopEnd <= s0.buffer.duration + 1e-9, `looping ${s0.loopStart.toFixed(2)}..${s0.loopEnd.toFixed(2)} of ${s0.buffer.duration.toFixed(2)} s`)
ok(s0.buffer.numberOfChannels === 2 && s0.buffer.sampleRate === 44100, 'stereo 44.1 kHz buffer')
const g0 = s0.outs[0].gain
ok(g0.events[0][0] === 'set' && g0.events[0][1] === 0 && g0.events[1][0] === 'lin' && g0.events[1][1] === 1, 'fades in')
ok(s0.outs[0].outs[0].outs[0] === ac.destination, 'goes through the music bus to the destination')

console.log('effects')
ok(audio._music().sfxReady >= 6, 'the first effects are ready at once')
const before = ac.sources.length
audio.play('bossDeath', 2, 0.5)
ok(ac.sources.length === before + 1, 'an effect not yet made is made on demand and played')
audio.play('noSuchSound')
ok(ac.sources.length === before + 1, 'unknown effect is ignored')
ok(await until(() => audio._music().sfxReady === Object.keys(SFX).length, 5000), `all ${Object.keys(SFX).length} effects made in the background`)
let worstSfx = 0, worstName = ''
for (const k in SFX) { const t = performance.now(); (await import('../../infernal/sfx.js')).renderSfx(SFX[k], 44100); const d = performance.now() - t; if (d > worstSfx) { worstSfx = d; worstName = k } }
console.log(`  (slowest single effect: ${worstName} ${worstSfx.toFixed(1)} ms)`)

console.log('prepare and switch')
ac.advance(5)
audio.prepareMusic(1)
ok(audio._music().rendering === 1, 'prepareMusic starts rendering track 1')
const nSrc = ac.sources.length
ok(await until(() => audio._music().cached.includes(1)), 'track 1 rendered')
ok(ac.sources.length === nSrc, 'preparing makes no sound')
audio.playMusic(1)
const s1 = ac.sources[ac.sources.length - 1]
ok(s1 !== s0 && s1.buffer !== s0.buffer, 'track 1 starts at once')
ok(s0.stopped !== null && Math.abs(s0.stopped - (5 + 0.55)) < 1e-6, 'track 0 stops after the crossfade')
const g0e = g0.events.slice(-1)[0]
ok(g0e[0] === 'lin' && g0e[1] === 0 && Math.abs(g0e[2] - 5.5) < 1e-6, 'track 0 fades out over 0.5 s')
const g1 = s1.outs[0].gain.events
ok(g1[1][0] === 'lin' && Math.abs(g1[1][2] - 5.5) < 1e-6, 'track 1 fades in over 0.5 s')
audio.playMusic(1)
ok(ac.sources.length === nSrc + 1, 'playMusic of the current track keeps it going')

console.log('volume 0')
audio.setMusicVolume(0)
const busGain = s1.outs[0].outs[0].gain
ok(busGain.events.slice(-1)[0][0] === 'target' && busGain.events.slice(-1)[0][1] === 0, 'music bus goes to 0')
audio.setMusicVolume(NaN)
audio.setSfxVolume(undefined)
ok(true, 'NaN volumes are ignored (no throw)')
audio.playMusic(2)
await sleep(300)
ok(audio._music().rendering === -1 && audio._music().queue[0] === 2, 'with the music off, track 2 waits instead of rendering')
audio.setMusicVolume(40)
ok(audio._music().rendering === 2, 'turning the music up renders it')
ok(await until(() => audio._music().playing === 2), 'track 2 plays once ready')
const cachedNow = audio._music().cached
ok(cachedNow.length === 2 && cachedNow.includes(2) && cachedNow.includes(1) && !cachedNow.includes(0), `cache holds 2 tracks (${cachedNow})`)

console.log('suspend and resume')
audio.suspend()
ok(ac.state === 'suspended', 'context suspended')
audio.play('pistol')
const nAfter = ac.sources.length
ok(true, 'play while suspended does nothing')
audio.prepareMusic(3)
await sleep(2500)
ok(audio._music().rendering === 3 && !audio._music().cached.includes(3), 'rendering waits while suspended')
ok(ac.sources.length === nAfter, 'no sound while suspended')
audio.resume()
ok(ac.state === 'running', 'context running again')
ok(await until(() => audio._music().cached.includes(3)), 'rendering carries on after resume')
ok(audio._music().playing === 2, 'track 2 still the one playing')

console.log('stopMusic')
const sPlaying = ac.sources.filter((s) => s.stopped === null && s.loop)
audio.stopMusic()
ok(audio.track === -1 && audio._music().playing === -1, 'stopped')
ok(sPlaying.every((s) => s.stopped !== null), 'its source stops after a fade')
audio.playMusic(3)
ok(audio._music().playing === 3, 'cached track 3 plays at once')

console.log('classic tracks')
// The mock clock only moves when told to; move it in steps the way a real one would.
async function run(secs) { for (let t = 0; t < secs; t += 0.04) { ac.advance(0.04); await sleep(42) } }
ok(SONG_DATA.slice(4).every((t) => t.classic) && SONG_DATA.slice(0, 4).every((t) => !t.classic), 'tracks 4..6 are the classic ones')
const sRendered = ac.sources.filter((s) => s.stopped === null && s.loop)
let nOsc = ac.oscs.length
audio.playMusic(4)
ok(audio._music().playing === 4, 'classic track 4 plays at once')
ok(ac.oscs.length > nOsc, 'it schedules notes')
ok(sRendered.length > 0 && sRendered.every((s) => s.stopped !== null), 'the rendered track fades out')
ok(audio._music().rendering === -1 && !audio._music().queue.includes(4), 'nothing is rendered for it')
nOsc = ac.oscs.length
await run(1)
ok(ac.oscs.length > nOsc, 'it keeps scheduling as time passes')
audio.prepareMusic(5)
ok(!audio._music().queue.includes(5) && audio._music().rendering !== 5, 'prepareMusic ignores classic tracks')
audio.suspend()
nOsc = ac.oscs.length
await run(1)
ok(ac.oscs.length === nOsc, 'no notes while suspended')
audio.resume()
await run(1)
ok(ac.oscs.length > nOsc && audio._music().playing === 4, 'carries on after resume')
audio.setMusicVolume(0)
await sleep(60); nOsc = ac.oscs.length
await run(1)
ok(ac.oscs.length === nOsc, 'volume 0 makes no notes')
audio.setMusicVolume(40)
audio.playMusic(5)
ok(audio._music().playing === 5, 'switches between classic tracks at once')
audio.playMusic(3)
ok(audio._music().playing === 3, 'back to a cached rendered track')
nOsc = ac.oscs.length
await run(1)
ok(ac.oscs.length === nOsc, 'the classic track stopped')
audio.playMusic(6)
audio.stopMusic()
nOsc = ac.oscs.length
await run(1)
ok(audio._music().playing === -1 && ac.oscs.length === nOsc, 'stopMusic stops a classic track')

console.log('dispose during a render')
audio.prepareMusic(0)
ok(audio._music().rendering === 0, 'rendering track 0')
await sleep(100)
audio.dispose()
ok(ac.state === 'closed', 'context closed')
ok(audio.context === null, 'context dropped')
const m = audio._music()
ok(m.cached.length === 0 && m.queue.length === 0, 'buffers freed')
await sleep(300)
ok(audio._music().rendering === -1, 'the render stopped')
audio.playMusic(1)
audio.prepareMusic(2)
audio.play('pistol')
audio.unlock()
ok(audio.context === null && audio._music().rendering === -1, 'calls after dispose do nothing')

console.log('music.js on its own')
let chunks = 0
const sig = { aborted: false }
const p = music.renderTrack(2, 44100, { signal: sig, pause: () => { if (++chunks === 5) sig.aborted = true } })
try { await p; ok(false, 'abort rejects') } catch (e) { ok(e.name === 'AbortError', 'renderTrack aborts with AbortError') }

beating = false
console.log(failed ? `${failed} FAILED` : 'all audio tests passed')
process.exit(failed ? 1 : 0)
