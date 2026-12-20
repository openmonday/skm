# Direct the eye

**Crafted minimalism is not bare minimalism.** Removing clutter does not mean leaving naked text and wireframe arrows floating on a flat `#000` void. Minimalism means *few elements, high craft per element*: a real tonal ground with directional light, machined surfaces for real CS artifacts (memory slots, stack frames, terminals, code viewports, packet headers), crisp 1px rim catch-lights, optical hierarchy, and physically weighted motion. Invest craft in the subject itself instead of decorative filler.

## Calibrate on actual frames

Open [the proof strips](../assets/examples/proofs.jpg) at native size to study **pedagogical framing** (one constant, one isolating change), not as a ceiling on surface finish. Notice how row 1 earns depth through tactile extrusion and rim light, whereas flat wireframes feel unfinished without surface hierarchy:

- [Ring buffer](../assets/examples/one-stage-mechanism.html): **same indices, different state**. Look at the two zeroes in the first and last frames. They stay on the same baseline; the extruded silhouette, recessed vs raised sectors, directional lid/wall contrast and central count do the explaining. This is the target level of tactile minimalism.
- [Sampling](../assets/examples/math-morph-stage.html): **different signals, same readings**. On light paper, crisp vector contrast and exact computed geometry carry the proof. Every sample dot sits at its exact analytical coordinate.
- [Python aliasing](../assets/examples/code-identity.html): **same input, different instruction**. See the HTML source for how a minimal code explanation gains finish through a machined dark slate, subtle rim light, dimmed inactive lines, spotlighted active expression, and tactile object slots rather than floating raw text.

None of these demonstrations work with `title + small diagram + bullet recap`. Each gives the eye a constant and a change. If a moment looks empty or cheap, do not add decorative badges—upgrade the **materiality, lighting, surface hierarchy, and framing** of the mechanism itself.

## Decide the shot, then the tool

Start with a fast sketch of the actual output shape, including the longest label and caption. Name the first place the eye lands and where it travels next. Choose the framing where the learner's question is easiest to see, and pick the cleanest rendering medium (DOM/CSS, inline SVG, Canvas 2D, Three.js, or a WebGL2 post-pass).

| The viewer needs to see | Build this | Tool and craft guidance |
| --- | --- | --- |
| Identity, references, memory, packet flow | Show the actual addressable structure as machined slots, plates, or extruded cells with crisp addresses (`0x00`, `0x04`) and terminal pins. Preserve physical positions for comparison; move one reference, boundary, or payload. | Inline SVG or Canvas 2D with subtle top-edge rim highlights and recessed/raised state contrast. Avoid bare circles connected by plain wireframe arrows. |
| Code, CLI pipelines, shell & framework internals | Run a tiny real program or command. Place code inside a clean, rim-lit slate (`.plate`) with quiet line numbers, subtle syntax-role tinting (`--color-code-dim`, `--color-code-key`, `--color-code-str`), and a soft spotlight band on the active line or piped stage. Turn one expression into its runtime value in place. | DOM/monospace text + SVG connectors driven by a computed trace. Avoid fake macOS traffic-light chrome or scrolling walls of tiny text, and avoid floating raw monospace text in an empty void. |
| Magnitude, distribution, convergence | Plot from the same data as the voice. Share an axis or fixed baseline; label units directly on the scale with crisp ruled ticks. | SVG for crisp marks, D3 for scales/paths, Canvas 2D for dense fields. Never rescale two series independently or pass a decorative curve off as data. |
| A geometric or architectural operation | Mark a point, basis, layer, or cross-section. Show the prior outline as a quiet ghost and project the new state from the same pivot. | SVG for planar work; Canvas 2D or Three.js (with `--browser-gpu`) when true depth, isometric layers, or camera orbit clarifies occlusion. |
| An algebraic change | Match one factor to the physical action; let the substituted value take the factor's place on a fixed baseline. | Typeset simple expressions directly; use KaTeX for complex notation. |

Use a cut when the question changes (overview to close-up, command to kernel buffer, source code to heap). Match a shared point, edge or baseline across the cut. Retire spent context cleanly.

## Craft the surface: refined minimalism, not wireframe austerity

- **Four-layer tonal hierarchy.** Never dump white text onto dead flat black:
  1. **Illuminated ground:** `--color-ground` lifted by a soft, off-center directional radial glow (`--color-stage-glow`, 3–6% luminance shift) plus whisper-quiet static micro-grain (`opacity: 0.025`, eliminates H.264 banding on dark grounds).
  2. **Structural plates:** `--color-surface` with a crisp `1px solid var(--color-rim)` top/edge catch-light and soft grounded ambient shadow (`--shadow-plate`) for code panes, terminals, memory lanes, or stack frames.
  3. **Active substrate:** `--color-surface-2` or subtle directional bevel shading (lighter top face, darker side wall) to distinguish occupied, allocated, or currently executing elements.
  4. **Single decisive signal:** `--color-accent` reserved for the active pointer, live write, executing expression, or divergence—optionally backed by a tight, physically motivated edge light or subtle specular sweep (never diffuse rainbow neon).
