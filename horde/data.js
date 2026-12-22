// Horde: the content. Hallow's End: a graveyard on Halloween night. Heroes, weapons, passives, evolutions, the bestiary, and the meta shop (the chapel).
// Numbers that need speed (damage, cooldowns per level) live in game.js; this file is what the screens read.

export const SLOTS_W = 4 // weapons you can carry
export const SLOTS_P = 5 // passives you can carry
export const MAX_W = 8
export const MAX_P = 5

// Colour rule, so a screen full of enemies stays readable: you and everything you make are cool (cyan, blue,
// white); everything that wants to hurt you is warm (red, orange, pink); things to pick up are gold or green.
export const COL = {
  enemy: ['#ff6b6b', '#ff9a4a', '#ff7a3a', '#ff4fa3', '#ff5d73', '#ffc24a', '#ffe36a', '#ff3b5c', '#ff2f6d', '#ffb04a', '#ff5a2a', '#c8ff6a', '#ff8a5a', '#ff9a2a', '#8aff9a'],
  gem: ['#6dffb0', '#ffd86b', '#ff9bff'],
  heart: '#ff7a9c', vac: '#9be8ff', chest: '#ffd86b',
  bolt: '#e8fbff', arc: '#bfe9ff', gold: '#ffd86b',
}

// Particle colours, by index (the enemy kinds first, then the rest).
export const PCOL = [...COL.enemy, '#6ff2de', '#6dffb0', '#ffd86b', '#ffffff', '#bfe9ff', '#ff4d5a']
export const PC = { HERO: 15, GEM: 16, GOLD: 17, WHITE: 18, CYAN: 19, RED: 20 }
// Bosses are kinds 7 and 8 (the two of a normal night) and 13 and 14 (the Headless Rider and the Lich Queen, who come in Endless).
// Kinds 9 to 12 are the later regular creatures (archer, hound, necromancer, knight).
export const isBoss = (t) => t === 7 || t === 8 || t === 13 || t === 14

// ---- Enemies, by kind ------------------------------------------------------------------------------------------------
//                   ghost bat zombie spider rats scarecrow jack-o'-lantern gravedigger reaper archer hound necromancer knight
export const ER =   [9,      8,     17,   9,      7,   13,      10,    34,   44,   9,    11,    11,   15,   40,   34]
export const EHP =  [14,     10,    70,   16,     4,   30,      12,    720,  2400,  18,   30,    80,   120,   1500,  1900]
export const ESP =  [46,     34,    30,   40,     92,  38,      72,    34,   30,    34,   44,    28,   26,    40,   26]
export const EDMG = [8,      12,    16,   6,      4,   9,       25,    24,   28,    6,    14,    8,    20,    26,   22]
export const EXP =  [1,      2,     6,    3,      0.5, 3,       2,     60,   150,   4,    4,     9,    8,    150,  150]
export const EKB =  [1,      0.8,   0.25, 1,      1.3, 0.6,     1,     0.03, 0.02,  1,    0.6,   0.5,  0.15,  0.02, 0.02]
export const ENAME = ['Ghost', 'Bat', 'Zombie', 'Spider', 'Rat', 'Scarecrow', "Jack-o'-lantern", 'The Gravedigger', 'The Reaper', 'Skeleton archer', 'Hellhound', 'Necromancer', 'Haunted knight', 'The Headless Rider', 'The Lich Queen']

// ---- Heroes -----------------------------------------------------------------------------------------------------------
export const HEROES = {
  ember: {
    id: 'ember', name: 'Ember', color: '#6ff2de', weapon: 'bolt', hp: 100, cost: 0,
    trait: 'Kindling', text: 'A candle flame. Starts with Cinder. Learns 10% faster. E: Flare, a blast that burns and shoves back everything close.', xp: 1.1, special: 'flare',
  },
  warden: {
    id: 'warden', name: 'Sexton', color: '#8fb8ff', weapon: 'blades', hp: 135, cost: 300,
    trait: 'Stalwart', text: 'The churchyard caretaker. Starts with the Thurible. Tough, but 8% slower. E: Toll, a bell that freezes the near dead and mends a little.', speed: 0.92, special: 'toll',
  },
  wisp: {
    id: 'wisp', name: 'Wisp', color: '#d5c4ff', weapon: 'arc', hp: 80, cost: 500,
    trait: 'Quick', text: 'A restless spirit. Starts with Stormcall. Fast and fragile, crits more. E: Veil, two seconds that nothing can touch you.', speed: 1.12, crit: 0.1, special: 'veil',
  },
}
export const HERO_IDS = ['ember', 'warden', 'wisp']

