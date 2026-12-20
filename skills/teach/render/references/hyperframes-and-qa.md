# Author and verify the film

Use the installed HyperFrames CLI and the local studio cache. The following contracts were exercised with HyperFrames 0.10.52. On another version inspect `hyperframes <command> --help` before assuming options, filenames or JSON fields. Never update a global installation mid-project just to silence a version notice.

## Scene contract

- `index.html` is the only composition root, a `div` directly in `body` with `data-composition-id="main"`, dimensions, frame rate and duration. Its scene hosts are `.clip` elements on track 1 with `data-composition-id`, `data-composition-src="compositions/s01-main.html"`, `data-start` and `data-duration`. Reuse the scaffold. For additional shots, create sequential hosts and unique scene IDs. Do not reuse the same scene ID in disjoint time windows.
- Wrap each `compositions/*.html` scene's style, `#root` and script in a single `<template>`. Match the host ID, scene `data-composition-id`, `forScene` argument and `window.__timelines[id]` exactly. `#root {position:absolute; inset:0; overflow:hidden}`. Use distinct element IDs across scenes. Animate *inside* `.clip`, not its visibility or display. Register one paused timeline last, after assets are ready. Never play or nest a child timeline into the parent.
- `cover.html` is a separate static page. Keep `<div id="cover-root" data-no-timeline="true">`. **Never add `data-composition-id` anywhere on the poster**: that can create `multiple_root_compositions`. For portrait, keep poster resources under `assets/` and pass `--aspect 9:16` to `cover_render.mjs`. It supplies a sized viewport in a separate temporary directory because a raw static snapshot defaults to landscape. Do not leave other standalone compositions or exploratory HTML in the project root. Use `.hyperframes/artifacts/` for reviews.
- Use relative `assets/...` URLs, including from scenes. Verify the required local faces actually load. The scaffold wires GSAP, clock, primitives, captions and explicitly requested KaTeX (including `assets/vendor/fonts/`). Other optional libraries are copied, not loaded: add the appropriate local script or module and await readiness. No network fetches during a render. Every media element needs a unique `id`; never play or seek media from JS. `audio_master.py --wire-html` enables the single mix on track 3. For a silent revision remove any previously wired audio.

## Seekable states and timing

Any frame can be sought before or after any other. Drawing must be a pure function of time and fixed input. No `Date.now()`, unseeded random, timers, RAF clocks, CSS transitions or infinite repeats. Do not increment counters or accumulate transforms on each call. **No `onStart`/`onComplete` as the only source of state.** Derive labels, geometry and color from the same trace, not independent keyframes. Render state zero synchronously. Use GSAP for the time mapping, not for inventing intermediate algorithm states.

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

- Prefer **direct literal calls** for key landmarks so static checking catches typos: `clock.T("b01", 0.2)` start, `S` speech end, `E` beat end (including pause), `P("b01", 0.5)` fraction of the whole beat, `D` duration. `clock.B("b01", "word")` or `Wd` targets the first matching word/phrase with a default one-frame lead (`0` for none). Pick a unique phrase. Data-driven loops and helper wrappers are permitted for procedural traces (`beat_compiler.mjs --check` logs an advisory warning and skips static regex checks on dynamic IDs; verify those transitions in rendered review frames). Avoid raw hardcoded tween positions of 1.5s or more so voice retiming stays locked. Use numeric literals with leading zero for offsets. `beat_compiler.mjs --sync-html --check` syncs host and optional `data-beat` markers and checks static references. It cannot prove the right event was timed; matching may fall back to approximate text position. Check important contacts against `cues.json`.
- Use transforms and opacity for staging, SVG paths/attributes for real geometry, and a seekable time proxy for Canvas or WebGL. For deterministic noise use `HFBeat.mulberry32(seed)` at initialization. Use `tl.fromTo` with explicit initial visibility and `immediateRender:false` for late entrances. Do not set both CSS and GSAP transforms on one node. Use inline-block spans for moving symbols. Land the last state before its parent ends.
- `HFMotion.drawPath` expects a hidden stroke (`pathLength="100" stroke-dasharray="100 120" stroke-dashoffset="110"`). `arrowhead` is an optional separate selector. `travelAlongPath(tl, carrier, path, at, {duration:0.6})` returns arrival time. Use a shared SVG coordinate system, untransformed carrier and path. Circles use `cx/cy`; other SVG carriers default to the local `getBBox()` center. Pass `anchor:{x:0,y:0}` for an origin-centered design or the exact local tip coordinates for a pointer. Use `svgOrigin:"960 540"` for an absolute SVG pivot, `transformOrigin:"50% 50%"` for local center. A shared parent can reframe both.
- Helpers in `assets/rig/motion-primitives.js` are purely optional convenience utilities—do not default to canned `slamWord` or `popNode` templates when bespoke SVG, Canvas, DOM, or WebGL motion fits the mechanism better. Only set `blur:6` when a real focus shift needs it; CSS filters can force slower screenshot capture. Layout opt-outs such as `data-layout-allow-overlap` belong only on intentional geometry, never an entire scene. Mark deliberate reading holds narrowly with `data-hold="true"`.

