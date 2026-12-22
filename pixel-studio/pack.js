// Pixel arrays are mostly empty, and written out one by one they push studio.json past the
// size a plugin data file may have. On disk each one is a palette and runs of
// [length, palette index, ...]. Files saved the long way still load.

const KEY = '~px'

const isPixels = (value) => Array.isArray(value) && value.length >= 64 && value.every((p) => typeof p === 'string')

/** For JSON.stringify. */
export function pack(key, value) {
  if (key === KEY || !isPixels(value)) return value
  const colors = []
  const index = new Map()
  const runs = []
  for (let i = 0; i < value.length; ) {
    const color = value[i]
    let n = 1
    while (i + n < value.length && value[i + n] === color) n++
    if (!index.has(color)) index.set(color, colors.push(color) - 1)
    runs.push(n, index.get(color))
    i += n
  }
  return { [KEY]: colors, r: runs }
}

/** For JSON.parse. */
export function unpack(key, value) {
  if (!value || typeof value !== 'object' || !Array.isArray(value[KEY])) return value
  const pixels = []
  for (let i = 0; i < value.r.length; i += 2)
    for (let n = 0; n < value.r[i]; n++) pixels.push(value[KEY][value.r[i + 1]])
  return pixels
}
