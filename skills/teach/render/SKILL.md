---
name: render
description: Turn a concrete question, a sticking point or a misconception into a crafted minimalist computer-science teaching video. Delivers a narrated or silent MP4, timed SRT, poster PNG and an editable HyperFrames project.
disable-model-invocation: true
argument-hint: "Optional: the question or mechanism to show, or <topic>/<slug>; plus --aspect 9:16, --fps 60, --motion-blur, or --silent"
---

# Render

**Teach one thing the viewer can predict on a new input.** Build the demonstration before the narration and aim for a moment worth replaying because the viewer sees *why* their prediction fails. Animation, captions and sound serve that moment; a tasteful palette and passing scripts prove nothing on their own.

## When to reach for it

Use it whenever a learning moment needs *seeing*. That includes a bare `/render explain why ...`, a line of code pasted mid-conversation, a term that keeps slipping after several rounds, or a nearby step in a plan. Nothing upstream is required.

- **Subject:** take the question from the argument first; else the sticking point in the conversation; else a matching active node in `courses/*/plan.json` when one clearly fits. A bare topic is enough to start.
- **Paths:** `R` is this skill's directory, `A=courses/<topic>/<slug>/assets`, `P=$A/<slug>-project`, `PY=${RENDER_CACHE:-$HOME/.cache/render}/venv/bin/python`. Choose kebab-case `<topic>/<slug>` from the subject, reusing an existing topic folder when one fits. Read `courses/<topic>/profile.md` and nearby lesson notes for the learner's language, level and prior metaphors. Ask once only when the subject is genuinely undetermined.
- **Form:** match the learner's language. 15-45s is usually enough. Do not promise audience metrics.
- **Autonomy:** work through all steps by default, including internal previews and repairs. When the user wants to steer the look, pause once after the Step 3 hero proof (or start `hyperframes preview "$P"`) for approval before the full render.

## 1. Choose the experiment before the words

Read [story and pedagogy](references/story-and-pedagogy.md) and [visual direction](references/visual-and-motion.md). Open [the proof sheet](assets/examples/proofs.jpg) at native size to calibrate all four light-mode materials and restraint — not visual density.

