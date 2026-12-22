// Horde: relics and statuses.
//
// A relic does not make a number bigger. It reacts: to a kill, a hit, a dash, being hurt, standing still, and above all to
// the status a creature is carrying.
//
// Weapons carry an ELEMENT (TAG) and do nothing special with it on their own: Cinder is fire, the Bell is frost, Stormcall is
// lightning, the Lantern beam is hex. A relic is what turns an element into a status:
//
//   Burning  : takes damage over time.          Started by Tinderbox (fire weapons) or, rarely, any hit.
//   Chilled  : slowed.                          Started by Hoarfrost (frost weapons) or, rarely, any hit.
//   Shocked  : hits on it throw sparks around.  Started by Storm glass (lightning weapons) or, rarely, any hit.
//   Marked   : takes 25% more from everything.  Started by the Wax seal (hex weapons) or, rarely, any hit.
//
// The other relics then read those statuses (Kindled wick, Rime charm, Cracked mirror, Hex bag...) or react to events.
// The weapons' own effects (the Holy water puddle slowing, the Funeral chime freezing) are part of the weapon and stay.

/** The element of a weapon's hit. Passed as the last argument of Game.hit and Game.hitNear. */
export const TAG = { NONE: 0, FIRE: 1, FROST: 2, SHOCK: 3, MARK: 4 }

export const RARITY = ['Common', 'Uncommon', 'Rare', 'Cursed']
/** Chance weights (common, uncommon, rare, cursed) for what a reliquary offers: an elite's reliquary and a boss's reliquary. */
export const RARITY_WEIGHTS = { elite: [60, 30, 8, 2], boss: [0, 50, 40, 10] }

