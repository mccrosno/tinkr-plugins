// Chat Gallery: a panel listing every picture and HTML preview Claude showed in the chat,
// and every picture the user sent, with a full-size viewer for each.
//
// Tinkr's plugin API can't read the conversation, so this watches the chat's elements as
// they appear (chat.artifact figures and images inside user messages) and keeps its own
// copy of each one. Images are copied into blobs the plugin owns, so they survive Tinkr
// closing the chat or revoking its own URLs.

/** Blob URLs this plugin made for its copies of pictures, freed when it unloads. */
const ownedUrls = new Set()

export function deactivate() {
  for (const url of ownedUrls) URL.revokeObjectURL(url)
  ownedUrls.clear()
}

/** @param {import('../tinkr-api').TinkrApi} api */
export function activate(api) {
  /**
   * @typedef {{ id: number, kind: 'image' | 'html', from: 'claude' | 'user', title: string,
   *   src?: string, html?: string, htmlSrc?: string, sandbox?: string, at: number,
   *   fingerprint: string, source: WeakRef<HTMLElement> | null }} Item
   */
  /** @type {Item[]} */
  const items = []
  const fingerprints = new Set()
  const listeners = new Set()
  let nextId = 1
  let unseen = 0
  let panelVisible = false

  const changed = () => listeners.forEach((fn) => fn())

  api.styles.add(CSS)

  // ---------------------------------------------------------------------------
  // Collecting
  // ---------------------------------------------------------------------------

  /** A short, cheap fingerprint so the same picture seen twice (re-render, scroll) is kept once. */
  function fingerprintOf(text) {
    let h = 2166136261
    const step = Math.max(1, Math.floor(text.length / 4096))
    for (let i = 0; i < text.length; i += step) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
    return `${text.length}:${(h >>> 0).toString(36)}`
  }

  /** Copy an image into a blob URL the plugin owns. showImage only takes data: or blob: URLs. */
  async function ownImage(img) {
    const src = img.currentSrc || img.src
    if (!src) return null
    if (src.startsWith('data:')) return src
    try {
      const res = await fetch(src)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      ownedUrls.add(url)
      return url
    } catch (err) {
      // Fall back to drawing it on a canvas, which works for same-origin pictures.
      try {
        if (!img.complete) await img.decode()
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        canvas.getContext('2d').drawImage(img, 0, 0)
        return canvas.toDataURL('image/png')
      } catch {
        api.log.warn(`Couldn't copy a picture from the chat: ${err?.message ?? err}`)
        return null
      }
    }
  }

  function add(item) {
    if (fingerprints.has(item.fingerprint)) return false
    fingerprints.add(item.fingerprint)
    items.push({ ...item, id: nextId++, at: Date.now() })
    if (!panelVisible) unseen++
    changed()
    return true
  }

  const seenElements = new WeakSet()

  async function collectImage(img, from, title, sourceEl) {
    if (seenElements.has(img)) return
    seenElements.add(img)
    // Skip icons and tiny decorations.
    if (img.complete && img.naturalWidth && img.naturalWidth < 24 && img.naturalHeight < 24) return
    const raw = img.currentSrc || img.src
    if (!raw) {
      seenElements.delete(img) // try again when it gets a source
      return
    }
    const fingerprint = `img:${fingerprintOf(raw)}`
    if (fingerprints.has(fingerprint)) return
    const src = await ownImage(img)
    if (!src) return
    if (!add({ kind: 'image', from, title: title || (from === 'user' ? 'Your image' : 'Image'), src, fingerprint, source: new WeakRef(sourceEl) })) {
      if (src.startsWith('blob:')) {
        URL.revokeObjectURL(src)
        ownedUrls.delete(src)
      }
    }
  }

  function collectFrame(frame, title, sourceEl) {
    if (seenElements.has(frame)) return
    const html = frame.getAttribute('srcdoc')
    const htmlSrc = frame.getAttribute('src')
    if (!html && !htmlSrc) return // not filled in yet; the observer will see it
    seenElements.add(frame)
    add({
      kind: 'html',
      from: 'claude',
      title: title || 'HTML preview',
      html: html ?? undefined,
      htmlSrc: html ? undefined : htmlSrc,
      sandbox: frame.getAttribute('sandbox') ?? 'allow-scripts',
      fingerprint: `html:${fingerprintOf(html ?? htmlSrc)}`,
      source: new WeakRef(sourceEl),
    })
  }

  /** Scan an element now and whenever its contents change, until it goes away. */
  function scanWhileAlive(el, scan) {
    scan()
    const observer = new MutationObserver(() => scan())
    observer.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'srcdoc'] })
    const onLoad = (e) => e.target instanceof HTMLImageElement && scan()
    el.addEventListener('load', onLoad, true)
    return () => {
      observer.disconnect()
      el.removeEventListener('load', onLoad, true)
    }
  }

  // Pictures and pages Claude showed (screenshots, image files, HTML previews).
  api.ui.watch('chat.artifact', (fig) =>
    scanWhileAlive(fig, () => {
      const title = fig.querySelector('figcaption span')?.textContent?.trim() ?? ''
      for (const img of fig.querySelectorAll('img')) collectImage(img, 'claude', title, fig)
      for (const frame of fig.querySelectorAll('iframe')) collectFrame(frame, title, fig)
    }),
  )

  // Pictures the user sent or pasted.
  api.ui.watch({ part: 'chat.message', role: 'user' }, (msg) =>
    scanWhileAlive(msg, () => {
      for (const img of msg.querySelectorAll('img')) collectImage(img, 'user', img.alt || img.title || '', msg)
    }),
  )

  // ---------------------------------------------------------------------------
  // Viewing
  // ---------------------------------------------------------------------------

  function open(item) {
    const note = item.from === 'user' ? 'Sent by you' : 'Shown by Claude'
    if (item.kind === 'image') {
      api.ui.showImage({ src: item.src, title: item.title, note })
      return
    }
    api.ui.showViewer({
      title: item.title,
      note,
      size: 'fill',
      mount(el) {
        const frame = makeFrame(item, 'chat-gallery-full')
        el.append(frame)
        return () => frame.remove()
      },
    })
  }

  function makeFrame(item, className) {
    const frame = document.createElement('iframe')
    frame.className = className
    // Same sandbox the chat used: scripts may run, but no access to Tinkr or the network.
    frame.setAttribute('sandbox', item.sandbox || 'allow-scripts')
    if (item.html != null) frame.srcdoc = item.html
    else if (item.htmlSrc) frame.src = item.htmlSrc
    return frame
  }

  /** Scroll the chat to where the item was, if that message is still on the page. */
  function reveal(item) {
    const el = item.source?.deref()
    if (el && el.isConnected) {
      el.scrollIntoView({ behavior: api.app.reducedMotion() ? 'auto' : 'smooth', block: 'center' })
      el.animate?.([{ outline: '2px solid var(--tk-accent)' }, { outline: '2px solid transparent' }], { duration: 1200 })
    } else {
      api.notifications.info("That item's message isn't open in the chat any more.")
    }
  }

  function remove(item) {
    const i = items.indexOf(item)
    if (i < 0) return
    items.splice(i, 1)
    // Keep the fingerprint so it isn't collected again from the same chat.
    if (item.src?.startsWith('blob:')) {
      URL.revokeObjectURL(item.src)
      ownedUrls.delete(item.src)
    }
    changed()
  }

  function clearAll() {
    for (const item of [...items]) remove(item)
  }

  // ---------------------------------------------------------------------------
  // The panel
  // ---------------------------------------------------------------------------

  api.panels.register({
    id: 'panel',
    title: 'Chat Gallery',
    location: 'right',
    icon: 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9.5a1.5 1.5 0 1 0 0-.01',
    badge: () => unseen > 0,
    mount(el, ctx) {
      let filter = api.settings.get('filter', 'all')

      const root = div('chat-gallery')
      const bar = div('chat-gallery-bar')
      const tabs = div('chat-gallery-tabs')
      const count = div('chat-gallery-count')
      const clear = document.createElement('button')
      clear.className = 'tk-button small'
      clear.textContent = 'Clear'
      clear.title = 'Remove everything from the gallery (the chat is not changed)'
      clear.addEventListener('click', clearAll)
      bar.append(tabs, count, clear)

      const grid = div('chat-gallery-grid')
      const empty = div('chat-gallery-empty')
      root.append(bar, grid, empty)
      el.append(root)

      const filters = [
        ['all', 'All'],
        ['claude', 'From Claude'],
        ['user', 'From me'],
      ]
      const tabButtons = filters.map(([value, label]) => {
        const b = document.createElement('button')
        b.className = 'chat-gallery-tab'
        b.textContent = label
        b.addEventListener('click', () => {
          filter = value
          api.settings.set('filter', value)
          render()
        })
        tabs.append(b)
        return [value, b]
      })

      // Thumbnails are rebuilt only for items that are new, so HTML previews don't reload.
      /** @type {Map<number, HTMLElement>} */
      const tiles = new Map()

      function tileFor(item) {
        let tile = tiles.get(item.id)
        if (tile) return tile
        tile = document.createElement('div')
        tile.className = 'chat-gallery-tile'
        tile.dataset.from = item.from

        const thumb = document.createElement('button')
        thumb.className = 'chat-gallery-thumb'
        thumb.title = `Open ${item.title}`
        thumb.addEventListener('click', () => open(item))
        if (item.kind === 'image') {
          const img = document.createElement('img')
          img.src = item.src
          img.alt = item.title
          img.loading = 'lazy'
          thumb.append(img)
        } else {
          const frame = makeFrame(item, 'chat-gallery-mini')
          frame.tabIndex = -1
          frame.setAttribute('aria-hidden', 'true')
          frame.loading = 'lazy'
          thumb.append(frame)
        }

        const caption = div('chat-gallery-caption')
        const tag = document.createElement('span')
        tag.className = 'chat-gallery-tag'
        tag.textContent = item.from === 'user' ? 'You' : item.kind === 'html' ? 'HTML' : 'Claude'
        const name = document.createElement('span')
        name.className = 'chat-gallery-name'
        name.textContent = item.title
        name.title = `${item.title}\n${new Date(item.at).toLocaleTimeString()}`
        const locate = iconButton('Show in chat', 'M12 5v14M5 12l7 7 7-7', () => reveal(item))
        const del = iconButton('Remove from gallery', 'M6 6l12 12M18 6L6 18', () => remove(item))
        caption.append(tag, name, locate, del)

        tile.append(thumb, caption)
        tiles.set(item.id, tile)
        return tile
      }

      function render() {
        for (const [value, b] of tabButtons) b.classList.toggle('active', value === filter)
        const shown = items.filter((i) => filter === 'all' || i.from === filter).reverse() // newest first
        const keep = new Set(items.map((i) => i.id))
        for (const [id, tile] of tiles) if (!keep.has(id)) (tile.remove(), tiles.delete(id))
        grid.replaceChildren(...shown.map(tileFor))
        count.textContent = `${shown.length} item${shown.length === 1 ? '' : 's'}`
        clear.disabled = items.length === 0
        empty.hidden = shown.length > 0
        empty.textContent =
          items.length === 0
            ? 'Pictures and pages Claude shows in the chat, and pictures you send, will appear here.'
            : 'Nothing here for this filter.'
      }

      const onVisible = () => {
        panelVisible = ctx.visible
        if (ctx.visible) unseen = 0
      }
      onVisible()
      listeners.add(render)
      const sub = ctx.onDidChangeVisibility(onVisible)
      render()

      return () => {
        listeners.delete(render)
        sub.dispose()
        panelVisible = false
        root.remove()
      }
    },
  })

  api.commands.register({
    id: 'toggle',
    title: 'Chat Gallery: show or hide',
    keybinding: 'Ctrl+Alt+G',
    run: () => api.layout.toggle('chat-gallery.panel'),
  })

  api.commands.register({
    id: 'openLatest',
    title: 'Chat Gallery: open the latest item',
    run: () => {
      const last = items[items.length - 1]
      if (last) open(last)
      else api.notifications.info('Nothing in the gallery yet.')
    },
  })

  function div(className) {
    const d = document.createElement('div')
    d.className = className
    return d
  }

  function iconButton(title, path, onClick) {
    const b = document.createElement('button')
    b.className = 'tk-icon-button chat-gallery-icon'
    b.title = title
    b.setAttribute('aria-label', title)
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 24 24')
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    p.setAttribute('d', path)
    svg.append(p)
    b.append(svg)
    b.addEventListener('click', (e) => {
      e.stopPropagation()
      onClick()
    })
    return b
  }
}

