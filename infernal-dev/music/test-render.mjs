// Renders all four tracks with music.js, checks them numerically and writes WAVs.
// Usage: node test-render.mjs [trackIndex...]  (env NOWAV=1 to skip writing)
import { writeFileSync } from 'node:fs'
import { renderTrack, TRACKS, MUSIC_RATE } from '../../infernal/extended/music.js'

const here = new URL('.', import.meta.url)
const which = process.argv.slice(2).map(Number)
const list = which.length ? which : [0, 1, 2, 3]
let failed = 0
const fail = (msg) => { failed++; console.log('  FAIL', msg) }

function wav(path, L, R, sr) {
  const n = L.length
  const data = Buffer.alloc(n * 4)
  for (let i = 0; i < n; i++) {
    data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(L[i] * 32767))), i * 4)
    data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(R[i] * 32767))), i * 4 + 2)
  }
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 4, 28)
  h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40)
  writeFileSync(path, Buffer.concat([h, data]))
}

for (const i of list) {
  const t0 = performance.now()
  // A setImmediate tick so the event loop turns between chunks, as in a browser.
  const r = await renderTrack(i, MUSIC_RATE, { tick: () => new Promise((res) => setImmediate(res)) })
  const wall = performance.now() - t0
  const { left: L, right: R, sampleRate: sr, loopStartFrame: S, loopEndFrame: E } = r
  console.log(`track ${i} ${r.name}: ${(L.length / sr).toFixed(1)} s, loop ${r.loopStart.toFixed(2)}..${r.loopEnd.toFixed(2)} s (${((E - S) / sr).toFixed(1)} s)`)
  console.log(`  cpu ${r.stats.cpuMs.toFixed(0)} ms, wall ${wall.toFixed(0)} ms, ${r.stats.chunks} chunks, longest ${r.stats.maxChunkMs.toFixed(1)} ms`)
  const loopSec = (E - S) / sr
  if (loopSec < 48 || loopSec > 75) fail(`loop length ${loopSec.toFixed(1)} s`)
  if (r.stats.cpuMs > 5000) fail('render took over 5 s')
  if (r.stats.maxChunkMs > 20) fail(`longest chunk ${r.stats.maxChunkMs.toFixed(1)} ms`)

  // Finite and in range
  let bad = 0, peak = 0, clipRun = 0, maxClipRun = 0
  for (let k = 0; k < L.length; k++) {
    const a = L[k], b = R[k]
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 1 || Math.abs(b) > 1) bad++
    const m = Math.max(Math.abs(a), Math.abs(b))
    if (m > peak) peak = m
    if (m > 0.985) { clipRun++; if (clipRun > maxClipRun) maxClipRun = clipRun } else clipRun = 0
  }
  if (bad) fail(`${bad} samples non-finite or out of [-1, 1]`)
  if (maxClipRun > 8) fail(`clipping run of ${maxClipRun} samples`)

  // RMS per 2 s window over the loop (and the intro)
  const win = 2 * sr
  const rms = []
  for (let a = 0; a + win <= L.length; a += win) {
    let s = 0
    for (let k = a; k < a + win; k++) s += L[k] * L[k] + R[k] * R[k]
    rms.push(Math.sqrt(s / (2 * win)))
  }
  let all = 0
  for (let k = S; k < E; k++) all += L[k] * L[k] + R[k] * R[k]
  const loopRms = Math.sqrt(all / (2 * (E - S)))
  console.log(`  peak ${peak.toFixed(3)}, loop RMS ${loopRms.toFixed(3)} (${(20 * Math.log10(loopRms)).toFixed(1)} dBFS), 2 s RMS: ${rms.map((v) => v.toFixed(2)).join(' ')}`)
  const quiet = rms.map((v, k) => [v, k]).filter(([v, k]) => k * 2 >= r.loopStart - 0.1 && v < 0.05)
  if (quiet.length) fail(`quiet windows in the loop at ${quiet.map(([, k]) => k * 2 + ' s').join(', ')}`)

  // Loop seam: the stream heard at the jump is L[E-n..E) then L[S..S+n)
  const n = Math.round(0.01 * sr)
  const diffs = []
  for (const ch of [L, R]) {
    for (let k = E - n; k < E - 1; k++) diffs.push(Math.abs(ch[k + 1] - ch[k]))
    for (let k = S; k < S + n; k++) diffs.push(Math.abs(ch[k + 1] - ch[k]))
  }
  diffs.sort((a, b) => a - b)
  const p99 = diffs[Math.floor(diffs.length * 0.99)]
  const maxD = diffs[diffs.length - 1]
  const jumpL = Math.abs(L[S] - L[E - 1])
  const jumpR = Math.abs(R[S] - R[E - 1])
  // How alike are the two sides of the seam (before the crossfade region)?
  let dsum = 0, ssum = 0
  const F = Math.round(0.02 * sr)
  for (let k = 0; k < n; k++) {
    const a = L[E - F - n + k], b = L[S - F - n + k]
    dsum += (a - b) ** 2
    ssum += a * a
  }
  console.log(`  seam: jump L ${jumpL.toFixed(4)} R ${jumpR.toFixed(4)}; neighbour diffs p99 ${p99.toFixed(4)} max ${maxD.toFixed(4)}; ends differ by ${(10 * Math.log10(dsum / ssum + 1e-12)).toFixed(1)} dB`)
  if (Math.max(jumpL, jumpR) > Math.max(p99, 0.01)) fail('loop seam jump bigger than normal movement')
  // The sample before the jump should be the one that precedes the loop start, so playback
  // continues exactly as the stream did there.
  const cont = Math.max(Math.abs(L[E - 1] - L[S - 1]), Math.abs(R[E - 1] - R[S - 1]))
  console.log('  seam continuity error', cont.toExponential(1))
  if (cont > 1e-3) fail('loop end does not continue into the loop start')

  if (!process.env.NOWAV) {
    const path = new URL(`track${i}.wav`, here)
    wav(path, L, R, sr)
    console.log('  wrote', decodeURIComponent(path.pathname).replace(/^\//, ''))
  }
}
console.log(failed ? `${failed} FAILED` : 'all checks passed')
process.exit(failed ? 1 : 0)
