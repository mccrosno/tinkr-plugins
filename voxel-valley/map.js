// Voxel Valley: a map of the land around you, seen from above.
import { CS } from './world.js'

const SIZE = 224 // blocks across, one pixel each
// how each kind of place is marked: border, inside, middle dot, and a short name for the pointer
const SITE_STYLE = {
  tower: { edge: '#3a2e2a', fill: '#c9b8a6', dot: '#ffcf5a', label: 'Tower' },
  cottage: { edge: '#5a3a22', fill: '#d8b86a', dot: '#8a5a30', label: 'Cottage' },
  shrine: { edge: '#6a5a3a', fill: '#ece0b8', dot: '#ffcf5a', label: 'Shrine' },
  cairn: { edge: '#4a5260', fill: '#dfe7f0', dot: '#ffcf5a', label: 'Cairn' },
  stilthut: { edge: '#3a4a2a', fill: '#9ab870', dot: '#6a4a2a', label: 'Stilt hut' },
  obelisk: { edge: '#120e14', fill: '#3a3840', dot: '#ff8a3a', label: 'Obelisk' },
  geode: { edge: '#2a1a40', fill: '#b48cf0', dot: '#f0e0ff', label: 'Geode' },
  village: { edge: '#4a3020', fill: '#e8c890', dot: '#c0402a', label: 'Village' },
  forge: { edge: '#200a04', fill: '#ff8a3a', dot: '#ffe08a', label: 'Forge' },
  delving: { edge: '#120c1a', fill: '#5a4a6e', dot: '#ff4a8c', label: 'Delving' },
}

export class MapView {
  constructor(root) {
    this.el = document.createElement('div')
    this.el.className = 'vv-map'
    this.el.hidden = true
    this.canvas = document.createElement('canvas')
    this.canvas.width = this.canvas.height = SIZE
    const legend = document.createElement('div')
    legend.className = 'vv-legend'
    for (const [cls, text] of [['vv-k-you', 'You'], ['vv-k-tower', 'Place to explore'], ['vv-k-critter', 'Creature'], ['vv-k-wisp', 'Shade wisp'], ['vv-k-pet', 'Companion'], ['vv-k-crawler', 'Gloomcrawler'], ['vv-k-lost', 'Your lost things'], ['vv-k-home', 'Your homestead']]) {
      const s = document.createElement('span')
      s.className = cls
      s.textContent = text
      legend.append(s)
    }
    this.el.append(this.canvas, legend)
    root.append(this.el)
    this.img = new ImageData(SIZE, SIZE)
    this.wait = 0
  }

  get open() {
    return !this.el.hidden
  }

  toggle() {
    this.el.hidden = !this.el.hidden
    this.wait = 0
  }

  close() {
    this.el.hidden = true
  }

