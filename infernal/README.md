# Infernal

A first-person shooter in the style of DOOM, running in a [Tinkr](https://github.com/mccrosno/tinkr-plugins) panel. It's an homage built from scratch, not a port: every texture, monster, weapon and sound is generated in code, and nothing is taken from the original game.

## What's in it

- A raycasting engine with textured walls, floor and ceiling. It darkens with distance, and its sliding doors open with E.
- One level with five rooms, a shotgun in a side room, health and ammo pickups, and an exit switch.
- Two original enemies. **Cultists** shoot from range and are less accurate far away. **Fiends** throw fireballs and claw you up close.
- A pistol and a shotgun, a status bar (ammo, health, weapons, kills), and a level-complete screen with kill, item and time stats.
- Sound effects synthesized with the Web Audio API.

A bigger second version is in progress: three levels, music, an Esc menu, keycards, secrets, an automap, armor, barrels and new graphics. The full plan is in [TODO.md](TODO.md).

## Controls

| Key | Action |
|---|---|
| Click the panel | Start playing and capture the mouse |
| W A S D | Move and strafe |
| Mouse, or Left and Right arrows | Turn |
| Click or Space | Fire |
| E | Open doors and press the exit switch |
| 1, 2 | Pistol, shotgun |
| Shift | Run |
| Esc | Release the mouse, then pause |

The game only listens to keys while its panel has focus. It pauses when you click elsewhere, switch windows or hide the panel, so nothing attacks you while you're typing in the chat. Fire isn't on Ctrl, because Ctrl+W is a Tinkr shortcut.

## Install

Copy the `infernal` folder into your Tinkr plugins folder (`~/.config/tinkr/plugins`). The folder name must stay `infernal`. Tinkr asks you to approve the plugin the first time it sees it.

Open it with **Ctrl+Alt+D**, with "Infernal: open" in the command palette, or from the "+" panel list.

## Settings

Under Settings > Plugin settings > Infernal:

| Setting | What it does |
|---|---|
| Sound effects | Turns sound on or off. |
| Volume | 0 to 100. |
| Mouse sensitivity | How fast the mouse turns you, 1 to 20. |

## Files

| File | What |
|---|---|
| `index.js` | The game: engine, enemies, weapons, HUD, sound and input. |
| `levels.js` | The three maps and their parser for the next version. It isn't used by the game yet. |
| `plugin.json` | The manifest and settings. |
| `TODO.md` | Everything left to do for the next version. |
