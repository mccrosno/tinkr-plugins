# Voxel Valley: developer notes

State as of 2026-12-04, version 0.17.0. This folder holds tests and measuring scripts; the plugin
itself is in `../voxel-valley/`. The to-do list lives in a separate planning document, which
replaced `TODO.md` and `ROADMAP.md`.

Tinkr runs the copy in its own plugins folder (`~/.config/tinkr/plugins/voxel-valley`), not this
one, so changes have to be copied across. Files here use CRLF line endings on Windows.

## Testing and releasing

```bash
bun test ./voxel-valley-dev/            # 206 tests
VV_DIR=<path> bun test ./voxel-valley-dev/   # most files can test another copy
```

To release:

1. Check the running copy matches the last release (`diff -rq --strip-trailing-cr -x .tinkr`), so no
   outside edit gets overwritten.
2. Raise `version` in `plugin.json`.
3. Keep a copy of the running folder, to go back to.
4. Copy `voxel-valley/*.js`, `plugin.json` and `README.md` over it, then reload the plugin.

The tests run without a browser, so they can't catch shader or drawing mistakes. Look at the game
after changing anything in the drawing code.

## How drawing works

- `world.js` generates chunks (16 × 64 × 16) and `meshChunk` builds six vertices of eight floats per
  face. Its output is pinned by `mesh.test.js` against `mesh-baseline.json`. After changing world
  generation or meshing **on purpose**, record it again with `bun voxel-valley-dev/mesh-hash.js record`.
- `pack.js` turns that into four 16-byte corners per face, drawn through a shared 32-bit index list.
  A chunk's faces are sorted by direction and by whether any light reaches them, so `visibleRuns`
  can leave out faces looking away, and unlit ones beyond 64 blocks when you're above ground.
- `lod.js` builds the distant land from the height and biome functions, without generating chunks.
  Player edits and structures other than watchtowers don't appear in it. Its surface and tree rules
  are copies of those in `generate()`; `lod.test.js` compares the two.
- `perf.js` is the F3 readout and the view test.
- One shader draws both packed meshes (`bindPacked`) and the float meshes rebuilt every frame
  (`bindMesh`: particles, creatures and so on).

## Measuring scripts

`bench.js` and `mesh-bench.js` time generation and meshing. `mesh-spend.js` and `mesh-geometry.js`
show where triangles go. `lod-bench.js`, `lod-breakdown.js` and `lod-preview.js` (renders a PNG
without a browser) are for the distant land. They were written before packing, so their memory
figures describe the unpacked format.

## Last readout (0.16.0, integrated graphics)

60 fps, 95% of frames under 17.0 ms, worst 18.2 ms; our code 1.9 ms a frame. View distance 12 with
distant land to 32: 93 chunks drawn, 142k near and 136k far triangles, 79k left out, 336 draw calls,
31 MB of chunk shapes. Graphics: AMD Radeon 860M (integrated). View distance 24 has not been measured.

## Not yet checked by playing

- View distance 24.
- The Groundwork stage (all written after 0.16.2; stairs, a door and a ladder were walked with vv_panel script in the test world and worked, the rest is untried): slabs, stairs, posts,
  glass panes, doors and ladders (how they look, collide, are aimed at, placed, and how a door opens and a
  ladder climbs); the recipe book's search, "Uses" mode and group buttons; a tool's name and charms (stored,
  but nothing lets you set them yet); creature data in mobs.js. Check each in the game, especially the
  stair stepping, daylight under slabs, and the new block icons.
- Whether autosaving during play (added in 0.16.2) ever releases the mouse or stutters.
- The chest and furnace screens and backup export/import (added in 0.14.0).
- Climbing out of water (0.14.1; tested in code only).
- Whether raw mouse input helps with choppy turning. A game running at 60 frames a second on a
  75 Hz screen would stutter, which may be the cause.

## Ideas for next

1. Distant land looks: average colours instead of one texel, some grain, a faded handover.
2. Builds and villages in the distance: shrink visited chunks and keep them.
3. Chunk building on a background thread, if Tinkr allows module workers (untested).
4. If draw calls become the limit at 24: combine neighbouring chunks into shared buffers.
5. Packing costs about 0.4 ms a chunk and could be made faster.
