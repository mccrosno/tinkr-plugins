// Voxel Valley: the things every moving creature shares. Species are data (one entry each, in
// SPECIES below) and the way a body bumps into the world is one function used by every creature
// system, so adding another animal is mostly adding a line here.
import {
  solid, FOREST, MEADOW, GLOWCAP, TUNDRA, DESERT, MIRE, ASHLANDS, BLOSSOMS, MOSS, GLOWMOSS, SNOW, SAND, MIREMOSS, MUD, ASH, BASALT,
  SWEETBERRY, GLOWSHROOM, GOLDGRAIN, LILY, CHARWOOD, VENISON, FLUFF, REEDS,
} from './world.js'

/**
 * What a wild hopping or walking animal needs to be one. Anything left out gets the default shown.
 *   name, hp (4), drops [[item, min, max]...] ([]), food (item it will eat; none), fur / face (texture tiles),
 *   biomes + ground (where it appears), size (0.5, its width), height (0.9 x size), speed (2),
 *   hop (how hard it jumps; omit for the default), flee (distance it runs from you, 0 = never),
 *   voice (pitch of its sounds, 1), call (name of its call sound), rare (how seldom it spawns, 1),
 *   model ('puff' by default, or 'frog', 'beetle', 'deer').
 */
export function defineMob(m) {
  const need = ['name', 'fur', 'face', 'biomes', 'ground']
  for (const k of need) if (m[k] == null) throw new Error(`mob ${m.name || '?'} is missing ${k}`)
  if (!Array.isArray(m.biomes) || !m.biomes.length) throw new Error(`mob ${m.name} needs at least one biome`)
  if (!Array.isArray(m.ground) || !m.ground.length) throw new Error(`mob ${m.name} needs at least one ground block`)
  return { hp: 4, drops: [], size: 0.5, speed: 2, voice: 1, ...m }
}

export const SPECIES = [
  { name: 'Puffkin', hp: 6, drops: [[FLUFF, 1, 2]], food: SWEETBERRY, fur: 25, face: 26, biomes: [FOREST, MEADOW, BLOSSOMS], ground: [MOSS], size: 0.62, speed: 2.0, voice: 1 },
  { name: 'Glimmerkit', hp: 6, drops: [[FLUFF, 1, 1], [GLOWSHROOM, 0, 1]], food: GLOWSHROOM, fur: 43, face: 44, biomes: [GLOWCAP], ground: [GLOWMOSS], size: 0.5, speed: 2.6, voice: 1.2 },
  { name: 'Snowmote', hp: 6, drops: [[FLUFF, 1, 2]], food: SWEETBERRY, fur: 27, face: 28, biomes: [TUNDRA], ground: [SNOW], size: 0.52, speed: 2.4, voice: 1.35 },
  { name: 'Dunehopper', hp: 8, drops: [[VENISON, 1, 1]], food: GOLDGRAIN, fur: 29, face: 30, biomes: [DESERT], ground: [SAND], size: 0.58, speed: 2.8, voice: 0.8 },
  { name: 'Mirefrog', hp: 3, drops: [[REEDS, 1, 2]], food: LILY, model: 'frog', fur: 73, face: 74, biomes: [MIRE], ground: [MIREMOSS, MUD], size: 0.5, height: 0.36, speed: 2.4, hop: 6, voice: 1, call: 'croak' },
  { name: 'Cinderbeetle', hp: 10, drops: [[CHARWOOD, 1, 2]], food: CHARWOOD, model: 'beetle', fur: 75, face: 76, biomes: [ASHLANDS], ground: [ASH, BASALT], size: 0.55, height: 0.34, speed: 1.6, hop: 0, voice: 1, call: 'click' },
  { name: 'Lopehorn', hp: 12, drops: [[VENISON, 1, 3]], food: GOLDGRAIN, model: 'deer', fur: 77, face: 78, biomes: [FOREST, MEADOW, TUNDRA], ground: [MOSS, SNOW], size: 0.85, height: 1.3, speed: 3.1, hop: 0, flee: 7, voice: 0.7, call: 'snort', rare: 0.35 },
].map(defineMob)

/** Whether a box standing at `pos` (feet centre) with this half-width and height overlaps anything solid. */
export function bodyBlocked(world, pos, halfWidth, height) {
  const x0 = Math.floor(pos[0] - halfWidth), x1 = Math.floor(pos[0] + halfWidth - 1e-7)
  const y0 = Math.floor(pos[1]), y1 = Math.floor(pos[1] + height - 1e-7)
  const z0 = Math.floor(pos[2] - halfWidth), z1 = Math.floor(pos[2] + halfWidth - 1e-7)
  for (let y = y0; y <= y1; y++)
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) if (solid(world.get(x, y, z))) return true
  return false
}

/** Moves a body along one axis, undoing the move if it ends up inside something. True when it was stopped. */
export function moveBody(world, pos, axis, amount, halfWidth, height) {
  const before = pos[axis]
  pos[axis] += amount
  if (!bodyBlocked(world, pos, halfWidth, height)) return false
  pos[axis] = before
  return true
}

/** A species by name. */
export const speciesNamed = (name) => SPECIES.find((s) => s.name === name) || null
