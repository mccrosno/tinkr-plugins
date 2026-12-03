# Infernal

A first-person shooter in the style of DOOM, running in a [Tinkr](https://github.com/mccrosno/tinkr-plugins) panel. It's an homage built from scratch, not a port: every texture, monster, weapon, sound and song is generated in code, and nothing is taken from the original game. The sound effects are made with [ZzFX](https://github.com/KilledByAPixel/ZzFX) by Frank Force (MIT license).

## What's in it

- **Three levels**: Outpost, Foundry and Hell Gate. Between levels there's an intermission screen with your kills, items, secrets and time. Your health, armor, ammo and weapons carry forward, but keycards don't. Dying restarts the level with what you had when you entered it.
- **A raycasting engine** with textured walls, floors and ceilings and an open red sky outdoors. Each room has its own light: ceiling lamps light the cells they can see, torches flicker, and muzzle flashes and explosions brighten everything for a moment.
- **Two original enemies.** **Cultists** shoot from range and miss more often far away. **Fiends** throw fireballs and claw you up close. Enemies find their way around walls and through open doors. Gunfire wakes them through open space, but not through walls or closed doors.
- **Fist, pistol and shotgun.** Firing an empty gun switches to the best weapon that still has ammo. Picking up ammo while you're on the fist switches you to that gun.
- **Keycards and locked doors** in red, blue and yellow, **secret areas** behind walls, **explosive barrels** that set each other off, **armor**, and an **automap**.
- **Retro sound effects** made with ZzFX, panned by where they come from, and **three original heavy-metal tracks** synthesized live.
- **An Esc menu** for volume, mouse speed, difficulty, always run and view bob, plus restarting the level or starting a new game.

## Controls

| Key | Action |
|---|---|
| Click the panel | Start playing and capture the mouse |
| W A S D, or Up and Down arrows | Move and strafe (the arrows move forward and back) |
| Mouse, or Left and Right arrows | Turn |
| Click or Space | Fire |
| E | Open doors, open secret walls and press the exit switch |
| 1, 2, 3 | Fist, pistol, shotgun |
| Shift | Run (or walk, with Always run on) |
| Tab or M | Automap |
| Esc | Menu |
| Enter, Space or click | Continue from the death, intermission and victory screens (after a short pause, so you can't skip one by accident while firing) |

In the menu, use Up and Down (or W and S) to pick an item, Left and Right (or A and D) to change it, and Enter or Space to choose. You can also use the mouse: hover to pick an item, and click a slider's bar to set it.

If the browser won't capture the mouse straight after you close the menu (Chrome refuses for about a second after Esc), click again. That click only captures the mouse; it doesn't fire.

The game only listens to keys while its panel has focus. It pauses when you click elsewhere, switch windows or hide the panel, so nothing attacks you while you're typing in the chat. Fire isn't on Ctrl, because Ctrl+W is a Tinkr shortcut.

## Panel size

The game fits any panel shape: a tall column at the side, a wide strip along the bottom or the middle of the window. In a narrow panel the status bar switches to a compact two-row layout so its labels stay readable. If the panel gets too small to read (roughly under 140 pixels tall, or very narrow), the game pauses and asks you to make the panel bigger, then carries on where you left off when you do.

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
| View bob | The view and weapon sway while you walk. It's always off when your system asks for reduced motion. |

## Version 3, in progress

Version 3 is a new engine and a new campaign, in its own panel, **Infernal v3** (command "Infernal: open v3"), beside the game above. Act 1 is in: four levels (Outpost, Barracks, Foundry, Hell Gate) with ledges, stairs and pits, hounds, a lockdown, and a boss, the Warden. Its code is in `v3/`; `TODO.md` says where it stands.

- **Title screen**: Continue, New game and Level select. Left and Right change the difficulty.
- **Progress is saved** after each level. Each level has three marks to earn: beat the par time, kill everything, find the secret.
- **Dying** returns you to the last checkpoint.
- **Every level starts with its own kit**, so nothing carries over.

Controls that differ from the table above:

| Key | Action |
|---|---|
| Click or Z | Fire |
| Space or X | Jump |
| Shift or C | Dash (two charges) |
| Mouse, or R and F | Look up and down |
| , and . | Strafe (for arrow-key players) |
| Mouse wheel, Q | Next weapon, last weapon |
| P | Show frames per second |

A punch sends a fireball or the Warden's orb back where it came from. Cracked walls hide secrets. Lava burns while you stand in it but never kills outright, and enemies walk around it. The shotgun is found in Barracks. The Warden fights in three phases, and every attack warns you first: strafe between its bolts, dash through its rake (the runes on the floor show where it starts), jump its rings of fire, step out of its rune circles, and punch an orb back to break its shield.

It adds five settings: Keyboard turn speed, Invert mouse, Vertical aim assist, Screen shake and Detail. It always runs, so it ignores Always run.

## Version 0.3

The **Infernal 0.3** panel (command "Infernal: open 0.3") has version 0.3 of the game above: four levels ending in a fight with the Warden in The Maw, the chaingun and rocket launcher, hounds and brutes, lava, traps and arenas, 52 sound effects and four rendered music tracks. It was built from 0.2 on another machine at the same time as v3 was started, so it lives in `extended/` with its own copies of the files; see [its README](extended/README.md). Its tests are in [`infernal-dev`](../infernal-dev/).

## Files

| File | What |
|---|---|
| `index.js` | The game: engine, lighting, enemies, weapons, menu, screens and input. |
| `levels.js` | The three maps and the parser that turns them into grids. |
| `art.js` | Textures, sky, sprites, weapons, the status bar, pixel fonts and the logo. |
| `audio.js` | Plays the sound effects, and the music engine with its three tracks. |
| `sfx.js` | The design of each of the 25 sound effects, and the code that renders them. |
| `zzfx.js` | The sample builder from ZzFX 1.4.0 (MIT license, Frank Force). |
| `plugin.json` | The manifest and settings. |
| `TODO.md` | The plan this version was built from, its status, and what's left to check. |
| `v3/` | Version 3, the new engine and campaign (the Infernal v3 panel). |
| `extended/` | Version 0.3 (the Infernal 0.3 panel). |
