# Author and verify the film

Use the installed HyperFrames CLI and the local studio cache. These contracts were exercised with HyperFrames 0.10.52. On another version, run `hyperframes <command> --help` before assuming options, filenames or JSON fields. Never upgrade a global install mid-project to silence a version notice.

## Scene contract

- `index.html` is the only composition root: a `div` directly in `body` with `data-composition-id="main"`, dimensions, frame rate and duration. Scene hosts are `.clip` elements on track 1 with `data-composition-id`, `data-composition-src="compositions/s01-main.html"`, `data-start` and `data-duration`. Reuse the scaffold; for more shots add sequential hosts with unique scene IDs. Never reuse a scene ID in disjoint time windows.
- Wrap each `compositions/*.html` scene's style, `#root` and script in one `<template>`. Match the host ID, scene `data-composition-id`, `forScene` argument and `window.__timelines[id]` exactly. `#root {position:absolute; inset:0; overflow:hidden}`. Use distinct element IDs across scenes. Animate *inside* `.clip`, never its visibility or display. Register one paused timeline last, after assets are ready; never play or nest a child timeline in the parent.
- `cover.html` is a separate static page keeping `<div id="cover-root" data-no-timeline="true">`. **Never put `data-composition-id` on the poster**: it can trigger `multiple_root_compositions`. For portrait, keep poster resources under `assets/` and pass `--aspect 9:16` to `cover_render.mjs`. Do not leave other standalone compositions or exploratory HTML in the project root; use `.hyperframes/artifacts/` for reviews.
- Use relative `assets/...` URLs, including from scenes, and verify the local faces actually load. The scaffold wires GSAP, the clock, motion primitives, captions and (if requested) KaTeX. Other libraries are copied but not loaded: add the script or module and await readiness. No network fetches during a render. Every media element needs a unique `id`; never play or seek media from JS. `audio_master.py --wire-html` enables the one mix on track 3; remove any previously wired audio for a silent revision.

## Seekable states and timing

Any frame may be sought before or after any other. Drawing is a pure function of time and fixed input: no `Date.now()`, unseeded random, timers, RAF clocks, CSS transitions or infinite repeats. Never increment a counter or accumulate a transform per call. **`onStart`/`onComplete` alone are not state.** Derive labels, geometry and color from the same trace rather than independent keyframes. Render state zero synchronously. Use GSAP for the time mapping, not for inventing intermediate algorithm states.

```js
const clock = window.__CLOCK__.forScene("s01-main");
const tl = gsap.timeline({paused:true});
const state = {step:0};
function draw() {
  // trace is precomputed from the verified example; one entry per committed write.
  const frame = trace[Math.round(state.step)];
  document.getElementById("count").textContent = frame.count;
  paintSlots(frame.slots); // redraw all relevant state, including what becomes hidden
}
draw();
const start = clock.B("b02", "write");
tl.to(state, {step:trace.length-1, duration:clock.S("b02", -0.5)-start,
  ease:"none", onUpdate:draw}, start); // check that this window is positive
window.__timelines = window.__timelines || {};
window.__timelines["s01-main"] = tl;
```

