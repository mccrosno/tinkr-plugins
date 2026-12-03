// Infernal v3: everything flat that goes over the 3D view. The weapon, status bar, crosshair,
// automap, screens and menus, drawn on a canvas 200 lines tall. Much of it is v0.2's drawing code.

import {
  drawFist, drawPistol, drawShotgun, drawFlash, drawStatusBar, BAR_W, BAR_H, COMPACT_H,
  smallText, smallWidth, drawLogo,
} from '../art.js'
import { T, isDoorCell, DOOR_PASSABLE } from './world.js'
import { MAX_BULLETS, MAX_SHELLS, SCREEN_DELAY } from './game.js'
import { ENEMY } from './enemies.js'

export const HUD_H = 200
const TOO_SMALL_TEXT = 'MAKE THIS PANEL BIGGER TO PLAY'

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

/** The status bar's height at a given canvas width, and so how tall the 3D view above it is. */
export const barHeight = (W) => (W < BAR_W ? COMPACT_H : BAR_H)

export function createHud(canvas) {
  const g = canvas.getContext('2d')
  const weaponCanvas = document.createElement('canvas')
  const wg = weaponCanvas.getContext('2d')
  const barCanvas = document.createElement('canvas')
  const barG = barCanvas.getContext('2d')
  let W = 320
  const H = HUD_H
  let barH = BAR_H
  let VH = H - BAR_H

  function resize(width) {
    W = width
    canvas.width = W
    canvas.height = H
    weaponCanvas.width = W
    weaponCanvas.height = H
    barH = barHeight(W)
    barCanvas.width = Math.min(W, BAR_W)
    barCanvas.height = barH
    VH = H - barH
  }

  // --- Small helpers --------------------------------------------------------
  const textScale = () => (W >= 320 ? 2 : 1)
  const centerText = (str, y, color, scale = 1) => smallText(g, str, Math.round((W - smallWidth(str, scale)) / 2), y, color, scale)
  function dim(alpha, color = '0,0,0') {
    g.fillStyle = `rgba(${color},${alpha})`
    g.fillRect(0, 0, W, H)
  }
  const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
  const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '--')

  // --- In the view ------------------------------------------------------------
  function drawWeapon(G, light, bobOn) {
    const p = G.p
    const u = VH / 160
    const amt = bobOn ? G.moveAmt : 0
    const cx = W / 2 + Math.cos(G.bob) * 6 * u * amt
    let by = VH + Math.abs(Math.sin(G.bob)) * 5 * u * amt
    if (G.switchT >= 0) {
      const s = G.switchT < 0.15 ? G.switchT / 0.15 : 1 - (G.switchT - 0.15) / 0.15
      by += clamp(s, 0, 1) * 80 * u
    }
    const atk = G.atk
    wg.clearRect(0, 0, W, H)
    if (p.weapon === 1) drawFist(wg, cx, by, u, atk < 0.3 ? atk / 0.3 : 0)
    else if (p.weapon === 2) drawPistol(wg, cx, by + (atk < 0.1 ? (1 - atk / 0.1) * 4 * u : 0), u, atk < 0.12 ? 1 - atk / 0.12 : 0)
    else {
      const pump = atk > 0.3 && atk < 0.75 ? Math.sin(((atk - 0.3) / 0.45) * Math.PI) : 0
      drawShotgun(wg, cx, by + (atk < 0.12 ? (1 - atk / 0.12) * 8 * u : 0), u, pump)
    }
    // Darken the weapon to match the light where you stand.
    const l = clamp(light, 0.2, 1)
    if (l < 1) {
      wg.globalCompositeOperation = 'source-atop'
      wg.fillStyle = `rgba(0,0,0,${(1 - l).toFixed(3)})`
      wg.fillRect(0, 0, W, H)
      wg.globalCompositeOperation = 'source-over'
    }
    g.drawImage(weaponCanvas, 0, 0)
    if (G.flash > 0 && p.weapon !== 1) {
      if (p.weapon === 2) drawFlash(g, cx, by - 66 * u, 14 * u)
      else drawFlash(g, cx, by - 82 * u, 22 * u)
    }
  }

  function drawCrosshair() {
    const cx = W >> 1
    const cy = VH >> 1
    g.fillStyle = 'rgba(255,255,255,0.55)'
    g.fillRect(cx - 2, cy, 5, 1)
    g.fillRect(cx, cy - 2, 1, 5)
  }

  // Two dash charges above the status bar: full ones bright, the recharging one filling up.
  function drawDashPips(charges) {
    for (let i = 0; i < 2; i++) {
      const x = 4 + i * 9
      const y = VH - 10
      const fill = clamp(charges - i, 0, 1)
      g.fillStyle = 'rgba(0,0,0,0.6)'
      g.fillRect(x - 1, y - 1, 8, 8)
      g.fillStyle = fill >= 1 ? '#40d8ff' : '#1d4a58'
      g.fillRect(x, y + Math.round(6 * (1 - fill)), 6, Math.round(6 * fill))
    }
  }

  // The edge of the view on the side a hit came from.
  function drawHurtDirections(G, reduced) {
    for (const h of G.hurtFrom) {
      let rel = h.angle - G.sim.player.yaw
      rel = Math.atan2(Math.sin(rel), Math.cos(rel))
      const a = Math.min(1, h.t) * (reduced ? 0.4 : 0.7)
      g.fillStyle = `rgba(255,30,10,${a.toFixed(3)})`
      const t = 5
      if (Math.abs(rel) < Math.PI / 4) g.fillRect(W * 0.2, 0, W * 0.6, t)
      else if (Math.abs(rel) > (3 * Math.PI) / 4) g.fillRect(W * 0.2, VH - t, W * 0.6, t)
      else g.fillRect(rel > 0 ? W - t : 0, VH * 0.15, t, VH * 0.7)
    }
  }

  // What to do now, under the message line.
  function drawObjective(text) {
    smallText(g, text, 4, 12, '#c8b890')
  }

  function drawBossBar(boss) {
    const w = Math.min(180, W - 40)
    const x = Math.round((W - w) / 2)
    const y = 21
    centerText('THE WARDEN', y, '#ff6a40')
    g.fillStyle = 'rgba(0,0,0,0.7)'
    g.fillRect(x - 1, y + 7, w + 2, 6)
    g.fillStyle = boss.shielded ? '#60c8ff' : '#e02a18'
    g.fillRect(x, y + 8, Math.round((w * boss.hp) / ENEMY.warden.hp), 4)
  }

  function drawBar(G) {
    const p = G.p
    drawStatusBar(barG, {
      ammo: p.weapon === 1 ? null : p.weapon === 2 ? p.bullets : p.shells,
      hp: p.hp, armor: p.armor, weapon: p.weapon, owned: p.owned, keys: p.keys,
      bullets: p.bullets, shells: p.shells, maxBullets: MAX_BULLETS, maxShells: MAX_SHELLS,
      hurt: G.hurt, time: G.time + G.stateT, dead: G.state === 'dead',
    }, barCanvas.width)
    g.fillStyle = '#2a2b2f'
    g.fillRect(0, VH, W, barH)
    g.fillStyle = '#6a6e76'
    g.fillRect(0, VH, W, 1)
    g.drawImage(barCanvas, ((W - barCanvas.width) / 2) | 0, VH)
  }

  function drawAutomap(G) {
    const w = G.world
    const me = G.sim.player
    g.fillStyle = 'rgba(0,0,0,0.85)'
    g.fillRect(0, 0, W, VH)
    const cs = clamp(Math.floor(Math.min(W, VH) / 16), 3, 9)
    const ox = W / 2 - me.x * cs
    const oy = VH / 2 - me.y * cs
    const mw = w.mw
    const doorCol = ['#d8b040', '#ff3a2a', '#3a7aff', '#ffe040']
    const isFloor = (j) => w.tile[j] === T.FLOOR
    for (let y = 0; y < w.mh; y++) {
      for (let x = 0; x < mw; x++) {
        const i = y * mw + x
        const t = w.tile[i]
        if (!G.seen[i] || t === T.FLOOR) continue
        const sx = Math.round(ox + x * cs)
        const sy = Math.round(oy + y * cs)
        if (sx < -cs || sy < -cs || sx > W || sy + cs > VH) continue
        const open = isDoorCell(w, i) && w.door[i] >= DOOR_PASSABLE
        let col = '#a8443a'
        if (t === T.DOOR) col = open ? '#5a4a20' : doorCol[w.lock[i]]
        else if (t === T.EXIT) col = '#40e070'
        else if (t === T.SECRET && open) col = '#7a3a5a'
        g.fillStyle = col
        // Draw the edges that face open floor.
        if (y > 0 && isFloor(i - mw)) g.fillRect(sx, sy, cs, 1)
        if (y < w.mh - 1 && isFloor(i + mw)) g.fillRect(sx, sy + cs - 1, cs, 1)
        if (x > 0 && isFloor(i - 1)) g.fillRect(sx, sy, 1, cs)
        if (x < mw - 1 && isFloor(i + 1)) g.fillRect(sx + cs - 1, sy, 1, cs)
        if (t === T.DOOR || t === T.EXIT) g.fillRect(sx + 1, sy + 1, cs - 2, cs - 2)
      }
    }
    // The player's arrow
    const px = W / 2
    const py = VH / 2
    const a = me.yaw
    const r = Math.max(3, cs * 0.8)
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.moveTo(px + Math.cos(a) * r, py + Math.sin(a) * r)
    g.lineTo(px + Math.cos(a + 2.5) * r * 0.7, py + Math.sin(a + 2.5) * r * 0.7)
    g.lineTo(px + Math.cos(a - 2.5) * r * 0.7, py + Math.sin(a - 2.5) * r * 0.7)
    g.closePath()
    g.fill()
    smallText(g, G.def.name, 4, 4, '#ffd040')
    const stats = [
      `Kills ${G.kills}/${G.killsTotal}`,
      `Items ${G.items}/${G.itemsTotal}`,
      `Secrets ${G.secretsFound.size}/${G.world.secretsTotal}`,
      `Time ${fmtTime(G.time)}`,
    ]
    stats.forEach((line, i) => smallText(g, line, W - smallWidth(line) - 4, 4 + i * 8, '#e8e0d0'))
  }

  // --- Screens --------------------------------------------------------------------
  function drawScreen(title, color, lines) {
    dim(0.72)
    const ts = textScale()
    const lh = 9 * ts
    const total = 14 * ts + lines.length * lh
    let y = Math.max(4, Math.round((H - total) / 2))
    centerText(title, y, color, ts === 2 ? 3 : 2)
    y += 14 * ts
    for (const line of lines) {
      if (line) centerText(line, y, '#e8e0d0', ts)
      y += lh
    }
  }

  const HINTS = ['WASD move  Mouse look', 'Click/Z fire  E use', 'Space jump  Shift dash', '1 2 3 Q wheel weapons', 'Tab map  Esc menu']

  // Where there's more text under it, the logo is smaller.
  function logo(reduced, widest = W >= 360 ? 180 : 300) {
    return drawLogo(g, W / 2, 6, Math.min(W - 16, widest), performance.now() / 1000, reduced)
  }

  // Shown while the panel doesn't have focus.
  function drawTitle(reduced) {
    dim(0.7)
    const ts = W >= 360 ? 2 : 1
    let y = 10 + logo(reduced)
    for (const line of ['Click to play', '', ...HINTS]) {
      if (line) centerText(line, y, line === 'Click to play' ? '#ffd040' : '#e8e0d0', ts)
      y += (line ? 8 : 5) * ts
    }
  }

  // --- Title menu and level select: a list of rows under a heading -----------------------
  const TITLE_LOGO = 170
  function listLayout(count, withLogo) {
    const sc = W >= 360 ? 2 : 1
    const rowH = sc === 2 ? 16 : 14
    const top = withLogo ? HUD_H - count * rowH - 22 : Math.max(26, Math.round((HUD_H - count * rowH) / 2))
    return { sc, rowH, top, rowY: (i) => top + i * rowH }
  }

  /** screen = { kind: 'title' | 'select', rows: [{ label, note?, off? }], selected, difficulty } */
  function drawList(screen, reduced) {
    dim(0.8)
    const title = screen.kind === 'title'
    if (title) logo(reduced, TITLE_LOGO)
    const L = listLayout(screen.rows.length, title)
    if (!title) centerText('SELECT LEVEL', L.top - 18, '#ff4a20', 2)
    screen.rows.forEach((row, i) => {
      const y = L.rowY(i)
      const on = i === screen.selected
      if (on) {
        g.fillStyle = 'rgba(255,80,30,0.22)'
        g.fillRect(8, y - 2 * L.sc, W - 16, L.rowH - 1)
      }
      const color = row.off ? '#6a5a50' : on ? '#ffd040' : '#e8e0d0'
      centerText(row.note ? `${row.label}  ${row.note}` : row.label, y, color, L.sc)
    })
    centerText(`Difficulty: ${screen.difficulty} (Left/Right)`, HUD_H - 10, '#a09080')
  }

  /** The title or level select row at a canvas position, or -1. */
  function listRowAt(pt, count, kind) {
    const L = listLayout(count, kind === 'title')
    for (let i = 0; i < count; i++) {
      const y = L.rowY(i) - 2 * L.sc
      if (pt.y >= y && pt.y < y + L.rowH) return i
    }
    return -1
  }

  // --- The menu -------------------------------------------------------------------
  function menuLayout(count) {
    const sc = W >= 360 ? 2 : 1
    const rowH = sc === 2 ? 12 : 10
    const titleH = sc === 2 ? 16 : 12
    const top = Math.max(2, Math.round((H - titleH - count * rowH) / 2))
    const pad = 8 * sc
    const barW = 40 * sc
    const right = Math.min(W - pad, Math.round(W / 2 + 90 * sc))
    const left = Math.max(pad, Math.round(W / 2 - 90 * sc))
    return { sc, rowH, top, titleH, left, right, barW, barX: right - barW, rowY: (i) => top + titleH + i * rowH }
  }

  function drawMenu(items, selected, values) {
    dim(0.78)
    const L = menuLayout(items.length)
    centerText('PAUSED', L.top, '#ff4a20', L.sc)
    items.forEach((item, i) => {
      const y = L.rowY(i)
      const on = i === selected
      if (on) {
        g.fillStyle = 'rgba(255,80,30,0.22)'
        g.fillRect(L.left - 3 * L.sc, y - 2 * L.sc, L.right - L.left + 6 * L.sc, L.rowH - 1)
      }
      const col = on ? '#ffd040' : '#e8e0d0'
      smallText(g, item.label, L.left, y, col, L.sc)
      const v = values[item.id]
      if (item.type === 'slider') {
        const f = (v - item.min) / (item.max - item.min)
        const bh = 5 * L.sc
        g.fillStyle = '#2a2a2e'
        g.fillRect(L.barX, y, L.barW, bh)
        g.fillStyle = on ? '#ff8a30' : '#a85a30'
        g.fillRect(L.barX, y, Math.round(L.barW * f), bh)
        g.fillStyle = '#ffffff'
        g.fillRect(L.barX + Math.round((L.barW - L.sc) * f), y - 1, L.sc, bh + 2)
        const vs = String(v)
        smallText(g, vs, L.barX - smallWidth(vs, L.sc) - 4 * L.sc, y, col, L.sc)
      } else if (item.type === 'choice' || item.type === 'toggle') {
        const vs = item.type === 'toggle' ? (v ? 'On' : 'Off') : String(v)
        smallText(g, vs, L.right - smallWidth(vs, L.sc), y, col, L.sc)
      }
    })
  }

  /** The menu row at a canvas position, or null. */
  function menuRowAt(pt, count) {
    const L = menuLayout(count)
    for (let i = 0; i < count; i++) {
      const y = L.rowY(i) - 2 * L.sc
      if (pt.y >= y && pt.y < y + L.rowH && pt.x >= L.left - 4 * L.sc && pt.x <= L.right + 4 * L.sc) return { i, L }
    }
    return null
  }

  // --- The whole picture ------------------------------------------------------------
  const markLine = (marks) => [['Par', marks.par], ['Kills', marks.kills], ['Secret', marks.secret]].map(([n, got]) => `${n} ${got ? 'yes' : '--'}`).join('  ')

  /**
   * view = { light, bobOn, reduced, focused, objective, boss, screen: null | list (see drawList),
   *          menu: null | { items, selected, values }, perf: null | string, notice: null | string }
   */
  function draw(G, levels, run, view) {
    g.clearRect(0, 0, W, H)
    g.imageSmoothingEnabled = false
    if (view.screen) {
      if (view.focused) drawList(view.screen, view.reduced)
      else drawTitle(view.reduced)
      return
    }
    const playing = G.state === 'play'
    if (G.state !== 'dead') drawWeapon(G, view.light, view.bobOn)
    if (playing && !G.automap) {
      drawCrosshair()
      drawDashPips(G.sim.player.dashCharges)
    }
    if (G.hurt > 0) {
      g.fillStyle = `rgba(200,0,0,${(G.hurt * (view.reduced ? 0.2 : 0.35)).toFixed(3)})`
      g.fillRect(0, 0, W, VH)
    }
    if (playing) drawHurtDirections(G, view.reduced)
    if (G.bonus > 0) {
      g.fillStyle = `rgba(255,220,80,${(G.bonus * 0.25).toFixed(3)})`
      g.fillRect(0, 0, W, VH)
    }
    if (G.automap) drawAutomap(G)
    if (playing && !G.automap) {
      if (G.msgT > 0) smallText(g, G.msg, 4, 4, '#ffd040')
      drawObjective(view.objective)
      if (view.boss) drawBossBar(view.boss)
    }
    if (view.perf) smallText(g, view.perf, W - smallWidth(view.perf, 1) - 4, VH - 8, '#a0ffa0')
    drawBar(G)

    if (G.state === 'dead') {
      dim(0.3, '120,0,0')
      drawScreen('YOU DIED', '#ff3a2a', [G.stateT >= SCREEN_DELAY ? 'Press Enter for the checkpoint' : ''])
    } else if (G.state === 'intermission') {
      const next = levels[G.index + 1]
      drawScreen(`${G.def.name} cleared`, '#40e070', [
        `Kills    ${pct(G.kills, G.killsTotal)}`,
        `Secrets  ${pct(G.secretsFound.size, G.world.secretsTotal)}`,
        `Time ${fmtTime(G.time)}  Par ${G.def.par ? fmtTime(G.def.par) : '--'}`,
        markLine(G.marks),
        '',
        `Next: ${next.name}`,
        next.loadout?.shotgun && !G.def.loadout?.shotgun ? 'New weapon: shotgun' : '',
        G.stateT >= SCREEN_DELAY ? 'Press Enter' : '',
      ])
    } else if (G.state === 'victory') {
      drawScreen('ACT 1 COMPLETE', '#ffd040', [
        'The Warden is dead.',
        markLine(G.marks),
        '',
        `Kills    ${pct(run.totalKills, run.totalKillsMax)}`,
        `Time     ${fmtTime(run.totalTime)}`,
        '',
        G.stateT >= SCREEN_DELAY ? 'Press Enter for a new game' : '',
      ])
    }
    if (view.menu) drawMenu(view.menu.items, view.menu.selected, view.menu.values)
    else if (!view.focused) drawTitle(view.reduced)
    if (view.notice) centerText(view.notice, VH - 24, '#ff8060')
  }

  /** The message for a panel too small to play, drawn 1:1 at the panel's own size. */
  function drawTooSmall(cw, ch) {
    canvas.width = cw
    canvas.height = ch
    g.imageSmoothingEnabled = false
    g.fillStyle = '#0c0405'
    g.fillRect(0, 0, cw, ch)
    // Word-wrap at text scale 2, or at 1 if that doesn't fit.
    let sc = 2
    let lines = []
    for (; sc >= 1; sc--) {
      const maxChars = Math.max(1, Math.floor((cw - 4 + sc) / (4 * sc)))
      lines = []
      let cur = ''
      for (const word of TOO_SMALL_TEXT.split(' ')) {
        if (cur && cur.length + 1 + word.length > maxChars) {
          lines.push(cur)
          cur = word
        } else cur = cur ? `${cur} ${word}` : word
      }
      lines.push(cur)
      if (lines.length * 8 * sc <= ch - 2) break
    }
    sc = Math.max(1, sc)
    const top = Math.round((ch - lines.length * 8 * sc + 2 * sc) / 2)
    lines.forEach((ln, i) => smallText(g, ln, Math.round((cw - smallWidth(ln, sc)) / 2), top + i * 8 * sc, '#ffd040', sc))
  }

  return { resize, draw, drawTooSmall, menuRowAt, listRowAt, get viewHeight() { return VH } }
}
