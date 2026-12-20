# Motion Craft and Velocity Continuity

Motion in a teaching video is not decoration—it is the physical representation of causality. Every easing curve, overlap timing, and transition must carry momentum cleanly from one thought to the next.

## 1. Ease by role (never `power2.out` on everything)

| Role | Ease | Timing | Notes |
| --- | --- | --- | --- |
| **Arrival / Landing** | `expo.out` or `power4.out` | `0.38-0.55s` | Long decelerating tail feels weighty and intentional. |
| **Camera push / Color flood / Morph** | `power2.inOut` or `expo.inOut` | `0.45-0.85s` | Smooth acceleration and deceleration across full-stage state changes. |
| **Exit / Clear stage** | `power3.in` | `40-50%` shorter than entrance (`0.18-0.28s`) | Leave in one continuous accelerating sweep; never slide, pause, then leave. |
| **Snappy physical pop (diagram node/badge)** | `back.out(1.4)` or damped spring (`zeta = 0.72-0.82`) | `0.26-0.38s` | Position and scale may overshoot slightly; **opacity and color never bounce**. |
| **Constant travel / progress / packet wire** | `none` (linear) | Beat-matched | Linear belongs strictly to constant physical flow, rotation, or countdown clocks. |

## 2. The 39% Keyframe Overlap Law (zero dead corners)

When a single element executes two stages in sequence (for example: slides into center, then lifts upward to clear room for the mechanism below), starting stage 2 after stage 1 finishes creates a dead zero-velocity frame that looks robotic.

Use nested single-property wrappers (`#outer` for stage 2, `#inner` for stage 1, `#art` leaf) and overlap the two stages:

- **Overlap:** Start stage 2 when stage 1 is **61% complete** (**39% overlap**, valid band `35-45%`).
- **Curve:** Pair with a sharp symmetric S-curve: `cubic-bezier(0.857, 0, 0.143, 1)` or GSAP `expo.inOut` (peak velocity ~7x mean velocity).
- **Result:** Composite speed across the handoff never drops to zero, turning rigid L-shaped steps into organic arcs.
- Helper: use `HFBeat.overlapStages(tl, outerEl, innerEl, ...)` from `assets/rig/beat-runtime.js`.

Apply the same overlap principle between consecutive elements: start element B when element A is **35-50% done** (stagger words `60-110ms`, list/grid items `35-75ms`).

## 3. Nine causal transitions (pick 3-5 per film; never crossfade worlds)

At most one third of beat boundaries should be hard cuts (best reserved for punch-ins inside the same scene). Use transitions motivated by an object already on screen:

| Transition | Exact Mechanism |
| --- | --- |
| **1. Single-shape Morph** | One master container resizes width/height/radius (`0.35-0.55s`, `expo.inOut`) while inner State A blurs out (`0.15s`) and State B sharpens in (`0.18s`). |
| **2. Zoom-through / Dive** | Camera scales `1 -> 3.5-5x` (`power4.in`, `0.55-0.9s`) into the target component (`transformOrigin` pinned to target); next scene arrives from `scale 1.6 -> 1.0` (`expo.out`) on the matching direction. |
| **3. Object becomes world** | A highlighted chip or node expands past frame bounds (`0.6s`, `power2.inOut`) as border-radius collapses to `0` and surrounding scene blurs (`14px`) and fades (`0.25s`). |
| **4. Carry across** | The output artifact shrinks (`1 -> 0.55`) and slides into its slot inside the next stage while the new stage draws around it. |
| **5. Polarity / Color flood** | Keep the hero object anchored at the exact same coordinates while background sweeps dark <-> light (`0.4s`, `power2.inOut`). |
| **6. Whip smear** | Fast lateral/vertical sweep (`0.16-0.26s`) with `data-motion-blur="on"` or directional blur peaking mid-move (`12px -> 0`). |
| **7. Iris from action** | `clip-path: circle(0% at X% Y%) -> circle(150% at X% Y%)` (`0.22-0.35s`, `power3.out`) opening from the exact clicked/triggered node. |
| **8. Dip cut** | Outgoing frame darkens ~35% over 3 frames (`0.10s`) into a crisp cut so the beat boundary feels intentional rather than accidental. |
| **9. Blur swap on one stage** | Ground stays completely locked; old focus blurs out (`0 -> 8px`, `opacity 1 -> 0`, `0.16s`) while new focus sharpens in (`8px -> 0`, `0.18s`). |

## 4. Tactile 12fps element stepping (`vox-editorial-collage` & `paper-and-ink-lab`)

When using collage or hand-inked archetypes, run foreground elements at deterministic 12fps micro-holds (`HFBeat.stepEase("back.out(1.5)", dur, 12)`) while keeping camera pans and zooms smooth at full 30fps. Never author choppy hand-written `tl.set` jumps.

## 5. Title and label discipline

- **Landed titles stay dead still.** Once a headline or diagram label finishes its entrance, hold it completely motionless until its clean exit. Zero creeping scale, zero floating wobble.
- **Vary entrances within one film:** alternate among (a) per-word blur-in (`blur(6px) -> 0`, `0.14s`, `0.07s` stagger, zero translate), (b) ink-fill sweep (light grey -> full ink), (c) mask clip reveal (`clip-path: inset(0 100% 0 0) -> inset(0 0% 0 0)`), (d) highlighter marker wipe beneath key words, and (e) numeric counter roll-up (hidden until counting begins).
- **Script safety:** Never split Arabic, Devanagari, or ligature-joined scripts per character; split by word or animate line-level masks. For CJK display lines, animate per semantic phrase or clean line mask.

## 6. Render-time shutter motion blur (`data-motion-blur`)

HyperFrames v0.10+ supports deterministic shutter smear via `data-motion-blur="on"` on a composition root or specific fast-moving container (`data-motion-blur-shutter="240"` default).

- Enable `data-motion-blur="on"` on scenes with fast lateral whip transitions, zooming elements, or flying packets (>60px/frame displacement).
- Opt static typography subtrees out with `data-motion-blur="off"` so fine text stays razor sharp.
- Always re-run `hyperframes check --json` after enabling motion blur to confirm zero `motion_blur_filter_fallback` or `motion_blur_unverified` issues.

## 7. Anti-stillness vs anti-wobble rule

- A deliberate stillness hold of `0.3-0.75s` right before a major payoff creates tension; a hold of `3.0s` during the explicit `pause-guess` beat must have a visible ticking countdown clock (`data-hold` on quiet deliberate holds).
- Any **unintended stretch > 3.0s** with no discrete timeline event (only a slow camera creep or static frame) is a planning bug caught by Gate 4 (`motion_gate.mjs`). Fix it by adding a staged callout, active pointer movement, or progressive diagram draw—never by adding idle wobble.
