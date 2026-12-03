import { makeMap } from './lib.mjs'

// 3 The Maw: a short approach with supplies, then the Warden's arena.
export function maw() {
  const m = makeMap('The Maw', 48, 36, 'K')

  // 1. Start: a flesh pocket. The tunnel climbs north, then bends north-east.
  m.room(2, 28, 7, 33, 'R')
  m.set(2, 28, 'R').set(7, 33, 'R')
  m.set(4, 31, 'P').set(5, 29, '+')
  m.carve(4, 22, 5, 27)
  for (let k = 0; k < 6; k++) m.carve(5 + k, 21 - k, 6 + k, 21 - k)
  m.carve(10, 13, 11, 15)
  m.set(9, 18, '+')
  m.things([[5, 23, 'c'], [9, 17, 'f'], [5, 26, 'h']])
  // Secret A: bone ribs in the flesh wall, under the lamp.
  m.set(3, 23, 'N').set(3, 24, '%').set(3, 25, 'N')
  m.carve(1, 23, 2, 25, '*')
  m.set(4, 24, '+')
  m.things([[2, 24, 'e'], [2, 23, 'h']])

  // 2. The Gullet: the supply room. A blood orb on a bone dais ringed by torches; rockets and
  //    armor along the walls; a last welcome party.
  m.room(6, 4, 16, 12, 'N')
  m.fill(6, 4, 7, 4, 'N').set(6, 5, 'N').fill(15, 12, 16, 12, 'N').set(16, 11, 'N')
  m.things([[10, 7, 'l'], [12, 7, 'l'], [10, 9, 'l'], [12, 9, 'l'], [11, 8, 'O']])
  m.things([[14, 5, 'f'], [7, 11, 'f'], [15, 9, 'u'], [8, 6, 'c']])
  m.things([[7, 9, 'E'], [16, 6, 'E'], [15, 5, 'v'], [8, 12, 's'], [9, 12, 's'], [14, 11, 'A']])
  m.set(11, 5, '+').set(11, 11, '+')
  // Secret B: a rock patch in the bone wall, lit, on the north side.
  m.set(11, 3, 'R').set(12, 3, '%').set(13, 3, 'R')
  m.carve(10, 1, 14, 2, '*')
  m.set(12, 4, '+')
  m.things([[11, 1, 'w'], [12, 1, 'w'], [13, 2, 'H']])
  // Into the arena.
  m.carve(17, 9, 20, 9).tex(16, 8, 20, 10, 'R')
  m.set(18, 9, '+')

  // 3. The Warden's arena: 25 x 24, rock and bone pillars for cover, lava pools, lamps in a ring.
  m.room(21, 6, 45, 29, 'R')
  m.fill(21, 6, 22, 6, 'R').set(21, 7, 'R').fill(44, 6, 45, 6, 'R').set(45, 7, 'R')
  m.fill(21, 29, 22, 29, 'R').set(21, 28, 'R').fill(44, 29, 45, 29, 'R').set(45, 28, 'R')
  m.fill(25, 10, 26, 11, 'N').fill(25, 23, 26, 24, 'N').fill(39, 10, 40, 11, 'N').fill(39, 23, 40, 24, 'N')
  m.fill(32, 15, 34, 19, 'R').set(32, 15, 'K').set(34, 19, 'K')
  m.fill(29, 7, 30, 8, '~').fill(36, 27, 37, 28, '~').fill(42, 15, 43, 17, '~')
  m.fill(28, 20, 29, 21, '~').fill(36, 12, 37, 13, '~').fill(23, 17, 23, 18, '~')
  m.set(24, 8, '+').set(42, 8, '+').set(24, 27, '+').set(42, 27, '+').set(33, 12, '+').set(33, 22, '+')
  m.things([[41, 18, 'Q'], [43, 10, 'f'], [43, 24, 'f']])
  m.things([[22, 12, 'e'], [22, 24, 'e'], [44, 12, 'e'], [44, 22, 'e'], [31, 28, 'h'], [35, 7, 'h']])
  m.things([[28, 13, 'H'], [37, 23, 's'], [30, 25, 'a']])
  // Secret C: a lit nook in the west wall, mid-fight rockets.
  m.set(20, 22, 'N').set(20, 23, '%').set(20, 24, 'N')
  m.carve(18, 22, 19, 24, '*')
  m.set(21, 23, '+')
  m.things([[19, 23, 'E']])
  // The exit, sealed until the Warden dies.
  m.carve(31, 2, 35, 4).tex(30, 1, 36, 5, 'N')
  m.set(33, 5, '&').set(33, 1, 'X').set(33, 3, '+')

  const triggers = [
    {
      id: 'wardenWakes', area: [22, 6, 45, 29], closes: [[20, 9]], wake: [21, 6, 45, 29], music: 3,
      message: 'The Warden wakes.',
    },
    { id: 'wardenDead', onKill: 'Q', opens: [[33, 5], [20, 9]], message: 'The Warden is dead. The Maw opens.' },
  ]

  return {
    meta: { name: 'The Maw', music: 2, ambient: 0.3, floor: 'rock', ceil: 'rock', outdoorFloor: 'rock', angle: 270, par: 300 },
    rows: m.rows(),
    triggers,
    about: [
      'Flesh pocket -> a tunnel north and then diagonally north-east (a cultist and a fiend).',
      'The Gullet: a blood orb on a dais ringed by torches, two boxes of rockets, a vest, shells and',
      'bullets, guarded by two fiends, a hound and a cultist.',
      'The arena (25 x 24): stepping in seals the way back, switches to the Warden\'s music and wakes him',
      'and two fiends. Four bone pillars, a rock block in the middle and six lava pools; rockets and',
      'health around the edges. Killing the Warden opens the exit niche on the north wall.',
      'Secrets: bone ribs in the tunnel wall under a lamp; a rock patch, lit, in the Gullet\'s bone wall;',
      'a lit nook in the arena\'s west wall with rockets for the fight.',
    ],
  }
}
