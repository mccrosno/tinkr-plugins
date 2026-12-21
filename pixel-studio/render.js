// Pixels onto canvases: for the panel, for pictures the agent looks at, and for export.
// The checkerboard and labels in pictures are fixed colors, since they leave the app.

import { blockTurn, turnedUV } from './model.js'

const rgb = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))

function shade(color, mode) {
  if (mode === 'silhouette') return '#101014'
  if (mode !== 'values') return color
  const [r, g, b] = rgb(color)
  const v = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)
  return `rgb(${v},${v},${v})`
}

export function drawPixels(ctx, c, pixels, scale, { x = 0, y = 0, mode, alpha = 1 } = {}) {
  ctx.globalAlpha = alpha
  for (let i = 0; i < pixels.length; i++) {
    if (!pixels[i]) continue
    ctx.fillStyle = shade(pixels[i], mode)
    ctx.fillRect(x + (i % c.w) * scale, y + Math.floor(i / c.w) * scale, scale, scale)
  }
  ctx.globalAlpha = 1
}

/** A canvas of just the sprite at `scale`, transparent where empty. */
export function sprite(c, pixels, scale = 1, mode) {
  const canvas = document.createElement('canvas')
  canvas.width = c.w * scale
  canvas.height = c.h * scale
  drawPixels(canvas.getContext('2d'), c, pixels, scale, { mode })
  return canvas
}

function checker(ctx, x, y, w, h, size) {
  for (let j = 0; j * size < h; j++) {
    for (let i = 0; i * size < w; i++) {
      ctx.fillStyle = (i + j) % 2 ? '#c9c9d1' : '#dedee4'
      ctx.fillRect(x + i * size, y + j * size, Math.min(size, w - i * size), Math.min(size, h - j * size))
    }
  }
}

/** Enlarged, gridded and numbered, with actual size and 2x beside it. */
/** The box is a part of the sprite to show larger ({x, y, w, h}); the numbers on the edges stay the sprite's own. */
export function inspection(c, pixels, { marks = [], box } = {}) {
  const b = box ?? { x: 0, y: 0, w: c.w, h: c.h }
  const s = Math.max(4, Math.min(box ? 40 : 32, Math.floor(640 / Math.max(b.w, b.h))))
  const pad = 20
  const [w, h] = [b.w * s, b.h * s]
  const canvas = document.createElement('canvas')
  canvas.width = pad + w + 16 + c.w * 2
  canvas.height = pad + Math.max(h, c.h * 3 + 16)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#2a2a31'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  checker(ctx, pad, pad, w, h, s)
  ctx.save()
  ctx.beginPath()
  ctx.rect(pad, pad, w, h)
  ctx.clip()
  drawPixels(ctx, c, pixels, s, { x: pad - b.x * s, y: pad - b.y * s })
  ctx.restore()
  ctx.font = '10px monospace'
  ctx.textBaseline = 'middle'
  const every = s >= 14 ? 2 : 8
  for (let i = b.x; i <= b.x + b.w; i++) {
    const at = pad + (i - b.x) * s
    ctx.fillStyle = i % 8 ? '#00000030' : '#00000080'
    ctx.fillRect(Math.min(at, pad + w - 1), pad, 1, h)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    if (i < b.x + b.w && i % every === 0) ctx.fillText(String(i), at + s / 2, pad / 2)
  }
  for (let j = b.y; j <= b.y + b.h; j++) {
    const at = pad + (j - b.y) * s
    ctx.fillStyle = j % 8 ? '#00000030' : '#00000080'
    ctx.fillRect(pad, Math.min(at, pad + h - 1), w, 1)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'right'
    if (j < b.y + b.h && j % every === 0) ctx.fillText(String(j), pad - 4, at + s / 2)
  }
  ctx.strokeStyle = '#ff2d6f'
  ctx.lineWidth = 2
  for (const m of marks) if (m.x >= b.x && m.y >= b.y && m.x < b.x + b.w && m.y < b.y + b.h) ctx.strokeRect(pad + (m.x - b.x) * s, pad + (m.y - b.y) * s, s, s)
  drawPixels(ctx, c, pixels, 1, { x: pad + w + 16, y: pad })
  drawPixels(ctx, c, pixels, 2, { x: pad + w + 16, y: pad + c.h + 16 })
  if (box) {
    // Where the box sits in the whole sprite, at actual size beside it.
    ctx.strokeStyle = '#ffd23f'
    ctx.lineWidth = 1
    ctx.strokeRect(pad + w + 16 + b.x - 0.5, pad + b.y - 0.5, b.w + 1, b.h + 1)
    ctx.strokeRect(pad + w + 16 + b.x * 2 - 0.5, pad + c.h + 16 + b.y * 2 - 0.5, b.w * 2 + 1, b.h * 2 + 1)
  }
  return canvas
}

/**
 * A tile repeated `repeat` times each way. `half` shifts it by half a tile, so the edges
 * meet in the middle of the picture where a seam is easiest to see (pink guide lines).
 */
