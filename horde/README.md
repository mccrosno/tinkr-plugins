# Horde

A roguelike survivor game that lives in a Tinkr panel, to play while Claude works in another chat.

It is Hallow's End: Halloween night in an old churchyard, and you hold a lantern against what rises until dawn. Your weapons fire on their own; you steer, dodge and decide what to build. Souls level you up, level-ups pause the game and offer three upgrade cards, weapons evolve into stronger forms from elite and boss reliquaries, and a run ends at the final boss or when you fall. What you earn between runs (embers) buys small permanent upgrades and new heroes and weapons.

Open it from the panel list, or with the command **Horde: open the game**.

## Playing

- **Steer** with the mouse (the hero follows the pointer) or with WASD / arrow keys.
- **Dash** with a click or Space: a short burst of speed with a moment of invulnerability.
- **P** or Escape pauses. Leaving the panel with the mouse for about a second pauses too (switch off in settings).
- **Level-up**: pick with the mouse or keys 1 2 3. R rerolls, and Skip heals a little.
- **Reliquaries** come from elites and bosses. If a weapon is at level 8 and you carry its partner passive, the chest evolves it.

## What is in it

- **3 heroes** (Ember the candle flame, Sexton the churchyard caretaker, Wisp the restless spirit), each with a different starting weapon and traits.
- **6 weapons** (Cinder, Thurible, Bell toll, Stormcall, Sickle, Starfall), 8 levels each, 4 slots.
- **8 passives**, 5 slots. Six weapon/passive pairs evolve (for example Cinder + Haste becomes Wildfire).
- **7 creatures (ghost, bat, zombie, spider, rats, scarecrow, jack-o'-lantern), elite versions, 2 bosses** (The Gravedigger at about 3:10, The Reaper at about 6:00, who ends the run).
- **Heat 0 to 3** (Dusk, Midnight, Witching hour, All Hallows): win a run to unlock the next. Harder, and it pays more embers.
- **The Chapel**: embers buy stat ranks, a reroll, a second wind, and unlock heroes and weapons. Progress is saved in the plugin's settings.

## The Claude tie-in

Needs the `agent` permission. Uses `api.agent.busy()`, `api.agent.onDidReceive` and `api.agent.onDidRunTool`, plus `api.app.onDidSendMessage` for the true start of a turn.

- While Claude works, the horde grows over about 100 seconds of work, and you earn up to 25% more experience. Idle Claude thins the horde out.
- A tool call starts a small pack of ghosts (at most one pack every 5 seconds). A finished tool drops a few souls near you (at most one shower every 2 seconds).
- When Claude finishes, the game pauses itself, plays a soft chime and shows a "Claude is done" banner. Resume is one click.
- Turn it off with **Horde follows Claude**; the horde then stays at a steady middle size.

## Settings

Game sounds, chime when Claude is done, horde follows Claude, which chat to watch, pause when the mouse leaves, damage numbers, screen shake (also off with reduced motion), glow.

## How it is built

| File | What it holds |
| --- | --- |
| `data.js` | Heroes, weapons, passives, evolutions, enemy stats, the chapel |
| `game.js` | The simulation. No DOM, so it also runs in Node |
| `creatures.js` | The creatures and heroes, drawn once into small offscreen canvases |
| `scenery.js` | The graveyard: ground tile, gravestones, trees, forest wall |
| `render.js` | Drawing: lighting, glow, particles, bloom, HUD |
| `index.js` | The panel: screens, input, sounds, watching Claude |
| `tools/sim.mjs` | Headless balance test: `node tools/sim.mjs 10 0.3 ember 0 1 smart 0` |

The simulation uses a fixed 1/60 s step, typed-array pools and a counting-sort spatial grid; nothing is allocated in the per-frame loops. About 300 enemies cost roughly 0.05 ms per step in Node.

## Known rough edges

- The creature art is vector shapes with neon rims, not pixel art, and still reads as geometric. Redrawing the bestiary as pixel art in Pixel Studio is the obvious next step; `creatures.js` is the only file that would need to change for the enemies.
- Not tried by hand: real mouse play, how the sounds feel, and a real win through both bosses. Balance comes from a bot, which dodges worse than a person.
- Tinkr's own "done" sound may play alongside the chime; turn one off.
