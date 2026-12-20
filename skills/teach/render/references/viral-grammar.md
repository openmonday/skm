# Viral Explainer Visual Grammar

Synthesized from frame-by-frame analysis of 418 high-performing AI- and code-built explainer and motion-graphics videos. Use these patterns to turn an accurate lesson into a share-worthy film without sacrificing pedagogical clarity.

## 1. Benchmarks that separate viral films from dry tutorials

| Dimension | Viral Explainer Target | Why It Matters |
| --- | --- | --- |
| **Hook window** | First **0-3.0s** | Frame 0 acts as the social/player thumbnail. Never open on black, a bare title card, or "Today we will learn...". |
| **Audio presence** | **Voice + SFX + ducked BGM** | Across viral datasets, 94% carry music and 91% carry sound effects. Silence signals an unfinished draft. |
| **Visual beat density** | New discrete visual event every **1.5-3.0s** | Explainers average ~2 scene cuts per 10s, with internal staged reveals every <=3.0s so the eye never stalls. |
| **Signature moment** | At least **1 continuous Morph** | Single-shape morphs (one container, graph, or mechanism reshaping into the next without a hard cut) are heavily over-represented in top-ranked videos. |
| **Focal discipline** | **1 active focal motion** at a time | 25% of viewer criticisms cite visual clutter. Keep one hero moving while supporting context waits calmly. |
| **Readability floor** | **>= 2.6% of short side** (min ~28px at 1080p) | 42% of viewer criticisms cite text that is too small or vanishes too fast on mobile screens. |
| **Ending craft** | Settled final takeaway + **2.0s hold/fade** | 8% of videos lose polish on an abrupt cut at the last spoken syllable. |

## 2. Six proven 0-3s hook templates

Choose the hook that best fits the learner's sticking point:

1. **Visual Paradox / Physical Surprise (53% of top hooks):** Perform an unexpected physical action on the subject in frame 1 (e.g., slice a chunk out of a QR code and watch it still scan; feed two identical inputs and watch opposite outputs emerge).
2. **Felt Problem / Broken Prediction (17%):** Open directly inside the messy error state the learner recognizes (red deadlock loop, race-condition overwrite, stack overflow cascade) before asking why.
3. **Instant Result-First Demo (14%):** Play the clean working payoff for 2 seconds, then freeze and pull the camera back: "Wait—how did that happen without locking?"
4. **Bold Contrast Claim (9%):** Put a common myth in oversized display type, snap a physical strike-through across it on a sharp impact SFX, and reveal the real rule underneath.
5. **High-Tension Question with Concrete Input (5%):** Put the actual input payload on screen ("How does `GET /orders/42` survive 10,000 writers?").
6. **Constraint Countdown (2%):** Frame the exact mechanism and time budget upfront ("One pointer swap explains lock-free queues in 60 seconds.").

## 3. High-retention visual devices worth stealing

Query `scripts/recipe_search.py` against `assets/data/viral-recipes.jsonl` before storyboarding to pull exact timings, eases, and audio pairings for:

- **Single-shape UI / diagram morph:** Keep one master frame and animate width, height, radius, and internal layout from State A to State B while elements crossfade inside it.
- **Visual stat proof:** Never write "80% cache hit". Draw a 10x10 grid of 100 request cells and flip 80 of them into bright hits in a crisp 0.9s stagger sweep.
- **Infinite scale zoom:** Travel continuously from macro system -> node -> memory slot -> single bit with an edge scale ruler updating units dynamically.
- **Light / dark polarity flip:** Flip the entire canvas polarity (warm paper <-> deep obsidian) once at the central conceptual twist so viewers physically feel the paradigm shift.
- **Orb / node collapse (clutter to clarity):** Pull a chaotic tangle of inputs into one glowing focal node, land a sub-drop impact, and expand into the clean underlying invariant.
- **Exponential branching / fan-out:** Show 1 -> 2 -> 8 -> 32 nodes expanding alongside a live numeric counter to make complexity (`O(2^n)` vs `O(log n)`) visceral rather than algebraic.
- **HUD telemetry chrome (restrained):** Crisp monospace live values (`step 04`, `ptr = 0x1A`, `retries = 2`) anchored directly beside the mechanism rather than in detached tables.
- **Pattern break:** Establish two expected steps in a tight rhythm, then break the pattern on step three with the exact edge case that explains why the naive solution fails.

## 4. Searching the local viral recipe index

Run the bundled recipe search tool during planning to inspect concrete verified patterns:

```bash
python3 <skill-dir>/scripts/recipe_search.py "morph" --limit 5
python3 <skill-dir>/scripts/recipe_search.py "misconception" --category hook
python3 <skill-dir>/scripts/recipe_search.py --stats
```

Borrow 1 to 2 concrete techniques per film and record them in `SPEC.md` so every visual device serves the causal explanation instead of bloating the frame.

## 5. Top failure modes to eliminate before render

1. **Text too fast or tiny (42% failure rate):** Enforce phone-width legibility (`review-phone.jpg` at 360px wide) and hold every readable caption/callout at least `0.5s + 0.3s * words` (or `0.5s + 0.14s * CJK chars`).
2. **Simultaneous clutter (25% failure rate):** Maximum one primary focal element, two staggered supporting elements, and zero decorative filler per beat.
3. **Abrupt cold start or cliff-edge ending:** Never start mid-jargon on frame 0; never chop audio/video at the final syllable without a 1.5-2.0s resolving tail.
4. **Slideshow drift:** Never string together static cards with gentle Ken Burns drift; use physical state changes, morphs, and causal camera pushes.
