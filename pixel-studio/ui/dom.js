// Shared pieces: elements, icons and icon buttons.

const ICONS = {
  plus: 'M12 5v14M5 12h14',
  lineup: 'M3 6h5v12H3zM10 6h4v12h-4zM16 6h5v12h-5z',
  compare: 'M12 3v18M4 6h5v12H4zM15 6h5v12h-5z',
  kit: 'M12 3a9 9 0 100 18c2 0 1-3 3-3h3a3 3 0 003-3c0-6-4-12-9-12zM7.5 11h.01M10 7.5h.01M15 7.5h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  tile: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  pencil: 'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3',
  eraser: 'M8 20l-5-5L14 4l6 6-10 10zM8 20h12M9 9l6 6',
  fill: 'M5 11l7-7 7 7-7 7zM5 11h14M20 16v3',
  line: 'M5 19L19 5',
  mirror: 'M12 3v18M8 7l-4 5 4 5zM16 7l4 5-4 5z',
  pin: 'M12 21s7-6 7-11a7 7 0 00-14 0c0 5 7 11 7 11zM12 10h.01',
  undo: 'M9 7L4 12l5 5M4 12h10a5 5 0 015 5',
  redo: 'M15 7l5 5-5 5M20 12H10a5 5 0 00-5 5',
  grid: 'M4 4h16v16H4zM4 12h16M12 4v16',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9h.01',
  warn: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  trash: 'M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  onion: 'M9 5a7 7 0 100 14 7 7 0 000-14zM15 5a7 7 0 010 14',
  back: 'M15 5l-7 7 7 7',
  outline: 'M5 5h14v14H5z',
  x: 'M6 6l12 12M18 6L6 18',
  open: 'M3 18V6h6l2 2h8v3M3 18l3-7h15l-3 7z',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  hand: 'M8 13V6a1.5 1.5 0 013 0v5M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6a1.5 1.5 0 013 0v7M17 9.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-1.5a6 6 0 01-4.7-2.3L4.5 14.5a1.6 1.6 0 012.4-2L8 14',
  zoomIn: 'M5 10a5 5 0 1010 0 5 5 0 00-10 0zM15 15l5 5M10 8v4M8 10h4',
  zoomOut: 'M5 10a5 5 0 1010 0 5 5 0 00-10 0zM15 15l5 5M8 10h4',
  fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  rename: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  lessons: 'M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0012 3z',
}

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue
    if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value)
    else if (key === 'class') node.className = value
    else if (key in node && typeof value !== 'string') node[key] = value
    else node.setAttribute(key, value)
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false))
  return node
}

export function icon(name, size = 16) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const attrs = { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }
  for (const [key, value] of Object.entries(attrs)) svg.setAttribute(key, value)
  const path = document.createElementNS(svg.namespaceURI, 'path')
  path.setAttribute('d', ICONS[name])
  svg.append(path)
  return svg
}

export function button(name, title, onClick, { pressed, disabled, className = '' } = {}) {
  return el(
    'button',
    { type: 'button', class: `tk-icon-button ${className}`, title, 'aria-label': title, 'aria-pressed': pressed === undefined ? undefined : String(pressed), disabled: disabled || undefined, onClick },
    icon(name),
  )
}
