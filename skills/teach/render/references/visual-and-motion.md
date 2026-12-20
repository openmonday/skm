# Direct the eye

Minimalism removes competing explanations, not the detail that makes a subject recognizable. A pointer has a tip and a destination. A slot has capacity, an edge, an address and a state. A plot has a scale and points that really sit on the curve. Invest in these details instead of drawing a frame around them.

## Calibrate on actual frames

Open [the proof strips](../assets/examples/proofs.jpg) at native size. Read each row left to right. These are selected frames from working landscape and portrait scenes, not layouts to apply by default.

- [Ring buffer](../assets/examples/one-stage-mechanism.html): **same indices, different state**. Look at the two zeroes in the first and last frames. They stay on the same baseline; the silhouette, recessed vs raised sectors and central count do the explaining. The cutout makes space for the count. The needles touch two sides of one index, not an unrelated legend. This earns depth without gratuitous 3D.
- [Sampling](../assets/examples/math-morph-stage.html): **different signals, same readings**. Here depth would make the evidence worse. The black dots remain fixed; a second curve passes through every dot. Before adding a new measurement, cut to **why** the original readings agree. In 1/6 second, the arms turn 1/6 and 7/6 of a circle. The extra whole turn disappears at the measurement instant. Trace the tip height on the same time scale. Then return to the original plot: one extra observation halfway between two samples separates the waves. The two colored points are computed at `t=1/4`, not positioned by eye. The viewpoint never has to move.
- [Python aliasing](../assets/examples/code-identity.html): **same input, different instruction**. In portrait, the active line of code, relationship and output form a vertical reading order. Mutating a slot leaves the arrows intact; rebinding creates a new referent. To reproduce: `b01` show the two names, `b02` edit through `b`, `b03` reset then replace `b`. Assert `#value` reads `0`, `1`, `0` respectively.

None of these demonstrations work with `title + small diagram + bullet recap`. Each gives the eye a constant and a change. If a moment looks empty, first enlarge or recompose the *relationship*, not the heading. If it looks busy, remove duplicate representations before removing meaningful detail.

## Decide the shot, then the tool

Start with a fast sketch of the actual output shape, including the longest label and caption. Name the first place the eye lands and where it travels next. For the hardest beat, try two arrangements in the sketch: can one enter through a detail instead of an overview? Choose the one where the learner's question is easiest to see.

| The viewer needs to see | Build this | Tool and failure to avoid |
| --- | --- | --- |
| Identity, references, memory, packet flow | Show the actual addressable structure. Preserve physical positions for comparison; move a single reference, boundary or payload. | Inline SVG groups and paths. Use HTML for large typeset values. Avoid identical circles connected by a conveyor belt. |
| Why an instruction had this effect | Run a tiny real program. Enlarge the active expression; turn one operand into its runtime value, held at the use site. Preserve surrounding code only where it establishes scope. | DOM/monospace text and a computed trace. No IDE chrome or scrolling tiny code. For long code, cut to the decisive line. |
| Magnitude, distribution, convergence | Plot from the same data as the voice. Let a comparison share an axis or a fixed baseline. Label units directly on the scale. | SVG for dozens of marks, D3 for scales and paths, Canvas for dense pixels. Do not rescale two series independently or pass a decorative curve off as data. |
| A geometric operation | Mark a point, basis or cross-section. Show an old outline and the computed new object with the same pivot. Reframe to the result, not to a title. | SVG for planar work. If depth, occlusion or camera motion is the explanation, project actual vertices with a shared camera or use Three.js. A tween between unrelated polygons is not a derivation. |
| An algebraic change | Match one factor to the physical action; let the substituted value take the factor's place. Keep its baseline fixed. | Typeset simple expressions directly; use KaTeX for complex notation. Avoid showing three copies of the expression and a separate legend. |

Use a cut when the question changes (overview to close-up, program to output, object to camera view). Match a shared point, edge or baseline across the cut. A continuous *idea* does not require a fixed full-stage layout or a growing collection of labels. Retire spent context. A single held view can be stronger than a fake push.

## Build a hierarchy that survives reduction