// ---- Weapons ------------------------------------------------------------------------------------------------------------
// levels[i] is what you get on reaching level i+1 (shown on the card). Icons are SVG paths on a 24x24 grid.
export const WEAPONS = {
  bolt: {
    id: 'bolt', name: 'Cinder', cost: 0, icon: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z',
    levels: ['Flings a cinder at the nearest creature.', 'One more bolt per volley.', '+30% damage.', 'Bolts pierce one enemy.', 'One more bolt.', 'Fires 20% faster.', '+30% damage and pierce one more.', 'One more bolt.'],
    evo: { passive: 'haste', name: 'Wildfire', text: 'Three more cinders, faster, piercing, and a volley flung behind you.' },
  },
  blades: {
    id: 'blades', name: 'Thurible', cost: 0, icon: 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 3v3M12 18v3M3 12h3M18 12h3',
    levels: ['Two swinging censers of flame circle you and burn what they touch.', 'One more censer.', '+25% damage.', 'One more censer.', 'A wider circle.', 'One more censer.', '+25% damage.', 'One more censer.'],
    evo: { passive: 'reach', name: 'Halo of fire', text: 'A second, wider ring of flame spinning the other way.' },
  },
  pulse: {
    id: 'pulse', name: 'Bell toll', cost: 0, icon: 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 12m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M12 12m-10 0a10 10 0 1 0 20 0a10 10 0 1 0-20 0',
    levels: ['A tolling bell sends a ring of force through the dark.', 'A wider ring.', '+30% damage.', 'Tolls 15% faster.', 'A wider ring.', '+30% damage.', 'Tolls 15% faster.', 'A second ring follows the first.'],
    evo: { passive: 'vitality', name: 'Hallowed toll', text: 'A huge double ring that heals you when it hits a crowd.' },
  },
  arc: {
    id: 'arc', name: 'Stormcall', cost: 250, icon: 'M13 3L5 13h6l-1 8 8-11h-6l1-7z',
    levels: ['Lightning jumps between nearby creatures.', 'Jumps one more time.', '+30% damage.', 'Jumps one more time.', '+30% damage, 15% faster.', 'Jumps one more time.', '+30% damage.', 'Jumps one more time.'],
    evo: { passive: 'fortune', name: 'Tempest', text: 'Three bolts at once, more jumps, and they stun what they hit.' },
  },
  glaive: {
    id: 'glaive', name: 'Sickle', cost: 400, icon: 'M5 19C5 10 11 5 19 5c-6 2-8 6-7 9-2-1-5 0-7 5z',
    levels: ['Throws a sickle that flies out and returns, reaping everything.', 'One more sickle.', '+30% damage.', 'Bigger sickles.', 'One more sickle.', '+30% damage.', 'Throws 20% faster.', 'One more sickle.'],
    evo: { passive: 'might', name: 'Grim harvest', text: 'Enormous sickles that fly farther and hit much harder.' },
  },
  meteor: {
    id: 'meteor', name: 'Starfall', cost: 600, icon: 'M14 10m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M10 14L3 21M7 12l-4 4',
    levels: ['Calls a falling star down on a random creature.', 'One more star.', 'A bigger blast.', '+30% damage.', 'One more star.', 'Falls 20% faster.', '+30% damage.', 'One more star.'],
    evo: { passive: 'growth', name: 'Cataclysm', text: 'One more star, each a much bigger blast.' },
  },
  water: {
    id: 'water', name: 'Holy water', cost: 500, icon: 'M12 3C8 9 6 12 6 15a6 6 0 0 0 12 0c0-3-2-6-6-12z',
    levels: ['Hurls a flask that leaves a blessed puddle. It burns and slows whatever stands in it.', 'A wider puddle.', 'One more flask.', 'The puddle lasts longer.', 'Throws 15% faster.', '+30% damage and one more flask.', 'A wider puddle.', '+30% damage.'],
    evo: { passive: 'magnet', name: 'Blessed font', text: 'Huge puddles that also heal you while you stand in them.' },
  },
  trail: {
    id: 'trail', name: 'Tallow trail', cost: 650, icon: 'M12 3c2 3 4 5 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4-1 3 1 3 2 1-1-2-1-3 0-5zM6 21h12',
    levels: ['Leaves burning wax behind you as you walk. Whatever follows you burns.', '+30% damage.', 'Wider flames.', 'The flames last longer.', '+30% damage.', 'Drops flames 20% faster.', 'The flames last longer.', 'Wider flames.'],
    evo: { passive: 'leech', name: 'Wick of the damned', text: 'A wide, long-burning trail that hits much harder.' },
  },
  chime: {
    id: 'chime', name: 'Funeral chime', cost: 550, icon: 'M12 3a5 5 0 0 1 5 5v4l2 3H5l2-3V8a5 5 0 0 1 5-5zM10 18a2 2 0 0 0 4 0',
    levels: ['A deep chime rolls across the screen and freezes the dead in place for a moment.', 'Holds them longer.', '+30% damage.', 'Chimes 15% faster.', 'Holds them longer.', '+30% damage.', 'Chimes 15% faster.', 'Holds them much longer.'],
    evo: { passive: 'edge', name: 'Tolling dirge', text: 'The chime rings twice, hits harder and holds the dead a long while.' },
  },
  crows: {
    id: 'crows', name: 'Murder of crows', cost: 750, icon: 'M3 14c3-6 8-8 12-5l5-2-2 4c1 4-3 8-8 8-3 0-5-2-7-5z',
    levels: ['Sends two crows after the nearest creatures. They dive through the dark and find their mark.', 'One more crow.', '+30% damage.', 'Crows peck through one more creature.', 'One more crow.', 'Calls them 15% faster.', '+30% damage.', 'Two more crows.'],
    evo: { passive: 'swift', name: 'Unkindness', text: 'A flock that never loses a target, striking harder and through more.' },
  },
  beam: {
    id: 'beam', name: 'Lantern beam', cost: 900, icon: 'M4 12l16-7v14zM2 10h2v4H2z',
    levels: ['A beam of lantern light sweeps across the dark, burning what it touches.', 'A longer beam.', '+30% damage.', 'A second beam opposite the first.', 'Sweeps 15% faster.', '+30% damage.', 'A longer beam.', 'A third beam.'],
    evo: { passive: 'growth', name: 'Searchlight', text: 'A wide, blinding beam that stuns what it catches.' },
  },
}
export const WEAPON_IDS = ['bolt', 'blades', 'pulse', 'arc', 'glaive', 'meteor', 'water', 'crows', 'beam', 'trail', 'chime']