## Optical finish, motion blur, supersampling and WebGL

HyperFrames v0.10.52 natively supports several high-craft rendering levers—use them selectively when they elevate clarity and finish:

- **Shutter motion blur (`data-motion-blur="on"`):** enable on `#root` in `index.html` (or scaffold with `--motion-blur`) for fast spatial moves, sliding buffers, or spring transitions: `data-motion-blur="on" data-motion-blur-shutter="180" data-motion-blur-samples="16"`. Add `data-motion-blur-events="on"` if movers are driven inside a GSAP `onUpdate` / `render(t)` callback. Always keep `data-motion-blur="off"` on `#caption-rail` and on crisp static code blocks so text never smears. Pass `--page-motion-blur off` during fast drafts.
- **DPR supersampling & crisp code text:** `hyperframes render --resolution 4k` (or `landscape-4k` / `portrait-4k` / `landscape-1440p`) renders Chrome at higher DPR (`deviceScaleFactor`) without changing layout—ideal for razor-sharp thin SVG hairlines, monospace code, and 3D edges. To deliver a supersampled 1080p file, render at `4k` and Lanczos-downsample with `ffmpeg`. For thin colored syntax text in archival masters, `--chroma-subsampling 444` avoids 4:2:0 chroma bleed (keep default `420` for universal mobile/web playback).
- **60 fps fluidity:** use `--fps 60` (scaffold with `--fps 60`, set `"fps": 60` in `beats.json`) for spring-weighted UI, code, and terminal animations where smoothness directly improves perceived craft.
- **Anti-banding grain:** the starter scene includes an ultra-subtle static SVG micro-grain layer (`opacity: 0.025`) to prevent dark-gradient H.264 banding without affecting deterministic frame diffs. If true temporal film grain is desired, apply it with `ffmpeg` (`-vf "noise=alls=2:allf=t+u"`) **after** `motion_gate.mjs --mp4` finishes, so per-frame noise never interferes with stillness/wordsync pixel checks.
- **Canvas 2D, Three.js and WebGL2 shaders:** HyperFrames uses host GPU acceleration by default (`--browser-gpu` is `auto`; `--page-side-compositing` is on). For deterministic WebGL2 post-processing (subtle vignette, optical lighting, procedural fields) or Three.js, initialize with `{ preserveDrawingBuffer: true }`, drive all uniforms/camera state from a seekable GSAP time proxy (never `requestAnimationFrame` or `THREE.Clock`), and call `gl.finish()` at the end of each draw pass.

## Motion sidecar

Keep one `main.motion.json` in the project root. Example syntax; **replace the selectors and times** with the actual primary shapes and global deadlines, not a title, an empty container or a caption. Keep only meaningful assertions:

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

`appearsBy` uses `bySec`, not `at`. `before` compares first appearances, not the time two already-visible items change. Pair with a deadline for the result. `staysInFrame` alone does not prove appearance. `keepsMoving` is optional for a deliberately continuous move; do not impose it on a lesson with deliberate holds. For Canvas, paths and state readouts check actual pixels too.

## Evidence from tools

