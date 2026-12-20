# Minimalist Visual Grammar, Camera Language, and Motion Craft

Strong visual expressiveness does not come from adding textures, gradients, or rounded UI boxes—it comes from **extreme negative space, bold scale contrast, rationed color, crisp hairline geometry, and kinetic rhythm**.

## 1. Three Minimalist High-Impact Archetypes

Choose **one** archetype matching the subject and lock its exact tokens into `SPEC.md` and `index.html`. Never wrap diagrams in rounded card containers—draw directly on the clean architectural ground.

### A. `obsidian-line` (Default — Pure Dark Minimalist: Systems, CS, Mental Models, Mechanisms)
- **Visual identity:** Pure matte ink canvas, razor-sharp hairlines (`1.5–3px`), luminous white geometry, and one surgical high-saturation signal color that commands immediate focus.
- **Palette:** Ground `#09090B`, Ink `#FAFAFA`, Muted `#A1A1AA`, Hairline `rgba(250, 250, 250, 0.20)`, Accent `#FF4D2E` (signal vermilion — or single topic hue), Success `#34D399`, Error `#FB7185`, Flip Ground `#F7F5F0` / Flip Ink `#111114`.
- **Typography:** Display `'Inter Tight', 'Space Grotesk', 'Noto Sans SC', sans-serif` (800–900, tracking `-0.03em`); Body `'Inter', 'Noto Sans SC', sans-serif` (500–600); Live values/code `'JetBrains Mono', monospace` (`tabular-nums`).
- **Signature craft:** One glowing carrier dot or hairline path builds the world (`1.5px` guides, `4px` active path); huge kinetic statements fill 55–80% width; dark->light polarity flip marks the central conceptual twist.

### B. `swiss-paper` (Pure Light Minimalist: Data Stories, Trade-offs, Economics, Protocols, Design)
- **Visual identity:** Clean architectural gallery white with Swiss typographic discipline—no fake paper noise, no drop shadows, no cutout gimmicks.
- **Palette:** Ground `#F7F5F0`, Ink `#111114`, Muted `#52525B`, Hairline `#D4D4D8`, Accent `#E03E1A` (international vermilion), Secondary `#1D4ED8` (cobalt, strictly for 2-series contrast), Success `#0F766E`, Error `#DC2626`, Flip Ground `#0B0B0D` / Flip Ink `#FAFAFA`.
- **Typography:** Display `'Inter Tight', 'Noto Sans SC', sans-serif` (800–900) paired optionally with `'Instrument Serif', 'Noto Serif SC', serif` for single-word editorial emphasis; Live values `'JetBrains Mono', monospace` (`tabular-nums`).
- **Signature craft:** Giant `140–170px` live counters paired with smoothly rescaling hairline axes, razor mask wipes (`clip-path: inset()`), solid ink rules, stark negative space.

### C. `luminous-math` (Minimalist Geometric Proof: Math, Algorithms, Physics, Signal Processing)
- **Visual identity:** Deep matte charcoal canvas where geometric constructions and color-linked equations transform continuously without clutter or gradients.
- **Palette:** Ground `#0B0D12`, Ink `#F4F6FA`, Muted `#8B95A8`, Hairline `rgba(244, 246, 250, 0.22)`, Var A `#4FD1FF` (cyan), Var B `#FFD166` (gold), Var C `#4ADE80` (mint), Error `#FF5C77`.
- **Typography:** Formula/Display `'Instrument Serif', 'Noto Serif SC', serif` + `KaTeX`; Labels `'Inter', 'Noto Sans SC', sans-serif` (600); Code/Registers `'JetBrains Mono', monospace`.
- **Signature craft:** Continuous geometric morphs (discrete bars -> smooth curve, flat array -> binary tree), color-linked sweeps tying equation symbols to their exact geometric parts, calm single-stage camera reframes.

## 2. Scale, safe zones, and composition numbers

