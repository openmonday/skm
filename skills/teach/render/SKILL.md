---
name: render
description: Produce a viral-grade, minimalist, voice-synced teaching video bundle (MP4, SRT captions, standalone poster cover PNG, and editable HyperFrames project) under courses/<topic>/<slug>/assets/ in one pass.
disable-model-invocation: true
argument-hint: "Optional: mechanism or <topic>/<slug>, plus --aspect 9:16 or --silent"
---

# Render

Turn the specific causal mechanism, state transition, or misconception from the current conversation into a broadcast-grade, minimalist, high-visual-impact teaching video bundle under `courses/<topic>/<slug>/assets/`:

- `courses/<topic>/<slug>/assets/<slug>.mp4` — deterministic 30fps H.264 video (`1920x1080` default; `1080x1920` with `--aspect 9:16`), mastered to `-14 LUFS / -1.5 dBTP` (or silent with `--silent`)
- `courses/<topic>/<slug>/assets/<slug>.srt` — word-aligned subtitle track
- `courses/<topic>/<slug>/assets/<slug>-cover.png` — independently composed minimalist poster cover
- `courses/<topic>/<slug>/assets/<slug>-project/` — persistent, editable HyperFrames project (`index.html`, `compositions/`, `assets/`, `facts.md`, `SPEC.md`, `beats.json`, `REVIEW.md`)

Match narration and on-screen language automatically to the learner's conversation (English, Chinese, or bilingual) using the zero-cost local stack. Run autonomously end-to-end without stopping for intermediate approvals unless the topic itself is missing or ambiguous.

## 1. Resolve sticking point, destination, and local studio stack

1. Identify from the conversation (and any argument) **the single causal mechanism or misconception** to explain, plus optional `--aspect 9:16` or `--silent`. If nothing has been discussed and no topic was given, ask what mechanism to animate and stop.
2. Resolve `<topic>` and `<slug>`:
   - Use any explicit `<topic>/<slug>` argument first.
   - Otherwise inspect `courses/*/plan.json` for `"status": "active"` and pick its `"status": "active"` node (or the node matching the discussed objective).
   - Otherwise infer kebab-case `<topic>` and `<slug>` from the conversation (reusing an existing `courses/<topic>/` folder when it fits). Ask once only if ambiguous.
3. Read `courses/<topic>/profile.md` when present so the film directly dismantles any recorded wrong mental model.
4. Verify local tooling (`hyperframes doctor --json`). If `~/.cache/teach-render/venv/bin/python` or cached offline fonts/models are not provisioned yet, run the one-time setup:
   ```bash
   bash <skill-dir>/scripts/setup_env.sh
   ```
   Use `$HOME/.cache/teach-render/venv/bin/python` (`PY`) for all Python scripts below.

**Done:** `<topic>`, `<slug>`, concrete sticking point, output format (`16:9` or `9:16`), and local studio cache are ready.

## 2. Truth ledger, Reality Map, and numeric SPEC (Gate 1)

Read [references/story-and-pedagogy.md](references/story-and-pedagogy.md) and [references/visual-and-motion.md](references/visual-and-motion.md).

1. Choose **one** minimalist high-impact archetype (`obsidian-line`, `swiss-paper`, or `luminous-math`) matching the subject, and scaffold the persistent project with on-demand fonts and libraries (`--libs katex,rough,d3,three` only when genuinely needed):
   ```bash
   node <skill-dir>/scripts/scaffold_project.mjs courses/<topic>/<slug>/assets/<slug>-project \
     --aspect <16:9|9:16> --archetype <obsidian-line|swiss-paper|luminous-math> --title "<short title>"
   ```
2. Inside `<project>/`, author three lean planning files before writing any scene HTML:
   - `facts.md`: every claim, number, worked example value, and recorded misconception verified from the source.
   - `SPEC.md`: every visual, typographic, camera, and motion choice as concrete numbers (`GOAL`, `OUTPUT`, `ARCHETYPE`, `MOTIF`, `LOOK`, `MOTION`, `SOUND`, `BANNED`, `SHOTS`)—explicitly excluding SaaS card walls and decorative clutter.
   - `beats.json`: the beat script (prefer **one continuous growing stage** over choppy scene cuts), `termMap` (`term`, `worldObject`, `worldVerb`), `realityMap` (`realThing`, `visualForm`, `invariant`), `layout`, `treatment`, `camera` (`hold`/`push`/`pull`/`glide`/`punch`/`slam`/`whip`/`cut`), `onScreenTerms`, causal `sfx`, and optional `tts_text` pronunciation overrides.
