// The seven maps of Infernal, and the parser that turns one into grids the game can use.
//
// Legend
//   Walls:  # stone   B brick   M metal   T tech panel   R hell rock   W wood   K flesh   N bone
//   Doors:  D door    1 red-key door   2 blue-key door   3 yellow-key door
//           % secret door (looks like the wall beside it; opens with E)
//           & trap wall (looks like the wall beside it; only a trigger opens it)
//   X       exit switch (a wall you press E on)
//   Floors: . indoor   , outdoor (open sky)   * secret area (counts when you walk in)
//           ~ lava (indoor floor that burns; it glows)
//   Things: P player start   + ceiling lamp   o barrel   l torch (blocks movement, not sight:
//           a torch in a one-cell gap in a wall is a window)
//           Enemies: c cultist   f fiend   u hound   z brute   Q the Warden (boss)
//           Items:   h health vial   H medkit   O blood orb   v armor vest   w armor bonus
//                    a magazine   A ammo box   s shells   e rocket   E box of rockets
//                    S shotgun   G chaingun   L launcher   r red key   b blue key   y yellow key
// A thing stands on the same kind of floor as the nearest floor character to its left.
//
// Triggers (see SPEC-v3.md): coordinates are map cells (x right, y down; rectangles inclusive).
// A spawn's x, y is the cell it appears in; the enemy stands at its center (x + 0.5, y + 0.5).
// An arena lock lists the cells it closes in `closes`; the trigger that ends the fight lists
// them again in `opens` (as well as anything else it opens).
//
// Balance notes per level count enemies against ammo at Normal, with average damage per unit:
// pistol 12, chaingun 9.5, shotgun 59 (every pellet), rocket 100 (40 direct + splash). Ammo
// carries over between levels; "carried in" assumes the previous level was played to the ratio.

export const T = { FLOOR: 0, WALL: 1, DOOR: 2, SECRET: 3, EXIT: 4, TRAP: 5 }

// Indexes into the wall textures built in art.js.
export const WALL_TEX = { '#': 0, B: 1, M: 2, T: 3, R: 4, W: 5, K: 11, N: 12 }
export const DOOR_TEX = 6 // + lock (0 plain, 1 red, 2 blue, 3 yellow)
export const EXIT_TEX = 10
// Floor and ceiling texture indexes.
export const FLOOR_TEX = { tiles: 0, grate: 1, wood: 2, rock: 3, dirt: 4, lava: 5 }
export const CEIL_TEX = { panel: 0, rock: 1, lamp: 2 }

const MAX_W = 64
const MAX_H = 48
const DOOR_LOCK = { D: 0, 1: 1, 2: 2, 3: 3 }
const FLOOR_CH = '.,*~'
const ENEMY_CH = 'cfuzQ'
const ITEM_CH = 'hHaAsSvwrbyGLeEO'
const THING_CH = 'P+ol' + ENEMY_CH + ITEM_CH

