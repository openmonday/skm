# Authoring Contract & CLI Reference

## Chapter HTML Contract

Every `chapters/cXX.html` is a HyperFrames sub-composition wrapped in one `<template>`:
- Keep `<style>`, `<div id="root" data-composition-id="cXX" data-width="..." data-height="...">`, and `<script>` inside the single `<template>`.
- Match the chapter `id` in `video.json`, `data-composition-id`, `window.__CLOCK__.forScene("cXX")`, and `window.__timelines["cXX"]` exactly.
- **Deterministic seeking:** HyperFrames may seek frames in any order across parallel Chrome workers. Never use `Date.now()`, `Math.random()` (use `HFBeat.mulberry32(seed)`), `setTimeout`, `requestAnimationFrame`, or CSS transitions. Draw Frame 0 synchronously before registering the paused GSAP timeline.
- Never put both CSS `transform` and GSAP transforms on the same element.
- Use relative `assets/...` URLs for any custom images placed in `<project>/assets/`. Never make network fetches during render.

## Shared components

The host loads [HFUI](../assets/rig/components.js) and [reactive-stage](../assets/rig/reactive-stage.js) after [HFCamera and HFCode](../assets/rig/camera-and-code.js). Pass a selector or element followed by the options object. Schedule methods on the chapter timeline `tl` at chapter-local seconds `at`. Append `{ duration, ease }` to animated methods. Use zero-based indices for HFUI and one-based line numbers for code. Schedule consecutive writes to a field in chronological order without overlap.

- `HFStage.slots(container, "split" | "center" | "wide-left")`: returns semantic safe-area flex containers (`left`/`right` or `main`) clear of the caption lane so chapters avoid manual pixel coordinates.
- `HFSignal.value(initial)`, `HFSignal.computed(fn)`, `HFSignal.effect(fn)`, `HFSignal.attachTimeline(tl)`: deterministic seekable reactive state. Tween a numeric signal with `sig.to(tl, target, at, { duration, ease })` and derive dependent SVG/Canvas/DOM attributes inside `HFSignal.effect(...)` so forward and backward seeks stay mathematically locked.
- `HFPlane.create(container, { width, height, xRange, yRange, step })`: crisp 2D SVG coordinate plane with `pathFromPoints`, `drawPath`, `reactiveLine(p1Fn, p2Fn, { extend, dashed })`, `reactivePoint(coordFn, { label, color, r, dx, dy })`, and `formula(targetEl, htmlOrLatex, { size, color })`.
- `HFUI.terminal(container, { title, lines, fontSize })`: reserve a string per row. Use `typeCommand(tl, i, at)` or `showOutput(tl, i, at)` per row, then `focusLine(tl, i, at)`.
- `HFUI.memory(container, { slots, baseAddr, stride, pointers, cellWidth, cellHeight })`: pass initial values or a slot count, byte addresses and a pointer map such as `{ head: 0 }`. Use `setSlot(tl, i, value, at)`, `movePointer(tl, name, i, at)` and inclusive `highlightRange(tl, first, last, at)`.
- `HFUI.graph(container, { width, height, nodes, edges })`: nodes use `{ id, x, y, label }` with center coordinates; edges use `{ id, from, to }`. Schedule `revealNode(tl, id, at)`, `drawEdge(tl, edgeId, at)`, `sendToken(tl, edgeId, at)` and `setNodeState(tl, id, state, at)` (`default`, `active`, `dim`, `resolved`, `error`).
- `HFUI.callout(container, { label, value, wrongValue })`: `strikeWrong(tl, at)` crosses out the misconception; `setValue(tl, value, at)` updates the answer.
- `HFUI.plot(container, { width, height, xLabel, yLabel, xDomain, yDomain })`: use increasing `[min, max]` domains and `[x, y]` pairs. `drawCurve(tl, id, points, at)` connects samples; `showPoints(tl, points, at)` marks observations. `rescaleY(tl, newMax, at)` redraws ticks and data together.

Use shell variables such as `--color-ground`, `--color-accent-2` and `--font-display`. Light paper is the default. `"dark": true` flips the palette before `"themeOverrides": { "accent": "#C9522B" }` applies. Noto Sans SC and Noto Serif SC stage only for CJK content.

## Cover Poster Contract (`cover.html`)

- Keep `<div id="cover-root" data-no-timeline="true">` and **never** add `data-composition-id` to `cover.html`.
- Keep the cover visual-first: one dominant visual anchor (a crisp diagram, zoomed UI/code artifact, contrast graphic, or captured `assets/hero-frame.png` from `render.mjs hero`) paired with a bold subject name and a short hook — never paragraphs or explanatory sentences.

