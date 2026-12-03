// What's saved between sessions: which levels are beaten, the marks earned and the best times. It's
// one JSON string kept with api.settings under a key plugin.json doesn't list, so it isn't shown in
// Settings. Pure, so the tests can run it.

export const PROGRESS_KEY = 'progress'
const MARKS = ['par', 'kills', 'secret']

export const emptyProgress = () => ({ v: 1, levels: {} })

/** Reads a stored value; anything missing or damaged becomes an empty save. */
export function readProgress(raw) {
  try {
    const p = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!p || p.v !== 1 || typeof p.levels !== 'object' || !p.levels) return emptyProgress()
    const out = emptyProgress()
    for (const [id, l] of Object.entries(p.levels)) {
      if (!l || typeof l !== 'object') continue
      out.levels[id] = {
        marks: Object.fromEntries(MARKS.map((m) => [m, l.marks?.[m] === true])),
        best: Number.isFinite(l.best) ? l.best : null,
        difficulty: typeof l.difficulty === 'string' ? l.difficulty : 'normal',
      }
    }
    return out
  } catch {
    return emptyProgress()
  }
}

/** A new save with a finished level added. Marks once earned stay earned, and the best time stays. */
export function recordFinish(progress, { id, marks, time }, difficulty) {
  const old = progress.levels[id]
  return {
    v: 1,
    levels: {
      ...progress.levels,
      [id]: {
        marks: Object.fromEntries(MARKS.map((m) => [m, !!(marks[m] || old?.marks[m])])),
        best: old?.best != null ? Math.min(old.best, time) : time,
        difficulty,
      },
    },
  }
}

/** A level can be played once the one before it has been beaten. */
export const isUnlocked = (progress, levels, i) => i === 0 || !!progress.levels[levels[i - 1].id]

/** Where Continue goes: the first level not beaten yet, or the last one when all are. */
export function nextLevel(progress, levels) {
  const i = levels.findIndex((l) => !progress.levels[l.id])
  return i < 0 ? levels.length - 1 : i
}

export const markCount = (level) => (level ? MARKS.filter((m) => level.marks[m]).length : 0)