// Icons are SVG paths on a 24x24 grid, drawn as outlines.
export const RELICS = {
  // ---- Common: the status makers, and a few small reactions ----
  tinder: {
    id: 'tinder', name: 'Tinderbox', rarity: 0, icon: 'M5 10h14v9H5zM8 10V7h8v3M12 4c1 1 2 2 0 4-2-2-1-3 0-4z',
    text: 'Fire weapons (Cinder, Thurible, Tallow trail, Starfall, Flare) set creatures burning. Every other hit has an 8% chance to.',
    stack: 'Another box: +8% for other hits, and burns hurt 25% more.',
  },
  frost: {
    id: 'frost', name: 'Hoarfrost', rarity: 0, icon: 'M12 3v18M4 7.5l16 9M4 16.5l16-9M10 5l2 2 2-2M10 19l2-2 2 2',
    text: 'Frost weapons (Bell toll, Holy water, Funeral chime, and your relics\' rings) chill what they hit, slowing it. Every other hit has an 8% chance to.',
    stack: 'Another frost: +8% for other hits, and the chill lasts longer.',
  },
  storm: {
    id: 'storm', name: 'Storm glass', rarity: 0, icon: 'M8 3h8l-2 7 4 1-8 10 1-8-4-1z',
    text: 'Stormcall shocks what it hits. A shocked creature throws sparks into its neighbours when hit. Every other hit has an 8% chance to shock.',
    stack: 'Another glass: +8% for other hits.',
  },
  wax: {
    id: 'wax', name: 'Wax seal', rarity: 0, icon: 'M12 12m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M12 8v8M8 12h8',
    text: 'The Lantern beam and the crows always mark what they hit; every other hit has a 10% chance to. Marked creatures take 25% more damage from everything.',
    stack: 'Another seal: +10% for other hits.',
  },
  teeth: {
    id: 'teeth', name: 'Jar of teeth', rarity: 0, icon: 'M5 8h14l-1.5 11h-11zM8 8V5h8v3M9 13l1 3 1-3 1 3 1-3',
    text: 'A chilled or frozen creature that is banished has a 12% chance to drop a heart.',
    stack: 'Another jar: +12% chance.',
  },
  ghost: {
    id: 'ghost', name: 'Hungry ghost', rarity: 0, icon: 'M6 20V10a6 6 0 0 1 12 0v10l-3-2-3 2-3-2zM10 10h.01M14 10h.01',
    text: 'A banished creature has a 15% chance to release a wisp that hunts the nearest creature.',
    stack: 'Another ghost: +15% chance.',
  },
  moth: {
    id: 'moth', name: 'Moth lantern', rarity: 0, icon: 'M12 8v10M12 12C9 6 4 7 4 11c0 4 5 4 8 1zM12 12c3-6 8-5 8-1 0 4-5 4-8 1z',
    text: 'Stand still and the lantern gathers: after a moment you deal 20% more damage and take 12% less.',
    stack: 'Another lantern: +20% damage, +12% less damage taken.',
  },

  // ---- Uncommon: they read statuses ----
  kindle: {
    id: 'kindle', name: 'Kindled wick', rarity: 1, icon: 'M12 3c3 4 5 6 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9zM12 21v-4',
    text: 'Burning creatures take 20% more damage from your hits.',
    stack: 'Another wick: +20%.',
  },
  rime: {
    id: 'rime', name: 'Rime charm', rarity: 1, icon: 'M12 4l3 5h-6zM12 20l3-5h-6zM4 12l5-3v6zM20 12l-5-3v6z',
    text: 'Your hits have 12% more chance to be critical against chilled or frozen creatures.',
    stack: 'Another charm: +12%.',
  },
  mirror: {
    id: 'mirror', name: 'Cracked mirror', rarity: 1, icon: 'M6 3h12v18H6zM6 3l12 18M9 9l3 2',
    text: 'Frozen creatures take 35% more damage.',
    stack: 'Another mirror: +35%.',
  },
  rod: {
    id: 'rod', name: 'Lightning rod', rarity: 1, icon: 'M12 2v20M8 6h8M12 10l-3 4h6l-3 4',
    text: "A shocked creature's sparks come more often, hit twice as hard and reach farther.",
    stack: 'Another rod: harder, wider sparks.',
  },
  jar: {
    id: 'jar', name: 'Cinder jar', rarity: 1, icon: 'M7 5h10M8 5v3l-2 3v8h12v-8l-2-3V5M10 15c1-2 3-2 4 0',
    text: 'Burning creatures spread their fire: now and then a creature near them catches.',
    stack: 'Another jar: it spreads more often.',
  },
  hex: {
    id: 'hex', name: 'Hex bag', rarity: 1, icon: 'M7 9h10l1 11H6zM9 9c0-3 1-5 3-6 2 1 3 3 3 6M10 14h4',
    text: 'Marked creatures move 30% slower.',
    stack: 'Another bag: a further 30% slower (to a limit).',
  },
  spite: {
    id: 'spite', name: 'Spite doll', rarity: 1, icon: 'M12 6m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M8 21l1-9h6l1 9M6 12l3 1M18 12l-3 1',
    text: 'When you are hurt, the doll lashes out: everything touching you takes heavy damage and is thrown back.',
    stack: 'Another doll: +50% damage.',
  },
  hourglass: {
    id: 'hourglass', name: 'Hourglass', rarity: 1, icon: 'M6 3h12M6 21h12M7 3c0 6 5 6 5 9s-5 3-5 9M17 3c0 6-5 6-5 9s5 3 5 9',
    text: 'After a dash, your weapons fire 25% faster for 3 seconds.',
    stack: 'Another hourglass: +25% faster.',
  },
  salt: {
    id: 'salt', name: 'Grave salt', rarity: 1, icon: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3',
    text: 'A burning creature that is banished bursts into flame, hurting and igniting everything near it. Bursts can set off more bursts.',
    stack: 'Another handful: a bigger, harder burst.',
  },
  bell: {
    id: 'bell', name: 'Rusted bell', rarity: 1, icon: 'M12 3a5 5 0 0 1 5 5v4l2 3H5l2-3V8a5 5 0 0 1 5-5zM10 18a2 2 0 0 0 4 0',
    text: 'Dashing sets off a tolling ring around you that hurts what it crosses (and chills it, with Hoarfrost).',
    stack: 'Another bell: a wider, harder ring.',
  },
  veil: {
    id: 'veil', name: "Widow's veil", rarity: 1, icon: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM12 8v8M8 12h8',
    text: 'When something hurts you, a freezing ring pushes out and holds the near dead still. At most once every 4 seconds.',
    stack: 'Another veil: a wider ring, held longer.',
  },

  // ---- Rare ----
  candle: {
    id: 'candle', name: 'Black candle', rarity: 2, icon: 'M10 9h4v12h-4zM12 3c1 2 2 3 0 5-2-2-1-3 0-5z',
    text: 'When a marked creature is banished, the mark jumps to two creatures near it.',
    stack: 'Another candle: two more creatures.',
  },
  passing: {
    id: 'passing', name: 'Passing bell', rarity: 2, icon: 'M12 3a5 5 0 0 1 5 5v4l2 3H5l2-3V8a5 5 0 0 1 5-5zM9 18h6M12 15v6',
    text: 'Every 12th creature you banish tolls a ring that hurts what it crosses.',
    stack: 'Another bell: it tolls after 2 fewer banishments, and wider.',
  },
  spade: {
    id: 'spade', name: "Gravedigger's spade", rarity: 2, icon: 'M12 3v12M9 6h6M12 15c-4 0-5 3-5 6h10c0-3-1-6-5-6z',
    text: 'Reliquaries offer one more relic to choose from.',
    stack: 'Another spade: one more again.',
  },
  nail: {
    id: 'nail', name: 'Coffin nail', rarity: 2, icon: 'M12 3v14M9 3h6M12 17l-2 4h4z',
    text: 'Creatures (not bosses) below 15% health are banished outright.',
    stack: 'Another nail: +7% of their health.',
  },
  nine: {
    id: 'nine', name: 'Nine lives', rarity: 2, icon: 'M12 3c-3 4-5 6-5 9a5 5 0 0 0 10 0c0-3-2-5-5-9zM3 5l3 2M21 5l-3 2',
    text: 'The first blow that would kill you leaves you at 30% health and safe for 2 seconds. Comes back after 90 seconds.',
    stack: 'Another life: it returns sooner.',
  },

  // ---- Cursed ----
  bargain: {
    id: 'bargain', name: "Devil's bargain", rarity: 3, icon: 'M12 3l9 16H3zM12 10v4M12 17h.01',
    text: 'You deal 60% more damage. Every creature moves 15% faster. The night notices.',
    stack: 'Another bargain: another +60% damage and +15% speed.',
  },
  tithe: {
    id: 'tithe', name: 'Tithe', rarity: 3, icon: 'M12 3l2.5 5 5.5.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.5-.8z',
    text: 'You earn 40% more experience. Every creature has 30% more health.',
    stack: 'Another tithe: another +40% experience and +30% health.',
  },
}
export const RELIC_IDS = Object.keys(RELICS)
