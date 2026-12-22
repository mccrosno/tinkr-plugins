// Horde: relics and statuses.
//
// A relic does not make a number bigger. It reacts: to a kill, a hit, a dash, being hurt, standing still, and above all to
// the status a creature is carrying. The weapons put the statuses on (see TAG), the relics read them.
//
//   Burning  : takes damage over time. Put on by Cinder, Thurible, Tallow trail, Starfall and Ember's Flare.
//   Chilled  : slowed. Put on by the Bell toll, Holy water and the Funeral chime (which also freezes).
//   Shocked  : hits on it throw a spark into its neighbours. Put on by Stormcall.
//   Marked   : takes 25% more damage from everything. Put on by the Lantern beam and the crows.

/** Which status a weapon's hit puts on a creature. Passed as the last argument of Game.hit and Game.hitNear. */
export const TAG = { NONE: 0, FIRE: 1, FROST: 2, SHOCK: 3, MARK: 4 }

export const RARITY = ['Common', 'Uncommon', 'Rare', 'Cursed']
/** Chance weights (common, uncommon, rare, cursed) for what a reliquary offers: an elite's reliquary and a boss's reliquary. */
export const RARITY_WEIGHTS = { elite: [60, 30, 8, 2], boss: [0, 50, 40, 10] }

// Icons are SVG paths on a 24x24 grid, drawn as outlines.
export const RELICS = {
  wax: {
    id: 'wax', name: 'Wax seal', rarity: 0, icon: 'M12 12m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M12 8v8M8 12h8',
    text: 'Every hit has a 10% chance to mark the creature. Marked creatures take 25% more damage from everything.',
    stack: 'Another seal: +10% chance.',
  },
  teeth: {
    id: 'teeth', name: 'Jar of teeth', rarity: 0, icon: 'M5 8h14l-1.5 11h-11zM8 8V5h8v3M9 13l1 3 1-3 1 3 1-3',
    text: 'A chilled or frozen creature that is banished has a 12% chance to drop a heart.',
    stack: 'Another jar: +12% chance.',
  },
  ghost: {
    id: 'ghost', name: 'Hungry ghost', rarity: 0, icon: 'M6 20V10a6 6 0 0 1 12 0v10l-3-2-3 2-3-2zM10 10h.01M14 10h.01',
    text: 'A banished creature has a 15% chance to release a wisp that hunts the nearest creature and marks it.',
    stack: 'Another ghost: +15% chance.',
  },
  moth: {
    id: 'moth', name: 'Moth lantern', rarity: 0, icon: 'M12 8v10M12 12C9 6 4 7 4 11c0 4 5 4 8 1zM12 12c3-6 8-5 8-1 0 4-5 4-8 1z',
    text: 'Stand still and the lantern gathers: after a moment you deal 20% more damage and take 12% less.',
    stack: 'Another lantern: +20% damage, +12% less damage taken.',
  },
  salt: {
    id: 'salt', name: 'Grave salt', rarity: 1, icon: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3',
    text: 'A burning creature that is banished bursts into flame, hurting and igniting everything near it. Bursts can set off more bursts.',
    stack: 'Another handful: a bigger, harder burst.',
  },
  bell: {
    id: 'bell', name: 'Rusted bell', rarity: 1, icon: 'M12 3a5 5 0 0 1 5 5v4l2 3H5l2-3V8a5 5 0 0 1 5-5zM10 18a2 2 0 0 0 4 0',
    text: 'Dashing sets off a tolling ring around you that hurts and chills what it crosses.',
    stack: 'Another bell: a wider, harder ring.',
  },
  veil: {
    id: 'veil', name: "Widow's veil", rarity: 1, icon: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM12 8v8M8 12h8',
    text: 'When something hurts you, a freezing ring pushes out and holds the near dead still. At most once every 4 seconds.',
    stack: 'Another veil: a wider ring, held longer.',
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
  bargain: {
    id: 'bargain', name: "Devil's bargain", rarity: 3, icon: 'M12 3l9 16H3zM12 10v4M12 17h.01',
    text: 'You deal 60% more damage. Every creature moves 15% faster. The night notices.',
    stack: 'Another bargain: another +60% damage and +15% speed.',
  },
}
export const RELIC_IDS = Object.keys(RELICS)
