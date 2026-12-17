// Lot Map: a live map of what Claude is doing. An original take for Tinkr on the idea of
// the "lot-map" mod for Claude Code by Aleksei Volodin (https://github.com/alexeyw/lot-map).
//
// The data comes from Claude Code's session transcript, read by read.mjs through Node.

import { emptyModel, apply, foldRows, shortModel } from './model.js'
import { readConfig, nodes, nodeName, route, addNode, removeNode } from './stations.js'
import { createMap } from './map.js'
import { createReplay, paceFor, SPEEDS } from './replay.js'
import { describe } from './details.js'
import { CSS } from './style.js'

const BUSY_MS = 800
/** "You" stays lit this long after the last keystroke. */
const TYPING_MS = 900
const IDLE_MS = 5000
/** Events older than this are history: counted, not animated. */
const FRESH_MS = 8000
const MARKS = { running: '●', done: '·', error: '✕', switch: '◆' }

/** How long a call took, for the feed's last column. */
function took(row) {
  if (row.state === 'running') return 'running'
  if (row.ms === undefined) return '—'
  if (row.ms < 1000) return `${row.ms} ms`
  if (row.ms < 60000) return `${(row.ms / 1000).toFixed(1)} s`
  return `${Math.floor(row.ms / 60000)} m ${Math.round((row.ms % 60000) / 1000)} s`
}

