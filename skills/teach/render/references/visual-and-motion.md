# Direct the eye

**Crafted minimalism means few elements, high craft per element.** Not naked text on a blank void, not a grid of puffy cards. A tactile daylight ground with directional light, machined plates for real CS artifacts (memory slots, stack frames, terminals, code viewports, packet headers), crisp rim rules, optical hierarchy and physically weighted motion. Keep every theme **light-mode by default**; go dark only when the user explicitly asks for it. Invest craft in the subject itself, not in decoration.

## Calibrate on actual frames

Open [the proof sheet](../assets/examples/proofs.jpg) at native size to calibrate all four light-mode materials and typographic restraint. **Complexity is never a quality metric**: these proof panels show how each material holds together when a mechanism spans several subsystems; when a single object or two curves prove the idea faster, keep the frame spare and delete everything else.

- **Top-left — Unix pipeline & kernel ring buffer (`drafting-vellum`):** a multi-process CLI/OS diagram stays legible across a clear User/Kernel boundary with FD tables and ring buffer slots.
- **Top-right — CPU L1 cache line (`swiss-paper`):** print-grade hierarchy comparing logical layout against physical memory lines and cycle cost.
- **Bottom-left — JS event loop & microtask barrier (`mineral-slate`):** architectural framing for code execution beside queues and stack state.
- **Bottom-right — Git content-addressed object DAG (`claude-linen`):** warm ivory editorial paper, Instrument Serif display, sage-green shared Merkle links and terracotta only on the new commit, tree and blob.

Seekable HTML examples: [ring-buffer-wrap.html](../assets/examples/ring-buffer-wrap.html), [signal-aliasing-sampling.html](../assets/examples/signal-aliasing-sampling.html), [python-list-aliasing.html](../assets/examples/python-list-aliasing.html), [shell-echo-newline.html](../assets/examples/shell-echo-newline.html) (plus technique snippets [dynamic-axis-rescale.html](../assets/examples/dynamic-axis-rescale.html) and [misconception-strike-shift.html](../assets/examples/misconception-strike-shift.html)). Always choose the **simplest** model that still shows the real cause without faking it.

## Decide the shot, then the tool

Sketch the actual output shape first, including the longest label and caption. Name where the eye lands and where it travels next. Pick the medium that renders the mechanism most cleanly.

| The viewer needs to see | Build this | Tool and craft |
| --- | --- | --- |
| Identity, references, memory, packet flow | The real addressable structure as machined slots, plates or extruded cells with crisp addresses (`0x00`, `0x04`) and pins. Preserve positions; move one reference, boundary or payload. | Inline SVG or Canvas 2D, subtle top-edge rim highlights, recessed vs raised contrast. Not bare circles joined by wireframe arrows. |
| Code, CLI pipelines, shell & framework internals | Run a tiny real program or command. Put code in a rim-lit plate with quiet line numbers, restrained syntax roles (`--color-code-dim`, `--color-code-key`, `--color-code-str`), and a spotlight on the active line or stage. Turn one expression into its runtime value in place. | DOM monospace + SVG connectors driven by a computed trace. No fake window chrome, no scrolling walls of tiny text, no raw monospace floating in a void. |
| Magnitude, distribution, convergence | Plot from the same data as the voice. Share an axis or fixed baseline; label units on the scale with crisp ruled ticks. | SVG for crisp marks, D3 for scales/paths, Canvas 2D for dense fields. Never rescale two series independently; never pass a decorative curve off as data. |
| A geometric or architectural operation | Mark a point, basis, layer or cross-section. Show the prior outline as a quiet ghost and project the new state from the same pivot. | SVG for planar work; Canvas 2D or Three.js (`--browser-gpu`) when real depth, isometric layers or an orbit clarifies occlusion. |
| An algebraic change | Match one factor to the physical action; let the substituted value take its place on a fixed baseline. | Typeset simple expressions directly; KaTeX for complex notation. |

Cut when the viewpoint changes (overview to close-up, command to kernel buffer, source to heap); match a shared point, edge or baseline across the cut, and retire spent context cleanly.

## Palette is a material system

The scaffold supplies local fonts and tokens for **four light-mode materials**. Choose by character and stay in it for the whole film.

| Scaffold | Material character | Best suited for |
| --- | --- | --- |
| `swiss-paper` *(default)* | Warm cotton editorial stock (`#F6F3EC` -> `#FFFFFF` -> `#ECE7DC`), deep ink `#111114`, vermilion `#DF3B1A` + cobalt `#1D4ED8`, flat crisp rules | Data structures, CPU cache and memory layouts, benchmarks, sampling and math plots, side-by-side comparisons |
| `drafting-vellum` | Architectural stone and Braun hardware spec (`#ECEEEB` -> `#FAFBFA` -> `#DFE3DE`), graphite `#16191D`, Braun orange `#E54D1F` + deep teal `#0D7A6F`, hard offset depth | Low-level CS internals, CLI and shell pipelines, kernel/OS buffers, syscall boundaries, hardware and packet layouts |
| `mineral-slate` | Cool limestone technical monograph (`#EAECEF` -> `#F8F9FA` -> `#DCE0E6`), charcoal `#14171A`, deep Prussian `#1B4965` + burnt ochre `#C85A17` + pine `#1B5E4A`, sharp 3px rules | Execution traces, runtime and framework internals (event loop, call stack, Fiber, AST, reactive graphs) |
| `claude-linen` | Warm ivory editorial paper (`#FAF9F5` -> `#FFFFFF` -> `#F1EDE3`), warm charcoal `#26221D`, terracotta `#C96442` + deep sage `#3F5B4F`, hairline rules and generous air | Single-concept explanations, code and CLI intuition, language and framework semantics, anything that wants a quiet humanities register |

