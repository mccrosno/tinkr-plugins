// The wallpaper behind the glass: an SVG drawn from the palette's colors and handed to
// the theme as a data URL. Motion uses SVG's own <animate>, so no script runs per frame.

import { mix } from './palette.js'

const WIDTH = 1600
const HEIGHT = 900
const HORIZON = 590

/** A repeatable random sequence, so the stars stay put when settings change. */
function random(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

const n = (value) => Math.round(value * 10) / 10

function stars(p, motion, count, lowest) {
  const next = random(1984)
  let out = ''
  for (let i = 0; i < count; i++) {
    const x = n(next() * WIDTH)
    const y = n(next() * lowest)
    const r = n(0.5 + next() * next() * 1.6)
    const color = i % 11 === 0 ? p.a3 : i % 7 === 0 ? p.a2 : '#ffffff'
    const twinkle =
      motion && i % 6 === 0
        ? `<animate attributeName="opacity" values="0.9;0.15;0.9" dur="${n(2 + next() * 4)}s" repeatCount="indefinite"/>`
        : ''
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${n(0.3 + next() * 0.6)}">${twinkle}</circle>`
  }
  return out
}

/** The sunset sun, cut by stripes that get thicker toward the horizon and slide down. */
function sun(p, motion) {
  const centre = HORIZON - 130
  const radius = 230
  const top = centre - 20
  const travel = HORIZON - top
  const count = 7
  const seconds = 14
  let stripes = ''
  for (let i = 0; i < count; i++) {
    const at = i / count
    const y = n(top + travel * at)
    const height = n(1 + 17 * at)
    const animate = motion
      ? `<animate attributeName="y" values="${top};${HORIZON}" dur="${seconds}s" begin="-${n(at * seconds)}s" repeatCount="indefinite"/>` +
        `<animate attributeName="height" values="1;18" dur="${seconds}s" begin="-${n(at * seconds)}s" repeatCount="indefinite"/>`
      : ''
    stripes += `<rect x="0" y="${y}" width="${WIDTH}" height="${height}" fill="#000">${animate}</rect>`
  }
  return (
    `<circle cx="800" cy="${centre}" r="${radius * 2}" fill="url(#halo)"/>` +
    `<mask id="stripes" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${HEIGHT}">` +
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="#fff"/>${stripes}</mask>` +
    `<circle cx="800" cy="${centre}" r="${radius}" fill="url(#sun)" mask="url(#stripes)"/>`
  )
}

function mountains(p) {
  const fill = mix(p.night, p.dusk, 0.25)
  const ridge = (points) =>
    `<polygon points="${points}" fill="${fill}" stroke="${p.a1}" stroke-width="2" stroke-opacity="0.75"/>`
  return (
    ridge(`-5,${HORIZON} -5,430 90,380 170,470 260,350 350,455 420,425 500,520 560,500 660,${HORIZON}`) +
    ridge(`940,${HORIZON} 1040,505 1100,525 1180,420 1250,470 1345,340 1440,465 1520,400 1605,450 1605,${HORIZON}`)
  )
}

/** The floor grid, in perspective. Its cross lines roll toward the viewer. */
function grid(p, motion) {
  const depth = HEIGHT - HORIZON
  let out = `<rect y="${HORIZON}" width="${WIDTH}" height="${depth}" fill="url(#ground)"/>`
  for (let i = -16; i <= 16; i++) {
    out += `<line x1="${800 + i * 34}" y1="${HORIZON}" x2="${800 + i * 210}" y2="${HEIGHT}" stroke="${p.a1}" stroke-width="1.6" stroke-opacity="0.55"/>`
  }
  const count = 12
  const seconds = 9
  /** Where a line is after this much (0 to 1) of its trip: slow far away, fast near. */
  const at = (t) => n(HORIZON + depth * t ** 2.3)
  const path = Array.from({ length: 21 }, (_, i) => at(i / 20)).join(';')
  for (let i = 0; i < count; i++) {
    const t = i / count
    const animate = motion
      ? `<animate attributeName="y" values="${path}" dur="${seconds}s" begin="-${n(t * seconds)}s" repeatCount="indefinite"/>`
      : ''
    out += `<rect y="${at(t)}" width="${WIDTH}" height="1.8" fill="${p.a2}" fill-opacity="0.65">${animate}</rect>`
  }
  out += `<rect y="${HORIZON - 14}" width="${WIDTH}" height="28" fill="url(#glow)"/>`
  out += `<rect y="${HORIZON - 1}" width="${WIDTH}" height="2.5" fill="${p.a2}"/>`
  return out
}

function nebula(p, motion) {
  const cloud = (id, color, cx, cy, r, drift, seconds) =>
    `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="0.6"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})">` +
    (motion
      ? `<animate attributeName="cx" values="${cx};${cx + drift};${cx}" dur="${seconds}s" repeatCount="indefinite"/>`
      : '') +
    '</circle>'
  return (
    cloud('c1', p.a1, 360, 300, 520, 220, 46) +
    cloud('c2', p.a2, 1220, 640, 560, -260, 58) +
    cloud('c3', p.a3, 1050, 160, 360, -150, 39) +
    cloud('c4', p.horizon, 420, 800, 480, 180, 51)
  )
}

/**
 * @param {object} p  a palette
 * @param {'sunset' | 'grid' | 'nebula'} style
 * @param {boolean} motion
 * @returns {string} a data URL
 */
export function wallpaper(p, style, motion) {
  const gradient = (id, stops) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops
      .map(([offset, color, opacity = 1]) => `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`)
      .join('')}</linearGradient>`

  const defs =
    '<defs>' +
    gradient('sky', [[0, p.night], [0.55, p.dusk], [1, style === 'nebula' ? p.night : p.horizon]]) +
    gradient('sun', [[0, p.sun], [0.45, p.a2], [1, p.a1]]) +
    gradient('ground', [[0, mix(p.night, p.horizon, 0.35)], [0.35, p.night], [1, mix(p.night, '#000000', 0.35)]]) +
    gradient('glow', [[0, p.a2, 0], [0.5, p.a2, 0.7], [1, p.a2, 0]]) +
    `<radialGradient id="halo"><stop offset="0.2" stop-color="${p.a2}" stop-opacity="0.55"/><stop offset="1" stop-color="${p.a2}" stop-opacity="0"/></radialGradient>` +
    '</defs>'

  let scene = `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>`
  if (style === 'nebula') scene += nebula(p, motion) + stars(p, motion, 260, HEIGHT)
  else {
    scene += stars(p, motion, 150, HORIZON - 120)
    if (style === 'sunset') scene += sun(p, motion) + mountains(p)
    scene += grid(p, motion)
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">${defs}${scene}</svg>`
  const encoded = encodeURIComponent(svg).replace(/['()]/g, (c) => '%' + c.charCodeAt(0).toString(16))
  return `data:image/svg+xml;charset=utf-8,${encoded}`
}
