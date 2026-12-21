# Horde props handoff (Soul, Reliquary, Thurible, Sickle)

All four characters exist in Pixel Studio with kit "Hallow's End". Each has only the "idle" animation with ONE frame, and each is only a solid one-colour silhouette (step "silhouette" done, nothing else). No outline, no shading, no frame 2, no stray pixels. Nothing is exported. I have read studio_guide (process silhouette lines color light outlines materials eyes animation) in this session; a new session must read it again before drawing.

Workflow that the tool enforces: silhouette -> studio_look view "compare" -> "face"/"flat" paint with one `rows` block -> `outline` (step "fix") -> look enlarged and at actual size -> studio_frames "duplicate" frame 1 -> edit frame 2 with `frame: 2`. Layers: base only. Put sparkles on their own layer AFTER the outline so they are not outlined.

Key letters used (all from the kit): a outline; F G H I Straw; J K L M N Glow; O P Q R Steel; m n o p Rag; X Y Z 0 Flame.

---

## Horde Soul
- Canvas: 14x18. Animation "idle": frame 1 only.
- Status: only silhouette. Needs shading, outline, frame 2.
- Current silhouette (all Z, drawn with `rows 1 1`): round teardrop head, 10 wide, rows 6..15 of the inner 12x16 area, with a 2px wide S-curved tail going up from the top, bending left then right (tail tip at the top right of the head, around x7-8, y1).
- To do:
  1. Paint (step "face"): 0 hot core as a 3-4 px blob in the upper left of the head (around x3-6, y8-10 on the canvas), Z for the main body, Y on the lower-right rim, X only on the 1-2 very bottom-right pixels. Two tiny dark eyes (1x2 vertical, colour a or X) on the lower half of the head, shifted slightly right (about x5 and x8, y11-12 on the canvas). Tail: Z on the lit left side, Y on the right side.
  2. `outline` (step "fix"), look at actual size on a dark background, check the eyes read.
  3. Duplicate frame 1, then in frame 2 mirror the tail curl (bend right first, then left, tip at the top left) with the same head, so it flickers. Check studio_look view "frames".
- Weak spots to watch: tail may look like a stem or a bomb fuse (the silhouette preview already looked a bit like a bomb/fruit); make the tail thinner and wavier, or longer, if it still does. Keep only Flame colours plus the outline.
- Wished-for colours: none.

## Horde Reliquary
- Canvas: 22x22. Animation "idle": frame 1 only.
- Status: only silhouette. Needs painting, outline, sparkle layer, frame 2.
- Current silhouette (all H gold): finial 2x1 at the top (x10-11, y1), a stepped gable roof (peak 4 wide at y2 widening 1px per row per side to an eave at y9, x2-19), a body x4-17, y10-17 and a plinth x3-18, y18-19 with two 3px feet at y20. NOTE: the body rect was drawn as a rect with the fill flag missing, so the body at y11-16 is currently HOLLOW (only the left x4 and right x17 columns are filled). The paint step must fill the whole body (rows y10-17, x4-17) so the body is solid.
- Planned design (local grid = canvas minus 1 in x and y, i.e. use `rows 1 1`; 20 wide x 20 tall):
  ```
  r0  ........IH..........
  r1  ........IHHG........
  r2  .......IHHHHG.......
  r3  ......IHH0ZHHG......
  r4  .....IHHZ0ZYHHG.....
  r5  ....IHHHZZYYHHHG....
  r6  ...IHHHHHYXHHHHHG...
  r7  ..IHHHHHHHHHHHHHHG..
  r8  .oonnnnnnnnnnnnnnmm.
  r9  ...FFFFFFFFFFFFFF...
  r10 ...IHonHHonHGnmGF...
  r11 ...IHonHoonnGnmGF...
  r12 ...IHonHnnnmGnmGF...
  r13 ...IHonHHonHGnmGF...
  r14 ...IHonHHonHGnmGF...
  r15 ...IHonHHnmHGnmGF...
  r16 ...GGonGGGGGGnmFF...
  r17 ..IHHHHHHHHHHHHHHG..
  r18 ..GGGGGGGGGGGGGFFF..
  r19 ...GGG........FFF...
  ```
  (r17 should be 16 chars: I + 14 H + G; r18 13 G + 3 F; check column counts when pasting, each row is 20 chars.) Meaning: gold gable with a teal gem (Flame Z/0/Y/X diamond) in the gable, dark iron eave band (Rag o/n/m), two vertical iron bands on the body, and a dark iron cross (Rag o/n/m) on the gold panel between them.
