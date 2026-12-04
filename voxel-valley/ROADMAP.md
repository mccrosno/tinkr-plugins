# Voxel Valley: Master To-Do and Content Plan

The plan is to fix what's broken, make room in the code, and then add content in stages that are each fun on their own. Tick things off as they're done and delete anything that doesn't sound fun. The content ideas are all new suggestions, not things already in the game.

## Build order

1. **Fix:** the broken things below, with tests.
2. **Groundwork:** room for more blocks, textures and shapes.
3. **Home:** furnace, chests, doors, slabs, stairs, coal, torches, colours, furniture.
4. **Farm:** staged crops, cooking, breeding, fishing upgrades.
5. **Dig and fight:** new metals, armour, bows, cave monsters, the first dungeon.
6. **Explore:** boats, mounts, glider, new lands and places.
7. **Story:** villages that grow, quests, magic, new bosses, Starstone gear.
8. **Tinker:** machines, rails, world events and pastimes.

## Fix first

These come from reading version 0.12.0. The first three were reproduced by running the game's own code; the rest haven't been seen happening.

- [ ] Campfire cooking never happens, because the eating check runs before the campfire check
- [ ] Holding food while hungry or hurt blocks beds and crafting tables
- [ ] Middle-click can select a bag slot that isn't on the hotbar
- [ ] Holding right click slightly too long reels the fishing line straight back in
- [ ] Reloading or switching worlds fully heals you, and skips the penalty for fainting
- [ ] Items in the crafting grid or on the cursor can be lost when the game closes
- [ ] Rain keeps hissing after the panel is hidden
- [ ] Nothing is saved until you pause, so a crash loses the session

### Smaller bugs

- [ ] Creative lists two beds, and one places half a bed
- [ ] Breaking a bed can remove half of the bed beside it
- [ ] A broken bed is still your wake-up point
- [ ] Favour rewards and wisp crystals are lost when your bag is full
- [ ] Growing saplings can overwrite your roof
- [ ] Food on a fire is forgotten on reload
- [ ] Some effects run faster or slower depending on frame rate
- [ ] Two villager lines describe recipes that don't exist
- [ ] Two quick jumps in Survival show "No flying"

### Technical work

- [ ] Add tests for recipes, the bag, drops, world generation and saving
- [ ] Check how large Tinkr's settings file gets after heavy building, since worlds are stored there
- [ ] Add world backup, export and import
- [ ] Rebuild fewer chunks when one block changes
- [ ] Move world generation and mesh building off the main thread
- [ ] Split the 2,500-line `game.js` and remove unused code

### Playtest

- [ ] Play from a fresh Survival world to the boss and note what's dull or confusing
- [ ] Check mouse capture after closing the inventory with Esc
- [ ] Try taming a Lopehorn, which flees from farther than you can reach
- [ ] See whether the Warden can be cheesed from outside its ring
- [ ] Check frame rate at view distances 6 and 12

## Groundwork

The game can hold 256 kinds of block and uses 84, and 61 texture spaces are free. This plan needs far more than that, so these come before the content.

- [ ] Store blocks in two bytes, without renumbering existing ones, so saved worlds survive
- [ ] Enlarge the texture sheet
- [ ] Move block, item and recipe data into their own files, one entry per thing
- [ ] Add slab, stair, post, pane, door and ladder shapes
- [ ] Let blocks face a direction
- [ ] Let blocks remember contents, progress and text, and save it
- [ ] Give items a place to keep durability, charms and names
- [ ] Give monsters and animals one shared system, so a new one is mostly data
- [ ] Give the recipe book categories, search and "what uses this"

## Materials and crafting

Each new material should come from somewhere specific and unlock something you can't get otherwise.

| Material | Found | Unlocks |
| --- | --- | --- |
| Coal | Shallow stone | Torches, furnace fuel |
| Flint | Gravel by rivers | Arrows, fire starter |
| Copper | Hills | Lanterns, pipes, spyglass, roofing that turns green |
| Tin | Mire banks | Bronze, with copper |
| Iron | Mid depth | Iron tools, anvil, rails, shears |
| Silver | Snowy lands | Wisp-bane weapons, mirrors |
| Gold | Desert depths | Coins, clocks, ornaments |
| Salt | Desert flats | Preserved food |
| Resin and amber | Pine and pale trees | Glue, waterproofing, amber lamps |
| Pearl and shell | Coasts | Charms, decorations |
| Obsidian | Deep Ashlands | Gates, heavy armour |
| Frostglass | Ice caves | Cold storage, ice gear |
| Voidsilk | Nest Mother | Glider upgrade, shadow cloak |
| Starstone | Meteor craters | Top-tier gear |