- **Hero dominance:** The active focal subject fills **40–65% of frame height or width** (never a tiny diagram stranded in an empty void). Hero kinetic words fill **50–80% of frame width**.
- **Color ration:** Keep >= 85% of the frame in ground + ink + hairlines. Reserve the single accent color strictly for the active element, key number, or breakthrough moment.
- **No static boxes:** Place labels directly beside the geometry they name with a clean hairline stem if needed—no legend boxes, no bordered containers unless the box itself is a real physical object (e.g., a memory slot or packet).

| Format | Dimensions | Action-Safe | Title-Safe | Min Label | Hero Type | Caption Band |
| --- | --- | --- | --- | --- | --- | --- |
| **16:9 (default)** | `1920 x 1080` | X `>= 96px`, Y `>= 64px` | X `>= 160px`, Y `>= 96px` | `>= 28px` (`2.6%`) | `84–160px` | Bottom `56–136px` |
| **9:16 (`--aspect 9:16`)** | `1080 x 1920` | X `>= 72px`, Top `>= 180px`, Bot `>= 280px` | X `>= 96px`, Top `>= 210px`, Bot `>= 320px` | `>= 32px` | `76–148px` | Bottom `260–360px` |

Never shrink a 16:9 two-column layout into 9:16; stack vertically (hero mechanism upper 50%, contrast/value middle 25%, clear caption band below).

## 3. Inline Minimalist Visual Toolkit (choose 2–4 per film)

Prefer **one continuous stage** (`one-stage` / `growing-diagram` / `shared-axis`) over choppy scene cuts. Pick devices whose geometry matches your `realityMap`:

| Device (`treatment`) | Exact Minimalist Execution | Best For |
| --- | --- | --- |
| **`contact-mechanism`** | Draw hairline path (`drawPath`) -> arrowhead appears at end -> carrier dot travels via `travelAlongPath` -> visibly collides/locks into target node causing immediate state change. | Protocols, queues, locks, pipelines, immune/causal systems |
| **`axis-rescale`** | Single bold curve traces live alongside a `150px` tabular counter; when values explode past expectations, smoothly rescale `yMax(t)` over `1.0–1.3s` (`power2.inOut`) as tick labels update. | Complexity `O(2^n)`, compounding, latency spikes, cache hits |
| **`morph`** | One geometric structure continuously reshapes into the next (bars -> curve, sorted array -> tree, single dot -> branching tree, macro vessel -> micro slots) via SVG path / transform—zero hard cut. | Abstraction layers, math equivalence, data structures |
| **`polarity-flip`** | Lock hero geometry at exact pixel coordinates while ground & ink invert (`#09090B <-> #F7F5F0`, `0.38s power2.inOut`) on the central conceptual twist (`HFMotion.polarityFlip`). | Paradigm shift, misconception reversal, ideal vs reality |
| **`zoom-reframe`** | Single-stage camera (`#camera-stage`) zooms in/out/glides to reframe growing structure (`cameraReframe`), or dives into one detail (`zoom-through`) whose interior becomes the next frame. | Architecture drill-down, scale hierarchy, big-picture payoff |
| **`misconception-strike`** | Set the intuitive wrong outcome starkly on screen, slash a razor accent rule through it (`strikeThrough`, `0.22s`), dim to `0.35`, and replace with the verified truth beside or over it. | Debunking mental models, race conditions, paradox hooks |
| **`visual-stat-proof`** | Render a crisp `10x10` dot matrix or discrete unit array (no container box) and flip the exact numerator dots in a rapid `0.008s` stagger sweep synced with a giant counter. | Cache hit rates, probability, error rates, sampling |
| **`kinetic-statement`** | 1–4 massive words filling 60–80% width, one hero word in accent color, entering via mask wipe or crisp slam (`slamWord` / `maskReveal`), holding dead still for reading, exiting fast. | Cold-open hooks, sharp conceptual pivots, closing takeaway |
| **`pause-guess`** *(optional)* | Present an edge case and hold **3.0s** with a minimal hairline SVG countdown ring + 3 real ticks (`data-hold="true"`) before striking the wrong guess and revealing the true outcome. | Counterintuitive edge cases where prediction deepens retention |
| **`visual-callback`** *(optional)* | Pull back the single stage to highlight 3 milestones along the already-drawn path in causal order (or show 3 borderless miniature SVG replays—never heavy numbered cards). | Consolidating multi-step mechanisms cleanly before outro |

