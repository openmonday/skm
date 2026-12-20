---
name: render
description: Turn a coding question, computer-science mechanism, tool or framework into a watchable teaching video (short or multi-chapter long-form). Delivers a narrated or silent MP4 with embedded chapter markers, SRT captions, Bilibili/YouTube chapter timestamps, poster PNG, and a zero-copy editable project.
disable-model-invocation: true
argument-hint: "Optional: topic, question, or <topic>/<slug>; plus --dark, --aspect 9:16, --fps 30, --motion-blur, or --silent"
---

# Render

Deliver a complete teaching video. Show the cause, let the learner predict the effect, then verify the result on screen.

## Scope and paths

- **Subject:** take the topic or question from the argument first; else the current conversation's sticking point; else an active node in `courses/*/plan.json` when one fits. Read `courses/<topic>/profile.md` or nearby `notes/<topic>/` if present to match the learner's language and level. Ask only when the topic is genuinely unknown.
- **Paths:** `R` is this skill's directory, `A=courses/<topic>/<slug>/assets` (or a user-specified output folder), `P=$A/<slug>-project`.
- **Zero-copy project:** `P` holds **only** lightweight source files (`video.json`, `chapters/*.html`, `cover.html`). Fonts, JS libraries, runtime rig, TTS audio, and intermediate renders live in `${RENDER_CACHE:-$HOME/.cache/render}` and are hardlinked on demand during builds.
- **Environment check:** before the first build on a machine, verify `hyperframes --version` and `~/.cache/render/vendor/gsap.min.js`. If missing, run `bash "$R/scripts/setup_env.sh"` once.

## 1. Verify the truth and divide into natural chapters

Run real code or compute exact values before writing a single line of narration. Never invent plausible outputs or fake traces.

Start a new chapter when a sub-question reaches a natural payoff and the next question needs a different view. Stop when the original question has an answer the viewer can verify.

Read [cinematography](references/cinematography.md) and [chapters and audio](references/chapters-and-audio.md).

## 2. Scaffold and lock the voice clock

Start with light editorial paper. Pass `--dark` to flip its tokens. Set `themeOverrides` in `video.json` for individual colors. Use `--chapters` to scaffold the planned chapter count.

```bash
node "$R/scripts/render.mjs" init "$P" \
  --title "<question or topic>" \
  --aspect 16:9 \
  --fps 60
```

Write `$P/video.json` with all chapters and spoken lines (see [video.json schema](references/chapters-and-audio.md#videojson-schema)), then run `sync` to synthesize speech and measure exact beat/word timings before authoring animations:

```bash
node "$R/scripts/render.mjs" sync "$P"
```

Read the printed `timeline.json` for word timings. Pass `--silent` to both `sync` and `build` or set `"silent": true` in `video.json`.

## 3. Direct each chapter

Follow the [authoring contract](references/authoring-contract.md). Keep the audio-visual split strict: **the screen shows the live state of the object** (geometry, memory, code diff, protocol packets, formulas, nouns and numbers), while **the voice carries the causal explanation**. Never turn chapters into prose slides.

Adapt [code and memory](assets/recipes/code-and-memory.html) or [system flow](assets/recipes/system-flow.html) to the chapter clock. Use `HFStage` for safe-area layout slots, `HFCode` for source edits, `HFUI` for runtime state, `HFSignal` + `HFPlane` for continuous parametric linkage, and `HFCamera` for changes of focus.

Run the Squint Test on Frame 0: one unmistakable protagonist. Reveal each supporting element only when narration invokes it. Let the camera settle before the decisive change.

Before rendering MP4, run the zero-vision-token geometry probe to catch overflows, subtitle-lane collisions, and label overlaps in under a second:

```bash
node "$R/scripts/render.mjs" check "$P" --chapter c01
```

Fix any reported coordinate defects, or capture a climax frame for `cover.html` with `render.mjs hero "$P" --chapter c01` and spot-check visuals with `render.mjs frames "$P" --chapter c01`.

## 4. Build and deliver the complete film

Build the film. Unchanged chapters reuse cached MP4s:

```bash
node "$R/scripts/render.mjs" build "$P" -o "$A/<slug>.mp4"
```

`build` delivers:
- `$A/<slug>.mp4` — H.264 video with **embedded MP4 chapter markers** (playable as progress-bar notches in IINA, mpv, VLC, QuickTime) and a subtle top segmented chapter bar on multi-chapter films
- `$A/<slug>.srt` — merged timed captions across all chapters
- `$A/<slug>-chapters.txt` — `MM:SS Title` chapter list ready for Bilibili / YouTube (multi-chapter films)
- `$A/<slug>-cover.png` — standalone poster rendered from `cover.html`
- `$P/` — clean source-only project

Optionally open live interactive scrubbing in the browser (`render.mjs preview "$P" --chapter c01`), export a lean self-contained portable project (`render.mjs pack "$P" -o "$A/<slug>-portable"`), or clear cached build artifacts (`render.mjs clean "$P"`).

## 5. Revise from feedback

If viewers lose the subject, tighten the opening shot and hide competing context. If a chapter feels stiff, replace static panels and opacity swaps with camera movement and continuous `HFCode` or `HFUI` transitions rather than tweaking easing curves. If viewers miss the cause, expose the intermediate state and extend `pauseAfter`. If a chapter feels disconnected, open on the previous result. Rebuild only the changed chapter and watch it with captions.
