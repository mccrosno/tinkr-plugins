// Sprite files (.sprite.json: one character with its kit and reference) and PNG import.
// A file may come from anywhere, so everything read from it is checked. No page here.

import { hex, newId, newCharacter, MAX_SIZE, MAX_FRAMES } from './model.js'

const FORMAT = 'pixel-studio-sprite'

export function toFile(c, kit, reference) {
  const { id, reference: path, ...character } = c
  return JSON.stringify({ format: FORMAT, version: 1, character, kit, reference: reference ?? null })
}

export function uniqueName(wanted, taken) {
  const used = new Set(taken.map((n) => n.toLowerCase()))
  let name = wanted
  for (let i = 2; used.has(name.toLowerCase()); i++) name = `${wanted} ${i}`
  return name
}

const fail = (what) => {
  throw new Error(`Not a usable sprite file: ${what}`)
}
const word = (value, fallback = '') => (typeof value === 'string' ? value.slice(0, 2000) : fallback)

export function fromFile(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    fail('it is not JSON')
  }
  if (data?.format !== FORMAT || data.version !== 1) fail('wrong format or version')
  const { character: c, kit } = data
  if (!Number.isInteger(c?.w) || !Number.isInteger(c?.h) || !Array.isArray(c.anims) || !c.anims.length) fail('no sprite in it')
  // Checks the size.
  const character = newCharacter(word(c.name) || 'Sprite', c.w, c.h, '')
  const pixel = (p) => (p === '' ? '' : hex(p) ?? fail('a bad color'))
  character.anims = c.anims.slice(0, 32).map((a) => {
    if (!Array.isArray(a?.frames) || !a.frames.length || a.frames.length > MAX_FRAMES) fail('bad frames')
    return {
      name: word(a.name) || 'idle',
      fps: Math.max(1, Math.min(30, Number(a.fps) || 6)),
      frames: a.frames.map((f) => (Array.isArray(f) && f.length === c.w * c.h ? f.map(pixel) : fail('a frame of the wrong size'))),
    }
  })
  if (!Array.isArray(kit?.ramps)) fail('no style kit')
  const cleanKit = {
    name: word(kit.name) || 'Imported',
    outline: kit.outline ? pixel(kit.outline) : '',
    light: word(kit.light),
    notes: word(kit.notes),
    // Only written when turned off, so kits that never touched them stay identical.
    ...(kit.outlineCheck === false ? { outlineCheck: false } : {}),
    ...(kit.paletteLock === false ? { paletteLock: false } : {}),
    ...(kit.tileable === true ? { tileable: true } : {}),
    ramps: kit.ramps.map((r) => ({ name: word(r?.name), colors: Array.isArray(r?.colors) ? r.colors.map((x) => hex(x) ?? fail('a bad color')) : fail('a bad ramp') })),
  }
  const reference = typeof data.reference === 'string' && /^data:image\/(png|jpeg|gif|webp);base64,/.test(data.reference) ? data.reference : null
  return { character, kit: cleanKit, reference }
}

/** A one-frame sprite from image data (RGBA bytes). Mostly see-through pixels are empty. */
export function fromImage(name, w, h, rgba, kit) {
  if (w < 4 || h < 4 || w > MAX_SIZE || h > MAX_SIZE) throw new Error(`The picture is ${w}×${h}; sprites are 4 to ${MAX_SIZE} on a side`)
  const c = { ...newCharacter(name, w, h, kit), id: newId() }
  c.anims[0].frames[0] = Array.from({ length: w * h }, (_, i) =>
    rgba[i * 4 + 3] < 128 ? '' : `#${[0, 1, 2].map((j) => rgba[i * 4 + j].toString(16).padStart(2, '0')).join('')}`,
  )
  return c
}
