# Infernal

A first-person shooter in the style of DOOM, running in a [Tinkr](https://github.com/mccrosno/tinkr-plugins) panel. It's an homage built from scratch, not a port: every texture, monster, weapon, sound and song is generated in code, and nothing is taken from the original game. The sound effects are made with [ZzFX](https://github.com/KilledByAPixel/ZzFX) by Frank Force (MIT license).

## What's in it

- **Act 1**: four levels (Outpost, Barracks, Foundry and Hell Gate) with ledges, stairs and pits, ending in a fight with a boss, the Warden.
- **A WebGL2 engine** with heights, jumping and dashing, and baked room light with flickering candles and braziers.
- **Fist, pistol and shotgun.** The shotgun is found in Barracks. A punch sends a fireball or the Warden's orb back where it came from.
- **Keycards, secrets and traps.** Cracked walls hide secrets. Lava burns while you stand in it but never kills outright, and enemies walk around it.
- **The Warden** fights in three phases, and every attack warns you first: strafe between its bolts, dash through its rake (the runes on the floor show where it starts), jump its rings of fire, step out of its rune circles, and punch an orb back to break its shield.

The title screen offers Continue, New game and Level select, and Left and Right change the difficulty. Progress is saved after each level, and each level has three marks to earn: beat the par time, kill everything, find the secret. Dying returns you to the last checkpoint. Every level starts with its own kit, so nothing carries over.

## Controls

| Key | Action |
|---|---|
| Click the panel | Start playing and capture the mouse |
| W A S D, or Up and Down arrows | Move and strafe (the arrows move forward and back) |
| , and . | Strafe (for arrow-key players) |
| Mouse, or Left and Right arrows | Turn |
| Mouse, or R and F | Look up and down |
| Click or Z | Fire |
| Space or X | Jump |
| Shift or C | Dash (two charges) |
| E | Open doors and press switches |
| 1, 2, 3 | Fist, pistol, shotgun |
| Mouse wheel, Q | Next weapon, last weapon |
| Tab or M | Automap |
| P | Show frames per second |
| Esc | Menu |

The game only listens to keys while its panel has focus. It pauses when you click elsewhere, switch windows or hide the panel. Fire isn't on Ctrl, because Ctrl+W is a Tinkr shortcut.

## Install

Copy the `infernal` folder into your Tinkr plugins folder (`~/.config/tinkr/plugins`). The folder name must stay `infernal`. Tinkr asks you to approve the plugin the first time it sees it. It needs WebGL2.

Open it with **Ctrl+Alt+D**, with "Infernal: open" in the command palette, or from the "+" panel list.

## Settings

Under Settings > Plugin settings > Infernal, or from the Esc menu (the two stay in sync): music volume, sound volume, mouse speed, keyboard turn speed, invert mouse, vertical aim assist, difficulty, detail, view bob and screen shake.

## Files

| File | What |
|---|---|
| `index.js` | Registers the panel and the command. |
| `v3/` | The game: `play.js` (the panel), `game.js` (rules), `sim.js` (movement), `render-gl.js` (drawing), `levels.js` (Act 1), and the enemies, art, sound and music. |
| `art.js` | Textures, sky and sprites shared with `v3/`. |
| `audio.js`, `sfx.js`, `zzfx.js` | Playing and generating sound. `zzfx.js` is the sample builder from ZzFX 1.4.0 (MIT license, Frank Force). |
| `levels.js` | The parser that turns a map into grids. |
| `plugin.json` | The manifest and settings. |
