# Lavender Synthwave

A "riced Linux" theme for [Tinkr](https://github.com/mccrosno/tinkr-plugins): frosted glass panels over an animated synthwave sunset, gradient window borders, a status bar, a visualizer, a neofetch-style screen in new terminals, and optional CRT scanlines.

## What you get

- **Frosted glass.** Panels are see-through with a blur, so the wallpaper shows behind them. The editor and terminal are kept less transparent so code stays readable.
- **Animated wallpaper.** A synthwave sunset, a grid with stars, a nebula, or your own picture.
- **Gradient borders.** A spinning gradient on the focused window, on every window, a still gradient, or none. Optional neon glow.
- **Status bar and visualizer.** A strip above the message box with bars that bounce while Claude works. The bars react to activity, not sound.
- **Terminal fetch screen.** A neofetch-style banner in new PowerShell terminals while the theme is on.
- **CRT scanlines.** Optional, with adjustable strength.
- **Five palettes:** Lavender Dusk (default), Neon Outrun, Miami Night, Ultraviolet and Pastel Vapor. A command cycles through them.

## Requirements

- Tinkr 0.4.0 or newer.
- Windows PowerShell for the terminal fetch screen. It uses the `pty:startup` permission to run `startup.ps1` in each new terminal.
- Optional: a Nerd Font such as FiraCode Nerd Font. Without one the theme falls back to JetBrainsMono Nerd Font, Cascadia Code, then Consolas.

## Install

1. Copy the `lavender-synthwave` folder into your Tinkr plugins folder (`~/.config/tinkr/plugins`). The folder name must stay `lavender-synthwave`.
2. Approve the plugin when Tinkr asks.
3. Pick **Lavender Synthwave** in the Appearance panel. The theme only applies while it is selected.

## Settings

Everything is under Settings > Plugin settings, or run the "Lavender Synthwave: settings" command.

| Setting | What it does |
|---|---|
| Palette | One of the five palettes. |
| Custom main / second color | Override the palette's colors with a hex code or color name. |
| Glass see-through, Editor and terminal see-through | How much wallpaper shows through panels. |
| Frost blur, Gap, Corner rounding | Window spacing and shape. |
| Window borders, width, spin time, Neon glow | Gradient border style and speed. |
| Wallpaper, Animate, Brightness | Which wallpaper, whether it moves, and how bright it is. |
| Monospace font | Everywhere, bars/tabs/code only, or leave Tinkr's fonts. You can name any installed font. |
| Status bar, Visualizer, Fetch screen, Scanlines | Turn each extra on or off. |

If Tinkr feels slow or your laptop runs warm, turn off "Animate the wallpaper".

### Using your own wallpaper

Copy an image (PNG, JPEG, WebP, GIF or SVG) into the `lavender-synthwave` folder, set Wallpaper to "My own picture", and enter the file name in "Own picture file". Only plain file names inside the plugin folder are accepted.

## Files

| File | Purpose |
|---|---|
| `plugin.json` | Manifest: name, permissions and the settings list. |
| `index.js` | Registers the theme and commands, and applies settings. |
| `palette.js` | The five palettes and color parsing. |
| `style.js` | The theme's CSS. |
| `wallpaper.js` | The animated wallpapers. |
| `deck.js` | The status bar and visualizer. |
| `startup.ps1` | Runs in each new PowerShell terminal and calls `fetch.ps1`. |
| `fetch.ps1` | The terminal fetch screen. Run it with `-Force` to try changes. Keep it plain ASCII, because Windows PowerShell 5.1 misreads other characters. |
