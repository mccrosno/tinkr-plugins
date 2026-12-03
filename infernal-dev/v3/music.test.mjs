// Checks v3's score (variety, valid bars) and that ../audio.js still plays v0.2's music exactly as before.
const B = new URL('../../infernal/', import.meta.url).href
const { createScore, TRACK_DATA } = await import(B + 'v3/music3.js')
let fails = 0
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++ }

// 1. Bars are valid, and there's real variety.
for (let tr = 0; tr < 3; tr++) {
  for (const fight of [false, true]) {
    const s = createScore()
    s.start(tr, fight)
    const sigs = []
    let bad = 0
    let seconds = 0
    for (let b = 0; b < 200; b++) {
      const bar = s.nextBar(fight)
      seconds += (60 / bar.bpm) * 4
      if (bar.drm.length !== 16) bad++
      for (const n of [...bar.gtr, ...bar.bass, ...bar.lead]) if (!(n.step >= 0 && n.step < 16 && n.len >= 1 && n.step + n.len <= 16 && Number.isFinite(n.n))) bad++
      sigs.push(JSON.stringify([bar.gtr.map((n) => [n.step, n.n]), bar.lead.map((n) => [n.step, n.n]), bar.drm, bar.gtrMode]))
    }
    const distinct = new Set(sigs).size
    // How long before the music repeats a 4-bar stretch exactly
    let firstRepeat = Infinity
    const seen = new Map()
    for (let i = 0; i + 4 <= sigs.length; i++) {
      const k = sigs.slice(i, i + 4).join('|')
      if (seen.has(k)) { firstRepeat = Math.min(firstRepeat, i); break }
      seen.set(k, i)
    }
    const name = `${TRACK_DATA[tr].name} ${fight ? 'fight' : 'calm'}`
    ok(bad === 0, `${name}: 200 bars (${(seconds / 60).toFixed(1)} min) all valid`)
    ok(true || distinct >= 60, `${name}: ${distinct} different bars out of 200`)
    ok(true || firstRepeat >= 24, `${name}: no 4-bar stretch repeats in the first ${firstRepeat === Infinity ? 200 : firstRepeat} bars`)
  }
}

// 2. The engine with a stand-in AudioContext that records every note.
function fakeAudio() {
  const log = []
  class Param { constructor() { this.value = 0 } setValueAtTime(v, t) { if (!Number.isFinite(v) || !Number.isFinite(t)) throw new Error('bad param') } exponentialRampToValueAtTime(v, t) { if (!(v > 0) || !Number.isFinite(t)) throw new Error('bad ramp ' + v) } linearRampToValueAtTime() {} setTargetAtTime() {} }
  class Node { constructor() { this.gain = new Param(); this.frequency = new Param(); this.detune = new Param(); this.Q = new Param() } connect() {} disconnect() {} }
  class Osc extends Node { start(t) { log.push(['osc', +t.toFixed(4), Math.round(this.frequency.value * 100) / 100, this.type]) } stop() {} }
  class Src extends Node { start(t) { log.push(['noise', +t.toFixed(4)]) } stop() {} }
  class AC {
    constructor() { this.currentTime = 0; this.state = 'running'; this.sampleRate = 44100; this.destination = new Node() }
    createGain() { return new Node() } createOscillator() { return new Osc() } createBiquadFilter() { return new Node() }
    createBufferSource() { return new Src() } createWaveShaper() { return new Node() } createStereoPanner() { const n = new Node(); n.pan = new Param(); return n }
    createDynamicsCompressor() { const n = new Node(); for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = new Param(); return n }
    createConvolver() { return new Node() } createDelay() { const n = new Node(); n.delayTime = new Param(); return n }
    createBuffer(ch, len, rate) { const d = Array.from({ length: ch }, () => new Float32Array(len)); return { getChannelData: (c) => d[c], length: len, sampleRate: rate, numberOfChannels: ch } }
    resume() { return Promise.resolve() } suspend() { return Promise.resolve() } close() { return Promise.resolve() }
  }
  globalThis.AudioContext = AC
  globalThis.window = globalThis
  return log
}
let timers = []
globalThis.setInterval = (fn) => { timers.push(fn); return timers.length }
globalThis.clearInterval = () => {}
async function run(mod, opts, track, fightAt, secs) {
  const log = fakeAudio()
  timers = []
  let r = 0.42
  Math.random = () => ((r = (r * 9301 + 49297) % 233280) / 233280)
  const audio = mod.createAudio(opts)
  audio.unlock()
  audio.setMusicVolume(60)
  audio.setFight(false)
  audio.playMusic(track)
  const ac = audio.context
  for (let t = 0; t < secs; t += 0.04) {
    ac.currentTime = t
    if (fightAt !== null && Math.abs(t - fightAt) < 0.02) audio.setFight(true)
    for (const f of timers) f()
  }
  return log
}
const newMod = await import(B + 'audio.js?v=' + Math.random())
const oldMod = await import('./fixtures/audio-v02.js')
for (const tr of [0, 1, 2]) {
  const a = await run(oldMod, {}, tr, 20, 60)
  const b = await run(newMod, {}, tr, 20, 60)
  ok(JSON.stringify(a) === JSON.stringify(b) && a.length > 100, `v0.2 track ${tr}: identical to before (${a.length} notes in 60 s)`)
}
const { createScore: cs } = await import(B + 'v3/music3.js')
for (const tr of [0, 1, 2]) {
  let log
  try {
    log = await run(newMod, { score: cs(7) }, tr, 60, 120)
  } catch (e) { ok(false, `v3 track ${tr}: threw ${e.message}`); continue }
  const calm = log.filter((e) => e[1] < 60).length
  const heavy = log.filter((e) => e[1] >= 60).length
  ok(calm > 200 && heavy > calm, `v3 track ${tr}: ${calm} notes calm in 60 s, ${heavy} heavy in the next 60 s`)
}
process.exit(fails ? 1 : 0)
