// Infernal's sound: effects designed with ZzFX (see sfx.js), four original heavy-metal tracks
// rendered in code (see music.js) and looped with Web Audio, and the three tracks from 0.2,
// scheduled live (see classic.js).
//
// Track numbers: 0..3 are the rendered tracks (0 Outpost, 1 Foundry, 2 Hell Gate, 3 The Warden),
// 4..6 the classic ones (4 Outpost, 5 Foundry, 6 Hell Gate).
//
// Nothing here blocks for long: the music renders in short chunks in the background, and
// the effects are made a few at a time after the first click (any effect that is asked for
// before its turn is made on the spot).

import { SFX, renderSfx } from './sfx.js'
import { renderSteps, runChunked, MUSIC_RATE, TRACKS, TRACK_COUNT } from './music.js'
import { CLASSIC_SONGS, createClassicPlayer } from './classic.js'

/** The rate the effects are rendered at. */
export const SFX_RATE = 44100
/** One entry per music track: { name, bpm, seconds } for the rendered ones, { name, bpm, classic: true } after them. */
export const SONG_DATA = [
  ...TRACKS,
  ...CLASSIC_SONGS.map((s) => ({ name: s.name, bpm: s.bpm, classic: true })),
]

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k)
const isTrack = (i) => Number.isInteger(i) && i >= 0 && i < SONG_DATA.length
const isClassic = (i) => isTrack(i) && i >= TRACK_COUNT

const MUSIC_LEVEL = 0.5 // the rendered tracks are mastered loud; this sits them under the effects
const CLASSIC_LEVEL = 1.1 // 0.2 played its live tracks at 0.55 of the music volume; 0.55 / MUSIC_LEVEL
const XFADE = 0.5 // seconds, switching tracks
const FADE_IN = 0.3 // seconds, starting from silence
const FADE_OUT = 0.3 // seconds, stopMusic
const MAX_CACHED = 2 // rendered tracks kept (about 20 MB each)
// Effects made at once on the first click: the ones heard in the first seconds.
const FIRST_SFX = ['pistol', 'shotgun', 'fistSwing', 'punch', 'pickup', 'menuMove', 'menuSelect', 'playerPain']

