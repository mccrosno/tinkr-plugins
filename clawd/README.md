# Claw'd

A little pet for Tinkr. Claw'd lives on top of the message box and changes outfit and behavior with what you and Claude are doing.

## What Claw'd does

- **Dresses for the job:** different outfits for thinking, replying, reading, searching, editing, running commands, browsing, running subagents, waiting for you, and for how a reply ended.
- **Keeps you company:** wanders around, watches your mouse, listens while you type, and falls asleep when it's quiet.
- **Gets about:** stands on whatever is drawn on screen, goes between panes through doors and up ladders, and parachutes down.
- **Can be played with:** click to pet, drag to carry, fling to throw. Dividers between panes are walls unless you're moving fast enough.
- **Has secrets:** there are easter eggs for some panels and themes.

Type `/clawd` to see the main outfits. The command palette also has **Claw'd: visit another pane**, **Claw'd: climb something** and **Claw'd: pet**.

## Settings

Under Settings > Plugin settings you can change the size and walking speed, when Claw'd falls asleep, where they may climb, whether they visit other panes, how fast you must move to get them through a divider, the easter eggs and click-to-pet.

## Requirements

No other plugins are needed. Some easter eggs react to other plugins' panels or themes, and simply never appear if you don't have them.

| Feature | Needs |
|---|---|
| The pet itself | Tinkr 0.4.0 or later |
| Holding your mouse pointer at pane dividers while you drag | Tinkr 0.6.0, the "pointer" permission, and Windows |
| Asking Claude to send Claw'd to a panel | Tinkr 0.7.0 and the "agent:tools" permission |

Without the last two, the rest works as usual. If your computer asks for reduced motion, Claw'd holds still or moves gently.

## Files

| File | What's in it |
|---|---|
| `index.js` | Behavior: what Claw'd is doing and where |
| `world.js` | Physics and movement rules, with nothing Tinkr-specific |
| `art.js` | Claw'd, the outfits, doors, ladders and portals, all drawn in code |
| `eggs.js` | The easter eggs (spoilers) |

Claw'd is the Claude Code mascot; this is an unofficial fan-made pet.
