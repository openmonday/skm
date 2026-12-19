# HyperFrames Render Contract

HyperFrames renders HTML to deterministic MP4 video by seeking a paused timeline frame by frame.

## 1. Project structure

- `index.html`: root composition declaring `data-duration` (total seconds), `data-width="1920"`, `data-height="1080"`, `data-fps="30"`, and mounting scenes from `compositions/`.
- `compositions/*.html`: one scene per sub-composition, each wrapped in `<template>` and styling its root as `#root`.
- `assets/...`: relative paths with no leading `/`, even inside sub-compositions.

## 2. Timing and animation rules

1. Every timed element has `class="clip"`, `data-start` (seconds), and `data-duration` (seconds), visible over `[start, start + duration)`. Land the end state just before `start + duration`.
2. Total video length equals the root `data-duration`: anything past it is cut; an early end holds the last frame.
3. Register each composition's paused timeline after its tweens:
   `window.__timelines["<data-composition-id>"] = tl;`
4. Everything visible must be a pure function of timeline time: no `Date.now()`, unseeded `Math.random()`, network fetches, timers, or `repeat: -1`.
5. Never tween `display`, `visibility`, or `autoAlpha` directly on a `.clip` element; animate a child wrapper instead. Hide nested layers with `autoAlpha`, not `visibility`.
6. Never put CSS `transform` on an element animated by GSAP; animate transforms via GSAP, not `left`/`top`/`width`/`height`.
7. Keep all visual content inside the 90% action-safe box and all text/labels inside the 80% title-safe box.
8. Use `data-layout-allow-overflow` or `data-layout-allow-overlap` only when overlap or overflow is intentional.

## 3. Validation and render commands

Run inside the scaffolded project directory:

- `hyperframes lint`: fast syntax and structure check after initial authoring and structural edits.
- `hyperframes check --json`: full audit (lint, runtime, layout overlap, contrast, static-sweep). Fix every error before snapshotting.
- `hyperframes snapshot --at <t1>,<t2>,...`: capture PNG frames under `.hyperframes/artifacts/snapshots/` and inspect them visually for overlaps, clipping, or blank scenes.
- `hyperframes render --quality delivery -o <output.mp4>`: render final MP4 (`draft` for fast iteration, `delivery` for final output).
