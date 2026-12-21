// Draws a picture of the near chunks plus far terrain without a browser, with the game shader's
// lighting, fog, back-face culling, alpha cut-out and depth test, and saves it as a PNG:
//   bun voxel-valley-dev/lod-preview.js [out.png] [x z yaw pitch height] [near far] [mode]
// mode: both (default), far (no near chunks: what shows while they load), near (no far terrain)
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import * as Wd from '../voxel-valley/world.js'
import { FarTerrain } from '../voxel-valley/lod.js'

const args = process.argv.slice(2)
const out = args[0] || join(tmpdir(), 'lod-preview.png')
const [px, pz, yawDeg, pitchDeg, lift] = [args[1] ?? 0.5, args[2] ?? 0.5, args[3] ?? 30, args[4] ?? -12, args[5] ?? 14].map(Number)
const NEAR = Number(args[6] ?? 6), FAR = Number(args[7] ?? 32)
const mode = args[8] || 'both'
const WIDTH = 960, HEIGHT = 540, FOV = (75 * Math.PI) / 180

// the atlas, painted by the game's own code into a stand-in canvas
globalThis.document = {
  createElement: () => {
    const c = { width: 0, height: 0, img: null }
    c.getContext = () => ({
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (img) => { c.img = img },
      getImageData: () => c.img,
    })
    return c
  },
}
const atlas = Wd.makeAtlas()
const tex = atlas.img

const world = new Wd.World(Wd.seedFromText('valley'))
const pcx = Math.floor(px / Wd.CS), pcz = Math.floor(pz / Wd.CS)
const eye = [px, world.heightAt(Math.floor(px), Math.floor(pz)) + lift, pz]

// near chunks, as the game makes them
const meshes = []
if (mode !== 'far') {
  for (let dz = -NEAR - 1; dz <= NEAR + 1; dz++) for (let dx = -NEAR - 1; dx <= NEAR + 1; dx++) world.generate(pcx + dx, pcz + dz)
  for (let dz = -NEAR; dz <= NEAR; dz++)
    for (let dx = -NEAR; dx <= NEAR; dx++) {
      if (Math.hypot(dx, dz) > NEAR) continue
      const m = Wd.meshChunk(world, world.getChunk(pcx + dx, pcz + dz))
      meshes.push({ opaque: m.opaque, water: m.water })
    }
}
const isNear = mode === 'far' ? () => false : (cx, cz) => Math.hypot(cx - pcx, cz - pcz) <= NEAR

// far terrain
const t0 = performance.now()
const lod = new FarTerrain(world, { near: NEAR, far: FAR })
lod.setAtlas(tex)
if (mode !== 'near') while (lod.update(px, pz, 1000));
console.log(`far terrain built in ${(performance.now() - t0).toFixed(0)} ms`)
const far = { opaque: [], water: [] }
if (mode !== 'near')
  for (const pass of ['opaque', 'water'])
    for (const [t, first, count] of lod.drawList(pass, isNear)) far[pass].push((pass === 'water' ? t.water : t.opaque).subarray(first * 8, (first + count) * 8))

// camera, as game.js builds it
const yaw = (yawDeg * Math.PI) / 180, pitch = (pitchDeg * Math.PI) / 180
const fwd = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]
const right = [Math.cos(yaw), 0, -Math.sin(yaw)]
const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]]
const f = 1 / Math.tan(FOV / 2), aspect = WIDTH / HEIGHT
const zNear = 0.06, zFar = Math.max(FAR * 16 * 1.3, 260)
const fogNear = FAR * 16 * 0.5, fogFar = FAR * 16 * 0.95
const fogCol = [0.68, 0.84, 0.95]

const color = new Float32Array(WIDTH * HEIGHT * 3)
const depth = new Float32Array(WIDTH * HEIGHT).fill(Infinity)
for (let i = 0; i < WIDTH * HEIGHT; i++) color.set(fogCol, i * 3)

function project(x, y, z) {
  const dx = x - eye[0], dy = y - eye[1], dz = z - eye[2]
  const cx = dx * right[0] + dy * right[1] + dz * right[2]
  const cy = dx * up[0] + dy * up[1] + dz * up[2]
  const cz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2] // distance in front
  return [cx, cy, cz]
}

