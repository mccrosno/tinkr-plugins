# Horde: roadmap

Ideas, fixes and tweaks, grouped by area. Written after a play test of 0.4.0: the game was too easy, and after the first weapon evolution the player became overpowered and stopped being threatened. Weapons also felt samey.

## Direction (decided 2026-12-22): relics, statuses, no evolutions
After playing 0.5.0 the owner found the game too easy, the chapel not worth it, evolutions a forced build, and every choice just a number going up. The plan is a Risk of Rain 2 style game: items that react to events and statuses, not flat stats. This supersedes the evolution work in sections 0, 1 and 3.

**Statuses** (revised: weapons only carry an element and apply nothing alone; a relic such as Tinderbox, Hoarfrost, Storm glass or Wax seal turns the element into a status, and other relics read it). Elements: Burning (Cinder, Thurible, Tallow trail, Starfall), Chilled / Frozen (Bell toll, Funeral chime, Holy water), Shocked (Stormcall), Marked (Lantern beam, Crows).

**Relics** replace passives and evolutions. They react to events (kill, crit, hit, dash, hurt, standing still) and to statuses. Rarities: common (small stat twists), uncommon, rare, cursed (a real downside). Stacking strengthens the proc. First batch: Grave salt (burning enemies explode on death), Jar of teeth (frozen kills can drop hearts), Wax seal (hits mark; marked take +25%), Hungry ghost (kills release a hunting wisp), Rusted bell (dashing leaves a tolling ring), Moth lantern (standing still builds shield and damage), Widow's veil (hurt releases a freezing ring), Coffin nail (execute under 20%), Nine lives (survive one lethal hit, recharges), Devil's bargain (cursed: +60% damage, faster enemies). Old passives become common relics.

**Weapons** level to about 5. Levels 3 and 5 offer a choice of two mutations. Chests and reliquaries open to a pick of 3 relics.

**Difficulty** answers the build: enemy pressure scales with relics held; elite affixes with visible tells (Burning, Shielded, Splitting, Vampiric) always roll a relic. Map shrines for risk and reward (blood altar, cursed candle, gambling grave).

**Cinders and the chapel:** drop the stat ranks. Cinders unlock relics in the pool, weapons, heroes, starting options and challenge rewards. The chapel becomes a collection screen.

**Claude setting:** Strength (Off, Low, Normal, High) and a grace period (Claude has no effect for the first N minutes, default 3).

**More content:** a second map (Haunted forest, then Cathedral), heroes with different rules, boss variants that react to your relics.

**Build order:** 1 status system. 2 relics (replace evolutions, chests give 3). 3 Claude strength and grace period. 4 chapel rework. 5 elites and shrines. 6 new map and heroes.

