# Direct the eye

**Crafted minimalism is not bare minimalism.** Removing clutter does not mean leaving naked text and wireframe arrows floating on a flat blank canvas. Minimalism means *few elements, high craft per element*: a tactile daylight ground with directional studio light, machined surfaces for real CS artifacts (memory slots, stack frames, terminals, code viewports, packet headers), crisp 1px rim edges, soft ambient occlusion shadows, optical hierarchy, and physically weighted motion. Keep all visual themes **bright, clean, and light-mode by default**—never fall back to dark/neon themes unless the user explicitly asks for dark mode. Invest craft in the subject itself instead of decorative filler.

## Calibrate on actual frames

Open [the proof sheet](../assets/examples/proofs.jpg) at native size to calibrate **material craft, typographic hierarchy, and clean light-mode restraint** across all three palettes. **Complexity is never a quality metric—more panels do not make a better video.** These dense examples show how the style holds together when a mechanism genuinely spans multiple subsystems; when a single focused object or two curves prove the idea faster, keep the frame spare and remove everything else:

- **Top — Unix pipeline & kernel ring buffer (`drafting-vellum`):** shows how a multi-process CLI/OS diagram stays legible with a clear User/Kernel boundary, FD tables, and ring buffer slots.
- **Middle — CPU L1 cache line (`swiss-paper`):** shows crisp editorial print hierarchy for comparing logical layout against physical memory lines and cycle cost.
- **Bottom — JS Event Loop & microtask barrier (`mineral-slate`):** shows sharp architectural framing (Prussian ink + ochre, zero blurry SaaS cards) for code execution alongside queues and stack state.

See also the minimal seekable HTML examples ([one-stage-mechanism.html](../assets/examples/one-stage-mechanism.html), [math-morph-stage.html](../assets/examples/math-morph-stage.html), [code-identity.html](../assets/examples/code-identity.html)) for simpler, single-focus demonstrations and clock-wiring patterns. Always choose the **simplest** visual model that still shows the real causal mechanism without faking or oversimplifying it.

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

## Craft the surface: editorial & technical-manual minimalism (no AI SaaS slop)

- **Four-layer tonal hierarchy.** Never dump naked text onto a blank void, never default to dark-mode/neon aesthetics, and **never fall into generic AI/Tailwind UI slop** (puffy `20px+` rounded cards, blurry floating `box-shadow`, bright `#2563EB` / `#EFF6FF` baby-blue washes):
  1. **Daylight print/drafting ground:** `--color-ground` (warm cotton paper, architectural stone, or cool limestone) gently lifted toward white via `--color-stage-glow`, plus whisper-quiet static paper micro-grain (`opacity: 0.018`) or an ultra-faint technical grid where scale matters.
  2. **Architectural structural plates:** `--color-surface` with crisp `1.5px` solid ink rules (`--color-rim`), sharp `2px–4px` corners, and either flat editorial framing (`none`) or subtle hard print-offset shadows (`4px 4px 0 rgba(...)`)—zero blurry SaaS shadows.
  3. **Recessed & active substrate:** `--color-surface-2` for empty memory slots, inactive gutters, and structural tracks, contrasting cleanly against filled or active elements.
  4. **Mineral, print-grade pigments:** reserve `--color-accent` (vermilion, Braun orange, or deep Prussian ink `#1B4965`) and `--color-accent-2` (cobalt, deep teal, or burnt ochre `#C85A17`) for genuine semantic roles—never neon or rainbow clutter.