- **Clock.** Prefer direct literal calls so static checking catches typos: `clock.T("b01", 0.2)` start, `S` speech end, `E` beat end (including pause), `P("b01", 0.5)` fraction of the beat, `D` duration, `B("b01", "word")`/`Wd` the first matching word or phrase with a one-frame lead (`0` for none). Pick a unique phrase. Data-driven loops and wrappers are fine for procedural traces — `beat_compiler.mjs --check` warns and skips static regex checks on dynamic IDs, so verify those transitions in rendered frames. Avoid raw tween positions of 1.5s or more so voice retiming stays locked. Offset numeric literals as `0.25`, never `.25`. `beat_compiler.mjs --sync-html --check` syncs hosts and `data-beat` markers and checks references; it cannot prove the right event was timed. Check important contacts against `cues.json`.
- **Staging.** Transforms and opacity for staging, SVG paths and attributes for real geometry, and a seekable proxy for Canvas or WebGL. Deterministic noise comes from `HFBeat.mulberry32(seed)` at init. Late entrances use `tl.fromTo` with explicit initial visibility and `immediateRender:false`. Never set both a CSS transform and a GSAP transform on one node. Use inline-block spans for moving symbols. Land the last state before its parent ends.
- **Paths.** `HFMotion.drawPath` expects a hidden stroke (`pathLength="100" stroke-dasharray="100 120" stroke-dashoffset="110"`); `arrowhead` is an optional selector. `travelAlongPath(tl, carrier, path, at, {duration:0.6})` returns the arrival time; `ease` and `arrive:true` shape the approach and the landing. Keep path and carrier in one SVG user space with the carrier untransformed. Circles use `cx/cy`; other SVG carriers default to the local `getBBox()` center, so pass `anchor:{x:0,y:0}` for an origin-centered design or the exact local tip for a pointer. `svgOrigin:"960 540"` pivots around an absolute SVG point; `transformOrigin:"50% 50%"` around the local center. A shared parent can reframe both.
- **Primitives.** `assets/rig/motion-primitives.js` is optional convenience: `drive`, `springTo`, `focusOn`, `releaseFocus`, `impact`, `cameraReframe`, `maskReveal`, `slamWord`, `popNode`, `drawPath`, `travelAlongPath`, `strikeThrough`, `polarityFlip`, `morphTransform`, `countUp`. Prefer bespoke motion when the mechanism asks for it, and never default to a canned `slamWord`/`popNode` entrance for every element. Set `blur:6` only for a real focus shift; CSS filters slow screenshot capture. Layout opt-outs such as `data-layout-allow-overlap` belong only on intentional geometry, never a whole scene. Mark deliberate reading holds narrowly with `data-hold="true"`.

## Optical finish, motion blur, supersampling and WebGL

HyperFrames v0.10.52 offers several high-craft rendering levers. Use them where they sharpen clarity, not by default.

- **Shutter motion blur (`data-motion-blur="on"`):** enable on `#root` in `index.html` (or scaffold with `--motion-blur`) for fast spatial moves, sliding buffers and spring transitions: `data-motion-blur="on" data-motion-blur-shutter="180" data-motion-blur-samples="16"`. Add `data-motion-blur-events="on"` if movers are driven inside a GSAP `onUpdate`/`render(t)` callback. Keep `data-motion-blur="off"` on `#caption-rail` and on crisp static code blocks so text never smears. Pass `--page-motion-blur off` during fast drafts.
- **DPR supersampling and crisp code text:** `hyperframes render --resolution 4k` (or `landscape-4k` / `portrait-4k` / `landscape-1440p`) renders Chrome at higher DPR without changing layout — ideal for thin SVG hairlines, monospace code and 3D edges. To deliver a supersampled 1080p file, render at `4k` and Lanczos-downsample with `ffmpeg`. For thin colored syntax in archival masters, `--chroma-subsampling 444` avoids 4:2:0 chroma bleed (keep the default `420` for universal playback).
- **60 fps fluidity:** scaffold with `--fps 60`, set `"fps": 60` in `beats.json`, and render with `--fps 60`. Worth it for spring-weighted UI, code and terminal motion; 30 fps is fine for bold geometric diagrams.
- **Anti-banding grain:** the starter scene includes an ultra-subtle static SVG micro-grain (`opacity: 0.025`) so light gradients do not band in H.264 without disturbing frame diffs. For true temporal grain, apply it with `ffmpeg` (`-vf "noise=alls=2:allf=t+u"`) **after** `motion_gate.mjs --mp4`, so noise never interferes with stillness or wordsync pixel checks.
- **Canvas 2D, Three.js and WebGL2 shaders:** HyperFrames uses host GPU acceleration by default (`--browser-gpu auto`; `--page-side-compositing` on). For deterministic WebGL2 or Three.js, initialize with `{ preserveDrawingBuffer: true }`, drive every uniform and camera state from a seekable GSAP proxy (never `requestAnimationFrame` or `THREE.Clock`), and call `gl.finish()` at the end of each draw pass.

## Motion sidecar

Keep one `main.motion.json` in the project root. Replace the selectors and times with the actual primary shapes and real deadlines, not a title, empty container or caption; keep only meaningful assertions:

```json
{
  "version": 1,
  "assertions": [
    {"kind":"appearsBy", "selector":"#reader", "bySec":0.3},
    {"kind":"appearsBy", "selector":"#output", "bySec":5.1},
    {"kind":"before", "a":"#reader", "b":"#output"},
    {"kind":"staysInFrame", "selector":"#pointer"},
    {"kind":"keepsMoving", "withinSelector":"#mechanism", "maxStaticSec":3}
  ]
}
```

