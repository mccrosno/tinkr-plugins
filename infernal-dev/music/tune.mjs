// Pitch of the Karplus-Strong string (same code as music.js's pluck) by autocorrelation.
const src = (await import('node:fs')).readFileSync(new URL('../../infernal/extended/music.js', import.meta.url), 'utf8')
const body = src.slice(src.indexOf('function pluck('), src.indexOf('// The demo\'s amp'))
const pluck = new Function(body + '; return pluck')()
const sr = 44100
let seed = 1
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
for (const midi of [33, 36, 40, 46, 48, 52, 57]) {
  for (const muted of [false, true]) {
    const f = 440 * 2 ** ((midi - 69) / 12)
    const buf = new Float32Array(sr)
    pluck(buf, 0, sr, f, sr * 0.9, muted, 0.7, 1, rnd, sr)
    // autocorrelation peak near the expected period, refined by parabola
    const T = sr / f, a = 2000, n = muted ? 3000 : 20000
    let best = 0, bl = 0
    const ac = (l) => { let s = 0; for (let i = a; i < a + n; i++) s += buf[i] * buf[i + l]; return s }
    for (let l = Math.floor(T * 0.9); l < T * 1.1; l++) { const v = ac(l); if (v > best) { best = v; bl = l } }
    const y0 = ac(bl - 1), y1 = ac(bl), y2 = ac(bl + 1)
    const p = bl + (y0 - y2) / (2 * (y0 - 2 * y1 + y2))
    console.log(`midi ${midi} ${muted ? 'muted' : 'open '} error ${(1200 * Math.log2(T / p)).toFixed(1)} cents`)
  }
}
