// Ledges inside panels that draw everything on one canvas. Claw'd finds ledges in other
// panels by looking at their elements (see findLedges in index.js), but a canvas is one
// big element: the counter and the fridge are only pixels in it. So for such a panel,
// an entry here says where its things are drawn. The other plugin isn't changed at all.
//
// To add a panel: add an entry to SCENERY under its panel id ("<plugin>.<panel>"). It gets
// the panel's element and returns ledges in window pixels: { name, x, y, width }, where
// y is the top surface. Return [] when there's nothing to stand on. If the other plugin
// changes how it draws, its entry here has to follow.

/** @type {Record<string, (panel: HTMLElement) => { name: string, x: number, y: number, width: number }[]>} */
export const SCENERY = {
  'pixel-kitchen.panel': pixelKitchen,
}

/**
 * Ledges for the panels on screen that have an entry, in the overlay's coordinates.
 * `origin` is the overlay's top-left in the window.
 */
export function sceneryLedges(panels, origin) {
  const out = []
  for (const panel of panels) {
    const find = SCENERY[panel.dataset.tkPanel]
    if (!find) continue
    let ledges = []
    try {
      ledges = find(panel)
    } catch {
      continue // the other plugin changed, or isn't drawn yet
    }
    for (const l of ledges) out.push({ ...l, x: l.x - origin.x, y: l.y - origin.y, panel })
  }
  return out
}

// ---- Pixel Kitchen ----
// It draws a 128 x 80 scene, scaled up by a whole number and centred, the spare height
// going mostly above. This repeats its sizing (resize() in pixel-kitchen/index.js).
const KITCHEN = { W: 128, H: 80, MIN_W: 104 }
/** Tops of things in the kitchen, in its own pixels: left edge, width, height of the top. */
const KITCHEN_LEDGES = [
  { name: 'counter', x: 2, width: 105, y: 45 },
  { name: 'cabinet', x: 3, width: 37, y: 5 },
  { name: 'fridge', x: 107, width: 21, y: 11 },
  { name: 'window sill', x: 69, width: 27, y: 32 },
  { name: 'shelf', x: 5, width: 32, y: -6 }, // only drawn when the panel is tall
]

function pixelKitchen(panel) {
  const canvas = panel.querySelector('canvas')
  if (!canvas || !canvas.width || !canvas.height) return []
  const box = canvas.getBoundingClientRect()
  if (!box.width || !box.height) return []
  const fit = Math.min(canvas.width / KITCHEN.MIN_W, canvas.height / KITCHEN.H)
  const scale = fit >= 1 ? Math.floor(fit) : fit
  const wide = Math.ceil(canvas.width / scale)
  const tall = Math.ceil(canvas.height / scale)
  const ox = Math.floor((wide - KITCHEN.W) / 2)
  const oy = Math.floor((tall - KITCHEN.H) * 0.75)
  // Window pixels per kitchen pixel.
  const px = (scale * box.width) / canvas.width
  const ledges = []
  for (const l of KITCHEN_LEDGES) {
    const y = box.top + (l.y + oy) * px
    if (l.y + oy < 0 || y > box.bottom) continue // above the top, or cut off
    // The sides of the scene may be cut off in a narrow panel.
    const left = Math.max(box.left, box.left + (l.x + ox) * px)
    const right = Math.min(box.right, box.left + (l.x + ox + l.width) * px)
    if (right - left > 0) ledges.push({ name: l.name, x: left, y, width: right - left })
  }
  return ledges
}