### Workstations

- [ ] Furnace and, later, a faster blast furnace
- [ ] Anvil for repairs and charms
- [ ] Sawbench and stonecutter for slabs, stairs and carvings
- [ ] Loom for cloth, rugs and banners
- [ ] Dye pot
- [ ] Cooking pot, oven and drying rack
- [ ] Alchemy table
- [ ] Grindstone and millstone
- [ ] Jeweller's bench for rings and amulets
- [ ] Tinker's bench for gadgets and machines
- [ ] Barrel for brewing cider, pickles and cheese

### Crafting that feels good

- [ ] Craft from nearby chests
- [ ] Pin a recipe so its missing parts show on screen
- [ ] Recipes found in scrolls, chests and from villagers
- [ ] Salvage old gear for parts
- [ ] Masterwork results now and then, with a bonus

## Blocks and building

### Structure

- [ ] Slabs, stairs, fences, walls and gates for every wood and stone
- [ ] Doors, trapdoors, shutters, ladders, ropes and scaffolding
- [ ] Glass panes, iron bars, lattices and portcullises
- [ ] Beams, pillars, arches and window frames
- [ ] Shingle, slate, copper and thatch roofs with slopes

### Materials and colour

- [ ] Planks from every tree, including mushroom and mire wood
- [ ] Polished, carved, cracked, tiled and mosaic stone, basalt and sandstone
- [ ] Marble, granite, slate and limestone
- [ ] Sixteen colours of wool, glass, clay tile and plaster
- [ ] Timber-framed wall blocks
- [ ] Paths: gravel, cobble, boardwalk, stepping stones

### Furniture and decoration

- [ ] Tables, chairs you can sit in, benches, stools, thrones
- [ ] Bookcases, cupboards, counters, display shelves
- [ ] Rugs, curtains, tapestries, paintings, banners you design
- [ ] Flower pots, planters, hanging baskets, topiary
- [ ] Clock, globe, weather vane, mirror, music box
- [ ] Statues of creatures and bosses you've met
- [ ] Aquarium for caught fish and a vivarium for insects
- [ ] Trophy mounts and item frames
- [ ] Signs and name plates

### Light and water

- [ ] Torches, lanterns, candles, chandeliers, braziers, fireplaces with chimney smoke
- [ ] Coloured crystal lamps and glow strings
- [ ] Fountains, wells, waterwheels, bridges and docks

### Builder tools

- [ ] Paint brush and dye in place
- [ ] Chisel to switch a block between its styles
- [ ] Copy and paste an area in Creative
- [ ] Save a build as a blueprint and share it
- [ ] Undo in Creative

## Tools, weapons and gear

### Tool tiers

Wood, stone, copper, bronze, iron, crystal, sunstone, then Starstone.

- [ ] Hoe, shears, sickle, bucket, hammer, fire starter, bug net, pan for gold

### Weapons

| Weapon | What makes it different |
| --- | --- |
| Blade | Fast, all-round |
| Spear | Long reach, can be thrown |
| Warhammer | Slow, knocks back and breaks shields |
| Daggers | Very fast, bonus from behind |
| Sling | Early ranged weapon using pebbles |
| Bow | Charged shots; fire, frost and silk arrows |
| Crystal staff | Shoots light, strong against wisps |
| Bombs | Open rock and groups of enemies |

### Armour sets

| Set | Bonus |
| --- | --- |
| Fluff | Warm in snowy lands |
| Silk | Quieter, crawlers notice you later |
| Iron | Plain sturdy protection |
| Crystal | Glows in the dark |
| Ember | No harm from heat |
| Frost | Walk on water as it freezes |
| Starstone | Slow fall and a double jump |

- [ ] Shield that blocks a wisp's lunge or a crawler's pounce
- [ ] Dodge roll

### Gadgets

- [ ] Glider, grappling hook, climbing claws, springy boots
- [ ] Carried lantern, compass, clock, spyglass, depth gauge
- [ ] Backpack, tool belt, seed pouch, magnet charm
- [ ] Diving helmet, snowshoes, sand skis
- [ ] Recall stone that takes you home
- [ ] Camera that saves a picture to a photo album

### Charms and trinkets

