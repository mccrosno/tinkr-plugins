# Pixel Studio

A panel for [Tinkr](https://github.com/mccrosno/tinkr) to draw and animate pixel art, by hand or together with Claude. Characters are kept in the plugin's own data, so closing the app loses nothing.

It needs Tinkr 2.2.0 or newer. No sprites come with it.

## What it does

- **Draw:** pencil, eraser, fill, line, mirror, undo and redo, a palette from the sprite's style kit, a grid, and an actual-size overview.
- **Zoom and pan:** scroll the wheel (or use the buttons, `+`, `-`, `0`) to zoom toward the pointer; the Pan tool, Space, or the middle button moves around. The overview in the corner never grows past 88px and shows a box for the part in view; click or drag it to jump. Claude can zoom too: `studio_look` view "zoom" with a box.
- **Tabs:** right-click a tab (open or not) to open, rename, duplicate, save, export or delete it. The tab strip has a visible scroll bar. In a small panel the secondary buttons fold into a "more" menu.
- **Closing tabs:** the x on a tab, or "Close tab" in its right-click menu, closes it without deleting anything. The "…" menu has "Close all tabs" and a "Reopen" entry for each closed sprite. Claude can do the same with `studio_close` and `studio_open`.
- **Tiles:** the Tile button (grid icon) repeats the sprite 3×3 and again shifted half a tile with pink lines on the seams, and says how visible the seam is. For Claude: `studio_look` view "tile", the `wrap DX DY` draw command (a shift that wraps round), and a kit setting `tileable` that adds the tiled picture and a seam check to every draw.
- **Block borders when turned (0.5.0):** for square tiles the tile view and the `tileable` check also score how visible the borders are if every block is turned a random quarter turn, the way Voxel Valley's ground blocks are (it uses the game's own hash, so the picture and number match the game). The score is brightness jump across a block border over the jump inside a block: 1.0 or less is invisible, over 1.08 is flagged. Big smooth shapes and lone bright or dark pixels fail; fine grain and pebble-size shapes pass. A kit can switch it off with `turnCheck: false`, for tiles that are never turned.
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
| `studio_close` / `studio_open` | Close tabs (nothing is deleted) and reopen them, or load a `.sprite.json` from the open folder. |
| `studio_save` | Writes sprites as `.sprite.json` (art, kit, reference), into the plugin's data folder or a folder in the open one. |
| `studio_window` | Opens another Pixel Studio panel on one character. |
| `studio_export` | Writes a sprite sheet and a JSON map into the open folder. |

### The process is enforced

`studio_draw` makes Claude work the way pixel artists do, instead of writing the whole sprite in one go:

1. **Rules first.** The first draw of a session is refused until Claude has read the `process`, `silhouette`, `lines`, `color` and `light` topics of `studio_guide`.
2. **Named steps, none required.** Every draw names its step: `silhouette`, `flat`, `face`, `shading` or `cleanup` (or `fix`, for changing finished work). Steps can be skipped: a rock needs no face, a tile no silhouette step.
3. **Look before moving on.** Going to a later step needs a `studio_look` with the `compare` view after the last edit: before and now, silhouette and grayscale values.
4. **Locked palette.** Colors must be in the character's style kit. A new color is refused until it is added with `studio_kit`.
5. **Feedback each time.** Every result carries a checklist for the step just drawn, the silhouette (first step) or grayscale values (later steps), and pink boxes on the pixels the edit changed (up to 40).

**Per kit, in the Kit view or with `studio_kit`:** *Outline warning* (`outline_check`) turns off the "edge pixels lack the outline" check, for styles with no outline, a selective one or colored ones. *Lock the palette* (`palette_lock`) lets Claude draw colors that aren't in the kit and stops the off-kit warning, for sketching or styles with many colors. Both are on unless a kit turns them off.

**Lessons.** Claude keeps a short list of what went wrong before (`studio_lesson`, shown after the rules every time it reads `studio_guide`). *General* lessons are checks that hold in any style, such as comparing grayscale values or viewing the whole picture at actual size; they may not name specific colors. A preference for one look is saved against a *kit* and only shows while a character of that kit is on screen, so no style gets pushed onto the others. A near copy of an existing lesson is refused (edit it instead), and each list has a cap, so it stays short enough to be read. Open the lightbulb button to read, edit, add or delete them. They live in `lessons.json` beside the studio file, which starts from a few seed lessons.

What this session has done is forgotten when the plugin reloads, so Claude reads the rules again. Art that existed before counts as finished, so editing it starts at `fix`.

Tinkr asks before each tool call. On the approval card, the plug icon allows all of this plugin's tools for the rest of the chat; the card comes back after a plugin reload or in a new chat. When several chats draw at once, each should name its character in every call.

## Settings

| Setting | Default | |
|---|---|---|
| Size of a new canvas | 32 | 4 to 128 on a side |
| Show the pixel grid | on | |

## Permissions

`agent` (to hand pictures and a draft to the chat), `agent:tools` (to offer Claude the tools above) and `fs` (to save and export files).
