---
name: render
description: Produce a viral-grade, voice-synced teaching video bundle (MP4, SRT captions, standalone cover PNG, and editable HyperFrames project) under courses/<topic>/<slug>/assets/ in one pass.
disable-model-invocation: true
argument-hint: "Optional: mechanism or <topic>/<slug>, plus --aspect 9:16 or --silent"
---

# Render

Turn the specific mechanism, state transition, or misconception from the current conversation into a broadcast-grade, one-shot teaching video bundle under `courses/<topic>/<slug>/assets/`:

- `courses/<topic>/<slug>/assets/<slug>.mp4` — deterministic 30fps H.264 video (`1920x1080` default; `1080x1920` with `--aspect 9:16`), mastered to `-14 LUFS / -1.5 dBTP` (or silent with `--silent`)
- `courses/<topic>/<slug>/assets/<slug>.srt` — word-aligned subtitle track
- `courses/<topic>/<slug>/assets/<slug>-cover.png` — independently composed high-CTR cover image
- `courses/<topic>/<slug>/assets/<slug>-project/` — persistent, editable HyperFrames project (`index.html`, `compositions/`, `assets/`, `facts.md`, `SPEC.md`, `beats.json`, `REVIEW.md`)

Match the narration and on-screen language automatically to the learner's conversation (English, Chinese, or bilingual) using the local zero-cost offline stack. Run autonomously end-to-end without stopping for intermediate approvals unless the topic itself is missing or ambiguous.

## 1. Resolve sticking point, destination, and local studio stack

1. Identify from the conversation (and any argument passed) **the single causal mechanism or misconception** to explain, plus optional `--aspect 9:16` or `--silent`. If nothing has been discussed and no topic was given, ask what mechanism to animate and stop.
2. Resolve `<topic>` and `<slug>`:
   - Use any explicit `<topic>/<slug>` argument first.
   - Otherwise inspect `courses/*/plan.json` for `"status": "active"` and pick its `"status": "active"` node (or the node matching the discussed objective).
   - Otherwise infer kebab-case `<topic>` and `<slug>` from the conversation (reusing an existing `courses/<topic>/` folder when it fits). Ask once only if ambiguous.
3. Read `courses/<topic>/profile.md` when present so the film directly dismantles any recorded wrong mental model.
4. Verify local tooling (`hyperframes doctor --json`). If `~/.cache/teach-render/venv/bin/python` or cached fonts/models are not provisioned yet, run the one-time local setup script:
   ```bash
   bash <skill-dir>/scripts/setup_env.sh
   ```
   Use `$HOME/.cache/teach-render/venv/bin/python` (`PY`) for all Python scripts below.

**Done:** `<topic>`, `<slug>`, concrete sticking point, output format (`16:9` or `9:16`), and local studio cache are ready.

## 2. Story, truth ledger, and numeric SPEC (Gate 1)

Read [references/pedagogy.md](references/pedagogy.md), [references/viral-grammar.md](references/viral-grammar.md), [references/visual-archetypes.md](references/visual-archetypes.md), and [references/spec-and-banned.md](references/spec-and-banned.md).

1. Query the bundled viral recipe library for 1-2 matching hooks, morphs, or visual proof recipes:
   ```bash
   "$PY" <skill-dir>/scripts/recipe_search.py "<mechanism or device>" --limit 5
   ```
2. Choose **one** visual archetype (`3b1b-chalkboard`, `vox-editorial-collage`, `kurzgesagt-physical`, `paper-and-ink-lab`, or `obsidian-spatial-3d`) matching the subject, and scaffold the persistent project:
   ```bash
   node <skill-dir>/scripts/scaffold_project.mjs courses/<topic>/<slug>/assets/<slug>-project \
     --aspect <16:9|9:16> --archetype <archetype> --title "<short title>"
   ```
3. Inside `<project>/`, author the four planning files before building scenes:
   - `facts.md`: every claim, number, state transition, worked example value, and recorded misconception verified from the source.
   - `STORYLINES.md`: 3 genuinely distinct storylines (different world x narrative device x camera form), then auto-select the strongest one for stranger 1-watch clarity.
   - `SPEC.md`: every visual/motion choice written as exact numbers (`GOAL`, `OUTPUT`, `ARCHETYPE`, `LOOK`, `OBJECTS`, `MOTION`, `SOUND`, `TECHNIQUE_FLOOR`, `BANNED`, `SHOTS`).
   - `beats.json`: the 6-act beat script (`hook` -> `world` -> `mechanism` -> `pause-guess` -> `recap` -> `outro`), `termMap` (One Thing per Term with `worldObject` and `worldVerb`), `onScreenTerms`, `layout`, `treatment`, `sfx`, and optional `tts_text` pronunciation overrides for technical symbols/acronyms.
4. **Run Gate 1 (Cognitive & Technique Floor):**
   ```bash
   "$PY" <skill-dir>/scripts/script_check.py <project>
   ```
   Fix every `BLOCK` (jargon in line 1, unmapped/unspoken screen terms, static-card ratio > 1/3, repeated adjacent layouts/treatments, missing morph/zoom-through/pause-guess/postcard-recap) and weigh every `REVIEW` item until Gate 1 exits `0`.

**Done:** `facts.md`, `STORYLINES.md`, `SPEC.md`, and `beats.json` pass Gate 1 with 0 BLOCKs.

## 3. Voice-as-clock synthesis, alignment, and audio mastering (Gate 2)

Read [references/sound-craft.md](references/sound-craft.md).

