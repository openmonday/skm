# Cinematography

## Screen vs. voice

Treat the screen as a live working model, not a slide deck. Put **only the object's live state** on screen (geometry, memory cells, code tokens, packets, formulas, short labels, numbers). Leave every full explanatory sentence to the spoken narration and captions.

## Squint Test on Frame 0

Shrink the opening frame to a thumbnail. Can you point to the protagonist without reading a caption? If not, start closer or hide competing objects. Reveal each dependency as the narrator names it. Retire context once the learner can predict the next step without it.

## Dwell and sweep

Create `HFCamera.create("#camera-stage")` after laying out the actors. Use `cam.setInitial(target, { zoom })` to frame the opening. `cam.focus(tl, target, at)` moves to a detail; `cam.fit(tl, targets, at)` frames a relationship. Both return the landing time. Schedule the decisive write or transfer after landing. Let the viewer read the result before moving again.

- [Code and memory](../assets/recipes/code-and-memory.html): spotlight the assignment with `code.focusLines` on the `HFCode` instance. Pull back to expose `HFUI.memory`. Can the viewer identify the destination before its value changes?
- [System flow](../assets/recipes/system-flow.html): hold on `HFUI.terminal` while the command appears. Sweep toward `HFUI.graph`, draw the path, then send the request. Does each change explain the next?

Preserve identity across changes. Use `code.morphTo(tl, stateIndex, at)` for edits, `HFUI.callout` for a corrected claim, `HFUI.plot` for scale shifts, and `HFSignal` + `HFPlane` whenever a geometric or physical quantity must move continuously along a constraint (such as sliding a point along a curve until a secant becomes a tangent).

## Visual-first covers

Never build a cover as a text-heavy quote card. Pair one high-recognition visual anchor with an ultra-short hook that leaves a curiosity gap at thumbnail size. Three proven archetypes fit almost every coding and CS topic:
- **Hero frame:** capture the climax frame directly with `render.mjs hero` (`assets/hero-frame.png`), mask one side cleanly into the ground tone, and place a bold subject title plus a short hook.
- **Zoomed artifact + arrow:** magnify the decisive UI, protocol snippet, or code token (such as an address bar or assignment operator) and point a crisp arrow to it with a short question.
- **Visual contrast or flow:** place a stark numeric/bar contrast (for example L1 vs RAM latency) or recognizable tool icons connected by a flow arrow (optionally striking out the old misconception) beside a short title.

## Paper and ink

Use the paper ground for open space and the white surface for a distinct object. Reserve warm accent for the current action, blue for relationships, green for resolution and red for errors. Pair color with a label, position or shape. Dark mode changes tokens, not hierarchy.

Set headlines in Instrument Serif at weight 400, explanations in Inter and code or tabular data in JetBrains Mono. Check the smallest meaningful label at playback size. Inspect the longest caption and chapter title over the widest shot, and run `render.mjs check` before rendering MP4 to catch bounding-box overlaps or subtitle-lane intrusions automatically. Recompose portrait shots around the action instead of shrinking a landscape layout.
