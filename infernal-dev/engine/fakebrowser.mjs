// A small fake browser for running Infernal in Node.
export const stats = { nonFinite: [], gradients: 0, wheelListeners: 0 }
export let fakeNow = 0
export function advanceClock(ms) { fakeNow += ms }

function checkFinite(name, args) {
  for (const a of args) {
    if (typeof a === 'number' && !Number.isFinite(a)) {
      if (stats.nonFinite.length < 20) stats.nonFinite.push(`${name}(${args.join(',')})`)
      return
    }
  }
}

function gradient() {
  stats.gradients++
  return {
    addColorStop(o, c) {
      if (!(o >= 0 && o <= 1)) throw new RangeError(`addColorStop offset ${o} outside 0..1`)
      if (typeof c !== 'string') throw new TypeError('color must be a string')
    },
  }
}

function makeContext(canvas) {
  const state = { fillStyle: '#000', strokeStyle: '#000', globalCompositeOperation: 'source-over', imageSmoothingEnabled: true, lineWidth: 1, font: '10px sans-serif' }
  const imageData = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) })
  const base = {
    canvas,
    createImageData: (w, h) => imageData(w, h),
    getImageData: (x, y, w, h) => imageData(w, h),
    putImageData: (...a) => checkFinite('putImageData', a.slice(1)),
    createLinearGradient: (...a) => { checkFinite('createLinearGradient', a); return gradient() },
    createRadialGradient: (...a) => {
      checkFinite('createRadialGradient', a)
      if (a[2] < 0 || a[5] < 0) throw new RangeError('negative radial gradient radius')
      return gradient()
    },
    arc: (x, y, r, ...rest) => {
      checkFinite('arc', [x, y, r, ...rest])
      if (r < 0) throw new RangeError(`arc radius ${r} is negative`)
    },
    ellipse: (x, y, rx, ry, ...rest) => {
      checkFinite('ellipse', [x, y, rx, ry, ...rest])
      if (rx < 0 || ry < 0) throw new RangeError(`ellipse radius ${rx},${ry} is negative`)
    },
    measureText: (s) => ({ width: String(s).length * 6 }),
    drawImage: (img, ...a) => {
      if (!img) throw new TypeError('drawImage with no image')
      checkFinite('drawImage', a)
    },
  }
  for (const m of ['fillRect', 'clearRect', 'strokeRect', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'rect', 'translate', 'rotate', 'scale', 'fillText', 'strokeText']) {
    base[m] = (...a) => checkFinite(m, a)
  }
  return new Proxy(base, {
    get(t, k) {
      if (k in t) return t[k]
      if (k in state) return state[k]
      return () => {}
    },
    set(t, k, v) {
      state[k] = v
      return true
    },
  })
}

class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase()
    this.children = []
    this.style = {}
    this.className = ''
    this.listeners = {}
    this.clientWidth = 640
    this.clientHeight = 400
    this.parent = null
  }
  append(...c) { for (const x of c) { x.parent = this; this.children.push(x) } }
  appendChild(c) { this.append(c); return c }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this) }
  addEventListener(type, fn, opts) {
    ;(this.listeners[type] ||= []).push(fn)
    if (type === 'wheel') {
      stats.wheelListeners++
      if (!opts || opts.passive !== false) throw new Error('wheel listener must be passive: false to preventDefault')
    }
  }
  removeEventListener(type, fn) { if (this.listeners[type]) this.listeners[type] = this.listeners[type].filter((f) => f !== fn) }
  dispatch(type, ev = {}) { for (const fn of this.listeners[type] || []) fn({ preventDefault() {}, stopPropagation() {}, ...ev }) }
  focus() { document.activeElement = this; this.dispatch('focus') }
  blur() { if (document.activeElement === this) document.activeElement = null; this.dispatch('blur') }
  getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight } }
}
class FakeCanvas extends FakeElement {
  constructor() { super('canvas'); this.width = 300; this.height = 150; this._ctx = null }
  getContext() { return (this._ctx ||= makeContext(this)) }
  requestPointerLock() { document.pointerLockElement = this; for (const fn of docListeners.pointerlockchange || []) fn(); return Promise.resolve() }
  toDataURL() { return 'data:image/png;base64,' }
}

const docListeners = {}
export const document = {
  createElement: (tag) => (tag === 'canvas' ? new FakeCanvas() : new FakeElement(tag)),
  pointerLockElement: null,
  activeElement: null,
  exitPointerLock() { this.pointerLockElement = null; for (const fn of docListeners.pointerlockchange || []) fn() },
  addEventListener(t, fn) { (docListeners[t] ||= []).push(fn) },
  removeEventListener(t, fn) { if (docListeners[t]) docListeners[t] = docListeners[t].filter((f) => f !== fn) },
}

const winListeners = {}
export const window = {
  addEventListener(t, fn) { (winListeners[t] ||= []).push(fn) },
  removeEventListener(t, fn) { if (winListeners[t]) winListeners[t] = winListeners[t].filter((f) => f !== fn) },
}
export function fireWindow(type, ev = {}) { for (const fn of winListeners[type] || []) fn(ev) }
export const listenerCount = () => Object.values(winListeners).reduce((n, a) => n + a.length, 0) + Object.values(docListeners).reduce((n, a) => n + a.length, 0)