- **Silhouette and negative space.** Make the primary mechanism command 55–80% of the stage width or 50–75% of height. Leave breathing room around the subject so margins frame where motion will travel. Align key edges to a clean structural grid; avoid accidental hairline tangencies.
- **Avoid all three traps:** skip cheesy filler (ambient particles, fake macOS/browser chrome, unsolicited corner badges), skip generic AI SaaS UI (puffy rounded cards, blurry drop shadows, `#2563EB` Tailwind blue), *and* skip barren wireframes (unstyled raw text floating in a void).
- **Typeset for clarity at 360px.** Verify readability at phone width (360px wide) rather than obeying rigid pixel quotas. On a 1920px canvas, critical labels generally need to stay legible after 5.3x downscaling (typically >= 44–56px for primary labels/code, >= 32–40px for quiet secondary indices/addresses, larger for display callouts; scale proportionally for 1080x1920 portrait). Keep evidence clear of the caption rail (landscape above `y=920`, sides `>= 96px`; portrait between `y=180` and `y=1480`, sides `>= 80px`).
- **Typographic precision.** Use `font-variant-numeric: tabular-nums` on every counter, address, timestamp, and byte readout. Pair strong weight contrast (e.g., tight 800-weight display or 600-weight monospace hero against 400-weight muted metadata). For CJK, use Noto Sans/Serif SC with natural punctuation, no forced Latin tracking, and no per-character cascade.

## Palette is a material system

The scaffold supplies local fonts and refined surface tokens for **three distinct light-mode minimalist materials**. Choose by physical character rather than inventing a new theme every shot:

| Scaffold | Light-mode material character | Best suited for |
| --- | --- | --- |
| `swiss-paper` *(default)* | Warm cotton editorial stock (`#F6F3EC` -> `#FFFFFF` -> `#ECE7DC`), deep ink `#111114`, vermilion `#DF3B1A` + cobalt `#1D4ED8`, crisp flat rules | Data structures, CPU cache/memory layouts, benchmarks, sampling/math plots, side-by-side comparisons |
| `drafting-vellum` | Architectural stone & Braun hardware spec (`#ECEEEB` -> `#FAFBFA` -> `#DFE3DE`), graphite ink `#16191D`, Braun signal orange `#E54D1F` + deep teal `#0D7A6F`, hard offset depth | Low-level CS internals, CLI & shell pipelines, kernel/OS buffers, syscall boundaries, hardware & packet layouts |
| `mineral-slate` | Cool limestone technical monograph (`#EAECEF` -> `#F8F9FA` -> `#DCE0E6`), charcoal ink `#14171A`, deep Prussian blue `#1B4965` + burnt ochre `#C85A17` + pine `#1B5E4A`, sharp `3px` rules | Code execution traces, runtime & framework internals (event loop, call stack, Fiber, AST, reactive graphs) |

Color keeps one semantic meaning from shot to shot. Introduce a second hue only for a genuine comparison or independent variable.

## Animate with physical weight

1. **Anticipation:** establish the starting state cleanly for 0.25–0.5s so the viewer registers where to look before the mutation fires.
2. **Physical motion:** prefer crisp, critically-damped or lightly underdamped springs (`HFBeat.springValue`, `expo.out`, `power3.out`, or custom cubic Beziers) over sluggish linear or generic `power2.inOut` slides. For discrete CPU/algorithm commits, snap the state cleanly at contact while letting the pointer, highlight bar, or container resize settle with tactile spring weight. For fast spatial sweeps, enable composition motion blur (`data-motion-blur="on"`).
3. **Optical focus & consequence:** when isolating a line of code or subsystem, softly dim inactive context (`opacity: 0.35–0.5`) rather than deleting context abruptly. Hold settled results long enough to read and compare—stillness after a decisive move is deliberate design, not dead air.
4. **Change of scale:** one decisive camera reframe or close-up beats ten labels. When returning to the overview, return to the exact prior geometry. End with the final evidence composed and visible, never fading to blank.

`layout` describes the stage (`one-stage`, `shared-axis`, `reframe-stage`, `growing-diagram`). `treatment` names the operation (`state-trace`, `controlled-comparison`, `contact-mechanism`, `axis-rescale`, `morph`, `zoom-reframe`, `visual-callback`, `pause-guess`). `camera` describes the edit (`hold`, `cut`, `glide`, `push`, `pull`; `punch`, `slam` or `whip` are rare accents).

## Poster

Design `cover.html` separately using the same material language and visual evidence. Pose the concrete question or expose the contradiction with one short hook and one tactile hero object (no generic badges, paragraphs, or raw unstyled screenshots). Keep generous outer margins (landscape ~100px; portrait 90px sides, 180px top, 160px bottom) and verify the hero reads cleanly at 180px thumbnail width.
