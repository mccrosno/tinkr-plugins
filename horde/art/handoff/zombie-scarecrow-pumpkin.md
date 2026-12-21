# Handoff: Horde Zombie, Horde Scarecrow, Horde Pumpkin

All three characters exist in Pixel Studio with kit "Hallow's End". Nothing is exported or saved to disk.
Rules from the kit: outline #0d0810 on the outside only, light from the top left, face RIGHT, animation "idle" with exactly 2 frames.
Workflow that works: paint the whole sprite in one `rows` block (step "silhouette"), look at "compare", fix with step "fix", then run `outline` last.
To redraw a frame that already has its outline: `replace a .`, edit, then run `outline` again. Otherwise the outline doubles.

## Horde Zombie
- Canvas: 32x36
- Animation "idle": frame 1 exists and is drawn. Frame 2 exists but is only an unchanged copy of frame 1 (made with `studio_frames duplicate`).
- Status: frame 1 is done (outline included). Frame 2 needs its edits.
- What frame 1 shows: hunched figure walking right. Big ragged brown shirt hump on the back, green rot head with sunken dark sockets and orange 2x1 glow eyes, hair tufts, open dark mouth with a mustard tooth patch. Exposed ribs patch on the chest, two arms reaching forward (near arm high, far arm low), dark ragged trousers with bare shins and dark shoes. Feet on rows 33-34.
- Still to do for frame 2 (plan, not started):
  1. In frame 2 run `replace a .` to remove the outline.
  2. Move the upper body up 1px: `move 0 3 32 22 0 -1`.
  3. Erase everything from row 24 down.
  4. Redraw the legs as a passing pose. Stance leg straight under the hip (about x12-17, with a ragged trouser hem near row 29, bare shin, shoe on rows 33-34, x12-19). Swing leg bent and trailing behind (about x3-11), with its shoe lifted 2px (rows 31-32).
  5. Bob the arms: move the near forearm box (x25-31) down 1, and move the far forearm box (x24-31, rows 20-25) up 1.
  6. Run `outline`. Check with `studio_look frames`.
- Weak spots in frame 1:
  - The brown back hump reads a bit like a backpack. More torn edges or a skin rip would help.
  - The head is more upright than hunched forward.
  - The mustard tooth patch (G) looks like a stain.
  - Outline fills the 1px gaps between arms and torso into a black chunk around x20-23, rows 19-21.
  - The wound patch is not drawn; only the ribs are.
- Wished-for kit colours: a dark red for a wound (the Gourd dark #4a1a0a would do), a bone/off-white for teeth and ribs, and a desaturated brown ramp for rags.

## Horde Scarecrow
- Canvas: 28x34
- Animation "idle": nothing drawn. The canvas is empty, with only the default frame 1 present.
- Status: only created, no design work started.
- Plan from the brief: facing right, burlap sack head (Rag light tones) with stitched grin and two Glow orange eye-holes, floppy patched hat (Night/Chitin), straw (Straw ramp) at collar, cuffs and trouser legs, arms spread wide with a bit of wooden pole behind the shoulders, patched tunic. Frame 2 sways the other way with the straw tufts moving.
- Still to do: draw frame 1 fully, add the outline, duplicate to frame 2 and make the sway edits.
- Weak spots / kit wishes: none yet.

## Horde Pumpkin
- Canvas: 24x24
- Animation "idle": nothing drawn. The canvas is empty, with only the default frame 1 present.
- Status: only created, no design work started.
- Plan from the brief: fat ribbed jack-o'-lantern (Gourd) in 3/4 view facing right, curly Vine stem, carved triangular eyes and jagged grin in Glow (brightest pixels, a hint of glow on the rim), little root/vine feet. Frame 2 hops: squashed 1px lower with feet apart and a slightly different glow shade.
- Still to do: draw frame 1 fully, add the outline, duplicate to frame 2 and make the hop edits.
- Weak spots / kit wishes: none yet. A darker orange between Gourd #8a3410 and #d4631a might help the ribs.
