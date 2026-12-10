// Lessons: what went wrong before, kept so it is not repeated. Two kinds, so they never
// push every drawing toward one look:
//  - general: a check that holds in any style ("compare values against what is behind").
//  - kit: a preference for one style kit ("outline only the bottom and right"), shown only
//    while a character of that kit is on screen.
// A lesson is a rule, what went wrong, and how to check for it. Saved in lessons.json.

export const SHOWN_GENERAL = 12
export const SHOWN_KIT = 8
export const MAX_GENERAL = 24
export const MAX_KIT = 16
const LIMITS = { rule: 160, wrong: 260, check: 220 }

const words = (s) => new Set(s.toLowerCase().match(/[a-z]{4,}/g) ?? [])

const newId = () => `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

/** Lessons from this session's work. Written as checks, not as a look to copy. */
export const SEEDS = [
  {
    rule: 'Judge value before hue: an object close in grayscale value to what is behind it disappears.',
    wrong: 'Boulder lit sides were nearly the same lightness as the pale hills; I called the different hue enough until the values view showed otherwise.',
    check: 'Run studio_look "compare" after each object and read the values picture, not the color one.',
  },
  {
    rule: 'Judge the whole picture at actual size, not only zoomed parts.',
    wrong: 'Dark stains behind the rocks were obvious at actual size, but I only compared one zoomed object at a time.',
    check: 'Before calling a piece done, view the whole frame at actual size and ask what looks odd as a whole.',
  },
  {
    rule: 'Check each new element against the rules written for the piece.',
    wrong: 'I drew far trees darker than the hills although the style rule said the background stays flat and pale.',
    check: 'Re-read the kit notes before adding each new thing and say which rule it follows.',
  },
  {
    rule: 'A recolor that changes 0 pixels used the wrong key, and one color can live on several layers.',
    wrong: 'Adding a kit color shifted the key letters, so a replace did nothing; later the same color was still on a second layer.',
    check: 'Read the pixel count after every replace, use hex when unsure, and look over the whole scene for leftovers.',
  },
  {
    rule: 'Look at the spot before placing something, and leave clear space from its neighbors.',
    wrong: 'A grass clump touched a boulder because I placed it by coordinates without zooming there.',
    check: 'Zoom on the area first; keep a gap of 3px or more unless the two are meant to touch.',
  },
  {
    rule: 'Draw small marks as irregular clusters; tiny rectangles read as windows or tiles.',
    wrong: 'Leaf patches drawn as small rectangles looked like windows, twice.',
    check: 'After drawing small marks, zoom out to actual size and look for anything that reads as a different object.',
  },
]

export const seedLessons = () =>
  SEEDS.map((s) => ({ id: newId(), scope: 'general', source: 'self', date: new Date().toISOString().slice(0, 10), ...s }))

/** Lessons to show: user corrections first, then newest. */
export function relevant(list, kit) {
  const order = (a, b) => (a.source === b.source ? b.date.localeCompare(a.date) : a.source === 'user' ? -1 : 1)
  return {
    general: list.filter((l) => l.scope === 'general').sort(order),
    forKit: kit ? list.filter((l) => l.scope === 'kit' && l.kit === kit).sort(order) : [],
  }
}

const line = (l) => `- [${l.id}] ${l.rule}${l.wrong ? `\n    Went wrong: ${l.wrong}` : ''}${l.check ? `\n    Check: ${l.check}` : ''}${l.source === 'user' ? '\n    (The user corrected this.)' : ''}`

/** The part of the guide that lists lessons, for the character being worked on. */
export function lessonsText(list, kit) {
  const { general, forKit } = relevant(list, kit)
  const out = ['LESSONS from earlier work (check these as you draw):']
  if (general.length) out.push('Any style:', ...general.slice(0, SHOWN_GENERAL).map(line))
  if (general.length > SHOWN_GENERAL) out.push(`(${general.length - SHOWN_GENERAL} older general lessons not shown; studio_lesson list shows all.)`)
  if (forKit.length) out.push(`Only for kit "${kit}":`, ...forKit.slice(0, SHOWN_KIT).map(line))
  out.push(
    'Save a new lesson with studio_lesson (action "add") when the user corrects you, or when you only notice a weak spot on a second look, before you carry on. Phrase it as a check that holds in any style. A preference about how one style should look goes in with "kit", never as a general lesson. Merge with an existing lesson (action "edit") instead of adding a near copy.',
  )
  return out.join('\n')
}

const clean = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

/**
 * Checks a new or changed lesson. `existing` is the lesson being edited (not compared with
 * itself). Returns the fields to store, or throws a message saying what to change.
 */
export function prepare(input, list, kits, existing = null) {
  const lesson = {
    rule: clean(input.rule ?? existing?.rule),
    wrong: clean(input.wrong ?? existing?.wrong),
    check: clean(input.check ?? existing?.check),
    kit: input.kit !== undefined ? clean(input.kit) : existing?.kit ?? '',
  }
  if (!lesson.rule) throw new Error('A lesson needs a "rule": one sentence.')
  for (const [key, max] of Object.entries(LIMITS)) {
    if (lesson[key].length > max) throw new Error(`"${key}" is ${lesson[key].length} characters; keep it under ${max}. Short lessons get read.`)
  }
  lesson.scope = lesson.kit ? 'kit' : 'general'
  if (lesson.scope === 'kit') {
    if (!kits.some((k) => k.name === lesson.kit)) throw new Error(`No kit "${lesson.kit}". Kits: ${kits.map((k) => k.name).join(', ')}`)
  } else {
    if (!lesson.check) throw new Error('A general lesson needs a "check": how to notice the problem in any style. If it is only a preference for one look, give "kit".')
    if (/#[0-9a-f]{6}\b/i.test(`${lesson.rule} ${lesson.check}`)) throw new Error('A general lesson must not name specific colors. If it is about one kit\'s look, give "kit".')
  }
  // Near copies pile up and stop being read: point at the one to change instead.
  const mine = words(`${lesson.rule} ${lesson.check}`)
  for (const other of list) {
    if (other === existing || other.scope !== lesson.scope || other.kit !== (lesson.scope === 'kit' ? lesson.kit : other.kit)) continue
    const theirs = words(`${other.rule} ${other.check}`)
    const shared = [...mine].filter((w) => theirs.has(w)).length
    if (mine.size && shared / Math.min(mine.size, theirs.size || 1) >= 0.6) throw new Error(`Close to lesson ${other.id} ("${other.rule}"). Change that one with action "edit" instead of adding a copy.`)
  }
  const stored = list.filter((l) => l !== existing && l.scope === lesson.scope && (lesson.scope === 'general' || l.kit === lesson.kit)).length
  const cap = lesson.scope === 'general' ? MAX_GENERAL : MAX_KIT
  if (stored >= cap) throw new Error(`There are already ${stored} ${lesson.scope} lessons. Merge or remove some first (studio_lesson list, then edit or remove).`)
  return lesson
}

export function addLesson(list, input, kits) {
  const fields = prepare(input, list, kits)
  const lesson = { id: newId(), source: input.source === 'user' ? 'user' : 'self', date: new Date().toISOString().slice(0, 10), ...fields }
  if (lesson.scope === 'general') delete lesson.kit
  list.push(lesson)
  return lesson
}

export function editLesson(list, id, input, kits) {
  const lesson = list.find((l) => l.id === id)
  if (!lesson) throw new Error(`No lesson ${id}. studio_lesson list shows them.`)
  const fields = prepare(input, list, kits, lesson)
  Object.assign(lesson, fields)
  if (lesson.scope === 'general') delete lesson.kit
  return lesson
}

export function removeLesson(list, id) {
  const at = list.findIndex((l) => l.id === id)
  if (at < 0) throw new Error(`No lesson ${id}. studio_lesson list shows them.`)
  return list.splice(at, 1)[0]
}