/** @param {import('../tinkr-api').TinkrApi} api */
export function activate(api) {
  api.styles.add(CSS)

  let model = emptyModel()
  let cursor = { file: null, offset: -1 }
  let config = readConfig(api.settings.get('stations'))
  let view = null // { map, render, onScreen, startReplay, stopReplay }
  /** A replay asked for before the panel was built. */
  let wanted = null
  let timer = 0
  let reading = false
  let again = false
  let problem = ''
  let unloaded = false

  const busy = () => api.app.activity().kind !== 'idle' || model.subagents > 0
  const contextWindow = (shown) => {
    const chosen = Number(api.settings.get('contextWindow')) || 0
    if (chosen > 0) return chosen
    return /haiku-4/.test(shown.model) ? 200_000 : 1_000_000
  }

  /** Run read.mjs and give back what it printed. */
  async function runReader(request) {
    const script = `${api.plugin.dir.replace(/[\\/]+$/, '')}/read.mjs`
    const result = await api.programs.run('node', [script], { input: JSON.stringify(request), timeoutMs: 30000 })
    if (result.code !== 0) throw new Error(result.stderr.trim().split('\n').pop() || `node exited with ${result.code}`)
    if (result.truncated) throw new Error('The session is too long to read at once')
    return JSON.parse(result.stdout)
  }

  const pinned = () => String(api.settings.get('session') ?? '').trim()

  /** Open the panel and play a session from its start: the one on the map, or `session`. */
  function replaySession(session = '') {
    api.layout.show('lot-map.panel')
    if (view) view.startReplay(session)
    else wanted = session
  }

  async function read() {
    if (unloaded || !view?.onScreen()) return
    if (reading) {
      again = true
      return
    }
    reading = true
    clearTimeout(timer)
    try {
      const from = cursor
      const data = await runReader({ ...from, session: pinned() })
      // Asked to start over while this was reading: what it found no longer fits.
      if (cursor !== from) again = true
      else if (!data.ok) {
        problem = data.reason
      } else {
        problem = ''
        if (data.fresh) model = emptyModel()
        cursor = { file: data.file, offset: data.offset }
        const effects = []
        for (const event of data.events) {
          const fx = apply(model, route(config, event))
          if (Date.now() - event.t < FRESH_MS) effects.push(...fx)
        }
        model.subagents = data.subagents
        // During a replay the live session is still followed, just not drawn.
        if (!view?.replaying()) {
          view?.map.update()
          // A burst of calls leaves one after another rather than all in one blur.
          for (const fx of effects.slice(-12)) view?.map.effect(fx)
          view?.render()
        }
      }
    } catch (error) {
      const message = String(error?.message ?? error)
      if (message !== problem) api.log.error(message)
      problem = message
      view?.render()
    }
    reading = false
    if (again) {
      again = false
      read()
    } else schedule()
  }

  function schedule() {
    clearTimeout(timer)
    timer = 0
    if (unloaded || !view?.onScreen()) return
    timer = setTimeout(read, busy() && !problem ? BUSY_MS : IDLE_MS)
  }

  api.panels.register({
    id: 'panel',
    title: 'Lot Map',
    location: 'right',
    icon: 'M12 9a3 3 0 100 6 3 3 0 000-6M12 9V4M14.6 13.5l4.4 2.5M9.4 13.5L5 16M12 4h.01M19 16h.01M5 16h.01',
    mount(el, ctx) {
      const root = document.createElement('div')
      root.className = 'lot-map'
      root.innerHTML = `
        <div class="lot-map-layout">
          <div class="lot-map-head">
            <span class="lot-map-dot"></span><span class="lot-map-now"></span>
            <span class="lot-map-start"></span>
          </div>
          <div class="lot-map-player" hidden>
            <span class="lot-map-play"></span>
            <input class="lot-map-seek" type="range" min="0" step="1" aria-label="Position in the session">
            <span class="lot-map-speed"></span>
            <button class="tk-button lot-map-live" title="Back to what is happening now">Live</button>
          </div>
          <div class="lot-map-body">
            <div class="lot-map-card lot-map-picture"></div>
            <div class="lot-map-card lot-map-feed">
              <div class="lot-map-title">Activity</div>
              <div class="lot-map-rows"></div>
            </div>
          </div>
        </div>`
      el.append(root)
      const now = root.querySelector('.lot-map-now')
      // After a reload Tinkr can report a panel that's on screen as not visible, so look too.
      const onScreen = () => ctx.visible || root.checkVisibility({ visibilityProperty: true })
      const dot = root.querySelector('.lot-map-dot')
      const rows = root.querySelector('.lot-map-rows')

      const player = root.querySelector('.lot-map-player')
      const PLAY = 'M7 5l12 7-12 7z'
      const PAUSE = 'M8 5v14M16 5v14'
      const startButton = api.components.create('tk-icon-button', { icon: 'rewind', label: 'Replay this session', onClick: () => startReplay('') })
      startButton.el.classList.add('lot-map-start')
      root.querySelector('.lot-map-start').replaceWith(startButton.el)
      const playButton = api.components.create('tk-icon-button', {
        icon: PLAY,
        label: 'Play',
        onClick: () => {
          if (playing) {
            pause()
            render()
          } else play()
        },
      })
      root.querySelector('.lot-map-play').replaceWith(playButton.el)
      const seek = root.querySelector('.lot-map-seek')
      // The replay's speeds, one choice of a few.
      const speedButton = api.components.create('tk-segmented', {
        options: SPEEDS.map((s) => ({ value: String(s), label: `${s}×` })),
        value: String(SPEEDS[0]),
        size: 's',
        label: 'Playback speed',
        onChange: (value) => {
          speed = Number(value)
          render()
          advance()
        },
      })
      speedButton.el.classList.add('lot-map-speed')
      root.querySelector('.lot-map-speed').replaceWith(speedButton.el)
      let replay = null // createReplay(), while one is on
      let playing = false
      let speed = SPEEDS[0]
      let next = 0 // the timer for the next step
      let asked = 0 // counts requests, so a late one is dropped
      let endedAt = 0 // when the replay reached its end, else 0
      const shownModel = () => replay?.model ?? model

      const map = createMap(root.querySelector('.lot-map-picture'), {
        nodes: () => nodes(config),
        fadeSpokes: () => api.settings.get('fadeSpokes') !== false,
        pace: () => (replay && playing ? paceFor(speed) : 1),
        now: () => (replay ? replay.time + (endedAt ? Date.now() - endedAt : 0) : Date.now()),
        model: shownModel,
        coreName: () => String(api.settings.get('coreName') || 'CLAUDE').slice(0, 10),
        contextWindow: () => contextWindow(shownModel()),
        modelName: () => (shownModel().model ? shortModel(shownModel().model) : ''),
        busy: () => (replay ? playing : api.app.activity().kind !== 'idle'),
        youAt: () => (api.settings.get('layout') === 'you-bottom' ? 'bottom' : 'top'),
        still: () => api.settings.get('motion') === 'reduced' || api.app.reducedMotion(),
        visible: onScreen,
        describe: (id) =>
          describe(id, {
            model: shownModel(),
            config,
            now: replay ? replay.time + (endedAt ? Date.now() - endedAt : 0) : Date.now(),
            contextWindow: contextWindow(shownModel()),
            coreName: String(api.settings.get('coreName') || 'CLAUDE').slice(0, 10),
          }),
      })

      const span = (className, text) => {
        const s = document.createElement('span')
        s.className = className
        s.textContent = text
        return s
      }

      function render() {
        const model = shownModel()
        const calls = [...model.running.values()]
        const activity = api.app.activity()
        let doing = 'Idle'
        if (replay) {
          const call = calls.at(-1)
          const clock = new Date(replay.time).toLocaleTimeString()
          doing = `Replay ${clock}${call ? ` · ${nodeName(config, call.station)}: ${call.label}` : replay.done ? ' · end' : ''}`
        } else if (problem) doing = problem
        else if (activity.kind === 'waiting') doing = 'Waiting for you'
        else if (calls.length) {
          const call = calls.at(-1)
          doing = `${nodeName(config, call.station)}: ${call.label}${calls.length > 1 ? ` and ${calls.length - 1} more` : ''}`
        } else if (model.subagents) doing = `${model.subagents} subagent${model.subagents > 1 ? 's' : ''} working`
        else if (activity.kind === 'thinking') doing = 'Model: thinking'
        else if (activity.kind === 'replying') doing = 'Model: replying'
        else if (activity.kind === 'tool') doing = `Running ${String(activity.tool ?? 'a tool').replace(/^mcp__(.+?)__/, '$1: ')}`
        now.textContent = doing
        now.title = doing
        dot.dataset.kind = replay ? (playing ? 'replaying' : 'idle') : activity.kind

        player.hidden = !replay
        if (replay) {
          playButton.update({ icon: playing ? PAUSE : PLAY, label: playing ? 'Pause' : 'Play' })
          seek.max = String(replay.length)
          seek.value = String(replay.index)
          speedButton.update({ value: String(speed) })
        }

        rows.replaceChildren(
          ...foldRows(model.rows).map((row) => {
            const line = document.createElement('div')
            line.className = 'lot-map-row'
            line.dataset.state = row.state
            const label = row.more ? `${row.label}  +${row.more}` : row.label
            const what = span('lot-map-what', label)
            what.title = `${label}
${new Date(row.t).toLocaleTimeString()}`
            line.append(span('lot-map-mark', MARKS[row.state]), span('lot-map-where', nodeName(config, row.station)), what, span('lot-map-time', took(row)))
            return line
          }),
        )
      }

      function pause() {
        playing = false
        clearTimeout(next)
      }

      /** Wait out the gap to the next event, apply it, and go again. */
      function advance() {
        clearTimeout(next)
        if (!replay || !playing) return
        next = setTimeout(() => {
          const effects = replay.step()
          map.update()
          for (const fx of effects) map.effect(fx)
          if (replay.done) {
            playing = false
            endedAt = Date.now()
          }
          render()
          advance()
        }, replay.delay(speed))
      }

      function play() {
        if (!replay) return
        if (replay.done) jump(0)
        playing = true
        render()
        advance()
      }

      function jump(index) {
        replay.seek(index)
        endedAt = replay.done ? Date.now() : 0
        map.rebuild()
        render()
      }

      async function startReplay(session) {
        const request = ++asked
        if (session && !/^[\w-]+$/.test(session)) {
          api.notifications.warn(`"${session}" isn't a session id`)
          return
        }
        try {
          const data = await runReader({ file: cursor.file, offset: -1, session: session || pinned(), all: true })
          if (request !== asked) return
          if (!data.ok) throw new Error(data.reason)
          if (!data.events.length) throw new Error('This session has nothing to replay yet')
          pause()
          replay = createReplay(data.events.map((e) => route(config, e)))
          // Start with the first event already on the map.
          jump(1)
          play()
        } catch (error) {
          api.notifications.warn(`Lot Map couldn't replay: ${error?.message ?? error}`)
        }
      }

      function stopReplay() {
        asked++
        if (!replay) return
        pause()
        replay = null
        map.rebuild()
        render()
        read()
      }

      root.querySelector('.lot-map-live').addEventListener('click', stopReplay)
      seek.addEventListener('input', () => {
        jump(Number(seek.value))
        advance()
      })

      view = { map, render, onScreen, startReplay, stopReplay, replaying: () => !!replay }
      render()
      if (wanted !== null) {
        startReplay(wanted)
        wanted = null
      }

      const shown = ctx.onDidChangeVisibility((visible) => {
        if (visible) {
          map.rebuild()
          read()
        } else {
          clearTimeout(timer)
          timer = 0
          pause()
          render()
        }
      })
      // Keeps the clock hands, the fading route and the ring flashes moving.
      const tick = setInterval(() => {
        if (!onScreen()) return
        map.update()
        if (!timer && !reading) read()
      }, 1000)
      read()

      return () => {
        clearInterval(tick)
        clearTimeout(timer)
        pause()
        asked++
        shown.dispose()
        map.dispose()
        root.remove()
        view = null
      }
    },
  })

  // Light "You" while the user types. Only the fact of a keystroke is used, never the text,
  // and nothing is counted or connected: that happens when the message is sent.
  let typingTimer = 0
  const typed = () => {
    view?.map.typing(true)
    clearTimeout(typingTimer)
    typingTimer = setTimeout(() => view?.map.typing(false), TYPING_MS)
  }
  api.ui.watch('chat.input', (el) => {
    el.addEventListener('input', typed)
    return () => el.removeEventListener('input', typed)
  })

  api.app.onDidChangeActivity(() => {
    view?.render()
    read()
  })
  // The last lines of a reply are written a moment after it ends.
  api.app.onDidFinishTurn(() => setTimeout(read, 400))

  // Claude can add and remove nodes. `registerTool` is missing before Tinkr 0.7.
  if (typeof api.agent?.registerTool === 'function') {
    const change = async (result) => {
      if (result.ok) await api.settings.set('stations', result.config)
      return { ok: result.ok, message: result.message }
    }
    api.agent.registerTool({
      name: 'add_node',
      description:
        'Add a node to the Lot Map panel, or bring back a built-in one that was removed. Use it when the user asks for a new node or station on the map.',
      input: {
        name: { type: 'string', description: 'The node\'s label, at most 12 characters' },
        matches: {
          type: 'array',
          items: 'string',
          optional: true,
          description: 'Words that send a tool call to this node when its tool name or label contains one, e.g. ["git"]',
        },
      },
      run: ({ name, matches }) => change(addNode(config, name, matches)),
    })
    api.agent.registerTool({
      name: 'remove_node',
      description: 'Remove a node from the Lot Map panel. A built-in one is hidden and can be added back by name.',
      input: { name: { type: 'string', description: 'The node\'s label' } },
      run: ({ name }) => change(removeNode(config, name)),
    })
  }

  api.settings.onDidChange((key) => {
    // Nodes changed: sort the session's calls into them afresh.
    if (key === 'stations') config = readConfig(api.settings.get('stations'))
    if (key === 'session' || key === 'stations') {
      view?.stopReplay()
      cursor = { file: null, offset: -1 }
      model = emptyModel()
    }
    view?.map.rebuild()
    read()
  })

  api.commands.register({
    id: 'open',
    title: 'Lot Map: show or hide',
    keybinding: 'Ctrl+Alt+M',
    run: () => api.layout.toggle('lot-map.panel'),
  })

  api.commands.register({
    id: 'replay',
    title: 'Lot Map: replay this session',
    run: () => replaySession(),
  })

  api.slashCommands.register({
    name: 'lot-replay',
    description: 'Replay a session on the Lot Map',
    argumentHint: '[session id]',
    run(args) {
      replaySession(args.trim())
    },
  })

  stop = () => {
    unloaded = true
    clearTimeout(timer)
    clearTimeout(typingTimer)
  }
}

let stop = () => {}

export function deactivate() {
  stop()
}
