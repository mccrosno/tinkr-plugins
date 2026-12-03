# Lot Map

A live map of what Claude is doing, in a Tinkr panel. Open it from the panel list, with
`/lot-map.panel`, or with Ctrl+Alt+M.

It's an original take for Tinkr on the [lot-map](https://github.com/alexeyw/lot-map) mod
for Claude Code by Aleksei Volodin.

## Replaying a session

Press the ↺ button in the panel, run "Lot Map: replay this session" from the command
palette (Ctrl+Shift+P), or type `/lot-replay` in the message box. `/lot-replay <session id>`
replays another session; the ids are the file names in `~/.claude/projects`.

Pause, drag the slider to any point, or change the speed (1×, 2×, 4×, 8×). Long waits are
shortened, so even at 1× it runs faster than the session did. The moving dots and rings
speed up too, up to 3×. **Live** goes back. The
replay pauses while the panel is hidden. Subagent dots in a replay show calls that hadn't
returned yet, so background subagents don't appear for their whole run.

## Panel shapes

Tall panels show the map with the activity feed under it. Square or wider ones fill
the panel with the map, spread to fit; scroll down for the feed. Very wide ones put the feed beside it. Small ones drop the counts,
and tiny ones the labels.

## Reading the map

- **Centre:** the ring around it is how full the context window is. It turns amber at 70%
  and red at 90%.
- **Stations:** You, Model, Memory, Files, Shell, Network, Browser, Agents, Skills, Hooks.
  The number under it is how many times it was used this session.
- **You** glows softly while you type. No line is drawn until you send. (This needs the
  `ui` permission; only the fact that you typed is used, never the text.)
- **Pulses** fly out when a call starts and come back when it ends. Failures are red.
- **Lit station:** something is running there. The arcs around it are clock hands (one turn
  per minute, and one per ten minutes).
- **Red badge:** errors since your last message.
- **Memory:** a solid pulse is memory Claude asked for; a hollow one is memory that was
  added without being asked.
- **Dots circling Agents:** subagents that are running.
- **Lines:** the straight ones go to the centre, the curved ones show that work moved from
  one station to another (a dot runs along it as it happens; no data passes between them).
  The more a line is used, the thicker and more colored it is, and busy ones shimmer while
  Claude works. An unused line holds for 8 seconds, then fades over 12 to 30 seconds
  (longer for much used ones), whether Claude is working or idle. A setting keeps a faint line to every station instead.
- **Wide ring:** the answer is ready.
- **Feed:** what's running now, then recent calls, newest first.

## Finding out about a node

Hover over a node (or the centre) for a short summary. Click it to keep a fuller card open,
with what the node is for, its numbers, the nodes work moves to and from, and its last few
actions. Click the node again, an empty spot, × or press Escape to close it. Tab and Enter
work too. During a replay the card shows that moment.

To tell more about a node, add to `ABOUT` or `EXTRA` in `details.js`.

## Adding and removing nodes

Ask Claude, for example "add a Git node to the Lot Map" or "remove the Browser node". The
plugin offers Claude two tools (this needs the `agent:tools` permission and Tinkr 0.7), and
Tinkr asks you before each use.

- A new node can take **words to match**. A call whose tool name or label contains one goes
  to that node instead of its usual station. Without words, nothing reaches it.
- Removing a built-in station hides it; adding it again by name brings it back.
- The map holds up to 14 nodes. Your changes are remembered.

## Where the data comes from

Plugins can't see tool inputs, so `read.mjs` (run with Node.js) reads Claude Code's session
transcript in `~/.claude/projects`. It only reads. It passes on short names (the last two
parts of a path, a web host, a command's description) and never prompts, replies, file
contents or command lines. Nothing is sent over the network.

Because it reads a file, the map runs up to about a second behind the chat. It checks only
while the panel is on screen.

It follows the Tinkr session written most recently. If you run two chats at once, put one
session's id in the plugin's settings to stay on it.

## Differences from the original

Not included: the terminal picture modes, translations, and custom colors (it
follows the Tinkr theme). Subagents are counted, but their individual tool
calls aren't drawn.
