# Flight Deck

A telemetry panel for [Tinkr](https://github.com/mccrosno/tinkr-plugins) that shows what your current Claude session is doing: how full the context window is, where tokens are going, how well the cache is working, what it is costing, which tools and subagents are running, and how much of your subscription's limits you have used.

## What it shows

- **Telemetry strip.** A one-line readout above the message box with the live activity, context usage, plan usage, estimated cost, output tokens, tool calls and agents. Click it to open the full deck.
- **Plan usage.** Your plan's session and weekly limits and usage credits, plus usage measured across every Claude Code session on this machine, broken down by model.
- **Context per request.** A chart of context size across recent requests, with warning and danger thresholds.
- **Token mix.** Cache reads, cache writes, uncached input and output.
- **Tool calls.** Which tools were used and how often.
- **Agents.** Subagents that are running, finished, or have gone quiet (and may have stopped).
- **Activity.** A timeline of thinking, replying, running tools and waiting for you.
- **Recent turns.** A receipt for each of the latest turns.

It also adds a title bar button, three commands (show or hide the deck, refresh session data, show or hide the strip) and a "Flight Deck cockpit" layout preset.

## How it works

There are three data sources:

- **Live:** Tinkr's own activity events drive the status light, the activity timeline and turn timing.
- **Measured:** `telemetry.mjs` reads Claude Code's session transcripts from `~/.claude/projects/<project>/<session>.jsonl` and prints a JSON summary. This is read only. It never writes anything.
- **Subscription:** plan limits come from Tinkr (it asks for the `usage` permission). `usage.mjs` reads every Claude Code transcript from the past week to measure usage across sessions. It is also read only.

The cost shown is an estimate of what the usage would cost at API prices. If you are on a subscription plan, you can hide it with the "Show estimated cost" setting.

## Requirements

- Tinkr 0.5.0 or newer.
- Node.js on your `PATH`. The plugin runs `node` to read the transcripts (it asks for the `run:node` permission).
- Claude Code session transcripts in `~/.claude/projects`.

## Install

Copy the `flight-deck` folder into your Tinkr plugins folder (`~/.config/tinkr/plugins`). The folder name must stay `flight-deck`. Tinkr will ask you to approve the plugin the first time it sees it.

## Settings

Everything is under Settings > Plugin settings. The main ones:

| Setting | What it does |
|---|---|
| Telemetry strip / contents | Turn the strip on or off, and pick the full or compact version. |
| Show ... card | Show or hide each card in the deck. |
| Show subscription usage | Show or hide the Plan usage card and the Plan limit tile. |
| Refresh subscription usage every (seconds) | How often plan limits and cross-session usage are re-read (default 120). |
| Chart colors | Follow the theme, or use a colorblind-safe palette. Individual colors can be overridden with any CSS color. |
| Refresh every (seconds) | How often session data is re-read (default 20). It also refreshes after every reply, and every 5 seconds while a subagent runs. |
| Pin to a session id | Follow one specific session instead of the most recently active one. Useful if you also run Claude Code in a terminal. |
| Context window (tokens) | `0` uses your auto-compact window from Claude Code's settings (`modelSettings.<model>.autoCompactWindow`, or a top-level `autoCompactWindow`) if you set one below the model's window, else the model's window. Set it to measure against your own budget. |
| Context warning / danger (%) | Thresholds for the meter. Danger also puts a dot on the panel icon. |
| Agents: quiet after (seconds) | How long an unfinished agent can go without writing before it is shown as quiet. |
| Count subagents' tool calls | Include subagent tool calls in the Tool calls card. |
| Animate status lights | Turn off pulsing lights. Always still when your system asks for reduced motion. |

## Files

| File | Purpose |
|---|---|
| `plugin.json` | Manifest: name, permissions, settings and what the plugin contributes. |
| `index.js` | The plugin itself: panel, strip, commands, layout and refresh logic. |
| `data.js` | Turns the transcript summary into numbers: cost, context percentage, formatting helpers. |
| `style.js` | The plugin's CSS. |
| `telemetry.mjs` | Node script that reads and summarizes the session transcript. |
| `usage.mjs` | Node script that totals usage across all of this machine's transcripts. |
