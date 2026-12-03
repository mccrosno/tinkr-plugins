// Plays a session's events back from the start. No DOM and no timers here: the panel asks
// how long to wait, then steps.

import { emptyModel, apply, settle } from './model.js'

export const SPEEDS = [1, 2, 4, 8]

/** How much faster things move at a playback speed. Capped: any quicker is only a flicker. */
export const paceFor = (speed) => Math.min(3, speed)

/** At 1x, a real pause is shortened to a quarter, and kept within these. */
const SHORTEST_MS = 150
const LONGEST_MS = 1200

export function createReplay(events) {
  let model = emptyModel()
  let index = 0 // events applied so far

  function step() {
    if (index >= events.length) return []
    const effects = apply(model, events[index++])
    if (index === events.length) settle(model)
    // Transcripts don't say when a subagent was busy, so count the unfinished calls.
    model.subagents = [...model.running.values()].filter((c) => c.station === 'agents').length
    return effects
  }

  return {
    length: events.length,
    get model() {
      return model
    },
    get index() {
      return index
    },
    get done() {
      return index >= events.length
    },
    /** The session's clock: when the last applied event happened. */
    get time() {
      return events[Math.max(0, index - 1)]?.t ?? 0
    },
    step,
    /** Jump to just after the first `count` events. */
    seek(count) {
      const target = Math.max(0, Math.min(events.length, count))
      if (target < index) {
        model = emptyModel()
        index = 0
      }
      while (index < target) step()
    },
    /** How long to wait before the next step. */
    delay(speed) {
      const gap = index > 0 && index < events.length ? events[index].t - events[index - 1].t : 0
      return Math.max(SHORTEST_MS, Math.min(LONGEST_MS, gap / 4)) / speed
    },
  }
}
