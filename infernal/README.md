# Infernal

A first-person shooter in the style of DOOM, running in a [Tinkr](https://github.com/mccrosno/tinkr-plugins) panel. It's an homage built from scratch, not a port: every texture, monster, weapon, sound and song is generated in code, and nothing is taken from the original game. The sound effects are made with [ZzFX](https://github.com/KilledByAPixel/ZzFX) by Frank Force (MIT license).

## What's in it

- **Seven levels**: the original Outpost, Foundry and Hell Gate; then Garrison, Crucible and Threshold, bigger redrawn takes on those three where the hounds, brutes, chaingun, rocket launcher, lava and traps come in; and The Maw, which ends in a boss fight with its own music. Between levels there's an intermission screen with your kills, items, secrets, time and the par time. Your health, armor, ammo and weapons carry forward, but keycards don't. Dying restarts the level with what you had when you entered it, and at least 50 health.
- **A raycasting engine** with textured walls, floors and ceilings and an open red sky outdoors. Each room has its own light: ceiling lamps light the cells they can see, torches flicker, lava glows, and muzzle flashes and explosions brighten everything for a moment.
- **Five original enemies.** **Cultists** shoot from range and miss more often far away. **Fiends** throw fireballs and claw you up close. **Hounds** are fast: they wind up, then lunge in a straight line, so a quick sidestep makes them miss. **Brutes** are slow and heavily armored, fire bolts of molten slag that splash, and stomp when you get close. **The Warden** is the boss: it throws fans of fireballs and slams the ground, and below half health it speeds up and summons hounds. Enemies find their way around walls and lava and through open doors. Gunfire wakes them through open space, but not through walls or closed doors.
- **Fist, pistol, shotgun, chaingun and rocket launcher.** The chaingun spins up for a moment before it fires. Rockets explode with splash damage that doesn't go through walls, sets off barrels, and hurts you too if you're close. Firing an empty gun switches to the best weapon that still has ammo (never the launcher). Picking up ammo while you're on the fist switches you to that gun.
- **Keycards and locked doors** in red, blue and yellow, **secret areas** behind walls, **explosive barrels** that set each other off, **armor**, **blood orbs** that take you up to 200 health (anything over 100 slowly drains away), and an **automap**.
- **Designed fights**: ambushes, monster closets that open behind you, enemies that teleport in, arenas that lock until everything inside is dead, and **lava** that burns while you stand in it. A red mark at the edge of the view shows which way a hit came from.
- **Retro sound effects** made with ZzFX, panned by where they come from, and **seven original metal tracks**: the three first songs played live by a small synth on the original maps, newer versions of them rendered in code on the redrawn maps, and a fourth rendered track for the boss.
- **An Esc menu** for volume, mouse speed, difficulty, always run and view bob, plus restarting the level or starting a new game.

## Controls

| Key | Action |
|---|---|
| Click the panel | Start playing and capture the mouse |
| W A S D | Move and strafe |
| Mouse, or Left and Right arrows | Turn |
| Click or Space | Fire (hold for the chaingun) |
| E | Open doors, open secret walls and press the exit switch |
| 1, 2, 3, 4, 5 | Fist, pistol, shotgun, chaingun, rocket launcher |
| Mouse wheel | The next or previous weapon you have |
| Shift | Run (or walk, with Always run on) |
| Tab or M | Automap |
| Esc | Menu |
| Enter, Space or click | Continue from the death, intermission and victory screens |

In the menu, use Up and Down (or W and S) to pick an item, Left and Right (or A and D) to change it, and Enter to choose. You can also use the mouse: click a slider's bar to set it.

The game only listens to keys while its panel has focus. It pauses when you click elsewhere, switch windows or hide the panel, so nothing attacks you while you're typing in the chat. Fire isn't on Ctrl, because Ctrl+W is a Tinkr shortcut.

## Install

Copy the `infernal` folder into your Tinkr plugins folder (`~/.config/tinkr/plugins`). The folder name must stay `infernal`. Tinkr asks you to approve the plugin the first time it sees it.

Open it with **Ctrl+Alt+D**, with "Infernal: open" in the command palette, or from the "+" panel list.

## Settings

Under Settings > Plugin settings > Infernal, or from the Esc menu (the two stay in sync):

| Setting | What it does |
|---|---|
| Music volume | 0 to 100. |
| Sound volume | 0 to 100. |
| Mouse speed | How fast the mouse turns you, 1 to 20. |
| Difficulty | Easy halves enemy damage, doubles ammo pickups, and makes enemies slower and less eager to attack. Hard does more damage and makes enemies faster. |
| Always run | Run without holding Shift. |
| View bob | The view and weapon sway while you walk. It's always off when your system asks for reduced motion, which also tones down screen shake and the hit markers. |

## Files

| File | What |
|---|---|
| `index.js` | The game: engine, lighting, enemies, weapons, triggers, menu, screens and input. |
| `levels.js` | The seven maps, their triggers, and the parser that turns them into grids. Built by `../infernal-dev/levels/build.mjs`. |
| `art.js` | Textures, sky, sprites, weapons, the status bar, the boss bar, pixel fonts and the logo. |
| `audio.js` | Plays the sound effects and the music. |
| `music.js` | The four rendered music tracks and the code that renders them. |
| `classic.js` | The three original songs and the live synth that plays them. |
| `sfx.js` | The design of each of the 52 sound effects, and the code that renders them. |
| `zzfx.js` | The sample builder from ZzFX 1.4.0 (MIT license, Frank Force). |
| `plugin.json` | The manifest and settings. |
| `TODO.md` | The plan version 0.2 was built from. |
| `SPEC-v3.md` | The plan for version 0.3. |
