# Claw'd

A little pet for Tinkr. Claw'd lives on top of the message box and changes outfit and behavior with what you and Claude are doing.

## What Claw'd does

- **Dresses for the job:** different outfits for thinking, replying, reading, searching, editing, running commands, browsing, running subagents, waiting for you, and for how a reply ended.
- **Keeps you company:** wanders around, watches your mouse, listens while you type, and falls asleep when it's quiet.
- **Gets about:** stands on whatever is drawn on screen (and on the counter and fridge in Pixel Kitchen), goes between panes through doors, climbs by ladder, grappling hook, beanstalk, balloon, jetpack or trampoline, and floats down by parachute, umbrella or a bunch of balloons.
- **Feels big falls:** coming down too far without a parachute, Claw'd goes splat instead of bouncing, twitches a few times, pops back up and brushes themselves off.
- **Has pastimes:** in quiet moments, juggles, dances, reads, plays with a yo-yo, fishes off the end of a ledge and skateboards. Two Claw'ds that meet high-five or have a chat.
- **Can be played with:** click to pet, drag to carry, fling to throw. Dividers between panes are walls unless you're moving fast enough.
- **Brings friends:** set how many Claw'ds there are. Every one can do everything the first can. The fling button in the title bar throws them all.
- **Has secrets:** there are easter eggs for Tinkr's panels, and for other plugins' panels and themes. Where another plugin's panel or theme has fewer hand-made ones than you asked for, Claude designs the rest. Some eggs take two: when two idle Claw'ds are on the same ledge in the right panel, they walk up to each other and play it together (set the number of Claw'ds to 2 or more).

Type `/clawd` (or run **Claw'd: show wardrobe**) to see the outfits, the climbing gear, the pastimes and the ways down, all animated; `/clawd tricks` starts at the gear. The viewer's **Easter eggs** tab (`/clawd eggs`) lists the easter eggs by panel, three for each of Tinkr's built-in panels (picked per visit), plus whatever is saved with your other plugins: ones that have played are shown as discovered, and the rest stay hidden until you click them. The command palette also has **Claw'd: visit another pane**, **Claw'd: climb something**, **Claw'd: fling everyone** and **Claw'd: pet**.

## Settings

Under Settings > Plugin settings you can change the size, the number of Claw'ds, the fling button, walking speed, when Claw'd falls asleep, where they may climb and with what gear, the pastimes, whether big falls hurt and how far is too far, whether they visit other panes, how fast you must move to get them through a divider, the easter eggs and how many outfits Claude designs for each panel or theme (3 by default), and click-to-pet.

## Requirements

No other plugins are needed. Eggs for another plugin's panels or theme are saved in that plugin's own folder (`<plugin>/.tinkr/clawd/`), not here, so deleting the plugin deletes them. Keep `.tinkr/` out of version control. In a designed outfit, anything drawn below Claw'd's feet (a skateboard, a hoverboard) lifts Claw'd to stand on it, so it doesn't sink into the ground. Reading and designing them needs the "egg" background task to be allowed.

| Feature | Needs |
|---|---|
| The pet itself | Tinkr 0.4.0 or later |
| Holding your mouse pointer at pane dividers while you drag | Tinkr 0.6.0, the "pointer" permission, and Windows |
| Asking Claude to send Claw'd to a panel, fling everyone, or put on a named easter egg for a while | Tinkr 0.7.0 and the "agent:tools" permission |

Without the last two, the rest works as usual. If your computer asks for reduced motion, Claw'd holds still or moves gently.

## Files

| File | What's in it |
|---|---|
| `index.js` | Behavior: what Claw'd is doing and where, and the extra Claw'ds |
| `world.js` | Physics and movement rules, with nothing Tinkr-specific |
| `art.js` | Claw'd, the outfits, doors, ladders and portals, all drawn in code |
| `gear.js` | Climbing gear: ladder, grappling hook, beanstalk, balloon, jetpack, trampoline |
| `pastimes.js` | Pastimes (juggling, fishing, high fives...) and what Claw'd floats down on |
| `handEggs.js` | Loads hand-made eggs saved with other plugins (the file format is at the top) |
| `madeEggs.js` | Easter egg outfits Claude designs for other plugins' panels and themes |
| `scenery.js` | Ledges in panels that draw on a canvas, such as Pixel Kitchen |
| `eggs.js` | The easter eggs for Tinkr's own panels (spoilers) |

## Adding to Claw'd

**A new way to climb** (a pogo stick, a rocket...): add an entry to `GEAR` in `gear.js`. It says how long getting ready takes (`raise`, and `lift` to hold Claw'd off the floor meanwhile), how fast and along what `path` Claw'd goes up, how far to the side it can reach (`angle`) and how high (`maxHeight`), how long putting it away takes (`fade`), the pose, and how to draw it each frame. Add its name as an option of the "Climbing gear" setting in `plugin.json`. Every climb can then use it, and it shows up in the wardrobe; nothing in `index.js` changes.

**A new pastime:** add an entry to `PASTIMES` in `pastimes.js`: how long it lasts, where it's done (anywhere, the end of a ledge, riding along one, or with another Claw'd), the arm pose, a bounce, and its props. It shows up in the wardrobe too.

**Things to stand on in a canvas panel:** add an entry to `SCENERY` in `scenery.js` under the panel's id. It returns the tops of things in window pixels. The other plugin isn't changed, but if it changes how it draws, the entry has to follow.

**A new outfit for a tool or a moment:** add it to `MOODS` and to the outfits in `art.js`, and pick it in `moodForTool` or `currentMood` in `index.js`.

Claw'd is the Claude Code mascot; this is an unofficial fan-made pet.
