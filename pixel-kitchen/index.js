// A little pixel-art kitchen in a panel. The scene is drawn at a low resolution
// (128 x 80 "pixels") into a small canvas, then scaled up by a whole number so the
// pixels stay crisp. Wall and floor stretch to fill whatever shape the panel is.

const W = 128
const H = 80
const MIN_W = 104

const C = {
  wall: '#f4e4c1', wallDot: '#e6cfa2', baseboard: '#dcc49a',
  tile: '#d7ecef', grout: '#b4d0d6',
  floorA: '#efe3cc', floorB: '#b9765c',
  wood: '#c07443', woodDark: '#8d4b28', woodLight: '#dc9663', knob: '#f3d36b', kick: '#5b3219',
  counter: '#f4f7f7', counterEdge: '#a9b6bb', counterLip: '#7c8a90',
  steel: '#c3ccd2', steelDark: '#8f9aa1', steelLight: '#e8edf0',
  stove: '#e4e8ea', stoveMid: '#cfd5d8', stoveDark: '#33373e', glass: '#262a30',
  fridge: '#eef6f7', fridgeShade: '#c6d6db', fridgeHandle: '#8796a0',
  pot: '#d0413a', potDark: '#9c2b26', potLight: '#ee7a6c',
  frame: '#fffaf0', frameShade: '#d8cbb2', curtain: '#d94f4f', curtainLight: '#f3c9c9',
  leaf: '#5bb85d', leafDark: '#2f7d3b', terra: '#c8643c', terraDark: '#934323',
  fur: '#e8954a', furStripe: '#c46f2c', furLight: '#f8d6aa', furDark: '#4a2c1d', eye: '#8fdc5a', nose: '#f08aa0',
  toast: '#e8bb74', crust: '#a8682e', jar: '#cfe9f1', cookie: '#9b5d2e', choc: '#5a3418',
  heart: '#ff5f87', water: '#6cc4ff', waterLight: '#d4f0ff',
  red: '#e24c4c', blue: '#3e8ed0', yellow: '#f2b632', green: '#4caf50',
}

const CAT = [
  '.o.....o.',
  '.ofo.ofo.',
  '.ofooofo.',
  '.ofsfsfo.',
  '.ofefefo.',
  '.offpffo.',
  '..offfo..',
  '.offfffo.',
  'offlllffo',
  'osflllfso',
  'offlllffo',
  '.ooooooo.',
]
const TAIL_A = [[9, 10], [10, 10], [11, 9], [11, 8], [11, 7], [10, 6]]
const TAIL_B = [[9, 10], [10, 10], [11, 10], [12, 9], [12, 8], [13, 7]]
const CAT_X = 24
const CAT_Y = 54

const HEART = ['oo.oo', 'ooooo', '.ooo.', '..o..']

const CLOCK = [
  '..ooooo..',
  '.offfffo.',
  'offfffffo',
  'offfffffo',
  'offfffffo',
  'offfffffo',
  'offfffffo',
  '.offfffo.',
  '..ooooo..',
]

const PLANT = [
  '..g.l..',
  '.lg.gl.',
  'l.lgl.g',
  '.glglg.',
  '..lgl..',
]

const mod = (a, n) => ((a % n) + n) % n

/** @param {import('../tinkr-api').TinkrApi} api */
export function activate(api) {
  api.styles.add(`
    .pixel-kitchen { flex: 1; min-width: 0; min-height: 0; position: relative; overflow: hidden; background: ${C.wall}; }
    .pixel-kitchen canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block;
      image-rendering: pixelated; touch-action: none; }
  `)

  api.panels.register({
    id: 'panel',
    title: 'Kitchen',
    location: 'right',
    icon: 'M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM3 10h18M9 7c0-1.5 1-1.5 1-3M14 7c0-1.5 1-1.5 1-3',
    mount: (el, ctx) => mountKitchen(el, ctx, api),
  })

  api.commands.register({
    id: 'open',
    title: 'Kitchen: open',
    run: () => api.layout.show('pixel-kitchen.panel'),
  })
}

