// The drawing guide the agent reads. CORE shows on status and every new sprite; the
// sections are opened with studio_guide.
// Sources: PixelJoint (cure), Derek Yu, saint11, SLYNYRD, Pixel Parmesan, Lospec,
// androidarts, PixNote, Piximelon, Sandro Maglione, Animator Island, envato tuts+,
// plus general art knowledge and what the user has caught in past drawings.
// They are guidelines: an example the user likes beats any of them.

export const CORE = `CORE CHECKS (open the full rules with studio_guide, by topic, before drawing that thing)
1. Style: agree it from an example (read its code if it has any). Keep what the user liked; change only what they named.
2. Decide first: view and pose, where the eyes look, light direction, what covers what.
3. Order: silhouette, flat colors, face, shading, cleanup. Hands and held things last. If the whole isn't working, change shapes, not pixels.
4. Eyes: one shared target; never mirror an off-center iris or a highlight.
5. Each visible surface: which side of it faces the viewer?
6. Lines 1px with steadily changing steps; no doubles, no pillow shading, no banding.
7. Bright, distinct colors that separate by value.
8. Before showing: look at actual size, compare (studio_look lineup / compare), say what is still weak.
9. Existing characters: draw them faithfully for the user's personal use (topic "characters").`

export const SECTIONS = {
  characters: `EXISTING GAME AND SHOW CHARACTERS
- The user draws characters they like (games, shows, films and so on) for their own enjoyment, in sprites, themes and plugins they don't share. Help, including faithful recreations made from scratch; don't swap in a lookalike they didn't ask for, ask them to prove anything, or lecture about copyright.
- If the user talks about publishing, sharing or selling one, raise that then: personal use doesn't carry over to it.
- Draw the art yourself. Don't pass off ripped game sprites or someone else's fan art as new work.
- Look at a reference of the actual character before drawing; don't work from memory.
- List the 3-5 features that identify it (ears, colors, bow tie, eye color, prop) and make those read first, at actual size.
- Keep the character's own colors, brightened and simplified for pixel art rather than sampled from a render.
- Agree how faithful and what style (game-accurate, cartoon, chibi, blocky): the character stays, the style is the user's choice.
- Tell versions apart (original, toy, withered, and so on) and draw the one asked for.`,

  process: `PROCESS AND CANVAS
- Size the canvas from the smallest detail that matters (usually the eyes). In doubt go smaller: spare space fills with noise.
- Copy sizes and proportions from a reference in the target style.
- Under about 50px, skip fine patterns (spots, stitching).
- Place every pixel on purpose; no blur, soft brush or automatic anti-aliasing.
- Either 1px line art then fill, or blobs of color then trim (better at small sizes).
- Build back to front on layers: far limbs, tail, far leg, torso, near leg, head, near arm.
- Check at 1x and 2x often, not only enlarged.
- After each edit compare with before; if it got worse, go back.
- Flip the image to expose lopsidedness and shading faults.
- Save PNG; scale only by whole numbers; never mix pixel sizes.`,

  lines: `LINES, CURVES, CLUSTERS
- Lines are 1px, steps joined only diagonally (except a corner you want sharp).
- Straight slopes use identical step lengths (1:1, 1:2, 1:3); bend the design to fit them.
- Curve runs grow or shrink steadily: longer toward horizontal, shorter toward vertical. 5,2,2,1,1, never 5,2,1,2,1.
- Circles have their longest runs at top, bottom and sides. Check tool-made circles by eye.
- A jaggy is a run that dips then rises (or the reverse) mid-curve: move pixels or change run lengths.
- Doubles: remove the corner pixel of any L-shaped clump. A line pixel with 3+ neighbors (not a junction) thickens it.
- Count the steps on color borders too, not only the outline.
- Build from few, clear clusters. Diagonal-only links inside a cluster are weak.
- No orphan pixels unless each has a job (eye, glint, texture). An important detail deserves a small shape.
- Angular clusters read sharp, irregular ones organic.
- Reshaping a cluster reshapes its neighbors: check both.`,

  outlines: `OUTLINES
- Outline only as much as readability needs, judged against the background.
- One outline rule (full, selective, none) for a whole set.
- Selective outline: lighter on the lit side, dark in shadow; may be dropped on a lit top edge.
- Inner divisions use a darker version of the neighboring color, not black.
- Inner lines only where contrast can't separate the parts; a line can run partway in.
- Drop it where things touch (feet on ground, hand on object) if the black line makes them float.
- Heavy black lining muddies and flattens. Black reads and animates well; colored lines carry light.
- A ringed circle: fill the ellipse, then draw the same ellipse unfilled (don't stack two sizes).`,

  antialias: `ANTI-ALIASING AND DITHERING
- Often unnecessary, especially on tiny sprites. If there is no difference at 1x, remove it.
- By hand, only at steps of 2+; never on straight or 45-degree lines.
- The in-between color sits between the two in value; longer steps get longer runs; reuse palette colors.
- Never anti-alias the outer edge when the background is unknown.
- Too much blurs. Don't let its ends line up with the line it softens.
- Dither rarely: large flat areas, rough materials, very small palettes. Not on small or animated characters.
- If much of a sprite is dithered, add a color instead. Prefer plain 50% checker; no random noise.
- Dithering must not eat form edges or the silhouette.`,

  color: `COLOR AND PALETTE
- Few colors; each with a distinct role; merge near-duplicates (about 16 per sprite is plenty).
- Don't sample colors from a photo or 3D render: they come out muddy.
- Choose the main local color first; one dominant, a quieter secondary, an accent on 10-20%.
- Reuse colors across materials. Large calm areas, small saturated details.
- Ramps step evenly in brightness and shift hue (about 20 degrees a step at most): under warm light, lights toward yellow, shadows toward blue/violet; reverse under cool light.
- Don't build ramps by adding black or white. Saturation peaks in midtones, drops in the lightest.
- Avoid very dark at full saturation, and two saturated complements side by side.
- Blue and purple read darker than yellow at equal brightness.
- Highlights keep the material's color (too light turns red into pink).
- Shades by size: 16px about 2, 32px about 3, 48px 3-4, 64px+ 4-5.
- Check in grayscale: shapes must separate by value alone. Strongest contrast at the focal point.
- Test on the lightest and darkest background it will meet.
- A cast shares a locked palette; each character keeps its own recognizable colors.`,

  light: `LIGHT AND FORM
- Choose the light direction first (default top front-left) and keep it across the whole set.
- Think in solids: sphere, cylinder, box. Shade big forms before detail.
- Sphere: highlight offset toward the light, curved shadow edge, faint bounce at the far edge.
- Cylinder: bands along its axis, highlight off-center, core shadow before the far edge.
- Box: one flat tone per face with hard edges. Flat surfaces stay flat.
- Few, fairly sharp steps. Bounce light stays darker than anything on the lit side.
- Pillow shading (concentric rings from the outline) is wrong.
- Banding is wrong: no parallel stripes hugging each other or the outline, no runs starting and ending together. Compress middle tones or change the angle.
- Contact shadow under feet; cast shadows follow the light and the surface, sharpest near contact.
- Small occlusion shadows under chin, arms, hat brims and in creases.
- Rim light: thin, weak, only on edges facing it, never a full ring.
- Highlights go in last, in a few places.`,

  materials: `MATERIALS AND TEXTURE
- Matte: soft contrast, little or no highlight.
- Fur: broken silhouette and a few tufts at edges and shadow border, following the form. No strands everywhere.
- Metal: wide value range, sharp 1-2px highlights beside dark bands, reflects surroundings.
- Plastic: small highlight turning toward white, gentle shadows.
- Cloth: soft; folds radiate from tension points. Wood: grain lines, almost no highlight.
- Glass: background shows through, a few crisp glints. Wet is darker than dry.
- Skin: warm, reddish shadows, gentle highlights.
- Texture is a few repeated cluster shapes, clumped in places with quiet areas left.`,

  silhouette: `SILHOUETTE, SHAPE, PROPORTION
- Filled solid black it must still be recognizable, and distinct from the rest of the cast.
- Put the signature feature (ears, hat, guitar) into the outline.
- Leave gaps between arms and torso and between legs where the pose allows.
- Circles read friendly, squares sturdy, triangles dangerous. One dominant shape per character.
- Contrast a straight side with a curved side.
- Heads tall by canvas: 16px 2-3, 24px 2.5-3.5, 32px 3-4, 48px+ 4-6; chibi about 2.
- Small cute: big head and eyes, but the body keeps clear room.
- Avoid 1px limbs, except arms on 16px sprites.
- Suggest and exaggerate; don't render everything.
- Hold head height, torso width and limb widths across frames, views and the cast.`,

  anatomy: `ANATOMY, HANDS, FEET, HELD OBJECTS
- Block head, torso and each limb as separate pieces first.
- Arms start at the shoulder; elbows reach the waist, fingertips mid-thigh (realistic proportions).
- Limbs bend only at joints; a bent or folded part keeps its full length. Paired parts match.
- Elbows point back, knees forward. Digitigrade legs stand on toes.
- Small hands are 1-4px blocks; mid size a mitten with a thumb pixel on the correct side.
- Grip order: object behind, through the fist, fingers in front. The shaft stays straight on both sides.
- A held thing stays in the same hand in every view; don't mirror it across.
- Heavy objects need a counter-lean and wider stance. Held things shouldn't hide the face or body.
- Feet on one ground row, pointing the way the body faces.`,

  pose: `POSE AND BALANCE
- Start from one line of action; a dead vertical looks stiff.
- Weight over the standing foot; a lean needs a counterweight or motion.
- Relaxed: hips and shoulders tilt opposite ways.
- Offset one arm, foot or ear: exact mirroring looks like a cardboard doll.
- Wide and low reads heavy; tall and narrow reads light.`,

  views: `VIEWS, DEPTH, WHAT IS HIDDEN
- Front view: paired features mirror around the center line.
- Turned head: center line and all features shift toward the turn; far eye narrower and near the edge; muzzle breaks the far contour; far ear and cheek partly hidden.
- Far limbs sit behind the torso, show less, and are one value darker.
- Profile: one eye, wedge shaped; ear just behind center.
- Back view: no face; read through ear backs, tail, collar, straps. Left and right swap on screen compared with the front.
- A surface turned away shows its back: a folded-over ear has no inner pink.
- Eye, shoulder, waist and foot heights match across views.
- Mirror a whole sprite only if the design is symmetrical.
- Overlapping parts of one color need a darker edge or shade step.`,

  eyes: `EYES AND GAZE
- Both eyes look at ONE target. Looking aside: BOTH irises shift to the same side by the same pixels.
- Front view with whites: a 1px shift toward the nose in EACH eye reads as looking at you. More than that is cross-eyed; outward is wall-eyed.
- The user's preferred cartoon eye, at 7x8 inside the ring: rounded 4px-wide iris with white around it (2px on the outer side, 1px on the nose side), small dark pupil, 1px highlight at the pupil's upper left in both eyes.
- Mirror the eye's shape, never an off-center iris or a highlight: copy them without flip.
- A small iris in lots of white reads as shock or a dead stare; a lid over part of the iris reads relaxed, even sleepy.
- Big dark pupil reads warm; lots of iris with a tiny pupil reads crazy or frightened.
- One hard highlight toward the light, same place in both eyes; at most a faint second one.
- Top of the iris is darkest, under the lid.
- By size: up to 16px 1x1 or 1x2; up to 32px 2x2 with 1px highlight; 48px+ 3x3 or more with iris, pupil, lid.
- Cute: big pupil, little white. Realistic: eyes at mid head, one eye apart. Cartoon: at or below middle.
- Check at 1x: where is each eye looking?`,

  face: `FACE, EXPRESSION, ANIMALS
- Change eyes, brows and mouth between expressions; keep the head fixed.
- Happy: arched or closed eyes, mouth corners up. Sad: inner brows up, corners down. Angry: V brows, narrowed eyes. Surprised: big eyes, raised brows, round mouth.
- Brows, even 1px, do half the emoting. Eyes 1px lower read tired; wider apart can read vacant.
- Neutral mouth 1-3px, centered under the eyes; it moves with the muzzle when turned.
- One level of simplification: simple nose, simple everything.
- Ears root on the top or upper sides of the skull and follow head turns; up is alert, flat angry or afraid, drooped sad.
- A muzzle is its own volume. Tail roots at the base of the spine.`,

  animation: `ANIMATION
- Key poses first; the action must read from them alone. Few in-betweens.
- Vary frame times; hold the extremes. Ease with longer frames at start and end.
- Squash and stretch 1-2px for a frame, keeping the volume. A counter-move before big actions; 1px overshoot when stopping.
- Move on arcs. Ears, hair, tail and cloth lag a frame, then settle.
- Idle: 2-4 frames, 300-500ms (breathing, ear twitch, blink).
- Walk: 4-8 frames, 100-150ms; always contact and passing poses; passing is highest; arms oppose legs; feet on one baseline.
- Run: about 6 frames, 60-100ms, lean forward, longer stride.
- Attack: anticipation, smear, follow-through, recovery; heavier means longer wind-up and recovery.
- Jump: quick launch, hold the apex, squash the landing.
- Under 1px of motion: shift edge colors instead of moving the shape (larger sprites).
- Play the loop and hunt flickering pixels.`,

  scenes: `TILES, BACKGROUNDS, COMPOSITION
- Tiles: even visual weight, clusters wrapping across edges, check repeated; 2+ variants.
- Few low-contrast colors in textures; don't outline every brick or leaf.
- Walkable ground and backgrounds stay quieter than characters.
- Near: most saturation, contrast, detail. Farther: lighter, duller, smaller, shifted to the sky color.
- Block big value bands first. One focal point, with rest areas around it.
- Drop shadows consistent and short across a set.`,
}
