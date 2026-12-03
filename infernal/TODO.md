# Infernal: TODO

## 0.3 (extended/)

Version 0.3 was built from 0.2 on one machine on 2026-12-01 and 02, while v3 was started on another, and was only committed afterwards. It's kept whole in `extended/` with its own panel, "Infernal 0.3", so neither v3 nor the 0.2 files it builds on changed. Its plan is `extended/SPEC-v3.md` (0.3's plan, not v3's). Its tests in `infernal-dev/` pass; it hasn't been played in the real panel. Some of it overlaps v3's plans (hounds, the Warden), so it may be dropped or mined for ideas once v3 takes over.

## v3 (started 2026-12-02)

The v3 design (WebGL with a height grid, jump and dash, six weapons, objectives, 20 levels in four acts) is in the "Infernal: Design Plan v3" doc: https://claude.ai/artifact/HuSFB9BGXggtmb1CMF5csK. Decisions made since the doc was first written: the pistol keeps limited ammo (the fist is the fallback, and fist kills always drop 5 bullets), and ammo drops are chances that rise with enemy toughness, never "whatever you're lowest on".

**Phase 1 (the prototype) passed its playtest on 2026-12-02**, after a fix to the sky.

**Phase 2 (the engine core)** was accepted on 2026-12-02 ("phase 3 go ahead").

**Phase 3 (Act 1) is built and waiting for a playtest.** It's the "Infernal v3" panel. The v0.2 game still works as before. The gate: Act 1 is fun from start to finish. `v3/ACT1.md` has the level format and names; `v3/PROTOTYPE.md` the modules.

Checked: Node tests (a bot finishes all four levels on all three difficulties, with enemies removed except in the lockdown), screenshots and simulated input in headless Edge, and a clean load in Tinkr. **Not checked:** whether the fights are fair or fun, the Warden fight played for real, sound and music by ear, FPS in the real panel.

Playtest notes to fill in, one per level: 1-1 Outpost, 1-2 Barracks, 1-3 Foundry, 1-4 Hell Gate.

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