Reference golden starter implementations in `<skill-dir>/assets/examples/`:
- `one-stage-mechanism.html`, `rescale-curve.html`, `kinetic-polarity-twist.html`, `math-morph-stage.html`.

## 4. Camera grammar (calm authority + sharp accents)

Camera moves are punctuation—not wallpaper. Declare `camera` per beat (`hold`, `push`, `pull`, `glide`, `punch`, `slam`, `whip`, `cut`):

- **Hold when the subject moves or text is read (`hold`):** When a curve draws itself, a packet travels, or a viewer reads a line, keep the camera steady. Still camera != static video.
- **Smooth for transitions, fast only for accents:** Use `push` / `glide` (`0.6–1.2s`, `sine.inOut`) to guide focus and `pull` (`0.8–1.4s`, `expo.out`) to reveal the whole model. Reserve `punch` / `slam` / `whip` (`0.18–0.32s`) strictly for reveals, twists, and key numbers (**<= 1/3 of beats**).
- **Push-and-breathe (no tunnel zoom):** Never stack 3 consecutive inward pushes (`push` / `punch`). Follow a push with a `hold`, `glide`, or `pull` back to full context.

## 5. Easing, 39% Overlap Law, and Typography Discipline

| Role | Ease | Timing | Rule |
| --- | --- | --- | --- |
| **Arrival / mask reveal** | `expo.out` / `power4.out` | `0.35–0.50s` | Long decelerating tail; never repeat generic `y: 24` fade-up. |
| **Camera glide / morph / polarity flip** | `sine.inOut` / `expo.inOut` | `0.40–0.90s` | Smooth acceleration and deceleration across stage changes. |
| **Exit / clear** | `power3.in` | `0.18–0.26s` | 40–50% faster than entrance; one accelerating sweep. |
| **Geometric pop / contact** | `back.out(1.4)` | `0.24–0.34s` | Scale/position only; **opacity and color never bounce**. |
| **Constant flow / countdown** | `none` (linear) | Beat-matched | Strictly for physical packet travel, curves, or timers. |

- **39% Keyframe Overlap Law:** For two-stage element moves (e.g., slide in then lift to make space), nest `#outer` and `#inner` wrappers and start stage 2 at **61% of stage 1** (`HFBeat.overlapStages`) with `expo.inOut` so velocity never stalls to zero.
- **Landed text stays dead still:** Once a headline or label settles, zero drifting scale or wobble until clean exit. Vary entrances within one film: `maskReveal`, `blurReveal`, `slamWord`, animated underline/strike, or `countUp`. For CJK/ligature scripts, animate by phrase or line mask—never split joined scripts by character.
- **Pre-payoff breath:** Hold `0.3–0.6s` of stillness right before the central twist or reveal so the payoff hits harder.
- **Render-time motion blur:** Add `data-motion-blur="on"` only on fast-sweeping whip/zoom containers (>60px/frame), and opt crisp text subtrees out with `data-motion-blur="off"`.

## 6. Minimalist Poster Cover (`<slug>-cover.png`)

Compose `<project>/cover.html` as a stark high-CTR poster directly on the film's clean ground (**zero rounded card containers, zero fake corner badges, zero radial neon blobs**):

1. **Bold hook headline:** 2–3 tight lines, `>= 104px` (16:9) or `>= 124px` (9:16), max 5–7 words or 6–8 CJK chars per line, max 1 accented word expressing tension or paradox.
2. **One sculptural minimalist diagram:** Clean high-contrast vector geometry (e.g., bold curve breaking an axis, single split node, stark before/after contrast) directly on the ground occupying 40–50% of the canvas.
3. **Architectural breathing margins:** `>= 100px` all sides in 16:9; `>= 90px` X, `>= 180px` top, `>= 160px` bottom in 9:16; single stacked column in 9:16. Validated by `scripts/cover_render.mjs`.
