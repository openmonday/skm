# Visual Director Review Rubric and 5-Gate Self-Repair Protocol

To deliver a viral-grade teaching video on the first try without pestering the learner for repeated fix cycles, act as a harsh motion director—never a proud author—before final rendering.

## 1. The 5 Automated Gates (run in strict order)

| Gate | Command | Pass Condition |
| --- | --- | --- |
| **Gate 1 · Cognitive & Script** | `python3 <skill>/scripts/script_check.py <project>` | `0` BLOCKs (`facts.md` present, every screen term spoken, zero jargon in line 1, every term mapped to 1 world object, Technique Floor satisfied) |
| **Gate 2 · Voice & Anchor** | `python3 <skill>/scripts/heard_check.py <project>` + `node <skill>/scripts/beat_compiler.mjs <project> --check` | Zero dropped/garbled words in Whisper/Parakeet round-trip; `100%` of `T()`/`E()`/`B()` scene references resolve cleanly |
| **Gate 3 · Contract & Craft** | `hyperframes check <project> --json` | `0` errors; every craft warning (`line_unread`, `dead_stretch`, `text_below_floor`, `first_frame_empty`, `film_silent`, `blank_span`) resolved or explicitly justified |
| **Gate 4 · Pixel, Density & Sync** | `node <skill>/scripts/motion_gate.mjs <project>` | Zero hardcoded-frame cheats (`shiftcheck +2s` clean); dual-metric MAD dead-time `<= 3.0s`; timeline event gap `<= 3.0s`; word-anchored visual response confirmed (`wordsync`); zoom-seam center `<= 30px` & size `<= 10%` |
| **Gate 5 · Visual Director & Cover** | `hyperframes snapshot <project> --review --json` + `hyperframes keyframes <project> --shot ...` + `node <skill>/scripts/cover_render.mjs <project>` | All three review sheets inspected visually (`review-beats.jpg`, `review-seam-NN.jpg`, `review-phone.jpg`); zero P0 defects open; cover passes geometric audit |

## 2. How to inspect the three `--review` sheets

Open and examine all three generated sheets inside `<project>/.hyperframes/artifacts/snapshots/<latest>/`:

1. **`review-beats.jpg` (Story & Stranger Blind Test):**
   - Describe every beat frame in one plain sentence **as a stranger who has never read your code**. Name every visible object. Any object that requires explaining ("those two rectangles are locks") is an automatic **P0**—redraw it so it reads unmistakably on sight.
   - Read the beat frames strictly in order with words mentally covered: does the visual progression tell the causal mechanism on its own?
   - Compare every frame against `SPEC.md` `OBJECTS` and `BANNED`. Flag any default AI tell that crept in.
2. **`review-seam-NN.jpg` (Cut Continuity, `-0.2s` to `+0.2s`):**
   - Check every scene cut for sudden background flashes, colliding labels, elements popping on before/after the seam, or misaligned morph/zoom carriers.
3. **`review-phone.jpg` (Mobile Legibility at 360px wide):**
   - Every piece of text meant to be read must remain sharp and effortless at 360px width. Any squint-sized diagram label or crowded caption is a **P0**.

For complex hero moves (morphs, arcs, zoom-throughs), also inspect a motion trail with:
```bash
hyperframes keyframes <project> --shot <project>/.hyperframes/motion-hero.png --selector '#hero-id'
```

## 3. Defect logging format (never score out of 10)

Numeric 1-10 self-scores hide problems. Write every defect as one surgical line:

```text
[P0|P1|P2] t=14.2s | s03-mechanism (#node-b) | label overlaps packet arrow at 360px -> move label 44px above track & bump to 30px | keep packet travel path unchanged
```

Priority tiers:
- **P0 (Blocker — must fix):** Unreadable text at 360px, unrecognizable object in stranger test, factual error, broken seam/blank frame, missing sound, banned AI cliché in hero shot, clipped/overlapping primary text.
- **P1 (High-value polish — fix if quick and clean):** Dead stretch >2.8s, weak payoff contrast, abrupt entrance/exit, repetitive layout feel.
- **P2 (Optional):** Minor spacing micro-tweaks.

## 4. Fresh-eyes Critic pass & bounded repair loop

- If your harness supports spawning an isolated sub-agent, pass it **only** `SPEC.md`, `facts.md`, and the three `--review` image sheets, asking strictly for P0/P1 lines in the exact format above. Keep all edits in the main agent.
- Fix **every P0** and high-impact P1 in strict priority order: **factual accuracy -> readability/text -> timing/seams -> visual craft**.
- Re-run `hyperframes check --json`, `motion_gate.mjs`, and snapshot only the modified moments (`--at` / `--composition`) to confirm fixes hold.
- Cap visual repair iterations at **2 targeted passes** (stop early once 0 P0s remain). If a frame feels cluttered, delete one third of competing motion and keep only the movement leading the eye.

## 5. Post-render verification & `REVIEW.md`

After `hyperframes render --quality delivery -o <abs-mp4>` completes:

1. Verify dimensions (`1920x1080` or `1080x1920`), `30fps`, non-zero size, and exact duration with `ffprobe`.
2. Verify audio loudness (`-16` to `-13 LUFS`, true peak `<= -1.0 dBTP`) and transient presence with `hyperframes audio <abs-mp4> --json` (unless `--silent`).
3. Write `<project>/REVIEW.md` recording:
   - Chosen archetype, winning storyline (and the 2 rejected alternatives in one line each),
   - Gate 1-5 results (exact measured counts/loudness/duration),
   - What was measured programmatically vs visually inspected vs not auditioned by ear,
   - Any warnings intentionally kept (with reason) and the single weakest shot for optional future editing in HyperFrames Studio.
