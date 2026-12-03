import { renderSteps, runChunked, TRACKS } from '../../infernal/extended/music.js'
const sr = 44100
const tick = () => new Promise((r) => setImmediate(r))
// [track, fromBar, toBar] body ranges to measure
const spots = [[3, 8, 12, 'Warden BD1'], [3, 0, 4, 'Warden A'], [3, 24, 28, 'Warden bridge'], [1, 20, 22, 'Foundry bridge (no gtr)'], [1, 4, 8, 'Foundry A2'], [0, 12, 16, 'Outpost C+lead']]
for (const [t, b0, b1, label] of spots) {
  const out = []
  for (const layer of ['gtr', 'bass', 'drums', 'lead', 'syn', 'pad', 'ind', 'fx']) {
    const { value: r } = await runChunked(renderSteps(t, sr, { layers: [layer], normalize: false }), { tick })
    const bar = 4 * 60 / TRACKS[t].bpm * sr
    const a = Math.round(r.loopStartFrame - 3 * sr + b0 * bar), e = Math.round(r.loopStartFrame - 3 * sr + b1 * bar)
    let s = 0
    for (let i = a; i < e; i++) s += r.left[i] ** 2 + r.right[i] ** 2
    const rms = Math.sqrt(s / (2 * (e - a)))
    out.push(`${layer} ${rms > 1e-4 ? (20 * Math.log10(rms)).toFixed(1) : '-'}`)
  }
  console.log(label.padEnd(24), out.join('  '))
}
