// The reference lined up with the canvas, so one part can be compared up close.

const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })

/** The reference placed as studio_trace places it (cropped, 1px margin, standing on the
 *  bottom), drawn `s` times the canvas size. */
export async function placeReference(dataUrl, c, s) {
  const image = new Image()
  image.src = dataUrl
  await image.decode()
  const full = canvasOf(image.width, image.height)
  const ctx = full.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(image, 0, 0)
  const data = ctx.getImageData(0, 0, full.width, full.height).data
  let [x0, y0, x1, y1] = [full.width, full.height, 0, 0]
  for (let y = 0; y < full.height; y++) {
    for (let x = 0; x < full.width; x++) {
      if (data[(y * full.width + x) * 4 + 3] < 128) continue
      ;[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)]
    }
  }
  const scale = Math.min((c.w - 2) / (x1 - x0), (c.h - 2) / (y1 - y0))
  const [w, h] = [Math.round((x1 - x0) * scale), Math.round((y1 - y0) * scale)]
  const out = canvasOf(c.w * s, c.h * s)
  const o = out.getContext('2d', { willReadFrequently: true })
  o.imageSmoothingQuality = 'high'
  o.drawImage(full, x0, y0, x1 - x0, y1 - y0, Math.floor((c.w - w) / 2) * s, (c.h - 1 - h) * s, w * s, h * s)
  return out
}

/** Three panels of one box: the reference, the sprite, and where their shapes differ. */
export async function matchView(dataUrl, c, pixels, [bx, by, bw, bh]) {
  const s = Math.max(4, Math.min(24, Math.floor(600 / Math.max(bw, bh))))
  const reference = await placeReference(dataUrl, c, s)
  const alpha = reference.getContext('2d').getImageData(0, 0, reference.width, reference.height).data
  const [pad, w, h] = [20, bw * s, bh * s]
  const out = canvasOf(w * 3 + pad * 4, h + pad * 2)
  const ctx = out.getContext('2d')
  ctx.fillStyle = '#8a8a96'
  ctx.fillRect(0, 0, out.width, out.height)
  const left = (n) => pad + n * (w + pad)
  ctx.drawImage(reference, bx * s, by * s, w, h, left(0), pad, w, h)
  let [missing, extra, total] = [0, 0, 0]
  for (let y = by; y < by + bh; y++) {
    for (let x = bx; x < bx + bw; x++) {
      const inside = x >= 0 && y >= 0 && x < c.w && y < c.h
      const mine = inside ? pixels[y * c.w + x] : ''
      const theirs = inside && alpha[((y * s + (s >> 1)) * c.w * s + x * s + (s >> 1)) * 4 + 3] >= 128
      const at = [(x - bx) * s, pad + (y - by) * s, s, s]
      if (mine) {
        ctx.fillStyle = mine
        ctx.fillRect(left(1) + at[0], at[1], s, s)
      }
      if (mine || theirs) {
        total++
        if (!mine) missing++
        if (!theirs) extra++
        ctx.fillStyle = !mine ? '#ff3b3b' : !theirs ? '#2f7bff' : '#d8d8de'
        ctx.fillRect(left(2) + at[0], at[1], s, s)
      }
    }
  }
  ctx.fillStyle = '#ffffff'
  ctx.font = '12px sans-serif'
  ;['original', 'yours', 'shape: red missing, blue extra'].forEach((t, i) => ctx.fillText(t, left(i), 14))
  ctx.fillText(`x ${bx}-${bx + bw - 1}, y ${by}-${by + bh - 1}`, pad, out.height - 6)
  const percent = (n) => Math.round((100 * n) / (total || 1))
  return { canvas: out, summary: `Box ${bx} ${by} ${bw} ${bh}: ${percent(missing)}% of the shape missing, ${percent(extra)}% extra.` }
}
