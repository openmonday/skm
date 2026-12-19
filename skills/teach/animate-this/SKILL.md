---
name: animate-this
description: Render a focused, continuous MP4 teaching animation with HyperFrames to courses/<topic>/<slug>/assets/<slug>.mp4 when a concept or mechanism is still unclear.
disable-model-invocation: true
argument-hint: "Optional: what is unclear, or <topic>/<slug>"
---

# Animate this

Turn the specific mechanism or sticking point from the current conversation into a short, continuous 1920x1080 MP4 teaching animation at `courses/<topic>/<slug>/assets/<slug>.mp4` using the `hyperframes` CLI.

## 1. Resolve the sticking point and destination

Identify from the current conversation (and any argument the learner passed) **the single mechanism, state transition, or misconception** that is still unclear. If nothing has been discussed yet and no topic was given, ask what mechanism to animate and stop.

Resolve `<topic>` and `<slug>`:

1. If the learner named a path or `<topic>/<slug>`, use it.
2. Otherwise inspect `courses/*/plan.json` for a course with `"status": "active"` and pick its `"status": "active"` node (or the node matching the discussed objective).
3. If no active plan matches, infer a kebab-case `<topic>` and `<slug>` from the conversation (reusing an existing `courses/<topic>/` folder when it fits). Ask once only if ambiguous.

Read `courses/<topic>/profile.md` when present so the animation directly addresses any recorded wrong model.

**Done:** `<topic>`, `<slug>`, and the exact causal gap to animate are settled.

## 2. Check the render toolchain

Run `hyperframes doctor --json` and verify `ok`, `FFmpeg`, `FFprobe`, and `Chrome` are ready. If Chrome is not downloaded yet, run `hyperframes browser ensure`. If `hyperframes` or `ffmpeg` is missing, report the exact install command (`npm install -g hyperframes`) and stop.

**Done:** local rendering is verified ready.

## 3. Design the animation

Read [references/pedagogy.md](references/pedagogy.md) and [references/hyperframes-contract.md](references/hyperframes-contract.md).

Plan a tight 25-60 second visual explanation (1920x1080, 30 fps) before writing code:

- **One concrete worked example** travels from start to finish; never animate an abstract tour of definitions.
- **One growing diagram**: start with the simplest true state and reveal or morph one part per beat.
- **Real names and values**: label every part directly on the diagram with real states, numbers, or payloads from the conversation.
- **Minimal on-screen text**: at most ~10 words per line, held `0.5s + 0.3s * words`, using the learner's conversation language. No bullet slides, legends, or decorative fluff.

**Done:** the scene beats, concrete values, and duration are planned.

## 4. Scaffold, validate, and render

Create an isolated temporary build directory (`mktemp -d`) so intermediate build files do not clutter `courses/<topic>/`, and scaffold the project:

```bash
hyperframes init <work-dir> --skip-skills
```

Author `index.html` and scene compositions under `compositions/` following [references/hyperframes-contract.md](references/hyperframes-contract.md). Then run the validation loop inside `<work-dir>`:

1. `hyperframes lint`
2. `hyperframes check --json` — fix every error, layout overlap, contrast failure, or static-sweep warning.
3. `hyperframes snapshot --at <t1>,<t2>,<t3>` — inspect the generated PNGs under `.hyperframes/artifacts/snapshots/` to confirm clean typography, readable spacing, and visible state transitions.

Render directly to the course asset path:

```bash
mkdir -p courses/<topic>/<slug>/assets
hyperframes render --quality delivery -o <abs-path-to>/courses/<topic>/<slug>/assets/<slug>.mp4
```

Verify the rendered MP4 is non-empty and matches the expected duration and 1920x1080 dimensions with `ffprobe`, then remove `<work-dir>`.

**Done:** `courses/<topic>/<slug>/assets/<slug>.mp4` exists, passes validation, and plays cleanly.

## 5. Report

Report the output path `courses/<topic>/<slug>/assets/<slug>.mp4`, its duration, and a one-line summary of the causal transition shown in the animation.
