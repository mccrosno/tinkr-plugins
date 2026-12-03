const V3 = new URL('../../infernal/v3/', import.meta.url).href
const { LEVELS } = await import(V3 + 'levels.js')
for (const id of process.argv.slice(2).map(Number)) {
  const d = LEVELS[id]
  console.log(d.id, d.name)
  console.log('    ' + Array.from({ length: d.rows[0].length }, (_, x) => x % 10).join(''))
  d.rows.forEach((r, y) => {
    let s = ''
    for (let x = 0; x < r.length; x++) {
      const c = r[x]
      s += '#BMTRWX'.includes(c) ? c : c === '.' || c === ',' ? (d.heights[y][x] === '0' ? c : d.heights[y][x]) : c
    }
    console.log(String(y).padStart(3) + ' ' + s)
  })
}
