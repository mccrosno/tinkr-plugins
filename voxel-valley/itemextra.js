// Voxel Valley: what a single tool can remember beyond wear, a name you gave it and the charms on it.
// This rides on a stack as `extra`, only on stacks that hold one thing (tools never pile up), and is
// saved as the fourth number of a saved slot: [id, count, wear, extra].
export const NAME_MAX = 24
export const CHARMS_MAX = 3

/** A clean copy of `x` ({ name?, charms? }), or null if it holds nothing usable. Never throws. */
export function cleanExtra(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null
  const out = {}
  if (typeof x.name === 'string') {
    const name = x.name.replace(/[^\x20-\x7e]/g, '').trim().slice(0, NAME_MAX)
    if (name) out.name = name
  }
  if (Array.isArray(x.charms)) {
    const charms = []
    for (const c of x.charms) if (typeof c === 'string' && /^[a-z]{2,16}$/.test(c) && !charms.includes(c) && charms.length < CHARMS_MAX) charms.push(c)
    if (charms.length) out.charms = charms
  }
  return out.name || out.charms ? out : null
}

/**
 * A lucky craft: about one in ten comes out better. `roll` is a number from 0 to 1. A tool comes out
 * named and with a charm set in it (`{ extra }`); anything else comes out one more of (`{ bonus: 1 }`).
 * Returns null for an ordinary result.
 */
export function masterwork(isTool, name, roll) {
  if (!(roll < 0.1)) return null
  if (!isTool) return { bonus: 1 }
  const charm = ['swift', 'keen', 'sturdy'][Math.floor(roll * 30) % 3]
  return { extra: cleanExtra({ name: `Fine ${name.toLowerCase()}`, charms: [charm] }) }
}

/** Whether a stack may carry extras: only a lone item that wears out. */
export const canHaveExtra = (stack, stackSize) => !!stack && stack.count === 1 && stackSize === 1

/** What to call a stack: the name you gave it, or the block's own. */
export const displayName = (stack, blockName) => stack?.extra?.name || blockName

/** One stack as saved data: [id, count], then wear when worn, then the extras (a name, charms) if it has any. */
export function saveSlot(s) {
  const extra = cleanExtra(s.extra)
  if (extra) return [s.id, s.count, s.wear || 0, extra]
  return s.wear ? [s.id, s.count, s.wear] : [s.id, s.count]
}
