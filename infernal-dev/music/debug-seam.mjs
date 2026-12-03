import { renderSteps, runChunked } from '../../infernal/extended/music.js'
const idx = +process.argv[2]
const { value: r } = await runChunked(renderSteps(idx, 44100, { layers: ['drums'] }), { tick: () => new Promise((res) => setImmediate(res)) })
const { left: L, loopStartFrame: S, loopEndFrame: E } = r
// Compare the two passes over the whole first 3 s of the body region overlap
const body = E - S
const introEnd = S - 3 * 44100
for (let off = 0; off < 3 * 44100; off += 2205) {
  let d = 0, s = 0
  for (let k = off; k < off + 2205; k++) { const a = L[introEnd + body + k], b = L[introEnd + k]; d += (a - b) ** 2; s += b * b }
  console.log((off / 44100).toFixed(2), (10 * Math.log10(d / (s + 1e-20) + 1e-12)).toFixed(1), Math.sqrt(s / 2205).toFixed(3))
}
