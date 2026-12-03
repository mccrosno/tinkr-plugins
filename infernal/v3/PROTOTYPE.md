# Infernal v3: the contract

> Tests now live in `infernal-dev/v3/`; the `%TEMP%` paths below are history.

This is phase 1 of the v3 plan: one test room in a WebGL renderer, with heights, jumping, dashing and
mouse look. The design is in the "Infernal: Design Plan v3" doc; this file holds everything the code
needs. Every module below is written against these interfaces, so keep them exactly as written. If one
has to change, say so in your report instead of quietly changing it.

## Ground rules

- Plain ES modules, no build step, no dependencies, relative imports only (`../art.js`, `./world.js`).
  No Node APIs in plugin code. JSDoc for types.
- Don't edit `../index.js`, `../levels.js`, `../art.js`, `../audio.js`, `../sfx.js`, `../zzfx.js`,
  `../plugin.json` or `./world.js` unless your task says so. Tinkr reloads the plugin whenever a file it
  loads changes, and the v0.2 game must keep working.
- Tests and scratch files go in `%TEMP%\infernal-v3-test\` (Git Bash:
  `/tmp/infernal-v3-test/`), never in the plugin folder. Node 24 is installed. Headless Edge is at
  `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`.
- Respect reduced motion: no landing dip or view bob when it's on.

## Conventions

- x grows east (map column), y grows south (map row), z is up. One cell is 1 unit wide.
- Yaw 0 looks toward +x and yaw pi/2 toward +y, as in v0.2 (`dir = (cos yaw, sin yaw)`).
- Pitch is positive when looking up, clamped to plus or minus 60 degrees.
- Heights are absolute world z. The test room's main floor is at z = 1; its pit is at z = 0.
- Player: radius 0.25, height 0.8, eye 0.66 above the feet.

## `v3/world.js` (written)

`parseWorld(def)` returns a `World`:

| Field | What |
|---|---|
| `mw`, `mh`, `n` | Map width, height, cell count. Index = `y * mw + x`. |
| `tile`, `tex` | As in `../levels.js` (`T.FLOOR`, `T.WALL`, ...). `tex` indexes `buildTextures().walls`. |
| `floorH`, `ceilH` | Float32Array per cell, absolute z. Unused for wall cells. Outdoor cells have no ceiling. |
| `outdoor` | 1 where the cell is open to the sky. |
| `floorTex`, `ceilTex` | Index into `buildTextures().floors` / `.ceils` per cell (lamp cells use the lamp texture). |
| `lampCell` | 1 where a ceiling lamp is (drawn full bright). |
| `light` | Float32Array per cell, about 0.3 to 1.2: baked light, multiply colors by it. |
| `things` | `[{ ch, x, y, z }]`, the map's things (`c` cultist, `f` fiend, `o` barrel, `l` torch, items). |
| `start` | `{ x, y, z, yaw }`. |
| `stepTex` | Wall texture index for the faces of steps and ledges. |
| `skyWallTop` | How high a wall beside an outdoor cell reaches. |
| `fog`, `fogDensity` | Fog color `[r, g, b]` in 0..1, and density for `1 - exp(-d * density)`. |

Also exported: `PROTO_LEVEL` (the test room), `isWallCell(world, i)`, `cellIndex(world, x, y)` (-1
outside), `decodeHeight`, `encodeHeight`, `T`.

## `v3/sim.js` (pure, no DOM)

```js
export const TUNING = { /* every number below, so it can be tuned in one place */ }
export function createSim(world) // -> sim, with sim.player at world.start
export function stepSim(sim, dt, input) // -> array of event names this step
export function viewOf(sim, reducedMotion = false) // -> { x, y, z, yaw, pitch } with z = eye height in world z
```

`input` for one frame:

```js
{
  forward: -1..1, strafe: -1..1,  // strafe + is to the right
  turn: -1..1,                    // keyboard turning, + turns right (yaw increases)
  look: -1..1,                    // keyboard look, + looks up
  mouseDX: 0, mouseDY: 0,         // pixels moved since the last step (DY + means the mouse moved down)
  jump: false, dash: false,       // true only on the frame the key went down
  settings: { mouseSpeed: 6, keyTurnSpeed: 10, invertMouse: false },
}
```

`sim.player`: `{ x, y, z, vx, vy, vz, yaw, pitch, onGround, dashCharges, dashing, eyeOffset, landDip }`.
`z` is the feet. `dashCharges` is a float from 0 to 2 (the HUD draws two pips). `eyeOffset` smooths a
step up so the camera glides instead of snapping. `landDip` is 0..1 after a hard landing.

Events: `'jump'`, `'land'` (after a fall of more than 0.5), `'dash'`, `'step'` (stepped up a ledge).

Movement rules:
- Running is always on: 5 cells per second, with quick acceleration on the ground (reach full speed in
  about 0.08 s) and 60% of that control in the air.
- Gravity 18 cells per second squared. A jump reaches about 1.1 cells above where it started, so a
  ledge 1.0 high can be climbed. Coyote time 0.1 s (a jump still works just after walking off a ledge),
  and a jump pressed up to 0.1 s before landing still happens.
- Steps up to 0.3 are climbed automatically while on the ground. No fall damage.
- Dash: about 2.5 cells over 0.15 s in the move direction (forward if not moving), keeps you level in
  the air for its duration, two charges, each recharging in 1.2 s (one at a time). Not invulnerable.
- Mouse: yaw += mouseDX * 0.0004 * mouseSpeed; pitch the same with DY (inverted when invertMouse is
  off, so moving the mouse up looks up).
- Keyboard turning: 2.6 rad/s at keyTurnSpeed 10, scaling linearly (keyTurnSpeed / 10). For the first
  0.15 s of a held turn it runs at 40% speed, so a tap aims finely. Keyboard look: 1.6 rad/s.
- Collision: the player is an upright cylinder (treat it as a square of half-width 0.25 against the
  grid, moved one axis at a time like v0.2's `move`). A cell blocks the player if it's a wall cell, if its
  floor is higher than the feet by more than the step height (more than 0 while in the air, unless
  the feet are within 0.3 of it and falling or level, which lets you land on a ledge you jumped at),
  or if its ceiling is below `max(feet, cell floor) + height`. Ceilings stop upward velocity.
- Standing height is the highest floor under any of the four corners of that square.
- Substep so nothing moves more than 0.1 per step (dashes are fast), and clamp dt to 0.05.

## `v3/render-gl.js`

```js
export function createRenderer(canvas, world, art) // -> renderer; throws an Error if WebGL2 is missing
// art = { textures: buildTextures(), sprites: buildSprites() } from ../art.js
renderer.resize(width, height) // the canvas's pixel size (the internal resolution); sets viewport and projection
renderer.render(view, scene)
// view  = { x, y, z, yaw, pitch, time }
// scene = { sprites: [{ x, y, z, name, scale, bright }], lights: [{ x, y, z, color: [r, g, b], radius, intensity }] }
renderer.lost        // true while the WebGL context is lost
renderer.dispose()
```

- WebGL2. Build one static mesh from the world at creation: a floor quad per non-wall cell at
  `floorH`, a ceiling quad per indoor cell at `ceilH`, a wall quad wherever two neighboring open cells
  have different floors (from the lower floor to the higher, facing the lower cell, textured with
  `stepTex`) or different ceilings (from the lower ceiling to the higher, facing the cell with the
  higher ceiling), and a wall quad on each face of a wall cell that touches an open cell (from that
  cell's floor up to its ceiling, or to `skyWallTop` if it's outdoor), textured with the wall cell's `tex`.
- Textures from `art.textures`: `walls`, `floors`, `ceils` are 64x64 `Uint32Array` pixels in RGBA byte
  order (upload `new Uint8Array(arr.buffer)` as RGBA). Put them in a `TEXTURE_2D_ARRAY`, NEAREST
  filtering, tiled by `fract`. Wall texture v follows world z, so one cell of height is one repeat.
- The sky is drawn behind everything, in three layers worked out from the view direction: a color
  gradient by height; clouds from `art.textures.clouds` (64 x 64 gray noise that tiles) laid on a flat
  ceiling far overhead; and `art.textures.skyline`, the `SKY_W` x `SKY_H` (256 x 100) mountains
  (transparent above the ridges), wrapping twice around the circle, from the horizon at its bottom row
  up to 40 degrees. Don't wrap anything that reaches overhead by compass angle: it squeezes to a point
  straight up. (`art.textures.sky` is v0.2's picture and v3 doesn't use it.)
- Light: upload `world.light` as an R8 or R16F texture of `mw x mh` and sample the cell a fragment is
  in (walls sample the open cell in front of them, offset half a cell along the normal). Lamp ceiling
  cells are full bright. Add up to 16 dynamic point lights from `scene.lights` (falloff
  `(1 - d / radius)^2`). Then fog: `mix(color, fog, 1 - exp(-dist * fogDensity))`.
- Field of view: vertical 64 degrees, but if that makes the horizontal one wider than 110 degrees,
  narrow the vertical so the horizontal is 110.
- Sprites: upright billboards that turn around z to face the camera, alpha-tested at 0.5 (no sorting
  needed). `art.sprites[name]` is `{ s, d }`: an `s x s` square of RGBA pixels (s is 64 or 96), with the
  feet at the bottom center. `scale` is the sprite's height in cells and the width equals the height.
  Lit by the cell light at their position plus dynamic lights, or full bright when `bright` is set.
- The canvas's pixel size is the low internal resolution. CSS stretches it with
  `image-rendering: pixelated`, which gives the chunky look for free, so no framebuffer is needed.
- Context loss: `preventDefault()` on `webglcontextlost`, set `lost`, rebuild every GPU resource on
  `webglcontextrestored`. `render` does nothing while lost.

## Modules

The prototype panel (`proto.js`) is gone; the game replaced it. Ground rules and conventions above
still apply.

| Module | What |
|---|---|
| `levels.js` | The levels v3 plays: v0.2's maps with ceiling heights. Optional `heights` and `ceils` grids. |
| `game.js` | The rules, pure: `createGame({ levels, settings, rng })`, then `step(dt, input)`. Anything outside has to react to comes out of `drainEvents()` as `sfx`, `level` or `release`. |
| `hit.js` | Pure 3D rays through the grid, line of sight, and ray against an upright cylinder. |
| `check.js` | Pure map checker: `checkLevel(def)` returns a list of problems. |
| `enemies.js` | Pure: each enemy's numbers and behaviour, the Warden included. |
| `progress.js` | Pure: the saved levels, marks and best times (a JSON string under the unlisted setting `progress`). |
| `art3.js`, `sfx3.js` | Act 1's sprites, secret-wall cracks and sound effects. |

Phase 3's level format, names and sizes are in `ACT1.md`. Running jumps clear gaps of 4 cells; 5 or 6 need a dash. A thing takes its floor type from the character to its left.
| `hud.js` | The flat layer, always 200 lines tall: weapon, status bar, automap, screens, menu. |
| `play.js` | `mountPlay(api, el, panelCtx)`: input, frame loop, settings, sound, and joins the rest. |

Doors: `world.door[i]` runs from 0 to 1, and a door can be passed at 0.9 (`DOOR_PASSABLE`). The
renderer's static mesh treats door cells as open and rebuilds the door slabs every frame.
`renderer.setWorld(world)` changes level.

Enemies climb steps up to 0.3 and drop off ledges, but don't jump. `sim.player.blocker(x, y)` is how
the game makes bodies solid to the player.

## `../index.js` and `../plugin.json` (integration, done last)

- A second panel `proto` ("Infernal v3") imports `./v3/play.js` dynamically, so a broken v3 can't
  stop the v0.2 game from loading, with a command `openProto` ("Infernal: open v3").
- Add settings `keyboardTurnSpeed` (number 1 to 20, default 10), `invertMouse` (boolean, default
  false), `aimAssist` (boolean, default true) and `detail` (select 200 / 300 / 400 lines, default 300).
