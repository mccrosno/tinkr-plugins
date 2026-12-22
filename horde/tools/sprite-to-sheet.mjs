// Turns a saved Pixel Studio sprite (.sprite.json from studio_save) into the sprite sheet + map that build-art.mjs packs:
// art/horde-<name>.png (frames side by side, one row per animation) and art/horde-<name>.json.
// Use it when studio_export can't be used (it needs Tinkr's open folder to be this one).
// Usage: node tools/sprite-to-sheet.mjs <path to .sprite.json> <name, e.g. headless-rider>
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'

const [, , file, name] = process.argv
if (!file || !name) { console.log('usage: node tools/sprite-to-sheet.mjs <file.sprite.json> <name>'); process.exit(1) }
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ch = JSON.parse(readFileSync(file, 'utf8')).character
const { w, h } = ch
const maxFrames = Math.max(...ch.anims.map((a) => a.frames.length))
const W = w * maxFrames, H = h * ch.anims.length
const rgba = Buffer.alloc(W * H * 4)
ch.anims.forEach((a, row) => a.frames.forEach((fr, i) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = fr[y * w + x]
    if (!c) continue
    const o = ((row * h + y) * W + i * w + x) * 4
    rgba[o] = parseInt(c.slice(1, 3), 16); rgba[o + 1] = parseInt(c.slice(3, 5), 16); rgba[o + 2] = parseInt(c.slice(5, 7), 16)
    rgba[o + 3] = c.length > 7 ? parseInt(c.slice(7, 9), 16) : 255
  }
}))

const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c })
const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0 }
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6
const raw = Buffer.alloc((W * 4 + 1) * H)
for (let y = 0; y < H; y++) rgba.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4)
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
writeFileSync(join(root, 'art', `horde-${name}.png`), png)
writeFileSync(join(root, 'art', `horde-${name}.json`), JSON.stringify({
  frameWidth: w, frameHeight: h, animations: ch.anims.map((a, row) => ({ name: a.name, row, frames: a.frames.length, fps: a.fps })),
}, null, 2) + '\n')
console.log(`wrote art/horde-${name}.png (${W}x${H}) and .json`)
