// Infernal v3: what each scenery prop is. A level lists its props as { kind, x, y }; game.js makes
// them things, play.js draws them, world.js bakes their light and check.js walks around them.
//
//   scale    drawn height in cells (sprites are square)
//   block    radius of the body that stops you and enemies, or 0 to walk through it
//   height   how tall that body is (jump over anything up to about 1)
//   frames   how many pictures it flickers between (prop_<kind>0, prop_<kind>1), or 1
//   hang     hangs from the ceiling instead of standing on the floor
//   light    { color, radius, strength, flicker }: baked into the room, and a moving light when it
//            flickers

export const PROPS = {
  lamppost: { scale: 1.6, block: 0.18, height: 1.6, light: { color: [1, 0.9, 0.7], radius: 5, strength: 0.5 } },
  sandbags: { scale: 0.75, block: 0.4, height: 0.45 },
  terminal: { scale: 0.85, block: 0.35, height: 0.8, frames: 2, light: { color: [0.4, 1, 0.9], radius: 2.5, strength: 0.2 } },
  locker: { scale: 1.2, block: 0.4, height: 1.1 },
  table: { scale: 0.8, block: 0.42, height: 0.55 },
  banner: { scale: 1.7, block: 0.15, height: 1.7 },
  corpse: { scale: 0.6, block: 0 },
  blood: { scale: 0.6, block: 0 },
  candles: { scale: 0.4, block: 0, frames: 2, light: { color: [1, 0.6, 0.25], radius: 3, strength: 0.3, flicker: true } },
  brazier: { scale: 0.95, block: 0.3, height: 0.9, frames: 2, light: { color: [1, 0.5, 0.15], radius: 5, strength: 0.5, flicker: true } },
  skulls: { scale: 0.5, block: 0 },
  stake: { scale: 1.3, block: 0.12, height: 1.3 },
  pipes: { scale: 1.8, block: 0.4, height: 2 },
  generator: { scale: 0.9, block: 0.45, height: 0.8, frames: 2, light: { color: [0.4, 1, 0.5], radius: 2, strength: 0.15 } },
  crucible: { scale: 1.3, block: 0.45, height: 1, frames: 2, light: { color: [1, 0.45, 0.1], radius: 4.5, strength: 0.5, flicker: true } },
  chains: { scale: 1.4, block: 0, hang: true },
  deadtree: { scale: 2, block: 0.15, height: 2 },
  boulder: { scale: 0.9, block: 0.4, height: 0.7 },
  barricade: { scale: 0.85, block: 0.4, height: 0.6 },
}

/** The sprite to draw for a prop at time t (seconds). */
export function propSprite(kind, t, phase = 0) {
  const p = PROPS[kind]
  if (!p || !p.frames || p.frames < 2) return `prop_${kind}`
  return `prop_${kind}${((t * 6 + phase) | 0) % p.frames}`
}
