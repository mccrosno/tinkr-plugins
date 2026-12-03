// Chimney smoke: a small animated SVG laid exactly over the chimney in the painted picture.

import { H, W } from './tools.js'
import { CHIMNEY } from './homestead.js'

// The smoke's own box, in picture coordinates. The chimney is near its bottom right.
const WIDTH = 460
const HEIGHT = 440
const LEFT = CHIMNEY.x - 390
const TOP = CHIMNEY.y - 420
const SECONDS = 11
const PUFFS = 14

function svg(motion) {
  let puffs = ''
  for (let i = 0; i < PUFFS; i++) {
    const t = i / PUFFS
    // Rising, then bending over to the left as the breeze takes it.
    const at = (s) => ({
      x: 390 - 270 * s ** 1.7 + Math.sin(s * 9 + i * 2.1) * 16 * s,
      y: 420 - 350 * s ** 0.85,
      r: 11 + 52 * s,
    })
    const frames = Array.from({ length: 9 }, (_, k) => at(k / 8))
    const list = (key) => frames.map((f) => f[key].toFixed(1)).join(';')
    const still = at(t)
    const run = (name, values) =>
      `<animate attributeName="${name}" values="${values}" dur="${SECONDS}s" begin="-${(t * SECONDS).toFixed(2)}s" repeatCount="indefinite"/>`
    puffs += motion
      ? `<circle fill="url(#s)">${run('cx', list('x'))}${run('cy', list('y'))}${run('r', list('r'))}${run('opacity', '0;0.95;0.8;0.62;0.46;0.32;0.2;0.09;0')}</circle>`
      : `<circle cx="${still.x}" cy="${still.y}" r="${still.r}" fill="url(#s)" opacity="${(0.85 * (1 - t)).toFixed(2)}"/>`
  }
  const source =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}">` +
    '<radialGradient id="s"><stop offset="0" stop-color="#e4ecfa" stop-opacity="0.75"/>' +
    '<stop offset="0.55" stop-color="#c3d0ea" stop-opacity="0.4"/><stop offset="1" stop-color="#b3c2e2" stop-opacity="0"/></radialGradient>' +
    puffs +
    '</svg>'
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source).replace(/['()]/g, (c) => '%' + c.charCodeAt(0).toString(16))}`
}

/**
 * The picture is shown "cover, center bottom", so one picture pixel is the larger of the two
 * window ratios, and positions are measured from the bottom center.
 */
export function smokeCss(motion) {
  return `
body::after {
  --aur-px: max(calc(100vw / ${W}), calc(100vh / ${H}));
  content: '';
  position: fixed;
  left: calc(50vw + ${LEFT - W / 2} * var(--aur-px));
  bottom: calc(${H - TOP - HEIGHT} * var(--aur-px));
  width: calc(${WIDTH} * var(--aur-px));
  height: calc(${HEIGHT} * var(--aur-px));
  z-index: -1;
  pointer-events: none;
  background: url("${svg(motion)}") center / 100% 100% no-repeat;
}`
}
