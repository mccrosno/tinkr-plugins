import { renderSteps, runChunked } from '../../infernal/extended/music.js'
const idx = +process.argv[2]
for (const layer of ['gtr','bass','lead','syn','pad','drums','ind','fx']) {
  const t0 = performance.now()
  const { value: r, stats } = await runChunked(renderSteps(idx, 44100, { layers: [layer] }), { tick: () => new Promise((res) => setImmediate(res)) })
  const { left: L, loopStartFrame: S, loopEndFrame: E } = r
  const n = 4410, F = 882
  let d = 0, s = 0, maxd = 0, at = 0
  for (let k = 0; k < n; k++) { const a = L[E - F - n + k], b = L[S - F - n + k]; d += (a - b) ** 2; s += a * a }
  for (let k = 1; k < L.length; k++) { const v = Math.abs(L[k] - L[k - 1]); if (v > maxd) { maxd = v; at = k } }
  console.log(layer.padEnd(6), 'cpu', stats.cpuMs.toFixed(0).padStart(5), 'max chunk', stats.maxChunkMs.toFixed(1).padStart(5), 'seam diff dB', (10 * Math.log10(d / (s + 1e-20) + 1e-12)).toFixed(1).padStart(7), 'max step', maxd.toFixed(3), 'at', (at / 44100).toFixed(3))
}