export const observers = []
class ResizeObserver {
  constructor(cb) { this.cb = cb; this.targets = []; observers.push(this) }
  observe(t) { this.targets.push(t) }
  disconnect() { this.targets = []; const i = observers.indexOf(this); if (i >= 0) observers.splice(i, 1) }
}
export function resizeAll(w, h) {
  for (const o of observers) for (const t of o.targets) { t.clientWidth = w; t.clientHeight = h; o.cb([{ target: t }]) }
}

// AudioContext that throws where browsers do.
function param(name, v = 0) {
  let value = v
  const check = (x, what) => { if (!Number.isFinite(x)) throw new TypeError(`${name}.${what}: non-finite ${x}`) }
  return {
    get value() { return value },
    set value(x) { check(x, 'value'); value = x },
    setValueAtTime(x, t) { check(x, 'setValueAtTime'); check(t, 'time') },
    linearRampToValueAtTime(x, t) { check(x, 'linearRamp'); check(t, 'time') },
    exponentialRampToValueAtTime(x, t) { check(x, 'expRamp'); check(t, 'time'); if (x === 0) throw new RangeError('exponentialRampToValueAtTime to 0') },
    setTargetAtTime(x, t, c) { check(x, 'setTarget'); check(t, 'time'); check(c, 'const') },
    cancelScheduledValues() {}, cancelAndHoldAtTime() {},
  }
}
function node(ac) {
  const t = { connect: (n) => n, disconnect() {}, start() {}, stop() {}, context: ac }
  return new Proxy(t, {
    get(o, k) { if (k in o) return o[k]; if (typeof k === 'symbol' || k === 'then') return undefined; o[k] = param(String(k), 1); return o[k] },
    set(o, k, v) { o[k] = v; return true },
  })
}
export class AudioContext {
  constructor() { this.sampleRate = 44100; this.currentTime = 0; this.state = 'running'; this.destination = node(this) }
  createBuffer(ch, len, rate) {
    if (!(rate >= 3000 && rate <= 768000)) throw new RangeError(`buffer sample rate ${rate}`)
    if (!(len > 0)) throw new RangeError(`buffer length ${len}`)
    const data = Array.from({ length: ch }, () => new Float32Array(len))
    return { length: len, sampleRate: rate, numberOfChannels: ch, duration: len / rate, getChannelData: (i) => data[i] }
  }
  resume() { this.state = 'running'; return Promise.resolve() }
  suspend() { this.state = 'suspended'; return Promise.resolve() }
  close() { this.state = 'closed'; return Promise.resolve() }
  decodeAudioData() { return Promise.reject(new Error('no')) }
}
for (const m of ['createGain', 'createBiquadFilter', 'createWaveShaper', 'createDelay', 'createBufferSource', 'createStereoPanner', 'createOscillator', 'createDynamicsCompressor', 'createConvolver', 'createChannelMerger', 'createChannelSplitter', 'createAnalyser', 'createConstantSource']) {
  AudioContext.prototype[m] = function () { return node(this) }
}
AudioContext.prototype.createPeriodicWave = function () { return {} }

export function install() {
  globalThis.document = document
  globalThis.window = window
  globalThis.ResizeObserver = ResizeObserver
  globalThis.AudioContext = AudioContext
  globalThis.requestAnimationFrame = () => 1
  globalThis.cancelAnimationFrame = () => {}
  Object.defineProperty(globalThis, 'performance', { value: { now: () => fakeNow }, configurable: true, writable: true })
  globalThis.__INFERNAL_TEST__ = true
}

export function makeApi(pluginJson) {
  const defaults = {}
  for (const s of pluginJson.settings || []) defaults[s.key] = s.default
  const values = { ...defaults }
  const logs = { warn: [], error: [], info: [] }
  let panel = null
  const api = {
    plugin: { name: 'infernal' },
    styles: { add: () => ({ set() {}, dispose() {} }) },
    panels: { register: (p) => { panel = p; return { dispose() {} } } },
    commands: { register: () => ({ dispose() {} }), execute() {} },
    layout: { show() {} },
    settings: {
      get: (k, d) => (k in values ? values[k] : d),
      set: (k, v) => { values[k] = v; return Promise.resolve() },
      onDidChange: () => ({ dispose() {} }),
    },
    app: { reducedMotion: () => api._reduced, onDidChangeReducedMotion: () => ({ dispose() {} }) },
    log: {
      warn: (...a) => logs.warn.push(a.join(' ')),
      error: (...a) => logs.error.push(a.join(' ')),
      info: (...a) => logs.info.push(a.join(' ')),
    },
    notifications: { show() {} },
    _reduced: false,
  }
  return { api, logs, values, getPanel: () => panel }
}

export function mountPanel(panel) {
  const el = new FakeElement('div')
  const visSubs = []
  const ctx = { visible: true, onDidChangeVisibility: (fn) => { visSubs.push(fn); return { dispose() {} } } }
  const dispose = panel.mount(el, ctx)
  const root = el.children[0]
  const canvas = root.children[0]
  return { el, root, canvas, hook: root.__infernal, dispose }
}