- [ ] Tool charms: faster digging, longer life, bigger harvest, auto-smelt, self-lighting
- [ ] Weapon charms: fire, frost, life steal, knockback
- [ ] Rings and amulets with one passive each, two slots

## Farming, food and animals

Today only saplings grow, so food plants can't be multiplied. Staged crops are the base for everything here.

### Growing

- [ ] Crops with growth stages on tilled soil near water
- [ ] Wheat, carrot, potato, bean, pepper, onion, melon, cotton, rice in the mire
- [ ] Apple, cherry, mire plum and desert date orchards
- [ ] Cave mushroom beds and glow crops that need darkness
- [ ] Compost, scarecrows, sprinklers, greenhouses
- [ ] Crossbreeding flowers for new colours
- [ ] Rare giant crops and golden harvests

### Cooking

| Meal | Ingredients | Effect |
| --- | --- | --- |
| Bread | Wheat | Filling and easy |
| Hearty stew | Venison, potato, carrot | More health for a while |
| Fish soup | Trout, onion, salt | Warmth in snow |
| Glow tart | Glowshroom, wheat, berry | See in the dark |
| Pepper skewer | Pepper, venison | Hit harder |
| Trail mix | Berry, bean, apple | Run longer |
| Honey cake | Honey, wheat, egg | Heal faster |
| Melon ice | Melon, snow | No harm from heat |

### Animals

- [ ] Pens, feeding troughs and breeding
- [ ] Shear Puffkins and Snowmotes instead of killing them
- [ ] Eggs, milk, honey and wax
- [ ] Ride Lopehorns and Dunehoppers, with saddles
- [ ] Companion jobs: dig, fight, carry, light, fetch
- [ ] Companion levels, tricks, names you choose and little hats
- [ ] Rare colour variants to collect
- [ ] New creatures: owl, fox, crab, glow moth, cave bat, turtle, river otter, snow bear, whale

### Fishing

- [ ] Different fish by land, depth, weather, time and season
- [ ] Bait, better rods, crab pots, nets
- [ ] Legendary fish, one per water type
- [ ] A reeling minigame for big catches

## Lands and places

### New lands

| Land | What's there | Why go |
| --- | --- | --- |
| Ocean and islands | Waves, wrecks, turtles | Pearls, salt, treasure maps |
| Coral reef | Bright shallows | Dyes, diving |
| Jungle | Tall canopy, vines, tree walkways | Fruit, rare wood |
| Autumn woods | Orange leaves, foxes | Honey, pumpkins |
| Volcanic peaks | Lava, vents | Obsidian |
| Crystal desert | Glass spires | Rare crystals |
| Glacier | Crevasses, ice caves | Frostglass |
| Savanna | Herds, acacia | Mounts |
| Canyon | Layered stone, rope bridges | Gold, fossils |
| Sky islands | Floating rock | Starstone, rare plants |

### Underground layers

- [ ] Root caves with hanging vines
- [ ] Fungal caverns with giant mushrooms
- [ ] Flooded caves and underground rivers
- [ ] Crystal halls
- [ ] Magma depths
- [ ] The Hollow: a dark bottom layer with its own boss
- [ ] A taller world to fit mountains and these layers (affects saved worlds)

### Places to find

- [ ] Shipwrecks, sunken temple, lighthouse
- [ ] Abandoned mine with rails and carts
- [ ] Mage's tower with a puzzle floor by floor
- [ ] Ruined city, pyramid, ice palace, treehouse village
- [ ] Witch's hut, hot springs, standing stones
- [ ] Bandit camp, travelling caravan, hermit
- [ ] Giant skeletons and fossil beds
- [ ] Secret rooms behind cracked walls
- [ ] Treasure maps that lead to buried chests
- [ ] Lore tablets that tell what happened to the valley

## Monsters, bosses and dungeons

Every attack should keep the game's rule of warning you first.

### Monsters

- [ ] Sand burrower (desert), frost stalker (snow), bog lurker (mire)
- [ ] Ash hound (Ashlands), spore walker (Glowcap), thorn creeper (jungle)
- [ ] Crystal golem, cave bats, slimes that split, rock mimic
- [ ] Mimic that looks like a treasure cache
- [ ] Drowned sailor, reef eel
- [ ] Rare elite versions with better loot

### Bosses