const CSS = `
.chat-gallery { flex: 1; min-height: 0; display: flex; flex-direction: column; container-type: size; color: var(--tk-text); }
.chat-gallery-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; padding: 8px; border-bottom: 1px solid var(--tk-border); }
.chat-gallery-tabs { display: flex; flex-wrap: wrap; gap: 2px; padding: 2px; border-radius: 6px; background: var(--tk-surface-2); }
.chat-gallery-tab { border: 0; background: transparent; color: var(--tk-text-muted); font: inherit; font-size: 12px; padding: 2px 8px; border-radius: 4px; cursor: pointer; white-space: nowrap; }
.chat-gallery-tab:hover { color: var(--tk-text); }
.chat-gallery-tab.active { background: var(--tk-surface); color: var(--tk-text); box-shadow: 0 0 0 1px var(--tk-border); }
.chat-gallery-count { flex: 1; min-width: 0; font-size: 12px; opacity: 0.7; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.chat-gallery-grid { flex: 1; min-width: 0; min-height: 0; overflow: auto; display: grid; align-content: start; gap: 8px; padding: 8px;
  grid-template-columns: repeat(auto-fill, minmax(min(150px, 100%), 1fr)); }
.chat-gallery-empty { padding: 16px; font-size: 13px; opacity: 0.7; text-align: center; overflow-wrap: anywhere; }
.chat-gallery-empty[hidden] { display: none; }
.chat-gallery-tile { min-width: 0; display: flex; flex-direction: column; border: 1px solid var(--tk-border); border-radius: 6px; overflow: hidden; background: var(--tk-surface); }
.chat-gallery-tile[data-from="user"] { border-color: color-mix(in srgb, var(--tk-accent) 45%, var(--tk-border)); }
.chat-gallery-thumb { position: relative; display: block; width: 100%; aspect-ratio: 16 / 10; padding: 0; border: 0; background: var(--tk-surface-2); cursor: zoom-in; overflow: hidden; }
.chat-gallery-thumb:focus-visible { outline: 2px solid var(--tk-accent); outline-offset: -2px; }
.chat-gallery-thumb img { width: 100%; height: 100%; object-fit: contain; display: block; }
/* A page drawn at 4x the size and scaled down, so it reads like a thumbnail. Clicks go to the button. */
.chat-gallery-mini { position: absolute; left: 0; top: 0; width: 400%; height: 400%; border: 0; transform: scale(0.25); transform-origin: 0 0; pointer-events: none; background: white; }
.chat-gallery-caption { display: flex; align-items: center; gap: 4px; padding: 3px 4px 3px 6px; border-top: 1px solid var(--tk-border); font-size: 12px; min-width: 0; }
.chat-gallery-tag { flex: none; font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; padding: 0 5px; border-radius: 3px; background: var(--tk-surface-2); opacity: 0.85; }
.chat-gallery-tile[data-from="user"] .chat-gallery-tag { background: var(--tk-accent); color: var(--tk-on-accent); opacity: 1; }
.chat-gallery-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chat-gallery-icon { flex: none; width: 20px; height: 20px; padding: 2px; }
.chat-gallery-icon svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.chat-gallery-full { width: 100%; height: 100%; border: 0; background: white; }
@container (max-width: 220px) {
  .chat-gallery-icon { display: none; }
  .chat-gallery-tile:hover .chat-gallery-icon, .chat-gallery-tile:focus-within .chat-gallery-icon { display: inline-flex; }
}
/* Wide and short, along the bottom: one scrolling row instead of a grid. */
@container (min-width: 480px) and (max-height: 260px) {
  .chat-gallery-grid { grid-auto-flow: column; grid-template-columns: none; grid-auto-columns: minmax(140px, 180px); overflow-x: auto; overflow-y: hidden; }
  .chat-gallery-thumb { aspect-ratio: auto; height: 100%; min-height: 50px; }
  .chat-gallery-tile { min-height: 0; }
}
`