// ---- Passives -----------------------------------------------------------------------------------------------------------
export const PASSIVES = {
  might: { id: 'might', name: 'Might', icon: 'M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z', text: '+12% damage.' },
  haste: { id: 'haste', name: 'Haste', icon: 'M6 3h12M6 21h12M7 3c0 6 5 6 5 9s-5 3-5 9M17 3c0 6-5 6-5 9s5 3 5 9', text: 'Weapons are 8% quicker.' },
  reach: { id: 'reach', name: 'Reach', icon: 'M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0', text: '+10% area and size.' },
  swift: { id: 'swift', name: 'Swift', icon: 'M5 8h9M3 12h13M7 16h9M18 7l4 5-4 5', text: 'You move 7% faster.' },
  magnet: { id: 'magnet', name: 'Magnet', icon: 'M6 4v8a6 6 0 0 0 12 0V4M6 8h4M14 8h4', text: '+25% pickup range.' },
  vitality: { id: 'vitality', name: 'Vitality', icon: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', text: '+20 health and a little regeneration.' },
  fortune: { id: 'fortune', name: 'Fortune', icon: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01', text: '+6% chance to hit critically.' },
  armor: { id: 'armor', name: 'Mourning veil', icon: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', text: 'Take 7% less damage.' },
  leech: { id: 'leech', name: 'Grave chill', icon: 'M12 3c-3 5-6 7-6 11a6 6 0 0 0 12 0c0-4-3-6-6-11zM9 14h6', text: 'Banishing a creature heals you a little.' },
  edge: { id: 'edge', name: 'Killing edge', icon: 'M4 20L16 8l4-4-1 5-3 3 4 4M7 17l3 3', text: 'Critical hits hit 25% harder.' },
  growth: { id: 'growth', name: 'Growth', icon: 'M12 21V9M12 9c0-4 3-6 7-6 0 4-3 6-7 6zM12 13c0-3-2-5-6-5 0 3 2 5 6 5z', text: '+8% experience.' },
}
export const PASSIVE_IDS = ['might', 'haste', 'reach', 'swift', 'magnet', 'vitality', 'fortune', 'growth', 'armor', 'leech', 'edge']

// ---- The chapel: permanent upgrades bought with embers ---------------------------------------------------------------
// One currency, kept small on purpose: mostly it opens up new things to try, and the stat ranks are modest.
// The chapel sells things that change how a run plays, not stat ranks: relics join the pool you draw from, weapons and heroes
// are new ways to start, and a few boons are start options. FORGE below is the boons.
export const START_RELICS = ['tinder', 'frost', 'storm', 'wax', 'teeth', 'ghost', 'moth'] // the common ones are free
export const RELIC_COST = [0, 120, 300, 260] // by rarity: common, uncommon, rare, cursed
export const MAX_KEEPSAKES = 2
export const FORGE = [
  { id: 'keepsake', name: 'Keepsake', icon: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.3 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z', max: MAX_KEEPSAKES, base: 300, text: (r) => (r === 1 ? 'Begin every run holding one relic you have unlocked' : 'Begin every run holding two relics you have unlocked'), per: 'keepsake' },
  { id: 'armory', name: 'Armory', icon: 'M5 19L19 5M14 5h5v5M5 14v5h5', max: 1, base: 400, text: () => 'Choose your starting weapon from any you have unlocked', per: 'armory' },
  { id: 'greed', name: 'Greed', icon: 'M12 3l3 6 6 1-4.5 4.3 1.2 6.7-5.7-3.2L6.3 21l1.2-6.7L3 10l6-1z', max: 5, base: 60, text: (r) => `+${r * 8}% embers`, per: 'embers' },
  { id: 'reroll', name: 'Second look', icon: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5', max: 3, base: 90, text: (r) => `+${r} reroll${r > 1 ? 's' : ''} per run`, per: 'rerolls' },
  { id: 'revive', name: 'Second wind', icon: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10zM9 11h6M12 8v6', max: 1, base: 700, text: () => 'Come back once, at half health', per: 'once' },
]
export const forgeCost = (u, rank) => u.base * (rank + 1)

export const DEFAULT_META = {
  embers: 0,
  ranks: {},
  relics: START_RELICS, // relic ids that can show up in a reliquary
  keepsakes: [], // relic ids you begin each run holding
  v: 2,
  heroes: ['ember'],
  weapons: ['bolt', 'blades', 'pulse'],
  heatMax: 0,
  runs: 0, wins: 0, kills: 0, bestTime: 0, bestScore: 0,
  seenTips: false,
}

/** Turns forge ranks into the numbers a run starts with. */
export function modsFromMeta(meta) {
  const r = meta.ranks || {}
  return { embers: 0.08 * (r.greed || 0), rerolls: r.reroll || 0, revive: r.revive || 0 }
}

/**
 * Saves from before 0.7 bought stat ranks (health, damage, speed, pickup range, experience). Those are gone: give the embers back
 * and add the free relics, so nobody loses anything. Returns a patch to store, or null when the save is already current.
 */
export function migrateMeta(meta) {
  if (meta.v >= 2) return null
  const gone = { vigor: 40, might: 50, swift: 40, magnet: 30, learn: 50 }
  const ranks = { ...(meta.ranks || {}) }
  let refund = 0
  for (const id in gone) {
    const n = ranks[id] || 0
    for (let i = 0; i < n; i++) refund += gone[id] * (i + 1)
    delete ranks[id]
  }
  return { v: 2, embers: (meta.embers || 0) + refund, ranks, relics: meta.relics || START_RELICS, keepsakes: meta.keepsakes || [] }
}

// Curses: an optional twist chosen on the title screen after your first dawn. Each makes the night harder and pays more.
export const CURSES = [
  { id: 'none', name: 'None', text: 'The night as it is.', hp: 1, spawn: 1, speed: 1, reward: 1 },
  { id: 'glass', name: 'Glass', text: 'Half the health. Everything else is the same. +50% embers.', hp: 0.5, spawn: 1, speed: 1, reward: 1.5 },
  { id: 'swarm', name: 'Swarm', text: '60% more creatures, but they give more. +40% embers.', hp: 1, spawn: 1.6, speed: 1, reward: 1.4 },
  { id: 'hunted', name: 'Hunted', text: 'Everything moves 25% faster. +35% embers.', hp: 1, spawn: 1, speed: 1.25, reward: 1.35 },
]
export const HEAT_NAMES = ['Dusk', 'Midnight', 'Witching hour', 'All Hallows']
