# Infernal: TODO

## 0.3 (extended/)

Version 0.3 was built from 0.2 on one machine on 2026-12-01 and 02, while v3 was started on another, and was only committed afterwards. It's kept whole in `extended/` with its own panel, "Infernal 0.3", so neither v3 nor the 0.2 files it builds on changed. Its plan is `extended/SPEC-v3.md` (0.3's plan, not v3's). Its tests in `infernal-dev/` pass; it hasn't been played in the real panel. Some of it overlaps v3's plans (hounds, the Warden), so it may be dropped or mined for ideas once v3 takes over.

## v3 (started 2026-12-02)

The v3 design (WebGL with a height grid, jump and dash, six weapons, objectives, 20 levels in four acts) is in the "Infernal: Design Plan v3" doc: https://claude.ai/artifact/HuSFB9BGXggtmb1CMF5csK. Decisions made since the doc was first written: the pistol keeps limited ammo (the fist is the fallback, and fist kills always drop 5 bullets), and ammo drops are chances that rise with enemy toughness, never "whatever you're lowest on".

**Phase 1 (the prototype) passed its playtest on 2026-12-02**, after a fix to the sky.

**Phase 2 (the engine core)** was accepted on 2026-12-02 ("phase 3 go ahead").

**Phase 3 (Act 1) is built and waiting for a playtest.** It's the "Infernal v3" panel. The v0.2 game still works as before. The gate: Act 1 is fun from start to finish. `v3/ACT1.md` has the level format and names; `v3/PROTOTYPE.md` the modules.

Checked: Node tests (a bot finishes all four levels on all three difficulties, with enemies removed except in the lockdown), screenshots and simulated input in headless Edge, and a clean load in Tinkr. **Not checked:** whether the fights are fair or fun, the Warden fight played for real, sound and music by ear, FPS in the real panel.

**Playtest 1 (2026-12-02), Matthew:** the shotgun should be found, not handed to you; the Warden was far too easy (strafing dodged its sweeps); the levels were OK but not very interesting; too much loot on the ground made it easy. Not passed yet.

Changes after playtest 1 (waiting for playtest 2):

- **Shotgun.** 1-2 starts with the pistol only. The shotgun is on a raised platform in the bunk hall (jump up for it), and taking it opens the kennels. 1-3 and 1-4 still start with it.
- **The Warden** (`v3/enemies.js`), redone again after Matthew's second note ("attacks should be indicated, not damage for free"): no hitscan any more. Everything is a visible projectile or a mark on the floor, each with a wind-up and its own answer, and a hint the first time:
  - **Volley:** red glow on the raised rifle (0.7 s), then salvos of red bolts in fans (3, then 5 from phase 2); the first salvo at you, the rest leading you. Strafe between them.
  - **Rake:** a line of rune stones on the floor marks where a stream of bolts starts (and a short one where it ends) while a white glow builds (1.1 s), then 22 bolts sweep 100 degrees. A dash passes through bolts; a pillar stops them.
  - **Stomp:** orange glow at its feet and a roar (0.8 s), then a ring of fire along the ground (two in phase 3). Jump it. Always when you crowd it; from phase 2 at any range.
  - **Brands** (phase 2 on): 3 (then 5) rune circles, one under you, that pulse faster and erupt after 1.4 s. Step out.
  - **Shield** after 4 attacks (3 when enraged): orbs, a fan of three from phase 2. A punched-back orb breaks it and stuns the Warden; an unbroken shield drops by itself after 12 s so nobody is stuck.
  - 1000 health, three phases (above 60%, above 30%, enraged: faster and quicker to attack), hounds at each new phase.
  - Headless (`boss.test.mjs`): standing still for 45 s takes 290 / 367 / 450 damage in phases 1 / 2 / 3; a bot that reacts only to what's visible takes 14 / 43 / 132 (most of the last is orbs it doesn't punch). A bot with the level's ammo wins on all three difficulties. **Not seen in the real panel yet**: the bolt and rune sprites and the rake line need a look.
