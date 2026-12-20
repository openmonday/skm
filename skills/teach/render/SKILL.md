---
name: render
description: Make a crafted minimalist computer-science teaching video from a concrete question or misconception. Deliver a narrated or silent MP4, timed SRT, standalone poster PNG and editable HyperFrames project.
disable-model-invocation: true
argument-hint: "Optional: mechanism or <topic>/<slug>, plus --aspect 9:16, --fps 60, --motion-blur, or --silent"
---

# Render

**Teach one thing the viewer can predict on a new input.** Design the demonstration before the narration. Aim for a moment worth replaying because the viewer sees *why* their prediction fails. Animation, captions and sound serve that moment. A finished render, passing tests and a tasteful palette do not establish that the lesson works.

Work through all steps autonomously by default, including internal previews and repairs. If the user asks to steer visual style or iterate on look-and-feel, pause once after the Step 3 hero proof (or launch `hyperframes preview "$P"`) so they can approve the visual direction before finishing the full render. Match the learner's language. Do not promise audience metrics.

## 1. Pick a question and a visible experiment

- Use the argument or the sticking point in the conversation. Prefer an explicit `<topic>/<slug>`, then the relevant active node in `courses/*/plan.json`, then infer kebab-case names, reusing an existing topic. Read `courses/<topic>/profile.md` and relevant lesson sources if present. Ask once only when the subject or destination cannot be determined.
- Read [story and pedagogy](references/story-and-pedagogy.md). Choose two **different demonstrations**, not two themes. For each: what does the viewer predict, what one operation changes the outcome, and what will we see? Choose the one a muted viewer can verify with less setup. If both are labels and arrows, change the example. If the result is surprising but the reason is invisible, [isolate the missing step](references/story-and-pedagogy.md#when-a-surprising-result-is-not-yet-an-explanation).
- **Open [these rendered frames](assets/examples/proofs.jpg) as an image** before designing to calibrate *material craft and light-mode restraint*—not as a target for visual density. **Complexity is never a metric**: show only the structure the mechanism genuinely requires; if a single clean object proves the idea better than four panels, keep it simple. Read [visual direction](references/visual-and-motion.md) for **crafted light-mode minimalism** (crisp structural rules, tactile plates, print-grade pigments, zero blurry AI SaaS cards, zero barren wireframes). Choose a shot that would stop working if the nouns were replaced with another topic.
- Resolve the actual skill directory as `R`, `A=courses/<topic>/<slug>/assets`, `P=$A/<slug>-project`, `PY=${TEACH_RENDER_CACHE:-$HOME/.cache/teach-render}/venv/bin/python`. Default `16:9` (1920x1080) at `30` fps; `--aspect 9:16` recomposes for 1080x1920, `--fps 60` gives smoother spring/code/UI motion, and `--motion-blur` enables shutter blur on fast movers. Run `hyperframes doctor --json`; if needed provision the local cache with `bash "$R/scripts/setup_env.sh"`. Do not reinstall working tools.

## 2. Prove the shot on paper, then lock the voice

Scaffold a **new** project once, choosing one of the three light-mode minimalist material palettes (`swiss-paper`, `drafting-vellum` or `mineral-slate`). Pass `--fps 60` or `--motion-blur` when smooth spring motion or fast sweeps benefit, and request `--libs katex,rough,d3,three` selectively only for a concrete visual need. On revisions preserve existing work, and inspect the current project instead of scaffolding over it.

```bash
node "$R/scripts/scaffold_project.mjs" "$P" --aspect 16:9 --archetype swiss-paper --title "<question>"
```

Create the three short files in `$P` per the [worked example](references/story-and-pedagogy.md#worked-example):

1. `facts.md`: reproduce the example. Record sources, assumptions, actual inputs, intermediate states, surprising result and a second test. Run the code or compute the values independently. A plausible illustration is not a result.
2. `SPEC.md`: sketch the opening, decisive change and landing. For each: actor, framing, action, invariant and what the viewer should now infer. Include the discarded alternative in one line, concrete type/scale/color choices, and the most tempting wrong diagram to avoid.
3. `beats.json`: write what will change on screen **before** writing the corresponding `spoken` line. For important numeric or code readouts, set `expectText` from `facts.md` *before* implementing. Do not invent text just to assert it. Keep the first spoken question short enough that the experiment has started by 3s.

Read [voice and sound](references/sound-and-clock.md). Run from the workspace root; substitute the actual slug. For `--silent`, set `silent: true` in `beats.json`, use `display` for reading time and skip mastering. Edge-TTS sends text to a network service; use `--offline` for private material.

```bash
"$PY" "$R/scripts/script_check.py" "$P"
"$PY" "$R/scripts/tts_and_align.py" "$P" --srt-out "$A/<slug>.srt"
"$PY" "$R/scripts/heard_check.py" "$P" --json
node "$R/scripts/beat_compiler.mjs" "$P" --sync-html
```

Gate 1 checks structure; verify truth yourself. Gate 2 checks independent speech recognition, not listening quality. Fix blockers, inspect `REVIEW` items, and read `cues.json` for actual pauses, pronunciation, clause lengths and anchors. Split long setup, not just subtitles. Regenerate downstream files after copy or timing changes.

## 3. Build the hard part first

Read [HyperFrames and QA](references/hyperframes-and-qa.md). Author the actual mechanism in `compositions/`, not a mockup. Use one state model to drive geometry, labels, code and comparison. A new shot is welcome when the viewer needs another scale or viewpoint. Keep a recognizable point of reference. No permanent title/formula/status rails.

1. Lay out the **opening, hardest transition and payoff** on the voice clock first. Wire host(s) in `index.html`. Prefer direct `clock.T/E/S/P/B/Wd` calls where practical so static anchor checking catches typos; data-driven loops and helpers are allowed too (verify their runtime timing in the proof frames). Frame 0 must be a composed image. Include captions in the proof.
2. Run this cheap proof with the relevant beat IDs **before** filling in the rest:
   ```bash
   node "$R/scripts/beat_compiler.mjs" "$P" --sync-html --check
   "$PY" "$R/scripts/review_frames.py" "$P" --beats b01,b03,b05
   ```
3. Open the printed `phone-*.jpg` sheets. Cover the captions. Point to the evidence that separates the before and after. Can you see it at 360px? Does the claimed result follow from the drawn operation? If not, **change the framing, model or shot**, not the effects. Check the underlying full-size PNGs for fine alignment. Do not continue with a weak hero.
4. Finish the rest. Use `main.motion.json` to test real actors. Place any Foley on **contact or commit**, not automatically at the start of the spoken verb. Keep quiet by default. Mix narrated audio: `"$PY" "$R/scripts/audio_master.py" "$P" --wire-html`. Author `cover.html` as a standalone poster of the experiment, not a still with a generic slogan.

## 4. Separate technical checks from editorial review

```bash
node "$R/scripts/beat_compiler.mjs" "$P" --sync-html --check
node "$R/scripts/motion_gate.mjs" "$P" --json
hyperframes snapshot "$P" --review --json
"$PY" "$R/scripts/review_frames.py" "$P"
node "$R/scripts/cover_render.mjs" "$P" -o "$A/<slug>-cover.png" --aspect 16:9
```

Use the chosen aspect for the cover too. Gates 3-4 check render integrity and motion signals. Diagnose every warning; a long meaningful move or reading pause is not a reason to add a pulse. **Gate 5 is your visual and teaching decision**, not a script exit code:

- Open all `phone-*.jpg`, the default review sheets, any seam strips and the cover. Sample the decisive move with `hyperframes snapshot "$P" --range START,END --frames 8`. Verify the action itself, not just the endpoints.
- Test the [three reads](references/hyperframes-and-qa.md#three-reads). Fix wrong or unearned claims, illegible evidence, weak composition and broken seams before polish. Recheck changed moments. After two unsuccessful repair passes simplify the experiment; if a blocker remains, report it and keep the editable draft rather than claim success.

## 5. Deliver and inspect the actual file

```bash
hyperframes render "$P" --quality delivery --fps 30 -o "$A/<slug>.mp4"
# Use --fps 60 when scaffolded at 60 fps; add --resolution 4k (or portrait-4k) for DPR supersampling.
ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate:format=duration,size -of json "$A/<slug>.mp4"
node "$R/scripts/motion_gate.mjs" "$P" --mp4 "$A/<slug>.mp4" --json
"$PY" "$R/scripts/review_frames.py" "$P" --mp4 "$A/<slug>.mp4"
hyperframes audio "$A/<slug>.mp4" --json  # skip for silent
```

Check nonempty H.264, dimensions, frame rate, duration against `cues.json` (within a frame), expected audio or silence and measured loudness. Open the decoded sheets; check captions, font fallback, geometry and final hold against the proof. Record [review evidence](references/hyperframes-and-qa.md#review-evidence) in `$P/REVIEW.md`. If you cannot inspect images or audio, distinguish unverified work from measurements.

Return the MP4, SRT, cover PNG and editable project paths, duration, the question the viewer can now answer and any limitation. Do not call a mixed-language script a translated subtitle track. Keep technical logs in the project, not in place of the lesson.
