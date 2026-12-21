# Horde Gravedigger - handoff

Canvas: 60x64 (resized from 56x64 so the lantern has room to swing). Kit "Hallow's End".
Animation: "idle" has frame 1 only. Frame 2 does not exist yet (no duplicate made).
Status: needs shading, then outline, then frame 2. The silhouette is approved and the face and base tones are in.

## Layers (bottom to top): base (empty), spade, legs, body
- spade: blade (Steel, flat Q) and shaft (Rag, flat o) at the top-left. Silhouette only, no shading.
- legs: two flat Night (c) leg and boot shapes, no shading. Back leg x8..24, front leg x28..46, y47..62.
- body: hat, face, hump and coat, near arm, chain and lantern box.
  Done on body: hat crown, brim, band with a brass buckle; the face (Rot ramp) with scowl brows, glowing eyes at (35-36,19-20) and (40-41,19-20), nose, hollow cheeks, stubbly jaw; coat lit left/top edge (d), dark front strip right of the seam (b), dark ragged hem band (b).
  Still flat c: the coat middle, the sleeve/arm, the hand, the lantern, the legs, the spade.

## To do, in order
1. Collar: the face is still a square block. Paint a raised coat collar (c, lit d edge) diagonally from about (31,22) to (37,26) so the lower-left jaw is covered and the chin reads. Do this AFTER any flood fills on the torso.
2. Sleeve: repaint the near arm (limb from (36,27) to (41,34), then to (49,33)) as c with a lit d top and b underside, a Rag (o/p) elbow patch near (41,34), and a grey-green Rot hand/fist at x47..50, y32..36 holding the chain. The flood fill turned the sleeve b, so it must be repainted lighter than the b chest.
3. Lantern (box x46..54, y42..51, chain x50 y36..39): this is the warmest, brightest thing. Fill with a Glow core (M/N), L/K rim, Steel/Night frame and cap, small ring on top. Currently flat c, later turned b by the fill, so repaint it fully.
4. Coat details: b fold lines from the hem up (x about 12, 18, 24), two Rag patches (one on the lower back near (11-14,40-44)), 3 Straw buttons (H lit, G shadow, 2x2) along the front seam near x33-34 at y31, 37, 43, ragged hem notches, lit d clusters on the shoulder blade.
5. Legs: trousers c with d lit left edge and b shade; boots Rag (p lit top-left, o body, n right, m sole, a few n mud flecks); Night cuffs.
6. Spade: blade Q body with R lit top-left edge and P/O shade bottom-right, a chipped corner; shaft n/o/p wood.
7. Outline: outline works per layer. Outline spade, legs and body each (use the kit colour #0d0810); then zoom where layers meet and fix any outline run thicker than 1px. Check the actual-size view and the grayscale values.
8. Frame 2: studio_frames duplicate frame 1, then on frame 2 shift the body (and spade) layer up 1px, redraw the legs layer swapped (back leg forward, front leg back), move the lantern 2px left (leave 2px of room, canvas has it) and shift the hem notches. Keep the same outline rules. Check studio_look view "frames" to confirm the loop and the same size/anchor.

## Notes and weak spots
- The tools use "line X1 Y1 X2 Y2 COLOR" (colour last), "rect X Y W H COLOR [fill]", "polygon COLOR x y ...", "limb COLOR WIDTH x y ...".
- Flood fill (fill X Y COLOR) clips to connected same-coloured pixels on the layer and is a handy way to shade inside the silhouette; draw the boundary line first with 4-connected steps (horizontal/vertical segments) so it does not leak.
- Weak spots now: the coat middle is a big flat c area (needs folds and patches), the head is still squarish until the collar is added, the arm and lantern need repainting.
- Kit colours wished for: a mid-dark Straw for the brass buttons' shadow (G works), and a desaturated warm grey for mud. Nothing off-kit has been used.
