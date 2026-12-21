# tinkr-plugins

My plugins for [Tinkr](https://github.com/mccrosno/tinkr), the desktop app that combines a chat with Claude, an editor and a terminal. Each plugin lives in its own folder with a README giving details and settings. To write your own, see Tinkr's [plugin guide](https://github.com/mccrosno/tinkr/blob/main/docs/plugins.md) and its [example plugins](https://github.com/mccrosno/tinkr/tree/main/examples/plugins).

## Plugins

| Plugin | What it does |
|---|---|
| [aurora-fjord](aurora-fjord/) | A theme: northern lights over snowy peaks and a still lake, with a log cabin, chimney smoke and panels of dark ice. |
| [chat-gallery](chat-gallery/) | A panel with every picture and HTML preview Claude showed in the chat and every picture you sent. Click one to see it full size. |
| [clawd](clawd/) | A little pet that lives on the message box, dresses for what Claude is doing, and climbs, parachutes and gets flung around the window. |
| [flight-deck](flight-deck/) | Session telemetry for the Claude, Codex, OpenCode or Grok chat on screen: context usage, token mix, cache hits, estimated cost, tool calls, subagents, live activity and turn receipts and subscription usage. Needs Node.js. |
| [graphify-map](graphify-map/) | A map of your code drawn from graphify's output: select a file to light up everything a change to it could break, mark what your branch changed, and spot hotspots and circular dependencies. Needs graphify. |
| [infernal](infernal/) | A first-person shooter in the style of DOOM, built from scratch: four levels with jumping and dashing, a boss fight, keycards, secrets and metal music, with all art and sound generated in code (effects made with ZzFX). Needs WebGL2. |
| [lavender-synthwave](lavender-synthwave/) | A riced-Linux theme: frosted glass over an animated synthwave sunset, gradient borders, a status bar, a visualizer, a terminal fetch screen and CRT scanlines. |
| [lot-map](lot-map/) | A live map of what Claude is doing: each tool call, model request and hook sends a pulse to its station. Needs Node.js. |
| [pixel-kitchen](pixel-kitchen/) | A cozy little pixel-art kitchen panel: click the stove, toaster, sink, fridge or cat. |
| [pixel-studio](pixel-studio/) | A panel to draw and animate pixel art, by hand or with Claude: style kits, checks, compare views and a lineup, a reference picture, several panels open at once, and tools for Claude. Needs Tinkr 2.2. |
| [voxel-valley](voxel-valley/) | A block-building survival sandbox in a panel: generated worlds, crafting and tools, hunger, villages, monsters and a boss, with all art and sound generated in code. |
| [weather](weather/) | A panel with current conditions, the next 24 hours and a 7-day forecast from Open-Meteo (no API key), for your current location or a place you set. |

## Installing a plugin

1. Copy the plugin's folder into your Tinkr plugins folder, `~/.config/tinkr/plugins` (on Windows, `C:\Users\<you>\.config\tinkr\plugins`).
2. Keep the folder name as it is. Tinkr requires it to match the `"name"` in the plugin's `plugin.json`.
3. Approve the plugin when Tinkr asks the first time it sees it.

Plugins can be turned on and off from the Plugins panel, and their settings are under Settings > Plugin settings. Themes (aurora-fjord and lavender-synthwave) are picked in the Appearance panel; their folders can go in `~/.config/tinkr/themes` instead, which is where Tinkr puts a theme it installs.

Tinkr's "Install from Git" installs a repository whose top folder is a plugin, so it can't install from this collection as a whole. Copy a folder as described above, or clone the repository and copy from it.

Some plugins need a newer Tinkr than others (Flight Deck and Pixel Studio need 2.2); a plugin that needs more than you have shows as failed, with the reason.

## Layout

Each plugin folder follows Tinkr's convention: a `plugin.json` manifest (name, version, permissions, settings) and an `index.js` entry point, plus any supporting files.

```
tinkr-plugins/
  aurora-fjord/
  chat-gallery/
  clawd/
  flight-deck/
  graphify-map/
  infernal/
  lavender-synthwave/
  lot-map/
  pixel-kitchen/
  pixel-studio/
  voxel-valley/
  voxel-valley-dev/   (tests, not a plugin)
  weather/
```
