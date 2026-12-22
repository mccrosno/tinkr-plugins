// Horde: the simulation. No DOM in here (so tools/sim.mjs can run whole games in Node).
//
// Speed notes: enemies live in typed arrays and are binned into a uniform grid once per step with a counting
// sort (nothing is allocated in the hot loop); removals are deferred to the end of the step so grid indexes stay
// valid; effects (particles, numbers, lightning) live in fixed pools.
import {
  SLOTS_W, SLOTS_P, MAX_W, MAX_P, HEROES, WEAPONS, WEAPON_IDS, PASSIVES, PASSIVE_IDS,
  ER, EHP, ESP, EDMG, EXP, EKB, ENAME, PC, DEFAULT_META, isBoss, CURSES,
} from './data.js'
import { TAG, RELICS, RELIC_IDS, RARITY_WEIGHTS } from './relics.js'

const TAU = Math.PI * 2
export const ARENA = 2200
export const WALL = 44 // the band of forest around the edge that nobody can enter
const CELL = 64
const GW = Math.ceil(ARENA / CELL)
const MAXE = 620, MAXP = 300, MAXB = 180, MAXG = 420, MAXPART = 560, MAXNUM = 48, MAXLZ = 40, MAXMET = 16, MAXPUD = 44, MAXCH = 8
export const STEP = 1 / 60
const PR = 9

// Timed events: the night turns strange for a while. kind 1 = Blood Moon, 2 = Rat Plague.
export const EVENTS = [
  { at: 105, dur: 25, kind: 1, name: 'Blood moon rises' },
  { at: 170, dur: 16, kind: 2, name: 'The rats are coming' },
  { at: 215, dur: 18, kind: 3, name: 'The ghost parade' },
  { at: 255, dur: 30, kind: 1, name: 'Blood moon rises' },
]

export const EV = {
  SHOOT: 1, KILL: 2, GEM: 3, HURT: 4, LEVEL: 5, WAVE: 6, BOSS: 7, WIN: 8, LOSE: 9, PULSE: 10, ARC: 11, METEOR: 12, SPLASH: 20, CROW: 21,
  DASH: 13, CHEST: 14, EVOLVE: 15, ELITE: 16, HEART: 17, BLADE: 18, CRIT: 19,
}