**Status (0.7.0):** steps 1 to 4 are built. Statuses and elements, 25 relics, the Claude strength and grace setting, and the chapel (relics bought, Keepsake and Armory boons, stat ranks refunded) are in. Not yet played in the real panel: the chapel screen, six-card reliquaries, the HUD relic row on a narrow panel. Next candidates: weapon mutations at levels 3 and 5, elites with affixes and shrines, trimming particles, pickups and glow draws in big fights, tuning Spite doll and Passing bell (both look too strong in bot runs), and stripping the dead evolution code (kept only so the sim's `evolvedStart` option works).

## Done so far (0.5.0)
- Section 1: evolutions toned down (about +25-40%), a scaling wall (enemy health curves upward; each evolution adds health, spawn and damage pressure), slower late XP, Endless after the Reaper, a second boss phase, Hard eased a little, the sim bot can start as a finished build (`node tools/sim.mjs 6 0.4 ember 0 1 smart 0 hard bolt,blades,pulse,arc 200`). Idle Claude checked: not easier than busy Claude.
- Section 2: Holy water, Murder of crows, Lantern beam (each with an evolution).
- Section 4: Mourning veil, Grave chill, Killing edge.
- Section 5: skeleton archer, hellhound, necromancer, haunted knight (pixel art done, telegraphed attacks).
- Section 9: timed events (Blood moon twice, Rat plague).
- Section 15: pause screen shows the build and evolution hints.
- Section 11 (part): the tool decides the enemy (search = bats, read = ghosts, edit = zombies, shell = skeleton archers), a failed tool sends an elite, a task of a minute or more that ends well drops a chest, long thinking gives up to +20% damage, and a question, plan or permission request pauses the night.
- Section 7 (part): every hero has an active special on E (Ember Flare, Sexton Toll, Wisp Veil; 22 s cooldown). Section 9: Ghost parade event. Section 6: boss intro card.
Not done from section 11: token spend as currency, a boss that grows with turn length, weapons named after tools.
Not done from section 1: a smarter dodging bot, per-weapon dash limits, boss power scaling by build.

## 0. Why the evolution breaks the game
- Evolutions are huge flat jumps (Wildfire: three more cinders, faster, piercing, plus a volley behind you) and nothing in the enemy curve answers them. Enemy health only scales linearly with time.
- Nothing punishes a strong build: no enemy type counters piercing, crowds or kiting.
- The run is a fixed 360 seconds, so a strong player just waits out the clock.

## 1. Fixes and tuning
1. Make evolutions a big upgrade, not a 3x multiplier (aim for about +60-80% effective power, keep the spectacle).
2. Add a scaling wall: late enemy health and spawn should outgrow a fully evolved build.
3. Elite and boss waves that scale with the player's power (evolved weapons, total weapon levels).
4. Cap piercing and chain counts per tier.
5. Enemy damage scales harder late.
6. XP curve: slow levels 6-10, or gate max level behind a rarer pickup.
7. Enemy density at 5 minutes should look like a wall.
8. After the second boss offer Endless instead of a hard win.
9. Rebalance with a smarter bot (dodge look-ahead, dash use, chest seeking); the current bot plays far worse than a person.
10. Balance-test at several heroes and at claude = 0, 0.5 and 1.
11. Dash needs a cost or limit.
12. Check "Claude's pull on the horde" does not make the game easier when Claude is idle.

## 2. New weapons (more verbs, not just more bolts)
Lantern beam (sweeping cone), Grave chain (flail arc), Bone orbit (skulls that explode and re-form), Crow murder (diving crows), Tombstone drop (blocks and crushes), Candle trail (fire line), Holy water (burning puddles), Spirit hounds, Mirror shard (ricochet), Scythe sweep (huge slow arc), Hex mark (mark enemies for extra damage), Rosary (heals on kill), Chime (screen stun), Moth swarm (homing distraction), Pumpkin bomb, Wind gust (push and slow), Vampire bat (orbits, steals health), Cursed doll (decoy that explodes), Gravedigger's spade (close shockwave), Soul lance (charged piercing beam).

## 3. Weapon reworks and evolution paths (evolutions dropped 2026-12-22; see Direction)
- A branch at level 4 (choose A or B). Not started; needs the level-up card UI changed.
- ~~Two-weapon union evolutions~~ (dropped: the owner does not like evolutions that need other weapons; keep evolutions to one weapon plus its passive).
- Unique evolutions per hero.
- Synergy tags (fire, holy, spirit, steel) that passives can target.
- A fifth weapon slot as a mid-run reward; weapon swap at the chapel.
- DPS per weapon on the pause screen.
- Distinct colour, shape and hit sound per weapon; thin-effects option for readability.

## 4. Passives and items
Thorns, Lifesteal, Dodge, Armor, Crit damage, Projectile speed, Cooldown, Duration, Area, Luck, Gold find, Curse. Cursed items with a real downside, a trinket slot, boss relics, consumables, and a run modifier chosen at the start.

## 5. Enemies
Archer and witch (ranged), charger, exploder, necromancer (summons), shielded knight, priest (heals), wraith (teleports), splitter, burrower, dark knight mini-boss. Elite modifiers (Fast, Armored, Explosive, Vampiric, Cursed, Shielded) with visual tells. Environmental threats (carts, lightning, falling branches). Telegraph every attack.

## 6. Bosses
- A boss every 90-120 seconds with real phases.
- Gravedigger: digs holes that spawn zombies, spade charge, invulnerable lantern phase.
- Reaper: teleports behind you, slow scythe arcs, souls you must not collect, a "time stops" finale.
- New: Headless Rider, Lich Queen, Witch Coven, Scarecrow King, Cathedral Bell.
- Boss intro card, phase music, slow-mo on the kill, arenas that change.

## 7. Heroes
More heroes (Gravedigger, Witch, Hunter, Priest, Pumpkin Knight, Banshee, Raven, Lantern Kid), an active ability each, passive traits that change playstyle, skins, hero-only weapons and mastery levels.

## 8. Maps and biomes
Graveyard, Haunted Forest, Cathedral, Crypt, Swamp, Pumpkin Farm, Old Mill, each with its own enemy mix, hazards and ground tile. Destructibles, shrines, a merchant ghost, altars, a day/night cycle, weather, secret areas.

## 9. Run structure
Timed events (blood moon, ghost parade, rat plague), mid-run challenges, a gem shop, path choices after bosses, Endless mode, a daily seeded run, boss rush, one-weapon challenge, hardcore.

## 10. Meta progression
Achievements that unlock heroes and weapons, a chapel skill tree, bestiary, collection screen, Heat modifiers, prestige, run history.

## 11. Claude tie-ins (the unique part)
Claude's tools shape the horde (Read = ghosts, Edit = zombies, Bash = skeletons, Search = bats). Finishing a big task drops a chest, a failed tool spawns an elite. Long thinking slowly buffs you. Token spend as currency. A bigger boss the longer a single turn runs. Gentle pause when Claude asks a question. Weapons named after tools.

## 12. Feel and juice
Hit stop on big hits, per-weapon shake, colour-coded damage numbers, death animations, squash and stretch, camera look-ahead, level-up fanfare, a dramatic evolution moment, dash trail, footstep dust, ambient particles, real lantern lighting, shadows under sprites, boss bar polish.

## 13. Audio
Music that intensifies with the horde, boss themes, layered per-weapon sounds, quiet positional enemy sounds, an ambient bed. Keep every notification sound short.

## 14. Art (Pixel Studio)
Walk and attack animations, death sprites, elite palette swaps, hand-pixelled projectiles and effects, per-biome tilesets, UI art. Weak spots to redo: Bat wing frame 2, Wisp ribbons, Thurible glow, Scarecrow side tufts, Gravedigger coat. Draw everything at one pixel scale (`ART_UNIT`).

## 15. UI and quality of life
Pause screen with build, stats and DPS; tooltips with next-level previews; evolution progress on the level-up screen; minimap and off-screen threat arrows; run summary; gamepad; colour-blind and reduce-flashing options; HUD scaling for the narrow panel; first-run hints; volume and effect-density settings.

## 16. Tech
Startup check that every renderer member exists (the missing `this.dots` crashed every frame), a headless boot-and-step test, save versioning, a performance budget at 600 enemies, split `game.js` and `render.js`, data-driven content in `data.js`, a live tuning panel, a replay seed.

## 17. Wild ideas
Co-op between two chats' hordes, deck-builder mode, a town rebuilt with embers, seasonal events, photo mode and replays, mod support through JSON.

## Suggested order
1. Balance pass (section 1).
2. Five or six new weapons with distinct verbs, plus weapon branches.
3. Eight new enemy types with telegraphs, then three more bosses.
4. Juice pass (hit stop, evolution moment, death animations).
5. Events and a second biome.
6. Claude tie-ins.