`claude-linen` sets display type in Instrument Serif: keep display weight at 400, since a synthetic bold smears the thin strokes. Pair it with Inter at 500+ for body copy and JetBrains Mono for code, and let the serif carry the headline while the mono plate carries the evidence. A terracotta fill is reserved for the one slot or value the sentence is about.

## Craft the surface: editorial and technical-manual, never SaaS

- **Four tonal layers.** Never dump naked text on a blank void, never use neon, and never fall into generic AI/Tailwind UI (puffy 20px+ rounded cards, blurry floating `box-shadow`, `#2563EB` / `#EFF6FF` baby blue):
  1. **Daylight ground** `--color-ground` lifted toward white by `--color-stage-glow`, with whisper-quiet static grain (`opacity: 0.018`) or an ultra-faint grid only where scale matters.
  2. **Structural plates** `--color-surface` with crisp 1.5px `--color-rim` rules, 2-4px corners, and either flat framing or a hard print-offset shadow (`4px 4px 0 rgba(...)`). No blur.
  3. **Recessed substrate** `--color-surface-2` for empty slots, gutters and tracks, clearly distinct from filled or active elements.
  4. **Print pigments** — `--color-accent` and `--color-accent-2` only for semantic roles. One meaning per color for the whole film; a second hue only for a real comparison or independent variable.
- **Silhouette and air.** Let the primary mechanism command 55-80% of the stage width or 50-75% of its height, with margins where motion will travel. Align to a clean grid; no accidental hairline tangencies.
- **Legibility at 360px.** Check the rendered phone width rather than obeying pixel quotas. On a 1920px canvas, primary labels and code generally want >= 44-56px; quiet indices >= 32-40px; scale proportionally for 1080x1920. Keep evidence clear of the caption rail (landscape above `y=920`, sides `>= 96px`; portrait between `y=180` and `y=1480`, sides `>= 80px`).
- **Typographic precision.** `font-variant-numeric: tabular-nums` on every counter, address, timestamp and byte readout. Strong weight contrast: a 700-900 display or 600 mono hero against 400-500 muted metadata. For CJK use Noto Sans/Serif SC with natural punctuation, no forced Latin tracking, no per-character cascade.
- **Contrast is part of the material.** Body copy and readouts keep >= 4.5:1 against the plate they sit on; muted indices and hairlines may go lower but must still read at 360px. Reserve the accent for one role and never encode meaning in hue alone. `hyperframes check` reports contrast findings; read them instead of assuming the palette is safe.

## Animate with physical weight

Motion is how causality becomes visible. It should have mass, anticipation and a resting point — and always be caused by the sentence being spoken.

1. **Hold, then move.** Show state zero cleanly for 0.25-0.5s so the eye sits where the change will happen. Frame 0 is already a composed image.
2. **Change the same object.** Prefer continuous deformation in place over a cut, a cross-fade or a fresh element popping in. Keep one numeric `state` and one `draw()` that paints every attribute from it; tween the state, not each final pose (`HFMotion.drive`). For a change after something is already visible use `HFMotion.springTo` (tweens from the current look), not a new `fromTo`.
3. **Give it weight.** Use `HFBeat.springEase({damping: 0.62, cycles: 1.1})` or `HFMotion.springTo` for objects settling into place; snap discrete commits (a slot filling, a value committing) on contact while the pointer, highlight bar or container resizes with spring weight. `HFMotion.impact` adds a small compression at the landing frame. Keep `expo.out` / `power3.out` for arrivals, `power2.inOut` for reversible reframes.
4. **Focus the cause.** When isolating a line or subsystem, dim the surrounding context (`HFMotion.focusOn(tl, "#line2", "#code .line", at, {dim: 0.34})`, `releaseFocus` to restore) instead of deleting it. Hold settled results long enough to read; stillness after a decisive move is designed, not dead air.
5. **Guide, then land.** `HFMotion.drawPath` writes a path as it is computed; `HFMotion.travelAlongPath(..., {ease: "power2.inOut", arrive: true})` carries a token along it and lands with a small settle. The arrival is the proof — give it a beat before the next sentence.
6. **Reframe once.** One decisive `HFMotion.cameraReframe(tl, "#camera-stage", {scale: 1.12}, at, {role: "push", origin: "62% 44%"})` beats ten labels. Return to the exact prior geometry when coming back, and end with the evidence composed and visible, never fading to blank.
7. **Blur only speed.** Add `data-motion-blur="on"` on the root for fast spatial sweeps (see [HyperFrames and QA](hyperframes-and-qa.md)); keep it off on the caption rail and on static code plates.
8. **Never loop.** No ambient wiggle, no pulsing arrows, no idle sparkle, no rotating gradient. If a hold feels empty, the shot is wrong, not the animation.

`layout` names the stage (`one-stage`, `shared-axis`, `reframe-stage`, `growing-diagram`); `treatment` names the operation (`state-trace`, `controlled-comparison`, `contact-mechanism`, `axis-rescale`, `morph`, `zoom-reframe`, `visual-callback`, `pause-guess`); `camera` names the edit (`hold`, `cut`, `glide`, `push`, `pull`; `punch`, `slam`, `whip` as rare accents). These labels are vocabulary, not quotas.

## Poster

Design `cover.html` separately in the same material language: one short hook that poses the question or exposes the contradiction, and one tactile hero object (no generic badges, paragraphs or raw screenshots). Generous margins (landscape ~100px; portrait 90px sides, 180px top, 160px bottom); verify the hero reads at 180px thumbnail width.