export const LEVELS = [
  // 0 Outpost (32 x 24)
  //   The original first map from 0.2: pistol and cultists, the shotgun, the first fiends, a red key.
  //   Enemies: 7 cultists, 3 fiends = 320 HP.
  //   Ammo on the main path: 20 bullets, 16 shells, 0 rockets; in secrets: 0/0/0.
  //   Carried in (estimate): 50/0/0. Damage available 1784 vs 320 HP: ratio 5.58 (5.58 with secrets).
  //   Health on the path: 45 HP, 10 armor; in secrets: 25 HP, 100 armor.
  {
    name: 'Outpost',
    music: 4,
    ambient: 0.5,
    floor: 'tiles',
    ceil: 'panel',
    outdoorFloor: 'dirt',
    angle: 0,
    rows: [
      '################################',
      '#.......######M...+.......+....M',
      '#...+...######M..o.......c.....M',
      '#.a.....D.....D....M...M...M...M',
      '#.P.....######M.........w....c.M',
      '#.......######M..c.............M',
      '#.......######M....M...M...M...M',
      '####D#########Mo.......+....o..M',
      '#...c...######M...........c....M',
      '#.......######Ma.............h.M',
      '#.S.....######MMMMMMMMDMMMMMMMMM',
      '#.....s.#######,,,,,,,,,,,,,,,,#',
      '#.......#######,,f,,,,,,,,,,,,,#',
      '#...h...#######,,,,,,o,,,,,,,,,#',
      '####%##########,,,,,,,,,,c,,,,,#',
      '#**v*H*#......#,,,,,,,,,,,,,,,,#',
      '#******#..f...#,,,,H,,,,,,,,f,,#',
      '#***+**#......#,,,,,,,,,,,,,,,,#',
      '########......#,,,,,,,,,,,,o,,,#',
      '########......1,,,,,c,,,,,,,,,,#',
      '#######X......#,,,,,,,,,,,,,,,,#',
      '########..+...#,s,,,,,,,,,,,,r,#',
      '########......#,,,,,,,,,,,,,,,,#',
      '################################',
    ],
    triggers: [
    ],
  },
  // 1 Foundry (32 x 26)
  //   The original second map from 0.2.
  //   Enemies: 11 cultists, 6 fiends = 580 HP.
  //   Ammo on the main path: 80 bullets, 12 shells, 0 rockets; in secrets: 50/0/0.
  //   Carried in (estimate): 57/13/0. Damage available 3119 vs 580 HP: ratio 5.38 (6.41 with secrets).
  //   Health on the path: 70 HP, 10 armor; in secrets: 0 HP, 100 armor.
  {
    name: 'Foundry',
    music: 5,
    ambient: 0.45,
    floor: 'grate',
    ceil: 'panel',
    outdoorFloor: 'dirt',
    angle: 0,
    rows: [
      'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
      'B..+...B.....+.........+.......B',
      'B......B..c.........o.......c..B',
      'B.P....D......................aB',
      'B...a..B.......f...............B',
      'B......B...h.......c...........B',
      'BBBDBBBBBBBBBBBDBBBBBBBBBBBBBBBB',
      'B......B...+........+...M..+...B',
      'B..c...B................M..f...B',
      'B......B...T....T...T...M......B',
      'B.s....B......c.........M....H.B',
      'B......D.o............c.2...y..B',
      'B....c.B........f.......M......B',
      'B......B.......A........M.a....B',
      'B.h....B...T....T...T...M......B',
      'B......B..w.........o...M......B',
      'B...s..B....+.......+...M......B',
      'BBBBBBBBBBB3BBBBBBBBDBBBBBBBBBBB',
      'B.....+.....+..B,,,,,,,,,R*v**AB',
      'B..c.........f.B,,f,,,,,,R**+**B',
      'B..............B,,,,,,,,,RRR%RRB',
      'B......o.......B,,,,,,o,,,,,c,,B',
      'B...H..........B,,c,,,,,s,,,,,,B',
      'B..........c...B,,,,,,,,,,,f,,,B',
      'B..............B,,,,b,,,,,,,,,,B',
      'BBBBBXBBBBBBBBBBBBBBBBBBBBBBBBBB',
    ],
    triggers: [
    ],
  },
  // 2 Hell Gate (32 x 26)
  //   The original third map from 0.2.
  //   Enemies: 8 cultists, 5 fiends = 460 HP.
  //   Ammo on the main path: 20 bullets, 8 shells, 0 rockets; in secrets: 50/0/0.
  //   Carried in (estimate): 112/20/0. Damage available 3236 vs 460 HP: ratio 7.03 (8.94 with secrets).
  //   Health on the path: 25 HP, 0 armor; in secrets: 25 HP, 100 armor.
  {
    name: 'Hell Gate',
    music: 6,
    ambient: 0.4,
    floor: 'rock',
    ceil: 'rock',
    outdoorFloor: 'rock',
    angle: 90,
    rows: [
      'RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR',
      'R..+...R***RRRRRRRRRRRRRRRRRRRRR',
      'R......R*H*RRRRRRRRRRRRRRRRRRRRR',
      'R.P....%*v*RRRRRRRRRRRRRRRRRRRRR',
      'R..a...R*A*RRRRRRRRRRRRRRRRRRRRR',
      'R......R*+*RRRRRRRRRRRRRRRRRRRRR',
      'RRRDRRRRRRRRRRRRRRRRRRRRRRRRRRRR',
      'R,,,,,,,,,,,,,,,,,,,,,,M..+....R',
      'R,,,c,,,,,,,,,,,,f,,,,,M.......R',
      'R,,,,,,RR,,,,,,,RR,,,,,M.c.....R',
      'R,o,,,,RR,,,c,,,RR,,,o,M.....s.R',
      'R,,,,,,,,,,,,,,,,,,,,,,M....f..R',
      'R,,,f,,,,,,,s,,,,,,,,,,D.......R',
      'R,,,,,,,,,,,,,,,,,,,,,,M...r...R',
      'R,,,,,,RR,,,,,,,RR,,,,,M.......R',
      'R,,,,,,RR,,,f,,,RR,,c,,M.a...c.R',
      'R,,H,,,,,,,,,,,,,,,,o,,M.......R',
      'R,,,,,c,,,,,,,,,,,,,,,,M..+....R',
      'RRRRRRRRRRRRRRR1RRRRRRRRRRRRRRRR',
      'RRRRRRRR...+........+...RRRRRRRR',
      'RRRRRRRR..c..........c..RRRRRRRR',
      'RRRRRRRR....l......l....RRRRRRRR',
      'RRRRRRRR......f.........RRRRRRRR',
      'RRRRRRRR................RRRRRRRR',
      'RRRRRRRR....l......l....RRRRRRRR',
      'RRRRRRRRRRRRRRRXRRRRRRRRRRRRRRRR',
    ],
    triggers: [
    ],
  },
  // 3 Garrison (60 x 42)
  //   Garage -> service corridor -> guard post (two cultists; a brazier window shows the courtyard).
  //   Courtyard: a wooden watchtower ringed by torches, four cultists, and the red door you can't open yet.
  //   Barracks (L-shaped, bunks as lanes) -> armory: the shotgun sits between four lit columns, guarded by
  //   cultists; taking it splits the walls and the first two fiends step out, one behind you.
  //   Warehouse (diagonal end, crates) mixes fiends and cultists -> storage: the red key in the far lit corner.
  //   Taking it teleports two cultists and a fiend in behind you and opens a shortcut north to the courtyard.
  //   Red door -> comms building -> exit room; entering it lets the first hound out of its kennel.
  //   Secrets: a brick patch in the courtyard's stone north wall; a lamp-lit brick patch in the dark leg of
  //   the barracks; a metal patch under the lamp in the comms entry hall.
  //   Pistol half: 13 cultists (260 HP) before the shotgun, against 60 bullets (720 damage).
  //   Enemies: 1 hound, 20 cultists, 8 fiends = 915 HP.
  //   Ammo on the main path: 10 bullets, 12 shells, 0 rockets; in secrets: 10/8/0.
  //   Carried in (estimate): 113/24/0. Damage available 3600 vs 915 HP: ratio 3.93 (5.56 with secrets).
  //   Health on the path: 90 HP, 0 armor; in secrets: 25 HP, 120 armor.
  {
    name: 'Garrison',
    music: 0,
    ambient: 0.4,
    floor: 'tiles',
    ceil: 'panel',
    outdoorFloor: 'dirt',
    angle: 0,
    par: 240,
    rows: [
      '############################################################',
      '#MMMMMMMMM###################################MMMMMMMMMMMM###',
      '#Mh....MMM###############*w**w###############M..........M..#',
      '#M......MM###############**+s*###############X.+.....+..&.u#',
      '#M...+...MMMMMMMM########*****###############M..........M..#',
      '#M.P.....D..+...M#########B%B################MMMMMMMDMMMMTT#',
      '#M.......MMMMMM.M#######,,,,,,,,,,,###########TTT.........T#',
      '#MM......MMMMMM.M######,,,,,,,,,,,,,,#########TT....+.....T#',
      '#MMMMMMMMMMMMMM+M#####,,oo,,,,,,,,,,,,##*****#T..c.....f..T#',
      '#########MMMMMM.M#####,,,,c,,,,,,,,,,,,#*H***#T...........T#',
      '#########MTTTTTDTTTTTT,,,,,,,,,,,,,,,,,#***s*#T...........T#',
      '##########T.........aT,,,,,,l,,,l,,c,,,#*****#T....TTT....T#',
      '##########T.c...+....D,,,,,,,WWW,,,,,,,TTM%MTTT....TTT....T#',
      '##########T..........T,,B,,,,WWW,,,,,,,T..+...T....TTT....T#',
      '##########TTTT...TT..T,,B,,,,WWW,,,,,,,1......D.+.........T#',
      '##########TTTT.......l,,,,,,l,,,l,,,,,,T....s.T.........c.T#',
      '##########TTTT.....c.T,,,,,,,,,,,,BB,,,TTTTTTTT...........T#',
      '##########TTTTTTTTTTTT,,,c,,,,,,,,,,,,,#######T..f.......TT#',
      '######################,,,,,,,,,,,,,,,,,#######T.........TTT#',
      '######################,,,,,,,,,,,,c,,,,#######TTTTTTTTTTTTT#',
      '#######################,,,,,,,,,,,,,,,,#####################',
      '########################,,,,,,,,,,,,h,,&....f.+......#######',
      '#########################,,,,,,,,,,,,,,#############.#######',
      '###################WWWWWWWDWWWWWTTTTTTTTTTT#########.#######',
      '###################W............T.........T#########.#######',
      '###################W...c......c.T.H..+..c.T#########.#######',
      '###################W..W..W..W...D...T.T...T..#######.#######',
      '###################W..........+.T....S....&.f#######.#######',
      '###################W............T...T.T...T..#######.#######',
      '###################W.h...WWWWWWWT.........T####BBBBB&BBBBBB#',
      '###################W.....W####.f&.c..+..c.T####B..........B#',
      '###############**a*B.....W####..T.........T####B........r.B#',
      '###############*v**%+....W######TTTTTTDTTTT####B...M...+..B#',
      '###############****B.c...W#########...........hB...M......B#',
      '###################W.....W########....+o...M...B...M..M...B#',
      '###################W...c.W#######...MM..c...+..B...M..M...B#',
      '###################WWWWWWW######....MM.........D...M..M...B#',
      '###############################..........MM.f..B......M.c.B#',
      '##############################..f..o.....MM..c.B......M...B#',
      '##############################.................B.........HB#',
      '###############################################BBBBBBBBBBBB#',
      '############################################################',
    ],
    triggers: [
      { id: 'shotgunAmbush', onPickup: 'S', opens: [[42, 27], [32, 30]], wake: [30, 24, 44, 31] },
      {
        id: 'redKeyAmbush',
        onPickup: 'r',
        opens: [[52, 29], [39, 21]],
        spawn: [{ ch: 'c', x: 49, y: 34 }, { ch: 'c', x: 48, y: 38 }, { ch: 'f', x: 49, y: 31 }],
        wake: [40, 21, 52, 28],
      },
      { id: 'kennel', area: [46, 2, 55, 4], opens: [[56, 3]], message: 'Something is loose in here!' },
    ],
  },
  // 4 Crucible (60 x 44)
  //   Dock -> smelter hall: two lava channels with bridges split it into strips around a crucible in a
  //   lava ring (the landmark). The blue door glows on the north wall; the shortcut wall east is shut.
  //   Pump corridor south: halfway along, a closet ahead opens and three hounds teleport in behind you.
  //   Control room: the chaingun between console rows; taking it opens three closets of cultists.
  //   Lava pit (north door): stepping stones one burning step apart to the blue key; taking it opens the
  //   wall beside you onto a passage back into the hall (the loop), with a fiend in it.
  //   Blue door -> pattern shop: the yellow key in the far corner; a fiend closet opens and two hounds
  //   teleport in by the door. Yellow door -> casting floor: seals behind you; a brute and two cultists
  //   among lava pools and pillars. Clearing it reopens the door and the wall to the exit.
  //   Secrets: the crucible's west face is tech panel, not metal (one step over lava); a lamp-lit brick
  //   patch in the pump corridor's metal wall.
  //   Enemies: 9 fiends, 15 cultists, 1 brute, 6 hounds = 1270 HP.
  //   Ammo on the main path: 50 bullets, 16 shells, 0 rockets; in secrets: 20/0/0.
  //   Carried in (estimate): 92/27/0. Damage available 3886 vs 1270 HP: ratio 3.06 (3.82 with secrets).
  //   Health on the path: 105 HP, 20 armor; in secrets: 25 HP, 100 armor.
  {
    name: 'Crucible',
    music: 1,
    ambient: 0.38,
    floor: 'grate',
    ceil: 'panel',
    outdoorFloor: 'dirt',
    angle: 0,
    par: 360,
    rows: [
      'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
      'BBBBBBBBBBBBBWWWWWWWWWWWBBBBBBBBBBBBBBBBMMMMMMMMMMMMMMMMMMMB',
      'BBBBBBBBBBBBBW.........W...BBBBBBBBBBBBBMMM............MMMMB',
      'BBBBBBBBBBBBBW.y+......&f.fBBBBBBBBBBBBBMM.......~~.....MMMB',
      'BBBBBBBBBBBBBW.......c.W...BBBBBBBBBBBBBM....MM..~~....c.MMB',
      'BBBBBBBBBBBBBW.........WWWWWWWWWWWWWWBBBM....MM...........MB',
      'BBBBBBBBBBBBBW...............a......WBBBM.............~~..MB',
      'BBBBBBBBBBBBBW..........+...W..W.f..WBBBM.H........MM.~~..MB',
      'BBBBBBBBBBBBBW....WWW.......W..W....3.s.....+......MMz....MB',
      'BBBBBBBBBBBBBWH.............W..W.c..WBBBM..........MM.....MB',
      'BBBBBBBBBBBBBW.....c..............s.WBBBM.............+...MB',
      'BBBBBBBBBBBBBWWWWWWWWWWWW2WWWWWWWWWWWBBBM....MM...........MB',
      'BBBBBBBBBBBBB.....~~.....+....~~....BBBBM....MM.~~~.....cMMB',
      'BBBBBBBBBBBBB.a...~~.c............c.BBBBM..h....~~~.....MMMB',
      'BBBBBBBBBBBBB.................~~....BBBBMM.............MMMMB',
      'BBBBBBBBBBBBB.....~~..........~~....BBBBMMMMTTTTTT&TTTTTMMMB',
      'BBBBBBBBBBBBB.....~~..........~~....BBBBBBBBT..........TBBBB',
      'BMMMMMMMMMBBB..M..~~..~~~~~~..~~..M.BBBBBBBBX..+.......TBBBB',
      'BM......MMBBB.....~~..~MMMM~..~~....BBBBBBBBT..........TBBBB',
      'BM.ww+...MBBB.....~~..~M**M~..~~....BBBBBMMMTTTTTTTTTTTTMMBB',
      'BM.......MMMB.....~~..~T*aM~..~~.f..BBBBBM~~~~~~~~~~~~~~~MBB',
      'BM.P.....D.....+..~~..~%*+M~..~~....BBBBBM~.+.~~~~~~~~~~~MBB',
      'BM.......MMMB.....~~..~T*HM~..~~.+..&..f.&..b.~..~~~~~~~~MBB',
      'BM.....s.MBBB.....~~..~M**M~..~~....BBBBBM~...~..~.c.~~~~MBB',
      'BMM.....MMBBB.....~~..~MMMM~........BBBBBM~~~~~~~~...~~~~MBB',
      'BMMMMMMMMMBBB..M..~~..~~~~~~..~~..M.BBBBBM~~~~~~~~~~~.f.~MBB',
      'BBBBBBBBBBBBB.....~~..........~~....BBBBBM~~~~~~~~~~~...~MBB',
      'BBBBBBBBBBBBB.....~~..........~~....BBBBBM~~~~~~~~~~~~~~~MBB',
      'BBBBBBBBBBBBB...........f.....~~..c.BBBBBM~~~~~~~~~...~~~MBB',
      'BBBBBBBBBBBBB..+..~~..........~~...hBBBBBM~~~~~~~~~...~~~MBB',
      'BBBBBBBBBBBBB.....~~..........~~....BBBBBMMMMMMMMMMDMMMMMMBB',
      'BBBBBBBBBBBBBBBDBBBBBBBBBBBBBBBBBBBBBBBBBBBT.............TBB',
      'BBBBBBBBBBBBBBM..MMMMMMMMMMMMMMMMMMMM...MMMT.a.........f.TcB',
      'BBBBBBBBBBBBBBM.+MMMMMMMMMMMMMMMMMMMM.u.MMMT...TTTTTTT...&.B',
      'BBBBBBBBBBBBBBM..MMMMMMMMMMMMMMMMMMMMM&MMMMT.............TcB',
      'BBBBBBBBBBBBBBM.......s....................D.+....G......TBB',
      'BBBBBBBBBBBBBBM.h.........+.............+..T......+......TBB',
      'BBBBBBBBBBBBBBMMMMMMMMMMMB%BMMMMMMMMMMMMMMMT.............TcB',
      'BBBBBBBBBBBBBBBBBBBBBBBB*****BBBBBBBBBBBBBBT...TTTTTTT...&.B',
      'BBBBBBBBBBBBBBBBBBBBBBBB*a***BBBBBBBBBBBBBBT..c........f.TcB',
      'BBBBBBBBBBBBBBBBBBBBBBBB***v*BBBBBBBBBBBBBBTH............TBB',
      'BBBBBBBBBBBBBBBBBBBBBBBB*****BBBBBBBBBBBBBBTTTTTT&TTTTTTTTBB',
      'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.c.BBBBBBBBB',
      'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
    ],
    triggers: [
      {
        id: 'houndPack',
        area: [30, 35, 32, 36],
        opens: [[38, 34]],
        spawn: [{ ch: 'u', x: 17, y: 35 }, { ch: 'u', x: 18, y: 36 }, { ch: 'u', x: 20, y: 35 }],
      },
      { id: 'chaingunClosets', onPickup: 'G', opens: [[57, 33], [57, 38], [49, 41]], wake: [44, 31, 58, 42] },
      { id: 'pitShortcut', onPickup: 'b', opens: [[41, 22], [36, 22]], wake: [37, 22, 40, 22] },
      {
        id: 'yellowKeyAmbush',
        onPickup: 'y',
        opens: [[23, 3]],
        spawn: [{ ch: 'u', x: 24, y: 9 }, { ch: 'u', x: 27, y: 9 }],
        wake: [24, 2, 26, 4],
      },
      {
        id: 'castingLock',
        area: [43, 2, 57, 14],
        closes: [[40, 8]],
        wake: [41, 2, 57, 14],
        message: 'The doors slam shut behind you!',
      },
      {
        id: 'castingClear',
        onClear: 'castingLock',
        opens: [[40, 8], [50, 15]],
        message: 'The casting floor falls quiet. A way out grinds open.',
      },
    ],
  },
  // 5 Threshold (64 x 48)
  //   Gatehouse -> ash field under open sky: a giant skeleton (ribs, spine, skull) across the middle, two
  //   cultists, two fiends, two hounds and a lone brute by the torch-flanked red door.
  //   North: the Throat climbs diagonally through flesh; near the top a fiend and two hounds appear behind.
  //   Ossuary: the launcher on an altar between bone columns. Taking it opens both side walls (a brute in
  //   each) and the gate south. Lava lake: a zig-zag bridge under fire from ledges.
  //   The Spine (long flesh corridor): two hounds and a fiend teleport in behind you halfway down.
  //   Hall of Mouths: walking west opens the mouths in pairs (cultists, a fiend, hounds, then a brute).
  //   The red key at the far end: a brute and two fiends teleport in behind you, and a passage opens north
  //   to the ash field (the loop back to the red door).
  //   The Gate: seals behind you. Wave 1 is waiting (brute, two fiends, three cultists); when it is dead,
  //   two brutes and three hounds teleport in and the corridor behind seals again. When they are dead the
  //   gate to the exit opens.
  //   Secrets: a bone patch, lamp-lit, at the bend of the flesh Throat; a lamp-lit island two lava steps
  //   off the bridge; a brick "mouth" with a lamp in front of it in the Hall of Mouths.
  //   Enemies: 16 cultists, 7 brutes, 15 fiends, 11 hounds = 3145 HP.
  //   Ammo on the main path: 70 bullets, 16 shells, 23 rockets; in secrets: 10/0/3.
  //   Carried in (estimate): 96/29/0. Damage available 6532 vs 3145 HP: ratio 2.08 (2.37 with secrets).
  //   Health on the path: 165 HP, 20 armor; in secrets: 20 HP, 100 armor.
  {
    name: 'Threshold',
    music: 2,
    ambient: 0.32,
    floor: 'rock',
    ceil: 'rock',
    outdoorFloor: 'rock',
    angle: 0,
    par: 480,
    rows: [
      'RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRNNNNNNNNNNNNNNNRRRRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRRKKKKKKKKKKKKKKKKKKN.Hww.......c.N..RRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRRKKKKKKKKKKKKKKKKKKN.............&.zRRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRRKKKKKKK....+......D....N.+.N....N..RRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRRKKKKKK.........c..N.............NRRRRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRRKKKKK.+.NKKKKKKKKKN..e...L...E..NRRRRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRRKKKK...%****KKKKKKN.............N..RRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRRKKK...KN*ee*KKKKKKN....N.+.N....&.zRRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRRKK...KKK*h**KKKKKKN.f.........c.N..RRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRRKK..KKKKKKKKKKKKKKRRRRRRR&RRRRRRRRRRRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRRRRRDRRRRRRRRRRRRRRR...~~~.~~~~~~~~....cKKKKKR',
      'RRRRRRRRRRRRRRR,,,,,,,,,,,,,,,RRRRRRRR...~~~.~~~~~~~~..c..K...KR',
      'RRRRRRRRRRRRRRR,,,,,,,,,,,,,,,,,RRRRRR.f.~~~.~~~~~~~~.....K...KR',
      'RRRRRRRRRRRRR,,,c,,,,,,,,,,o,,,,RRRRRR...~~~...+...~~~~~~~K.c.KR',
      'RRRRRRRRRRRRR,,,,,,,,,,,,,,,c,,,,,RRRR...~~~~~~~~~.~~~~~~~K...KR',
      'RRRRRRRRRRR,,,,,,,,,,,,,,,,,,,,,,,RRRR~~~~~~~~~~~~.~~~~~~~K..HKR',
      'RRRRRRRRRRR,,,,,,,,,,,,N,N,,,,,,,,RRRR~~~~~~~~~~~~.~~~~~~~K...KR',
      'RRRRRRRRRRR,,,,,,,,,,N,,,,,N,,,,,,RRRR~~...~~~~~~~.......HD...KR',
      'RRRRRRRRRRR,,,,,,,,N,,,,,,,,,N,,,,RRRR~~.c.~~~~~~~~~~~~~~~K...KR',
      'RBBBBBBBBBB,,,,,,,,,,,,,,,,,,,,,s,RRRR~~...~~~~~~~~~~~~~~~K.+.KR',
      'RBB.......B,,,,,,,,,,,,,,,,,,,,,,,RRRR~~...~~~~~~~~~~*ah+~K...KR',
      'RB....+...B,a,,,,,,,,,,,,,,,,NN,,,RRRRRRRRRRRRRRRRRRRRRRRRK...KR',
      'RB........B,,,,,,,,,N,N,NfN,,NN,,,RRRNNNNNNNNNNNNNNNNNNNNNK...KR',
      'RB.P......D,,,,,,,,,,,,,,,,,,NN,,,RRRN.........h........ENK...KR',
      'RB........B,,,,,,,,,,,,,,,,,,,,,,,RRRN.+....c.........f..NK...KR',
      'RB......h.B,,,,,,,,,,,,,,,,,,,,z,,RRRN...NN........NN....NKs..KR',
      'RBB......BB,,,,,,,,N,,,,,,,,,N,,,lRRRN...NN..l...l.NN....NK...KR',
      'RBBBBBBBBBB,,,,,,,,,,N,,,,,N,,,,,,1...........~~~........NK...KR',
      'RRRRRRRRRRR,,,,,oo,,,,,N,N,,,,,,,lRRRN........~~~....z.+cNK...KR',
      'RRRRRRRRRRR,,,,,,,,,,,,,,,,,,,,,,,RRRN........~~~........NK..EKR',
      'RRRRRRRRRRRR,,,u,,,,,,,,,,,,,,,,RRRRRN...NN..l...l.NN....NK...KR',
      'RRRRRRRRRRRR,,,,,,,,,,,,,,f,,,,,RRRRRN...NN........NN....NK...KR',
      'RRRRRRRRRRRRRR,,,,,,,,,,,,,u,,,RRRRRRN.+....c.........f..NK.+.KR',
      'RRRRRRRRRRRRRR,,,,h,,,,,,,,,,,,RRRRRRNH.................sNK...KR',
      'RRRRRRRRRRRRRR,,,,,,,,,,,,,,,,,RRRRRRNNNNNNNNNNN&NNNNNNNNNKA..KR',
      'RRRRRRRRRRRRRRRRRRRR&RRRRRRRRRRRRRRRRRRRRRRRN.+.....NRRRRRK...KR',
      'RRRRRRRRRRRRRRRRRRRR.RRRRRRRRRRRRRRRRRRRRRRRN.......NRRRRRK..fKR',
      'RRRRRRRRRRRRRRRRRRRR.RRRRRRc.cRRR.f.RRRRRRRRNNNNXNNNNRRc.cK...KR',
      'RRRRRRRRRRRRRKKKNKKK&KKKNKKK&KKKNK&KNKKKNKKKNKKKNKKKNKKK&KK...KR',
      'RRRRRRRRRRRRRK................................................KR',
      'RRRRRRRRRRRRRK..+.......................E............s........KR',
      'RRRRRRRRRRRRRK.r..............+...........................+...KR',
      'RRRRRRRRRRRRRK........H..........h.............a..............KR',
      'RRRRRRRRRRRRRK..............................+.................KR',
      'RRRRRRRRRRRRRKKKNKKKNKKK&KKKNKKKNKKK&KKKNKKB%BKKNK&KNKKKNKKKNKKR',
      'RRRRRRRRRRRRRRRRRRRRRRRf.fRRRRRRRRRu.uRRRRR*veRRR.f.RRRRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR',
    ],
    triggers: [
      {
        id: 'throatBehind',
        area: [33, 4, 35, 5],
        spawn: [{ ch: 'f', x: 26, y: 5 }, { ch: 'u', x: 24, y: 6 }, { ch: 'u', x: 27, y: 4 }],
      },
      { id: 'launcherClosets', onPickup: 'L', opens: [[51, 3], [51, 8], [44, 10]], wake: [52, 2, 53, 9] },
      {
        id: 'spineBehind',
        area: [59, 30, 61, 32],
        spawn: [{ ch: 'u', x: 60, y: 22 }, { ch: 'u', x: 59, y: 24 }, { ch: 'f', x: 61, y: 21 }],
      },
      { id: 'mouth1', area: [53, 40, 54, 44], opens: [[56, 39], [50, 45]], wake: [49, 38, 57, 46] },
      { id: 'mouth2', area: [38, 40, 39, 44], opens: [[34, 39], [36, 45]], wake: [33, 38, 37, 46] },
      { id: 'mouth3', area: [26, 40, 27, 44], opens: [[24, 45], [28, 39]], wake: [23, 38, 29, 46] },
      {
        id: 'redKeyAmbush',
        onPickup: 'r',
        opens: [[20, 39], [20, 36]],
        spawn: [{ ch: 'z', x: 32, y: 42 }, { ch: 'f', x: 29, y: 41 }, { ch: 'f', x: 29, y: 43 }],
      },
      {
        id: 'gateLock',
        area: [40, 24, 56, 34],
        closes: [[37, 28]],
        wake: [38, 24, 56, 34],
        message: 'The Gate seals behind you!',
      },
      {
        id: 'gateWave2',
        onClear: 'gateLock',
        closes: [[36, 28]],
        spawn: [{ ch: 'z', x: 40, y: 29 }, { ch: 'z', x: 55, y: 27 }, { ch: 'u', x: 39, y: 24 }, { ch: 'u', x: 39, y: 34 }, { ch: 'u', x: 55, y: 32 }],
        message: 'The Gate sends more!',
      },
      {
        id: 'gateOpen',
        onClear: 'gateWave2',
        opens: [[36, 28], [37, 28], [48, 35]],
        message: 'The Gate is open.',
      },
    ],
  },
  // 6 The Maw (48 x 36)
  //   Flesh pocket -> a tunnel north and then diagonally north-east (a cultist and a fiend).
  //   The Gullet: a blood orb on a dais ringed by torches, two boxes of rockets, a vest, shells and
  //   bullets, guarded by two fiends, a hound and a cultist.
  //   The arena (25 x 24): stepping in seals the way back, switches to the Warden's music and wakes him
  //   and two fiends. Four bone pillars, a rock block in the middle and six lava pools; rockets and
  //   health around the edges. Killing the Warden opens the exit niche on the north wall.
  //   Secrets: bone ribs in the tunnel wall under a lamp; a rock patch, lit, in the Gullet's bone wall;
  //   a lit nook in the arena's west wall with rockets for the fight.
  //   Enemies: 5 fiends, 2 cultists, 1 hound, 1 boss = 2585 HP (includes 6 summoned hounds).
  //   Ammo on the main path: 60 bullets, 12 shells, 14 rockets; in secrets: 0/0/6.
  //   Carried in (estimate): 86/23/12. Damage available 6052 vs 2585 HP: ratio 2.34 (2.94 with secrets).
  //   Health on the path: 155 HP, 100 armor; in secrets: 35 HP, 20 armor.
  {
    name: 'The Maw',
    music: 2,
    ambient: 0.3,
    floor: 'rock',
    ceil: 'rock',
    outdoorFloor: 'rock',
    angle: 270,
    par: 300,
    rows: [
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKK*ww**KKKKKKKKKKKKKKKNNNXNNNKKKKKKKKKKK',
      'KKKKKKKKKK***H*KKKKKKKKKKKKKKKN.....NKKKKKKKKKKK',
      'KKKKKNNNNNNR%RNNNNKKKKKKKKKKKKN..+..NKKKKKKKKKKK',
      'KKKKKNNN....+....NKKKKKKKKKKKKN.....NKKKKKKKKKKK',
      'KKKKKNN....+..fv.NKKRRRRRRRRRRNNN&NNNRRRRRRRRRRK',
      'KKKKKN..c.......ENKKRRR.....................RRRK',
      'KKKKKN....l.l....NKKRR.......~~....h.........RRK',
      'KKKKKN.....O.....RRRR...+....~~...........+...RK',
      'KKKKKN.E..l.l..u..+...........................RK',
      'KKKKKN...........RRRR....NN............NN..f..RK',
      'KKKKKN.f...+..A.NNKKR....NN............NN.....RK',
      'KKKKKN..ss.....NNNKKR.e..........+..~~......e.RK',
      'KKKKKNNNNN..NNNNNNKKR.......H.......~~........RK',
      'KKKKKKKKKK..KKKKKKKKR.........................RK',
      'KKKKKKKKKK..KKKKKKKKR...........KRR.......~~..RK',
      'KKKKKKKKKK..KKKKKKKKR...........RRR.......~~..RK',
      'KKKKKKKKKf.KKKKKKKKKR..~........RRR.......~~..RK',
      'KKKKKKKK.+KKKKKKKKKKR..~........RRR......Q....RK',
      'KKKKKKK..KKKKKKKKKKKR...........RRK...........RK',
      'KKKKKK..KKKKKKKKKKKKR.......~~................RK',
      'KKKKK..KKKKKKKKKKKKKR.......~~................RK',
      'KKKK..KKKKKKKKKKKK**N............+..........e.RK',
      'K*hN.cKKKKKKKKKKKK*E%+...NN..........s.NN.....RK',
      'K*e%+.KKKKKKKKKKKK**N.e..NN............NN..f..RK',
      'K**N..KKKKKKKKKKKKKKR.........a...............RK',
      'KKKK.hKKKKKKKKKKKKKKR.........................RK',
      'KRRR..RRRKKKKKKKKKKKR...+...........~~....+...RK',
      'KRR.....RKKKKKKKKKKKRR.........h....~~.......RRK',
      'KR...+..RKKKKKKKKKKKRRR.....................RRRK',
      'KR......RKKKKKKKKKKKRRRRRRRRRRRRRRRRRRRRRRRRRRRK',
      'KR..P...RKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KR......RKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KR.....RRKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KRRRRRRRRKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
    ],
    triggers: [
      {
        id: 'wardenWakes',
        area: [22, 6, 45, 29],
        closes: [[20, 9]],
        wake: [21, 6, 45, 29],
        message: 'The Warden wakes.',
        music: 3,
      },
      {
        id: 'wardenDead',
        onKill: 'Q',
        opens: [[33, 5], [20, 9]],
        message: 'The Warden is dead. The Maw opens.',
      },
    ],
  },
]

