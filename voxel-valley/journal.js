// Voxel Valley: field notes — a list of things to do, ticked off with a little toast as you go.

export const GOALS = [
  { id: 'walk', text: 'Wander 100 blocks', need: 100 },
  { id: 'dig', text: 'Dig your first block' },
  { id: 'build', text: 'Place 30 blocks', need: 30 },
  { id: 'critters', text: 'Meet all seven kinds of creature', need: 7 },
  { id: 'lands', text: 'Visit all eight lands', need: 8 },
  { id: 'tower', text: 'Stand on top of a watchtower' },
  { id: 'crystal', text: 'Dig up a crystal' },
  { id: 'pick', text: 'Craft a pick (Survival)' },
  { id: 'lamp', text: 'Craft lamps (Survival)' },
  { id: 'wisp', text: 'Dispel a shade wisp (Survival, at night)' },
  { id: 'sleep', text: 'Sleep in a bed through the night' },
  { id: 'night', text: 'Survive a whole night outdoors in Survival' },
  { id: 'places', text: 'Find five kinds of place (cottage, shrine…)', need: 5 },
  { id: 'cache', text: 'Open a treasure cache' },
  { id: 'caches', text: 'Open ten treasure caches', need: 10 },
  { id: 'sunore', text: 'Dig sunstone ore from deep underground' },
  { id: 'sunpick', text: 'Craft the sunstone pick (Survival)' },
  { id: 'geode', text: 'Stand inside a crystal geode' },
  { id: 'grow', text: 'Plant a sapling and watch it grow' },
  { id: 'glowgourd', text: 'Carve a glowgourd (Survival)' },
  { id: 'builder', text: 'Place 500 blocks', need: 500 },
  { id: 'swim', text: 'Swim 60 blocks', need: 60 },
  { id: 'birds', text: 'Spot a flock of skylarks' },
  { id: 'deep', text: 'Reach the bottom of the world' },
  { id: 'village', text: 'Visit a village of the Valley folk' },
  { id: 'trade', text: 'Trade with a villager (Survival)' },
  { id: 'quest', text: 'Do a villager a favour (Survival)' },
  { id: 'quests', text: 'Do the Valley folk five favours', need: 5 },
  { id: 'eat', text: 'Eat something to heal (Survival)' },
  { id: 'storm', text: 'See lightning in a thunderstorm' },
  { id: 'warden', text: 'Defeat the Ember Warden (Survival)' },
  { id: 'blade', text: 'Craft a blade (Survival)' },
  { id: 'crawler', text: 'Slay a gloomcrawler in the dark (Survival)' },
  { id: 'crawlers', text: 'Slay 15 gloomcrawlers', need: 15 },
  { id: 'delving', text: 'Climb down into an old delving' },
  { id: 'nest', text: 'Break a gloom nest (Survival)' },
  { id: 'fish', text: 'Catch a fish (R to cast)' },
  { id: 'fishes', text: 'Catch 12 fish', need: 12 },
  { id: 'glowfin', text: 'Catch a glowfin, which only bites at night' },
  { id: 'tame', text: 'Win a creature over with its favourite food' },
  { id: 'sniff', text: 'Let your companion sniff out a treasure cache' },
]

export class Journal {
  constructor(root, sfx) {
    this.sfx = sfx
    this.done = new Set()
    this.counts = {}
    this.seen = { critters: new Set(), lands: new Set(), places: new Set() }
    this.toasts = document.createElement('div')
    this.toasts.className = 'vv-toasts'
    root.append(this.toasts)
    this.listeners = []
  }

  state() {
    return { done: [...this.done], counts: this.counts, critters: [...this.seen.critters], lands: [...this.seen.lands], places: [...this.seen.places] }
  }

  restore(s) {
    this.done = new Set(Array.isArray(s?.done) ? s.done.filter((id) => GOALS.some((g) => g.id === id)) : [])
    this.counts = s?.counts && typeof s.counts === 'object' ? { ...s.counts } : {}
    this.seen = {
      critters: new Set(Array.isArray(s?.critters) ? s.critters : []),
      lands: new Set(Array.isArray(s?.lands) ? s.lands : []),
      places: new Set(Array.isArray(s?.places) ? s.places : []),
    }
  }

  get total() {
    return GOALS.length
  }

  onChange(fn) {
    this.listeners.push(fn)
  }

  /** Adds to a counted goal (or completes a plain one). */
  add(id, amount = 1) {
    if (this.done.has(id)) return
    const g = GOALS.find((x) => x.id === id)
    if (!g) return
    if (!g.need) return this.complete(g)
    this.counts[id] = (this.counts[id] || 0) + amount
    if (this.counts[id] >= g.need) this.complete(g)
  }

  /** Notes something seen (a creature kind or a land), for the "all of them" goals. */
  see(kind, name) {
    const set = this.seen[kind]
    if (!set || set.has(name)) return
    set.add(name)
    this.counts[kind] = set.size
    const g = GOALS.find((x) => x.id === kind)
    if (g && set.size >= g.need) this.complete(g)
    else this.toast(`${kind === 'lands' ? 'New land' : kind === 'places' ? 'Found' : 'New creature'}: ${name}`, `${set.size} of ${g.need}`, true)
  }

  complete(g) {
    if (this.done.has(g.id)) return
    this.done.add(g.id)
    this.toast('Field notes', g.text)
    this.sfx.play('chime')
    for (const fn of this.listeners) fn()
  }

  progressText(g) {
    if (this.done.has(g.id) || !g.need) return ''
    return `${Math.min(g.need, Math.floor(this.counts[g.id] || 0))}/${g.need}`
  }

  toast(title, text, quiet) {
    const t = document.createElement('div')
    t.className = 'vv-toast' + (quiet ? ' vv-quiet' : '')
    const a = document.createElement('b')
    a.textContent = (quiet ? '' : '✓ ') + title
    const b = document.createElement('span')
    b.textContent = text
    t.append(a, b)
    this.toasts.append(t)
    setTimeout(() => t.classList.add('vv-out'), quiet ? 2200 : 3800)
    setTimeout(() => t.remove(), quiet ? 2700 : 4300)
  }

  /** Fills `el` with the list, for the pause screen. */
  render(el) {
    const head = document.createElement('div')
    head.className = 'vv-jhead'
    head.textContent = `Field notes · ${this.done.size} of ${GOALS.length}`
    const list = document.createElement('div')
    list.className = 'vv-jlist'
    for (const g of GOALS) {
      const row = document.createElement('div')
      row.className = 'vv-goal' + (this.done.has(g.id) ? ' vv-done' : '')
      const mark = document.createElement('i')
      mark.textContent = this.done.has(g.id) ? '✓' : '○'
      const text = document.createElement('span')
      text.textContent = g.text
      const prog = document.createElement('em')
      prog.textContent = this.progressText(g)
      row.append(mark, text, prog)
      list.append(row)
    }
    el.replaceChildren(head, list)
  }

  dispose() {
    this.toasts.remove()
  }
}