- **Silhouette and negative space.** Make the primary mechanism command 55–80% of the stage width or 50–75% of height. Leave breathing room around the subject so margins frame where motion will travel. Align key edges to a clean structural grid; avoid accidental hairline tangencies.
- **Avoid both traps:** skip cheesy filler (floating ambient particles, fake browser/OS chrome, unsolicited corner badges, generic drop-shadowed SaaS cards with bullet points) *and* skip barren austerity (unstyled raw text, flat unlit boxes, zero depth cues).
- **Typeset for clarity at 360px.** Verify readability at phone width (360px wide) rather than obeying rigid pixel quotas. On a 1920px canvas, critical labels generally need to stay legible after 5.3x downscaling (typically >= 44–56px for primary labels/code, >= 32–40px for quiet secondary indices/addresses, larger for display callouts; scale proportionally for 1080x1920 portrait). Keep evidence clear of the caption rail (landscape above `y=920`, sides `>= 96px`; portrait between `y=180` and `y=1480`, sides `>= 80px`).
- **Typographic precision.** Use `font-variant-numeric: tabular-nums` on every counter, address, timestamp, and byte readout. Pair strong weight contrast (e.g., tight 800-weight display or 600-weight monospace hero against 400-weight muted metadata). For CJK, use Noto Sans/Serif SC with natural punctuation, no forced Latin tracking, and no per-character cascade.

## Palette is a material system

The scaffold supplies local fonts and refined surface tokens for three focused minimalist palettes. Tune luminance and subtle accents to the subject rather than inventing a new theme every shot:

| Scaffold | Surface & light character | Best suited for |
| --- | --- | --- |
| `obsidian-line` | Anodized charcoal (`#09090B` -> `#121318` -> `#1A1C24`), warm signal orange `#FF4D2E`, subtle white rim catch-light | Systems internals, memory layout, CLI/kernel pipelines, low-level architecture |
| `swiss-paper` | Warm editorial stock (`#F7F5F0` -> `#FFFFFF` -> `#EFECE4`), deep ink `#111114`, vermilion `#E03E1A` + cobalt `#1D4ED8` | Data structures, benchmarks, sampling/math plots, precise side-by-side comparisons |
| `luminous-math` | Deep studio slate (`#0B0D12` -> `#121722` -> `#192030`), crisp cyan `#4FD1FF`, cool rim catch-light | Code execution traces, framework internals, geometric & algorithmic derivations |

Color keeps one semantic meaning from shot to shot. Introduce a second hue only for a genuine comparison or independent variable.

## Animate with physical weight

1. **Anticipation:** establish the starting state cleanly for 0.25–0.5s so the viewer registers where to look before the mutation fires.
2. **Physical motion:** prefer crisp, critically-damped or lightly underdamped springs (`HFBeat.springValue`, `expo.out`, `power3.out`, or custom cubic Beziers) over sluggish linear or generic `power2.inOut` slides. For discrete CPU/algorithm commits, snap the state cleanly at contact while letting the pointer, highlight bar, or container resize settle with tactile spring weight. For fast spatial sweeps, enable composition motion blur (`data-motion-blur="on"`).
3. **Optical focus & consequence:** when isolating a line of code or subsystem, softly dim inactive context (`opacity: 0.35–0.5`) rather than deleting context abruptly. Hold settled results long enough to read and compare—stillness after a decisive move is deliberate design, not dead air.
4. **Change of scale:** one decisive camera reframe or close-up beats ten labels. When returning to the overview, return to the exact prior geometry. End with the final evidence composed and visible, never fading to blank.

`layout` describes the stage (`one-stage`, `shared-axis`, `reframe-stage`, `growing-diagram`). `treatment` names the operation (`state-trace`, `controlled-comparison`, `contact-mechanism`, `axis-rescale`, `morph`, `zoom-reframe`, `visual-callback`, `pause-guess`). `camera` describes the edit (`hold`, `cut`, `glide`, `push`, `pull`; `punch`, `slam` or `whip` are rare accents).

## Poster

Design `cover.html` separately using the same material language and visual evidence. Pose the concrete question or expose the contradiction with one short hook and one tactile hero object (no generic badges, paragraphs, or raw unstyled screenshots). Keep generous outer margins (landscape ~100px; portrait 90px sides, 180px top, 160px bottom) and verify the hero reads cleanly at 180px thumbnail width.
