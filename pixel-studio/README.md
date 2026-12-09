# Pixel Studio

A panel for [Tinkr](https://github.com/mccrosno/tinkr) to draw and animate pixel art, by hand or together with Claude. Characters are kept in the plugin's own data, so closing the app loses nothing.

It needs Tinkr 2.2.0 or newer. No sprites come with it.

## What it does

- **Draw:** pencil, eraser, fill, line, mirror, undo and redo, a palette from the sprite's style kit, a grid, and an actual-size view.
- **Animate:** several animations per character, frames shown as thumbnails, onion skin, play, and a speed in frames a second.
- **Style kits:** a shared palette (colors by material, darkest first), outline color, where the light comes from and style notes, so a set of sprites keeps looking alike. Checks flag colors outside the kit and edge pixels without an outline.
- **Compare:** before and now, silhouette, grayscale values and a reference picture side by side, and a lineup of every character.
- **Files:** open and save sprite files, open PNGs, and export a PNG sheet (one row per animation).
- **Several panels:** "Open another" in the panel's menu opens a copy that keeps its own character, animation and frame. All copies share the artwork, so an edit shows in each. The first panel is the one Claude's tools follow.

## With Claude

The plugin gives Claude tools to work in the studio, and a short guide to pixel art to read first:

| Tool | What it does |
|---|---|
| `studio_status` | Lists characters, animations and kits. |
| `studio_guide` | The pixel art rules, by topic. |
| `studio_new` | Makes a character on an empty canvas. |
| `studio_kit` | Makes or changes a style kit. |
| `studio_draw` | Draws on a frame (pixels, lines, shapes, layers) and returns an enlarged picture with the checks. |
| `studio_look` | Looks without changing: a frame, a compare view, all frames or a lineup. |
| `studio_frames` | Adds, copies or deletes frames, makes animations, sets speed, undoes and redoes. |
| `studio_reference` | Sets the reference picture a character is drawn from. |
| `studio_trace` | Shrinks the reference onto the canvas as a start to clean up by hand. |
| `studio_window` | Opens another Pixel Studio panel on one character. |
| `studio_export` | Writes a sprite sheet and a JSON map into the open folder. |

Tinkr asks before each call. When several chats draw at once, each should name its character in every call.

## Settings

| Setting | Default | |
|---|---|---|
| Size of a new canvas | 32 | 4 to 128 on a side |
| Show the pixel grid | on | |

## Permissions

`agent` (to hand pictures and a draft to the chat), `agent:tools` (to offer Claude the tools above) and `fs` (to save and export files).
