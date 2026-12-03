import { makeMap } from './lib.mjs'

// 4 Crucible (the 0.3 redraw of Foundry): hounds (a pack ambush), the chaingun, lava, two keys that open loops, a brute arena.
export function foundry() {
  const m = makeMap('Crucible', 60, 44, 'B')

  // 1. Loading dock (start).
  m.room(2, 18, 8, 24, 'M')
  m.set(8, 18, 'M').set(2, 24, 'M').set(8, 24, 'M')
  m.set(3, 21, 'P').set(5, 19, '+')
  m.set(9, 21, 'D')
  m.carve(10, 21, 12, 21).tex(9, 20, 12, 22, 'M')
  m.things([[7, 23, 's'], [3, 19, 'w'], [4, 19, 'w']])

  // 2. Smelter hall: two lava channels split it into three strips; in the middle a crucible
  //    stands in a ring of lava. The blue door is lit on the north wall.
  m.room(13, 12, 35, 30, 'B')
  m.fill(18, 12, 19, 30, '~').carve(18, 14, 19, 14).carve(18, 28, 19, 28)
  m.fill(30, 12, 31, 30, '~').carve(30, 13, 31, 13).carve(30, 24, 31, 24)
  m.fill(22, 17, 27, 25, '~').fill(23, 18, 26, 24, 'M')
  m.set(15, 17, 'M').set(15, 25, 'M').set(34, 17, 'M').set(34, 25, 'M')
  m.set(15, 21, '+').set(25, 12, '+').set(15, 29, '+').set(33, 22, '+')
  m.set(25, 11, '2')
  m.things([[34, 13, 'c'], [34, 28, 'c'], [21, 13, 'c'], [24, 28, 'f'], [33, 20, 'f']])
  m.things([[14, 13, 'a'], [35, 29, 'h']])
  // Secret A, inside the crucible: its west face is tech panel, not metal. Step over the lava.
  m.carve(24, 19, 25, 23, '*')
  m.set(23, 20, 'T').set(23, 21, '%').set(23, 22, 'T')
  m.set(25, 21, '+')
  m.things([[25, 20, 'a'], [25, 22, 'H']])
  m.set(15, 31, 'D')
  m.set(36, 22, '&') // shortcut from the lava pit, opened by the blue key

  // 3. Pump corridor: long, dim, metal. The hound pack comes from both ends.
  m.carve(15, 32, 16, 36).carve(15, 35, 42, 36).tex(14, 32, 43, 37, 'M')
  m.set(16, 33, '+').set(26, 36, '+').set(40, 36, '+')
  m.set(38, 34, '&').carve(37, 32, 39, 33).thing(38, 33, 'u')
  m.things([[22, 35, 's'], [16, 36, 'h']])
  // Secret B: a brick patch in the metal wall, right under a lamp.
  m.set(25, 37, 'B').set(26, 37, '%').set(27, 37, 'B')
  m.carve(24, 38, 28, 41, '*')
  m.things([[25, 39, 'a'], [27, 40, 'v']])
  m.set(43, 35, 'D')

  // 4. Control room: the chaingun between two console rows. Three closets of cultists.
  m.room(44, 31, 56, 40, 'T')
  m.fill(47, 33, 53, 33, 'T').fill(47, 38, 53, 38, 'T')
  m.set(50, 36, '+').set(45, 35, '+')
  m.things([[50, 35, 'G'], [55, 32, 'f'], [55, 39, 'f'], [46, 39, 'c'], [45, 32, 'a'], [44, 40, 'H']])
  m.set(57, 33, '&').carve(58, 32, 58, 34).things([[58, 32, 'c'], [58, 34, 'c']])
  m.set(57, 38, '&').carve(58, 37, 58, 39).things([[58, 37, 'c'], [58, 39, 'c']])
  m.set(49, 41, '&').carve(48, 42, 50, 42).thing(49, 42, 'c')
  m.set(51, 30, 'D')

  // 5. Lava pit: stepping stones, one burning step apart. The blue key on the far island; the
  //    wall beside it opens onto a passage back to the hall.
  m.tex(41, 19, 57, 30, 'M')
  m.stamp(42, 20, [
    '~~~~~~~~~~~~~~~',
    '~...~~~~~~~~~~~',
    '....~..~~~~~~~~',
    '~...~..~...~~~~',
    '~~~~~~~~...~~~~',
    '~~~~~~~~~~~...~',
    '~~~~~~~~~~~...~',
    '~~~~~~~~~~~~~~~',
    '~~~~~~~~~...~~~',
    '~~~~~~~~~...~~~',
  ])
  m.set(44, 21, '+')
  m.things([[44, 22, 'b'], [54, 25, 'f'], [51, 23, 'c']])
  m.set(41, 22, '&').carve(37, 22, 40, 22).thing(39, 22, 'f')

  // 6. Pattern shop (behind the blue door): wooden, L-shaped, racks of patterns. The yellow key
  //    in the far corner; taking it opens a closet of fiends and lets hounds in behind you.
  m.room(14, 6, 35, 10, 'W')
  m.room(14, 2, 22, 5, 'W')
  m.fill(28, 7, 28, 9, 'W').fill(31, 7, 31, 9, 'W').fill(18, 8, 20, 8, 'W')
  m.set(24, 7, '+').set(16, 3, '+')
  m.things([[15, 3, 'y'], [33, 9, 'c'], [19, 10, 'c'], [33, 7, 'f'], [21, 4, 'c'], [14, 9, 'H'], [29, 6, 'a'], [34, 10, 's']])
  m.set(23, 3, '&').carve(24, 2, 26, 4).things([[24, 3, 'f'], [26, 3, 'f']])
  m.set(36, 8, '3')
  m.carve(37, 8, 39, 8).set(40, 8, '.')
  m.things([[38, 8, 's']])

  // 7. Casting floor: the brute's arena. Seals when you enter; opens when it's empty.
  m.room(41, 2, 57, 14, 'M')
  m.fill(41, 2, 42, 2, 'M').set(41, 3, 'M')
  m.fill(55, 2, 57, 2, 'M').fill(56, 3, 57, 3, 'M').set(57, 4, 'M')
  m.set(41, 14, 'M').fill(56, 13, 57, 13, 'M').fill(55, 14, 57, 14, 'M').set(57, 12, 'M')
  m.fill(45, 4, 46, 5, 'M').fill(45, 11, 46, 12, 'M').fill(51, 7, 52, 9, 'M')
  m.fill(49, 3, 50, 4, '~').fill(48, 12, 50, 13, '~').fill(54, 6, 55, 7, '~')
  m.set(44, 8, '+').set(54, 10, '+')
  m.things([[53, 8, 'z'], [55, 4, 'c'], [56, 12, 'c'], [43, 13, 'h'], [42, 7, 'H']])
  // Exit, south of the arena.
  m.room(45, 16, 54, 18, 'T')
  m.set(50, 15, '&').set(44, 17, 'X').set(47, 17, '+')

  const triggers = [
    {
      id: 'houndPack', area: [30, 35, 32, 36], opens: [[38, 34]],
      spawn: [{ ch: 'u', x: 17, y: 35 }, { ch: 'u', x: 18, y: 36 }, { ch: 'u', x: 20, y: 35 }],
    },
    { id: 'chaingunClosets', onPickup: 'G', opens: [[57, 33], [57, 38], [49, 41]], wake: [44, 31, 58, 42] },
    { id: 'pitShortcut', onPickup: 'b', opens: [[41, 22], [36, 22]], wake: [37, 22, 40, 22] },
    {
      id: 'yellowKeyAmbush', onPickup: 'y', opens: [[23, 3]], wake: [24, 2, 26, 4],
      spawn: [{ ch: 'u', x: 24, y: 9 }, { ch: 'u', x: 27, y: 9 }],
    },
    { id: 'castingLock', area: [43, 2, 57, 14], closes: [[40, 8]], wake: [41, 2, 57, 14], message: 'The doors slam shut behind you!' },
    { id: 'castingClear', onClear: 'castingLock', opens: [[40, 8], [50, 15]], message: 'The casting floor falls quiet. A way out grinds open.' },
  ]

  return {
    meta: { name: 'Crucible', music: 1, ambient: 0.38, floor: 'grate', ceil: 'panel', outdoorFloor: 'dirt', angle: 0, par: 360 },
    rows: m.rows(),
    triggers,
    about: [
      'Dock -> smelter hall: two lava channels with bridges split it into strips around a crucible in a',
      'lava ring (the landmark). The blue door glows on the north wall; the shortcut wall east is shut.',
      'Pump corridor south: halfway along, a closet ahead opens and three hounds teleport in behind you.',
      'Control room: the chaingun between console rows; taking it opens three closets of cultists.',
      'Lava pit (north door): stepping stones one burning step apart to the blue key; taking it opens the',
      'wall beside you onto a passage back into the hall (the loop), with a fiend in it.',
      'Blue door -> pattern shop: the yellow key in the far corner; a fiend closet opens and two hounds',
      'teleport in by the door. Yellow door -> casting floor: seals behind you; a brute and two cultists',
      'among lava pools and pillars. Clearing it reopens the door and the wall to the exit.',
      'Secrets: the crucible\'s west face is tech panel, not metal (one step over lava); a lamp-lit brick',
      'patch in the pump corridor\'s metal wall.',
    ],
  }
}