1. Synthesize narration (local zero-cost Kokoro-82M / bilingual Edge-TTS fallback, or reading-pace clock with `--silent`), align word timestamps via local Faster-Whisper, and export `<slug>.srt`:
   ```bash
   "$PY" <skill-dir>/scripts/tts_and_align.py <project> \
     --srt-out courses/<topic>/<slug>/assets/<slug>.srt [--silent]
   ```
2. **Run Gate 2 (Whisper round-trip intelligibility):**
   ```bash
   "$PY" <skill-dir>/scripts/heard_check.py <project>
   ```
   If any technical term or acronym drops below threshold, test phonetic respellings with:
   ```bash
   "$PY" <skill-dir>/scripts/heard_check.py --saytest "<term>" --candidates "<opt1>,<opt2>" --lang <en|zh>
   ```
   Update `tts_text` in `beats.json` and re-run `tts_and_align.py` until Gate 2 passes.
3. Compile the voice clock into `assets/beats.js`:
   ```bash
   node <skill-dir>/scripts/beat_compiler.mjs <project>
   ```
4. Master causal Foley SFX (auto-rotated variants aligned `+1 frame` after visual impact) + mood BGM (15 dB vocal ducking, extra `-6 dB` Pause-to-Guess pocket, 2.0s resolving fade) to `-14 LUFS / -1.5 dBTP` (skip in `--silent` mode):
   ```bash
   "$PY" <skill-dir>/scripts/audio_master.py <project> --wire-html
   ```

**Done:** exact voice-clock `assets/beats.js`, `<slug>.srt`, and `-14 LUFS` `assets/audio/master.wav` are locked before animating.

## 4. Author deterministic scenes and cover

Read [references/motion-craft.md](references/motion-craft.md) and [references/hyperframes-contract.md](references/hyperframes-contract.md).

1. Reuse and adapt building blocks from `<skill-dir>/assets/blocks/` (`misconception-strike`, `pause-guess-clock`, `postcard-recap`, `state-machine`, `data-pipeline`, `equation-stage`, `code-diff`, `visual-stat-grid`, `morph-container`, `title-sting`) and helpers from `assets/rig/beat-runtime.js` + `assets/rig/motion-primitives.js` (and `hyperframes catalog --on-device` when extra effects help).
2. Author one scene per `<template>` file under `<project>/compositions/` and mount sequential scene hosts on track 1 in `<project>/index.html`:
   - Key **every** tween to `clock.T(beatId)`, `clock.E(beatId)`, `clock.S(beatId)`, `clock.P(beatId, frac)`, or `clock.B(beatId, "keyword")`—never hardcode raw timeline seconds.
   - Apply the **39% keyframe overlap law** (`HFBeat.overlapStages`) on multi-stage element moves, role-based eases (`expo.out` land, `power3.in` fast exits), dead-still landed titles, and `data-motion-blur="on"` only on fast-sweeping scenes.
   - Ensure Frame 0 (`t = 0`) is already visually grounded and legible as a thumbnail—never blank.
3. Sync exact scene windows and root `data-duration` into `index.html`, and verify 100% of beat/word anchor calls resolve:
   ```bash
   node <skill-dir>/scripts/beat_compiler.mjs <project> --sync-html --check
   ```
4. Update `<project>/main.motion.json` with concrete `appearsBy`, `before`, `staysInFrame`, and `keepsMoving` assertions for key heroes.
5. Author `<project>/cover.html` using the film's exact palette, display font, bold tension hook (`>=96px` in 16:9, `>=120px` in 9:16), and core visual paradox diagram (independent layout—never a cropped still).

**Done:** all scenes, `index.html`, `main.motion.json`, and `cover.html` are authored with 0 unresolved beat anchors.

## 5. Five-gate verification and bounded visual self-repair (Gates 3, 4, 5)

Read [references/review-rubric.md](references/review-rubric.md).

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
   - Perform the **Stranger Blind Test** on `review-beats.jpg`, check cut continuity on `review-seam-NN.jpg`, check mobile legibility on `review-phone.jpg`, and hunt every item in `SPEC.md` `BANNED`.
   - Log findings in `P0 / P1 / P2` single-line format (never score out of 10). Fix all P0s and high-impact P1s, re-run `motion_gate.mjs`, and re-snapshot only modified scenes. Cap repair loops at **2 passes**.

**Done:** Gates 1-5 pass with 0 open P0 defects and verified `<slug>-cover.png`.

## 6. Final delivery render, post-render audit, and report

1. Render the final delivery MP4 directly to the course assets path:
   ```bash
   hyperframes render <project> --quality delivery \
     -o courses/<topic>/<slug>/assets/<slug>.mp4
   ```
2. Run final post-render checks on the delivered MP4:
   - `ffprobe`: confirm non-empty file, exact dimensions (`1920x1080` or `1080x1920`), `30fps`, and duration matching `cues.json`.
   - `node <skill-dir>/scripts/motion_gate.mjs <project> --mp4 courses/<topic>/<slug>/assets/<slug>.mp4` (dual-metric MAD dead-time sweep on decoded video frames).
   - `hyperframes audio courses/<topic>/<slug>/assets/<slug>.mp4 --json` (unless `--silent`): confirm integrated loudness in `-16` to `-13 LUFS` and true peak `<= -1.0 dBTP`.
3. Write `<project>/REVIEW.md` summarizing the winning storyline, rejected alternatives, Gate 1-5 metrics, what was measured vs visually checked (explicitly noting audio was measured, not auditioned by ear), and any intentional warnings kept. Keep `<project>/` intact for future editing (`hyperframes preview <project>`).
4. Report the four output paths (`<slug>.mp4`, `<slug>.srt`, `<slug>-cover.png`, `<slug>-project/`), duration, archetype, measured loudness, and a one-line summary of the causal transition explained.
