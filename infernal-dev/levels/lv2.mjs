import { makeMap } from './lib.mjs'

// 5 Threshold (the 0.3 redraw of Hell Gate): flesh and bone, brutes in numbers, the launcher, monster closets, enemies that
// teleport in behind you, and a two-wave arena at the Gate itself.
export function hellGate() {
  const m = makeMap('Threshold', 64, 48, 'R')

  // 1. Ruined gatehouse (start).
  m.room(2, 21, 9, 27, 'B')
  m.set(2, 21, 'B').set(9, 27, 'B').set(2, 27, 'B')
  m.set(3, 24, 'P').set(6, 22, '+')
  m.set(10, 24, 'D')
  m.things([[8, 26, 'h']])

  // 2. Ash field (open sky): rock outcrops for edges, and the skeleton of something huge lying
  //    across it: an arc of ribs, a broken spine, a skull. The red door is flanked by torches.
  m.carve(11, 12, 33, 35, ',')
  m.fill(11, 12, 14, 13, 'R').fill(11, 14, 12, 15, 'R')
  m.fill(30, 12, 33, 12, 'R').fill(32, 13, 33, 14, 'R')
  m.fill(31, 33, 33, 35, 'R').fill(32, 31, 33, 32, 'R')
  m.fill(11, 33, 13, 35, 'R').fill(11, 31, 11, 32, 'R')
  for (const [x, y] of [[19, 19], [21, 18], [23, 17], [25, 17], [27, 18], [29, 19], [19, 27], [21, 28], [23, 29], [25, 29], [27, 28], [29, 27]]) m.set(x, y, 'N')
  for (const x of [20, 22, 24, 26]) m.set(x, 23, 'N')
  m.fill(29, 22, 30, 24, 'N')
  m.things([[33, 27, 'l'], [33, 29, 'l'], [16, 29, 'o'], [17, 29, 'o'], [27, 14, 'o']])
  m.things([[16, 14, 'c'], [28, 15, 'c'], [25, 23, 'f'], [26, 32, 'f'], [27, 33, 'u'], [15, 31, 'u'], [31, 26, 'z']])
  m.things([[12, 22, 'a'], [32, 20, 's'], [18, 34, 'h']])
  m.set(34, 28, '1')
  m.set(22, 11, 'D')
  m.set(20, 36, '&') // shortcut up from the Hall of Mouths, opened by the red key

  // 3. The Throat: a flesh corridor that climbs diagonally north-east. Halfway, things appear
  //    behind you.
  m.tex(19, 2, 37, 10, 'K')
  m.carve(21, 9, 22, 10).carve(21, 9, 23, 9).carve(22, 8, 24, 8).carve(23, 7, 25, 7).carve(24, 6, 26, 6)
  m.carve(25, 5, 36, 5).carve(26, 4, 36, 4)
  m.set(30, 4, '+')
  m.things([[34, 5, 'c']])
  // Secret A: bone where there should be flesh, lit, at the bend.
  m.set(26, 7, '%').set(27, 6, 'N').set(26, 8, 'N')
  m.carve(27, 7, 30, 9, '*')
  m.set(25, 6, '+')
  m.things([[28, 8, 'e'], [29, 8, 'e'], [28, 9, 'h']])
  m.set(37, 4, 'D')

  // 4. Ossuary: bone walls, the launcher on an altar between four bone columns. Taking it opens
  //    the walls on both sides of the room (a brute in each) and the floor-level gate south.
  m.room(38, 2, 50, 9, 'N')
  m.set(42, 4, 'N').set(46, 4, 'N').set(42, 8, 'N').set(46, 8, 'N')
  m.set(44, 4, '+').set(44, 8, '+')
  m.things([[44, 6, 'L'], [49, 2, 'c'], [39, 9, 'f'], [49, 9, 'c'], [40, 6, 'e'], [48, 6, 'E'], [39, 2, 'H'], [40, 2, 'w'], [41, 2, 'w']])
  m.set(51, 3, '&').carve(52, 2, 53, 4).thing(53, 3, 'z')
  m.set(51, 8, '&').carve(52, 7, 53, 9).thing(53, 8, 'z')
  m.set(44, 10, '&')

  // 5. Lava lake: a bridge zig-zags across; cultists and a fiend shoot from ledges.
  m.tex(37, 10, 58, 22, 'R')
  m.fill(38, 11, 57, 21, '~')
  m.carve(44, 11, 44, 14).carve(44, 14, 50, 14).carve(50, 14, 50, 18).carve(50, 18, 57, 18)
  m.carve(38, 11, 40, 15).carve(53, 11, 57, 13).carve(40, 18, 42, 21)
  m.set(47, 14, '+')
  m.things([[39, 13, 'f'], [55, 12, 'c'], [57, 11, 'c'], [41, 19, 'c']])
  // Secret B: a lamp-lit island, two burning steps off the bridge.
  m.carve(53, 21, 56, 21, '*')
  m.things([[54, 21, 'a'], [55, 21, 'h']])
  m.set(56, 21, '+')
  m.things([[57, 18, 'H']])
  m.set(58, 18, 'D')

  // 6. The Spine: a long flesh corridor south. Something teleports in behind you.
  m.carve(59, 12, 61, 39).tex(58, 11, 62, 39, 'K')
  m.set(60, 20, '+').set(60, 33, '+')
  m.things([[60, 14, 'c'], [61, 37, 'f'], [59, 26, 's'], [61, 30, 'E'], [61, 16, 'H'], [59, 35, 'A']])

  // 7. Hall of Mouths: a long flesh hall, bone teeth in its walls. Walking west opens the mouths
  //    in turn. The red key waits at the far end.
  m.room(14, 40, 61, 44, 'K')
  for (let x = 16; x <= 60; x += 4) {
    if (m.get(x, 39) === 'K') m.set(x, 39, 'N')
    if (m.get(x, 45) === 'K') m.set(x, 45, 'N')
  }
  m.set(58, 42, '+').set(30, 42, '+').set(16, 41, '+')
  m.things([[15, 42, 'r'], [40, 41, 'E'], [22, 43, 'H'], [47, 43, 'a'], [53, 41, 's'], [33, 43, 'h']])
  // Mouth 1
  m.set(56, 39, '&').carve(55, 38, 57, 38).things([[55, 38, 'c'], [57, 38, 'c']])
  m.set(50, 45, '&').carve(49, 46, 51, 46).thing(50, 46, 'f')
  // Mouth 2
  m.set(34, 39, '&').carve(33, 38, 35, 38).thing(34, 38, 'f')
  m.set(36, 45, '&').carve(35, 46, 37, 46).things([[35, 46, 'u'], [37, 46, 'u']])
  // Mouth 3
  m.set(24, 45, '&').carve(23, 46, 25, 46).things([[23, 46, 'f'], [25, 46, 'f']])
  m.set(28, 39, '&').carve(27, 38, 29, 38).things([[27, 38, 'c'], [29, 38, 'c']])
  // Secret C: one mouth is brick, not flesh, and a lamp hangs in front of it.
  m.set(43, 45, 'B').set(44, 45, '%').set(45, 45, 'B')
  m.carve(43, 46, 45, 46, '*')
  m.set(44, 44, '+')
  m.things([[44, 46, 'v'], [45, 46, 'e']])
  // Shortcut to the ash field
  m.set(20, 39, '&').carve(20, 37, 20, 38)
  m.carve(59, 39, 61, 39)

  // 8. The Gate: red door -> the arena. Bone pillars for cover, a lava pit in the middle ringed
  //    by torches. Two waves; then the gate to the exit opens.
  m.carve(35, 28, 37, 28)
  m.room(38, 24, 56, 34, 'N')
  m.fill(41, 26, 42, 27, 'N').fill(41, 31, 42, 32, 'N').fill(51, 26, 52, 27, 'N').fill(51, 31, 52, 32, 'N')
  m.fill(46, 28, 48, 30, '~')
  m.things([[45, 27, 'l'], [49, 27, 'l'], [45, 31, 'l'], [49, 31, 'l']])
  m.set(39, 25, '+').set(39, 33, '+').set(55, 29, '+')
  m.things([[54, 25, 'f'], [54, 33, 'f'], [44, 25, 'c'], [44, 33, 'c'], [56, 29, 'c'], [53, 29, 'z']])
  m.things([[56, 24, 'E'], [38, 34, 'H'], [56, 34, 's'], [47, 24, 'h']])
  m.room(45, 36, 51, 37, 'N')
  m.set(48, 35, '&').set(48, 38, 'X').set(46, 36, '+')

  const triggers = [
    {
      id: 'throatBehind', area: [33, 4, 35, 5],
      spawn: [{ ch: 'f', x: 26, y: 5 }, { ch: 'u', x: 24, y: 6 }, { ch: 'u', x: 27, y: 4 }],
    },
    { id: 'launcherClosets', onPickup: 'L', opens: [[51, 3], [51, 8], [44, 10]], wake: [52, 2, 53, 9] },
    {
      id: 'spineBehind', area: [59, 30, 61, 32],
      spawn: [{ ch: 'u', x: 60, y: 22 }, { ch: 'u', x: 59, y: 24 }, { ch: 'f', x: 61, y: 21 }],
    },
    { id: 'mouth1', area: [53, 40, 54, 44], opens: [[56, 39], [50, 45]], wake: [49, 38, 57, 46] },
    { id: 'mouth2', area: [38, 40, 39, 44], opens: [[34, 39], [36, 45]], wake: [33, 38, 37, 46] },
    { id: 'mouth3', area: [26, 40, 27, 44], opens: [[24, 45], [28, 39]], wake: [23, 38, 29, 46] },
    {
      id: 'redKeyAmbush', onPickup: 'r', opens: [[20, 39], [20, 36]],
      spawn: [{ ch: 'z', x: 32, y: 42 }, { ch: 'f', x: 29, y: 41 }, { ch: 'f', x: 29, y: 43 }],
    },
    { id: 'gateLock', area: [40, 24, 56, 34], closes: [[37, 28]], wake: [38, 24, 56, 34], message: 'The Gate seals behind you!' },
    {
      id: 'gateWave2', onClear: 'gateLock', closes: [[36, 28]], message: 'The Gate sends more!',
      spawn: [{ ch: 'z', x: 40, y: 29 }, { ch: 'z', x: 55, y: 27 }, { ch: 'u', x: 39, y: 24 }, { ch: 'u', x: 39, y: 34 }, { ch: 'u', x: 55, y: 32 }],
    },
    { id: 'gateOpen', onClear: 'gateWave2', opens: [[36, 28], [37, 28], [48, 35]], message: 'The Gate is open.' },
  ]

  return {
    meta: { name: 'Threshold', music: 2, ambient: 0.32, floor: 'rock', ceil: 'rock', outdoorFloor: 'rock', angle: 0, par: 480 },
    rows: m.rows(),
    triggers,
    about: [
      'Gatehouse -> ash field under open sky: a giant skeleton (ribs, spine, skull) across the middle, two',
      'cultists, two fiends, two hounds and a lone brute by the torch-flanked red door.',
      'North: the Throat climbs diagonally through flesh; near the top a fiend and two hounds appear behind.',
      'Ossuary: the launcher on an altar between bone columns. Taking it opens both side walls (a brute in',
      'each) and the gate south. Lava lake: a zig-zag bridge under fire from ledges.',
      'The Spine (long flesh corridor): two hounds and a fiend teleport in behind you halfway down.',
      'Hall of Mouths: walking west opens the mouths in pairs (cultists, a fiend, hounds, then a brute).',
      'The red key at the far end: a brute and two fiends teleport in behind you, and a passage opens north',
      'to the ash field (the loop back to the red door).',
      'The Gate: seals behind you. Wave 1 is waiting (brute, two fiends, three cultists); when it is dead,',
      'two brutes and three hounds teleport in and the corridor behind seals again. When they are dead the',
      'gate to the exit opens.',
      'Secrets: a bone patch, lamp-lit, at the bend of the flesh Throat; a lamp-lit island two lava steps',
      'off the bridge; a brick "mouth" with a lamp in front of it in the Hall of Mouths.',
    ],
  }
}