| Boss | Where | Special move | Reward |
| --- | --- | --- | --- |
| Ember Warden (exists) | Ash forge | Slam and embers | Ember heart |
| Nest Mother | Deep delving | Spawns broods, webs the floor | Voidsilk |
| Frost Matriarch | Glacier | Freezes the ground | Frostglass core |
| Mire Serpent | Swamp | Dives and floods the arena | Serpent scale |
| Sand Colossus | Desert | Climb it to reach weak points | Sun lens |
| Tide Caller | Sunken temple | Fought underwater | Tide pearl |
| Elder Cap | Fungal caverns | Spore clouds, sprouting allies | Living spore |
| Star Wyrm | Sky islands | Flying fight with the glider | Starstone |

- [ ] Use boss rewards together to craft the final gear and open a last gate
- [ ] Re-summon bosses at an altar for a harder fight

### Dungeons

- [ ] Rooms built from pieces, so each one differs
- [ ] Pressure plates, dart traps, falling floors, light and mirror puzzles
- [ ] Keys, locked doors, shortcuts
- [ ] Endless depths mode with a score

## Villages, magic and progression

### Villages

- [ ] Blacksmith, cook, tailor, fisher, explorer, alchemist, librarian, rancher
- [ ] Coins, shops and a market day
- [ ] Daily routines, homes and beds
- [ ] Friendship through gifts and favours, giving discounts and recipes
- [ ] Supply materials to add houses, shops and walls
- [ ] Found your own village and invite people to move in
- [ ] A village board with changing jobs
- [ ] Different village styles in each land
- [ ] Raids to defend against

### Story

- [ ] A main quest about why the wisps and crawlers came back
- [ ] A chapter per land, ending at its boss
- [ ] Characters with their own quest lines
- [ ] An ending, and a harder second round after it

### Magic

- [ ] Runes carved into tools and doorways
- [ ] Potions: speed, night sight, water breathing, slow fall, strength
- [ ] Staffs for light, frost, growth and wind
- [ ] Shrines that give one blessing at a time
- [ ] Rituals: change the weather, call a merchant, summon a boss

### Growing stronger

- [ ] Skills that rise with use: mining, building, farming, fishing, fighting, cooking
- [ ] A perk to choose every few levels
- [ ] Extra hearts from hidden fruit
- [ ] Waystones for fast travel
- [ ] Many more field notes, with titles and unlockable looks

### Collections

- [ ] Museum for fossils, gems, fish, insects and relics
- [ ] Illustrated bestiary and plant guide
- [ ] Rewards for finishing each set

## Machines, travel, events and pastimes

### Storage and machines

- [ ] Chests, barrels and crates that hold items, with sorting and labels
- [ ] Crystal power: wires, levers, buttons, pressure plates, sensors
- [ ] Pistons, automatic doors, elevators
- [ ] Item pipes and sorters
- [ ] Auto-harvester, auto-miner, windmill, waterwheel
- [ ] Traps and turrets for night raids
- [ ] Note blocks to make tunes

### Travel

- [ ] Rails and minecarts with boosters and switches
- [ ] Raft, rowboat, sailing ship
- [ ] Hot air balloon
- [ ] Ziplines between towers
- [ ] A buildable airship as a late goal

### World events

- [ ] Seasons that change colours, crops, weather and fish
- [ ] Meteor shower leaving craters with Starstone
- [ ] Aurora night with rare creatures
- [ ] Blood moon raid
- [ ] Travelling merchant
- [ ] Sandstorms, blizzards, fog, rainbows
- [ ] Seasonal festivals in villages

### Pastimes

- [ ] Fishing contest
- [ ] Lopehorn racing
- [ ] Archery range
- [ ] Obstacle courses you build and time
- [ ] A card or dice game in the village
- [ ] Hide-and-seek with companions
- [ ] Treasure hunts with riddles

### World options

- [ ] Difficulty levels, including a peaceful one and a one-life one
- [ ] World types: flat, islands, all caves, sky only
- [ ] Challenge worlds with their own rules

## Comfort, sound and looks

### Comfort

- [ ] First-steps hints for a new Survival world
- [ ] Rebindable keys and an invert-mouse option
- [ ] Search and categories in the block list and recipe book
- [ ] Sort inventory, quick-stack to chests, lock a slot
- [ ] Map markers, zoom and a full-screen map
- [ ] Home and bed markers
- [ ] Confirmation before changing a world's mode
- [ ] Pause-safe autosave

### Character

- [ ] Visible hands and a swing for each tool
- [ ] Character looks and clothing
- [ ] Third-person view

### Looks