- **Less loot.** About a third of the placed health and ammo is gone, the loadouts are smaller, the secrets hold magazines instead of ammo boxes, and enemy ammo drops are rarer (cultists and hounds 15%, fiends 30%).
- **Set pieces.** 1-1: barrels beside the yard guards; the red keycard on a watchtower in the yard (height 3, climbed by jumping two crates, with a sniper on top), so the closets it opens are fought from above; and two closets that open behind you at the top of the exit stair. 1-2: the shotgun platform, and a balcony (height 2) along the lockdown arena's east wall where the waves' cultists appear, with shells on it for anyone who jumps up. 1-3: more barrels on the casting floor.
- **Matthew on the telegraphed Warden (2026-12-02):** "that's better".
- **Playtest 3 (2026-12-02), Matthew:** good improvements; loves the music ramping up when the lockdown starts ("a really awesome moment"); wants enemy attacks telegraphed a little more; the hound's face looked strange; keep fleshing out the maps; secret placement felt odd. Changes:
  - **Hound redrawn** (`drawHound` in `art3.js`): a sooty hellhound with a wolf's head, bone horns, slit eyes, a jagged mane, ember cracks and long clawed forelegs. Its wind-up crouches, bristles the mane red, opens the jaw and glows. New death frames (rearing, collapsing, a smouldering heap).
  - **Longer wind-ups**: cultists 0.45 to 0.65 s with a rising charge whine (`rifleCharge`) and a visor glow that brightens as the shot nears; fiends 0.45 to 0.65 s with a crackle (`fireCharge`) and a fireball glow in the hand; hounds 0.33 to 0.48 s with a growl (`growl`) and a low red glow. Damage unchanged.
  - **Secrets moved** to places with a reason to look: 1-1 a supply cache at the end of the mess hall's high ledge (past the armor bonus); 1-3 a control room off the north end of the middle catwalk, by a torch (no more wading through lava); 1-4 a dead-end passage west of the way in, lit by a lamp. 1-2's (end of the walkway, by a torch) stays.
  - **Maps**: wooden crates in the mess hall (`tagDefs[g].step` now gives a tag group its own step texture; the renderer uses the higher cell's), brick pillars and crates in the exit hall, a torch on the watchtower so it reads from the yard, and a new `ash` floor for Hell Gate (dark basalt, no glowing veins) so only lava glows on the ground. Bolts and the rake's warning runes were made bigger after screenshots.
  - Screenshots: `%TEMP%\infernal-v3-test\play.html` mounts the real game with a stand-in API (`game-shot.sh out.png "level=1&x=..&y=..&yaw=..&pitch=..&setup=hounds|warden"`), and `sprites.html` with `shot.sh` draws sprites. Both use headless Edge with SwiftShader.
- **Playtest 4 (2026-12-02), Matthew:** "pretty good", but the maps "make no sense really": wants each act to have a theme, longer maps, more scenery and detail rather than random geometry; closet doors should look different from doors. Changes:
  - **Act 1's theme is "Breach"**: a remote military outpost over a rift in the red badlands, taken by the cult at dawn. Each level is now a place with a purpose, about twice as big, in the order you'd go through it:
    - 1-1 Outpost (56x38): the road outside the wire, the gate yard (sandbags, lamp posts, the watchtower), the command building (lobby, mess room, infirmary, comms room where the red keycard sits in a ring of candles, commander's office, storage shutters that roll up), the ritual courtyard (altar, banners, stakes, candles, braziers), the lift house. The motor pool garage is optional, with the secret vent cache on its high shelf and a back door to the courtyard.
    - 1-2 Barracks (56x40): the lift, a sandbagged checkpoint, the central hall, the mess hall and tiled kitchen, the officers' wing (red keycard, fiend), the dormitory (low wooden bunks, lockers) and showers (secret behind a cracked tile), the armory (shotgun on the rack; the kennel cages in its walls open), the parade hall lockdown with the balcony, the freight lift.
    - 1-3 Foundry (60x30): the freight lift, the ore dock (ore heaps, crates, barrels), the smelting hall (the dash pits, now with chains and crucibles), the control room secret, the foreman's office (blue), the casting floor (yellow), and an outdoor gate road marked with the cult's stakes and banners.
    - 1-4 Hell Gate (34x56): the canyon at the end of the gate road, the excavation tunnel (timber, chains, dead miners), the cult's camp cavern split by a lava stream with two bridges, the gate hall (a checkpoint, so dying to the Warden doesn't send you back through the caves) and the Warden's court in cult stone.
  - **Scenery**: `v3/props.js` (what each prop is: size, whether it blocks, its light) and `v3/props-art.js` (19 prop sprites: lamp post, sandbags, terminal, locker, table, banner, corpse, blood, candles, brazier, skulls, stake, pipes, generator, crucible, chains, dead tree, boulder, barricade). Lit props are baked into the room's light; candles, braziers and crucibles flicker as moving lights. Levels list them with `m.prop(x, y, kind)`; the checker walks around blocking ones.
  - **Textures**: seven v3 walls after the shared eleven (closet shutter 11, concrete 12, corrugated 13, cave 14, cult stone with the eye sigil 15, pipes 16, white tile 17), floors concrete and mud (7, 8), ceilings concrete, beams and pipes (3 to 5). The painter's `wtex`, `ftex`, `ctex` and `stex` set them per cell (grids `wallTex`, `floorTex`, `ceilTex`, `stepTexMap` in the level).
  - **Closets** are rusty roll-down shutters with hazard bars and a slot, so they can't be mistaken for doors (any `D` door whose tag is a closet).
  - Painter fix: `walls` and `block` now win over an earlier `wtex`.
- **Playtest 5 (2026-12-02), Matthew:** the wall above doors doesn't match; the music "gets really old after like 30 seconds". Changes:
  - **Walls have two sides.** `wtex` over open cells now sets what that room sees on its walls (`world.sideTex`), so a wall between a concrete hall and a metal armory is concrete from one side and metal from the other, and so is the wall above the door between them (and a secret door). Free-standing walls and blocks (`walls`, `block`; `world.fixedWall`) look the same from everywhere. A doorway takes the floor and ceiling of the room beside it instead of the level's defaults. Also fixed: a base material (`# B M T R W`) painted after a v3 one was ignored.
  - **Music** (`v3/music3.js`, played by `../audio.js` when given a `score`): the old calm arrangement looped one 2-bar riff (about 3.5 s). Each track now has five riffs, four chord bars, a breakdown, five progressions, its own scale and drum styles. The score strings them into 4-bar sections (calm: groove, shift, drone with a quiet generated melody, build; heavy: an opening hit, verse, chorus with a generated lead, solo, breakdown, blast at Hell Gate), eight sections to a form, a new form every cycle, with fills and crashes. Tested: 200 bars (5 to 7 minutes) give 127 to 153 different bars, and calm music doesn't repeat a 4-bar stretch for over 100 bars. Without a score, ../audio.js plays v0.2's tracks note for note as before (tested against the old file). New drums for the score only: `t` and `T` toms, `o` open hat. Not heard by ear yet.
- **Playtest 6 (2026-12-02), Matthew:** the generated music "sounds really bad... randomly pitched... doesn't play like an actual soundtrack"; also "it's not responding" (not reproduced: the game loop runs at 55 to 95 fps with music in headless Edge and game steps take under 0.1 ms; waiting on details). The generative score is gone. `v3/music3.js` is now three composed tracks, every note written, nothing random:
  - Outpost: D minor, 138 bpm. Intro, gallop verse, pre-chorus (Bb C Gm A), chorus (Dm Bb C A) with its melody, breakdown, written solo, pre-chorus, chorus; loops from the verse. 48 bars, 83 s.
  - Foundry: C minor, 112 bpm. Intro, verse, chorus (Cm Ab Fm G / Cm Ab Db G) with melody, breakdown, slow solo, verse, chorus. 48 bars, 103 s.
  - Hell Gate: B phrygian dominant, 162 bpm. Intro, thrash verse, chorus (B C Em Am) with melody, blast section, fast solo, breakdown, chorus. 44 bars, 65 s.
  - Exploring plays the calm arrangement of the same chords: arpeggios, bass, a palm-mute on beats 1 and 3, light drums, the chorus melody softly over the second half of the chorus chords, and four bars of bass alone. 36 bars. It plays at 45% of a fight's level (the score sets a per-bar level through its own gain node in ../audio.js).
  - `%TEMP%\infernal-v3-test\music2.test.mjs` checks every melody note on beats 1 and 3 is a chord tone. Previews (20 s calm, then a fight): `infernal-dev/music/v3-trackN-preview.wav`, rendered with `render.html` (an OfflineAudioContext behind the real engine).
- **Lava** (brought forward from later acts). Any tag group with `tagDefs[g].lava` is lava: its own glowing floor texture (`lavaTexture()` in `art3.js`, floor layer `LAVA_TEX` in `world.js`), light baked around it, 6 damage every 0.4 s while your feet are in it, and enemies path around it. Nothing kills outright. 1-3's two pits are molten, each with a cool rim to climb out along, and a lava channel splits the casting floor (jump it to reach the yellow keycard; the lower hound closet moved to y 22 so it isn't cut off). 1-4 has a lava moat around the Warden's dais with a bridge on each side.
- **Boss resupply.** In a boss fight, 12 s after the last ammo on the floor is gone, a magazine (20) and shells (6) drop in at a hound spot, so the fight can't be lost to an empty gun. Without it the Hard bot ran dry at 160 health once the moat kept the Warden at range.

