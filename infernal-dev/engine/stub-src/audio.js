// STUB audio.js for engine tests: the SPEC-v3 createAudio() API, recording what the engine asks for.
export const SONG_DATA = [{}, {}, {}, {}]
export function createAudio() {
  const log = (globalThis.__AUDIO_LOG = { play: [], music: [], prepare: [], errors: [] })
  let track = -1
  return {
    unlock() {},
    play(name, dist = 0, pan = 0) {
      if (typeof name !== 'string' || !Number.isFinite(dist) || !Number.isFinite(pan)) log.errors.push(`play(${name}, ${dist}, ${pan})`)
      log.play.push(name)
    },
    setSfxVolume() {}, setMusicVolume() {},
    playMusic(i) {
      if (!(i >= 0 && i < 4)) log.errors.push(`playMusic(${i})`)
      log.music.push(i)
      track = i
    },
    prepareMusic(i) {
      if (!(i >= 0 && i < 4)) log.errors.push(`prepareMusic(${i})`)
      log.prepare.push(i)
    },
    stopMusic() { track = -1 }, suspend() {}, resume() {}, dispose() {},
    get context() { return null },
    get track() { return track },
  }
}
