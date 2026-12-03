const B = new URL('../../infernal/', import.meta.url).href
const { renderSfx } = await import(B + 'sfx.js')
const { SFX3 } = await import(B + 'v3/sfx3.js')
let bad = 0
for (const name of ['growl', 'rifleCharge', 'fireCharge', 'bite']) {
  const s = renderSfx(SFX3[name], 44100)
  const d = s.data || s
  let peak = 0, finite = true
  for (const v of d) { if (!Number.isFinite(v)) finite = false; peak = Math.max(peak, Math.abs(v)) }
  const ok = finite && peak > 0.05 && peak <= 1
  if (!ok) bad++
  console.log(ok ? 'PASS' : 'FAIL', name, `${(d.length / 44100).toFixed(2)} s, peak ${peak.toFixed(2)}`)
}
process.exit(bad ? 1 : 0)
