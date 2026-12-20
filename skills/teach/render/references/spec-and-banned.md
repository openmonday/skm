# Numeric SPEC, Fact Ledger, BANNED List, and Technique Floor

Adjectives ("clean", "dynamic", "modern", "engaging") are where generic AI defaults hide. Before writing a single scene HTML file, commit four planning artifacts inside `<project>/` so every creative and factual decision is verifiable as numbers.

## 1. `facts.md` (truth ledger — write first)

List every mechanism step, invariant, number, code snippet, and counterexample that will appear on screen or in narration:

```markdown
# Facts Ledger: <topic>/<slug>

- **Core mechanism (1 sentence):** <the exact causal rule a newcomer should retell>
- **Recorded learner misconception (`profile.md`):** <wrong model to dismantle, or "none">
- **Worked example input:** <concrete value/payload carried from Act 1 to Act 6>

| ID | Claim / State Transition | Concrete Value Shown | Verification Source |
| --- | --- | --- | --- |
| F1 | ... | `seq=104, ack=105` | conversation / code / textbook rule |
```

Rule: **If a number or claim is not verified in `facts.md`, it does not enter the script or diagram.** Mark any simplified teaching number explicitly as `illustrative`.

## 2. Internal 3-Storyline selection (`STORYLINES.md`)

Draft three genuinely different film concepts in words (not three titles on one slideshow). Each combines a distinct **World**, **Narrative Device**, and **Camera Form**:

- **Narrative Devices:** Paradox First, Broken Prediction vs Real Output, The Object Is the Explanation, Result First then Rewind, One Payload Across Stages, Scale Zoom Through Layers.
- **Camera Forms:** One Continuous Morphing Stage, Object-to-Object Chain, Endless Dive/Zoom-Through, Flight Through One Spatial World, Split-to-One Collapse, Match-Cut Carrier.

Pick the single storyline that maximizes **(a) stranger 1-watch clarity**, **(b) concrete visual causality**, and **(c) fit for the learner's misconception**. Save all three in `<project>/STORYLINES.md` with a one-line rationale for the winner (do not interrupt the learner to ask unless the topic itself is missing).

## 3. Numeric `SPEC.md` (single source of truth for build & review)

Write `<project>/SPEC.md` with every visual and motion choice expressed as concrete numbers:

```markdown
# SPEC: <slug>

- **GOAL:** <1 sentence: the exact causal insight the learner can explain back>
- **OUTPUT:** 1920x1080 (or 1080x1920), 30fps, target ~60s (driven by voice clock), language=<en|zh|bilingual>
- **ARCHETYPE:** <3b1b-chalkboard | vox-editorial-collage | kurzgesagt-physical | paper-and-ink-lab | obsidian-spatial-3d>
- **LOOK:** ground=#..., surface=#..., ink=#..., accent=#..., error=#..., display="<font> 800 84px", label="<font> 600 32px", mono="<font> 500 28px", texture=<name>
- **OBJECTS:** <For each key visual object, define its physical shape, proportions (% of frame), material/border/fill, and what state change it performs so a stranger recognizes it without explanation>
- **MOTION:** arrival=expo.out 0.45s, exit=power3.in 0.25s, overlap=39%, stagger=0.07s, motionBlur=<scenes using data-motion-blur="on">
- **SOUND:** voice=<engine/voice>, bgm=<track> (-16dB ducked), sfx=<causal hits mapped per beat>, master=-14 LUFS / -1.5 dBTP
- **TECHNIQUE_FLOOR:** morph=<beat_id>, zoom_through=<beat_id>, misconception_strike=<beat_id>, pause_guess=<beat_id>, postcard_recap=<beat_id>, static_card_ratio=<x/N <= 0.33>
- **BANNED:** <baseline banned defaults below + any domain-specific cliche to exclude>
- **SHOTS:**
  - `b01` [act=hook, layout=paradox-stage, treatment=misconception-strike]: ...
  - `b02` [act=world, layout=growing-diagram, treatment=step-draw]: ...
```

## 4. `BANNED` by default (reject on sight)

Every `SPEC.md` inherits this mandatory ban list unless the topic explicitly requires one item:

1. **Dark void with tiny floating UI cards** (hero objects must command 35-65% of the frame with intentional spatial grounding).
2. **Decorative particle clouds, generic neon glow blooms, or HUD corner brackets** that carry zero explanatory meaning.
3. **Bullet-point slides or three feature cards in a row.**
4. **Uniform `opacity: 0, y: 24 -> opacity: 1, y: 0` fade-and-slide-up** repeated across scenes.
5. **Idle wobble / breathing / floating sine loops** standing in for real motion while a beat waits.
6. **Whole finished diagram dumped on Frame 1** with a pointer merely highlighting pieces.
7. **Docked persistent corner logos or watermarks.**
8. **Visible `0%` / `0` counters sitting on screen before they start counting.**
9. **Full prose sentences on screen repeating the spoken narration verbatim.**
10. **Generic icons inside circles** instead of the real mechanism's parts.

Whenever visual review spots any banned default sneaking into a frame, add the specific instance to `SPEC.md`'s `BANNED` line and replace it before rendering.

## 5. Technique Floor (Anti-Slideshow Gate)

Passing `hyperframes lint` does not prevent a boring slideshow. Declare `layout` and `treatment` on every beat in `beats.json` and satisfy every floor rule (enforced automatically by `scripts/script_check.py`):

- **Static-card cap:** Beats using `card`, `side-by-side`, or `title-card` layouts must be **<= 1/3** of total beats.
- **No consecutive repeats:** No two adjacent beats may share the exact same `layout` or `treatment`.
- **Mandatory signature techniques (each >= 1 per film):**
  1. `morph` — one primary container or geometric object continuously reshapes into the next conceptual state without a cut.
  2. `zoom-through` — sustained camera push into a detail obeying the **Zoom-in Contract**: pushing into an object promises the payoff is INSIDE it, so it must end in either (a) a full-frame hold with callouts drawn directly on it, or (b) isolating a carrier element into the next beat. Never push into an element and hard-cut to an unrelated scene.
  3. `misconception-strike` or `visual-stat-proof` — either strike through a wrong prediction beside the real result, or visualize a quantitative fact across concrete discrete units.
  4. `pause-guess` — 3.0s ticking prediction hold before revealing the twist.
  5. `postcard-recap` — miniature visual callbacks of 3 earlier frames (never brand-new recap art).
