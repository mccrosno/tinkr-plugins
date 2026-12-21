# Horde Reaper handoff

**Character:** "Horde Reaper" in Pixel Studio, kit "Hallow's End", one layer (`base`), no half-drawn layers.
**Canvas:** 74 x 72 (widened from 64 so the scythe blade fits; resize again if needed).
**Animation frames:** only "idle" frame 1 exists. There is NO frame 2 yet and no duplicate was made.
**Status:** needs shading, hands, scythe, outline, and frame 2. Silhouette and the hood are done.

## What is done
- Solid silhouette (judged OK in a compare look): pointed hood leaning back, 1:2 diagonal shaft (3px wide) from (21..23,69) up to (53..55,5), big curved blade at the top (tip at about 70,20), long ragged wisps trailing left at the bottom (tips near x=3..16, y=52..68).
- Hood painted: lit back edge (Night `d`), a few Chitin purple `v` fold lines, shadow `b` on the lower right, void in `a` (x 22..35, y 17..28), two glowing eyes at y=21..22 (K/L with N/M hot core, mirrored slant so they look angry).
- Robe body is still flat `c`, apart from the hood and a `b` band under the hood (y 29..32).

## Still to do (in this order)
1. Robe shading: lit left edge `d` (2px) down the back, `b` shadow on the right and under the sleeves, a few diagonal fold lines in `b` and a little `v`/`w` Chitin purple, ragged wisps lit on top-left and darker underneath. Break up the big flat `c` areas.
2. Sleeves: draw two wide bell sleeves (upper one ending near x=34, y 30..38; lower one near x=28, y 42..52), cuff lip lighter, inside dark, separated from the torso with a darker line.
3. Hands (Spirit `e f g h`, individual fingers): upper hand about x 35..43, y 30..39, lower hand the same glyph shifted (-6,+12) so it sits on the shaft at about x 29..38, y 42..51. Plan: 4 fingers as short horizontal bars with `e` gaps, thumb on top, back of hand lit `g/h`.
4. Shaft: repaint the 3 columns with Rag: `p` left, `o` middle, `n` right (lines (21,69)-(53,5), (22,69)-(54,5), (23,69)-(55,5)). Draw it before the hands, behind the hood. Left column per row is x = 21 + floor((70-y)/2).
5. Blade: Steel `O P Q R`, bright `R` lit top-left edge, darker `O` on the inner edge, sharp tip, a small collar ring under the blade at about (50..53, 11..13).
6. Close the small hole at about (40,30) between the hood and the shaft.
7. Run a compare look (check the values picture), then add the outline with `outline` (step "fix") on the single layer. Look at it at actual size.
8. Frame 2: `studio_frames duplicate` frame 1, then on frame 2 shift the whole figure 1px up (`shift 0 -1`), droop the hood tip 1px, and redraw the hem wisps with a different wave shape. Check with studio_look "frames".

## Weak spots
- The hood's back edge (x=16..18) is very straight; soften it with a pixel or two of notches.
- Hood tip is only 2px wide at the top (y=4); could be sharper.
- The torso is a large flat mass; the lower sleeve and fold lines are what will give it shape.
- The wisp at (2..9, 44..52) on the left looks a little like a flag; consider a longer, thinner curve.

## Kit colours I wished for
None missing. The Night ramp has only three usable tones above the outline colour, so the robe has little tonal range; Chitin `v/w` is carrying the folds.
