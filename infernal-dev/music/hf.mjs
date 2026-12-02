import { readFileSync } from 'node:fs'
for (const f of process.argv.slice(2)) {
  const b = readFileSync(f); const n = (b.length - 44) / 4
  const L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = b.readInt16LE(44 + i * 4) / 32768
  // crude bands: one-pole splits
  let e = 0, hf = 0, lo = 0, lp = 0, lp2 = 0, sub = 0
  const ds = []
  for (let i = 1; i < n; i++) {
    const x = L[i]; e += x * x
    lp += 0.25 * (x - lp) // ~2 kHz-ish lowpass
    hf += (x - lp) ** 2
    lp2 += 0.009 * (x - lp2) // ~65 Hz
    sub += lp2 * lp2
    ds.push(Math.abs(x - L[i - 1]))
  }
  ds.sort((a, b) => a - b)
  console.log(f.padEnd(28), 'rms', Math.sqrt(e / n).toFixed(3), 'hf share', (hf / e).toFixed(3), 'sub share', (sub / e).toFixed(3), 'diff p50', ds[n >> 1].toFixed(3), 'p99', ds[Math.floor(n * 0.99)].toFixed(3), 'p999', ds[Math.floor(n * 0.999)].toFixed(3))
}
