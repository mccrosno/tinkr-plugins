# Horde heroes: handoff

All three characters use the kit "Hallow's End" (not changed). Nothing was exported or saved to files. Everything lives in Pixel Studio only.
Workflow that works: studio_new, silhouette with `rows` (one solid letter), `studio_look compare`, then paint the whole sprite in one `rows` block (step "face"), then `outline` (step "fix").
Warnings learned the hard way:
- `outline` also outlines any outline that is already on the layer, so it thickens to 2px. Before re-running it on a frame, first run `replace a .` to wipe the old outline, redraw the changed part, then run `outline`.
- `replace X Y` changes EVERY X pixel on the layer. Use `pixel` commands for small edits.
- `studio_frames undo` reverts one whole draw call.

## Horde Ember
- Canvas: 22x28.
- Animation "idle": frame 1 and frame 2 both exist.
- Status: done (both frames drawn and outlined, clean).
- What it is: teal teardrop flame (Flame ramp, hot 0 core in the lower middle), tip swept back to the upper left, two Moon eyes (W over V, 1x2 each) on the right side facing right, ember wisps as arms (small one in front on the right, a short trailing one at the left), and a pale lavender (Spirit) melted-wax stub with two feet at the bottom.
- Frame 2: only the flame tip changes (frame 1 has a long low lick swept left, frame 2 has a shorter, more upright tip hooking left). The body is identical, so the flicker is subtle.
- Weak spots / still to do, if time:
  1. Body is a fairly plain egg shape; the arm wisps are small stubs.
  2. The wax feet are not very readable at actual size (look at `studio_look frame` and consider a clearer two-leg shape or a wax drip).
  3. Frame 2 could also be 1px taller or shorter in the body, as originally asked; only the tip differs now.
  4. In frame 1 the tip underside (row 4, x5-7) is the darker tone X; check it at actual size.
- Wished-for kit colours: none strictly. A pale cyan-white (between Flame 0 and Moon W) would help the eyes stand out from the core.

## Horde Sexton
- Canvas: 24x30.
- Animation: only the default frame 1 exists (empty canvas). No "idle" frame 2 yet.
- Status: NOT STARTED (blank canvas, nothing drawn).
- To do, in order:
  1. Silhouette with `rows` (single colour): hooded cloak leaning right, spade over the shoulder behind (diagonal shaft up to the upper left), lantern in the front hand held out to the right, boots under the hem. Run `compare`.
  2. Paint: Moon S/T/U cloak with lit V top-left edge, pale face void with two Moon W eyes (2x1), Steel blade and Rag shaft for the spade, lantern with Moon V/W core as the brightest thing, boots Night/Rag.
  3. `outline`, check at actual size.
  4. `studio_frames duplicate`, then edit frame 2 with `frame: 2` (walking step, hem swings, lantern moves 1-2px). Remember `replace a .` before re-running `outline`.
- Kit colours wished: a lantern-glow cool pale blue brighter than Moon W would be nice; Moon W is probably enough.

## Horde Wisp
- Canvas: 24x30.
- Animation: only the default frame 1 exists (empty canvas). No "idle" frame 2 yet.
- Status: NOT STARTED (blank canvas, nothing drawn).
- To do, in order:
  1. Silhouette: round bright head/orb at the right, comet tail of 3-4 wavy ribbon strands curling back to the left, two stubby arm wisps. Must be rounder and lighter than Horde Ghost (it has a tail, not a hem). Run `compare`.
  2. Paint with the Wisp ramp (1 dark, 2 mid, 3/4 highlights), small bright eyes (Wisp 4 / Moon W) plus a hint of a smile, lit top-left.
  3. `outline`, check at actual size.
  4. `studio_frames duplicate`, then frame 2: tail strands in a different curve, head 1px lower or higher. Re-outline with `replace a .` first.
- Kit colours wished: a second pale lavender between Wisp 3 and 4 would soften the highlight.
