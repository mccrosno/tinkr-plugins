# infernal-dev

Test and build scripts for Infernal 0.3, the game in [`infernal/extended`](../infernal/extended/) (the "Infernal 0.3" panel). They aren't part of the plugin, and you don't need them to play it. Keep this folder next to `infernal/`: every script reaches the game through `../../infernal/extended/`, and the engine tests read the plugin's `plugin.json` one folder above it.

They don't cover the 0.2 game (`infernal/` itself) or v3 (`infernal/v3/`); v3's tests are described in `infernal/TODO.md`.

They are plain ES modules with no dependencies. Run them with Node (`node file.mjs`) or Bun (`bun file.mjs`) from the script's own folder. Generated files (`.wav`, `.png`, `levels.out.js`, `validate.out.txt`, the `.edge` browser profile, the engine test's `stub/` and `hybrid/` copies) are ignored by git.

| Folder | Script | What |
|---|---|---|
| `engine` | `test.mjs stub` / `test.mjs real [seed]` | Runs the game in a fake browser (`fakebrowser.mjs`): rendering, weapons, enemies, triggers, and random play through all four levels. `stub` uses the stand-ins in `stub-src/`, `real` the shipped files. |
| | `triggers-real.mjs` | A short check of the real levels' triggers. |
| `levels` | `build.mjs [--install]` | Builds `levels.js` from the maps in `lv0.mjs` to `lv3.mjs` (drawn with `lib.mjs`) and the parser in `parser.part.js`. Writes `levels.out.js`, or `../../infernal/extended/levels.js` with `--install`. |
| | `validate.mjs [--installed]` | Walks every map from the start (keys, traps and triggers) and reports anything unreachable or misplaced, with an ASCII render and the ammo and health tally (`tally.mjs`). Exits with 1 on any failure. Reads `levels.out.js`, or the shipped `levels.js` with `--installed`. |
| `music` | `test-audio.mjs` | Tests `audio.js` and `music.js`: rendering, looping, aborting and disposing. |
| | `test-render.mjs [n ...]` | Renders the four tracks (or the ones given), checks them numerically and writes `trackN.wav` to listen to (`NOWAV=1` skips writing). |
| | `stems.mjs`, `debug-layers.mjs`, `debug-seam.mjs`, `hf.mjs`, `tune.mjs` | Small tools used while tuning the music. |
| `sfx` | `test-sfx.mjs` | Renders every sound effect and checks it numerically, and writes the new ones (and `_all-new.wav`, all of them in a row) as WAVs. |
| | `check-names.mjs` | Checks that every sound named in `../infernal/extended/SPEC-v3.md` exists in `sfx.js`. |
| `art` | `render.sh [part ...]` | Draws parts of `art.js` (`enemies`, `boss`, `ingame`, `weapons`, `tex`...) from `preview.html` to PNGs with headless Edge. The Edge path is the Windows one; change `EDGE` elsewhere. |

A quick check before committing a change to Infernal:

```sh
cd engine && node test.mjs real && cd ../levels && node validate.mjs --installed && cd ../sfx && node check-names.mjs
```
