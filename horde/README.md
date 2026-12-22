# Horde

A roguelike survivor game that lives in a Tinkr panel, to play while Claude works in another chat.

It is Hallow's End: Halloween night in an old churchyard, and you hold a lantern against what rises until dawn. Your weapons fire on their own; you steer, dodge and decide what to build. Souls level you up, level-ups pause the game and offer three upgrade cards, elite and boss reliquaries offer a choice of relics that react to what your weapons do, and a run ends at the final boss or when you fall. What you earn between runs (embers) buys small permanent upgrades and new heroes and weapons.

Open it from the panel list, or with the command **Horde: open the game**.

## Playing

- **Steer** with the mouse (the hero follows the pointer) or with WASD / arrow keys.
- **Dash** with a click or Space: a short burst of speed with a moment of invulnerability.
- **P** or Escape pauses. Leaving the panel with the mouse for about a second pauses too (switch off in settings).
- **Level-up**: pick with the mouse or keys 1 2 3. R rerolls, and Skip heals a little.
- **Reliquaries** come from elites and bosses. Each offers three relics; pick one. Relics react to statuses (burning, chilled, shocked, marked) and to events (kills, dashes, being hurt, standing still), and copies stack. Weapons no longer evolve.

## What is in it

- **3 heroes** (Ember the candle flame, Sexton the churchyard caretaker, Wisp the restless spirit), each with a different starting weapon and traits.
- **11 weapons** (Cinder, Thurible, Bell toll, Stormcall, Sickle, Starfall, Holy water, Murder of crows, Lantern beam, Tallow trail, Funeral chime), 8 levels each, 4 slots.
- **11 passives**, 5 slots, and **25 relics** with no slot limit: status makers (Tinderbox, Hoarfrost, Storm glass, Wax seal), things that read statuses (Kindled wick, Rime charm, Cracked mirror, Lightning rod, Cinder jar, Hex bag, Black candle, Jar of teeth, Grave salt, Coffin nail), event relics (Moth lantern, Rusted bell, Widow's veil, Spite doll, Hourglass, Passing bell, Hungry ghost, Nine lives, Gravedigger's spade) and two cursed ones (Devil's bargain, Tithe).
- **4 statuses**: burning, chilled, shocked and marked. Weapons only carry an element (fire: Cinder, Thurible, Tallow trail, Starfall, Flare; frost: Bell toll, Holy water, Funeral chime; lightning: Stormcall; hex: Lantern beam, crows) and apply nothing by themselves. A relic such as Tinderbox, Hoarfrost, Storm glass or Wax seal turns the element into a status, and other relics read the statuses.
- **11 creatures** (ghost, bat, zombie, spider, rats, scarecrow, jack-o'-lantern, skeleton archer, hellhound, necromancer, haunted knight), elite versions, and **2 bosses** (The Gravedigger at about 3:10, The Reaper at about 6:00). Archers, hounds and necromancers telegraph their attacks; a knight's shield soaks damage until it breaks. After the Reaper falls you can end the run at dawn or keep going into **Endless**, with a stronger boss every couple of minutes.
- **Curses** (after your first dawn): Glass, Swarm or Hunted make a run harder for more embers.
- **Heat 0 to 3** (Dusk, Midnight, Witching hour, All Hallows): win a run to unlock the next. Harder, and it pays more embers.
- **The Chapel**: embers unlock things to find, not stat ranks. Relics (the common ones are free; uncommon, rare and cursed ones are bought) join the pool a reliquary draws from, and weapons and heroes are new ways to start. A few boons change how you begin: Keepsake (start holding one or two unlocked relics), Armory (pick your starting weapon), extra rerolls, a second wind and more embers. Saves from before 0.7 get their old stat ranks refunded. Progress is saved in the plugin settings.

## The Claude tie-in

Needs the `agent` permission. Uses `api.agent.busy()`, `api.agent.onDidReceive` and `api.agent.onDidRunTool`, plus `api.app.onDidSendMessage` for the true start of a turn.

- While Claude works, the horde grows over about 100 seconds of work, and you earn up to 25% more experience. Idle Claude thins the horde out.
- A tool call starts a small pack of ghosts (at most one pack every 5 seconds). A finished tool drops a few souls near you (at most one shower every 2 seconds).
- When Claude finishes, the game pauses itself, plays a soft chime and shows a "Claude is done" banner. Resume is one click.
- Set **Claude's pull on the horde** to Off, Low, Normal or High. Off keeps the horde at a steady middle size. **Calm at the start of a run** (default 3 minutes) keeps Claude from affecting the early game.

## Settings

Game sounds, chime when Claude is done, horde follows Claude, which chat to watch, pause when the mouse leaves, damage numbers, screen shake (also off with reduced motion), glow.

## How it is built

| File | What it holds |
| --- | --- |
| `data.js` | Heroes, weapons, passives, enemy stats, the chapel |
| `relics.js` | Relics, statuses and the tags weapons use to apply them |
| `game.js` | The simulation. No DOM, so it also runs in Node |
| `creatures.js` | The creatures and heroes, drawn once into small offscreen canvases |
| `scenery.js` | The graveyard: ground tile, gravestones, trees, forest wall |
| `art.js` | The Pixel Studio sprites packed as data URIs (generated by `tools/build-art.mjs` from `art/`) |
| `art/` | Exported sprite strips, the editable `.sprite.json` files in `art/sprites/`, and the drawing handoff notes in `art/handoff/` |
| `HANDOFF.md` | Where the art redo stands and how to carry on |
| `render.js` | Drawing: lighting, glow, particles, bloom, HUD |
| `index.js` | The panel: screens, input, sounds, watching Claude |
| `tools/sim.mjs` | Headless balance test: `node tools/sim.mjs 10 0.3 ember 0 1 smart 0` |
| `tools/render-check.mjs` | Headless draw check on a fake canvas: `RELICS=salt,wax node tools/render-check.mjs 200` (an exception in draw blanks the panel in the real game) |

The simulation uses a fixed 1/60 s step, typed-array pools and a counting-sort spatial grid; nothing is allocated in the per-frame loops. About 300 enemies cost roughly 0.05 ms per step in Node.

## Known rough edges

- All creatures, heroes and props are hand-drawn pixel art from Pixel Studio, drawn at one scale (`ART_UNIT` in `creatures.js`) so every art pixel is the same size on screen. The old vector drawings remain only as a fallback when a sprite is missing.
- Not tried by hand: real mouse play, how the sounds feel, and a real win through both bosses. Balance comes from a bot, which dodges worse than a person.
- Tinkr's own "done" sound may play alongside the chime; turn one off.