/**
 * Turns a level definition into flat grids (index = y * mw + x).
 * Throws on a malformed map or trigger, so a mistake shows up as a load error instead of odd play.
 */
export function parseLevel(def) {
  const rows = def.rows
  const mh = rows.length
  const mw = rows[0].length
  if (mw > MAX_W || mh > MAX_H) throw new Error(`${def.name}: map is ${mw}x${mh}, the largest allowed is ${MAX_W}x${MAX_H}`)
  rows.forEach((row, y) => {
    if (row.length !== mw) throw new Error(`${def.name}: row ${y} is ${row.length} wide, expected ${mw}`)
  })
  const n = mw * mh
  const tile = new Uint8Array(n)
  const tex = new Uint8Array(n)
  const lock = new Uint8Array(n)
  const outdoor = new Uint8Array(n)
  const secretFloor = new Uint8Array(n)
  const hazard = new Uint8Array(n)
  const lamps = []
  const things = []
  let start = null

  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const ch = rows[y][x]
      const i = y * mw + x
      const edge = x === 0 || y === 0 || x === mw - 1 || y === mh - 1
      if (ch in WALL_TEX) {
        tile[i] = T.WALL
        tex[i] = WALL_TEX[ch]
        continue
      }
      if (ch === 'X') {
        tile[i] = T.EXIT
        tex[i] = EXIT_TEX
        continue
      }
      if (edge) throw new Error(`${def.name}: "${ch}" at ${x},${y} is on the edge, which must be wall`)
      if (ch in DOOR_LOCK) {
        tile[i] = T.DOOR
        lock[i] = DOOR_LOCK[ch]
        tex[i] = DOOR_TEX + lock[i]
        continue
      }
      if (ch === '%') {
        tile[i] = T.SECRET
        continue
      }
      if (ch === '&') {
        tile[i] = T.TRAP
        continue
      }
      let floorCh = ch
      if (THING_CH.includes(ch)) {
        let k = x - 1
        while (k >= 0 && THING_CH.includes(rows[y][k])) k--
        floorCh = k >= 0 && FLOOR_CH.includes(rows[y][k]) ? rows[y][k] : '.'
        if (ch === 'P') start = { x: x + 0.5, y: y + 0.5 }
        else if (ch === '+') lamps.push({ x, y })
        else things.push({ ch, x: x + 0.5, y: y + 0.5 })
      } else if (!FLOOR_CH.includes(ch)) {
        throw new Error(`${def.name}: unknown map character "${ch}" at ${x},${y}`)
      }
      tile[i] = T.FLOOR
      outdoor[i] = floorCh === ',' ? 1 : 0
      secretFloor[i] = floorCh === '*' ? 1 : 0
      hazard[i] = floorCh === '~' ? 1 : 0
    }
  }
  if (!start) throw new Error(`${def.name}: no player start (P)`)

  // Secret doors and trap walls wear the texture of a wall beside them. A run of them
  // (a wide trap) takes it from a neighbour that already has one.
  const disguised = []
  for (let i = 0; i < n; i++) if (tile[i] === T.SECRET || tile[i] === T.TRAP) disguised.push(i)
  disguiseAs(disguised, (j) => tile[j] === T.WALL)

  const triggers = parseTriggers(def, mw, mh, tile, things)

  // A floor cell that an arena trigger closes wears the texture of the wall beside it, ready
  // for when it becomes a closed trap.
  const closing = []
  for (const tr of triggers) for (const [x, y] of tr.closes) closing.push(y * mw + x)
  disguiseAs(closing, (j) => tile[j] === T.WALL)

  // Each connected patch of secret floor is one secret.
  const secretId = new Int16Array(n).fill(-1)
  let secretsTotal = 0
  for (let i = 0; i < n; i++) {
    if (!secretFloor[i] || secretId[i] >= 0) continue
    const stack = [i]
    secretId[i] = secretsTotal
    while (stack.length) {
      const c = stack.pop()
      const cx = c % mw
      for (const j of [cx > 0 ? c - 1 : -1, cx < mw - 1 ? c + 1 : -1, c - mw, c + mw]) {
        if (j >= 0 && j < n && secretFloor[j] && secretId[j] < 0) {
          secretId[j] = secretsTotal
          stack.push(j)
        }
      }
    }
    secretsTotal++
  }

  return { mw, mh, tile, tex, lock, outdoor, secretId, secretsTotal, lamps, things, start, hazard, triggers }

  // Gives each cell in `cells` the texture of a neighbour that `isWall`, or of a neighbour in
  // `cells` that already got one, repeating until nothing changes. Stone if nothing is found.
  function disguiseAs(cells, isWall) {
    const done = new Set()
    let pending = cells.slice()
    while (pending.length) {
      const left = []
      for (const i of pending) {
        const x = i % mw
        const y = (i / mw) | 0
        const beside = [x > 0 ? i - 1 : -1, x < mw - 1 ? i + 1 : -1, y > 0 ? i - mw : -1, y < mh - 1 ? i + mw : -1]
        const near = beside.find((j) => j >= 0 && (isWall(j) || done.has(j)))
        if (near === undefined) left.push(i)
        else {
          tex[i] = tex[near]
          done.add(i)
        }
      }
      if (left.length === pending.length) {
        for (const i of left) tex[i] = 0
        break
      }
      pending = left
    }
  }
}

