// STUB sfx.js for engine tests: every sound name from the v0.2 set and SPEC-v3, with no content.
const NAMES = [
  'pistol', 'shotgun', 'fistSwing', 'punch', 'pickup', 'weaponPickup', 'door', 'switch', 'grunt', 'playerPain', 'playerDeath',
  'cultistSight', 'cultistPain', 'cultistDeath', 'cultistShot', 'fiendSight', 'fiendPain', 'fiendDeath', 'fireballThrow',
  'fireballHit', 'claw', 'barrel', 'secret', 'menuMove', 'menuSelect',
  'houndSight', 'houndPain', 'houndDeath', 'houndLunge', 'houndBite',
  'bruteSight', 'brutePain', 'bruteDeath', 'bruteFire', 'bruteStomp', 'slagHit',
  'bossSight', 'bossPain', 'bossDeath', 'bossCast', 'bossSlam', 'bossSummon',
  'chaingun', 'chaingunSpin', 'launcher', 'rocketHit',
  'teleport', 'trapDoor', 'lavaHurt', 'orbPickup', 'arenaLock', 'arenaClear',
]
export const SFX = Object.fromEntries(NAMES.map((n) => [n, { peak: 0.5, layers: [] }]))
export const SPEC_SFX_NAMES = NAMES