`appearsBy` uses `bySec`, not `at`. `before` compares first appearances, not the moment two visible items change, so pair it with a deadline for the result. `staysInFrame` alone does not prove appearance. `keepsMoving` is for a deliberately continuous move; do not impose it on a lesson with intentional holds. For Canvas, paths and state readouts, check actual pixels too.

## Evidence from tools

| Check | What it tells you | What it cannot tell you |
| --- | --- | --- |
| `script_check.py` | Required files, complete maps, copy density and layout repetition | Whether statements, source reading or calculations are correct |
| `heard_check.py --json` | Unprompted ASR token similarity (default 0.78), possible omissions and lag | Voice appeal, acronym pronunciation or audibility of the final mix |
| `motion_gate.mjs --json` | HyperFrames contract, craft warnings, static timing references and gaps | Whether the right object moved. `needsReview` is not a clean bill of health; run `hyperframes check "$P" --json` for full findings |
| `review_frames.py` | Every beat's entry, middle, landing and end, exact `expectText` comparison at landing, tiny text-box warnings | Font size, depth correctness, where SVG paths point, or text on decoded MP4s |
| `cover_render.mjs` | Cover dimensions, visible text boxes, margins and overlap risk | Hero quality, hook strength or every collision |
| `motion_gate.mjs --mp4 ...` | Approximate 4 fps stage stills and nearby pixel change around detected word anchors, excluding the caption band | Lip sync or meaning. Zero anchors means **untested**, not perfectly synced |

`hyperframes snapshot "$P" --review --json` gives the default sheets; it samples early (often start + 0.3s), and a single continuous scene may have **no seam strips**. `review_frames.py` adds `--at ... --no-end --elements` snapshots from the voice clock even without beat markers: `speechEnd - 0.30s` clamped to the latter half of speech, then near `end` to catch a late exit or leftover layer. A text mismatch is a failure — compare against the recorded trace, never change the expectation to whatever appeared. Keep each asserted value on a visible standalone text node with a unique ID; for a delayed reveal, inspect frames at the actual decision time.

For a fast change, sample before, at contact and after: `hyperframes snapshot "$P" --at 4.10,4.25,4.40 --no-end` or `--range 4,5 --frames 8`. Trace a difficult path with `hyperframes keyframes "$P" --selector '#pointer' --from 4 --to 5 --shot "$P/.hyperframes/pointer.png"`. Inspect detail with `--zoom '#readout'`. For seek bugs compare a direct seek with a decoded frame at the same time. Never add jitter to pacify stillness metrics; hold exclusions use the actual last speech end and declared `pause-guess` windows, and other long freezes need a shorter script, a meaningful intermediate state or a better shot.

## Three reads

1. **Muted, at phone size.** Hide captions. Name the actor, the action and the difference between the two key states using only what you can point to. If only an accent or a title changes, recut the demonstration. Check the rendered phone-size labels, not their declared CSS sizes.
2. **With the words.** For every claim, compare the spoken clause, caption, drawing, direction, value and units to the trace. Scrub the decisive action. Check first and last frames of each state, seams, collisions, clipped motion, old layers and time to read. Compare the cover promise to the payoff; if the next input still needs a new rule, narrow the promise.
3. **Against the alternative.** Name the weakest shot and what a tighter crop, simpler model or held comparison would improve. Make that alternative and compare actual frames. Keep the one that makes the inference easier. Do not score yourself out of ten. Recheck changes in context.

## Review evidence

Write `REVIEW.md` briefly: a timestamped observation from the opening, causal change and payoff; one near-transfer input and answer; which sheets and ranges you actually opened; weakest shot and repairs; any unverified claim, warning or limitation. Include measured results (dimensions, duration, loudness, similarity, static spans, word anchors actually checked). Never say a human watched or listened unless one did. Example:

```text
5.10s: seven raised slots; next write is 7. 8.25s: all eight raised; read/write both 0.
Transfer: four usable slots, no reads -> fourth write wraps; count=4 distinguishes full.
P0 3.9s | #needle touched subtitles -> flattened the ellipse, verified the lower arc at 360px.
```

P0 blocks release (wrong, unreadable or missing evidence). P1 weakens understanding or craft (weak emphasis, soft payoff, dead time). P2 is polish. No open P0s. If a gate cannot run, say so explicitly. Keep the editable project usable with `hyperframes preview "$P"`.
