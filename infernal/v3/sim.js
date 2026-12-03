// Infernal v3: the simulation. Player movement on the height grid: running, jumping, dashing, stepping
// up and down, and looking around. Pure code with no DOM or WebGL, so Node tests can run it directly.
//
// The player is an upright box (a square of half-width playerRadius seen from above, playerHeight tall)
// with its feet at z. It moves one axis at a time against the grid, like v0.2's `move`, so it slides
// along walls instead of sticking to them.

import { isWallCell } from './world.js'

export const TUNING = {
  // Movement
  runSpeed: 5, // cells per second; running is always on
  groundAccel: 62.5, // cells per second squared: full speed in about 0.08 s
  airControl: 0.6, // share of groundAccel available in the air
  gravity: 18,
  jumpHeight: 1.1, // how far a jump rises above where it started
  coyoteTime: 0.1, // a jump still works this long after walking off a ledge
  jumpBufferTime: 0.1, // a jump pressed this long before landing still happens
  stepHeight: 0.3, // rises up to this are climbed without jumping
  // Dash
  dashDistance: 2.5,
  dashTime: 0.15,
  dashCharges: 2,
  dashRechargeTime: 1.2, // per charge, one at a time
  // Body
  playerRadius: 0.25,
  playerHeight: 0.8,
  playerEyeHeight: 0.66,
  // Looking
  mouseScale: 0.0004, // radians per pixel at mouse speed 1
  keyTurnSpeed: 2.6, // radians per second at keyboard turn speed 10
  keyTurnRampTime: 0.15,
  keyTurnRampFactor: 0.4,
  keyLookSpeed: 1.6,
  pitchMax: (60 * Math.PI) / 180,
  // Feel
  hardLandFall: 0.5, // a fall longer than this makes a 'land' event and a dip of the view
  landDipMax: 0.12, // how far the view dips after a big fall, in cells
  eyeRecover: 12, // how fast a step's eye offset and a landing dip fade (per second)
  // Integration
  maxDt: 0.05,
  maxMovePerStep: 0.1,
}

export const jumpVelocity = () => Math.sqrt(2 * TUNING.gravity * TUNING.jumpHeight)

export function createSim(world) {
  const s = world.start
  return {
    world,
    time: 0,
    player: {
      x: s.x,
      y: s.y,
      z: s.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: s.yaw,
      pitch: 0,
      onGround: true,
      dashCharges: TUNING.dashCharges,
      dashing: 0, // seconds of dash left
      dashX: 0,
      dashY: 0,
      eyeOffset: 0, // negative just after a step up, so the eye glides up instead of snapping
      landDip: 0, // 0..1 after a hard landing
      coyote: TUNING.coyoteTime,
      jumpBuffer: 0,
      turnHeld: 0,
      fallFrom: s.z, // the height the feet left the ground from (a fall is measured from there)
    },
  }
}

/** The camera for the renderer: eye position and angles. */
export function viewOf(sim, reducedMotion = false) {
  const p = sim.player
  const extra = reducedMotion ? 0 : p.eyeOffset - p.landDip * TUNING.landDipMax
  return { x: p.x, y: p.y, z: p.z + TUNING.playerEyeHeight + extra, yaw: p.yaw, pitch: p.pitch }
}

