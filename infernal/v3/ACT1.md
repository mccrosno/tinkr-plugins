# Infernal v3, phase 3 (Act 1): the contract

> Tests now live in `infernal-dev/v3/`; the `%TEMP%` paths below are history.

This was written to split the work between three authors; the ownership table is history now. `PROTOTYPE.md` has the ground rules and conventions (axes, heights, no build step, tests and
scratch files only in `%TEMP%\infernal-v3-test\`). The design is the v3 plan; this file holds what
Act 1 needs from it.

## Who owns what

| Owner | Files |
|---|---|
| Levels | `v3/levels.js`, `v3/check.js`, `%TEMP%\infernal-v3-test\levels.test.mjs` |
| Art and sound | `v3/art3.js`, `v3/sfx3.js`, `../audio.js` (additions only) |
| Core (rules and screens) | everything else, including `v3/world.js`, `../levels.js`, `v3/game.js` |

`../art.js`, `../audio.js`, `../sfx.js` and `../levels.js` are also used by the v0.2 game, which must
keep behaving exactly as it does now. Tinkr reloads the plugin as soon as a file changes, so never
leave a shared file half edited: prepare it in the temp folder, check it, then copy it over.

## Movement facts levels are built on

Player: radius 0.25, height 0.8, eye 0.66 above the feet. Steps up to 0.3 are climbed by walking.
A jump reaches 1.1 above where it started. A dash covers 2.5 cells and holds its height; a running
jump plus dash clears a 2-cell gap with room to spare. Heights are in quarter cells. No fall damage.
Indoor cells need ceiling >= floor + 1. Where the player must jump, leave ceiling >= highest floor + 2.

## A level definition

```js
{
  id: '1-1', name: 'Outpost', music: 0,          // music: 0..2
  ambient: 0.5, floor: 'tiles', ceil: 'panel', outdoorFloor: 'dirt',  // names as in ../levels.js
  angle: 0,                                      // start facing, degrees (0 east, 90 south)
  ceilDefault: 2, skyWallTop: 3.5, stepTex: '#', fog: [r, g, b], fogDensity: 0.065,
  rows: [...],                                   // the map, legend in ../levels.js plus d and Z
  heights: [...],                                // same size; floor height per cell, '0'-'9','a'-'z'
  ceils: [...],                                  // optional; ceiling height per cell, '.' = default
  tags: [...],                                   // optional; same size, '.' = no tag
  tagDefs: { k: { closet: true }, g: { ambush: true }, e: { only: 'easy' }, n: { only: 'normal' } },
  triggers: [ { on: { enter: 'q' }, do: [ { open: 'k' }, { wake: 'g' } ] } ],
  lockdowns: [ { room: 'r', doors: 'L', waves: [ [ { kind: 'hound', at: 'x' } ] ] } ],
  boss: { adds: 'h', hounds: 3 },                // boss level only: where the Warden's hounds appear
  objective: 'exit',                             // or 'boss'
  par: 240,                                      // seconds, for the par-time mark
  loadout: { bullets: 50, shells: 0, shotgun: false, weapon: 2 },
  intro: 'One or two short sentences of story.',
}
```

**Map characters** are v0.2's, plus `d` hound and `Z` the Warden. `W` is already the wood wall.

**Tags.** One character per cell, naming whatever stands on or is that cell.

- `^ v < >` give an enemy's facing (north, south, west, east). They're not groups. An enemy without
  one faces down the longest open line from where it stands.
- Any letter or digit is a group, used by triggers, lockdowns and `tagDefs`.
- `tagDefs[g].closet`: a door (`%` or `D`) in this group can't be opened with E. Only a trigger opens it.
- `tagDefs[g].ambush`: these enemies ignore sight and noise until a trigger wakes the group (or
  they're hurt).
- `tagDefs[g].only`: `'easy'` things appear only on Easy; `'normal'` things only on Normal and Hard.

**Triggers** fire once. `on` is one of `{ enter: g }` (the player steps on a cell of the group),
`{ pickup: g }` (an item of the group is picked up) or `{ cleared: g }` (every enemy of the group is
dead). `do` is a list of `{ open: g }`, `{ wake: g }`, `{ message: 'text' }`, `{ checkpoint: true }`.

**Lockdowns.** Stepping on a cell of `room` shuts the `doors` group (ordinary `D` doors), saves a
checkpoint, and sends the waves one after another; each wave appears when the last is dead. Each
enemy appears on a cell of its `at` group (several entries with the same `at` take different cells in
turn). When the last wave is dead the doors open. So: the room cells should be well inside the room,
not in the doorway (a door can't shut on the player), and with the lockdown doors shut the room must
have no other way out.

**Boss level.** The level ends when the Warden dies; it needs no exit switch. The player starts just
before the arena (there's an automatic checkpoint at the start of every level).

**Secrets.** Exactly one secret area per level (`*` floor behind `%`), holding bonuses only (ammo,
armor bonuses), never anything needed to survive. Hint at it: a dead-end corridor, a torch beside a
plain wall, a different wall material. The game draws secret doors with a cracked variant of the
neighbouring wall.

**Ammo.** Enemies now have a chance to drop ammo, so place fewer pickups than v0.2 did.

`v3/world.js` parses all of this: `parseWorld(def)` returns the grids plus `tags` (array of one-char
strings or ''), `things` with `tag` and `face` (radians, or null), `triggers`, `lockdowns`, `tagDefs`.
Read it before writing levels.

## The four levels

| Id | Name | What's new | Objective | Notes |
|---|---|---|---|---|
| 1-1 | Outpost | Moving, shooting, low ledges, a keycard. Fist and pistol only: no shotgun and no shells. One fiend near the end shows what a fireball is. | exit | Rebuilt from v0.2's first map. Cultists, no hounds. First enemy can be sneaked up on (facing away). |
| 1-2 | Barracks | The shotgun, hounds, the first lockdown | exit | New map. Starts with the shotgun, in a tight room where hounds rush you. Ends in a lockdown. |
| 1-3 | Foundry | Dashing across gaps, catwalks at several heights, punching fireballs back | exit | Rebuilt from v0.2's Foundry, keeping its two keys. Every pit has a way out. |
| 1-4 | Hell Gate | Boss: the Warden | boss | A short approach, then a ritual court: pillars around a raised ring, room to circle, `boss.adds` spots at the edges. |

Each should take 3 to 6 minutes the first time. Use an ambush or closet (a trigger) at least once in
1-1 to 1-3, and mark a few enemies or items `only` easy or normal.

## `checkLevel(def)` (levels owner)

Returns a list of problems; empty means fine. It already checks reachability, keys, exit and secrets.
Add: lockdown rooms seal and their spawn spots are open floor inside the room; every tag used by a
trigger, lockdown or boss exists on the map and every group on the map is used or defined; a boss level
has a `Z` instead of an exit; closets count as passable only once a trigger can open them; exactly one
secret; and no soft locks: from every place the player can get to (pits included), the goal is still
reachable.

## Art (`v3/art3.js`)

`export function buildAct1Sprites()` returns `{ name: { s, d } }`, the same shape as
`buildSprites()` in `../art.js` (RGBA pixels, feet at the bottom center, dark outline), in the same
style as the cultist and fiend there. Original designs only.

| Names | s | Drawn height in cells | What |
|---|---|---|---|
| `hound_walk0` `hound_walk1` `hound_wind` `hound_bite` `hound_pain` `hound_die0` `hound_die1` `hound_die2` | 96 | 0.7 | A low, fast four-legged beast seen from the front |
| `warden_walk0` `warden_walk1` `warden_aim` `warden_fire` `warden_cast` `warden_pain` `warden_die0` `warden_die1` `warden_die2` | 96 | 1.6 | A giant cultist commander: clearly kin to the cultist, bigger, crowned or horned, with a visor and a rifle. `aim` glows as a warning; `cast` raises a hand to throw an orb. |
| `orb0` `orb1` | 64 | 0.4 | The Warden's slow orb (not like the orange fireball) |
| `orbback0` `orbback1` | 64 | 0.4 | The same orb after it's punched back |
| `shield0` `shield1` | 96 | 1.8 | The Warden's shield, drawn over them: a mostly see-through lattice (pixels are either fully opaque or fully clear) |
| `shard` | 64 | 0.3 | A small health shard on the ground |

Also `export function secretVariant(pixels, seed)`: takes a 64x64 `Uint32Array` wall texture and
returns a new one with a subtle but findable difference (a crack, scorch mark or slipped brick).

## Sound (`v3/sfx3.js` and `../audio.js`)

`v3/sfx3.js` exports `SFX3`, designs in the format of `../sfx.js`, for: `jump`, `land`, `dash`,
`parry` (a projectile punched back), `knock` (a bullet on a secret wall, hollow), `slam` (lockdown
doors), `houndSight`, `houndPain`, `houndDeath`, `bite`, `wardenSight`, `wardenPain`, `wardenDeath`,
`wardenShot`, `orbThrow`, `shieldHit`, `shieldBreak`, `shard`, `checkpoint`.

`../audio.js`:

- `createAudio({ extraSfx } = {})` also renders and plays those.
- `setFight(state)`: `null` (the default) plays exactly as today. `false` is exploring: a calmer
  arrangement of the current track. `true` is a lockdown or boss: the heavy one. Changes take effect at
  the next bar.
- With no options passed and `setFight` never called, behaviour is identical to today.