- Sparkle: on a separate layer "spark" drawn after the outline, Glow N centre with M arms (a small plus) at the lit top-left (around canvas x4, y3). Frame 1: sparkle top left. Frame 2: sparkle moved (for example to the left of the body around x2, y12, or smaller at the top right) and one lid glint (a lit I/N pixel pair on the left roof slope moved one step down).
- Weak spots to watch: may read as too boxy/symmetrical; break symmetry with a small chip or an off-centre highlight. Check that the cross reads as a cross at actual size (2px wide bars).
- Wished-for colours: a slightly darker gold between F and G for the shadowed bottom-right; otherwise fine.

## Horde Thurible
- Canvas: 18x26. Animation "idle": frame 1 only.
- Status: only silhouette. Needs painting, outline, frame 2.
- Current silhouette (drawn with `rows 1 1`): flame (Z) in rows 0-9 of the inner area, with a main tongue leaning right and a small left tongue; brass bowl (H) rows 10-18 with a wide rim at rows 10-11 (x1-14 inner), tapering down; a foot ring at row 19, then a 4-row chain stub at rows 20-23 (x6-9 inner). Upright, flame up.
- Planned paint: flame in Z with a 0 hot core in the middle and Y on the left/lower edges. Rim: I top row, H second row. Bowl: I/H lit left, H and G mid, G/F shade right. Three openwork holes on the bowl at inner cols 4-5, 7-8, 10-11, rows 12-13 (2x2 each, X top row, X/Y bottom row, teal glow showing through). Chain: Steel Q/R/P/O, an edge-on link at the top row, then a face-on link (QRRP / QOOP / PPPO).
- Frame 2: flame tip flickers (move the tip pixel 1-2 px sideways, change the left tongue height, maybe add a small right tongue).
- Weak spots to watch: the flame silhouette is a bit blocky/staircase; hand-smooth it. Bowl-to-chain join at rows 18-20 looks a bit thin. The sprite should read as a censer, not an ice-cream cone (the silhouette preview leaned that way, so make the rim clearly wider than the bowl and give it a visible dark mouth).
- Wished-for colours: a mid brass between G and H would help; otherwise none.

## Horde Sickle
- Canvas: 24x24. Animation "idle": frame 1 only.
- Status: only silhouette (all Q steel). Needs painting, outline, frame 2.
- Current silhouette (drawn with `rows 0 3`): a crescent blade arcing from the lower left over the top to a tip at the right (x21, y12 canvas), left arm x2-5 running down to y14, then a 3px handle x3-5 leaning right to x4-6, ending y21. Bounding box about x2-21, y3-21, so the rotation centre is roughly the canvas centre.
- Planned paint (canvas coordinates, rows 3.. of the canvas): blade Steel: outer top-left rim R (diagonal line from x9-10 at y3 down to x2 at y10-12), body Q, shaded inner edge of the top bar and lower right outer edge P, on the right arm the inner (left-facing) edge is the bright R cutting edge, tip pixel Q. Ferrule (iron band) at y13-14 x2-5 in Steel Q/P/O. Handle in Rag: p lit left, o middle, n shade right, end cap darker n/m at y21, 1-2 grain pixels.
- Frame 1 glint: 2x2 R cluster on the top bar at x13-14, y4-5. Frame 2: remove it and put a 2x2 R cluster on the right arm at x19-20, y9-10 (glint travels toward the tip).
- Weak spots to watch: the left arm and handle are straight and stiff (vertical), consider curving the handle slightly; the arc steps at the top could be smoothed. The glint must not merge with the R rim.
- Wished-for colours: none; a lighter-than-R steel for the glint would be nice but R works.

---

General note: in the Soul/Thurible/Sickle/Reliquary silhouettes everything is currently a single placeholder colour (Z, H, H, Q), so they will look flat until painted. The `outline` command outlines everything on the layer, so only draw the sparkle (Reliquary) on a separate layer afterwards.