## Optical Craft Levers

- **60 fps default:** smooth spring settles, camera pans, and `HFCode` token morphs. Use `--fps 30` only for slow static diagrams or extra-fast drafts.
- **Shutter motion blur (`"motionBlur": true`):** useful for fast spatial sweeps; automatically kept off on `#chapter-rail` and `#caption-rail`. Add `data-motion-blur="off"` on static crisp code plates if needed.
- **4K DPR supersampling (`--resolution 4k` or `--resolution 1440p`):** renders Chrome at higher DPR without changing layout — great for thin SVG hairlines and monospace code.
- **Optional libraries (`"libs": ["katex", "d3", "rough", "three"]`):**
  - `katex` is auto-loaded into the chapter host `<head>`.
  - `d3`, `rough`, and `three` are staged into `assets/vendor/` on demand; load them in the chapter script when needed. For WebGL/Three.js, pass `{ preserveDrawingBuffer: true }`, drive every uniform/camera from a seekable GSAP proxy, and call `gl.finish()`.

## `render.mjs` CLI Reference

All commands run from the workspace root with `R=<path-to-this-skill>`.

### `init` — Create a zero-copy source project
```bash
node "$R/scripts/render.mjs" init "$P" \
  --title "<title>" \
  --aspect 16:9 \
  --fps 60 \
  [--chapters N] [--dark] \
  [--libs katex,d3] [--motion-blur]
```
Creates only `video.json`, `chapters/cXX.html`, and `cover.html`. Zero fonts, JS libraries, or rig files are copied into `$P`.

### `sync` — Synthesize voice, master audio, and compute chapter timings
```bash
node "$R/scripts/render.mjs" sync "$P" [--chapter c02] [--silent] [--offline] [--provider auto|kokoro|edge] [--voice NAME] [--speed 1.02] [--audit]
```
Stages hardlinked shared assets in `~/.cache/render/work/...`, runs cached beat-level TTS and chapter mastering, and writes `timeline.json` with exact beat/word seconds.

### `check` — Zero-vision-token DOM/SVG geometry probe
```bash
node "$R/scripts/render.mjs" check "$P" [--chapter c01] [--hz 4] [--silent]
```
Seeks the chapter timeline in headless Chrome without rasterizing video and reports canvas overflows, subtitle-lane intrusions, pairwise label overlaps, page errors, and visible non-code text density. Exits non-zero when defects are found.

### `hero` — Capture a climax frame PNG for visual covers
```bash
node "$R/scripts/render.mjs" hero "$P" [--chapter c01] [--beat b04] [--at 0.85 | --time 12.4] [-o assets/hero-frame.png]
```
Renders a single full-resolution PNG from the chapter into `$P/assets/hero-frame.png` so `cover.html` can reference `<img src="assets/hero-frame.png">` cleanly.

### `build` — Render changed chapters and assemble the complete video
```bash
node "$R/scripts/render.mjs" build "$P" -o "$A/<slug>.mp4" \
  [--chapter c02] \
  [--quality delivery|looks|draft] \
  [--resolution 1440p|4k] \
  [--skip-cover] \
  [--force]
```
- Uses content hashes per chapter: unchanged chapters reuse cached MP4s automatically.
- Stitches all chapters with FFmpeg (`-c:v copy` lossless video concat), embeds native MP4 chapter markers (`FFMETADATA1`), merges `<slug>.srt`, writes `<slug>-chapters.txt` (when >= 2 chapters), and renders `<slug>-cover.png`.
- Use `--quality draft` for ultra-fast full-length preview passes when iterating on long films.

### `frames` — Fast visual contact sheet for one chapter
```bash
node "$R/scripts/render.mjs" frames "$P" --chapter c01 [--beats b01,b02] [--at 0,2.5,5.0]
```
Renders targeted snapshots into `~/.cache/render/work/.../review/` and prints a single labeled contact sheet JPEG path.

### `preview` — Live interactive browser scrubbing
```bash
node "$R/scripts/render.mjs" preview "$P" --chapter c01 [--port 3002] [--background]
```
Launches HyperFrames Studio on the staged chapter.

### `pack` — Export a lean, standalone portable project
```bash
node "$R/scripts/render.mjs" pack "$P" -o "$A/<slug>-portable"
```
Bundles the manifest, chapters, host, rig, staged fonts, requested libraries and `master.wav`. Run `hyperframes preview` or `hyperframes render` in the packed folder.

### `clean` — Reclaim work cache space
```bash
node "$R/scripts/render.mjs" clean "$P"        # remove this project's build cache
node "$R/scripts/render.mjs" clean --all       # remove all work caches under ~/.cache/render/work
```