3. **Run Gate 1 (Truth, Cognitive Load, Expressiveness & Camera Grammar):**
   ```bash
   "$PY" <skill-dir>/scripts/script_check.py <project>
   ```
   Fix every `BLOCK` (jargon in line 1, unmapped/unspoken screen terms, static-card ratio > 1/3, missing continuous spatial transformation, 3 consecutive inward camera pushes) and weigh every `REVIEW` item until Gate 1 exits `0`.

**Done:** `facts.md`, `SPEC.md`, and `beats.json` pass Gate 1 with 0 BLOCKs.

## 3. Voice-as-clock synthesis, alignment, and real CC0 Foley mastering (Gate 2)

Read [references/sound-and-clock.md](references/sound-and-clock.md).

1. Synthesize narration (local offline Kokoro-82M / bilingual Edge-TTS, or reading-pace clock with `--silent`), align word timestamps via local Faster-Whisper, and export `<slug>.srt`:
   ```bash
   "$PY" <skill-dir>/scripts/tts_and_align.py <project> \
     --srt-out courses/<topic>/<slug>/assets/<slug>.srt [--silent]
   ```
2. **Run Gate 2 (Whisper round-trip intelligibility):**
   ```bash
   "$PY" <skill-dir>/scripts/heard_check.py <project>
   ```
   If any technical term or acronym drops below recall threshold, test phonetic respellings with:
   ```bash
   "$PY" <skill-dir>/scripts/heard_check.py --saytest "<term>" --candidates "<opt1>,<opt2>" --lang <en|zh>
   ```
   Update `tts_text` in `beats.json` and re-run `tts_and_align.py` until Gate 2 passes.
3. Compile the voice clock into `assets/beats.js`:
   ```bash
   node <skill-dir>/scripts/beat_compiler.mjs <project>
   ```
4. Mix real recorded CC0 Foley SFX (auto-rotated from `<skill-dir>/assets/audio/sfx/`, aligned `+1 frame` after visual impact; never synthesized oscillator beeps) + optional minimalist BGM (`--bgm none` for pure Voice+Foley clarity, or `--bgm <cached-id|path>` with 15 dB vocal ducking) to `-14 LUFS / -1.5 dBTP` (skip in `--silent` mode):
   ```bash
   "$PY" <skill-dir>/scripts/audio_master.py <project> --wire-html
   ```

**Done:** exact voice-clock `assets/beats.js`, `<slug>.srt`, and `-14 LUFS` `assets/audio/master.wav` are locked before animating.

## 4. Author minimalist deterministic scenes and poster cover

Read [references/hyperframes-and-qa.md](references/hyperframes-and-qa.md). Inspect the golden minimalist patterns in `<skill-dir>/assets/examples/` (`one-stage-mechanism.html`, `rescale-curve.html`, `kinetic-polarity-twist.html`, `math-morph-stage.html`) as your visual quality floor—never fall back to rounded card boxes.

1. Author `<project>/compositions/*.html` (prefer one continuous `<template>` stage reframed with `HFMotion.cameraReframe`, adding separate scene files only on true world changes) and wire scene host(s) on track 1 in `<project>/index.html`:
   - Key **every** tween to `clock.T(beatId)`, `clock.E(beatId)`, `clock.S(beatId)`, `clock.P(beatId, frac)`, or `clock.B(beatId, "keyword")`—never hardcode raw timeline seconds `>= 1.5s`.
   - Use helpers from `assets/rig/beat-runtime.js` (`HFBeat.overlapStages`, `mulberry32`) and `assets/rig/motion-primitives.js` (`maskReveal`, `slamWord`, `blurReveal`, `drawPath`, `travelAlongPath`, `strikeThrough`, `polarityFlip`, `morphTransform`, `cameraReframe`, `countUp`, `exitClean`). Animate GPU properties only—never `width`/`height`/`left`/`top`.
   - Ensure Frame 0 (`t = 0`) is already visually grounded and legible as a thumbnail—never blank.
