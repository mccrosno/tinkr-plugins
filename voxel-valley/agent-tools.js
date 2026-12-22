// What Claude can do in Voxel Valley: look at the game and test it.
//
// It runs its own copy of the game in a hidden element, in a throwaway world kept in
// memory. It never touches the player's saved worlds, never takes the mouse (no pointer
// lock) and makes no sound. The copy is made on first use and put away after a minute
// without use.

import { Game } from './game.js'
import { BLOCKS, CS, MOSS } from './world.js'

const IDLE_MS = 60000

export function registerTools(api, live = { game: null }) {
  let test = null // { game, host, timer }
  const swingHold = { timer: 0 } // keeps the held-tool swing pose still for a screenshot
  const checkWorld = { id: null, back: null } // the throwaway world vv_panel makes in the open panel

  const store = {}
  const options = () => ({
    seed: 'claude-tools',
    showDebug: false,
    uiScale: 100,
    openSettings() {},
    renderDistance: 6,
    farDistance: 4,
    sensitivity: 50,
    rawMouse: false,
    renderScale: 100,
    fov: 75,
    volume: 0,
    music: 0,
    load: (key) => store[key],
    save: (key, value) => { store[key] = value },
    log: api.log,
  })

  const frames = (n) => new Promise((resolve) => {
    const tick = () => (--n <= 0 ? resolve() : requestAnimationFrame(tick))
    requestAnimationFrame(tick)
  })

  function ensure(width, height) {
    if (!test) {
      const host = document.createElement('div')
      // Off to the side so nothing shows, but laid out at full size so it draws.
      host.style.cssText = `position:fixed;left:-30000px;top:0;display:flex;pointer-events:none;width:${width}px;height:${height}px`
      document.body.append(host)
      const game = new Game(host, options())
      game.lockPointer = () => {} // a test copy must never grab the user's mouse
      game.setVisible(true)
      game.begin()
      test = { game, host, timer: 0 }
    }
    test.host.style.width = `${width}px`
    test.host.style.height = `${height}px`
    test.game.resize()
    clearTimeout(test.timer)
    test.timer = setTimeout(put_away, IDLE_MS)
    return test.game
  }

  function put_away() {
    if (!test) return
    clearTimeout(test.timer)
    try { test.game.dispose() } catch (error) { api.log.warn(`putting the test game away: ${error.message}`) }
    test.host.remove()
    test = null
  }

  const blockId = (name) => {
    const id = BLOCKS.findIndex((b) => b && b.name.toLowerCase() === String(name).toLowerCase())
    if (id < 1) throw new Error(`No block called "${name}". Names: ${BLOCKS.filter(Boolean).map((b) => b.name).slice(0, 60).join(', ')}`)
    return id
  }

  const column = (world, x, z) => {
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS)
    if (!world.getChunk(cx, cz)) world.generate(cx, cz)
    return world.heightAt(x, z)
  }

  /** The first spot (spiralling out) that is nearly all grass and flat, for plain tests. */
  function findGrass(world) {
    for (let r = 0; r < 400; r += 10) {
      for (let a = 0; a < 12; a++) {
        const cx = Math.round(Math.cos((a / 12) * 6.2832) * r), cz = Math.round(Math.sin((a / 12) * 6.2832) * r)
        let n = 0, h0 = null, flat = true
        for (let dx = -5; dx <= 5; dx++) {
          for (let dz = -5; dz <= 5; dz++) {
            const h = column(world, cx + dx, cz + dz)
            if (world.get(cx + dx, h, cz + dz) === MOSS) n++
            if (h0 === null) h0 = h
            if (Math.abs(h - h0) > 1) flat = false
          }
        }
        if (n >= 110 && flat) return [cx + 0.5, h0 + 3, cz + 0.5]
      }
    }
    return [0.5, 40, 0.5]
  }

  api.agent.registerTool({
    name: 'vv_look',
    description:
      'Voxel Valley: take a picture of the game, from any position and angle, in a throwaway test world (never the player\'s saves, no mouse grab, no sound). ' +
      'Use it to check textures, blocks and scenery in the real game code without opening the panel. Inputs: width and height (pixels, default 1280x800, at most 1800); ' +
      'pos "x,y,z" and yaw and pitch (radians; pitch -1.5708 looks straight down, 0 straight ahead); ' +
      'fill "Block name" turns the ground within 16 blocks of the camera into that block (look at a texture from above); ' +
      'wall "Block name" builds a room of walls 6 blocks away on every side so any direction shows that block on a vertical face; ' +
      'fresh: true starts a new test world first (it forgets earlier fill and wall). ' +
      'The first picture waits a few seconds while the land is made; raise settle (seconds, default 3) if the picture is still loading.',
    readOnly: false,
    timeoutMs: 90000,
    input: {
      width: { type: 'number', description: 'Picture width in pixels, default 1280', optional: true },
      height: { type: 'number', description: 'Picture height in pixels, default 800', optional: true },
      pos: { type: 'string', description: '"x,y,z" of the camera. Left out: a flat grassy spot is found.', optional: true },
      yaw: { type: 'number', description: 'Which way to face, radians, default 0', optional: true },
      pitch: { type: 'number', description: 'Up and down, radians, default -0.3 (negative looks down; -1.5708 straight down)', optional: true },
      fill: { type: 'string', description: 'Block name: replace the ground around the camera with it', optional: true },
      wall: { type: 'string', description: 'Block name: build a room of walls of it around the camera', optional: true },
      settle: { type: 'number', description: 'Seconds to wait for the land to be drawn, default 3', optional: true },
      fresh: { type: 'boolean', description: 'Start a new test world first', optional: true },
    },
    async run(input) {
      const width = Math.max(200, Math.min(1800, Math.round(input.width || 1280)))
      const height = Math.max(200, Math.min(1800, Math.round(input.height || 800)))
      if (input.fresh) put_away()
      const game = ensure(width, height)
      const world = game.world
      const p = game.player

      let at = null
      if (input.pos) {
        at = String(input.pos).split(',').map(Number)
        if (at.length !== 3 || !at.every(Number.isFinite)) throw new Error('pos must be "x,y,z"')
      } else if (!test.placed) at = findGrass(world)
      if (at) p.pos = at
      test.placed = true
      p.fly = true
      p.yaw = input.yaw ?? 0
      p.pitch = input.pitch ?? -0.3

      const px = Math.floor(p.pos[0]), pz = Math.floor(p.pos[2])
      for (let dx = -8; dx <= 8; dx += 4) for (let dz = -8; dz <= 8; dz += 4) column(world, px + dx, pz + dz)
      if (input.fill) {
        const id = blockId(input.fill)
        for (let dx = -16; dx <= 16; dx++) for (let dz = -16; dz <= 16; dz++) world.set(px + dx, column(world, px + dx, pz + dz), pz + dz, id)
      }
      if (input.wall) {
        const id = blockId(input.wall)
        const h = column(world, px, pz)
        for (let dx = -6; dx <= 6; dx++) {
          for (let dz = -6; dz <= 6; dz++) {
            const ring = Math.max(Math.abs(dx), Math.abs(dz)) === 6
            for (let y = h - 1; y <= h + 9; y++) world.set(px + dx, y, pz + dz, y === h - 1 || (ring && y > h - 1) ? id : 0)
          }
        }
        if (!input.pos) p.pos = [px + 0.5, h + 3, pz + 0.5]
      }

      await new Promise((resolve) => setTimeout(resolve, Math.max(0, Math.min(30, input.settle ?? 3)) * 1000))
      await frames(3)
      // Read the picture inside the frame, right after the game drew it, while it is still there.
      const data = await new Promise((resolve, reject) => {
        requestAnimationFrame(() => {
          try { resolve(game.canvas.toDataURL('image/png')) } catch (error) { reject(error) }
        })
      })
      return {
        ok: true,
        message: `Picture ${game.canvas.width}x${game.canvas.height} from ${p.pos.map((n) => n.toFixed(1)).join(', ')}, yaw ${p.yaw.toFixed(2)}, pitch ${p.pitch.toFixed(2)}. Throwaway test world; the saved worlds are untouched.`,
        attachments: [{ type: 'image', mediaType: 'image/png', data, label: `Voxel Valley test view${input.fill ? `, ground of ${input.fill}` : ''}${input.wall ? `, walls of ${input.wall}` : ''}` }],
      }
    },
  })

  api.agent.registerTool({
    name: 'vv_close',
    description: 'Voxel Valley: put the hidden test copy of the game away (it also goes by itself after a minute unused).',
    readOnly: true,
    run() {
      put_away()
      return { ok: true, message: 'Put away.' }
    },
  })

  const CHECK_NAME = 'Claude tool check'
  const names = (text) => String(text || '').split(',').map((s) => s.trim()).filter(Boolean)

  api.agent.registerTool({
    name: 'vv_panel',
    description:
      'Voxel Valley: drive the game in the OPEN, docked Voxel Valley panel (the one the user sees), then take a picture of it with the screenshot tool (panel "voxel-valley.panel"). ' +
      'It never grabs the mouse. Everything that changes the world happens in a throwaway Creative world called "Claude tool check", never in the player\'s own worlds. ' +
      'Inputs, all optional, applied in this order: world "test" makes that world and switches to it, "back" switches to the player\'s world and deletes the test world; ' +
      'mode "creative" or "survival" (test world only); play true presses Play (hides the menu), false goes back to the menu; ' +
      'hotbar "Wooden pickaxe, Stone axe, ..." puts those items in hotbar slots 1 to 9 (test world); give "Name, Name" puts items in the Survival bag (test world, Survival); ' +
      'open "inventory" (Survival bag and crafting), "palette" (Creative: every block and item) or "close"; show "Item name" scrolls the palette or inventory to that item; wait seconds before it answers (default 1.5).',
    readOnly: false,
    timeoutMs: 60000,
    input: {
      world: { type: 'string', description: '"test" or "back"', optional: true },
      mode: { type: 'string', description: '"creative" or "survival" (test world only)', optional: true },
      play: { type: 'boolean', description: 'true: press Play. false: back to the menu', optional: true },
      hotbar: { type: 'string', description: 'Comma separated item names for slots 1 to 9 (test world only)', optional: true },
      give: { type: 'string', description: 'Comma separated item names to add to the bag (test world, Survival)', optional: true },
      open: { type: 'string', description: '"inventory", "palette" or "close"', optional: true },
      show: { type: 'string', description: 'Item name to scroll into view in the palette', optional: true },
      wait: { type: 'number', description: 'Seconds to wait before answering, default 1.5', optional: true },
      swing: { type: 'number', description: 'Hold the held-tool swing pose at 0 to 1 (about 0.7 is a real dig) while playing; 0 lets go', optional: true },
      lock_test: { type: 'boolean', description: 'true: really ask for the mouse for about a second (test world only), report if it was granted, then release it', optional: true },
    },
    async run(input) {
      const game = live.game
      if (!game) throw new Error('The Voxel Valley panel is not open. Open it first (docked), then try again.')
      const inCheck = () => checkWorld.id && game.worldId === checkWorld.id
      const needCheck = (what) => { if (!inCheck()) throw new Error(`${what} only works in the test world: use world "test" first. The player's own worlds are never changed.`) }

      if (input.world === 'test') {
        if (!inCheck()) {
          const existing = game.worlds.find((w) => w.name === CHECK_NAME)
          if (existing) { checkWorld.id = existing.id; if (game.worldId !== existing.id) { checkWorld.back = game.worldId; game.switchWorld(existing.id) } }
          else { checkWorld.back = game.worldId; game.createWorld({ name: CHECK_NAME, seed: 'claude-check', mode: 'creative' }); checkWorld.id = game.worldId }
        }
      } else if (input.world === 'back') {
        const entry = game.worlds.find((w) => w.id === checkWorld.id)
        if (game.playing) game.end('tool check finished')
        if (entry && entry.name === CHECK_NAME) {
          const target = game.worlds.some((w) => w.id === checkWorld.back) ? checkWorld.back : game.worlds.find((w) => w.id !== entry.id)?.id
          if (target && game.worldId === entry.id) game.switchWorld(target)
          game.deleteWorld(entry.id)
        }
        checkWorld.id = null
        checkWorld.back = null
      } else if (input.world) throw new Error('world must be "test" or "back"')

      if (input.mode) {
        needCheck('mode')
        if (input.mode !== 'creative' && input.mode !== 'survival') throw new Error('mode must be "creative" or "survival"')
        game.setMode(input.mode)
      }
      if (input.play === true && !game.playing) {
        // press Play without taking the user's mouse, and without pulling keyboard focus out of what they are typing in
        game.lockPointer = () => {}
        game.root.focus = () => {}
        try { game.begin() } finally { delete game.lockPointer; delete game.root.focus }
      } else if (input.play === false && game.playing) game.end('asked to stop')

      if (input.swing !== undefined) {
        // hold the held-tool swing pose still so a screenshot can catch it (0 lets go); the game's own frame loop would let it fade in a fraction of a second
        clearInterval(swingHold.timer)
        swingHold.timer = 0
        const amount = Math.max(0, Math.min(1, Number(input.swing) || 0))
        if (amount > 0) {
          swingHold.timer = setInterval(() => {
            if (!game.playing || (checkWorld.id && game.worldId !== checkWorld.id)) { clearInterval(swingHold.timer); swingHold.timer = 0; return }
            game.swing = amount
          }, 16)
        }
      }
      if (input.play === false || input.world === 'back') { clearInterval(swingHold.timer); swingHold.timer = 0 }

      if (input.hotbar) {
        needCheck('hotbar')
        names(input.hotbar).slice(0, 9).forEach((n, i) => { game.hotbar[i] = blockId(n) })
        game.drawHotbar()
      }
      if (input.give) {
        needCheck('give')
        if (!game.survival.on) throw new Error('give needs Survival: set mode "survival" first')
        const got = names(input.give).map((n) => [blockId(n), 1])
        game.give(got)
        game.drawHotbar()
      }
      if (input.open === 'inventory') game.openInventory(2)
      else if (input.open === 'palette') {
        if (game.survival.on) throw new Error('The palette is for Creative: use open "inventory" in Survival')
        game.openPalette()
      } else if (input.open === 'close') game.closePalette(false)
      else if (input.open) throw new Error('open must be "inventory", "palette" or "close"')

      await new Promise((resolve) => setTimeout(resolve, Math.max(0, Math.min(20, input.wait ?? 1.5)) * 1000))
      if (input.show) {
        const root = game.root
        const spot = [...root.querySelectorAll('[title]')].find((e) => e.title && e.title.toLowerCase().startsWith(String(input.show).toLowerCase()))
        spot?.scrollIntoView({ block: 'center' })
      }
      let lockNote = ''
      if (input.lock_test) {
        // The one place a real mouse grab is made, only when asked: press Play for real, see whether the lock was granted, then let go.
        needCheck('lock_test')
        if (game.playing) game.end('lock test')
        game.begin()
        // ask once more directly, only to read why the browser says no
        let why = ''
        const onErr = () => { why += ' [pointerlockerror event]' }
        document.addEventListener('pointerlockerror', onErr)
        const state = `user activation: ${navigator.userActivation?.isActive}, document focused: ${document.hasFocus()}, canvas connected: ${game.canvas.isConnected}`
        try { await game.canvas.requestPointerLock() } catch (e) { why += ` [${e?.name}: ${e?.message}]` }
        why += ` (${state})`
        await new Promise((resolve) => setTimeout(resolve, 1200))
        const held = document.pointerLockElement === game.canvas
        document.removeEventListener('pointerlockerror', onErr)
        lockNote = `Mouse lock test: ${held ? 'the mouse WAS held (pointer lock granted)' : 'the mouse was NOT held (pointer lock refused' + (game.fallbackLook ? ', fallback look on' : '') + ')'}${why}; released again. `
        game.end('lock test finished')
      }
      return {
        ok: true,
        message: lockNote + `World "${game.worldEntry().name}" (${game.survival.on ? 'Survival' : 'Creative'}), ${game.playing ? 'playing' : 'on the menu'}, ${game.paletteOpen ? 'inventory or palette open' : 'no inventory open'}. ` +
          `The test world is ${inCheck() ? 'active' : 'not active'}. Now take a screenshot of the panel "voxel-valley.panel".`,
      }
    },
  })

  return put_away
}