/**
 * @param {HTMLElement} el
 * @param {import('../tinkr-api').PanelContext} panel
 * @param {import('../tinkr-api').TinkrApi} api
 */
function mountKitchen(el, panel, api) {
  const root = document.createElement('div')
  root.className = 'pixel-kitchen'
  const canvas = document.createElement('canvas')
  root.append(canvas)
  el.append(root)
  const out = canvas.getContext('2d')
  const buf = document.createElement('canvas')
  const g = buf.getContext('2d')

  let scale = 1
  let LW = W
  let LH = H
  let ox = 0
  let oy = 0
  let reduced = api.app.reducedMotion()
  let busy = api.app.activity().kind !== 'idle'

  const s = {
    t: 0,
    burner: api.settings.get('burner', true),
    toastAt: -99, // when the toast last popped
    fridgeUntil: -1, // fridge stays open until this time
    waterUntil: -1,
    dripAt: 2,
    dripY: -1,
    blinkUntil: -1,
    nextBlink: 3,
    lidUp: false,
    steam: /** @type {{x:number,y:number,age:number,seed:number}[]} */ ([]),
    steamClock: 0,
    hearts: /** @type {{x:number,y:number,age:number}[]} */ ([]),
    flicker: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    flickerClock: 0,
  }

  // ---- drawing helpers (core coordinates) -------------------------------------
  const R = (x, y, w, h, c) => {
    g.fillStyle = c
    g.fillRect(ox + x, oy + y, w, h)
  }
  const P = (x, y, c) => R(x, y, 1, 1, c)
  const sprite = (map, x, y, colors) => {
    for (let r = 0; r < map.length; r++)
      for (let c = 0; c < map[r].length; c++) {
        const col = colors[map[r][c]]
        if (col) P(x + c, y + r, col)
      }
  }

  function drawRoom() {
    g.fillStyle = C.wall
    g.fillRect(0, 0, LW, LH)
    // Wallpaper dots
    g.fillStyle = C.wallDot
    for (let y = 0; y < oy + 61; y++) {
      const ry = y - oy
      if (mod(ry, 6) !== 2) continue
      const shift = mod(Math.floor(ry / 6), 2) ? 3 : 0
      for (let x = mod(ox + shift, 6); x < LW; x += 6) g.fillRect(x, y, 1, 1)
    }
    // Baseboard
    g.fillStyle = C.baseboard
    g.fillRect(0, oy + 61, LW, 3)
    // Checkered floor
    const fy = oy + 64
    for (let ty = 0; fy + ty * 4 < LH; ty++)
      for (let tx = Math.floor(-ox / 8) - 1; ox + tx * 8 < LW; tx++) {
        g.fillStyle = (tx + ty) & 1 ? C.floorB : C.floorA
        g.fillRect(ox + tx * 8, fy + ty * 4, 8, 4)
      }
    g.fillStyle = 'rgba(0,0,0,0.08)'
    g.fillRect(0, fy, LW, 1)
  }

  // Things on the wall above the cabinets and on the floor, seen when the panel is tall.
  function drawExtras() {
    // A shelf with jars and a plate
    R(5, -6, 32, 1, C.woodDark)
    R(6, -5, 2, 2, C.woodDark); R(34, -5, 2, 2, C.woodDark)
    R(7, -12, 5, 6, C.jar); R(7, -13, 5, 1, C.red); R(8, -10, 3, 3, C.yellow)
    R(14, -11, 5, 5, C.jar); R(14, -12, 5, 1, C.green); R(15, -9, 3, 2, C.cookie)
    R(22, -15, 9, 9, '#ffffff'); R(23, -14, 7, 7, '#d6ecf7'); R(25, -12, 3, 3, C.blue)
    R(32, -10, 3, 4, C.terra); P(32, -12, C.leaf); P(33, -11, C.leafDark); P(34, -13, C.leaf)
    // A framed picture of a lemon
    R(73, -17, 19, 14, C.woodDark)
    R(74, -16, 17, 12, '#fff6dc')
    R(79, -13, 7, 5, '#ffd34d'); R(78, -12, 9, 3, '#ffd34d'); P(86, -11, '#e8b923')
    P(80, -12, '#fff3a0'); R(82, -14, 2, 1, C.leaf)
    // A rug in front of the sink
    R(68, 67, 28, 6, '#5b8fb9')
    R(69, 68, 26, 4, '#7fb0d6')
    for (let x = 70; x < 94; x += 3) P(x, 70, C.frame)
    for (let x = 68; x < 96; x += 2) { P(x, 66, '#5b8fb9'); P(x, 73, '#5b8fb9') }
  }

  function drawBacksplash() {
    R(3, 32, 104, 13, C.grout)
    for (let y = 32; y < 45; y += 4)
      for (let x = 3; x < 107; x += 5) R(x + 1, y + 1, Math.min(4, 106 - x), Math.min(3, 44 - y), C.tile)
  }

  function door(x, y, w, h, kx, ky) {
    R(x, y, w, h, C.woodDark)
    R(x + 1, y + 1, w - 2, h - 2, C.wood)
    R(x + 2, y + 2, w - 4, 1, C.woodLight)
    R(x + 2, y + 2, 1, h - 4, C.woodLight)
    if (kx != null) P(kx, ky, C.knob)
  }

  function drawUpperCabinet() {
    R(3, 5, 37, 23, C.woodDark)
    door(4, 6, 17, 21, 19, 22)
    door(21, 6, 18, 21, 22, 22)
    R(3, 28, 37, 1, C.wallDot) // shadow
    // Utensil rail
    R(7, 30, 28, 1, C.steelDark)
    // spatula
    R(10, 31, 1, 5, C.woodDark); R(9, 36, 3, 3, C.steelDark)
    // ladle
    R(17, 31, 1, 6, C.steel); R(16, 37, 3, 2, C.steelDark)
    // whisk
    R(24, 31, 1, 3, C.woodDark); R(23, 34, 3, 4, C.steel); R(24, 35, 1, 2, C.tile)
    // little pan
    R(31, 31, 1, 3, C.stoveDark); R(29, 34, 5, 3, C.stoveDark); R(30, 35, 3, 1, '#4b5059')
  }

  function drawHood() {
    g.fillStyle = C.steel
    g.fillRect(ox + 47, 0, 11, oy + 16)
    g.fillStyle = C.steelLight
    g.fillRect(ox + 48, 0, 1, oy + 16)
    g.fillStyle = C.steelDark
    g.fillRect(ox + 57, 0, 1, oy + 16)
    for (let i = 0; i < 6; i++) R(47 - i, 16 + i, 11 + i * 2, 1, C.steel)
    for (let i = 0; i < 6; i++) P(47 - i, 16 + i, C.steelLight)
    R(41, 22, 23, 2, C.steelDark)
    R(48, 24, 9, 1, '#ffe9a0')
  }

  function sky(h) {
    // top, bottom colors and whether it's night
    if (h < 5 || h >= 21) return ['#141a36', '#232d55', 'night']
    if (h < 7) return ['#6a7fdb', '#f4a582', 'dawn']
    if (h < 17) return ['#7fc8f0', '#c9ecfb', 'day']
    if (h < 19) return ['#8a5fbf', '#f6a65b', 'dusk']
    return ['#2b2a5e', '#5a3d7a', 'night']
  }

  function drawWindow(now) {
    const h = now.getHours() + now.getMinutes() / 60
    const [top, bottom, kind] = sky(h)
    R(69, 7, 27, 25, C.frameShade)
    R(70, 8, 25, 23, C.frame)
    // Sky with a dithered seam
    R(71, 9, 23, 10, top)
    R(71, 19, 23, 11, bottom)
    for (let x = 71; x < 94; x++) if (x & 1) P(x, 19, top); else P(x, 18, bottom)
    g.save()
    g.beginPath()
    g.rect(ox + 71, oy + 9, 23, 21)
    g.clip()
    if (kind === 'night') {
      for (const [x, y] of [[73, 11], [78, 14], [88, 10], [91, 15], [75, 22], [86, 25], [92, 22]])
        P(x, y, (x + Math.floor(s.t * 1.5)) % 5 ? '#fdf6d8' : '#8c93b8')
      R(85, 11, 3, 3, '#fdf6d8')
      R(86, 11, 2, 2, top)
    } else {
      const sunY = kind === 'day' ? 11 : 22
      R(74, sunY, 4, 4, '#ffd34d')
      R(75, sunY - 1, 2, 6, '#ffd34d')
      R(73, sunY + 1, 6, 2, '#ffd34d')
      // A drifting cloud
      const cx = 71 + Math.floor(mod(s.t * 2, 40)) - 10
      R(cx, 13, 8, 2, '#ffffff')
      R(cx + 2, 12, 4, 1, '#ffffff')
      R(cx + 12, 24, 6, 2, '#ffffffcc')
    }
    g.restore()
    R(82, 9, 1, 21, C.frame)
    R(71, 19, 23, 1, C.frame)
    // Sill
    R(67, 31, 31, 2, C.frame)
    R(67, 33, 31, 1, C.frameShade)
    // Valance
    R(68, 5, 29, 3, C.curtain)
    for (let x = 68; x < 97; x++) {
      if (mod(x, 4) === 1) P(x, 6, C.curtainLight)
      if (mod(x, 4) !== 3) P(x, 8, C.curtain)
    }
    // Plant on the sill
    R(86, 27, 5, 4, C.terra)
    R(86, 27, 5, 1, C.terraDark)
    sprite(PLANT, 85, 22, { g: C.leaf, l: C.leafDark })
    return kind
  }

  function drawClock(now) {
    sprite(CLOCK, 97, 10, { o: '#5b8fb9', f: C.frame })
    const cx = 101
    const cy = 14
    for (const [x, y] of [[101, 11], [104, 14], [101, 17], [98, 14]]) P(x, y, '#b7c3cc')
    const hand = (angle, len, color) => {
      for (let i = 1; i <= len; i++)
        P(Math.round(cx + Math.sin(angle) * i), Math.round(cy - Math.cos(angle) * i), color)
    }
    const m = now.getMinutes() + now.getSeconds() / 60
    const hr = (now.getHours() % 12) + m / 60
    hand((m / 60) * Math.PI * 2, 3, '#33373e')
    hand((hr / 12) * Math.PI * 2, 2, '#33373e')
    if (!reduced) {
      const a = (now.getSeconds() / 60) * Math.PI * 2
      P(Math.round(cx + Math.sin(a) * 3), Math.round(cy - Math.cos(a) * 3), C.red)
    }
    P(cx, cy, C.red)
  }

  function drawFridge() {
    // A cereal box on top
    R(112, 4, 7, 7, C.yellow)
    R(113, 6, 5, 3, C.red)
    R(112, 4, 7, 1, '#d99a1e')
    if (s.t < s.fridgeUntil) {
      R(107, 11, 21, 53, C.fridgeShade)
      R(109, 13, 16, 49, '#fffbe8')
      R(109, 13, 16, 1, '#fff2a8')
      for (const y of [24, 36, 48]) R(109, y, 16, 1, '#cfe3ea')
      // freezer: ice tray and a pint of ice cream
      R(111, 20, 6, 3, '#bfe8ff'); R(112, 21, 1, 1, '#ffffff'); R(114, 21, 1, 1, '#ffffff')
      R(119, 18, 4, 6, '#f7b2c4'); R(119, 18, 4, 1, '#e27a96')
      // milk and apples
      R(111, 28, 4, 8, '#ffffff'); R(112, 27, 2, 1, '#ffffff'); R(111, 31, 4, 2, C.blue)
      R(117, 33, 2, 3, C.red); R(120, 33, 2, 3, C.red); P(118, 32, C.green); P(121, 32, C.green)
      // cheese and a bottle
      R(111, 44, 5, 4, '#f6d04d'); P(112, 45, '#d9a92a'); P(114, 46, '#d9a92a')
      R(119, 40, 2, 8, '#3a9d5d'); R(119, 38, 1, 2, '#3a9d5d'); P(119, 41, '#7fd39b')
      // crisper with veggies
      P(113, 52, C.green); P(114, 51, C.green); R(113, 53, 1, 1, '#f28c28')
      P(120, 52, C.leafDark); P(121, 51, C.green)
      R(110, 53, 14, 8, '#d7ecef'); R(110, 53, 14, 1, '#b4d0d6')
      // the door, swung open toward us
      R(127, 12, 4, 51, C.fridge)
      R(127, 12, 1, 51, C.fridgeShade)
      for (const y of [28, 40]) R(128, y, 3, 1, C.fridgeHandle)
      return
    }
    R(107, 11, 21, 53, C.fridgeShade)
    R(108, 12, 19, 51, C.fridge)
    R(108, 26, 19, 1, C.fridgeShade)
    R(126, 12, 1, 51, C.fridgeShade)
    R(109, 12, 1, 51, '#ffffff')
    R(111, 17, 1, 7, C.fridgeHandle)
    R(111, 29, 1, 12, C.fridgeHandle)
    // A drawing stuck on with a magnet
    R(115, 32, 8, 9, '#ffffff')
    R(116, 36, 6, 1, C.green)
    R(117, 33, 2, 2, C.yellow)
    R(120, 35, 1, 1, C.red); R(119, 34, 1, 3, C.red)
    P(118, 31, C.red)
    P(120, 16, C.green); P(123, 20, C.blue); P(114, 46, C.yellow); P(122, 50, C.red)
    R(109, 63, 2, 1, C.stoveDark); R(124, 63, 2, 1, C.stoveDark)
  }

  function drawLower() {
    // Countertop
    R(2, 45, 105, 1, C.counter)
    R(2, 46, 105, 1, C.counterEdge)
    R(2, 47, 105, 1, C.counterLip)
    // Left cabinets
    R(3, 48, 37, 14, C.woodDark)
    door(4, 49, 17, 4, 12, 50)
    door(21, 49, 18, 4, 29, 50)
    door(4, 54, 17, 8, 19, 56)
    door(21, 54, 18, 8, 22, 56)
    R(3, 62, 37, 2, C.kick)
    // Stove
    R(40, 45, 25, 1, C.stoveDark)
    R(40, 46, 25, 2, C.stoveMid)
    R(40, 48, 25, 14, C.stoveDark)
    R(41, 48, 23, 13, C.stove)
    R(41, 49, 23, 3, C.stoveMid)
    for (const x of [43, 47, 57, 60]) R(x, 49, 2, 2, C.stoveDark)
    R(52, 50, 2, 1, s.burner ? '#ff5b4a' : '#7a7f86')
    R(42, 53, 21, 1, '#b8c0c4')
    R(44, 54, 17, 1, C.steelDark)
    R(45, 56, 15, 4, C.glass)
    P(46, 56, '#5a616b'); P(47, 56, '#5a616b'); P(46, 57, '#5a616b')
    R(40, 62, 25, 2, '#26292e')
    // Right cabinets: under the sink, then a stack of drawers
    R(65, 48, 42, 14, C.woodDark)
    door(66, 49, 14, 13, 78, 54)
    door(80, 49, 14, 13, 82, 54)
    door(94, 49, 12, 4, 99, 50)
    door(94, 53, 12, 4, 99, 54)
    door(94, 57, 12, 5, 99, 59)
    R(65, 62, 42, 2, C.kick)
  }

  function drawSink() {
    R(71, 45, 22, 1, '#7d8a90')
    R(80, 43, 4, 2, C.steelDark)
    R(81, 36, 2, 7, C.steel)
    P(81, 37, C.steelLight)
    R(77, 36, 5, 2, C.steel)
    R(77, 36, 4, 1, C.steelLight)
    P(77, 38, C.steelDark)
    R(78, 42, 2, 1, C.steel); P(78, 41, C.red)
    R(84, 42, 2, 1, C.steel); P(85, 41, C.blue)
    if (s.t < s.waterUntil) {
      R(77, 39, 1, 6, C.water)
      const f = Math.floor(s.t * 12)
      P(77, 40 + (f % 4), C.waterLight)
      P(f & 1 ? 76 : 78, 44, C.water)
      P(f & 1 ? 79 : 75, 43, C.waterLight)
    } else if (s.dripY >= 0) {
      P(77, Math.round(s.dripY), C.water)
    }
  }

  function drawCounterStuff() {
    // Toast (behind the toaster), then the toaster
    const age = s.t - s.toastAt
    let lift = 0
    if (age < 0.15) lift = Math.round((age / 0.15) * 6)
    else if (age < 2.5) lift = age < 0.3 ? 6 : 5
    else if (age < 3) lift = Math.round(5 * (1 - (age - 2.5) / 0.5))
    if (reduced && age < 3) lift = 5
    for (const x of [10, 15]) {
      R(x, 37 - lift, 4, 4 + lift, C.crust)
      R(x + 1, 38 - lift, 2, 3 + lift, C.toast)
    }
    R(9, 38, 11, 1, C.steelLight)
    R(8, 39, 13, 5, C.steel)
    R(8, 44, 13, 1, C.steelDark)
    R(9, 40, 1, 3, C.steelLight)
    R(20, 40 + (lift ? 0 : 2), 2, 1, C.stoveDark)
    if (age < 0.6 && !reduced) for (const [x, y] of [[8, 31], [21, 32], [14, 29]]) P(x, y, '#fff3a0')
    // Cookie jar
    R(26, 36, 6, 2, C.pot); P(28, 35, C.potDark); P(29, 35, C.potDark)
    R(25, 38, 8, 7, C.jar)
    R(26, 39, 1, 4, '#ffffff')
    R(27, 40, 3, 2, C.cookie); P(28, 40, C.choc)
    R(28, 42, 3, 2, C.cookie); P(30, 43, C.choc)
    // Pot on the left burner
    const lidY = s.lidUp ? -1 : 0
    R(49, 33 + lidY, 3, 1, C.potDark)
    R(45, 34 + lidY, 11, 1, C.potDark)
    R(44, 35 + lidY, 13, 1, C.pot)
    R(44, 36, 13, 6, C.pot)
    R(45, 37, 2, 4, C.potLight)
    R(54, 37, 2, 5, C.potDark)
    R(44, 42, 13, 1, C.potDark)
    R(42, 37, 2, 1, C.potDark)
    R(57, 37, 2, 1, C.potDark)
    R(43, 44, 15, 1, '#1f2227')
    if (s.burner) {
      for (let i = 0; i < 13; i++) {
        const f = s.flicker[i]
        if (f > 0) P(44 + i, 43, f > 2 ? '#ffd166' : f > 1 ? '#9fd8ff' : '#4fa3ff')
      }
      if (s.flicker[0] > 1) P(43, 42, '#4fa3ff')
      if (s.flicker[12] > 1) P(57, 42, '#4fa3ff')
    }
    // Egg in a frying pan on the right burner
    R(58, 42, 6, 2, C.stoveDark)
    R(58, 42, 6, 1, '#555b63')
    R(64, 42, 4, 1, C.woodDark)
    R(59, 41, 4, 1, '#ffffff')
    R(60, 40, 2, 1, '#ffd34d')
    R(58, 44, 6, 1, '#1f2227')
  }

  function drawSteam() {
    for (const p of s.steam) {
      const life = p.age / 3
      g.globalAlpha = life < 0.15 ? 0.5 : Math.max(0, 0.85 - life * 0.9)
      P(Math.round(p.x), Math.round(p.y), '#ffffff')
      if (p.seed > 0.5) P(Math.round(p.x) + 1, Math.round(p.y), '#ffffff')
    }
    g.globalAlpha = 1
  }

  function drawCat() {
    R(CAT_X, 65, 10, 1, 'rgba(0,0,0,0.15)')
    const tail = !reduced && Math.sin(s.t * 2.2) > 0.2 ? TAIL_B : TAIL_A
    tail.forEach(([x, y], i) => P(CAT_X + x, CAT_Y + y, i === tail.length - 1 ? C.furDark : C.fur))
    sprite(CAT, CAT_X, CAT_Y, {
      o: C.furDark, f: C.fur, l: C.furLight, s: C.furStripe, p: C.nose,
      e: s.t < s.blinkUntil ? C.furDark : C.eye,
    })
    for (const h of s.hearts) {
      g.globalAlpha = Math.max(0, 1 - h.age / 1.6)
      sprite(HEART, Math.round(h.x), Math.round(h.y), { o: C.heart })
    }
    g.globalAlpha = 1
  }

  function draw() {
    if (!buf.width) return
    const now = new Date()
    g.imageSmoothingEnabled = false
    drawRoom()
    drawExtras()
    drawBacksplash()
    drawUpperCabinet()
    drawHood()
    const kind = drawWindow(now)
    drawClock(now)
    drawFridge()
    drawLower()
    drawSink()
    drawCounterStuff()
    drawSteam()
    drawCat()
    if (kind === 'night') {
      g.fillStyle = 'rgba(30,24,80,0.2)'
      g.fillRect(0, 0, LW, LH)
      g.fillStyle = 'rgba(255,220,140,0.10)'
      g.fillRect(ox + 40, oy + 24, 25, 22)
    }
    out.imageSmoothingEnabled = false
    out.clearRect(0, 0, canvas.width, canvas.height)
    out.drawImage(buf, 0, 0, LW * scale, LH * scale)
  }

  // ---- motion -----------------------------------------------------------------
  function update(dt) {
    s.t += dt
    if (s.t > s.nextBlink) {
      s.blinkUntil = s.t + 0.15
      s.nextBlink = s.t + 2 + Math.random() * 4
    }
    if (reduced) {
      s.steam.length = 0
      s.hearts.length = 0
      s.lidUp = false
      s.flicker.fill(1)
      return
    }
    // Flame flicker
    s.flickerClock -= dt
    if (s.flickerClock <= 0) {
      s.flickerClock = 0.08
      for (let i = 0; i < s.flicker.length; i++) s.flicker[i] = Math.floor(Math.random() * 4)
    }
    // Steam: more of it, and a rattling lid, while Claude is busy
    if (s.burner) {
      s.steamClock -= dt
      if (s.steamClock <= 0) {
        s.steamClock = busy ? 0.12 : 0.35
        s.steam.push({ x: 46 + Math.random() * 9, y: 32, age: 0, seed: Math.random() })
      }
      s.lidUp = busy && Math.sin(s.t * 23) > 0.6
    } else s.lidUp = false
    for (const p of s.steam) {
      p.age += dt
      p.y -= dt * (5 + p.seed * 3)
      p.x += Math.sin(p.age * 3 + p.seed * 6) * dt * 2
    }
    s.steam = s.steam.filter((p) => p.age < 3 && p.y > 24)
    // Faucet drip
    if (s.t >= s.waterUntil) {
      if (s.dripY >= 0) {
        s.dripY += dt * 14
        if (s.dripY > 44) {
          s.dripY = -1
          s.dripAt = s.t + 3 + Math.random() * 3
        }
      } else if (s.t > s.dripAt) s.dripY = 39
    }
    for (const h of s.hearts) {
      h.age += dt
      h.y -= dt * 6
    }
    s.hearts = s.hearts.filter((h) => h.age < 1.6)
  }

  // ---- interaction ------------------------------------------------------------
  const spots = [
    {
      x0: 40, y0: 32, x1: 68, y1: 63, title: 'Stove: turn the burner on or off',
      act() {
        s.burner = !s.burner
        api.settings.set('burner', s.burner)
        if (!s.burner) s.steam.length = 0
      },
    },
    { x0: 7, y0: 30, x1: 22, y1: 45, title: 'Toaster: make toast', act: () => (s.toastAt = s.t) },
    {
      x0: CAT_X - 1, y0: CAT_Y - 2, x1: CAT_X + 14, y1: 66, title: 'Cat: pet',
      act() {
        s.blinkUntil = s.t + 0.6
        if (!reduced) s.hearts.push({ x: CAT_X + 2 + Math.random() * 3, y: CAT_Y - 5, age: 0 })
      },
    },
    {
      x0: 106, y0: 10, x1: 131, y1: 64, title: 'Fridge: open or close',
      act: () => (s.fridgeUntil = s.t < s.fridgeUntil ? -1 : s.t + 5),
    },
    {
      x0: 70, y0: 35, x1: 93, y1: 46, title: 'Sink: run the water',
      act: () => (s.waterUntil = s.t < s.waterUntil ? -1 : s.t + 3),
    },
  ]

  function spotAt(e) {
    const r = canvas.getBoundingClientRect()
    if (!r.width || !r.height) return null
    const x = Math.floor(((e.clientX - r.left) * (canvas.width / r.width)) / scale) - ox
    const y = Math.floor(((e.clientY - r.top) * (canvas.height / r.height)) / scale) - oy
    return spots.find((sp) => x >= sp.x0 && x <= sp.x1 && y >= sp.y0 && y <= sp.y1) ?? null
  }

  const onMove = (e) => {
    const sp = spotAt(e)
    canvas.style.cursor = sp ? 'pointer' : ''
    canvas.title = sp ? sp.title : ''
  }
  const onDown = (e) => {
    if (e.button !== 0) return
    const sp = spotAt(e)
    if (sp) {
      sp.act()
      draw()
    }
  }
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerdown', onDown)

  // ---- sizing and the frame loop -----------------------------------------------
  function resize() {
    const dpr = window.devicePixelRatio || 1
    const cw = Math.max(1, Math.round(root.clientWidth * dpr))
    const ch = Math.max(1, Math.round(root.clientHeight * dpr))
    canvas.width = cw
    canvas.height = ch
    // The sides of the scene may be cut off a little (down to MIN_W wide) so a narrow
    // panel still gets a big kitchen.
    const fit = Math.min(cw / MIN_W, ch / H)
    scale = fit >= 1 ? Math.floor(fit) : fit
    LW = Math.ceil(cw / scale)
    LH = Math.ceil(ch / scale)
    buf.width = LW
    buf.height = LH
    ox = Math.floor((LW - W) / 2)
    // Spare height goes mostly to the wall, a little to the floor.
    oy = Math.floor((LH - H) * 0.75)
    draw()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(root)

  let raf = 0
  let last = 0
  let acc = 0
  function frame(now) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    acc += dt
    // About 20 frames a second suits pixel art; once a second when motion is reduced.
    const step = reduced ? 1 : 1 / 20
    if (acc < step) return
    update(acc)
    acc = 0
    draw()
  }
  const start = () => {
    if (raf) return
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  const stop = () => {
    cancelAnimationFrame(raf)
    raf = 0
  }
  if (panel.visible) start()
  const subs = [
    panel.onDidChangeVisibility((v) => (v ? start() : stop())),
    api.app.onDidChangeReducedMotion((v) => {
      reduced = v
      draw()
    }),
    api.app.onDidChangeActivity((a) => (busy = a.kind !== 'idle')),
  ]

  return () => {
    stop()
    ro.disconnect()
    subs.forEach((d) => d.dispose())
    canvas.removeEventListener('pointermove', onMove)
    canvas.removeEventListener('pointerdown', onDown)
    root.remove()
  }
}