  /** Redraws a few times a second while open. */
  tick(dt, world, player, creatures, wisps, crawlers, home) {
    if (this.el.hidden) return
    this.wait -= dt
    if (this.wait > 0) return
    this.wait = 0.25
    const px = Math.floor(player.pos[0]), pz = Math.floor(player.pos[2])
    const x0 = px - SIZE / 2, z0 = pz - SIZE / 2
    const d = this.img.data
    d.fill(0)
    for (let i = 3; i < d.length; i += 4) d[i] = 255
    // copy each loaded chunk's picture into place
    const c0x = Math.floor(x0 / CS), c1x = Math.floor((x0 + SIZE - 1) / CS)
    const c0z = Math.floor(z0 / CS), c1z = Math.floor((z0 + SIZE - 1) / CS)
    for (let cz = c0z; cz <= c1z; cz++)
      for (let cx = c0x; cx <= c1x; cx++) {
        const ch = world.getChunk(cx, cz)
        if (!ch?.map) continue
        for (let lz = 0; lz < CS; lz++) {
          const mz = cz * CS + lz - z0
          if (mz < 0 || mz >= SIZE) continue
          for (let lx = 0; lx < CS; lx++) {
            const mx = cx * CS + lx - x0
            if (mx < 0 || mx >= SIZE) continue
            const s = (lz * CS + lx) * 4, t = (mz * SIZE + mx) * 4
            d[t] = ch.map[s]; d[t + 1] = ch.map[s + 1]; d[t + 2] = ch.map[s + 2]
          }
        }
      }
    const g = this.canvas.getContext('2d')
    g.putImageData(this.img, 0, 0)

    // places: drawn where they are, or as an arrow at the edge pointing to the nearest one out of view
    let nearest = null
    for (const site of world.sitesNear(px, pz, 260)) {
      const style = SITE_STYLE[site.kind]
      if (!style) continue
      const dist = Math.hypot(site.x - px, site.z - pz)
      if (site.kind === 'geode' && dist > 40) continue // geodes are hidden underground: only shown close by
      const mx = site.x - x0, mz = site.z - z0
      if (mx >= 4 && mz >= 4 && mx < SIZE - 4 && mz < SIZE - 4) {
        g.fillStyle = style.edge
        g.fillRect(mx - 4, mz - 4, 9, 9)
        g.fillStyle = style.fill
        g.fillRect(mx - 3, mz - 3, 7, 7)
        g.fillStyle = style.dot
        g.fillRect(mx - 1, mz - 1, 3, 3)
      } else if (site.kind !== 'geode' && (!nearest || dist < nearest.dist)) nearest = { site, dist }
    }
    if (nearest) {
      const ang = Math.atan2(nearest.site.z - pz, nearest.site.x - px)
      const r = SIZE / 2 - 10
      const ex = SIZE / 2 + Math.cos(ang) * r, ez = SIZE / 2 + Math.sin(ang) * r
      g.save()
      g.translate(ex, ez)
      g.rotate(ang)
      g.fillStyle = '#ffcf5a'
      g.strokeStyle = '#3a2e2a'
      g.beginPath()
      g.moveTo(7, 0); g.lineTo(-5, -5); g.lineTo(-5, 5); g.closePath()
      g.fill(); g.stroke()
      g.restore()
      g.font = '9px system-ui, sans-serif'
      g.fillStyle = '#fff'
      g.textAlign = 'center'
      const lx = Math.max(30, Math.min(SIZE - 30, ex - Math.cos(ang) * 24)), lz = Math.max(10, Math.min(SIZE - 4, ez - Math.sin(ang) * 16))
      g.fillText(`${SITE_STYLE[nearest.site.kind].label} ${Math.round(nearest.dist)}`, lx, lz)
    }

    // your homestead: a gold house, pinned to the edge of the map when it is further away than that
    if (home) {
      let mx = home.x + 0.5 - x0, mz = home.z + 0.5 - z0
      const edge = mx < 6 || mz < 6 || mx > SIZE - 7 || mz > SIZE - 7
      mx = Math.max(6, Math.min(SIZE - 7, mx)); mz = Math.max(6, Math.min(SIZE - 7, mz))
      g.fillStyle = '#000'
      g.fillRect(mx - 5, mz - 1, 11, 7)
      g.beginPath(); g.moveTo(mx - 6, mz - 1); g.lineTo(mx, mz - 7); g.lineTo(mx + 6, mz - 1); g.fill()
      g.fillStyle = edge ? '#ffe9a0' : '#ffcf5a'
      g.fillRect(mx - 4, mz, 9, 5)
      g.beginPath(); g.moveTo(mx - 5, mz); g.lineTo(mx, mz - 5); g.lineTo(mx + 5, mz); g.fill()
    }
    // creatures
    for (const c of creatures.list) {
      const mx = c.pos[0] - x0, mz = c.pos[2] - z0
      if (mx < 0 || mz < 0 || mx >= SIZE || mz >= SIZE) continue
      g.fillStyle = '#ff9ad5'
      g.fillRect(mx - 1, mz - 1, 3, 3)
    }
    // shade wisps, as dark rings
    for (const w of wisps?.list || []) {
      const mx = w.pos[0] - x0, mz = w.pos[2] - z0
      if (mx < 0 || mz < 0 || mx >= SIZE || mz >= SIZE) continue
      g.fillStyle = '#b27bff'
      g.fillRect(mx - 2, mz - 2, 5, 5)
      g.fillStyle = '#1a0d2e'
      g.fillRect(mx - 1, mz - 1, 3, 3)
    }

    // gloomcrawlers close by, as pink sparks
    for (const c of crawlers?.list || []) {
      const mx = c.pos[0] - x0, mz = c.pos[2] - z0
      if (mx < 0 || mz < 0 || mx >= SIZE || mz >= SIZE) continue
      g.fillStyle = '#ff4a8c'
      g.fillRect(mx - 1, mz - 1, 3, 3)
    }
    // where you fainted: a red cross over your lost things
    if (this.mark) {
      const mx = this.mark[0] - x0, mz = this.mark[2] - z0
      if (mx >= 0 && mz >= 0 && mx < SIZE && mz < SIZE) {
        g.strokeStyle = '#000'
        g.lineWidth = 4
        g.beginPath(); g.moveTo(mx - 5, mz - 5); g.lineTo(mx + 5, mz + 5); g.moveTo(mx + 5, mz - 5); g.lineTo(mx - 5, mz + 5); g.stroke()
        g.strokeStyle = '#ff4a4a'
        g.lineWidth = 2
        g.stroke()
      }
    }
    // your companion, ringed in gold
    const pet = creatures.pet
    if (pet) {
      const mx = pet.pos[0] - x0, mz = pet.pos[2] - z0
      if (mx >= 0 && mz >= 0 && mx < SIZE && mz < SIZE) {
        g.fillStyle = '#ffcf5a'
        g.fillRect(mx - 3, mz - 3, 7, 7)
        g.fillStyle = '#ff9ad5'
        g.fillRect(mx - 2, mz - 2, 5, 5)
      }
    }

    // you, pointing the way you face (forward is -z, which is up on the map)
    g.save()
    g.translate(SIZE / 2, SIZE / 2)
    g.rotate(-player.yaw)
    g.fillStyle = '#fff'
    g.strokeStyle = '#000'
    g.lineWidth = 1.5
    g.beginPath()
    g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(0, 2); g.lineTo(-5, 5); g.closePath()
    g.stroke(); g.fill()
    g.restore()
    // north marker
    g.fillStyle = 'rgba(0,0,0,0.5)'
    g.fillRect(SIZE / 2 - 6, 1, 12, 12)
    g.fillStyle = '#fff'
    g.font = 'bold 10px system-ui, sans-serif'
    g.textAlign = 'center'
    g.fillText('N', SIZE / 2, 11)
  }

  dispose() {
    this.el.remove()
  }
}