| Check | What it tells you | What it cannot tell you |
| --- | --- | --- |
| `script_check.py` | Required files, mapped terms, obvious pacing and layout risks | Whether statements, source interpretation or calculations are correct |
| `heard_check.py --json` | Unprompted ASR token similarity (default 0.78), possible omissions and lag | Voice appeal, exact acronym pronunciation or audibility of the final mix |
| `motion_gate.mjs --json` | HyperFrames contract, selected craft warnings, static timing references and gaps | Whether the right object moved. `needsReview` is not a clean bill of health. Inspect `hyperframes check "$P" --json` for full findings. |
| `review_frames.py` | Every beat's entry, middle, landing and end, plus exact `expectText` comparisons at landing and tiny text-box warnings | Actual font size, depth correctness or where SVG paths point. It does not compare text on decoded MP4s. |
| `cover_render.mjs` | Static cover dimensions, visible text boxes, margins and overlap risks | Hero quality, hook strength or all image collisions |
| `motion_gate.mjs --mp4 ...` | Approximate 4 fps stage stills and nearby pixel changes for detected word anchors, excluding the default caption band | Frame-level lip sync or meaning. A nonzero anchor count is not required for a continuous trace. Zero anchors means **untested**, not perfect sync. |

Use `hyperframes snapshot "$P" --review --json` for default sheets. It samples early (often start + 0.3s). A single continuous scene may have **no seam strips**. `review_frames.py` adds explicit `--at ... --no-end --elements` snapshots from the voice clock, even without beat markers. It samples `speechEnd - 0.30s` clamped to the latter half of speech, then near `end` to catch a late exit or leftover layer. A text mismatch is a failure: compare against the recorded trace, do not change the expectation to whatever appeared. Keep each asserted value on a visible standalone text node with a unique ID. For a delayed reveal, inspect additional frames at the actual decision time.

For a fast change, sample before, at contact and after with `hyperframes snapshot "$P" --at 4.10,4.25,4.40 --no-end` or `--range 4,5 --frames 8`. Trace a difficult path with `hyperframes keyframes "$P" --selector '#pointer' --from 4 --to 5 --shot "$P/.hyperframes/pointer.png"`. For seek bugs compare a direct seek with a decoded frame at the same time. Avoid adding jitter to pacify stillness metrics. Hold exclusions use the actual last speech end and declared `pause-guess` windows. Other long freezes require shortening the script, a meaningful intermediate state or a better shot.

## Three reads

1. **Muted, at phone size.** Hide captions. Name the actor, action and difference between the two key states using only what you can point to. Can a viewer distinguish them before reading a heading? If only an accent or title changes, recut the demonstration. Check the rendered phone-size labels, not their declared CSS sizes.
2. **With the words.** For every claim, compare the spoken clause, caption, drawing, direction, actual value and units to the trace. Scrub the decisive action. Check first and last frames of each state, seams, collisions, clipped motion, old layers, and time to read. Compare the cover promise to the payoff. If the next input still needs a new rule, narrow the promise.
3. **Against the alternative.** Name the weakest shot and what a tighter crop, a simpler model or a held comparison would improve. For a doubtful shot make that alternative and compare actual frames. Keep the one that makes the intended inference easier. Do not score yourself out of ten. Recheck changes in context.

## Review evidence

Write `REVIEW.md` briefly. Include a timestamped observation from the opening, causal change and payoff; one near-transfer input and answer; which sheets/ranges were actually opened; weakest shot and repairs; any unverified claims, warnings or remaining limitations. Include key measured results (dimensions, duration, loudness, similarity, static spans and number of word anchors actually checked). Do not say a human watched or listened unless one did. Example:

```text
5.10s: seven raised slots; next write is 7. 8.25s: all eight raised; read/write both 0.
Transfer: four usable slots, no reads -> fourth write wraps; count=4 distinguishes full.
P0 3.9s | #needle touched subtitles -> flattened the ellipse, verified the lower arc at 360px.
```

P0 blocks release (wrong, unreadable or missing evidence). P1 weakens understanding or craft (weak emphasis, soft payoff, dead time). P2 is polish. No open P0s. If a gate cannot run, explicitly report it. Keep the editable project usable with `hyperframes preview "$P"`.