- [ ] Shadows, reflections in water, sun rays
- [ ] Fireflies, falling leaves, dust in caves, breath in snow
- [ ] Moon phases, shooting stars, auroras
- [ ] Animated doors, chests, furnaces and flames
- [ ] Texture style options

### Sound

- [ ] A music theme for each land, for night and for caves
- [ ] Fight music for each boss
- [ ] Cave echoes, waterfalls, wind on peaks
- [ ] Footsteps and door sounds for the new materials
- [ ] Separate music and effects volume

## Signature blocks and recipes

These are blocks that do something, so building is more than looks. Ingredient counts are a first guess for tuning.

| Block | Recipe | What it does |
| --- | --- | --- |
| Wisp ward | 4 stone, 1 silver, 1 crystal | Keeps wisps out of an area |
| Beacon | 6 glass, 1 sunstone, 2 obsidian | A light beam you can see from far off |
| Bounce cap | 3 glowcap, 2 resin | Launches you upward |
| Updraft vent | 4 basalt, 1 ember stone | Lifts a glider |
| Frost block | 4 snow, 1 frostglass | Slides, and keeps food fresh |
| Growth lantern | 4 copper, 1 glowgourd | Speeds up nearby crops |
| Vine seed | 3 reeds, 1 amber | Grows a climbable vine up a wall |
| Echo stone | 4 stone, 2 crystal | Outlines nearby ore and caves for a moment |
| Moon glass | 4 glass, 1 silver | Visible only at night |
| Spring plate | 2 iron, 1 resin | Throws players and monsters |
| Sound shell | 2 shell, 2 planks | Records and plays a short tune |
| Weather bell | 3 bronze, 1 pearl | Rings before a storm |

## Homestead

- [ ] Rooms are recognised (bedroom, kitchen, workshop) and each gives a bonus
- [ ] A comfort score from furniture and light; sleeping somewhere cosy gives a buff
- [ ] Companions have beds, bowls and favourite spots
- [ ] Visitors turn up, comment on your house and leave gifts
- [ ] A mailbox with letters, orders and rewards
- [ ] Display stands for weapons, armour and relics
- [ ] A garden judge who scores your planting
- [ ] Name your homestead and see it on the map

## Other realms

| Realm | How you get there | What's different |
| --- | --- | --- |
| The Dreaming | Sleep with a dream charm | Floating islands, low gravity, nothing is kept except memories that unlock recipes |
| Mirror Valley | A silver gate at night | Your world flipped and dark, with your own builds in it |
| The Deep Hollow | A shaft below the lowest layer | No light but what you carry |
| The Moon | Airship or a starstone gate | Low gravity, moon rock, craters |
| Ember Realm | An obsidian arch lit with the ember heart | Lava seas and forge ruins |

## Relics

One-of-a-kind finds with a story, hidden or won rather than crafted.

| Relic | Where | Power |
| --- | --- | --- |
| Lamplighter's staff | Mage's tower | Places light from a distance |
| Drowned compass | Shipwreck | Points to the nearest unopened cache |
| Gardener's gloves | Ruined greenhouse | Harvest and replant in one go |
| Warden's gauntlet | Second Warden fight | Throws embers |
| Skylark feather | Highest peak | Glide without a glider |
| Mole's lantern | Abandoned mine | Shows ore through walls briefly |
| Hourglass of Wynn | Final village quest | Turns day to night once per day |

## Survival depth (optional per world)

- [ ] Temperature, handled with clothing, fires and meals
- [ ] Food that spoils unless salted, dried or kept cold
- [ ] Cave-ins unless you prop up tunnels
- [ ] Injuries that need bandages or herbs
- [ ] Lamps and torches that burn out

## Expeditions and digging up the past

- [ ] Pack a bag and take a one-way trip into a generated challenge map; keep what you escape with
- [ ] Daily seed with a goal and your best time
- [ ] Brush away soil to uncover fossils and pottery without breaking them
- [ ] Assemble fossil skeletons in your museum
- [ ] Decode old tablets to open sealed vaults
- [ ] Cartography: draw maps to hang, copy or trade

## Voxel Valley inside Tinkr

The game lives beside your chat, so it can use that.

- [ ] Pause and show a notice when Claude finishes or needs an answer
- [ ] A slim mode for a small panel: fishing, farming or watching your village
- [ ] Gentle progress while you're away, such as crops growing and companions fetching
- [ ] Game colours for menus that follow the Tinkr theme
- [ ] Ask Claude to design a structure and place it in your world, if plugin tools allow it
- [ ] Share worlds, blueprints and seeds as files
