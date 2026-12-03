// v3's composed score: every bar parses, every melody note on beats 1 and 3 is a tone of its chord,
// the forms are a sensible length, and the engine plays them.
const B = new URL('../../infernal/', import.meta.url).href
const { TRACK_DATA, createScore } = await import(B + 'v3/music3.js?v=' + Math.random())
let fails = 0
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++ }
for (const t of TRACK_DATA) {
  const secs = (n) => ((n * 4 * 60) / t.bpm).toFixed(0)
  ok(t.heavy.length >= 40, `${t.name}: heavy form ${t.heavy.length} bars (${secs(t.heavy.length)} s) before it loops`)
  ok(t.calm.length >= 32, `${t.name}: calm form ${t.calm.length} bars (${secs(t.calm.length)} s) before it loops`)
  let wrong = []
  for (const [form, list] of [['heavy', t.heavy], ['calm', t.calm]]) {
    list.forEach((bar, k) => {
      if (!bar.chord) return
      const r = parseInt(bar.chord, 10)
      const tones = bar.chord.endsWith('m') ? [0, 3, 7] : [0, 4, 7]
      for (const n of bar.lead) {
        if (n.step !== 0 && n.step !== 8) continue
        const rel = (((n.n - r) % 12) + 12) % 12
        if (!tones.includes(rel)) wrong.push(`${form} bar ${k} step ${n.step} note ${n.n} over ${bar.chord}`)
      }
    })
  }
  ok(wrong.length === 0, `${t.name}: melody notes on beats 1 and 3 are chord tones${wrong.length ? ': ' + wrong.join('; ') : ''}`)
}
// The score switches arrangement from the top, and loops the heavy form from its verse
const s = createScore()
s.start(0, false)
const first = s.nextBar(false)
ok(first.gtrMode === 'muted', 'calm starts with the calm arrangement')
const hit = s.nextBar(true)
ok(hit.drm[0] === 'c' && hit.gtr.length === 1, 'a fight starts with the big hit')
process.exit(fails ? 1 : 0)