Tests rewritten in `%TEMP%\infernal-v3-test\`: `boss.test.mjs`, `pickups.mjs`, `check-levels.mjs`, `lava.mjs` (maps of the lava, burn damage), `split.mjs` (Warden damage by attack). The installed copy in `~/.config/tinkr/plugins/infernal` is separate from this repo: copy changed files there and reload.

Left out of phase 3 on purpose:

- Redrawn weapons (issue 15), animated textures and per-act music beyond the calm and heavy arrangements. They're with phase 6's art pass unless you want them sooner.
- Debug tools behind a hidden setting. The test hook can already load any level.
- Idle enemies face a direction for sight, but their picture always faces you, so you can't see which way they look.
- Deleting the v0.2 game. Make v3 the main panel when Matthew says so.

Tests are in `%TEMP%\infernal-v3-test\`: `sim.test.mjs`, `core.test.mjs` (rules), `levels.test.mjs` (maps and the bot), `audio.test.mjs` (needs `phase3-backup\audio.js` to compare with), `input.html` with `input.sh` (controls and saving), `play.html` with `shoot.sh` (screenshots) and `sprites.html`. Windows can clear that folder, so they may need rewriting.

This file holds the plan for Infernal's second version, so the work can be picked up again without redoing any planning.

## Status (2026-12-01)

Steps 1 to 5 and 7 are done: `art.js`, `audio.js`, the new `index.js`, `plugin.json` 0.2.0 and the README. It passes the fake-browser test in Node (every run under "Testing", plus checks of shooting, auto-switching, armor and pathfinding) and loads in Tinkr with no errors. Still left:

- **Try it in the real panel**: how it looks, the sound and music, and the Esc menu with real pointer lock. Then try it narrow and docked along the bottom (step 6).
- **Layout, checked on 2026-12-02** in headless Edge with a stand-in for Tinkr's API (not in Tinkr): every screen at 640x400, 320x400, 960x200 and 100x100. The title screen ran off the bottom of the 960x200 panel, which is fixed. The rest fits, though text can't be read at 100x100, and the status bar's small labels are hard to read at 320x400.
- **Sound**: the synthesized effects described below were replaced by 25 ZzFX designs picked by ear (`sfx.js`, `zzfx.js`). The music is as planned.

The notes below describe the plan as it was before that work.

## Where things stood

**What works today.** `index.js` and `plugin.json` are the first version, and it loads in Tinkr with no errors. It is a raycasting shooter in the style of DOOM, with one level, two enemy types, a pistol and a shotgun, pickups, a HUD, and simple synthesized sounds. All of its art and sound is generated in code.

**What's written but not used yet.** `levels.js` holds the three new maps and the parser that turns a map into grids. The game doesn't import it yet. All three maps pass a reachability check: each key and the exit can be reached from the start, and no item or enemy is walled in.

| Map | Size | Keys | Cultists | Fiends | Barrels | Secrets |
|---|---|---|---|---|---|---|
| Outpost | 32x24 | red | 7 | 3 | 5 | 1 |
| Foundry | 32x26 | blue, yellow | 11 | 6 | 5 | 1 |
| Hell Gate | 32x26 | red | 8 | 5 | 3 | 1 |

**Ground rule.** Everything stays original. DOOM's monsters, sprites, sound effects, music, logo, status-bar face and cheat codes are id Software's copyrighted work, so none of them get copied. The goal is the same *feel* (crunchy low-fi sound, heavy metal music, dark rooms with pools of light), made from scratch.

## Steps left, in order

1. **Write `art.js`** (see "Graphics" below).
2. **Write `audio.js`** (see "Sound effects" and "Music" below).
3. **Rewrite `index.js`** to use `levels.js`, `art.js` and `audio.js`, and add the Esc menu and the improvements. **Write this file last.** Tinkr reloads a plugin as soon as its files change, so writing `index.js` before the files it imports exist leaves the game broken mid-edit.
4. **Update `plugin.json`**: version `0.2.0`, and the new settings below.
5. **Test in Node with a fake browser** before reloading in Tinkr (see "Testing").
6. **Run `reload_plugin`** and fix anything it reports. Check the panel with `inspect_ui`, then ask for it to be tried narrow and docked along the bottom.
7. **Update `README.md`** with the new controls, features and settings, and push.

## Improvements (not counting graphics, sound, music or the menu)

Each idea was scored out of 10 on how much it adds against how much it costs and risks. Anything at 6 or above gets built; anything lower was dropped and replaced.

### Building these

| # | Improvement | Score | Why |
|---|---|---|---|
| 1 | **Pathfinding for enemies.** A flow field (a breadth-first search outward from the player's cell, redone every 0.5 s or when the player changes cells). Enemies step to the neighboring cell with the lowest distance, and diagonals are allowed only when both side cells are open. | 9 | Today enemies walk in a straight line toward you and get stuck on walls and doorframes. This is the single biggest flaw in play. |
| 2 | **Three-level episode.** An intermission screen with stats between levels, your inventory carried forward (keys reset each level), and dying restarts the current level with what you had when you entered it. | 9 | One short level is over in a few minutes. `levels.js` is already done. |
| 3 | **Fist, and switching weapons automatically when out of ammo.** Weapons become 1 fist, 2 pistol and 3 shotgun. Trying to fire an empty weapon switches to the best one that has ammo, and picking up ammo while on the fist switches to that gun. | 8 | Today, running out of ammo leaves you unable to kill anything, which can make a level impossible to finish. |
| 4 | **Keycards and locked doors** in red, blue and yellow. Using a locked door without the key shows "You need the red keycard" and plays a grunt. The HUD shows which keys you hold. | 8 | Gives the levels structure. The maps already use them. |
| 5 | **Automap** on Tab or M. It draws walls the player has seen (marked by the raycaster as it hits them), with doors colored by their lock and an arrow for the player. North is up, and it follows the player. Tab is only captured during play, not in the menu, so it can still move focus. | 8 | Three bigger levels need it for finding your way. |
| 6 | **Sound wakes enemies through open space** instead of through walls. Gunfire runs a breadth-first search from the player, up to 30 cells, through floor and doors that are at least half open. Closed doors block sound. | 7 | Today a 9-unit radius wakes enemies on the other side of solid walls. |
| 7 | **Armor.** A vest (sets armor to 100) and armor bonuses (+10, up to 200). Armor absorbs a third of each hit. | 7 | A classic second health bar, and cheap to add. |
| 8 | **Secret areas.** A `%` secret door looks like the wall beside it and opens with E. Walking into secret floor (`*`) counts the secret, shows "You found a secret area!" and plays a chime. Secrets appear in the intermission stats. | 7 | Rewards exploring. The maps already have one each. |
| 9 | **Explosive barrels.** 20 HP, a short fuse when killed, then up to 110 damage within 3 units (if in line of sight), which chains into other barrels. Fireballs set them off too. | 7 | Fun, and gives the shotgun something to do. |
| 10 | **Shotgun pellets land as one hit.** Add up the damage of all 7 pellets per target, then apply it once. | 6 | Today each pellet calls the damage code separately, so one blast plays up to 7 pain sounds and re-rolls the pain stun 7 times. Cheap fix. |
| 11 | **Difficulty**: Easy, Normal or Hard, applied live from the menu. Easy halves enemy damage, doubles ammo pickups, and makes enemies attack less often and move slower. Hard does 1.25x damage, has 0.7x the attack cooldown, and moves and throws fireballs 1.15x faster. | 6 | Lets more people finish it. It's only multipliers, so the risk is low. |

### Dropped

| Idea | Score | Why not |
|---|---|---|
| Best times saved per level | 5 | Nice, but low value with three short levels. |
| Enemy infighting | 4 | Complicated targeting logic for little payoff in small maps. |
| Doors that close on their own | 4 | Annoying when the only control is the use key, and enemies get stuck behind them. |
| Gamepad support | 3 | Can't be tested here, and most players will be at a keyboard. |
| Saving mid-level | 3 | Levels take a few minutes, and dying already restarts the level with your gear. |
| Cheat codes | 2 | Little value, and DOOM's own codes are id Software's. |
| Jumping and crouching | 1 | Not DOOM-like, and a flat raycaster can't show height anyway. |

## Esc menu

- **Opening and closing.** Esc opens a menu over the game, and Esc again closes it. While the mouse is captured, the browser uses Esc to release it and the page never receives the key. So the menu opens when the `pointerlockchange` event reports that the mouse was released and the game didn't ask for that. A flag, `expectUnlock`, is set only when the game itself releases the mouse (on blur, death or exit), and only if the mouse is actually captured at the time. An Esc keydown that arrives within 250 ms of the menu opening this way is ignored, so the same press can't close it again.
- **Items.** Resume; Music volume (0 to 100, steps of 10); Sound volume (0 to 100, steps of 10); Mouse speed (1 to 20); Difficulty (Easy, Normal, Hard); Always run (on or off); View bob (on or off); Restart level; New game.
- **Controls.** Up and down (or W and S) move between items, left and right (or A and D) change a value, and Enter or Space activates an item. With the mouse, hovering selects an item, and clicking a slider's bar sets the value at that point.
- **Saving.** Changes are stored with `api.settings.set(key, value)`, using the same keys `plugin.json` lists, so the menu and Settings > Plugin settings stay in sync. `api.settings.onDidChange` updates the game when a value is changed in Settings.
- **Game state.** The game is paused while the menu is open, but the music keeps playing so volume changes can be heard. Closing the menu during play tries to capture the mouse again. Chrome refuses that for about a second after you press Esc, so the error is caught and the next click captures it.
- **Fitting small panels.** Mouse coordinates are converted to canvas coordinates with the same `object-fit: contain` math the canvas uses. The menu has to fit at the smallest canvas, 160x200.

## Settings for `plugin.json`

Replace `sound` and `volume` with:

```json
{ "key": "musicVolume", "label": "Music volume", "type": "number", "default": 50, "min": 0, "max": 100 },
{ "key": "sfxVolume", "label": "Sound volume", "type": "number", "default": 70, "min": 0, "max": 100 },
{ "key": "sensitivity", "label": "Mouse speed", "type": "number", "default": 6, "min": 1, "max": 20 },
{ "key": "difficulty", "label": "Difficulty", "type": "select", "default": "normal",
  "options": [{ "value": "easy", "label": "Easy" }, { "value": "normal", "label": "Normal" }, { "value": "hard", "label": "Hard" }] },
{ "key": "alwaysRun", "label": "Always run", "type": "boolean", "default": false },
{ "key": "viewBob", "label": "View bob", "type": "boolean", "default": true }
```

## Graphics (`art.js`, plus the drawing code in `index.js`)

- **Textures**, all 64x64 and tiling, built from a hash-based value noise that wraps at 64:
  - **Walls:** stone blocks with raised (beveled) edges and cracks; bricks with recessed mortar; riveted metal plates with rust; a tech panel with a little screen, LEDs and a vent; hell rock with glowing orange veins; wooden planks with grain.
  - **Doors:** four versions (plain with hazard stripes, and red, blue and yellow bands).
  - **Exit switch:** a lever panel with green lights.
  - **Floors:** tiles, grate, wood, rock and dirt.
  - **Ceilings:** panels, rock, and a bright lamp panel.
- **Sky** over outdoor cells (`,`): a 256x100 panorama with a red-to-orange gradient, streaky clouds, and two ranges of mountains. It wraps twice around the full circle and isn't shaded by distance.
- **Lighting per cell.** Each level has a base light level, outdoor cells get 0.95, and ceiling lamps (`+`) add light out to 5 cells, but only where they have line of sight. Torches (`l`) flicker every frame. Floor, ceiling and sprites take the light of their cell. Walls take the light of the cell in front of them, with faces along the y axis at 0.82 for contrast. Light also fades with distance, and muzzle flashes and explosions brighten everything briefly. Lamp ceiling cells are drawn at full brightness.
- **Eye height.** The camera height is a variable, so the view can bob gently while walking (when View bob is on and reduced motion is off). When you die, the view sinks to the floor.
- **Sprites** are drawn on canvases with gradients and dark outlines. Enemies use 96px images and items 64px. The original designs:
  - **The cultist** is a hooded figure in a robe, with a glowing red visor, a rifle and a metal shoulder pad. Frames: walking (2), aiming, firing, pain, and three death frames.
  - **The fiend** is crimson and muscular, with bone horns, a glowing ember crack in its chest and a tail. Frames: walking (2), winding up with a fireball, throwing, pain, and three death frames.
  - **Items:** a blue health vial, a white medkit with a green stripe and green plus, a magazine, an ammo box, shells, the shotgun, a slate armor vest with orange trim, a silver shield badge for the armor bonus, and keycards that blink.
  - **Props:** a rusty barrel with a hazard band, and a torch with a two-frame flame.
  - **Effects:** bullet puffs, blood, explosions (4 frames) and fireballs (2 frames).
- **Weapons** are drawn on their own layer, then darkened to match the light where you stand. The muzzle flash is drawn after that, so it stays bright. The fist throws a bandaged punch. The pistol's slide moves back when it fires. The shotgun pumps after each shot. Switching weapons lowers one and raises the next, about 0.15 s each way.
- **Status bar**, original and not DOOM's:
  - A 320x32 steel panel. It's scaled down to fit when the canvas is narrower than 320, and centered when it's wider.
  - Large red digits for ammo, health and armor in a hand-made 5x7 pixel font, and a 3x5 font for the labels.
  - An ARMS grid showing 1, 2 and 3, slots for the three keys, and a table of bullet and shell counts.
  - A helmet icon whose visor is green, then yellow, then red as your health drops. It flashes when you're hit, pulses faster at low health, and cracks when you die.
- **Screens:**
  - A title or pause screen with a flaming "INFERNAL" logo drawn from text.
  - A death screen.
  - An intermission screen with kills, items, secrets and time.
  - A victory screen after level 3.

## Sound effects (`audio.js`)

- **The DOOM-like crunch** comes from the format, not from copying. Every effect is synthesized ahead of time into a buffer at 11,025 Hz and reduced to 8 bits. Each sound is played with a random pitch shift of plus or minus 5%, panned left or right by where its source is relative to your view, and quieter with distance. The same sound can't restart within 30 ms, so effects don't pile up.
- **The building blocks** are a biquad filter written in plain JavaScript, white and brown noise, sawtooth voices sent through formant bandpass filters (for growls and grunts), and soft clipping with `tanh`.
- **Sound list:**
  - **Weapons:** pistol (a sharp crack with a falling thump); shotgun (a heavy blast, then two pump clicks); fist swing and punch hit.
  - **Pickups and switches:** item pickup (two square-wave blips); weapon pickup (a rising arpeggio); door (a grinding motor that ends in a clunk); exit switch (two clacks).
  - **Player:** a grunt for a failed use, pain, and death.
  - **Cultist:** sight, pain, death and rifle shot.
  - **Fiend:** sight roar, pain, death, fireball throw, fireball hit and claw.
  - **Other:** barrel explosion, secret chime, and menu move and select.

## Music (`audio.js`)

Three original heavy-metal tracks, scheduled live with Web Audio. A timer every 40 ms schedules any notes that fall in the next 0.12 s.

- **Instruments:**
  - **Guitar:** power chords from detuned sawtooth waves, run through a WaveShaper distortion, a highpass at 90 Hz, a mid scoop at 800 Hz and a 3,200 Hz "cabinet" lowpass. Palm-muted notes are short and filtered to about 900 Hz.
  - **Bass:** a filtered square wave that follows the guitar.
  - **Drums:** synthesized kick, snare, hi-hat and crash.
  - **Lead:** a square plus a sawtooth with vibrato, fed into a 0.3 s echo.
- **Notation**, so the tracks can be finished as planned:
  - A bar is 16 sixteenth-note steps.
  - Note numbers are semitones above the root: `0` is the root, `Nm` is a palm-muted note, `-` holds the previous note, and `.` is a rest.
  - The guitar plays an octave above the root and the bass plays the root. The lead plays two octaves above the root.
  - Drum characters: `k` kick, `s` snare, `h` hat, `x` kick and hat, `S` snare and hat, `c` crash and kick, `.` nothing.
  - Each song plays its sections in the order A A B C C B and loops. Section C is A's guitar with the lead on top.

**Track 1 (Outpost):** root D2 (MIDI 38), 138 bpm, a galloping riff.
```
A guitar  0m . 0m 0m 0m . 0m 0m 7 - - - 5 - 6 -  |  0m . 0m 0m 0m . 0m 0m 3 - - - 1 - 0 -
A drums   x.kkS.kkx.kkS.kk  |  x.kkS.kkx.kkSsSs
B guitar  10 - - - - - 8 - - - - - 7 - - -  |  5 - - - - - 3 - - - 5 - 6 - - -
B drums   c...S...k.k.S...  |  x...S...k.k.SsSs
C lead    7 - - 5 - - 3 - 5 - - - - - . .  |  3 - 1 - 0 - - - - - - - . . . .
```

**Track 2 (Foundry):** root C2 (MIDI 36), 112 bpm, a slow, heavy syncopated riff.
```
A guitar  0m 0m . 0m 0m . 0m 0m . 0m . 3 - - 2 -  |  0m 0m . 0m 0m . 0m 0m . 0m . 6 - - 5 -
A drums   x...h...S...h.k.  |  x...h...S...hSkS
B guitar  6 - - - - - - - 5 - - - 3 - 1 -  |  0 - - - - - - - - - - - . . . .
B drums   c...h...S...h...  |  x...h...S...SSSS
C lead    12 - - - 11 - - - 8 - - - 7 - - -  |  8 - - - 7 - 6 - 5 - - - - - . .
```

**Track 3 (Hell Gate):** root B1 (MIDI 35), 162 bpm, a fast thrash riff.
```
A guitar  0m 0m 0m 0m 1 - 0m 0m 0m 0m 4 - 3 - 1 -  |  0m 0m 0m 0m 1 - 0m 0m 7 - 6 - 5 - 4 -
A drums   x.k.S.k.x.k.S.k.  |  x.k.S.k.x.k.SSSS
B guitar  5 - - - - - - - 6 - - - - - - -  |  8 - - - 7 - - - 6 - - - 6 - 7 -
B drums   c.h.S.h.k.h.S.h.  |  x.h.S.h.k.h.SSSS
C lead    12 - 10 - 8 - 7 - 8 - 10 - 12 - - -  |  13 - 12 - 10 - 8 - 7 - - - - - - -
```

- **Pausing.** The AudioContext is suspended and the scheduling timer stopped whenever the panel loses focus. Both come back on focus.
- **Starting the audio.** The AudioContext is created on the first click or key press, because browsers only allow audio to start after the user does something.
- **Volume 0.** With the music volume at 0, the scheduler keeps time but creates no nodes.

## Map legend (already in `levels.js`)

- **Walls:** `#` stone, `B` brick, `M` metal, `T` tech, `R` rock, `W` wood.
- **Doors:** `D` door, `1` `2` `3` locked doors (red, blue, yellow), `%` secret door, `X` exit switch.
- **Floors:** `.` indoor, `,` outdoor, `*` secret.
- **Player and enemies:** `P` start, `c` cultist, `f` fiend.
- **Props and lights:** `o` barrel, `l` torch, `+` ceiling lamp.
- **Health and ammo:** `h` vial (+10), `H` medkit (+25), `a` magazine (+10), `A` ammo box (+50), `s` shells (+4), `S` shotgun.
- **Armor and keys:** `v` vest, `w` armor bonus, `r` `b` `y` keys.

