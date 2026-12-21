// Layers. A frame stays one flat pixel array (the panel, export and timeline read that);
// its layers, bottom first, are kept beside it in anim.stacks. Stacks are replaced, never
// changed in place, so undo snapshots can share them. No page here.

import { blank, runCommands, colorKeys } from './model.js'

export const flatten = (layers, size) =>
  Array.from({ length: size }, (_, i) => {
    for (let l = layers.length - 1; l >= 0; l--) if (layers[l].pixels[i]) return layers[l].pixels[i]
    return ''
  })

const same = (a, b) => a.length === b.length && a.every((p, i) => p === b[i])

/** The layers of a frame. Pixels painted by hand since are folded in. */
export function layersOf(c, anim, index) {
  const pixels = c.anims[anim].frames[index]
  const stacks = c.anims[anim].stacks ?? {}
  const matches = (s) => s && same(flatten(s, pixels.length), pixels)
  // Frames move when others are added or deleted, so look everywhere for a match.
  const found = matches(stacks[index]) ? stacks[index] : Object.values(stacks).find(matches)
  if (found) return found
  const old = stacks[index]
  if (!old) return [{ name: 'base', pixels }]
  const flat = flatten(old, pixels.length)
  const painted = blank(c.w, c.h)
  const next = old.map((l) => ({ name: l.name, pixels: l.pixels.slice() }))
  pixels.forEach((p, i) => {
    if (p === flat[i]) return
    if (p) painted[i] = p
    else for (const l of next) l.pixels[i] = ''
  })
  if (painted.some(Boolean)) {
    // What was painted by hand has to be on top to show.
    const hand = next.find((l) => l.name === 'hand')
    if (hand) painted.forEach((p, i) => p && (hand.pixels[i] = p))
    const rest = next.filter((l) => l.name !== 'hand')
    return [...rest, hand ?? { name: 'hand', pixels: painted }]
  }
  return next
}

export const LAYER_COMMANDS = `layer NAME                     (draw on this layer from here on; made on top if new. Without it: the top layer)
order NAME top|bottom          (or: order NAME above|below OTHER)
drop NAME                      (delete a layer)`

/** Runs commands over a copy of the layers. A bad line throws and nothing changes. */
export function runLayered(c, layers, kit, text) {
  const out = layers.map((l) => ({ ...l }))
  const keys = colorKeys(kit, flatten(layers, c.w * c.h))
  let active = out[out.length - 1]
  let chunk = []
  const run = () => {
    if (chunk.length && !active) throw new Error('Name a layer first')
    if (chunk.length) active.pixels = runCommands(c, active.pixels, kit, chunk.join('\n'), keys)
    chunk = []
  }
  const find = (name) => {
    const layer = out.find((l) => l.name === name)
    if (!layer) throw new Error(`No layer "${name}". Layers: ${out.map((l) => l.name).join(', ')}`)
    return layer
  }
  for (const line of String(text).split(/\r?\n/)) {
    const [op, name, where, other] = line.trim().split(/\s+/)
    if (op !== 'layer' && op !== 'order' && op !== 'drop') {
      chunk.push(line)
      continue
    }
    run()
    if (!name) throw new Error(`${op} needs a layer name`)
    if (op === 'layer') {
      active = out.find((l) => l.name === name)
      if (!active) {
        if (out.length >= 16) throw new Error('At most 16 layers')
        out.push((active = { name, pixels: blank(c.w, c.h) }))
      }
    } else if (op === 'drop') {
      const layer = find(name)
      out.splice(out.indexOf(layer), 1)
      if (active === layer) active = out[out.length - 1]
    } else {
      const layer = find(name)
      if (!['top', 'bottom', 'above', 'below'].includes(where)) throw new Error('order takes top, bottom, above X or below X')
      const target = where === 'above' || where === 'below' ? find(other) : null
      if (target === layer) continue
      out.splice(out.indexOf(layer), 1)
      const at = where === 'top' ? out.length : where === 'bottom' ? 0 : out.indexOf(target) + (where === 'above' ? 1 : 0)
      out.splice(at, 0, layer)
    }
  }
  run()
  return out
}