export function tiled(c, pixels, { repeat = 3, scale = 4, half = false } = {}) {
  const canvas = document.createElement('canvas')
  canvas.width = c.w * repeat * scale
  canvas.height = c.h * repeat * scale
  const ctx = canvas.getContext('2d')
  const [ox, oy] = half ? [-Math.floor(c.w / 2) * scale, -Math.floor(c.h / 2) * scale] : [0, 0]
  for (let j = 0; j <= repeat; j++) for (let i = 0; i <= repeat; i++) drawPixels(ctx, c, pixels, scale, { x: ox + i * c.w * scale, y: oy + j * c.h * scale })
  if (half) {
    ctx.fillStyle = '#ff2d6fdd'
    for (let i = 1; i <= repeat; i++) {
      ctx.fillRect(ox + i * c.w * scale - 1, 0, 2, canvas.height)
      ctx.fillRect(0, oy + i * c.h * scale - 1, canvas.width, 2)
    }
  }
  return canvas
}

/**
 * A grid of blocks, each turned by the quarter turns the game picks at random (same hash),
 * so a tile can be judged the way Voxel Valley shows it. Square tiles only.
 */
export function turnedGrid(c, pixels, { blocks = 5, scale = 4 } = {}) {
  const n = c.w
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = blocks * n * scale
  const ctx = canvas.getContext('2d')
  for (let bz = 0; bz < blocks; bz++) {
    for (let bx = 0; bx < blocks; bx++) {
      const turn = blockTurn(40 + bx, -70 + bz)
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const [u, v] = turnedUV((i + 0.5) / n, (j + 0.5) / n, turn)
          const p = pixels[Math.min(n - 1, Math.floor(v * n)) * n + Math.min(n - 1, Math.floor(u * n))]
          if (!p) continue
          ctx.fillStyle = p
          ctx.fillRect((bx * n + i) * scale, (bz * n + j) * scale, scale, scale)
        }
      }
    }
  }
  return canvas
}

/** The tiled views side by side with captions, for pictures the agent looks at. */
export function tileSheet(c, pixels) {
  const scale = Math.max(1, Math.min(12, Math.floor(260 / c.w)))
  const panels = [[tiled(c, pixels, { scale }), 'tiled 3x3'], [tiled(c, pixels, { scale, half: true }), 'shifted half a tile: pink lines are the seams']]
  if (c.w === c.h) panels.push([turnedGrid(c, pixels, { blocks: 5, scale: Math.max(1, Math.round(scale * 3 / 5)) }), 'each block turned at random, as in the game'])
  const height = Math.max(...panels.map(([p]) => p.height))
  const canvas = document.createElement('canvas')
  canvas.width = panels.reduce((n, [p]) => n + p.width + 10, 10)
  canvas.height = height + 34
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#2a2a31'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#ffffff'
  ctx.font = '11px sans-serif'
  ctx.textAlign = 'center'
  let x = 10
  for (const [p, label] of panels) {
    ctx.drawImage(p, x, 10)
    ctx.fillText(label, x + p.width / 2, height + 26, p.width)
    x += p.width + 10
  }
  return canvas
}

/** Several sprites in a row with captions, all at one pixel size so styles compare. */
export function sheet(items, { columns = 4 } = {}) {
  const biggest = Math.max(...items.map((i) => Math.max(i.c.w, i.c.h)))
  const cols = Math.min(columns, items.length)
  const rows = Math.ceil(items.length / cols)
  const s = Math.max(1, Math.min(12, Math.floor(1800 / (cols * biggest)), Math.floor(1800 / (rows * biggest))))
  const cell = biggest * s + 16
  const canvas = document.createElement('canvas')
  canvas.width = cols * cell
  canvas.height = rows * (cell + 16)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#2a2a31'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.font = '11px sans-serif'
  ctx.textAlign = 'center'
  items.forEach(({ c, pixels, label, mode }, i) => {
    const x = (i % cols) * cell
    const y = Math.floor(i / cols) * (cell + 16)
    checker(ctx, x + 8, y + 8, c.w * s, c.h * s, s * 4)
    drawPixels(ctx, c, pixels, s, { x: x + 8, y: y + 8, mode })
    ctx.fillStyle = '#ffffff'
    ctx.fillText(label, x + cell / 2, y + cell + 8, cell - 4)
  })
  return canvas
}

export const attachment = (canvas, label) => ({ type: 'image', mediaType: 'image/png', data: canvas.toDataURL('image/png'), label })

/** All animations as one sprite sheet (a row each) with a JSON map of it. */
export function exportSheet(c) {
  const columns = Math.max(...c.anims.map((a) => a.frames.length))
  const canvas = document.createElement('canvas')
  canvas.width = columns * c.w
  canvas.height = c.anims.length * c.h
  const ctx = canvas.getContext('2d')
  c.anims.forEach((a, row) => a.frames.forEach((f, i) => drawPixels(ctx, c, f, 1, { x: i * c.w, y: row * c.h })))
  const map = { frameWidth: c.w, frameHeight: c.h, animations: c.anims.map((a, row) => ({ name: a.name, row, frames: a.frames.length, fps: a.fps })) }
  return { canvas, map }
}

export const bytes = (canvas) =>
  new Promise((resolve, reject) =>
    canvas.toBlob(async (blob) => (blob ? resolve(new Uint8Array(await blob.arrayBuffer())) : reject(new Error('Could not make the PNG'))), 'image/png'),
  )