const CONDITIONS = ['area', 'onPickup', 'onClear', 'onKill']
const EFFECTS = ['opens', 'closes', 'spawn', 'wake', 'message', 'music']

// Checks a level's triggers and returns copies with rectangles ordered (x0 <= x1, y0 <= y1)
// and every effect list present (empty when unused). Throws with the trigger's id on a mistake.
function parseTriggers(def, mw, mh, tile, things) {
  const list = def.triggers ?? []
  if (!Array.isArray(list)) throw new Error(`${def.name}: triggers must be an array`)
  const ids = new Set()
  for (const tr of list) {
    if (!tr || typeof tr.id !== 'string' || !tr.id) throw new Error(`${def.name}: every trigger needs a string id`)
    if (ids.has(tr.id)) throw new Error(`${def.name}: two triggers are called "${tr.id}"`)
    ids.add(tr.id)
  }
  const placed = new Set(things.map((t) => t.ch))
  const spawned = new Set()
  for (const tr of list) for (const s of tr.spawn ?? []) spawned.add(s && s.ch)
  const closable = new Set()
  for (const tr of list) {
    for (const c of tr.closes ?? []) if (Array.isArray(c)) closable.add(`${c[0]},${c[1]}`)
  }

  return list.map((tr) => {
    const where = `${def.name}: trigger "${tr.id}"`
    for (const k of Object.keys(tr)) {
      if (k !== 'id' && !CONDITIONS.includes(k) && !EFFECTS.includes(k)) throw new Error(`${where} has an unknown field "${k}"`)
    }
    const conds = CONDITIONS.filter((k) => tr[k] !== undefined)
    if (conds.length !== 1) {
      throw new Error(`${where} needs exactly one condition (${CONDITIONS.join(', ')}), it has ${conds.length ? conds.join(' and ') : 'none'}`)
    }
    const cell = (c, what) => {
      if (!Array.isArray(c) || c.length !== 2 || !Number.isInteger(c[0]) || !Number.isInteger(c[1])) {
        throw new Error(`${where}: ${what} cell ${JSON.stringify(c)} must be [x, y] with whole numbers`)
      }
      const [x, y] = c
      if (x < 0 || y < 0 || x >= mw || y >= mh) throw new Error(`${where}: ${what} cell ${x},${y} is outside the ${mw}x${mh} map`)
      return [x, y]
    }
    const rect = (r, what) => {
      if (!Array.isArray(r) || r.length !== 4) throw new Error(`${where}: ${what} must be [x0, y0, x1, y1]`)
      const [x0, y0] = cell([r[0], r[1]], what)
      const [x1, y1] = cell([r[2], r[3]], what)
      return [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)]
    }
    const out = { id: tr.id }
    if (tr.area !== undefined) out.area = rect(tr.area, 'area')
    if (tr.onPickup !== undefined) {
      if (typeof tr.onPickup !== 'string' || !ITEM_CH.includes(tr.onPickup) || tr.onPickup.length !== 1) {
        throw new Error(`${where}: onPickup "${tr.onPickup}" is not an item character (${ITEM_CH})`)
      }
      if (!placed.has(tr.onPickup)) throw new Error(`${where}: onPickup "${tr.onPickup}" is not on the map`)
      out.onPickup = tr.onPickup
    }
    if (tr.onClear !== undefined) {
      const other = list.find((o) => o.id === tr.onClear)
      if (!other) throw new Error(`${where}: onClear names "${tr.onClear}", which is not a trigger in this level`)
      if (other === tr) throw new Error(`${where}: onClear can't name itself`)
      if (!other.spawn?.length && !other.wake) throw new Error(`${where}: onClear names "${tr.onClear}", which spawns and wakes nothing`)
      out.onClear = tr.onClear
    }
    if (tr.onKill !== undefined) {
      if (typeof tr.onKill !== 'string' || tr.onKill.length !== 1 || !ENEMY_CH.includes(tr.onKill)) {
        throw new Error(`${where}: onKill "${tr.onKill}" is not an enemy character (${ENEMY_CH})`)
      }
      if (!placed.has(tr.onKill) && !spawned.has(tr.onKill)) throw new Error(`${where}: onKill "${tr.onKill}": no such enemy in this level`)
      out.onKill = tr.onKill
    }

    const cells = (v, what) => {
      if (v === undefined) return []
      if (!Array.isArray(v)) throw new Error(`${where}: ${what} must be a list of [x, y] cells`)
      return v.map((c) => cell(c, what))
    }
    out.opens = cells(tr.opens, 'opens').map(([x, y]) => {
      const t = tile[y * mw + x]
      if (t !== T.TRAP && t !== T.DOOR && t !== T.SECRET && !closable.has(`${x},${y}`)) {
        throw new Error(`${where}: opens ${x},${y}, which is not a trap, door or secret door (or a cell some trigger closes)`)
      }
      return [x, y]
    })
    out.closes = cells(tr.closes, 'closes').map(([x, y]) => {
      if (tile[y * mw + x] !== T.FLOOR) throw new Error(`${where}: closes ${x},${y}, which is not floor`)
      return [x, y]
    })
    if (tr.spawn !== undefined && !Array.isArray(tr.spawn)) throw new Error(`${where}: spawn must be a list`)
    out.spawn = (tr.spawn ?? []).map((s) => {
      if (!s || typeof s.ch !== 'string' || s.ch.length !== 1 || !ENEMY_CH.includes(s.ch)) {
        throw new Error(`${where}: spawn "${s && s.ch}" is not an enemy character (${ENEMY_CH})`)
      }
      const [x, y] = cell([s.x, s.y], 'spawn')
      if (tile[y * mw + x] !== T.FLOOR) throw new Error(`${where}: spawn ${s.ch} at ${x},${y} is not on floor`)
      return { ch: s.ch, x, y }
    })
    if (tr.wake !== undefined) out.wake = rect(tr.wake, 'wake')
    if (tr.message !== undefined) {
      if (typeof tr.message !== 'string') throw new Error(`${where}: message must be text`)
      out.message = tr.message
    }
    if (tr.music !== undefined) {
      if (!Number.isInteger(tr.music) || tr.music < 0) throw new Error(`${where}: music must be a track number`)
      out.music = tr.music
    }
    return out
  })
}
