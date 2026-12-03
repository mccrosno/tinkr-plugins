// Checks that every sound name in SPEC-v3.md's "Sound effects" section is a key in SFX.
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'infernal', 'extended')
const spec = readFileSync(join(root, 'SPEC-v3.md'), 'utf8')
const sec = spec.slice(spec.indexOf('## Sound effects'), spec.indexOf('## Music'))
const names = [...sec.matchAll(/^- [^:]+:(.*)$/gm)].flatMap((m) => [...m[1].matchAll(/`(\w+)`/g)].map((x) => x[1]))
const { SFX } = await import(pathToFileURL(join(root, 'sfx.js')).href)
const missing = names.filter((n) => !SFX[n])
console.log(`${names.length} spec names; missing: ${missing.length ? missing.join(', ') : 'none'}`)