2. Sync exact scene windows and root `data-duration` into `index.html`, and verify 100% of beat and word anchor references resolve:
   ```bash
   node <skill-dir>/scripts/beat_compiler.mjs <project> --sync-html --check
   ```
3. Update `<project>/main.motion.json` with concrete `appearsBy`, `before`, `staysInFrame`, and `keepsMoving` assertions for key heroes.
4. Author `<project>/cover.html` as a stark minimalist poster directly on the film's ground (bold tension hook `>= 104px` in 16:9 / `>= 124px` in 9:16 + one sculptural hero diagram, zero card wrappers).

**Done:** all scenes, `index.html`, `main.motion.json`, and `cover.html` are authored with 0 unresolved anchors.

## 5. Five-gate verification and bounded visual self-repair (Gates 3, 4, 5)

1. **Run Gates 3 + 4 (Contract, Craft, Event Density <=3.0s, Voice-Locked Shiftcheck):**
   ```bash
   node <skill-dir>/scripts/motion_gate.mjs <project>
   ```
   Fix every `hyperframes check` error, craft warning (`line_unread`, `dead_stretch`, `text_below_floor`, `first_frame_empty`, `film_silent`, `blank_span`), density gap >3.0s, and hardcoded-second suspect until Gate 3+4 exits `0`.
2. **Run Gate 5 (Visual Director Review + Cover Geometry):**
   ```bash
   hyperframes snapshot <project> --review --json
   node <skill-dir>/scripts/cover_render.mjs <project> \
     -o courses/<topic>/<slug>/assets/<slug>-cover.png --aspect <16:9|9:16>
   ```
   Open and inspect all three generated review sheets (`review-beats.jpg`, `review-seam-NN.jpg`, `review-phone.jpg` at 360px phone width) plus `<slug>-cover.png`. For complex hero arcs/morphs, also inspect `hyperframes keyframes <project> --shot <project>/.hyperframes/motion-hero.png --selector '#hero'`.
   - Perform the **Stranger Blind Test** on `review-beats.jpg`, check cut/morph continuity on `review-seam-NN.jpg`, verify mobile legibility on `review-phone.jpg`, and eliminate any `SPEC.md` `BANNED` AI clichés.
   - Log findings in `P0 / P1 / P2` single-line format (never score out of 10). Fix all P0s and high-impact P1s, re-run `motion_gate.mjs`, and re-snapshot only modified scenes. Cap repair loops at **2 passes**.

**Done:** Gates 1–5 pass with 0 open P0 defects and verified `<slug>-cover.png`.

## 6. Final delivery render, post-render audit, and report

1. Render the final delivery MP4 directly to the course assets path:
   ```bash
   hyperframes render <project> --quality delivery \
     -o courses/<topic>/<slug>/assets/<slug>.mp4
   ```
2. Run final post-render audits on the delivered MP4:
   - `ffprobe`: confirm non-empty file, exact dimensions (`1920x1080` or `1080x1920`), `30fps`, and duration matching `cues.json`.
   - `node <skill-dir>/scripts/motion_gate.mjs <project> --mp4 courses/<topic>/<slug>/assets/<slug>.mp4` (dual-metric MAD dead-time sweep + `wordsync` pixel-response audit on decoded frames).
   - `hyperframes audio courses/<topic>/<slug>/assets/<slug>.mp4 --json` (unless `--silent`): confirm integrated loudness in `-16` to `-13 LUFS` and true peak `<= -1.0 dBTP`.
3. Write `<project>/REVIEW.md` summarizing the chosen archetype, core visual motif, Gate 1–5 metrics, what was measured vs visually checked (explicitly noting audio was measured, not auditioned by ear), and any intentional warnings kept. Keep `<project>/` intact for future editing (`hyperframes preview <project>`).
4. Report the four output paths (`<slug>.mp4`, `<slug>.srt`, `<slug>-cover.png`, `<slug>-project/`), duration, archetype, measured loudness, and a one-line summary of the causal transition explained.
