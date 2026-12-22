# Horde: handoff

Where things stand, so the work can carry on from another device. (The player-facing description is in `README.md`.)

## What the game is

**Hallow's End**: a roguelike survivor game in a Tinkr panel, set in a graveyard on Halloween night. Content (names, stats, text) is in `data.js`, the simulation in `game.js`, drawing in `render.js`, screens in `index.js`.

## The art (done in 0.4.0)

Every sprite is a Pixel Studio character named `Horde <Name>` in the style kit "Hallow's End" (dark graveyard palette, 1px near-black outline `#0d0810`, light from the top left, warm glow for enemies, cool glow for heroes). Each faces RIGHT and has an `idle` animation of 2 frames.

All 20 are drawn (the last four, archer, hound, necromancer and knight, were added in 0.5.0 at 26x32, 34x22, 28x34 and 32x38): ghost, bat, zombie, spider, rats, scarecrow, pumpkin, gravedigger, reaper (enemies); ember, sexton, wisp (heroes); soul, reliquary, thurible, sickle (props).

Pipeline: edit a sprite in Pixel Studio (`studio_open` the file in `art/sprites/`), `studio_save` it back to `art/sprites`, `studio_export` it to `art`, then run `node tools/build-art.mjs` to repack `art.js` (data URIs, so the plugin has no file loading at run time).

**One scale for everything.** `ART_UNIT` in `creatures.js` (4/3 world units per art pixel) is used by enemies, heroes and props. Never tune a single creature's scale; to make something bigger, give it a bigger canvas. `ART_UNIT = PX / SS` so cached art pixels land on whole sprite pixels and stay crisp. On-screen size of a sprite is canvas px x 4/3. Hitboxes (`ER` in `data.js`) were not changed.

Canvas sizes: bat 28x20, rats 26x18, spider 34x26, ghost 26x28, zombie 32x36, scarecrow 32x36, pumpkin 24x24, gravedigger 60x64, reaper 68x72; ember 22x28, sexton 24x30, wisp 24x30; soul 14x18, reliquary 22x22, thurible 18x26, sickle 24x24.

`art/handoff/*.md` are the earlier drawing agents' notes; they are out of date now.

## Weak spots worth another pass

- Bat frame 2 wing is a plain dark shape; Wisp ribbons and hand-wisps are thin; Thurible glow bands are blocky, not flame-shaped; Scarecrow side tufts are cluttered; Gravedigger coat is still one big mass between details.
- Not yet checked by hand: real mouse play, the narrow (360 px) layout, the "Claude is done" banner during a run, and sound.

## Notes for the next session
- Enemy kinds: 0-6 regular, 7-8 bosses, 9-12 archer, hound, necromancer, knight. Use `isBoss(kind)` from `data.js`, never `>= 7`.
- Files are CRLF in the working copy and LF in git; edit scripts must detect the line ending.
- Do not use `change_layout` or the browser tools from a background chat: they act on the chat on screen. Check visuals with the `screenshot` tool and `panel: "horde.panel"`.

## Handy commands

- Headless balance check: `node tools/sim.mjs 5 0.3 ember 0 1 smart`
- Screenshot the panel without opening it on screen: the `screenshot` tool with `panel: "horde.panel"` after `reload_plugin horde`.