let drawn = 0
function raster(arr, alpha) {
  const V = []
  for (let i = 0; i < arr.length; i += 24) {
    // three corners: camera space + attributes
    const P = []
    for (let k = 0; k < 3; k++) {
      const o = i + k * 8
      const [cx, cy, cz] = project(arr[o], arr[o + 1], arr[o + 2])
      P.push({ cx, cy, cz, u: arr[o + 3], v: arr[o + 4], s: arr[o + 5], sky: arr[o + 6], fog: Math.min(1, Math.max(0, (Math.hypot(arr[o] - eye[0], arr[o + 1] - eye[1], arr[o + 2] - eye[2]) - fogNear) / (fogFar - fogNear))) })
    }
    // clip against the near plane
    let poly = P
    const clipped = []
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k], b = poly[(k + 1) % poly.length]
      const ina = a.cz > zNear, inb = b.cz > zNear
      if (ina) clipped.push(a)
      if (ina !== inb) {
        const t = (zNear - a.cz) / (b.cz - a.cz)
        const m = {}
        for (const key of ['cx', 'cy', 'cz', 'u', 'v', 's', 'sky', 'fog']) m[key] = a[key] + (b[key] - a[key]) * t
        clipped.push(m)
      }
    }
    if (clipped.length < 3) continue
    poly = clipped.map((p) => ({ ...p, sx: (p.cx * f / aspect / p.cz * 0.5 + 0.5) * WIDTH, sy: (0.5 - p.cy * f / p.cz * 0.5) * HEIGHT, iw: 1 / p.cz }))
    if (poly.every((p) => p.cz > zFar)) continue
    for (let k = 1; k + 1 < poly.length; k++) tri(poly[0], poly[k], poly[k + 1], alpha)
  }
  return V
}

function tri(a, b, c, alpha) {
  // counter-clockwise on screen (y up) is the front, as in GL
  const area = (b.sx - a.sx) * (c.sy - a.sy) - (c.sx - a.sx) * (b.sy - a.sy)
  if (area >= 0) return // screen y points down here, so front faces have negative area
  const x0 = Math.max(0, Math.floor(Math.min(a.sx, b.sx, c.sx))), x1 = Math.min(WIDTH - 1, Math.ceil(Math.max(a.sx, b.sx, c.sx)))
  const y0 = Math.max(0, Math.floor(Math.min(a.sy, b.sy, c.sy))), y1 = Math.min(HEIGHT - 1, Math.ceil(Math.max(a.sy, b.sy, c.sy)))
  drawn++
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const qx = x + 0.5, qy = y + 0.5
      const w0 = ((b.sx - qx) * (c.sy - qy) - (c.sx - qx) * (b.sy - qy)) / area
      const w1 = ((c.sx - qx) * (a.sy - qy) - (a.sx - qx) * (c.sy - qy)) / area
      const w2 = 1 - w0 - w1
      if (w0 < 0 || w1 < 0 || w2 < 0) continue
      const iw = w0 * a.iw + w1 * b.iw + w2 * c.iw
      const z = 1 / iw
      const i = y * WIDTH + x
      if (z >= depth[i] || z > zFar) continue
      const pc = (k) => (w0 * a[k] * a.iw + w1 * b[k] * b.iw + w2 * c[k] * c.iw) / iw
      const u = pc('u'), v = pc('v')
      const tx = Math.min(tex.width - 1, Math.floor(u * tex.width)), ty = Math.min(tex.height - 1, Math.floor(v * tex.height))
      const ti = (ty * tex.width + tx) * 4
      if (tex.data[ti + 3] < 128) continue
      const s = pc('s'), sky = pc('sky'), fog = pc('fog')
      const light = s > 1.5 ? s - 1 : (sky * sky + 0.035) * s
      const o = i * 3
      for (let k = 0; k < 3; k++) {
        const lit = Math.min(1, (tex.data[ti + k] / 255) * light)
        const col = lit + (fogCol[k] - lit) * fog
        color[o + k] = alpha < 1 ? color[o + k] * (1 - alpha) + col * alpha : col
      }
      if (alpha === 1) depth[i] = z
    }
}

const r0 = performance.now()
for (const m of meshes) raster(m.opaque, 1)
for (const a of far.opaque) raster(a, 1)
for (const m of meshes) raster(m.water, 0.74)
for (const a of far.water) raster(a, 0.74)
console.log(`${drawn.toLocaleString()} triangles reached the screen, drawn in ${(performance.now() - r0).toFixed(0)} ms`)

// PNG
const raw = Buffer.alloc((WIDTH * 3 + 1) * HEIGHT)
for (let y = 0; y < HEIGHT; y++) {
  raw[y * (WIDTH * 3 + 1)] = 0
  for (let x = 0; x < WIDTH * 3; x++) raw[y * (WIDTH * 3 + 1) + 1 + x] = Math.round(Math.min(1, Math.max(0, color[y * WIDTH * 3 + x])) * 255)
}
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td))
  return Buffer.concat([len, td, c])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(WIDTH, 0); ihdr.writeUInt32BE(HEIGHT, 4); ihdr[8] = 8; ihdr[9] = 2
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
console.log(`saved ${out}`)