const WAVES = [
  { at: 14, m: 'arc' }, { at: 36, m: 'ring' }, { at: 58, m: 'arc' }, { at: 82, m: 'swarm' }, { at: 106, m: 'ring' }, { at: 130, m: 'arc' },
  { at: 160, m: 'swarm' }, { at: 215, m: 'ring' }, { at: 240, m: 'arc' }, { at: 270, m: 'swarm' }, { at: 300, m: 'ring' }, { at: 330, m: 'arc' },
]
const ELITES = [60, 110, 160, 230, 290, 330]
export const BOSS1_AT = 190
export const BOSS2_AT = 360
/** How hard a run is, on top of Heat: enemy health, how many come, how hard they hit, and the embers a run pays. */
export const DIFFICULTY = {
  normal: { hp: 1, spawn: 1, dmg: 1, reward: 1 },
  hard: { hp: 1.25, spawn: 1.2, dmg: 1.12, reward: 1.3 },
  brutal: { hp: 1.8, spawn: 1.7, dmg: 1.45, reward: 1.7 },
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export class Game {
  constructor() {
    // ---- Enemies ----
    const f = (n) => new Float32Array(n)
    this.ex = f(MAXE); this.ey = f(MAXE); this.ekx = f(MAXE); this.eky = f(MAXE); this.ehp = f(MAXE); this.emax = f(MAXE)
    this.et = new Uint8Array(MAXE); this.eel = new Uint8Array(MAXE); this.esz = f(MAXE); this.ef = f(MAXE); this.esi = f(MAXE); this.eslow = f(MAXE); this.efz = f(MAXE)
    this.ea = f(MAXE); this.eb = f(MAXE); this.ec = f(MAXE); this.ed = f(MAXE); this.eg = f(MAXE); this.edx = f(MAXE); this.edy = f(MAXE)
    this.eid = new Int32Array(MAXE); this.ecell = new Int32Array(MAXE)
    this.ebn = f(MAXE); this.ebd = f(MAXE); this.emk = f(MAXE); this.esk = f(MAXE) // statuses: burning (time left, damage a second), marked, shocked
    this.cellStart = new Int32Array(GW * GW + 1); this.cellFill = new Int32Array(GW * GW + 1); this.cellItems = new Int32Array(MAXE)
    // ---- The hero's projectiles (bolts and glaives) ----
    this.px_ = f(MAXP); this.py_ = f(MAXP); this.pvx = f(MAXP); this.pvy = f(MAXP); this.pdm = f(MAXP); this.plf = f(MAXP)
    this.ppl = new Int8Array(MAXP); this.prd = f(MAXP); this.pk = new Uint8Array(MAXP); this.pph = new Uint8Array(MAXP); this.ptr = f(MAXP); this.ptk = f(MAXP)
    this.phit = new Int32Array(MAXP * 4); this.phn = new Uint8Array(MAXP); this.prot = f(MAXP)
    // ---- Enemy bullets ----
    this.bx = f(MAXB); this.by = f(MAXB); this.bvx = f(MAXB); this.bvy = f(MAXB); this.bl = f(MAXB); this.bd = f(MAXB)
    // ---- Pickups: 0 gem, 1 heart, 2 vacuum ----
    this.gx = f(MAXG); this.gy = f(MAXG); this.gv = f(MAXG); this.gs = f(MAXG); this.gt = new Uint8Array(MAXG)
    // ---- Chests ----
    this.cx_ = f(MAXCH); this.cy_ = f(MAXCH); this.ck = new Uint8Array(MAXCH); this.ct = f(MAXCH)
    // ---- Pulse rings ----
    this.rR = f(6); this.rM = f(6); this.rDm = f(6); this.rOn = new Uint8Array(6); this.rHit = new Int16Array(6); this.rEvo = new Uint8Array(6); this.rDelay = f(6)
    // ---- Meteors ----
    this.mx = f(MAXMET); this.my = f(MAXMET); this.mt = f(MAXMET); this.mdm = f(MAXMET); this.mr = f(MAXMET)
    // ---- Holy water puddles and the lantern beam ----
    this.ux = f(MAXPUD); this.uy = f(MAXPUD); this.ut = f(MAXPUD); this.ur = f(MAXPUD); this.ud = f(MAXPUD); this.uk = f(MAXPUD); this.uf = f(MAXPUD); this.ukd = new Uint8Array(MAXPUD); this.uN = 0
    this.bmT = 0; this.bmDur = 1; this.bmA = 0; this.bmDmg = 0; this.bmLen = 0; this.bmN = 0; this.bmTick = 0; this.bmEvo = 0; this.bmDir = 1; this.bmCd = 0
    // ---- Effects ----
    this.qx = f(MAXPART); this.qy = f(MAXPART); this.qvx = f(MAXPART); this.qvy = f(MAXPART); this.ql = f(MAXPART); this.qm = f(MAXPART)
    this.qs = f(MAXPART); this.qc = new Uint8Array(MAXPART)
    this.nx = f(MAXNUM); this.ny = f(MAXNUM); this.nv = f(MAXNUM); this.nl = f(MAXNUM); this.nk = new Uint8Array(MAXNUM)
    this.lx1 = f(MAXLZ); this.ly1 = f(MAXLZ); this.lx2 = f(MAXLZ); this.ly2 = f(MAXLZ); this.ll = f(MAXLZ)
    this.chainBuf = new Int32Array(32)
    this.ev = new Uint8Array(96); this.evN = 0
    // ---- What the panel tells us ----
    this.claudeTarget = 0; this.claudeLive = false; this.dmgBase = 1
    this.cl = { busy: false, work: 0, tool: '' }
    this.hudPadR = 0
    this.reduced = false
    this.showNums = true
    this.W = 360; this.H = 480; this.scale = 0.85; this.hw = 200; this.hh = 280
    this.reset({})
    this.state = 'title'
  }

  emit(code) { if (this.evN < 96) this.ev[this.evN++] = code }

  /**
   * Start a run. opts: hero (id), heat (0-3), mods (from the forge), weapons (ids unlocked in the pool).
   */
  reset(opts) {
    this.hero = HEROES[opts.hero] || HEROES.ember
    this.heat = opts.heat | 0
    this.diff = opts.diff || DIFFICULTY.normal
    this.curse = CURSES.find((c) => c.id === opts.curse) || CURSES[0]
    this.mods = { hp: 0, dmg: 0, speed: 0, magnet: 0, xp: 0, embers: 0, rerolls: 0, revive: 0, ...(opts.mods || {}) }
    this.pool = opts.weapons || DEFAULT_META.weapons
    this.relicPool = new Set(opts.relics || DEFAULT_META.relics)
    this.state = 'play'
    this.t = 0; this.frame = 0; this.kills = 0; this.bossKills = 0; this.evolutions = 0; this.won = false; this.score = 0; this.embers = 0; this.peak = 0
    this.n = 0; this.pn = 0; this.bn = 0; this.gn = 0; this.chn = 0; this.idc = 0; this.gridN = 0
    this.partN = 0; this.numN = 0; this.lzN = 0; this.metN = 0; this.uN = 0; this.bmT = 0; this.bmCd = 0
    this.rOn.fill(0)
    this.px = ARENA / 2; this.py = ARENA / 2; this.vx = 0; this.vy = 0; this.inv = 0; this.hurtT = 0
    this.fx = 1; this.fy = 0
    this.tx = 0; this.ty = 0; this.hasTarget = false; this.kx = 0; this.ky = 0
    this.spCd = 0; this.veilT = 0; this.dashT = 0; this.dashCd = 0; this.dashDx = 1; this.dashDy = 0
    this.wl = {}; this.wev = {}; this.wcd = {}; this.pl = {}; this.wOrder = []; this.pOrder = []
    this.rl = {}; this.rOrder = []; this.killTally = 0; this.hasteT = 0; this.still = 0; this.stillMul = 1; this.nineCd = 0; this.wardCd = 0; this.chain = 0; this.sparking = false; this.chestKind = 0
    this.addWeapon(opts.startWeapon && this.pool.includes(opts.startWeapon) ? opts.startWeapon : this.hero.weapon)
    this.level = 1; this.xp = 0; this.need = this.needFor(1)
    this.choices = []; this.rerolls = 2 + this.mods.rerolls; this.revive = this.mods.revive
    this.chestRes = []
    this.recalc()
    this.pmax = this.hpMax; this.php = this.hpMax
    this.oa = 0; this.otick = 0.15; this.glaiveCd = 0
    this.bladeN = 0; this.bladeR = 0; this.bladeA = 0; this.blade2N = 0; this.blade2R = 0; this.blade2A = 0
    this.c = 0; this.spawnAcc = 0; this.wave = 0; this.eliteIdx = 0
    this.boss1On = false; this.boss1Done = false; this.boss2On = false; this.bossTime = 0; this.enrage = 0
    this.phase2 = {}
    this.evIdx = 0; this.evKind = 0; this.evT = 0; this.evMax = 1
    this.endlessOn = false; this.paid = 0; this.nextEndBoss = 0; this.endBosses = 0
    this.bossAlive = false; this.bossHp = 0; this.bossMax = 1; this.bossName = ''
    this.surgeCool = 0
    this.banner = ''; this.bannerT = 0; this.introT = 0; this.introName = ''
    this.trauma = 0; this.freeze = 0; this.numTok = 0; this.levelFlash = 0
    this.evN = 0
    const heatN = this.heat
    this.hpHeat = (1 + 0.25 * heatN) * this.diff.hp
    this.spawnHeat = (1 + 0.15 * heatN) * this.diff.spawn * this.curse.spawn
    this.hpMul = this.hpHeat
    this.dmgScale = 1
    // Keepsakes: relics from the chapel that you begin the run holding.
    for (const id of (opts.keepsakes || [])) if (RELICS[id]) this.applyChoice({ k: 'r', id })
    this.pmax = this.hpMax; this.php = this.hpMax
  }

  needFor(level) { return 6 + 4 * (level - 1) + Math.floor((level - 1) ** 1.5) + (level > 5 ? 3 * (level - 5) : 0) }

  addWeapon(id) { this.wl[id] = 1; this.wev[id] = false; this.wcd[id] = 0.3; this.wOrder.push(id) }
  addPassive(id) { this.pl[id] = 1; this.pOrder.push(id) }

  recalc() {
    const p = this.pl, h = this.hero, m = this.mods
    this.dmgBase = (1 + 0.12 * (p.might || 0)) * (1 + m.dmg) * (1 + 0.6 * (this.rl.bargain || 0))
    this.relSpeed = 1 + 0.15 * (this.rl.bargain || 0) // the Devil's bargain: everything moves faster
    this.dmgMul = this.dmgBase * (1 + (this.claudeLive ? 0.2 * this.c : 0))
    this.cdBase = Math.max(0.3, 1 - 0.08 * (p.haste || 0))
    this.cdMul = this.cdBase
    this.area = 1 + 0.1 * (p.reach || 0)
    this.pspeed = 128 * (1 + 0.07 * (p.swift || 0)) * (1 + m.speed) * (h.speed || 1)
    this.magnetR = 60 * (1 + 0.25 * (p.magnet || 0)) * (1 + m.magnet)
    this.hpMax = Math.round((h.hp + m.hp + 20 * (p.vitality || 0)) * this.curse.hp)
    this.regen = 0.5 + 0.4 * (p.vitality || 0)
    this.crit = 0.05 + 0.06 * (p.fortune || 0) + (h.crit || 0)
    this.armor = 1 - 0.07 * (p.armor || 0)
    this.leech = 0.12 * (p.leech || 0)
    this.critMul = 2 + 0.25 * (p.edge || 0)
    this.xpMul = (1 + 0.08 * (p.growth || 0)) * (1 + m.xp) * (h.xp || 1) * (1 + 0.4 * (this.rl.tithe || 0))
  }

  // ---- View and input -----------------------------------------------------------------------------------------------
  setView(W, H) {
    this.W = W; this.H = H
    this.scale = clamp(Math.min(W, H) / 430, 0.6, 1.5)
    this.hw = W / 2 / this.scale
    this.hh = H / 2 / this.scale
  }
  camX() { const lo = this.hw, hi = ARENA - this.hw; return lo > hi ? ARENA / 2 : clamp(this.px, lo, hi) }
  camY() { const lo = this.hh, hi = ARENA - this.hh; return lo > hi ? ARENA / 2 : clamp(this.py, lo, hi) }

  /** Pointer position in canvas pixels, or null when the pointer is away. */
  aimAt(sx, sy) {
    if (sx == null) { this.hasTarget = false; return }
    this.tx = sx; this.ty = sy; this.hasTarget = true
  }

  /** The hero's special (E). Ember: Flare. Sexton: Toll. Wisp: Veil. */
  special() {
    if (this.state !== 'play' || this.spCd > 0) return false
    const sp = this.hero.special
    if (!sp) return false
    const { ex, ey, ehp, et } = this
    if (sp === 'flare') {
      const dmg = 30 * this.dmgMul + 4 * this.t / 10
      for (let j = 0; j < this.n; j++) {
        if (ehp[j] <= 0) continue
        const dx = ex[j] - this.px, dy = ey[j] - this.py, d = Math.hypot(dx, dy) || 1
        if (d > 150) continue
        this.hit(j, dmg, (dx / d) * 420, (dy / d) * 420, TAG.FIRE)
      }
      this.burst(this.px, this.py, 36, PC.GOLD, 260, 0.6, 3.2); this.addShake(0.5); this.emit(EV.PULSE)
    } else if (sp === 'toll') {
      for (let j = 0; j < this.n; j++) {
        if (ehp[j] <= 0 || isBoss(et[j])) continue
        if (Math.hypot(ex[j] - this.px, ey[j] - this.py) > 230) continue
        this.efz[j] = Math.max(this.efz[j], 2)
        this.ef[j] = 0.06
      }
      this.php = Math.min(this.pmax, this.php + this.pmax * 0.08)
      this.burst(this.px, this.py, 30, PC.CYAN, 200, 0.7, 3); this.addShake(0.3); this.emit(EV.PULSE)
    } else if (sp === 'veil') {
      this.inv = Math.max(this.inv, 2); this.veilT = 2
      this.burst(this.px, this.py, 30, PC.HERO, 160, 0.8, 3); this.emit(EV.PULSE)
    }
    this.spCd = 22
    return true
  }

  /** A short burst of speed with a moment of invulnerability. */
  dash() {
    if (this.state !== 'play' || this.dashCd > 0 || this.dashT > 0) return false
    let dx = this.fx, dy = this.fy
    if (this.kx || this.ky) { const l = Math.hypot(this.kx, this.ky); dx = this.kx / l; dy = this.ky / l }
    else if (this.hasTarget) {
      const ox = this.tx - (this.W / 2 + (this.px - this.camX()) * this.scale)
      const oy = this.ty - (this.H / 2 + (this.py - this.camY()) * this.scale)
      const d = Math.hypot(ox, oy)
      if (d > 6) { dx = ox / d; dy = oy / d }
    }
    this.dashDx = dx; this.dashDy = dy; this.dashT = 0.2; this.dashCd = 2.4
    this.inv = Math.max(this.inv, 0.32)
    this.emit(EV.DASH)
    if (this.rl.bell) this.tollRing(this.rl.bell)
    if (this.rl.hourglass) this.hasteT = 3
    return true
  }

  // ---- Spawning --------------------------------------------------------------------------------------------------------
  spawn(type, x, y, elite = 0) {
    if (this.n >= MAXE) return -1
    const i = this.n++
    this.ex[i] = x; this.ey[i] = y; this.ekx[i] = 0; this.eky[i] = 0; this.et[i] = type; this.ef[i] = 0
    const boss = isBoss(type)
    let hp = boss ? EHP[type] * this.hpHeat : EHP[type] * this.hpMul
    if (elite) hp *= 5
    this.ehp[i] = hp; this.emax[i] = hp
    this.esz[i] = elite ? 1.45 : 1; this.eel[i] = elite
    this.ea[i] = type === 1 || type === 3 || type === 9 || type === 10 ? 1 + Math.random() * 1.5 : type === 11 ? 3 : boss ? 2.5 : 0
    this.eb[i] = 0; this.ec[i] = boss ? 5 : 0; this.ed[i] = boss ? 4 : 0; this.eg[i] = 0; this.edx[i] = 0; this.edy[i] = 0
    this.esi[i] = boss ? 0.6 : 0.35; this.eslow[i] = 0; this.efz[i] = 0
    this.ebn[i] = 0; this.ebd[i] = 0; this.emk[i] = 0; this.esk[i] = 0
    this.eid[i] = ++this.idc
    return i
  }

  /** A point just outside the visible rectangle in a direction. Sets this.sx, this.sy; false if outside the arena. */
  edgePoint(angle) {
    const c = Math.cos(angle), s = Math.sin(angle)
    const d = Math.min((this.hw + 30) / (Math.abs(c) || 1e-6), (this.hh + 30) / (Math.abs(s) || 1e-6))
    this.sx = this.camX() + c * d; this.sy = this.camY() + s * d
    return this.sx > WALL && this.sx < ARENA - WALL && this.sy > WALL && this.sy < ARENA - WALL
  }

  pickType() {
    const t = this.t
    if (this.evKind === 2 && Math.random() < 0.45) return 4
    if (this.evKind === 3 && Math.random() < 0.6) return 0
    const wd = Math.min(0.45, Math.max(0, (t - 20) / 120))
    const wg = Math.min(0.3, Math.max(0, (t - 30) / 160))
    const wb = Math.min(0.25, Math.max(0, (t - 35) / 220))
    const ws = Math.min(0.28, Math.max(0, (t - 55) / 190))
    const wp = Math.min(0.2, Math.max(0, (t - 75) / 230))
    const wm = Math.min(0.2, Math.max(0, (t - 110) / 230))
    const wa = Math.min(0.12, Math.max(0, (t - 70) / 240)), wh = Math.min(0.12, Math.max(0, (t - 55) / 240))
    const wk = Math.min(0.14, Math.max(0, (t - 95) / 260)), wn = Math.min(0.09, Math.max(0, (t - 140) / 300))
    let r = Math.random() * (1 + wd + wg + wb + ws + wp + wm + wa + wh + wk + wn)
    if ((r -= 1) < 0) return 0
    if ((r -= wd) < 0) return 1
    if ((r -= wg) < 0) return 4
    if ((r -= wb) < 0) return 2
    if ((r -= ws) < 0) return 3
    if ((r -= wp) < 0) return 5
    if ((r -= wa) < 0) return 9
    if ((r -= wh) < 0) return 10
    if ((r -= wk) < 0) return 12
    if ((r -= wn) < 0) return 11
    return 6
  }

  spawnOne() {
    for (let tries = 0; tries < 4; tries++) {
      if (this.edgePoint(Math.random() * TAU)) {
        const type = this.pickType()
        if (type === 4) { for (let k = 0; k < 3; k++) this.spawn(4, this.sx + (Math.random() - 0.5) * 30, this.sy + (Math.random() - 0.5) * 30) }
        else this.spawn(type, this.sx, this.sy)
        return true
      }
    }
    return false
  }

  /** A pack: 'arc' from one side, 'ring' all round, 'swarm' a ring of gnats. type -1 means "pick by time". */
  spawnGroup(n, mode, type) {
    if (mode === 'ring' || mode === 'swarm') {
      const a0 = Math.random() * TAU
      const count = mode === 'swarm' ? n * 2 : n
      for (let k = 0; k < count; k++) {
        if (this.edgePoint(a0 + (k / count) * TAU + (Math.random() - 0.5) * 0.08)) this.spawn(mode === 'swarm' ? 4 : type >= 0 ? type : this.pickType(), this.sx, this.sy)
      }
      return
    }
    const toMid = Math.atan2(ARENA / 2 - this.py, ARENA / 2 - this.px)
    for (let tries = 0; tries < 6; tries++) {
      const centre = toMid + (Math.random() - 0.5) * (tries < 3 ? 2.2 : 3.4) + (tries >= 5 ? Math.PI : 0)
      if (!this.edgePoint(centre)) continue
      for (let k = 0; k < n; k++) {
        if (this.edgePoint(centre + (Math.random() - 0.5) * 0.9)) this.spawn(type >= 0 ? type : this.pickType(), this.sx, this.sy)
      }
      return
    }
  }

  spawnElite() {
    const t = this.t
    const r = Math.random()
    const type = r < 0.25 ? 0 : r < 0.45 ? 1 : r < 0.6 ? 2 : r < 0.75 && t > 70 ? 12 : r < 0.9 && t > 90 ? 10 : t > 100 ? 5 : 2
    for (let tries = 0; tries < 8; tries++) {
      if (this.edgePoint(Math.random() * TAU)) { this.spawn(type, this.sx, this.sy, 1); break }
    }
    this.banner = 'Something stirs in the dark. It guards a reliquary.'; this.bannerT = 3
    this.emit(EV.ELITE)
  }

  spawnBoss(type) {
    if (type === 7) this.boss1On = true
    else this.boss2On = true
    this.bossTime = 0; this.phase2[type] = 0
    const toMid = Math.atan2(ARENA / 2 - this.py, ARENA / 2 - this.px)
    let placed = -1
    for (let tries = 0; tries < 10 && placed < 0; tries++) {
      if (this.edgePoint(toMid + (Math.random() - 0.5) * 1.8)) placed = this.spawn(type, this.sx, this.sy)
    }
    if (placed < 0) this.spawn(type, clamp(this.px + 220, 60, ARENA - 60), clamp(this.py + 220, 60, ARENA - 60))
    this.banner = `${ENAME[type]} has come for you`; this.bannerT = 3.4
    this.introT = 2.6; this.introName = ENAME[type]
    this.emit(EV.BOSS)
  }

  /** Claude ran a tool: a few more drifters arrive. The panel rate-limits this. */
  surge(n) {
    if (this.state !== 'play' || this.n > 340) return
    this.spawnGroup(n, 'arc', 0)
  }

  /** Claude's tool decides who comes: kind is an enemy type, n how many, from one side of the screen. */
  claudeSpawn(kind, n) {
    if (this.state !== 'play' || this.n > 340) return
    this.spawnGroup(n, 'arc', kind)
  }

  /** A tool failed: an elite arrives (the reliquary it guards is the reward). */
  claudeElite() {
    if (this.state !== 'play' || this.n > 340) return
    this.spawnElite()
  }

  /** Claude finished a long task successfully: a chest lands near you. */
  claudeChest() {
    if (this.state !== 'play') return
    const a = Math.random() * TAU
    this.addChest(clamp(this.px + Math.cos(a) * 90, 60, ARENA - 60), clamp(this.py + Math.sin(a) * 90, 60, ARENA - 60), 0)
    this.banner = 'Claude finished a long task. A chest has landed near you.'; this.bannerT = 3.4
  }

  /** Claude finished a tool: a small shower of gems lands near you. */
  sprinkle(n) {
    if (this.state !== 'play') return
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU, d = 40 + Math.random() * 70
      this.addPickup(this.px + Math.cos(a) * d, this.py + Math.sin(a) * d, 0, 1)
    }
  }

  direct(dt) {
    const rate = (this.claudeTarget > this.c ? 1 / 40 : 1 / 20) * dt
    this.c += clamp(this.claudeTarget - this.c, -rate, rate)
    const c = this.c
    // Long thinking slowly buffs you: up to +20% damage while Claude has been at it a while (only when following Claude).
    this.dmgMul = this.dmgBase * (1 + (this.claudeLive ? 0.2 * c : 0))
    this.cdMul = this.hasteT > 0 ? this.cdBase / (1 + 0.25 * this.rl.hourglass) : this.cdBase
    if (this.bannerT > 0) this.bannerT -= dt
    if (this.introT > 0) this.introT -= dt
    // The wall: enemies outgrow a build that stands still. Late health curves upward, and every relic the player
    // owns makes the dead tougher and more numerous, so a strong build is a threat to them but never a stroll.
    const dread = 1 + 0.035 * this.relicCount()
    this.hpMul = (1 + this.t / 120 + (this.t / 330) ** 2) * this.hpHeat * dread * (1 + 0.3 * (this.rl.tithe || 0))
    this.dmgScale = (1 + this.t / 280 + (this.t / 420) ** 2) * this.diff.dmg * (1 + 0.012 * this.relicCount())

    if (!this.boss1On && !this.boss1Done && this.t >= BOSS1_AT) this.spawnBoss(7)
    if (!this.endlessOn && !this.boss2On && this.t >= BOSS2_AT) this.spawnBoss(8)
    if (this.endlessOn && !this.boss1On && !this.boss2On && this.t >= this.nextEndBoss) { // endless: a stronger boss every couple of minutes
      this.endBosses++
      this.spawnBoss([7, 13, 8, 14][(this.endBosses - 1) % 4])
      for (let k = this.n - 1; k >= 0; k--) if (isBoss(this.et[k])) { this.ehp[k] *= 1 + 0.6 * this.endBosses; this.emax[k] = this.ehp[k]; break }
      this.nextEndBoss = this.t + 130
    }
    if (this.eliteIdx < ELITES.length && this.t >= ELITES[this.eliteIdx]) { this.spawnElite(); this.eliteIdx++ }
    if (this.wave < WAVES.length && this.t >= WAVES[this.wave].at) {
      const w = WAVES[this.wave++]
      const n = Math.round((12 + 0.13 * this.t) * this.spawnHeat * (0.75 + 0.5 * c))
      this.spawnGroup(w.m === 'swarm' ? Math.round(n * 0.6) : n, w.m, -1)
      this.banner = w.m === 'ring' ? 'The dead close in' : w.m === 'swarm' ? 'Rats pour out of the dark' : 'They are rising'
      this.bannerT = 2.4
      this.emit(EV.WAVE)
    }

    // Timed events
    if (this.evT > 0) { this.evT -= dt; if (this.evT <= 0) { this.evKind = 0; this.evT = 0 } }
    if (this.evIdx < EVENTS.length && this.t >= EVENTS[this.evIdx].at) {
      const e = EVENTS[this.evIdx++]
      this.evKind = e.kind; this.evT = this.evMax = e.dur
      this.banner = e.name; this.bannerT = 2.6; this.emit(EV.WAVE)
      if (e.kind === 2) this.spawnGroup(Math.round(10 + 0.05 * this.t), 'swarm', -1)
      if (e.kind === 3) this.spawnGroup(Math.round(16 + 0.04 * this.t), 'ring', 0)
    }
    // The steady trickle. Claude working for a long time pushes it from about 65% to 150% of normal.
    let rateN = (2.8 + 0.07 * this.t) * this.spawnHeat * (0.7 + 0.8 * c) * (1 + 0.03 * this.relicCount())
    if (this.boss1On || this.boss2On) {
      this.bossTime += dt
      this.enrage = this.boss2On ? clamp((this.bossTime - 45) / 40, 0, 1) : 0
      rateN *= 0.4 + 0.6 * this.enrage
    }
    if (this.evKind === 1) rateN *= 1.5
    const cap = Math.floor(250 + 130 * c)
    if (this.n < cap) {
      this.spawnAcc += rateN * dt
      while (this.spawnAcc >= 1) { this.spawnAcc -= 1; this.spawnOne() }
    } else this.spawnAcc = Math.min(this.spawnAcc, 1)
  }

  // ---- Effects ---------------------------------------------------------------------------------------------------------
  burst(x, y, n, ci, speed, life, size) {
    if (this.partN > MAXPART - n) n = MAXPART - this.partN
    for (let k = 0; k < n; k++) {
      const i = this.partN++
      const a = Math.random() * TAU, v = speed * (0.35 + Math.random() * 0.65)
      this.qx[i] = x; this.qy[i] = y; this.qvx[i] = Math.cos(a) * v; this.qvy[i] = Math.sin(a) * v
      this.ql[i] = this.qm[i] = life * (0.6 + Math.random() * 0.4); this.qs[i] = size * (0.6 + Math.random() * 0.6); this.qc[i] = ci
    }
  }

  /** A floating number. kind: 0 normal, 1 critical, 2 hurt, 3 heal. Normal ones are rationed so a swarm stays readable. */
  num(x, y, v, kind) {
    if (!this.showNums) return
    if (kind === 0) { if (this.numTok < 1) return; this.numTok -= 1 }
    if (this.numN >= MAXNUM) return
    const i = this.numN++
    this.nx[i] = x + (Math.random() - 0.5) * 8; this.ny[i] = y - 6; this.nv[i] = v; this.nl[i] = kind === 1 ? 0.8 : 0.6; this.nk[i] = kind
  }

  addShake(a) { this.trauma = Math.min(1, this.trauma + a) }
  addFreeze(s) { if (this.freeze < s) this.freeze = s }

  addLz(x1, y1, x2, y2) {
    if (this.lzN >= MAXLZ) return
    const i = this.lzN++
    this.lx1[i] = x1; this.ly1[i] = y1; this.lx2[i] = x2; this.ly2[i] = y2; this.ll[i] = 0.22
  }

  // ---- Damage ------------------------------------------------------------------------------------------------------------
  hurt(amount) {
    if (this.inv > 0 || this.state !== 'play') return
    const a = amount * this.dmgScale * (1 + 0.1 * this.heat) * this.armor * (this.rl.moth ? 1 - Math.min(0.5, 0.12 * this.rl.moth) * Math.min(1, this.still / 1.2) : 1)
    this.php -= a
    this.inv = 0.6; this.hurtT = 0.32
    this.addShake(0.45); this.addFreeze(0.04)
    this.num(this.px, this.py - 12, Math.round(a), 2)
    this.burst(this.px, this.py, 8, PC.RED, 120, 0.5, 2.4)
    this.emit(EV.HURT)
    if (this.rl.spite) this.hitNear(this.px, this.py, 50, 24 * this.dmgMul * (1 + 0.5 * (this.rl.spite - 1)), 260)
    if (this.php > 0 && this.rl.veil && this.wardCd <= 0) this.wardRing()
    if (this.php <= 0) {
      if (this.rl.nine && this.nineCd <= 0) { // Nine lives: the blow that would have killed you is spent instead
        this.php = this.pmax * 0.3; this.inv = 2; this.nineCd = 90 / (1 + 0.5 * (this.rl.nine - 1))
        this.banner = 'A life is spent'; this.bannerT = 2.4; this.addShake(0.6)
        this.burst(this.px, this.py, 30, PC.GOLD, 220, 0.8, 3.2); this.emit(EV.PULSE)
      } else if (this.revive > 0) {
        this.revive--; this.php = this.pmax * 0.5; this.inv = 2.2
        this.rOn[5] = 1; this.rR[5] = 0; this.rM[5] = 260; this.rDm[5] = 60; this.rHit[5] = 0; this.rEvo[5] = 0
        this.banner = 'Second wind'; this.bannerT = 2.4; this.addShake(0.6)
        this.emit(EV.PULSE)
      } else this.finish(false)
    }
  }

  /** After the dawn: carry on into the endless night. The embers already earned stay paid; only new ones are added later. */
  goEndless() {
    if (this.state !== 'over' || !this.won) return false
    this.state = 'play'; this.won = false; this.endlessOn = true; this.paid = this.embers
    this.boss1On = false; this.boss2On = false; this.boss1Done = true
    this.nextEndBoss = this.t + 60
    this.php = Math.min(this.pmax, this.php + this.pmax * 0.5); this.inv = 3
    this.banner = 'The night does not end'; this.bannerT = 3
    return true
  }

  finish(won) {
    if (this.state === 'over') return
    this.state = 'over'
    this.won = won
    this.php = Math.max(0, this.php)
    this.score = this.kills * 10 + Math.floor(this.t) * 3 + this.level * 40 + this.bossKills * 300 + this.relicCount() * 60 + (won ? 2000 : 0)
    let e = this.kills * 0.08 + (this.t / 60) * 8 + this.level * 2 + this.bossKills * 40 + this.relicCount() * 8 + (won ? 120 : 0)
    e *= (1 + this.mods.embers) * (1 + 0.25 * this.heat) * this.diff.reward * this.curse.reward
    if (this.endlessOn) e = Math.max(0, e - this.paid)
    this.embers = Math.round(e)
    this.emit(won ? EV.WIN : EV.LOSE)
  }

  /** Damage an enemy. Rolls a critical hit; returns the damage dealt. */
  hit(j, dmg, kx, ky, tag = 0) {
    if (this.ehp[j] <= 0) return 0
    dmg *= this.stillMul
    if (this.emk[j] > 0) dmg *= 1.25 // marked creatures take more from everything
    const rl = this.rl
    if (rl.kindle && this.ebn[j] > 0) dmg *= 1 + 0.2 * rl.kindle
    if (rl.mirror && this.efz[j] > 0) dmg *= 1 + 0.35 * rl.mirror
    let crit = 0
    if (Math.random() < this.crit + (rl.rime && (this.eslow[j] > 0 || this.efz[j] > 0) ? 0.12 * rl.rime : 0)) { dmg *= this.critMul; crit = 1 }
    if (this.et[j] === 12 && this.eb[j] === 0) { // the knight's shield soaks most of it until enough has landed
      this.ec[j] += dmg
      dmg *= 0.4
      if (this.ec[j] > this.emax[j] * 0.9) { this.eb[j] = 1; this.burst(this.ex[j], this.ey[j], 12, 6, 160, 0.5, 2.6); this.addShake(0.1) }
    }
    this.ehp[j] -= dmg
    this.ef[j] = 0.08
    const kb = EKB[this.et[j]]
    this.ekx[j] += kx * kb; this.eky[j] += ky * kb
    if (crit) { this.num(this.ex[j], this.ey[j] - ER[this.et[j]], Math.round(dmg), 1); this.emit(EV.CRIT) }
    else if (isBoss(this.et[j]) || this.eel[j]) this.num(this.ex[j], this.ey[j] - ER[this.et[j]], Math.round(dmg), 0)
    else this.num(this.ex[j], this.ey[j] - ER[this.et[j]], Math.round(dmg), 0)
    if (this.ehp[j] > 0) this.afterHit(j, dmg, tag)
    if (this.ehp[j] <= 0) this.killEnemy(j)
    return dmg
  }

  /** What a hit does besides damage: the status its weapon puts on, then whatever the relics make of it. */
  afterHit(j, dmg, tag) {
    const rl = this.rl
    // Weapons only carry an element. A relic turns it into a status: always for its own element, rarely for any other hit.
    if (rl.tinder && Math.random() < (tag === TAG.FIRE ? 1 : 0.08 * rl.tinder)) {
      const d = dmg * 0.15 * (1 + 0.25 * (rl.tinder - 1))
      this.ebd[j] = this.ebn[j] > 0 ? Math.max(this.ebd[j], d) : d; this.ebn[j] = 3
    }
    if (rl.frost && Math.random() < (tag === TAG.FROST ? 1 : 0.08 * rl.frost)) this.eslow[j] = Math.max(this.eslow[j], 1.2 + 0.5 * (rl.frost - 1))
    if (rl.storm && Math.random() < (tag === TAG.SHOCK ? 1 : 0.08 * rl.storm)) this.esk[j] = 2.5
    if (rl.wax && Math.random() < (tag === TAG.MARK ? 1 : 0.1 * rl.wax)) this.emk[j] = Math.max(this.emk[j], 4)
    if (this.esk[j] > 0 && !this.sparking && ((this.frame + j) % (rl.rod ? 3 : 5)) === 0) { // a shocked creature throws sparks into its neighbours
      this.sparking = true
      this.hitNear(this.ex[j], this.ey[j], rl.rod ? 46 + 14 * rl.rod : 46, dmg * 0.3 * (1 + (rl.rod || 0)), 0)
      this.sparking = false
      this.burst(this.ex[j], this.ey[j], 2, PC.CYAN, 90, 0.2, 2)
    }
    if (rl.nail && !isBoss(this.et[j]) && this.ehp[j] < this.emax[j] * Math.min(0.4, 0.08 + 0.07 * rl.nail)) this.ehp[j] = 0
  }

  /** Burning, marked and shocked wear off; burning also hurts. The damage lands in small ticks, not every frame. */
  tickStatus(dt) {
    const { ebn, ebd, emk, esk, ehp } = this
    for (let i = 0; i < this.n; i++) {
      if (ehp[i] <= 0) continue
      if (emk[i] > 0) emk[i] -= dt
      if (esk[i] > 0) esk[i] -= dt
      if (ebn[i] > 0) {
        ebn[i] -= dt
        if (((this.frame + i) & 15) === 0) this.burnTick(i, ebd[i] * (16 / 60))
      }
    }
  }

  burnTick(j, dmg) {
    if (this.ehp[j] <= 0) return
    this.ehp[j] -= dmg; this.ef[j] = 0.05
    if (Math.random() < 0.3) this.burst(this.ex[j], this.ey[j] - 4, 1, PC.GOLD, 36, 0.35, 2)
    if (this.rl.jar && Math.random() < 0.1 * this.rl.jar) { // Cinder jar: the fire spreads to a neighbour
      this.chainBuf[0] = j
      const k = this.nearestTo(this.ex[j], this.ey[j], 42, 1)
      if (k >= 0 && this.ebn[k] <= 0) { this.ebn[k] = 3; this.ebd[k] = this.ebd[j] }
    }
    if (this.ehp[j] <= 0) this.killEnemy(j)
  }

  /** Relics that fire when a creature is banished. The creature's statuses are still readable here. */
  onKill(j, x, y) {
    const rl = this.rl
    if (rl.salt && this.ebn[j] > 0 && this.chain < 4) { // Grave salt: a burning creature bursts, and the burst can set off more
      this.chain++
      this.hitNear(x, y, 32 + 8 * rl.salt, 14 * this.dmgMul * (1 + 0.5 * (rl.salt - 1)), 140, TAG.FIRE)
      this.burst(x, y, 12, PC.GOLD, 190, 0.45, 3)
      this.chain--
    }
    if (rl.teeth && (this.efz[j] > 0 || this.eslow[j] > 0) && Math.random() < 0.12 * rl.teeth) this.addPickup(x, y, 1, 0)
    if (rl.ghost && Math.random() < 0.15 * rl.ghost) this.spawnWisp(x, y)
    this.killTally++
    if (rl.passing && this.killTally % Math.max(6, 14 - 2 * rl.passing) === 0) this.tollRing(rl.passing)
    if (rl.candle && this.emk[j] > 0) { // Black candle: the mark jumps to creatures near the one that fell
      let left = 2 * rl.candle
      for (let k = 0; k < this.n && left > 0; k++) {
        if (k === j || this.ehp[k] <= 0 || this.emk[k] > 0) continue
        const dx = this.ex[k] - x, dy = this.ey[k] - y
        if (dx * dx + dy * dy < 100 * 100) { this.emk[k] = 4; left--; this.burst(this.ex[k], this.ey[k], 2, PC.GOLD, 60, 0.3, 2) }
      }
    }
  }

  /** A wisp from a Hungry ghost: it flies like a crow and marks what it hits. */
  spawnWisp(x, y) {
    const a = Math.random() * TAU
    const i = this.addBolt(x, y, Math.cos(a) * 260, Math.sin(a) * 260, 8 * this.dmgMul, 1, 5)
    if (i < 0) return
    this.pk[i] = 2; this.plf[i] = 2.2; this.ptk[i] = 0
  }

  /** Rusted bell: a ring set off by dashing. */
  tollRing(n) {
    for (let r = 0; r < 5; r++) {
      if (this.rOn[r]) continue
      this.rOn[r] = 1; this.rR[r] = 0; this.rM[r] = 80 + 16 * n; this.rDm[r] = 14 * this.dmgMul * (1 + 0.4 * (n - 1)); this.rHit[r] = 0; this.rEvo[r] = 0; this.rDelay[r] = 0
      break
    }
    this.emit(EV.PULSE)
  }

  /** Widow's veil: being hurt pushes out a freezing ring. */
  wardRing() {
    const n = this.rl.veil, rad = 90 + 18 * n, hold = 0.6 + 0.2 * n
    const { ex, ey, ehp, et, efz, eslow, ef } = this
    this.wardCd = 4
    for (let j = 0; j < this.n; j++) {
      if (ehp[j] <= 0 || isBoss(et[j])) continue
      if (Math.hypot(ex[j] - this.px, ey[j] - this.py) > rad) continue
      efz[j] = Math.max(efz[j], hold); eslow[j] = Math.max(eslow[j], hold + 1); ef[j] = 0.06
    }
    this.burst(this.px, this.py, 22, PC.CYAN, 190, 0.6, 3)
  }

  relicCount() { let n = 0; for (const id in this.rl) n += this.rl[id]; return n }

  /** Three relics for a reliquary. An elite's is mostly common; a boss's is better. No repeats within one offer. */
  rollRelics(kind) {
    const w = RARITY_WEIGHTS[kind === 1 ? 'boss' : 'elite']
    const out = [], want = Math.min(6, 3 + (this.rl.spade || 0))
    for (let tries = 0; out.length < want && tries < 60; tries++) {
      let r = Math.random() * (w[0] + w[1] + w[2] + w[3]), rar = 0
      while (rar < 3 && (r -= w[rar]) >= 0) rar++
      const pool = RELIC_IDS.filter((id) => RELICS[id].rarity === rar && !out.includes(id) && this.relicPool.has(id))
      if (pool.length) out.push(pool[(Math.random() * pool.length) | 0])
    }
    for (const id of RELIC_IDS) { if (out.length >= want) break; if (!out.includes(id) && this.relicPool.has(id)) out.push(id) }
    return out.map((id) => ({ k: 'r', id, lv: this.rl[id] || 0, isNew: !this.rl[id] }))
  }

  killEnemy(j) {
    const tp = this.et[j], x = this.ex[j], y = this.ey[j], elite = this.eel[j]
    this.kills++
    this.onKill(j, x, y)
    const xp = EXP[tp] * (elite ? 5 : 1)
    if (this.leech > 0 && this.php < this.pmax) this.php = Math.min(this.pmax, this.php + this.leech * (elite || isBoss(tp) ? 5 : 1))
    if (isBoss(tp)) {
      for (let k = 0; k < 8; k++) this.addPickup(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 60, 0, xp / 8)
    } else if (elite) {
      for (let k = 0; k < 4; k++) this.addPickup(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30, 0, xp / 4)
    } else {
      this.addPickup(x, y, 0, xp)
      const r = Math.random()
      if (r < 0.012) this.addPickup(x, y, 1, 0)
      else if (r < 0.018) this.addPickup(x, y, 2, 0)
    }
    this.burst(x, y, elite || isBoss(tp) ? 22 : this.n > 260 ? 2 : 5, tp, elite || isBoss(tp) ? 190 : 110, 0.45, elite ? 3 : 2.2)
    this.emit(EV.KILL)
    if (tp === 5) for (let k = 0; k < 3; k++) this.spawn(4, x + (Math.random() - 0.5) * 18, y + (Math.random() - 0.5) * 18)
    if (elite) {
      this.addChest(x, y, 0)
      this.addShake(0.35); this.addFreeze(0.07)
    }
    if (tp === 7) {
      this.boss1On = false; this.boss1Done = true; this.bossKills++
      this.addChest(x, y, 1); this.addShake(0.7); this.addFreeze(0.12)
      this.banner = `${ENAME[7]} is banished. Take the reliquary.`; this.bannerT = 3
    } else if (tp === 8) {
      this.bossKills++; this.addShake(0.9); this.addFreeze(0.15)
      if (this.endlessOn) { this.boss2On = false; this.addChest(x, y, 1) } else this.finish(true)
    } else if (tp === 13 || tp === 14) {
      this.bossKills++; this.boss2On = false; this.addChest(x, y, 1); this.addShake(0.8); this.addFreeze(0.14)
      this.banner = `${ENAME[tp]} is banished`; this.bannerT = 3
    }
  }

  addPickup(x, y, type, v) {
    if (this.gn >= MAXG) { if (type === 0) this.gv[(Math.random() * this.gn) | 0] += v; return }
    const i = this.gn++
    this.gx[i] = x + (Math.random() - 0.5) * 6; this.gy[i] = y + (Math.random() - 0.5) * 6; this.gv[i] = v; this.gs[i] = 0; this.gt[i] = type
  }

  addChest(x, y, kind) {
    if (this.chn >= MAXCH) return
    const i = this.chn++
    this.cx_[i] = x; this.cy_[i] = y; this.ck[i] = kind; this.ct[i] = 0
  }

  addBolt(x, y, vx, vy, dmg, pierce, radius) {
    if (this.pn >= MAXP) return -1
    const i = this.pn++
    this.px_[i] = x; this.py_[i] = y; this.pvx[i] = vx; this.pvy[i] = vy; this.pdm[i] = dmg; this.plf[i] = 0.95
    this.ppl[i] = pierce; this.prd[i] = radius; this.pk[i] = 0; this.phn[i] = 0; this.prot[i] = 0
    const o = i * 4
    this.phit[o] = this.phit[o + 1] = this.phit[o + 2] = this.phit[o + 3] = 0
    return i
  }

  addBullet(x, y, vx, vy, dmg) {
    if (this.bn >= MAXB) return
    const i = this.bn++
    this.bx[i] = x; this.by[i] = y; this.bvx[i] = vx; this.bvy[i] = vy; this.bl[i] = 6; this.bd[i] = dmg
  }

  // ---- The step ------------------------------------------------------------------------------------------------------------
  step(dt) {
    if (this.state !== 'play') return
    if (this.freeze > 0) { this.freeze -= dt; return } // hit-stop: a very short freeze on big impacts
    this.t += dt
    this.frame++
    if (this.inv > 0) this.inv -= dt
    if (this.hurtT > 0) this.hurtT -= dt
    if (this.dashCd > 0) this.dashCd -= dt
    if (this.spCd > 0) this.spCd -= dt
    if (this.veilT > 0) this.veilT -= dt
    if (this.nineCd > 0) this.nineCd -= dt
    if (this.hasteT > 0) this.hasteT -= dt
    if (this.wardCd > 0) this.wardCd -= dt
    if (this.surgeCool > 0) this.surgeCool -= dt
    if (this.levelFlash > 0) this.levelFlash -= dt
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - 1.6 * dt)
    this.numTok = Math.min(14, this.numTok + 26 * dt)
    this.bossAlive = false

    this.direct(dt)
    this.movePlayer(dt)
    this.trackStill(dt)
    this.buildGrid()
    this.updateEnemies(dt)
    this.tickStatus(dt)
    this.separate()
    this.weapons(dt)
    this.updateProj(dt)
    this.updateBullets(dt)
    this.updateMeteors(dt)
    this.updatePuddles(dt)
    this.updatePickups(dt)
    this.updateChests(dt)
    this.updateFx(dt)
    this.compact()

    if (this.n > this.peak) this.peak = this.n
    if (this.php < this.pmax && this.state === 'play') this.php = Math.min(this.pmax, this.php + this.regen * dt)
    if (this.state === 'play' && this.xp >= this.need) this.levelUp()
  }

  /** Moth lantern: how long you have stood still. */
  trackStill(dt) {
    const moving = this.dashT > 0 || this.vx * this.vx + this.vy * this.vy > 36
    this.still = moving ? 0 : Math.min(3, this.still + dt)
    this.stillMul = this.rl.moth ? 1 + 0.2 * this.rl.moth * Math.min(1, this.still / 1.2) : 1
  }

  movePlayer(dt) {
    if (this.dashT > 0) {
      this.dashT -= dt
      this.vx = this.dashDx * 520; this.vy = this.dashDy * 520
      if ((this.frame & 1) === 0) this.burst(this.px, this.py, 1, PC.HERO, 30, 0.3, 4)
    } else {
      let wx = 0, wy = 0, mag = 0
      if (this.kx || this.ky) {
        const l = Math.hypot(this.kx, this.ky)
        wx = this.kx / l; wy = this.ky / l; mag = 1
      } else if (this.hasTarget) {
        const ox = this.tx - (this.W / 2 + (this.px - this.camX()) * this.scale)
        const oy = this.ty - (this.H / 2 + (this.py - this.camY()) * this.scale)
        const d = Math.hypot(ox, oy)
        if (d > 10) { wx = ox / d; wy = oy / d; mag = Math.min(1, (d - 10) / 60) }
      }
      const k = 1 - Math.exp(-14 * dt)
      this.vx += (wx * mag * this.pspeed - this.vx) * k
      this.vy += (wy * mag * this.pspeed - this.vy) * k
      if (mag > 0.05) { this.fx = wx; this.fy = wy }
    }
    this.px = clamp(this.px + this.vx * dt, WALL, ARENA - WALL)
    this.py = clamp(this.py + this.vy * dt, WALL, ARENA - WALL)
  }

  buildGrid() {
    const cs = this.cellStart, cf = this.cellFill, ex = this.ex, ey = this.ey, ecell = this.ecell, n = this.n
    cs.fill(0)
    for (let i = 0; i < n; i++) {
      const cx = clamp((ex[i] / CELL) | 0, 0, GW - 1), cy = clamp((ey[i] / CELL) | 0, 0, GW - 1)
      const c = cy * GW + cx
      ecell[i] = c
      cs[c + 1]++
    }
    for (let c = 0; c < GW * GW; c++) cs[c + 1] += cs[c]
    cf.set(cs)
    for (let i = 0; i < n; i++) this.cellItems[cf[ecell[i]]++] = i
    this.gridN = n
  }

  updateEnemies(dt) {
    const { ex, ey, ekx, eky, ehp, et, ef, ea, eb, ec, ed, eg, edx, edy, esz, eel, esi, eslow } = this
    const px = this.px, py = this.py
    const spMul = Math.min(1.35, 1 + this.t / 600) * (this.evKind === 1 ? 1.12 : 1) * this.curse.speed * this.relSpeed
    const kdec = Math.exp(-9 * dt)
    for (let i = 0; i < this.n; i++) {
      if (ehp[i] <= 0) continue
      if (this.efz[i] > 0) { this.efz[i] -= dt; continue } // frozen by the chime: no moving, no biting
      const tp = et[i]
      let x = ex[i], y = ey[i]
      const dx = px - x, dy = py - y
      const d = Math.sqrt(dx * dx + dy * dy) || 1
      const ux = dx / d, uy = dy / d
      let sp = ESP[tp] * spMul * (eel[i] ? 0.9 : 1)
      if (eslow[i] > 0) { eslow[i] -= dt; sp *= 0.35 }
      if (this.rl.hex && this.emk[i] > 0) sp *= Math.max(0.4, 1 - 0.3 * this.rl.hex)
      if (ef[i] > 0) ef[i] -= dt
      if (esi[i] > 0) esi[i] -= dt
      switch (tp) {
        case 0: case 2: case 4: case 5:
          x += ux * sp * dt; y += uy * sp * dt
          if (tp === 4) { x += -uy * Math.sin(this.t * 9 + i) * 22 * dt; y += ux * Math.sin(this.t * 9 + i) * 22 * dt }
          break
        case 1: case 10: { // bat and hellhound: close in, stop and aim (telegraphed), then charge in a straight line
          const hound = tp === 10
          const st = eb[i]
          if (st === 0) {
            x += ux * sp * dt; y += uy * sp * dt
            ea[i] -= dt
            if (ea[i] <= 0 && d < (hound ? 300 : 260)) { eb[i] = 1; ea[i] = hound ? 0.55 : 0.6 }
          } else if (st === 1) {
            ea[i] -= dt; if (ea[i] > 0.18) { edx[i] = ux; edy[i] = uy }
            if (ea[i] <= 0) { eb[i] = 2; ea[i] = hound ? 0.5 : 0.42 }
          } else {
            const cs = hound ? 400 : 300
            x += edx[i] * cs * dt; y += edy[i] * cs * dt
            ea[i] -= dt
            if (ea[i] <= 0) { eb[i] = 0; ea[i] = hound ? 2.0 + Math.random() * 1.4 : 1.8 + Math.random() * 1.5 }
          }
          break
        }
        case 9: { // skeleton archer: keeps its distance, plants its feet, aims (a line shows), and looses an arrow
          if (eb[i] === 0) {
            if (d > 270) { x += ux * sp * dt; y += uy * sp * dt } else if (d < 190) { x -= ux * sp * 0.9 * dt; y -= uy * sp * 0.9 * dt }
            ea[i] -= dt
            if (ea[i] <= 0 && d < 400) { eb[i] = 1; eg[i] = 0.75 }
          } else {
            eg[i] -= dt
            if (eg[i] > 0.15) { edx[i] = ux; edy[i] = uy }
            if (eg[i] <= 0) {
              this.addBullet(x, y, edx[i] * 210, edy[i] * 210, 9)
              eb[i] = 0; ea[i] = 2.2 * (1 - 0.3 * this.c) + Math.random() * 0.8
            }
          }
          break
        }
        case 11: { // necromancer: hangs back and raises ghosts around itself (a green ring warns)
          if (eb[i] === 0) {
            if (d > 250) { x += ux * sp * dt; y += uy * sp * dt } else if (d < 170) { x -= ux * sp * 0.8 * dt; y -= uy * sp * 0.8 * dt }
            ea[i] -= dt
            if (ea[i] <= 0) { eb[i] = 1; eg[i] = 0.9 }
          } else {
            eg[i] -= dt
            if (eg[i] <= 0) {
              if (this.n < 430) for (let k = 0; k < 2; k++) this.spawn(0, x + (Math.random() - 0.5) * 50, y + (Math.random() - 0.5) * 50)
              this.burst(x, y, 10, 11, 120, 0.5, 2.4)
              eb[i] = 0; ea[i] = 5.5 + Math.random() * 1.5
            }
          }
          break
        }
        case 12: // haunted knight: slow and armoured; once its shield breaks it charges on, faster
          if (eb[i] === 1) sp *= 1.6
          x += ux * sp * dt; y += uy * sp * dt
          break
        case 3:
          if (d > 210) { x += ux * sp * dt; y += uy * sp * dt } else if (d < 150) { x -= ux * sp * 0.8 * dt; y -= uy * sp * 0.8 * dt }
          ea[i] -= dt
          if (ea[i] <= 0 && d < 340) {
            this.addBullet(x, y, ux * 120, uy * 120, 8)
            ea[i] = 2.6 * (1 - 0.3 * this.c) + Math.random() * 0.6
          }
          break
        case 6: // bomber: runs in, stops, flashes, explodes
          if (eb[i] === 0) {
            x += ux * sp * dt; y += uy * sp * dt
            if (d < 50) { eb[i] = 1; ea[i] = 0.65 }
          } else {
            ea[i] -= dt
            if (ea[i] <= 0) {
              if (d < 64) this.hurt(EDMG[6])
              this.burst(x, y, 16, 6, 220, 0.5, 3)
              this.addShake(0.2)
              this.addPickup(x, y, 0, EXP[6])
              ehp[i] = -1
              continue
            }
          }
          break
        default: this.bossAI(i, tp, x, y, d, ux, uy, dt); x = ex[i]; y = ey[i]
      }
      x += ekx[i] * dt; y += eky[i] * dt
      ekx[i] *= kdec; eky[i] *= kdec
      ex[i] = clamp(x, WALL - 8, ARENA - WALL + 8); ey[i] = clamp(y, WALL - 8, ARENA - WALL + 8)
      if (isBoss(tp)) { this.bossAlive = true; this.bossHp = ehp[i]; this.bossMax = this.emax[i]; this.bossName = ENAME[tp] }
      if (d < ER[tp] * esz[i] + PR && this.inv <= 0 && esi[i] <= 0 && tp !== 6) this.hurt(EDMG[tp] * (eel[i] ? 1.5 : 1))
    }
  }

  bossAI(i, tp, x, y, d, ux, uy, dt) {
    if (tp === 13) return this.riderAI(i, x, y, d, ux, uy, dt)
    if (tp === 14) return this.lichAI(i, x, y, d, ux, uy, dt)
    const { ex, ey, ea, eb, ec, ed, eg, edx, edy, ehp } = this
    const b2 = tp === 8
    const en = this.enrage
    const rage = ehp[i] < this.emax[i] * 0.5 // second phase: half health gone
    if (rage && !this.phase2[tp]) { this.phase2[tp] = 1; this.banner = b2 ? 'The Reaper tears the veil' : 'The Gravedigger howls'; this.bannerT = 2.2; this.addShake(0.5); this.emit(EV.BOSS) }
    const sp = ESP[tp] * (1 + 0.5 * en) * (rage ? 1.2 : 1)
    const st = eb[i]
    if (st === 0) {
      if (d > 100) { ex[i] = x + ux * sp * dt; ey[i] = y + uy * sp * dt }
      ea[i] -= dt * (1 + 0.5 * en)
      if (ea[i] <= 0) {
        const count = (b2 ? 22 : 14) + (rage ? 8 : 0), rot = this.t * 0.7
        for (let k = 0; k < count; k++) { const a = rot + (k / count) * TAU; this.addBullet(x, y, Math.cos(a) * 105, Math.sin(a) * 105, b2 ? 11 : 9) }
        this.emit(EV.PULSE)
        ea[i] = (b2 ? 3.1 : 3.4) * (rage ? 0.8 : 1)
        if (b2) { // an aimed fan after the ring
          const base = Math.atan2(uy, ux)
          for (let k = -2; k <= 2; k++) this.addBullet(x, y, Math.cos(base + k * 0.16) * 150, Math.sin(base + k * 0.16) * 150, 10)
        }
      }
      ec[i] -= dt
      if (ec[i] <= 0) {
        if (b2) { for (let k = 0; k < 2; k++) this.spawn(6, x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.5) * 90); for (let k = 0; k < 3; k++) this.spawn(5, x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.5) * 90) }
        else for (let k = 0; k < 5; k++) this.spawn(4, x + (Math.random() - 0.5) * 80, y + (Math.random() - 0.5) * 80)
        ec[i] = b2 ? 9 : 8
      }
      ed[i] -= dt
      if (ed[i] <= 0 && d > 130) { eb[i] = 1; eg[i] = 0.85; edx[i] = ux; edy[i] = uy }
    } else if (st === 1) { // telegraph: stands still, line drawn along the path
      eg[i] -= dt
      if (eg[i] > 0.3) { edx[i] = ux; edy[i] = uy }
      if (eg[i] <= 0) { eb[i] = 2; eg[i] = 0.55 }
    } else { // the charge
      ex[i] = x + edx[i] * 330 * dt; ey[i] = y + edy[i] * 330 * dt
      eg[i] -= dt
      if (eg[i] <= 0) { eb[i] = 0; ed[i] = (b2 ? 5 : 7) / (1 + 0.4 * en); this.addShake(0.25) }
    }
    void ehp
  }

  /** The Headless Rider: gallops in telegraphed charges and flings flaming pumpkins in fans. */
  riderAI(i, x, y, d, ux, uy, dt) {
    const { ex, ey, ea, eb, ed, eg, edx, edy, ehp } = this
    const rage = ehp[i] < this.emax[i] * 0.5
    if (rage && !this.phase2[13]) { this.phase2[13] = 1; this.banner = 'The Rider spurs his horse'; this.bannerT = 2.2; this.addShake(0.5); this.emit(EV.BOSS) }
    const sp = ESP[13] * (rage ? 1.25 : 1)
    const st = eb[i]
    if (st === 0) {
      if (d > 150) { ex[i] = x + ux * sp * dt; ey[i] = y + uy * sp * dt }
      ea[i] -= dt
      if (ea[i] <= 0) { // a fan of flaming pumpkins, aimed at you
        const base = Math.atan2(uy, ux), n = rage ? 7 : 5
        for (let k = 0; k < n; k++) { const a = base + (k - (n - 1) / 2) * 0.2; this.addBullet(x, y, Math.cos(a) * 150, Math.sin(a) * 150, 11) }
        this.emit(EV.PULSE)
        ea[i] = rage ? 1.9 : 2.5
      }
      ed[i] -= dt
      if (ed[i] <= 0 && d > 120) { eb[i] = 1; eg[i] = 0.8; edx[i] = ux; edy[i] = uy }
    } else if (st === 1) { // rears up: the line shows where he will go
      eg[i] -= dt
      if (eg[i] > 0.25) { edx[i] = ux; edy[i] = uy }
      if (eg[i] <= 0) { eb[i] = 2; eg[i] = rage ? 0.8 : 0.65 }
    } else { // the charge
      ex[i] = x + edx[i] * 430 * dt; ey[i] = y + edy[i] * 430 * dt
      eg[i] -= dt
      if (eg[i] <= 0) { eb[i] = 0; ed[i] = rage ? 3.2 : 4.6; this.addShake(0.3) }
    }
  }

  /** The Lich Queen: keeps her distance, blinks away, loops rings of green fire and raises the dead. */
  lichAI(i, x, y, d, ux, uy, dt) {
    const { ex, ey, ea, eb, ec, ed, eg, ehp } = this
    const rage = ehp[i] < this.emax[i] * 0.5
    if (rage && !this.phase2[14]) { this.phase2[14] = 1; this.banner = 'The Lich Queen unveils her crown'; this.bannerT = 2.2; this.addShake(0.5); this.emit(EV.BOSS) }
    const sp = ESP[14] * (rage ? 1.25 : 1)
    if (eb[i] === 0) {
      if (d > 280) { ex[i] = x + ux * sp * dt; ey[i] = y + uy * sp * dt } else if (d < 200) { ex[i] = x - ux * sp * 0.8 * dt; ey[i] = y - uy * sp * 0.8 * dt }
      ea[i] -= dt
      if (ea[i] <= 0) { // a ring that turns, with a gap
        const count = rage ? 26 : 18, rot = this.t * 0.9
        for (let k = 0; k < count; k++) { if (k % 9 === 0) continue; const a = rot + (k / count) * TAU; this.addBullet(x, y, Math.cos(a) * 100, Math.sin(a) * 100, 10) }
        this.emit(EV.PULSE)
        ea[i] = rage ? 2.2 : 3
      }
      ec[i] -= dt
      if (ec[i] <= 0) { // the dead rise around her
        if (this.n < 430) { for (let k = 0; k < 3; k++) this.spawn(0, x + (Math.random() - 0.5) * 100, y + (Math.random() - 0.5) * 100); this.spawn(rage ? 11 : 9, x + (Math.random() - 0.5) * 80, y + (Math.random() - 0.5) * 80) }
        this.burst(x, y, 14, 14, 140, 0.5, 2.6)
        ec[i] = rage ? 7 : 9
      }
      ed[i] -= dt
      if (ed[i] <= 0) { eb[i] = 1; eg[i] = 0.7 }
    } else { // blinking: she fades, then reappears somewhere else near you
      eg[i] -= dt
      if (eg[i] <= 0) {
        const a = Math.random() * TAU, r = 210 + Math.random() * 60
        this.burst(x, y, 14, 14, 160, 0.5, 2.6)
        ex[i] = clamp(this.px + Math.cos(a) * r, 80, ARENA - 80); ey[i] = clamp(this.py + Math.sin(a) * r, 80, ARENA - 80)
        this.burst(ex[i], ey[i], 14, 14, 160, 0.5, 2.6)
        eb[i] = 0; ed[i] = rage ? 5 : 7; ea[i] = Math.min(ea[i], 0.6)
      }
    }
  }

  separate() {
    const { ex, ey, ehp, et, esz, ecell, cellStart, cellItems } = this
    const gridN = this.gridN
    for (let i = 0; i < this.n && i < gridN; i++) {
      if (ehp[i] <= 0) continue
      const ri = ER[et[i]] * esz[i]
      const c0 = ecell[i], cx0 = c0 % GW, cy0 = (c0 / GW) | 0
      for (let cy = cy0 > 0 ? cy0 - 1 : 0; cy <= cy0 + 1 && cy < GW; cy++) {
        for (let cx = cx0 > 0 ? cx0 - 1 : 0; cx <= cx0 + 1 && cx < GW; cx++) {
          const c = cy * GW + cx
          for (let k = cellStart[c], e = cellStart[c + 1]; k < e; k++) {
            const j = cellItems[k]
            if (j === i || ehp[j] <= 0) continue
            const dx = ex[i] - ex[j], dy = ey[i] - ey[j]
            const rj = ER[et[j]] * esz[j]
            const rr = (ri + rj) * 0.9
            const d2 = dx * dx + dy * dy
            if (d2 < rr * rr && d2 > 0.01) {
              const d = Math.sqrt(d2)
              const push = ((rr - d) * rj) / (ri + rj) * 0.55
              ex[i] += (dx / d) * push; ey[i] += (dy / d) * push
            }
          }
        }
      }
    }
  }

  /** The nearest living enemy to (x, y) within range, skipping ones already in chainBuf[0..skipN). */
  nearestTo(x, y, range, skipN) {
    let best = -1, bs = range * range
    const { ex, ey, ehp, et } = this
    for (let i = 0; i < this.n; i++) {
      if (ehp[i] <= 0) continue
      const dx = ex[i] - x, dy = ey[i] - y
      const d2 = dx * dx + dy * dy
      if (d2 >= range * range) continue
      let skip = false
      for (let k = 0; k < skipN; k++) if (this.chainBuf[k] === i) { skip = true; break }
      if (skip) continue
      const score = isBoss(et[i]) ? d2 * 0.02 : d2 // the bolts prefer a boss
      if (score < bs) { bs = score; best = i }
    }
    return best
  }

  // ---- Weapons --------------------------------------------------------------------------------------------------------------
  weapons(dt) {
    for (let k = 0; k < this.wOrder.length; k++) {
      const id = this.wOrder[k], lv = this.wl[id], evo = this.wev[id]
      switch (id) {
        case 'bolt': if ((this.wcd.bolt -= dt) <= 0) this.fireBolt(lv, evo); break
        case 'blades': this.updateBlades(dt, lv, evo); break
        case 'pulse': if ((this.wcd.pulse -= dt) <= 0) this.firePulse(lv, evo); break
        case 'arc': if ((this.wcd.arc -= dt) <= 0) this.fireArc(lv, evo); break
        case 'glaive': if ((this.wcd.glaive -= dt) <= 0) this.fireGlaive(lv, evo); break
        case 'meteor': if ((this.wcd.meteor -= dt) <= 0) this.fireMeteor(lv, evo); break
        case 'water': if ((this.wcd.water -= dt) <= 0) this.fireWater(lv, evo); break
        case 'crows': if ((this.wcd.crows -= dt) <= 0) this.fireCrows(lv, evo); break
        case 'beam': this.updateBeam(dt, lv, evo); break
        case 'chime': if ((this.wcd.chime -= dt) <= 0) this.fireChime(lv, evo); break
        case 'trail': if ((this.wcd.trail -= dt) <= 0) this.fireTrail(lv, evo); break
        default: break
      }
    }
    // Pulse rings expand and hurt whatever they cross.
    for (let r = 0; r < 6; r++) {
      if (!this.rOn[r]) continue
      if (this.rDelay[r] > 0) { this.rDelay[r] -= dt; continue }
      const r0 = this.rR[r], r1 = r0 + 400 * dt
      this.rR[r] = r1
      const px = this.px, py = this.py
      for (let i = 0; i < this.n; i++) {
        if (this.ehp[i] <= 0) continue
        const dx = this.ex[i] - px, dy = this.ey[i] - py
        const d = Math.sqrt(dx * dx + dy * dy)
        if (d > r0 && d <= r1) { this.hit(i, this.rDm[r], (dx / (d || 1)) * 280, (dy / (d || 1)) * 280, TAG.FROST); this.rHit[r]++; if (this.rEvo[r]) this.eslow[i] = 0.8 }
      }
      for (let b = this.bn - 1; b >= 0; b--) {
        const dx = this.bx[b] - px, dy = this.by[b] - py
        if (dx * dx + dy * dy < r1 * r1) this.removeBullet(b)
      }
      if (r1 >= this.rM[r]) {
        this.rOn[r] = 0
        if (this.rEvo[r] && this.rHit[r] >= 8) { this.php = Math.min(this.pmax, this.php + 4); this.num(this.px, this.py - 14, 4, 3) }
      }
    }
  }

  fireBolt(lv, evo) {
    const px = this.px, py = this.py
    const j = this.nearestTo(px, py, 330, 0)
    if (j < 0) { this.wcd.bolt = 0.08; return }
    const a = Math.atan2(this.ey[j] - py, this.ex[j] - px)
    let shots = 1 + (lv >= 2 ? 1 : 0) + (lv >= 5 ? 1 : 0) + (lv >= 8 ? 1 : 0)
    const dmg = 10 * (1 + (lv >= 3 ? 0.3 : 0) + (lv >= 7 ? 0.3 : 0)) * this.dmgMul
    let pierce = 1 + (lv >= 4 ? 1 : 0) + (lv >= 7 ? 1 : 0)
    let cd = 0.75 * (lv >= 6 ? 0.8 : 1)
    if (evo) { shots += 2; pierce += 1; cd *= 0.85 }
    const radius = 4 * (1 + 0.5 * (this.area - 1))
    const spread = shots > 1 ? Math.min(1.3, 0.15 * (shots - 1)) : 0
    for (let s = 0; s < shots; s++) {
      const ang = shots > 1 ? a - spread / 2 + (spread * s) / (shots - 1) : a
      this.addBolt(px, py, Math.cos(ang) * 440, Math.sin(ang) * 440, dmg, pierce, radius)
    }
    if (evo) {
      const back = Math.floor(shots / 4)
      for (let s = 0; s < back; s++) { const ang = a + Math.PI - 0.3 + (0.6 * s) / Math.max(1, back - 1); this.addBolt(px, py, Math.cos(ang) * 440, Math.sin(ang) * 440, dmg, pierce, radius) }
    }
    this.wcd.bolt = cd * this.cdMul
    this.burst(px + Math.cos(a) * 10, py + Math.sin(a) * 10, 2, PC.CYAN, 70, 0.2, 2)
    this.emit(EV.SHOOT)
  }

  updateBlades(dt, lv, evo) {
    const nb = 2 + (lv >= 2 ? 1 : 0) + (lv >= 4 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (lv >= 8 ? 1 : 0) + (evo ? 0 : 0)
    const R = 54 * (lv >= 5 ? 1.2 : 1) * this.area
    const dmg = 10 * (1 + (lv >= 3 ? 0.25 : 0) + (lv >= 7 ? 0.25 : 0)) * this.dmgMul * (evo ? 1.1 : 1)
    this.oa += dt * (2.6 + 0.1 * lv)
    this.bladeN = nb; this.bladeR = R; this.bladeA = this.oa
    if (evo) { this.blade2N = nb; this.blade2R = R * 1.7; this.blade2A = -this.oa * 0.8 } else this.blade2N = 0
    this.otick -= dt
    if (this.otick <= 0) {
      this.otick = 0.15
      const br = 9 * this.area
      for (let k = 0; k < nb; k++) { const a = this.oa + (k / nb) * TAU; this.hitNear(this.px + Math.cos(a) * R, this.py + Math.sin(a) * R, br, dmg, 70, TAG.FIRE) }
      if (evo) for (let k = 0; k < this.blade2N; k++) { const a = this.blade2A + (k / this.blade2N) * TAU; this.hitNear(this.px + Math.cos(a) * this.blade2R, this.py + Math.sin(a) * this.blade2R, br, dmg, 70, TAG.FIRE) }
    }
  }

  firePulse(lv, evo) {
    const cd = Math.max(0.9, 3.2 * (lv >= 4 ? 0.85 : 1) * (lv >= 7 ? 0.85 : 1)) * this.cdMul
    const radius = 105 * (1 + (lv >= 2 ? 0.15 : 0) + (lv >= 5 ? 0.15 : 0)) * this.area * (evo ? 1.25 : 1)
    const dmg = 18 * (1 + (lv >= 3 ? 0.3 : 0) + (lv >= 6 ? 0.3 : 0)) * this.dmgMul
    const rings = (lv >= 8 || evo) ? 2 : 1
    for (let q = 0; q < rings; q++) {
      for (let r = 0; r < 5; r++) {
        if (this.rOn[r]) continue
        this.rOn[r] = 1; this.rR[r] = 0; this.rM[r] = radius * (q ? 1.15 : 1); this.rDm[r] = dmg; this.rHit[r] = 0; this.rEvo[r] = evo ? 1 : 0; this.rDelay[r] = q * 0.28
        break
      }
    }
    this.wcd.pulse = cd
    this.emit(EV.PULSE)
  }

  fireArc(lv, evo) {
    const px = this.px, py = this.py
    const first = this.nearestTo(px, py, 250, 0)
    if (first < 0) { this.wcd.arc = 0.1; return }
    let chains = 2 + (lv >= 2 ? 1 : 0) + (lv >= 4 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (lv >= 8 ? 1 : 0)
    const dmg = 13 * (1 + (lv >= 3 ? 0.3 : 0) + (lv >= 5 ? 0.3 : 0) + (lv >= 7 ? 0.3 : 0)) * this.dmgMul
    const cd = 1.1 * (lv >= 5 ? 0.85 : 1)
    if (evo) chains = Math.round(chains * 1.25)
    const arcs = evo ? 2 : 1
    let used = 0
    for (let q = 0; q < arcs; q++) {
      const start = q === 0 ? first : this.nearestTo(px, py, 250, used)
      if (start < 0) break
      let cx = px, cy = py, cur = start
      for (let k = 0; k < chains && cur >= 0; k++) {
        if (used < 30) this.chainBuf[used++] = cur
        const x = this.ex[cur], y = this.ey[cur]
        this.addLz(cx, cy, x, y)
        this.hit(cur, dmg * 0.9 ** k, 0, 0, TAG.SHOCK)
        if (evo) this.eslow[cur] = 1.2
        this.burst(x, y, 2, PC.CYAN, 80, 0.2, 2)
        cx = x; cy = y
        cur = this.nearestTo(cx, cy, 120 * this.area, used)
      }
    }
    this.wcd.arc = cd * this.cdMul
    this.emit(EV.ARC)
  }

  fireGlaive(lv, evo) {
    const count = 1 + (lv >= 2 ? 1 : 0) + (lv >= 5 ? 1 : 0) + (lv >= 8 ? 1 : 0) + (evo ? 1 : 0)
    const size = 14 * (lv >= 4 ? 1.25 : 1) * this.area * (evo ? 1.35 : 1)
    const dmg = 14 * (1 + (lv >= 3 ? 0.3 : 0) + (lv >= 6 ? 0.3 : 0)) * this.dmgMul * (evo ? 1.2 : 1)
    const dist = evo ? 260 : 200
    const cd = 1.9 * (lv >= 7 ? 0.8 : 1) * this.cdMul
    const j = this.nearestTo(this.px, this.py, 360, 0)
    const base = j >= 0 ? Math.atan2(this.ey[j] - this.py, this.ex[j] - this.px) : Math.atan2(this.fy, this.fx)
    for (let k = 0; k < count; k++) {
      const ang = count === 1 ? base : base + (k - (count - 1) / 2) * 0.55
      const i = this.addBolt(this.px, this.py, Math.cos(ang) * 270, Math.sin(ang) * 270, dmg, 99, size)
      if (i < 0) break
      this.pk[i] = 1; this.pph[i] = 0; this.ptr[i] = dist; this.plf[i] = 5; this.ptk[i] = 0
    }
    this.wcd.glaive = cd
    this.emit(EV.SHOOT)
  }

  fireMeteor(lv, evo) {
    const count = 1 + (lv >= 2 ? 1 : 0) + (lv >= 5 ? 1 : 0) + (lv >= 8 ? 1 : 0) + (evo ? 1 : 0)
    const radius = 52 * (lv >= 3 ? 1.2 : 1) * this.area * (evo ? 1.25 : 1)
    const dmg = 34 * (1 + (lv >= 4 ? 0.3 : 0) + (lv >= 7 ? 0.3 : 0)) * this.dmgMul * (evo ? 1.2 : 1)
    const delay = 0.75 * (lv >= 6 ? 0.8 : 1)
    for (let k = 0; k < count && this.metN < MAXMET; k++) {
      let x = this.px + (Math.random() - 0.5) * 220, y = this.py + (Math.random() - 0.5) * 220
      for (let tries = 0; tries < 10; tries++) {
        const j = (Math.random() * this.n) | 0
        if (this.ehp[j] > 0 && Math.abs(this.ex[j] - this.px) < this.hw && Math.abs(this.ey[j] - this.py) < this.hh) { x = this.ex[j]; y = this.ey[j]; break }
      }
      const i = this.metN++
      this.mx[i] = clamp(x, 20, ARENA - 20); this.my[i] = clamp(y, 20, ARENA - 20); this.mt[i] = delay; this.mdm[i] = dmg; this.mr[i] = radius
    }
    this.wcd.meteor = 2.6 * this.cdMul
  }

  updateMeteors(dt) {
    for (let i = this.metN - 1; i >= 0; i--) {
      this.mt[i] -= dt
      if (this.mt[i] > 0) continue
      this.hitNear(this.mx[i], this.my[i], this.mr[i], this.mdm[i], 240, TAG.FIRE)
      this.burst(this.mx[i], this.my[i], 18, PC.GOLD, 230, 0.5, 3)
      this.addShake(0.22)
      this.emit(EV.METEOR)
      const l = --this.metN
      if (i !== l) { this.mx[i] = this.mx[l]; this.my[i] = this.my[l]; this.mt[i] = this.mt[l]; this.mdm[i] = this.mdm[l]; this.mr[i] = this.mr[l] }
    }
  }

  // ---- Holy water: flasks that leave burning, slowing puddles ----
  fireWater(lv, evo) {
    const count = 1 + (lv >= 3 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (evo ? 1 : 0)
    const radius = 44 * (1 + (lv >= 2 ? 0.2 : 0) + (lv >= 7 ? 0.2 : 0)) * this.area * (evo ? 1.4 : 1)
    const dmg = 5 * (1 + (lv >= 6 ? 0.3 : 0) + (lv >= 8 ? 0.3 : 0)) * this.dmgMul
    const life = 4 + (lv >= 4 ? 1.5 : 0) + (evo ? 1 : 0)
    for (let k = 0; k < count && this.uN < MAXPUD; k++) {
      let x = this.px + (Math.random() - 0.5) * 160, y = this.py + (Math.random() - 0.5) * 160
      for (let tries = 0; tries < 10; tries++) {
        const j = (Math.random() * this.n) | 0
        if (this.ehp[j] > 0 && Math.abs(this.ex[j] - this.px) < 260 && Math.abs(this.ey[j] - this.py) < 200) { x = this.ex[j]; y = this.ey[j]; break }
      }
      const i = this.uN++
      this.ux[i] = clamp(x, 20, ARENA - 20); this.uy[i] = clamp(y, 20, ARENA - 20); this.ut[i] = life; this.uf[i] = life
      this.ur[i] = radius; this.ud[i] = dmg; this.uk[i] = 0; this.ukd[i] = 0
      this.burst(this.ux[i], this.uy[i], 10, PC.CYAN, 120, 0.4, 2.4)
    }
    this.wcd.water = 3.4 * (lv >= 5 ? 0.85 : 1) * this.cdMul
    this.emit(EV.SPLASH)
  }

  updatePuddles(dt) {
    const evo = this.wev.water
    for (let i = this.uN - 1; i >= 0; i--) {
      this.ut[i] -= dt
      if (this.ut[i] <= 0) {
        const l = --this.uN
        if (i !== l) { this.ux[i] = this.ux[l]; this.uy[i] = this.uy[l]; this.ut[i] = this.ut[l]; this.ur[i] = this.ur[l]; this.ud[i] = this.ud[l]; this.uk[i] = this.uk[l]; this.uf[i] = this.uf[l]; this.ukd[i] = this.ukd[l] }
        continue
      }
      this.uk[i] -= dt
      if (this.uk[i] <= 0) {
        this.uk[i] = this.ukd[i] ? 0.3 : 0.4
        this.hitNear(this.ux[i], this.uy[i], this.ur[i], this.ud[i], 0, this.ukd[i] ? TAG.FIRE : TAG.FROST)
        const r = this.ur[i] + ER[0], { ex, ey, ehp, eslow } = this
        if (!this.ukd[i]) for (let j = 0; j < this.n; j++) {
          if (ehp[j] <= 0) continue
          const dx = ex[j] - this.ux[i], dy = ey[j] - this.uy[i]
          if (dx * dx + dy * dy < r * r) eslow[j] = 0.6
        }
      }
      if (evo && !this.ukd[i]) {
        const dx = this.px - this.ux[i], dy = this.py - this.uy[i]
        if (dx * dx + dy * dy < this.ur[i] * this.ur[i]) this.php = Math.min(this.pmax, this.php + 2.5 * dt)
      }
    }
  }

  // ---- Funeral chime: the dead on screen freeze for a moment ----
  fireChime(lv, evo) {
    const hold = (1.1 + (lv >= 2 ? 0.4 : 0) + (lv >= 5 ? 0.4 : 0) + (lv >= 8 ? 0.6 : 0)) * (evo ? 1.4 : 1)
    const dmg = 9 * (1 + (lv >= 3 ? 0.3 : 0) + (lv >= 6 ? 0.3 : 0)) * this.dmgMul * (evo ? 1.4 : 1)
    const { ex, ey, ehp, et, esz, esi, ef } = this
    for (let j = 0; j < this.n; j++) {
      if (ehp[j] <= 0 || isBoss(et[j])) continue
      if (Math.abs(ex[j] - this.px) > this.hw + 20 || Math.abs(ey[j] - this.py) > this.hh + 20) continue
      this.efz[j] = Math.max(this.efz[j], hold)
      ef[j] = 0.06
      this.hit(j, dmg, 0, 0, TAG.FROST)
    }
    for (let q = 0; q < (evo ? 2 : 1); q++) for (let r = 0; r < 5; r++) {
      if (this.rOn[r]) continue
      this.rOn[r] = 1; this.rR[r] = 0; this.rM[r] = 420; this.rDm[r] = 0; this.rHit[r] = 0; this.rEvo[r] = 0; this.rDelay[r] = q * 0.35
      break
    }
    this.addShake(0.12)
    this.wcd.chime = (evo ? 7 : 10) * (lv >= 4 ? 0.85 : 1) * (lv >= 7 ? 0.85 : 1) * this.cdMul
    this.emit(EV.PULSE)
  }

  // ---- Tallow trail: you leave burning wax behind you as you walk ----
  fireTrail(lv, evo) {
    this.wcd.trail = 0.2 * (lv >= 6 ? 0.8 : 1)
    if (Math.hypot(this.vx, this.vy) < 25 || this.uN >= MAXPUD - 6) return
    const i = this.uN++
    const life = 2.4 + (lv >= 4 ? 1 : 0) + (lv >= 7 ? 1 : 0) + (evo ? 1.5 : 0)
    this.ux[i] = this.px; this.uy[i] = this.py; this.ut[i] = this.uf[i] = life; this.uk[i] = 0.1
    this.ur[i] = 17 * (1 + (lv >= 3 ? 0.2 : 0) + (lv >= 8 ? 0.2 : 0)) * this.area * (evo ? 1.4 : 1)
    this.ud[i] = 7 * (1 + (lv >= 2 ? 0.3 : 0) + (lv >= 5 ? 0.3 : 0)) * this.dmgMul * (evo ? 1.3 : 1)
    this.ukd[i] = 1
  }

  // ---- Crows: homing birds that dive through the horde ----
  fireCrows(lv, evo) {
    const j0 = this.nearestTo(this.px, this.py, 380, 0)
    if (j0 < 0) { this.wcd.crows = 0.15; return }
    const count = 2 + (lv >= 2 ? 1 : 0) + (lv >= 5 ? 1 : 0) + (lv >= 8 ? 2 : 0) + (evo ? 1 : 0)
    const dmg = 13 * (1 + (lv >= 3 ? 0.3 : 0) + (lv >= 7 ? 0.3 : 0)) * this.dmgMul * (evo ? 1.15 : 1)
    const pierce = 2 + (lv >= 4 ? 1 : 0) + (evo ? 1 : 0)
    const base = Math.atan2(this.ey[j0] - this.py, this.ex[j0] - this.px)
    for (let k = 0; k < count; k++) {
      const ang = base + (k - (count - 1) / 2) * 0.7
      const i = this.addBolt(this.px, this.py, Math.cos(ang) * 260, Math.sin(ang) * 260, dmg, pierce, 6 * (1 + 0.4 * (this.area - 1)))
      if (i < 0) break
      this.pk[i] = 2; this.plf[i] = 2.6; this.ptk[i] = 0
    }
    this.wcd.crows = 2.4 * (lv >= 6 ? 0.85 : 1) * this.cdMul
    this.emit(EV.CROW)
  }

  /** Steer a crow toward the nearest creature (looked up a few times a second, not every frame). */
  steerCrow(b, dt) {
    if ((this.ptk[b] -= dt) <= 0) {
      this.ptk[b] = 0.12
      const j = this.nearestTo(this.px_[b], this.py_[b], this.wev.crows ? 600 : 320, 0)
      this.prot[b] = j
    }
    const j = this.prot[b]
    if (j >= 0 && this.ehp[j] > 0) {
      const want = Math.atan2(this.ey[j] - this.py_[b], this.ex[j] - this.px_[b])
      const cur = Math.atan2(this.pvy[b], this.pvx[b])
      let d = want - cur
      while (d > Math.PI) d -= TAU
      while (d < -Math.PI) d += TAU
      const turn = clamp(d, -6 * dt, 6 * dt) * (this.wev.crows ? 1.4 : 1)
      const sp = 300 + (this.wev.crows ? 60 : 0)
      this.pvx[b] = Math.cos(cur + turn) * sp; this.pvy[b] = Math.sin(cur + turn) * sp
    }
  }

  // ---- Lantern beam: a cone of light that sweeps around you ----
  updateBeam(dt, lv, evo) {
    const n = 1 + (lv >= 4 ? 1 : 0) + (lv >= 8 ? 1 : 0)
    if (this.bmT > 0) {
      this.bmT -= dt
      this.bmA += this.bmDir * (2.2 / this.bmDur) * dt
      this.bmTick -= dt
      if (this.bmTick <= 0) {
        this.bmTick = 0.09
        const step = this.bmLen / 5, w = evo ? 22 : 13
        for (let q = 0; q < this.bmN; q++) {
          const a = this.bmA + (q / this.bmN) * TAU
          for (let k = 1; k <= 5; k++) {
            const x = this.px + Math.cos(a) * step * k, y = this.py + Math.sin(a) * step * k
            this.hitNear(x, y, w * (0.6 + 0.12 * k) * this.area, this.bmDmg, 40, TAG.MARK)
            if (evo) this.stunNear(x, y, w * (0.6 + 0.12 * k) * this.area)
          }
        }
      }
      return
    }
    this.bmCd -= dt
    if (this.bmCd > 0) return
    const j = this.nearestTo(this.px, this.py, 330, 0)
    if (j < 0) { this.bmCd = 0.15; return }
    this.bmN = n; this.bmEvo = evo ? 1 : 0
    this.bmLen = 150 * (1 + (lv >= 2 ? 0.2 : 0) + (lv >= 7 ? 0.2 : 0)) * this.area * (evo ? 1.25 : 1)
    this.bmDmg = 5 * (1 + (lv >= 3 ? 0.3 : 0) + (lv >= 6 ? 0.3 : 0)) * this.dmgMul * (evo ? 1.2 : 1)
    this.bmDur = (evo ? 1.3 : 1.0) * (lv >= 5 ? 0.85 : 1)
    this.bmT = this.bmDur
    this.bmDir = Math.random() < 0.5 ? 1 : -1
    const base = Math.atan2(this.ey[j] - this.py, this.ex[j] - this.px)
    this.bmA = base - this.bmDir * 1.1
    this.bmTick = 0
    this.bmCd = this.bmDur + 1.8 * this.cdMul
    this.emit(EV.ARC)
  }

  stunNear(x, y, radius) {
    const { ex, ey, ehp, et, esz, esi } = this
    for (let j = 0; j < this.n; j++) {
      if (ehp[j] <= 0 || isBoss(et[j])) continue
      const dx = ex[j] - x, dy = ey[j] - y, rr = radius + ER[et[j]] * esz[j]
      if (dx * dx + dy * dy < rr * rr) { esi[j] = Math.max(esi[j], 0.3); this.eslow[j] = Math.max(this.eslow[j], 0.8) }
    }
  }

  /** Damage everything whose body touches a circle. */
  hitNear(x, y, radius, dmg, knock, tag = 0) {
    const { ex, ey, ehp, et, esz, cellStart, cellItems } = this
    const cr = Math.ceil((radius + 44) / CELL)
    const cx0 = clamp((x / CELL) | 0, 0, GW - 1), cy0 = clamp((y / CELL) | 0, 0, GW - 1)
    for (let cy = Math.max(0, cy0 - cr); cy <= cy0 + cr && cy < GW; cy++) {
      for (let cx = Math.max(0, cx0 - cr); cx <= cx0 + cr && cx < GW; cx++) {
        const c = cy * GW + cx
        for (let k = cellStart[c], e = cellStart[c + 1]; k < e; k++) {
          const j = cellItems[k]
          if (ehp[j] <= 0) continue
          const dx = ex[j] - x, dy = ey[j] - y
          const rr = radius + ER[et[j]] * esz[j]
          const d2 = dx * dx + dy * dy
          if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1; this.hit(j, dmg, (dx / d) * knock, (dy / d) * knock, tag) }
        }
      }
    }
  }

  removeProj(i) {
    const l = --this.pn
    if (i === l) return
    this.px_[i] = this.px_[l]; this.py_[i] = this.py_[l]; this.pvx[i] = this.pvx[l]; this.pvy[i] = this.pvy[l]
    this.pdm[i] = this.pdm[l]; this.plf[i] = this.plf[l]; this.ppl[i] = this.ppl[l]; this.prd[i] = this.prd[l]; this.phn[i] = this.phn[l]
    this.pk[i] = this.pk[l]; this.pph[i] = this.pph[l]; this.ptr[i] = this.ptr[l]; this.ptk[i] = this.ptk[l]; this.prot[i] = this.prot[l]
    for (let k = 0; k < 4; k++) this.phit[i * 4 + k] = this.phit[l * 4 + k]
  }

  removeBullet(i) {
    const l = --this.bn
    if (i === l) return
    this.bx[i] = this.bx[l]; this.by[i] = this.by[l]; this.bvx[i] = this.bvx[l]; this.bvy[i] = this.bvy[l]; this.bl[i] = this.bl[l]; this.bd[i] = this.bd[l]
  }

  updateProj(dt) {
    const { ex, ey, ehp, et, esz, eid, cellStart, cellItems, phit } = this
    for (let b = this.pn - 1; b >= 0; b--) {
      if (this.pk[b] === 1) { this.updateGlaive(b, dt); continue }
      if (this.pk[b] === 2) this.steerCrow(b, dt)
      const x = (this.px_[b] += this.pvx[b] * dt), y = (this.py_[b] += this.pvy[b] * dt)
      if ((this.plf[b] -= dt) <= 0 || x < -30 || y < -30 || x > ARENA + 30 || y > ARENA + 30) { this.removeProj(b); continue }
      const br = this.prd[b]
      const cx0 = clamp((x / CELL) | 0, 0, GW - 1), cy0 = clamp((y / CELL) | 0, 0, GW - 1)
      let dead = false
      for (let cy = Math.max(0, cy0 - 1); cy <= cy0 + 1 && cy < GW && !dead; cy++) {
        for (let cx = Math.max(0, cx0 - 1); cx <= cx0 + 1 && cx < GW && !dead; cx++) {
          const c = cy * GW + cx
          for (let k = cellStart[c], e = cellStart[c + 1]; k < e; k++) {
            const j = cellItems[k]
            if (ehp[j] <= 0) continue
            const dx = ex[j] - x, dy = ey[j] - y
            const rr = br + ER[et[j]] * esz[j]
            if (dx * dx + dy * dy > rr * rr) continue
            const id = this.eid[j], o = b * 4
            if (phit[o] === id || phit[o + 1] === id || phit[o + 2] === id || phit[o + 3] === id) continue
            phit[o + (this.phn[b]++ & 3)] = id
            this.hit(j, this.pdm[b], this.pvx[b] * 0.35, this.pvy[b] * 0.35, this.pk[b] === 2 ? TAG.MARK : this.pk[b] === 0 ? TAG.FIRE : 0)
            if (--this.ppl[b] <= 0) { dead = true; break }
          }
        }
      }
      if (dead) this.removeProj(b)
    }
    void eid
  }

  updateGlaive(b, dt) {
    this.prot[b] += dt * 14
    if (this.pph[b] === 0) {
      this.px_[b] += this.pvx[b] * dt; this.py_[b] += this.pvy[b] * dt
      this.ptr[b] -= Math.hypot(this.pvx[b], this.pvy[b]) * dt
      if (this.ptr[b] <= 0) this.pph[b] = 1
    } else {
      const dx = this.px - this.px_[b], dy = this.py - this.py_[b]
      const d = Math.hypot(dx, dy) || 1
      if (d < 16) { this.removeProj(b); return }
      const sp = 340
      this.pvx[b] = (dx / d) * sp; this.pvy[b] = (dy / d) * sp
      this.px_[b] += this.pvx[b] * dt; this.py_[b] += this.pvy[b] * dt
    }
    if ((this.plf[b] -= dt) <= 0) { this.removeProj(b); return }
    if ((this.ptk[b] -= dt) <= 0) {
      this.ptk[b] = 0.12
      this.hitNear(this.px_[b], this.py_[b], this.prd[b], this.pdm[b], 90)
    }
  }

  updateBullets(dt) {
    for (let b = this.bn - 1; b >= 0; b--) {
      const x = (this.bx[b] += this.bvx[b] * dt), y = (this.by[b] += this.bvy[b] * dt)
      if ((this.bl[b] -= dt) <= 0 || x < -20 || y < -20 || x > ARENA + 20 || y > ARENA + 20) { this.removeBullet(b); continue }
      const dx = x - this.px, dy = y - this.py
      if (dx * dx + dy * dy < (PR + 4) * (PR + 4) && this.inv <= 0) { const dm = this.bd[b]; this.removeBullet(b); this.hurt(dm) }
    }
  }

  updatePickups(dt) {
    const mr2 = this.magnetR * this.magnetR
    const gain = this.xpMul * (1 + 0.25 * this.c) * (this.evKind === 1 ? 1.5 : this.evKind === 3 ? 1.25 : 1)
    let got = false
    for (let i = this.gn - 1; i >= 0; i--) {
      const dx = this.px - this.gx[i], dy = this.py - this.gy[i]
      const d2 = dx * dx + dy * dy
      if (this.gs[i] === 0 && d2 < mr2) this.gs[i] = 120
      if (this.gs[i] > 0) {
        this.gs[i] += 700 * dt
        const d = Math.sqrt(d2) || 1
        this.gx[i] += (dx / d) * this.gs[i] * dt; this.gy[i] += (dy / d) * this.gs[i] * dt
      }
      if (d2 < (PR + 6) * (PR + 6)) {
        const t = this.gt[i]
        if (t === 0) { this.xp += this.gv[i] * gain; got = true }
        else if (t === 1) {
          const h = this.pmax * 0.2
          this.php = Math.min(this.pmax, this.php + h); this.num(this.px, this.py - 14, Math.round(h), 3)
          this.burst(this.px, this.py, 8, PC.GEM, 90, 0.5, 2.4); this.emit(EV.HEART)
        } else {
          for (let k = 0; k < this.gn; k++) if (this.gt[k] === 0 && this.gs[k] === 0) this.gs[k] = 120
          this.burst(this.px, this.py, 10, PC.CYAN, 140, 0.5, 2.4); this.emit(EV.HEART)
        }
        const l = --this.gn
        if (i !== l) { this.gx[i] = this.gx[l]; this.gy[i] = this.gy[l]; this.gv[i] = this.gv[l]; this.gs[i] = this.gs[l]; this.gt[i] = this.gt[l] }
      }
    }
    if (got) this.emit(EV.GEM)
  }

  updateChests(dt) {
    for (let i = this.chn - 1; i >= 0; i--) {
      this.ct[i] += dt
      const dx = this.px - this.cx_[i], dy = this.py - this.cy_[i]
      if (dx * dx + dy * dy < 26 * 26) {
        const kind = this.ck[i]
        const l = --this.chn
        if (i !== l) { this.cx_[i] = this.cx_[l]; this.cy_[i] = this.cy_[l]; this.ck[i] = this.ck[l]; this.ct[i] = this.ct[l] }
        this.openChest(kind)
        return
      }
    }
  }

  updateFx(dt) {
    for (let i = this.partN - 1; i >= 0; i--) {
      if ((this.ql[i] -= dt) <= 0) {
        const l = --this.partN
        if (i !== l) { this.qx[i] = this.qx[l]; this.qy[i] = this.qy[l]; this.qvx[i] = this.qvx[l]; this.qvy[i] = this.qvy[l]; this.ql[i] = this.ql[l]; this.qm[i] = this.qm[l]; this.qs[i] = this.qs[l]; this.qc[i] = this.qc[l] }
        continue
      }
      this.qx[i] += this.qvx[i] * dt; this.qy[i] += this.qvy[i] * dt
      const k = Math.exp(-4 * dt); this.qvx[i] *= k; this.qvy[i] *= k
    }
    for (let i = this.numN - 1; i >= 0; i--) {
      if ((this.nl[i] -= dt) <= 0) {
        const l = --this.numN
        if (i !== l) { this.nx[i] = this.nx[l]; this.ny[i] = this.ny[l]; this.nv[i] = this.nv[l]; this.nl[i] = this.nl[l]; this.nk[i] = this.nk[l] }
        continue
      }
      this.ny[i] -= 26 * dt
    }
    for (let i = this.lzN - 1; i >= 0; i--) {
      if ((this.ll[i] -= dt) <= 0) {
        const l = --this.lzN
        if (i !== l) { this.lx1[i] = this.lx1[l]; this.ly1[i] = this.ly1[l]; this.lx2[i] = this.lx2[l]; this.ly2[i] = this.ly2[l]; this.ll[i] = this.ll[l] }
      }
    }
  }

  compact() {
    const { ex, ey, ekx, eky, ehp, emax, et, eel, esz, ef, esi, eslow, ea, eb, ec, ed, eg, edx, edy, eid } = this
    for (let i = this.n - 1; i >= 0; i--) {
      if (ehp[i] > 0) continue
      const l = --this.n
      if (i !== l) {
        ex[i] = ex[l]; ey[i] = ey[l]; ekx[i] = ekx[l]; eky[i] = eky[l]; ehp[i] = ehp[l]; emax[i] = emax[l]; et[i] = et[l]; eel[i] = eel[l]
        esz[i] = esz[l]; ef[i] = ef[l]; esi[i] = esi[l]; eslow[i] = eslow[l]; this.efz[i] = this.efz[l]
        this.ebn[i] = this.ebn[l]; this.ebd[i] = this.ebd[l]; this.emk[i] = this.emk[l]; this.esk[i] = this.esk[l]
        ea[i] = ea[l]; eb[i] = eb[l]; ec[i] = ec[l]; ed[i] = ed[l]; eg[i] = eg[l]; edx[i] = edx[l]; edy[i] = edy[l]; eid[i] = eid[l]
      }
    }
  }

  // ---- Levelling, choices and chests ----------------------------------------------------------------------------------
  levelUp() {
    this.xp -= this.need
    this.level++
    this.need = this.needFor(this.level)
    this.levelFlash = 0.6
    this.choices = this.genChoices()
    this.state = 'levelup'
    this.burst(this.px, this.py, 20, PC.GOLD, 200, 0.6, 2.6)
    this.emit(EV.LEVEL)
  }

  /** What could be offered now: upgrades of what you carry, plus new things while there is room. */
  upgradePool() {
    const pool = []
    for (const id of this.wOrder) if (this.wl[id] < MAX_W) pool.push({ k: 'w', id, lv: this.wl[id], isNew: false, w: 1 })
    for (const id of this.pOrder) if (this.pl[id] < MAX_P) pool.push({ k: 'p', id, lv: this.pl[id], isNew: false, w: 0.9 })
    if (this.wOrder.length < SLOTS_W) {
      for (const id of this.pool) if (this.wl[id] === undefined && WEAPONS[id]) pool.push({ k: 'w', id, lv: 0, isNew: true, w: this.level < 8 ? 1.3 : 0.9 })
    }
    if (this.pOrder.length < SLOTS_P) {
      for (const id of PASSIVE_IDS) if (this.pl[id] === undefined) {
        pool.push({ k: 'p', id, lv: 0, isNew: true, w: 0.8 })
      }
    }
    return pool
  }

  genChoices() {
    const pool = this.upgradePool()
    const out = []
    while (out.length < 3 && pool.length) {
      let total = 0
      for (const p of pool) total += p.w
      let r = Math.random() * total, k = 0
      for (; k < pool.length - 1; k++) { r -= pool[k].w; if (r < 0) break }
      out.push(pool[k])
      pool.splice(k, 1)
    }
    while (out.length < 3) out.push(out.length === 0 ? { k: 'heal', id: 'heal', lv: 0, isNew: false } : { k: 'heal', id: 'heal2', lv: 0, isNew: false })
    return out
  }

  applyChoice(c) {
    if (c.k === 'w') {
      if (this.wl[c.id] === undefined) this.addWeapon(c.id); else this.wl[c.id]++
    } else if (c.k === 'r') {
      if (!this.rl[c.id]) this.rOrder.push(c.id)
      this.rl[c.id] = (this.rl[c.id] || 0) + 1
    } else if (c.k === 'p') {
      if (this.pl[c.id] === undefined) this.addPassive(c.id); else this.pl[c.id]++
      if (c.id === 'vitality') this.php += 20
    } else this.php = Math.min(this.pmax, this.php + this.pmax * 0.4)
    this.recalc()
    this.php = Math.min(this.pmax, this.php)
  }

  pick(index) {
    const relic = this.state === 'relic'
    if (this.state !== 'levelup' && !relic) return false
    const c = this.choices[index]
    if (!c) return false
    this.applyChoice(c)
    if (!relic) this.php = Math.min(this.pmax, this.php + this.pmax * 0.08)
    this.choices = []
    this.state = 'play'
    return true
  }

  reroll() {
    if ((this.state !== 'levelup' && this.state !== 'relic') || this.rerolls <= 0) return false
    this.rerolls--
    this.choices = this.state === 'relic' ? this.rollRelics(this.chestKind) : this.genChoices()
    return true
  }

  skip() {
    if (this.state !== 'levelup') return false
    this.php = Math.min(this.pmax, this.php + this.pmax * 0.25)
    this.choices = []
    this.state = 'play'
    return true
  }

  /** A reliquary: choose one of three relics. A boss's holds better ones. */
  openChest(kind) {
    this.chestKind = kind
    this.choices = this.rollRelics(kind)
    this.state = 'relic'
    this.burst(this.px, this.py, 24, PC.GOLD, 220, 0.7, 3)
    this.emit(EV.CHEST)
  }
}

export { WEAPON_IDS, PASSIVES }