A thing stands on the floor type of the nearest floor character to its left.

## Testing

- **Where test scripts go.** Tinkr only lets Claude write files inside the plugins folder when no project is open. Put test scripts in a temp folder through the shell, and delete them afterwards.
- **Map check.** Parse each level and run a breadth-first search from the start: pick up any keys reached, then search again, until no new keys turn up. Then confirm the exit is next to a reached cell and every item and enemy is reachable (barrels and torches count as blocking).
- **Fake browser.** Mock `document.createElement` for canvases, with a 2D context that throws on a negative arc or ellipse radius and on a gradient stop outside 0 to 1, as browsers do. Also mock `ResizeObserver`, `requestAnimationFrame`, pointer lock and `window` listeners. Mock `AudioContext` so it throws on non-finite AudioParam values, an `exponentialRampToValueAtTime` to 0, and a buffer sample rate outside 3,000 to 768,000. Mock `api` too, with settings defaults read from `plugin.json`.
- **Runs to do with it:**
  - Mount the panel at 640x400, 320x400 and 960x200.
  - Focus it and step thousands of frames with random input across all three levels.
  - Open the menu and change every setting.
  - Toggle the automap.
  - Reach the death, intermission and victory screens.
  - Run the music scheduler through all three tracks.
  - Check that every sound buffer is finite, within -1 to 1, and not silent.
- **A hook for the tests.** Only when `globalThis.__INFERNAL_TEST__` is set, expose the game state on the panel element so a test can jump between levels and states.

## Known gotchas

- **Don't use Ctrl as the fire key.** Holding Ctrl while pressing W triggers Tinkr's Ctrl+W shortcut. Fire stays on Space and left click.
- **The fist doesn't wake enemies.** Only guns call the noise alert.
- **Wait before advancing.** On the death, intermission and victory screens, Enter, Space or a click only moves on after 0.8 s, so you can't skip a screen by accident while firing.
- **Read light safely.** Floor casting can sample outside the map near the horizon. Check bounds before reading the light grid.
