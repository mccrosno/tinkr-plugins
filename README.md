# tinkr-plugins

My plugins for [Tinkr](https://github.com/mccrosno/tinkr-plugins), the desktop app that combines a chat with Claude, an editor and a terminal. Each plugin lives in its own folder and has its own README with details and settings.

## Plugins

| Plugin | What it does |
|---|---|
| [clawd](clawd/) | A little pet that lives on the message box, dresses for what Claude is doing, and climbs, parachutes and gets flung around the window. |
| [flight-deck](flight-deck/) | Session telemetry for Claude: context usage, token mix, cache hits, estimated cost, tool calls, subagents, live activity and turn receipts and subscription usage. Needs Node.js. |
| [infernal](infernal/) | A first-person shooter in the style of DOOM, built from scratch: three levels, original monsters, an Esc menu, an automap and metal music, with all art and sound generated in code (effects made with ZzFX). |
| [lavender-synthwave](lavender-synthwave/) | A riced-Linux theme: frosted glass over an animated synthwave sunset, gradient borders, a status bar, a visualizer, a terminal fetch screen and CRT scanlines. |
| [weather](weather/) | A panel with current conditions, the next 24 hours and a 7-day forecast from Open-Meteo (no API key), for your current location or a place you set. |

## Installing a plugin

1. Copy the plugin's folder into your Tinkr plugins folder, `~/.config/tinkr/plugins` (on Windows, `C:\Users\<you>\.config\tinkr\plugins`).
2. Keep the folder name as it is. Tinkr requires it to match the `"name"` in the plugin's `plugin.json`.
3. Approve the plugin when Tinkr asks the first time it sees it.

Plugins can also be turned on and off from Tinkr's plugin settings. Themes such as lavender-synthwave are picked in the Appearance panel.

## Layout

Each plugin folder follows Tinkr's convention: a `plugin.json` manifest (name, version, permissions, settings) and an `index.js` entry point, plus any supporting files.

```
tinkr-plugins/
  clawd/
  flight-deck/
  infernal/
  lavender-synthwave/
  weather/
```