export function createAudio() {
  let ac = null
  let sfxBus = null
  let musicBus = null
  const buffers = {} // effect name -> AudioBuffer
  const raw = {} // effect name -> Float32Array
  const lastPlayed = {}
  let musicVol = 0.5
  let sfxVol = 0.7
  let disposed = false
  let pausedByUs = false
  let sfxJob = null // { aborted } while effects are being made in the background

  // Music state
  let track = -1 // the track that should be playing
  const cache = new Map() // index -> { pcm, buffer, loopStart, loopEnd, used }
  let useClock = 0
  const queue = [] // indices waiting to render, most wanted first
  let job = null // { index, signal } for the render in progress
  let playing = null // { index, src, gain }
  const waiters = [] // renders waiting for resume()
  let classic = null // the live player for tracks 4..6, made with the context

  // --- Effects --------------------------------------------------------------
  function renderOne(k) {
    if (!raw[k]) raw[k] = renderSfx(SFX[k], SFX_RATE)
    return raw[k]
  }
  /** Every effect rendered (for tests). */
  function sounds() {
    for (const k in SFX) renderOne(k)
    return raw
  }
  function sfxBuffer(name) {
    if (buffers[name]) return buffers[name]
    if (!ac || !has(SFX, name)) return null
    const data = renderOne(name)
    const b = ac.createBuffer(1, data.length, SFX_RATE)
    b.getChannelData(0).set(data)
    buffers[name] = b
    return b
  }
  function startSfxJob() {
    const signal = { aborted: false }
    sfxJob = signal
    function* steps() {
      for (const k in SFX) {
        if (!ac) return
        if (!buffers[k]) {
          sfxBuffer(k)
          yield
        }
      }
    }
    // About one effect per chunk: the longest takes ~20 ms on its own.
    runChunked(steps(), { signal, budgetMs: 1, pause: waitWhilePaused })
      .catch(() => {})
      .finally(() => { if (sfxJob === signal) sfxJob = null })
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
    musicBus.gain.value = musicVol * MUSIC_LEVEL
    musicBus.connect(ac.destination)
    const classicOut = ac.createGain()
    classicOut.gain.value = CLASSIC_LEVEL
    classicOut.connect(musicBus)
    classic = createClassicPlayer(ac, classicOut, () => musicVol)
    for (const k of FIRST_SFX) if (has(SFX, k)) sfxBuffer(k)
    startSfxJob()
    return ac
  }

  /** Call on a user gesture: creates or wakes the AudioContext. */
  function unlock() {
    const a = ensure()
    if (a && a.state === 'suspended' && !pausedByUs) a.resume().catch(() => {})
    if (a && track >= 0 && !pausedByUs) startTrack()
  }

  /** Plays an effect. dist in map units (quieter with distance), pan -1..1. */
  function play(name, dist = 0, pan = 0) {
    if (!ac || pausedByUs || !has(SFX, name) || sfxVol <= 0) return
    const now = ac.currentTime
    if (lastPlayed[name] !== undefined && now - lastPlayed[name] < 0.03) return
    const k = clamp(1 - dist / 24, 0, 1) ** 1.5
    if (k <= 0.01) return
    const buf = sfxBuffer(name) // made on the spot if the background job hasn't reached it
    if (!buf) return
    lastPlayed[name] = now
    const src = ac.createBufferSource()
    src.buffer = buf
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
    const n = Number(v)
    if (!Number.isFinite(n)) return
    sfxVol = clamp(n, 0, 100) / 100
    if (sfxBus) sfxBus.gain.value = sfxVol
  }
  function setMusicVolume(v) {
    const n = Number(v)
    if (!Number.isFinite(n)) return
    musicVol = clamp(n, 0, 100) / 100
    if (musicBus) {
      const p = musicBus.gain
      const t = ac.currentTime
      p.cancelScheduledValues(t)
      p.setTargetAtTime(musicVol * MUSIC_LEVEL, t, 0.02)
    }
    if (musicVol > 0) pump() // renders put off while the music was off
  }

  // --- Music: rendering -----------------------------------------------------
  const waitWhilePaused = () => (pausedByUs && !disposed ? new Promise((r) => waiters.push(r)) : null)

  /** Queues track i to render; urgent puts it first. */
  function want(i, urgent) {
    if (disposed || cache.has(i) || (job && job.index === i)) return
    const at = queue.indexOf(i)
    if (at >= 0) queue.splice(at, 1)
    if (urgent) queue.unshift(i)
    else queue.push(i)
    // More renders than the cache holds would only push each other out.
    if (queue.length > MAX_CACHED) queue.length = MAX_CACHED
    pump()
  }

  function pump() {
    if (job || disposed || !queue.length || musicVol <= 0) return
    const index = queue.shift()
    const signal = { aborted: false }
    job = { index, signal }
    runChunked(renderSteps(index, MUSIC_RATE), { signal, pause: waitWhilePaused })
      .then(({ value }) => { if (!signal.aborted && !disposed) store(index, value) })
      .catch((err) => {
        if (err && err.name !== 'AbortError' && globalThis.console) console.warn('Infernal: music render failed', err)
      })
      .finally(() => {
        if (job && job.signal === signal) job = null
        pump()
      })
  }

  function store(i, pcm) {
    cache.set(i, { pcm, buffer: null, loopStart: pcm.loopStart, loopEnd: pcm.loopEnd, used: ++useClock })
    // Keep at most MAX_CACHED, never the one that should be playing or is.
    while (cache.size > MAX_CACHED) {
      let victim = -1
      let oldest = Infinity
      for (const [k, e] of cache) {
        if (k === track || (playing && playing.index === k)) continue
        if (e.used < oldest) { oldest = e.used; victim = k }
      }
      if (victim < 0) break
      cache.delete(victim)
    }
    if (i === track) startTrack()
  }

  /** The cached track as an AudioBuffer (made once there is a context; the PCM is then dropped). */
  function bufferOf(e) {
    if (!e.buffer && ac && e.pcm) {
      const { left, right, sampleRate, length } = e.pcm
      const b = ac.createBuffer(2, length, sampleRate)
      if (b.copyToChannel) {
        b.copyToChannel(left, 0)
        b.copyToChannel(right, 1)
      } else {
        b.getChannelData(0).set(left)
        b.getChannelData(1).set(right)
      }
      e.buffer = b
      e.pcm = null
    }
    return e.buffer
  }

  // --- Music: playing -------------------------------------------------------
  /**
   * Starts `track`: a classic track at once, a rendered one if it's rendered and not already
   * playing, crossfading from what plays.
   */
  function startTrack() {
    if (!ac || disposed || track < 0) return
    if (isClassic(track)) {
      if (playing) fadeOut(playing, FADE_OUT)
      playing = null
      classic.play(track - TRACK_COUNT)
      return
    }
    if (playing && playing.index === track) return
    const e = cache.get(track)
    if (!e) return
    const buf = bufferOf(e)
    if (!buf) return
    classic.stop() // a classic track plays on until the rendered one is ready
    e.used = ++useClock
    const t = ac.currentTime
    const src = ac.createBufferSource()
    src.buffer = buf
    src.loop = true
    src.loopStart = e.loopStart
    src.loopEnd = e.loopEnd
    const g = ac.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(1, t + (playing ? XFADE : FADE_IN))
    src.connect(g)
    g.connect(musicBus)
    src.start(t)
    if (playing) fadeOut(playing, XFADE)
    playing = { index: track, src, gain: g }
  }

  function fadeOut(p, secs) {
    const t = ac.currentTime
    const gp = p.gain.gain
    const v = Number.isFinite(gp.value) ? clamp(gp.value, 0, 1) : 1
    gp.cancelScheduledValues(t)
    gp.setValueAtTime(v, t)
    gp.linearRampToValueAtTime(0, t + secs)
    p.src.onended = () => {
      try { p.src.disconnect(); p.gain.disconnect() } catch {}
    }
    try { p.src.stop(t + secs + 0.05) } catch {}
  }

  /**
   * Plays track 0..6, looping (keeps it going if it's already the current track). A rendered
   * track that isn't ready yet renders first, and what was playing carries on until it is.
   */
  function playMusic(i) {
    if (disposed) return
    if (!isTrack(i)) {
      stopMusic()
      return
    }
    if (i === track) return
    track = i
    if (isClassic(i)) {
      startTrack()
      return
    }
    const e = cache.get(i)
    if (e) {
      e.used = ++useClock
      startTrack()
    } else want(i, true)
  }

  /** Starts rendering track i in the background (no sound), so playMusic(i) starts at once. */
  function prepareMusic(i) {
    if (disposed || !isTrack(i) || isClassic(i)) return // classic tracks need no rendering
    const e = cache.get(i)
    if (e) e.used = ++useClock
    else want(i, false)
  }

  function stopMusic() {
    track = -1
    if (classic) classic.stop()
    if (playing && ac) fadeOut(playing, FADE_OUT)
    playing = null
  }

  /** The panel lost focus: suspend everything (rendering waits too). */
  function suspend() {
    pausedByUs = true
    if (classic) classic.pause()
    if (ac && ac.state === 'running') ac.suspend().catch(() => {})
  }
  /** Focus came back. */
  function resume() {
    pausedByUs = false
    for (const w of waiters.splice(0)) w()
    if (!ac) return
    if (ac.state === 'suspended') ac.resume().catch(() => {})
    startTrack()
  }

  function dispose() {
    disposed = true
    if (job) job.signal.aborted = true
    if (sfxJob) sfxJob.aborted = true
    queue.length = 0
    if (classic) classic.stop()
    for (const w of waiters.splice(0)) w()
    if (playing) {
      try { playing.src.stop() } catch {}
      playing = null
    }
    cache.clear()
    for (const k in buffers) delete buffers[k]
    for (const k in raw) delete raw[k]
    if (ac) ac.close().catch(() => {})
    ac = null
  }

  return {
    unlock, play, setSfxVolume, setMusicVolume, playMusic, prepareMusic, stopMusic, suspend, resume, dispose,
    get context() { return ac },
    get track() { return track },
    // For tests
    _sounds: sounds,
    _music: () => ({
      cached: [...cache.keys()], queue: queue.slice(), rendering: job ? job.index : -1,
      playing: playing ? playing.index : classic && classic.song >= 0 ? TRACK_COUNT + classic.song : -1, sfxReady: Object.keys(buffers).length,
    }),
  }
}