/** Advances the simulation by dt seconds and returns the events that happened ('jump', 'land', 'dash', 'step'). */
export function stepSim(sim, dt, input) {
  dt = Math.min(Math.max(dt, 0), TUNING.maxDt)
  const events = []
  if (dt === 0) return events
  const p = sim.player
  const w = sim.world
  const set = input.settings || {}
  sim.time += dt

  look(p, dt, input, set)

  // Timers for forgiving jumps, and dash recharge (one charge at a time, since it's one float).
  p.jumpBuffer = input.jump ? TUNING.jumpBufferTime : Math.max(0, p.jumpBuffer - dt)
  p.coyote = p.onGround ? TUNING.coyoteTime : Math.max(0, p.coyote - dt)
  p.dashCharges = Math.min(TUNING.dashCharges, p.dashCharges + dt / TUNING.dashRechargeTime)

  // The direction the keys ask for, in world space.
  const fx = Math.cos(p.yaw)
  const fy = Math.sin(p.yaw)
  let wx = fx * (input.forward || 0) - fy * (input.strafe || 0)
  let wy = fy * (input.forward || 0) + fx * (input.strafe || 0)
  const wl = Math.hypot(wx, wy)
  if (wl > 1) {
    wx /= wl
    wy /= wl
  }

  if (input.dash && p.dashCharges >= 1 && p.dashing <= 0) {
    p.dashCharges -= 1
    p.dashing = TUNING.dashTime
    // Dash where the keys point, or straight ahead when no movement key is held.
    const ml = Math.hypot(wx, wy)
    if (ml > 0.01) {
      p.dashX = wx / ml
      p.dashY = wy / ml
    } else {
      p.dashX = fx
      p.dashY = fy
    }
    events.push('dash')
  }

  if (p.dashing > 0) {
    // A dash moves at a fixed speed and holds its height, then hands back normal running speed.
    const speed = TUNING.dashDistance / TUNING.dashTime
    p.vx = p.dashX * speed
    p.vy = p.dashY * speed
    p.vz = 0
    p.dashing -= dt
    if (p.dashing <= 0) {
      p.vx = p.dashX * TUNING.runSpeed
      p.vy = p.dashY * TUNING.runSpeed
    }
  } else {
    // Accelerate toward the wished-for velocity.
    const accel = TUNING.groundAccel * (p.onGround ? 1 : TUNING.airControl) * dt
    const dvx = wx * TUNING.runSpeed - p.vx
    const dvy = wy * TUNING.runSpeed - p.vy
    const dl = Math.hypot(dvx, dvy)
    if (dl <= accel) {
      p.vx += dvx
      p.vy += dvy
    } else {
      p.vx += (dvx / dl) * accel
      p.vy += (dvy / dl) * accel
    }

    if (p.jumpBuffer > 0 && (p.onGround || p.coyote > 0)) {
      p.vz = jumpVelocity()
      p.onGround = false
      p.coyote = 0
      p.jumpBuffer = 0
      p.fallFrom = p.z
      events.push('jump')
    }
    if (!p.onGround) p.vz -= TUNING.gravity * dt
  }

  // Substeps keep any single move under maxMovePerStep, so even a dash can't skip through a wall.
  const reach = Math.max(Math.abs(p.vx), Math.abs(p.vy), Math.abs(p.vz)) * dt
  const n = Math.max(1, Math.ceil(reach / TUNING.maxMovePerStep))
  const h = dt / n
  let stepped = false
  for (let k = 0; k < n; k++) {
    if (moveAxis(w, p, p.vx * h, 0, events)) stepped = true
    if (moveAxis(w, p, 0, p.vy * h, events)) stepped = true
    moveVertical(w, p, p.vz * h, events)
  }
  if (stepped) events.push('step')

  // The eye catches up after a step, and a landing dip fades.
  const fade = Math.exp(-TUNING.eyeRecover * dt)
  p.eyeOffset *= fade
  if (Math.abs(p.eyeOffset) < 1e-3) p.eyeOffset = 0
  p.landDip *= fade
  if (p.landDip < 1e-3) p.landDip = 0
  return events
}

// ---------------------------------------------------------------------------

function look(p, dt, input, set) {
  const mouse = TUNING.mouseScale * (set.mouseSpeed ?? 6)
  p.yaw += (input.mouseDX || 0) * mouse
  // Moving the mouse down (positive DY) looks down unless the mouse is inverted.
  p.pitch += (input.mouseDY || 0) * mouse * (set.invertMouse ? 1 : -1)

  const turn = input.turn || 0
  p.turnHeld = turn ? p.turnHeld + dt : 0
  // A short tap turns slowly so it can line up a shot; holding the key turns at full speed.
  const ramp = p.turnHeld <= TUNING.keyTurnRampTime ? TUNING.keyTurnRampFactor : 1
  p.yaw += turn * TUNING.keyTurnSpeed * ((set.keyTurnSpeed ?? 10) / 10) * ramp * dt
  p.pitch += (input.look || 0) * TUNING.keyLookSpeed * dt

  p.pitch = Math.max(-TUNING.pitchMax, Math.min(TUNING.pitchMax, p.pitch))
  if (p.yaw > Math.PI) p.yaw -= 2 * Math.PI
  else if (p.yaw <= -Math.PI) p.yaw += 2 * Math.PI
}