- **Silhouette first.** For a key demonstration start around 55-80% of the available width **or** 50-75% of the height. Count the meaningful visible marks, not a full-bleed SVG, grid, title, or empty parent. A tiny focal point is fine when its trajectory or reference geometry carries the frame. If it could double in size without losing information, try that before adding another element.
- **Three depths of attention.** Stable ground; quiet but readable reference marks; one high-contrast active change. Use shape, position or stroke as well as hue. Give a solid a cut face or rim only if it reveals depth, occupancy or orientation. No ambient particles, card shells, filler grids, progress UI, corner tags, clip art or unmotivated glows.
- **Typeset for the delivered image.** At 360px wide, 28px on a 1920px canvas becomes just 5.25px. Target at least 10-12px for necessary labels at that width, more for CJK or fine math. Measure after camera scale, not just CSS. Try these starting sizes:

  | Format | Key labels / live values | Focal type | Active strokes / quiet guides | Reserve for captions |
  | --- | --- | --- | --- | --- |
  | 1920x1080 | 56-72 / 84-144px | 108-170px | 6-12 / 2-4px | Keep evidence above y=920, sides clear by 96px |
  | 1080x1920 | 40-54 / 72-120px | 92-148px | 5-10 / 2-3px | Evidence between y=180 and 1480, sides clear by 80px |

  If the text no longer fits, shorten it or cut closer. Recompose portrait as a vertical progression, not a scaled-down landscape frame. Respect platform overlays. Check the widest number, longest translated label and any two-line captions in the actual browser.
- **Make the typography part of the diagram.** Align labels to the part they name, right-align changing numbers, use tabular digits, and optically center signs and subscripts. Keep units nearby. One display face plus one supporting family is usually enough. Avoid fake bold serif math and decorative mono text. For CJK, use the available Noto SC weights, natural punctuation, no forced Latin tracking, no per-character cascade. Keep English only for real identifiers or requested bilingual teaching.
- **Compose negative space.** Margins should hold the subject together or anticipate where something will move. Do not strand a postage stamp in a void. Align the two or three important edges. Avoid almost touching, hairline tangencies and ambiguous crossings. A label that belongs to a point should move with it or deliberately detach on a leader.

## Palette is not a storyboard

The scaffold supplies local fonts and CSS tokens. Pick one ground for contrast and tune it to the subject. More available CSS variables do not mean more colors on screen.

| Scaffold | Useful starting point | Intent |
| --- | --- | --- |
| `obsidian-line` | `#09090B`, `#FAFAFA`, `#FF4D2E`; Inter Tight + Inter | Dense state or memory; carve a solid form out of the dark, show the active write. |
| `swiss-paper` | `#F7F5F0`, `#111114`, `#E03E1A`; Inter Tight + Inter | Data and precise comparisons. Add cobalt only for a second series. |
| `luminous-math` | `#0B0D12`, `#F4F6FA`, `#4FD1FF`; Inter + optional Instrument Serif/KaTeX | Geometric constructions. Link a symbol to the actual point, not a rainbow of isolated letters. |

Color means the same thing from shot to shot. A second hue earns its place only for a comparison or a second independent variable. Verify contrast on either ground. Do not invert the world simply because the script says "but".

## Animate the operation

1. **Anticipation:** make the relevant state visible first. A 0.3-0.6s breath can make a prediction possible. The viewer needs time to decide where to look.
2. **Action:** map one normalized parameter to the real transformation. Preserve invariants through the entire move. For discrete algorithms snap at commit; interpolate only the pointer or highlight between steps. Use linear timing for real elapsed time. Let a path terminate on the target and the target respond there. `clock.B` defaults to one frame before the word; if contact should land on the word, start travel earlier by its actual duration.
3. **Consequence:** keep the settled result still long enough to compare. Hold the camera while the subject moves or the viewer reads. For a deliberate reframe, try 0.6-1.1s `sine.inOut`; for a short reveal, 0.25-0.45s `power3.out`; clear spent context in 0.18-0.3s. Overlap only if the eye can follow both. There is no required number of different effects.
4. **Change of scale:** one decisive close-up can replace ten labels. When returning to the original shot use the original geometry, not a second opposing flow diagram. End with the result still visible, not a fade to empty.

`layout` describes the stage (`one-stage`, `shared-axis`, `reframe-stage`, `growing-diagram`). `treatment` names the operation (`state-trace`, `controlled-comparison`, `contact-mechanism`, `axis-rescale`, `morph`, `zoom-reframe`, `visual-callback`, `pause-guess`). `camera` describes the edit (`hold`, `cut`, `glide`, `push`, `pull`; `punch`, `slam` or `whip` are rare accents). A color flip or strike-through cannot prove a claim.

## Poster

Design `cover.html` separately using the same visual evidence. Pose the concrete question or expose the contradiction. One short hook, one recognizable hero, no generic rule, badge or paragraph. Try 104px+ display in landscape or 124px+ in portrait. Keep about 100px clear in landscape; portrait 90px sides, 180px top, 160px bottom. At 180px width the subject should still be identifiable. A text geometry audit does not check whether the picture earns the click.
