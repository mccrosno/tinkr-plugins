import { makeMap } from './lib.mjs'

// 3 Garrison (the 0.3 redraw of Outpost): pistol and cultists, then the shotgun against the first fiends, a hound to finish.
export function outpost() {
  const m = makeMap('Garrison', 60, 42, '#')

  // 1. Garage (start). Dim, one lamp, crates in the corners.
  m.room(2, 2, 8, 7, 'M')
  m.set(7, 2, 'M').set(8, 2, 'M').set(8, 3, 'M').set(2, 7, 'M')
  m.set(3, 5, 'P').set(5, 4, '+')
  m.set(9, 5, 'D')
  m.things([[2, 2, 'h']])

  // 2. Service corridor: tight, turns south, lamps lead on.
  m.carve(10, 5, 15, 5).carve(15, 6, 15, 9).tex(9, 4, 16, 10, 'M')
  m.set(12, 5, '+').set(15, 8, '+')
  m.set(15, 10, 'D')

  // 3. Guard post: L-shaped, a counter, a brazier window onto the courtyard.
  m.room(11, 11, 20, 16, 'T')
  m.fill(11, 14, 13, 16, 'T')
  m.fill(17, 14, 18, 14, 'T')
  m.set(16, 12, '+')
  m.set(21, 12, 'D')
  m.set(21, 15, 'l') // window: you see the tower through it, but can't pass
  m.things([[12, 12, 'c'], [19, 16, 'c'], [20, 11, 'a']])

  // 4. Courtyard (open sky). Cut corners, a wooden watchtower ringed by torches.
  m.carve(22, 6, 38, 22, ',')
  m.fill(22, 6, 23, 6, '#').set(22, 7, '#')
  m.fill(35, 6, 38, 6, '#').fill(37, 7, 38, 7, '#').set(38, 8, '#')
  m.set(22, 20, '#').fill(22, 21, 23, 21, '#').fill(22, 22, 24, 22, '#')
  m.fill(29, 12, 31, 14, 'W')
  m.fill(34, 16, 35, 16, 'B').fill(24, 13, 24, 14, 'B') // low brick walls for cover
  m.things([[28, 11, 'l'], [32, 11, 'l'], [28, 15, 'l'], [32, 15, 'l']])
  m.things([[24, 8, 'o'], [25, 8, 'o'], [26, 9, 'c'], [35, 11, 'c'], [34, 19, 'c'], [25, 17, 'c']])
  m.things([[36, 21, 'h']])
  m.set(39, 14, '1') // red door: seen early, opened last
  m.set(26, 23, 'D')
  // Secret A: a brick patch in the stone north wall.
  m.set(26, 5, 'B').set(27, 5, '%').set(28, 5, 'B')
  m.carve(25, 2, 29, 4, '*')
  m.set(27, 3, '+')
  m.things([[26, 2, 'w'], [29, 2, 'w'], [28, 3, 's']])

  // 5. Barracks: wooden, L-shaped, bunks split it into lanes. Dark but for the far lamp.
  m.room(20, 24, 31, 28, 'W')
  m.room(20, 29, 24, 35, 'W')
  m.set(22, 26, 'W').set(25, 26, 'W').set(28, 26, 'W')
  m.set(30, 27, '+')
  m.things([[23, 25, 'c'], [30, 25, 'c'], [21, 33, 'c'], [23, 35, 'c'], [21, 29, 'h']])
  // Secret B: brick in the wooden wall, lit by a lamp in the dark leg.
  m.set(19, 31, 'B').set(19, 32, '%').set(19, 33, 'B')
  m.carve(15, 31, 18, 33, '*')
  m.set(20, 32, '+')
  m.things([[16, 32, 'v'], [17, 31, 'a']])
  m.set(32, 26, 'D')

  // 6. Armory: the shotgun on a lit pedestal between four columns, three guards.
  m.room(33, 24, 41, 31, 'T')
  m.set(36, 26, 'T').set(38, 26, 'T').set(36, 28, 'T').set(38, 28, 'T')
  m.set(37, 25, '+').set(37, 30, '+')
  m.things([[37, 27, 'S'], [40, 25, 'c'], [40, 30, 'c'], [34, 30, 'c'], [34, 25, 'H']])
  // Fiend closets: east, and west behind the door you came in by.
  m.set(42, 27, '&').carve(43, 26, 44, 28).thing(44, 27, 'f')
  m.set(32, 30, '&').carve(30, 30, 31, 31).thing(31, 30, 'f')
  m.set(38, 32, 'D')

  // 7. Warehouse: a long hall with a diagonal west end and crate stacks.
  m.carve(30, 33, 46, 39)
  for (let k = 0; k < 5; k++) m.fill(30, 33 + k, 34 - k, 33 + k, '#')
  m.fill(36, 35, 37, 36, 'M').fill(41, 37, 42, 38, 'M').set(43, 34, 'M')
  m.set(38, 34, '+').set(44, 35, '+')
  m.things([[35, 38, 'o'], [39, 34, 'o'], [44, 37, 'f'], [32, 38, 'f'], [40, 35, 'c'], [45, 38, 'c']])
  m.things([[46, 33, 'h']])
  m.set(47, 36, 'D')

  // 8. Storage: shelving makes an S-bend; the red key glows in the far corner.
  m.room(48, 30, 57, 39, 'B')
  m.fill(51, 32, 51, 36, 'M').fill(54, 34, 54, 38, 'M')
  m.set(55, 32, '+')
  m.things([[56, 31, 'r'], [56, 37, 'c'], [57, 39, 'H']])
  // Shortcut back to the courtyard, opened by the key.
  m.set(52, 29, '&').carve(52, 21, 52, 28).carve(40, 21, 51, 21).set(39, 21, '&')
  m.set(46, 21, '+')
  m.things([[44, 21, 'f']])

  // 9. Comms building, behind the red door.
  m.room(40, 13, 45, 15, 'T')
  m.set(42, 13, '+')
  m.set(46, 14, 'D')
  m.room(47, 6, 57, 18, 'T')
  m.fill(51, 11, 53, 13, 'T')
  m.fill(47, 6, 48, 6, 'T').set(47, 7, 'T').fill(56, 18, 57, 18, 'T').set(57, 17, 'T')
  m.set(48, 14, '+').set(52, 7, '+')
  m.things([[55, 8, 'f'], [49, 17, 'f'], [56, 15, 'c'], [49, 8, 'c'], [44, 15, 's']])
  // Secret C: a metal patch in the entry hall, under its lamp.
  m.set(41, 12, 'M').set(42, 12, '%').set(43, 12, 'M')
  m.carve(40, 8, 44, 11, '*')
  m.things([[41, 9, 'H'], [43, 10, 's']])
  // Exit room and the kennel.
  m.room(46, 2, 55, 4, 'M')
  m.set(52, 5, 'D')
  m.set(45, 3, 'X')
  m.set(47, 3, '+').set(53, 3, '+')
  m.set(56, 3, '&').carve(57, 2, 58, 4).thing(58, 3, 'u')

  const triggers = [
    { id: 'shotgunAmbush', onPickup: 'S', opens: [[42, 27], [32, 30]], wake: [30, 24, 44, 31] },
    {
      id: 'redKeyAmbush', onPickup: 'r', opens: [[52, 29], [39, 21]],
      spawn: [{ ch: 'c', x: 49, y: 34 }, { ch: 'c', x: 48, y: 38 }, { ch: 'f', x: 49, y: 31 }],
      wake: [40, 21, 52, 28],
    },
    { id: 'kennel', area: [46, 2, 55, 4], opens: [[56, 3]], message: 'Something is loose in here!' },
  ]

  return {
    meta: { name: 'Garrison', music: 0, ambient: 0.4, floor: 'tiles', ceil: 'panel', outdoorFloor: 'dirt', angle: 0, par: 240 },
    rows: m.rows(),
    triggers,
    about: [
      'Garage -> service corridor -> guard post (two cultists; a brazier window shows the courtyard).',
      'Courtyard: a wooden watchtower ringed by torches, four cultists, and the red door you can\'t open yet.',
      'Barracks (L-shaped, bunks as lanes) -> armory: the shotgun sits between four lit columns, guarded by',
      'cultists; taking it splits the walls and the first two fiends step out, one behind you.',
      'Warehouse (diagonal end, crates) mixes fiends and cultists -> storage: the red key in the far lit corner.',
      'Taking it teleports two cultists and a fiend in behind you and opens a shortcut north to the courtyard.',
      'Red door -> comms building -> exit room; entering it lets the first hound out of its kennel.',
      'Secrets: a brick patch in the courtyard\'s stone north wall; a lamp-lit brick patch in the dark leg of',
      'the barracks; a metal patch under the lamp in the comms entry hall.',
      'Pistol half: 13 cultists (260 HP) before the shotgun, against 60 bullets (720 damage).',
    ],
  }
}
