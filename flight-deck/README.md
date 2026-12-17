# Flight Deck

A telemetry panel for [Tinkr](https://github.com/mccrosno/tinkr-plugins) that shows what the session of the chat on screen is doing, for Claude, Codex, OpenCode and Grok chats: how full the context window is, where tokens are going, how well the cache is working, what it is costing, which tools and subagents are running, and how much of your subscription's limits you have used.

## The agents

| | Claude | Codex | OpenCode | Grok | Gemini |
|---|---|---|---|---|---|
| Context, tokens, cache hits | yes | yes | yes | yes | no |
| Context chart, request count | yes | yes | yes | no: usage is per turn | no |
| Tool calls | yes | yes | yes | yes | no |
| Estimated cost | yes | no | no | no | no |
| Subagents | yes | not read | not read | not read | no |
| Usage measured across this machine | yes | no | no | no | no |
| Activity and turn receipts | yes | yes | yes | yes | yes |

Plan limits show for whatever each agent reports to Tinkr. Cost is Claude only because the deck knows no other prices.

| Agent | Reader | Where it reads |
|---|---|---|
| Codex | `codex.mjs` | `~/.codex/sessions` |
| OpenCode | `opencode.mjs` (needs Node 22.13 or newer) | `~/.local/share/opencode/opencode.db` |
| Grok | `grok.mjs` | `~/.grok/sessions` |

The percentage of the context window shows only when the agent's files say how big it is.

## What it shows

- **Always in view:** what the agent is doing, how full the context is (with a small chart per request), your plan limits and usage credits, and cost, output, cache hits and tool calls.
- **Sections that open and close:** Activity (a timeline of the last 10 minutes by default), Agents, Tokens, Tools, Turns and This machine (usage across every Claude Code session, by model). The panel remembers which are open.
- **Agents** are a tree like the chat list, each under the chat that started it. Click one to open the Tasks panel. Chat titles come from Claude's session log, so a chat the plugin hasn't read shows as, say, "Claude chat".
- **Usage tab:** your 5-hour and weekly limits, cost, output, cache hits, tool calls and running agents, in a tab on the message box. The notch on each ring marks how much of the window has gone by. While messages are queued it stands on its own.

Turns and activity are saved in the plugin's data folder, so a reload keeps them. It also adds a title bar button, three commands and a "Flight Deck cockpit" layout preset.

## How it works

There are three data sources:

- **Live:** Tinkr's own activity events drive the status light, the activity timeline and turn timing.
- **Measured:** `telemetry.mjs` reads Claude Code's session transcripts from `~/.claude/projects/<project>/<session>.jsonl` and prints a JSON summary. This is read only. It never writes anything.
- **Subscription:** plan limits come from Tinkr (it asks for the `usage` permission). `usage.mjs` reads every Claude Code transcript from the past week to measure usage across sessions. It is also read only.

What the cost figure means depends on your plan:

- **Enterprise:** the figure is what the chat on screen billed to your monthly credits. The deck notes the credits meter when it first sees a chat, and the chat's cost is its share of how far the meter has moved since. The meter is account-wide, so when other chats ran at the same time, the movement is split between all of them by what each one's tokens cost at API prices (`billing.mjs` measures that from the transcripts). A chat that ran alone gets the whole movement. The shares add up to what the meter moved, and the tooltip says when a figure is a share. If the meter moved much more than this machine's chats explain, the tooltip says something else on the account is in the split. Baselines are saved, so restarting Tinkr keeps them. The meter shows whole cents and is read about once a minute. If the credits can't be read, the deck shows the estimate at API prices marked with `~`. Per-turn, per-agent and per-model dollar amounts in the panel are still estimates at API prices.
- **Pro, Max and Team (plans with a 5-hour limit):** nothing is charged per token, so no dollar amount is shown.
- **An API key, or a plan the deck doesn't recognize:** the estimate at API prices.

The "Show cost" setting turns all of it off.

## Requirements

- Tinkr 2.2.0 or newer.
- Node.js on your `PATH`. The plugin runs `node` to read the transcripts (it asks for the `run:node` permission).
- Claude Code session transcripts in `~/.claude/projects`.

## Install

Copy the `flight-deck` folder into your Tinkr plugins folder (`~/.config/tinkr/plugins`). The folder name must stay `flight-deck`. Tinkr will ask you to approve the plugin the first time it sees it.

## Settings

Under Settings > Plugin settings:

| Setting | What it does |
|---|---|
| Usage tab on the message box | Turn the tab on or off. |
| Activity timeline length (minutes) | How far back the timeline goes (default 10, at most 60). |
| Show cost | Turns every dollar figure off. Which figure shows depends on your plan (see above). |
| Refresh every (seconds) | How often session data is re-read (default 20). It also refreshes after every reply, and every 5 seconds while a subagent runs. |
| Context window (tokens) | `0` uses your auto-compact window (Tinkr's **Autocompact size**, else Claude Code's `autoCompactWindow` settings) if it is below the model's window, else the model's window. |
| Context warning / danger (%) | Thresholds for the meter. Danger also puts a dot on the panel icon. |
| Count subagents' tool calls | Include them in the Tools section. |

## Files

| File | Purpose |
|---|---|
| `plugin.json` | Manifest: name, permissions, settings and what the plugin contributes. |
| `index.js` | Data, state, saved history, commands and refresh logic. |
| `deck.js` | The panel. |
| `strip.js` | The tab on the message box. |
| `dom.js` | Small DOM helpers and the ring gauge. |
| `data.js` | Turns the transcript summary into numbers: cost, context percentage, formatting helpers. |
| `style.js` | The plugin's CSS. |
| `telemetry.mjs` | Node script that reads and summarizes the session transcript. |
| `usage.mjs` | Node script that totals usage across all of this machine's transcripts. |
| `billing.mjs` | Node script that totals each chat's tokens since a moment, to split the credits movement between chats on Enterprise. |