Sketch two **different demonstrations**, not two themes. For each: what does the viewer predict, which one operation changes the outcome, and what becomes visible? Keep the one a muted viewer can verify with less setup; if both are labels and arrows, change the example. If the result surprises but its cause is invisible, [isolate the missing step](references/story-and-pedagogy.md#when-a-surprising-result-is-not-yet-an-explanation). **Complexity is never a metric**: show only the structure the mechanism needs; one clean object that proves the idea beats four panels.

## 2. Prove the shot on paper, then lock the voice

Scaffold a **new** project once with one of four light-mode materials: `swiss-paper`, `drafting-vellum`, `mineral-slate` or `claude-linen` (warm ivory, serif display, terracotta — see the palette table). Pass `--fps 60` when spring or code motion benefits, `--motion-blur` when fast sweeps need shutter blur, and `--libs katex,rough,d3,three` only for a concrete need. On revisions keep the existing project and edit it.

```bash
node "$R/scripts/scaffold_project.mjs" "$P" --aspect 16:9 --archetype swiss-paper --title "<question>"
```

Before the first render, run `hyperframes doctor --json`; if the studio cache is missing, provision it with `bash "$R/scripts/setup_env.sh"` (once, from the workspace root). Do not reinstall working tools.

Create three short files in `$P`, following the [worked example](references/story-and-pedagogy.md#worked-example):

1. `facts.md` — reproduce the example. Sources, assumptions, actual inputs, intermediate states, the surprising result and a second test. Run the code or compute the values yourself; a plausible illustration is not a result.
2. `SPEC.md` — opening, decisive change, landing. For each: actor, framing, action, invariant, what the viewer should now infer. One line on the discarded alternative, concrete type/scale/color choices, and the most tempting wrong diagram to avoid.
3. `beats.json` — write what changes on screen **before** the line that says it. Set `expectText` from `facts.md` first. Keep the opening question short enough that the experiment has started by 3s.

Read [voice and sound](references/sound-and-clock.md). Run from the workspace root, substituting the slug. For `--silent`, set `silent: true` in `beats.json`, use `display` lines and skip mastering.

```bash
"$PY" "$R/scripts/script_check.py" "$P"
"$PY" "$R/scripts/tts_and_align.py" "$P" --srt-out "$A/<slug>.srt"
"$PY" "$R/scripts/heard_check.py" "$P" --json
node "$R/scripts/beat_compiler.mjs" "$P" --sync-html
```

Gate 1 checks the plan's structure; truth is yours to verify. Gate 2 checks independent speech recognition, not listening quality. Fix blockers, read the `REVIEW` hints, and inspect `cues.json` for actual pauses, pronunciation, clause lengths and anchors. Regenerate everything downstream after copy or timing changes.

## 3. Build the hard part first

Read [HyperFrames and QA](references/hyperframes-and-qa.md). Author the real mechanism in `compositions/`, not a mockup, with one state model driving geometry, labels, code and comparison. A new shot is welcome when the viewer needs another scale or viewpoint, as long as a recognizable reference survives. No permanent title, formula or status rails.

1. Lay out the **opening, hardest transition and payoff** on the voice clock first and wire the host in `index.html`. Prefer direct `clock.T/E/S/P/B/Wd` calls so static checks catch typos; data-driven loops are allowed, but verify their timing in rendered frames. Frame 0 is a composed image. Include captions in the proof.
2. Run the cheap proof on the relevant beats **before** filling in the rest:
   ```bash
   node "$R/scripts/beat_compiler.mjs" "$P" --sync-html --check
   "$PY" "$R/scripts/review_frames.py" "$P" --beats b01,b03,b05
   ```
3. Open the printed `phone-*.jpg` sheets, cover the captions and point to the evidence that separates before from after. Can you see it at 360px? Does the claimed result follow from the drawn operation? If not, **change the framing, model or shot**, not the effects. Check the full-size PNGs for fine alignment. Do not continue with a weak hero.
4. Finish the rest. Use `main.motion.json` for real actors, place Foley on **contact or commit** rather than at the start of a spoken verb, and keep sound quiet by default. For narrated audio: `"$PY" "$R/scripts/audio_master.py" "$P" --wire-html`. Author `cover.html` as a standalone poster of the experiment, not a still with a slogan; pass the film's aspect when rendering it.

## 4. Separate technical checks from editorial review

```bash
node "$R/scripts/beat_compiler.mjs" "$P" --sync-html --check
node "$R/scripts/motion_gate.mjs" "$P" --json
hyperframes snapshot "$P" --review --json
"$PY" "$R/scripts/review_frames.py" "$P"
node "$R/scripts/cover_render.mjs" "$P" -o "$A/<slug>-cover.png" --aspect 16:9
```

Gates 3-4 check render integrity and motion signals. Diagnose every warning; a long meaningful move or reading pause is not a reason to add a pulse. **Gate 5 is your visual and teaching decision**, not an exit code:

- Open every `phone-*.jpg`, the default review sheets, any seam strips and the cover. Sample a decisive move with `hyperframes snapshot "$P" --range START,END --frames 8`. Verify the action itself, not just the endpoints.
- Apply the [three reads](references/hyperframes-and-qa.md#three-reads). Fix wrong or unearned claims, illegible evidence, weak composition and broken seams before polish, then recheck what changed. After two failed repair passes, simplify the experiment; if a blocker remains, report it and keep the editable draft rather than claim success.

## 5. Deliver and inspect the actual file

```bash
hyperframes render "$P" --quality delivery --fps 30 -o "$A/<slug>.mp4"
# Use --fps 60 when the project was scaffolded at 60 fps; add --resolution 4k for DPR supersampling.
ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate:format=duration,size -of json "$A/<slug>.mp4"
node "$R/scripts/motion_gate.mjs" "$P" --mp4 "$A/<slug>.mp4" --json
"$PY" "$R/scripts/review_frames.py" "$P" --mp4 "$A/<slug>.mp4"
hyperframes audio "$A/<slug>.mp4" --json  # skip for silent
```

Check nonempty H.264, dimensions, frame rate, duration against `cues.json` (within a frame), audio or silence as intended and measured loudness. Open the decoded sheets; check captions, font fallback, geometry and the final hold against the proof. Record [review evidence](references/hyperframes-and-qa.md#review-evidence) in `$P/REVIEW.md`. Without image or audio inspection, say what is measured and what is unverified.

Return the MP4, SRT, cover PNG and editable project paths, the duration, the question the viewer can now answer, and any limitation. Keep technical logs inside the project, not in place of the lesson.
