# infernal-dev

Test and build scripts for Infernal: version 0.3, the game in [`infernal/extended`](../infernal/extended/) (the "Infernal 0.3" panel), and version 3 in [`infernal/v3`](../infernal/v3/) (the scripts in `v3/`, described at the end). They aren't part of the plugin, and you don't need them to play it. Keep this folder next to `infernal/`: every script reaches the game through `../../infernal/`, and the engine tests read the plugin's `plugin.json` one folder above it.

The 0.2 game (`infernal/` itself) has no tests of its own, apart from `v3/music.test.mjs` checking that its music is unchanged.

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

## v3 tests and screenshot tools (`v3/`)

Run the `.mjs` files with Bun or Node from `v3/`; they exit with 1 on a failure. Run all of them before committing a change to v3.

| Script | What |
|---|---|
| `check-levels.mjs` | The level checker on all four levels: keys, exit, secrets, soft locks. |
| `boss.test.mjs` | The Warden: every attack can be dodged, phases, and a bot that wins on each difficulty. |
| `pickups.mjs`, `lockdown.mjs`, `lava.mjs` | The shotgun pickup and ambush triggers, the Barracks lockdown, lava damage (also prints lava maps). They stand the player on fixed cells, so update them when a map moves. |
| `music2.test.mjs`, `music.test.mjs`, `sfx.mjs` | The composed score, that `../audio.js` still plays v0.2's music note for note (against `fixtures/audio-v02.js`), and the newer sound effects. |
| `map.mjs 0 1`, `steptime.mjs` | Print levels with their heights; time the game step. |
| `game-shot.sh out.png "level=1&x=..&y=..&yaw=..&pitch=..&setup=hounds|warden"` | Screenshots the real game (`play.html`, with a stand-in for Tinkr's API) in headless Edge. |
| `shot.sh out.png "hound_walk0,prop_brazier1" [scale] [W,H]` | Draws sprites (`sprites.html`). `textures.html` shows v3's textures. |
| `render.html` | Renders a track through the real audio engine and logs it as a WAV in base64. |

The shell scripts expect Edge at its Windows path; change `EDGE` elsewhere.

## Music lab (`music-lab/`)

Early synth prototypes for a heavier sound (`node render.mjs out.wav`, and `render2.mjs`, `render3.mjs`). Nothing in the game uses them.
