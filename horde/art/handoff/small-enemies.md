# Small enemies handoff (Horde Bat, Horde Rats, Horde Spider)

All three characters exist in Pixel Studio with the kit "Hallow's End". Nothing was exported or saved to disk, and git was not used. I did not touch any other character. Each one has the default animation "idle" with ONE frame so far. None has the required second frame yet, and none has an outline.

Before drawing, remember: studio_draw is refused until studio_guide has been read (topics: process silhouette lines color light outlines materials eyes animation). Each draw needs a step name, and a studio_look "compare" is needed before moving to a later step. Do not call studio_kit.

## Horde Bat

- Canvas: 28x20
- Animation "idle": frame 1 exists (silhouette only). Frame 2 does not exist yet.
- Status: only silhouette (flat tones, no details, no outline)

What is on frame 1 now (one layer, "base"). The picture is a rough hand-placed shape, not finished art:
- Near wing: membrane tone `c`, upper left, raised up and back, with a wrist claw at about (9..10, 1) and three spiky points on its left edge (tips near (1,5), (2,10) and (4,15)).
- Far wing: darker tone `b`, a fin between the near wing and the ears (about x14..18, y1..9).
- Body and head: tone `s`, head at the right (x19..26, y8..13), snout at x26, two ears (near ear x20..22 up to y3, far ear in `r` at x24..25 up to y4).
- Feet: tone `r` at x14..18, y15..17.
- Two fangs: tone `h`, at (22,14) and (24,14). This was a single row in the first draft. They are meant to be 1x2 (add (22,15) and (24,15)).

Weak spots / still to do, in order:
1. The silhouette is still fairly blobby. The notches between the wing points are too shallow, so the wing reads as a spiky mass. Deepen the notches (left edge around x7 at y6..7 and around x6..9 at y11..13) and make the points thinner. The far wing is a plain block, so it needs a couple of points or a notch. Consider a clearer gap between the head/ears and the far wing. If it stays weak, redo the wings with `clear` and new shapes rather than moving pixels.
2. Paint step "face": add wing bones. Use `f` for the lit top edge, wrist and claw, and `d` for the arm along the right edge of the near wing plus two finger lines (one down to the tip near (2,10), one down to the tip near (4,15)). Shade the lower-right membrane near the body in `b`. Put a short `c` bone stroke on the far wing.
3. Face: eye 2x1 at (22,10)=`L` and (23,10)=`M` (Glow ramp, the brightest pixels), a dark brow of `r` above it at about (22..24, 9), nose `q` at (26,10..11), a dark mouth line of `q` at (22..24, 13). Fur shading: `t` lit on the top-left of head, shoulder and ears, `s` mid, `r` and `q` at the bottom right and under the belly.
4. Run `outline` (step "fix"), then check at actual size and at the values view.
5. Frame 2: `studio_frames duplicate` frame 1, then on frame 2 swing the wings DOWN (wrist near (10,15), fingers fanning down and back, far wing also down), keep body, head and ears where they are (or lower by 1px), and re-run `outline` after redrawing the wings. Check with studio_look "frames".

Kit colours I wished for: a pinkish inner-ear tone and a lighter fur highlight. The Fur ramp tops out at `t` (#78566a), which is close to the wing bones in `f`. I will use `r`/`s` for the inner ear.

## Horde Rats

- Canvas: 26x18
- Animation "idle": frame 1 exists but is EMPTY. Frame 2 does not exist.
- Status: only silhouette. Not even that: the canvas is blank, no design work was started.

Plan, not yet drawn: three rats scurrying right, staggered (front one lowest and furthest right, the others behind it, one above and one below). Fur ramp `q r s t`, tails in Spirit tones (`f`/`g`), tiny red eyes in Glow (`K`/`J`), pointed snouts, round ears. Each rat is about 9..10 px long. Draw each with a hunched back, rump higher than the head, and a thin curved tail. Frame 2 shifts legs and tails.

Kit colours I wished for: none known yet.

## Horde Spider

- Canvas: 28x22
- Animation "idle": frame 1 exists but is EMPTY. Frame 2 does not exist.
- Status: only silhouette. Not even that: the canvas is blank, no design work was started.

Plan, not yet drawn: 3/4 side view facing right. Fat abdomen on the left in the Chitin ramp (`u v w x`) with a glowing hourglass or marking in Glow (`K`/`L`/`M`), smaller head on the right with a cluster of glowing eyes (Glow) and two pale fangs (`g`/`h`), eight jointed legs with sharp angled knees (not straight lines), four on the near side and four darker ones on the far side. Frame 2: alternate the legs like a walk (legs 1,3 vs 2,4).

Kit colours I wished for: none known yet.

## General notes for whoever continues

- Hand-writing the whole sprite with a `rows X Y ... end` block worked much better than the `polygon` command. Polygon fills merged the wing, body and head into one blob.
- Order that works: silhouette (flat tones with rows), compare look, face and details, outline (step "fix"), actual-size look, then duplicate frame 1 and edit frame 2.