// The floor and ceiling under the player's square at (x, y), or null if a corner is in a wall or off the map.
function footprint(w, x, y) {
  const r = TUNING.playerRadius - 1e-4
  let floor = -Infinity
  let ceil = Infinity
  for (let c = 0; c < 4; c++) {
    const cx = c & 1 ? x + r : x - r
    const cy = c & 2 ? y + r : y - r
    if (cx < 0 || cy < 0 || cx >= w.mw || cy >= w.mh) return null
    const i = Math.floor(cy) * w.mw + Math.floor(cx)
    if (isWallCell(w, i)) return null
    if (w.floorH[i] > floor) floor = w.floorH[i]
    if (!w.outdoor[i] && w.ceilH[i] < ceil) ceil = w.ceilH[i]
  }
  return { floor, ceil }
}

// How far up the player may move onto higher floor: a step on the ground, and the same while falling
// or level in the air (so a jump that reaches a ledge lands on it), but nothing while still rising.
const climbAllowance = (p) => (p.onGround || p.vz <= 0 ? TUNING.stepHeight : 0)

// The footprint at (x, y) if the player may stand there, or null if something is in the way.
function freeAt(w, p, x, y) {
  const f = footprint(w, x, y)
  if (!f) return null
  if (f.floor - p.z > climbAllowance(p) + 1e-6) return null
  if (Math.max(p.z, f.floor) + TUNING.playerHeight > f.ceil + 1e-6) return null
  // The game can add things that are in the way (enemies, barrels) without the movement knowing what they are.
  if (p.blocker && p.blocker(x, y)) return null
  return f
}

/**
 * Moves by (dx, dy), stepping up onto low rises. When the whole move is blocked, shorter moves are
 * tried, so the player ends up flush against a wall instead of stopping a few hundredths short.
 * Returns true on a step up.
 */
function moveAxis(w, p, dx, dy, events) {
  if (dx === 0 && dy === 0) return false
  let f = null
  for (let i = 0; i < 6 && !f; i++) {
    f = freeAt(w, p, p.x + dx, p.y + dy)
    if (!f) {
      dx /= 2
      dy /= 2
    }
  }
  if (!f) return false
  const nx = p.x + dx
  const ny = p.y + dy
  const rise = f.floor - p.z
  p.x = nx
  p.y = ny
  if (rise > 1e-6) {
    // Step up (or land on a ledge from the air): the feet go up now, the eye follows smoothly.
    p.z = f.floor
    p.eyeOffset -= rise
    if (!p.onGround) land(p, f.floor, events)
    p.vz = Math.max(p.vz, 0)
    return true
  }
  return false
}

function moveVertical(w, p, dz, events) {
  const f = footprint(w, p.x, p.y)
  if (!f) return // can't happen once the player is inside open cells; never move into the unknown
  if (p.onGround) {
    const drop = p.z - f.floor
    if (drop <= 1e-6) return
    if (drop <= TUNING.stepHeight) {
      // Walking down stairs: stay on the ground, and let the eye ease down.
      p.z = f.floor
      p.eyeOffset += drop
      return
    }
    // Walked off a ledge.
    p.onGround = false
    p.fallFrom = p.z
    p.vz = Math.min(p.vz, 0)
    return
  }
  p.z += dz
  if (p.z + TUNING.playerHeight > f.ceil) {
    p.z = f.ceil - TUNING.playerHeight
    p.vz = Math.min(p.vz, 0)
  }
  if (p.z <= f.floor) land(p, f.floor, events)
}

function land(p, floor, events) {
  const fall = p.fallFrom - floor
  p.z = floor
  p.vz = 0
  p.onGround = true
  p.coyote = TUNING.coyoteTime
  if (fall > TUNING.hardLandFall) {
    p.landDip = Math.min(1, fall / 2)
    if (events) events.push('land')
  }
}
