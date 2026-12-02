# Infernal v0.3: shared spec

Five agents work on Infernal at the same time. Each owns its files and edits nothing else.
This file is the contract between them: every name here (sprite keys, sound names, map
characters, function signatures, data formats) must be used exactly as written. If you
need something that isn't here, don't invent a cross-file name: do what you can inside
your own files and list the need in your final report.

| Agent | Owns | Must not touch |
|---|---|---|
| Music | `audio.js`, new `music.js` | everything else |
| Sound effects | `sfx.js` | everything else |
| Art | `art.js` | everything else |
| Levels | `levels.js` | everything else |
| Engine | `index.js`, `plugin.json`, `README.md` | everything else |

Scratch space for test scripts and rendered files: `infernal-dev\<your-area>\`, next to `infernal\` (the areas used were `art`, `engine`, `levels`, `music` and `sfx`).
Don't put scratch files in `infernal\`. Tinkr reloads the plugin whenever a file in
`infernal\` changes, so other files may be half-finished while you work; don't rely on the
plugin loading cleanly in Tinkr until everyone is done. Test your own file in Node.
Plain ES modules, no dependencies, no build step, no Node APIs in shipped files.
Everything stays original: nothing copied from DOOM, Doom Eternal or any other game.

## Design goals (why this release exists)

The game felt generated: everything is introduced in the first two rooms, maps are boxes,
fights aren't designed, secrets have no hints, there's no climax. v0.3 fixes that:

- **Escalation.** Each level introduces something: L1 pistol and cultists, then the
  shotgun mid-level against the first fiends, and the first hound near the end. L2 hounds,
  the chaingun, lava and a brute as a mini-boss. L3 brutes in numbers, the launcher. L4 the boss.
- **Designed encounters.** Key ambushes, monster closets, enemies teleporting in behind you,
  arenas that lock until cleared.
- **A climax.** A fourth level, The Maw, ending in a boss fight with its own music.

## Enemies

Map character, then stats. Sprite keys are `<kind>_<frame>`. `scale` is the sprite height in map units.

| Char | Kind | HP | Speed | Scale | Pain chance | Behaviour |
|---|---|---|---|---|---|---|
| `c` | `cultist` | 20 | 1.8 | 0.82 | 0.7 | unchanged: hitscan rifle |
| `f` | `fiend` | 60 | 1.5 | 0.98 | 0.35 | unchanged: fireball, claw |
| `u` | `hound` | 35 | 4.2 | 0.7 | 0.5 | fast melee charger: runs at you; within 3.5 units winds up 0.35 s, lunges at 10 u/s for 0.3 s; bite 12-20 on contact; 1.2 s cooldown |
| `z` | `brute` | 220 | 1.1 | 1.15 | 0.12 | heavy, armored: fires a slag bolt (projectile, 8 u/s, 25-35 direct + 15 splash in 1.2 units) every 2.5-3.5 s, or a 3-bolt fan at mid range; stomps for 20-30 within 1.6 units |
| `Q` | `boss` | 2000 | 1.0 | 1.7 | 0.05 | "The Warden". Phase 1 (>50% HP): alternates a 5-fireball fan and a ground slam (shockwave: 30 damage within 3 units, plus a ring of fx). Phase 2 (<=50%): 1.4x speed, 7-fireball fan, summons 2 hounds every 12 s (max 4 alive) |

Sprite frames (96 px canvases, made with art.js's `makeSprite`; boss may use 128 px):

- `hound_walk0`, `hound_walk1`, `hound_wind`, `hound_lunge`, `hound_pain`, `hound_die0`, `hound_die1`, `hound_die2`
- `brute_walk0`, `brute_walk1`, `brute_aim`, `brute_fire`, `brute_pain`, `brute_die0`, `brute_die1`, `brute_die2`
- `boss_walk0`, `boss_walk1`, `boss_cast`, `boss_slam`, `boss_pain`, `boss_die0`, `boss_die1`, `boss_die2`, `boss_die3`
- Projectiles and effects: `slag0`, `slag1` (brute bolt), `rocket0`, `rocket1` (player rocket in flight), `shock0`, `shock1`, `shock2` (slam ring), `tele0`, `tele1`, `tele2` (teleport-in flash)

## Weapons

| Slot | Weapon | Ammo | Refire | Damage | Notes |
|---|---|---|---|---|---|
| 1 | fist | none | 0.55 s | 5-15 | unchanged |
| 2 | pistol | bullets | 0.38 s | 8-16 | unchanged |
| 3 | shotgun | shells | 0.95 s | 7 x 6-11 | unchanged |
| 4 | chaingun | bullets | 0.1 s | 7-12 | 0.25 s spin-up before the first shot; spread ±2% of screen width |
| 5 | launcher | rockets | 0.8 s | 40 direct + up to 90 splash within 2.5 units (needs LOS) | rocket is a projectile at 14 u/s; hurts the player at half damage |

Max ammo: bullets 200, shells 50, rockets 50. Keys `Digit4`, `Digit5` select slots 4, 5.
Auto-switch preference when empty: launcher is never auto-selected; order 3, 4, 2, 1.

Art exports for the weapon layer, same conventions as `drawShotgun` ((cx, by) is the bottom center, u is one unit):
- `drawChaingun(g, cx, by, u, spin, firing)`: `spin` is the barrel rotation phase 0..1; `firing` true draws brighter, hotter barrels.
- `drawLauncher(g, cx, by, u, recoil)`: `recoil` 0..1.
The muzzle flash still comes from `drawFlash`. Flash positions (engine): chaingun `by - 74*u`, radius `18*u`; launcher `by - 86*u`, radius `24*u`.

## Items

| Char | Kind (sprite key) | Effect |
|---|---|---|
| `G` | `chaingun` | weapon 4, +20 bullets |
| `L` | `launcher` | weapon 5, +2 rockets |
| `e` | `rocket` | +1 rocket |
| `E` | `rocketbox` | +5 rockets |
| `O` | `orb` | blood orb: +100 health, up to 200 |

Existing items are unchanged (`h H a A s S v w r b y`). Item sprites are 64 px.

## Maps (levels.js)

New characters:
- `u` `z` `Q` enemies; `G` `L` `e` `E` `O` items (above).
- `~` lava floor: indoor floor that hurts 8 per 0.5 s while you stand on it (enemies avoid it in pathfinding). Glows: lighting treats it as a light source of strength 0.4, radius 2.
- `&` trap wall: looks like the wall beside it (like `%`), but the player can't open it. Only a trigger opens it. Used for monster closets and arena locks.
- `K` flesh wall, `N` bone wall: new wall textures.

`levels.js` exports (changes in bold):
- `T = { FLOOR: 0, WALL: 1, DOOR: 2, SECRET: 3, EXIT: 4, **TRAP: 5** }`. A trap tile is door-like (it animates open via the same `door` amount) but `use()` on it only grunts. **A trap can also close**: triggers can list cells in `closes`, which are FLOOR cells in the map; at parse time they're normal floor, the engine turns them into closed TRAP tiles when the trigger fires (arena lock), and back into floor (opening) when the arena's `onClear` trigger fires.
- `WALL_TEX` adds **`K: 11, N: 12`**. `DOOR_TEX = 6`, `EXIT_TEX = 10` unchanged.
- `FLOOR_TEX` adds **`lava: 5`**.
- `parseLevel(def)` returns everything it returns today, plus **`hazard`** (Uint8Array, 1 on lava cells) and **`triggers`** (the def's triggers, validated; see below). `things` entries keep `{ ch, x, y }`.
- Each level def keeps `name, music, ambient, floor, ceil, outdoorFloor, angle, rows`, plus optional **`triggers`** and **`par`** (seconds, shown on the intermission screen).

Levels: 0 Outpost (music 0), 1 Foundry (music 1), 2 Hell Gate (music 2), 3 **The Maw** (music 2 until the boss wakes, then 3). Maps may be up to 64 x 48.

### Triggers

```js
triggers: [
  {
    id: 'redKeyAmbush',          // unique within the level
    // exactly one of these conditions:
    area: [x0, y0, x1, y1],      // fires when the player first enters this inclusive cell rectangle
    onPickup: 'r',               // fires when the player picks up an item with this map char
    onClear: 'arena1',           // fires when every enemy spawned or woken by trigger 'arena1' is dead
    onKill: 'Q',                 // fires when every enemy with this map char is dead
    // any of these effects:
    opens: [[x, y], ...],        // TRAP (or DOOR/SECRET) cells that open
    closes: [[x, y], ...],       // FLOOR cells that become closed TRAP tiles (arena lock)
    spawn: [{ ch: 'u', x, y }],  // enemies that teleport in (tele fx + sound), already awake
    wake: [x0, y0, x1, y1],      // wakes every enemy inside this rectangle
    message: 'text',             // shown like a pickup message
    music: 3,                    // switch music track
  },
]
```

Triggers fire once. `onClear` counts enemies the named trigger spawned plus enemies inside
its `wake` rectangle. The exit of The Maw sits behind a TRAP opened by an `onKill: 'Q'` trigger.

## Sound effects (sfx.js)

Same format as the existing entries. New names (the engine calls these exactly):

- Hound: `houndSight`, `houndPain`, `houndDeath`, `houndLunge`, `houndBite`
- Brute: `bruteSight`, `brutePain`, `bruteDeath`, `bruteFire`, `bruteStomp`, `slagHit`
- Boss: `bossSight`, `bossPain`, `bossDeath`, `bossCast`, `bossSlam`, `bossSummon`
- Weapons: `chaingun` (one shot; it repeats every 0.1 s, so short and not tiring), `chaingunSpin` (spin-up whir, 0.25 s), `launcher` (rocket launch), `rocketHit` (rocket explosion, distinct from `barrel`)
- World: `teleport` (enemy teleports in), `trapDoor` (a trap wall grinding open or slamming shut), `lavaHurt` (sizzle when lava hurts you), `orbPickup`, `arenaLock` (ominous hit when an arena locks), `arenaClear` (short release sting when it unlocks)

## Music (audio.js, music.js)

The public `createAudio()` API stays exactly as it is (`unlock, play, setSfxVolume,
setMusicVolume, playMusic, stopMusic, suspend, resume, dispose, context, track`), plus one
new method: **`prepareMusic(i)`**, which starts rendering track `i` in the background
(no sound) so `playMusic(i)` later starts instantly. The engine calls `prepareMusic` for
the next level's track and for track 3 on The Maw.

Tracks: 0 Outpost, 1 Foundry, 2 Hell Gate, 3 The Warden (boss).

## Engine extras (index.js)

- Dying restarts the level with `max(entry hp, 50)` health.
- Damage direction: `hurtPlayer(dmg, fromX, fromY)` records the angle of the hit relative to
  the view. The engine draws a red wedge at the screen edge on that side, and passes it to the status bar.
- `drawStatusBar(g, st)` gets these extra fields: `rockets`, `maxRockets`, `owned` (length 5),
  `weapon` (1-5), `ammo` (current weapon's count, or null for the fist), `hurtDir` (radians
  relative to the view, 0 = straight ahead, positive = to the right, or null) and `hurtDirT`
  (0..1, fades out). The ARMS grid shows 2 3 4 5 (and 1 for the fist if it fits), the
  ammo table shows bullets, shells and rockets, and the helmet's visor glow shifts toward
  `hurtDir` while `hurtDirT > 0`.
- Art export `drawBossBar(g, x, y, w, frac, name, t)`: a boss health bar the engine draws at the top of the view while the boss is awake.
- Intermission adds par time. Victory screen after The Maw.
