# Design a demonstration, not a list of terms

A useful test: if the last frame vanished, could the viewer predict it? If the voice vanished, could they point to what caused it? A diagram that can illustrate any topic after changing its labels fails both tests.

## Choose a small, surprising case

Ask what someone with the wrong mental model would actually do. Find the smallest input where that model and the real system give **different observable answers**. Keep enough structure to see why. A single mistaken prediction makes a better opening than a tour of a whole chapter.

| Topic | Weak default | Better experiment | What the image must preserve |
| --- | --- | --- | --- |
| State and identity | Boxes marked stack and heap | Start with `a = [0]; b = a`. Compare `b[0] = 1` with `b = [1]` on fresh runs. Ask for `a[0]`. | Same list until rebinding. Mutating changes the slot; rebinding moves *one reference*, not the other. |
| Systems and time | A request flies through three servers | Two workers both read 7 before either writes. Freeze on the second write: why is the value 8, not 9? | One shared counter, two actual local snapshots, one time direction. State the non-atomic read/add/write assumption. |
| Data layout | Cache hierarchy pyramid | Mark a 64-byte line over aligned 4-byte elements. Compare reading indices 0, 15 and 16 on a cold cache. | Same physical scale. Under the simplified no-prefetch, no-eviction model, 15 is in the first line; 16 is not. |
| Geometry | A triangle and a list of coordinate spaces | Mark one corner. Rotate 90 degrees about the origin and translate, then exchange just those operations. Where does the corner land? | One axis convention, pivot and unit scale. Compute both endpoint positions; show the first divergence. |
| Signals | Timelines decorated with waves | Sample two unit sine waves at the same instants. Reveal their disagreement **between** readings. | One shared timebase. Every sample must actually lie on both curves. |

For a broad request, choose the narrowest experiment that still answers it. Do not switch subjects just because an example here is easier. When an everyday analogy is useful, keep its promises: show the actual object and match the mapping, then explicitly hand off to the real machine. Prefer the real object directly when simpler.

## Build a reason to keep watching

1. **Open on evidence (0-3s).** A result that looks impossible, two apparently identical states, or an input inviting a bet. Say what to watch. Not a greeting, course title, generic threat or preview montage. Example: "Both workers added one. Where did the other one go?"
2. **Let the viewer commit.** Give the input and the plausible wrong answer a short beat. For a longer pause, use `pause-guess` with `pauseAfterSec: 3`. No mandatory countdown.
3. **Reveal the exact divergence.** Slow the one irreversible action. Change one variable; hold all other relevant conditions fixed. The camera should not compete with a changing reference frame. Narrate the invisible cause, not the animation: "They both saved seven" rather than "the two arrows turn orange."
4. **Name it when earned.** Attach one real term to the action already seen. Use the language a learner would type into a debugger or look up. For a formula, grow it from the observed values; don't leave a second copy in a HUD. Distinguish conceptual application order from code evaluation order and from storage layout.
5. **Pay off the opening.** Return to the same framing with the one decisive difference. Test a nearby input or ask a question and show the answer. State the bound on the rule. End on the evidence, not a new summary chart or a generic CTA. Leave the last inference visible for about 2s.

These are jobs, not a quota of shots. Combine them when one shot does several jobs. A 20s proof beats a padded 60s lesson. Budget roughly one clause per visible operation, about 2-6s by the measured voice clock. Use a short sentence at the turn. Cut any line that neither changes the viewer's prediction nor explains an observed change. Avoid literal translations and formal transitions; read the whole script continuously in the learner's language.

## When a surprising result is not yet an explanation

Try removing the middle of the film. If the viewer would know just as much from a before/after cut, the mechanism is missing. Find the time interval, hidden state or change of viewpoint where the two explanations diverge. **Spend frames there.** A dramatic pause or the name of the phenomenon cannot do this job.

The [sampling scene](../assets/examples/math-morph-stage.html) demonstrates this edit. Stopping after the third beat would give a curiosity, not a reason. Here is its seven-beat direction; use local-language speech, not a translation of the stage directions.

| Beat | What the viewer sees | Possible line |
| --- | --- | --- |
| b01 | Seven dots, no fitted curve | "Can you tell the frequency from these dots?" |
| b02 | Equal time intervals appear. One cycle passes through the dots. | "We measured every sixth of a second. One cycle per second fits." |
| b03 | A second trace passes through the same dots | "So do seven. How?" |
| b04 | Isolate the first interval. A rotating arm draws the first trace with its height. | "Between readings, the blue arm turns a sixth of a circle." |
| b05 | Same interval, same starting angle. The other arm lands at the same angle. | "The red one sneaks in a whole extra turn. We never see it at the dots." |
| b06 | Return to the graph. Mark a new instant; delay showing the values. | "What if we also measured at a quarter second?" |
| b07 | Reveal the peak and trough, then restore the original readings | "One is at the top, one at the bottom. Our original samples missed that difference." |

Check independently: for `sin(2*pi*f*t)` with the same starting phase, the difference in cycles at `t=k/6` is `(7-1)*k/6 = k`. At `t=1/4` with zero starting phase the values are `+1` and `-1`. Transfer: 13 Hz would match the original samples too. One extra reading distinguishes **this pair**, not every possible signal. Keep that limit in the final wording.

## Worked example

A ring with eight usable slots. Write index means **next** write. No reads, no overwrite. Compare the start with the first full state. This is not the implementation that permanently reserves a slot. Below is a complete short planning example for [the ring scene](../assets/examples/one-stage-mechanism.html), not text to reuse on other topics.

**`facts.md`**: cite the lesson, spec or implementation and use an independently reproducible trace. For this constructed case the source of the trace is the following definition:

```python
slots = [None] * 8
read = write = count = 0
for n in range(9):
    assert count == sum(x is not None for x in slots)
    if n in (0, 7, 8): print(read, write, count)
    if count < len(slots):
        slots[write] = n
        write = (write + 1) % len(slots)
        count += 1
```

Observed triples: `(0,0,0)`, `(0,7,7)`, `(0,0,8)`. Only the count distinguishes the two equal-index states here. Transfer: with four usable slots, the fourth write returns the index to zero too. The counter is *one* solution, not the only one.

**`SPEC.md`**: use a compact director's note, not a list of adjectives.

```text
Question: Does read == write prove empty? Rejected: a straight queue hides wrapping.
Frame: 1920x1080, fixed 8-sector ring centered at (1190,470), 1018px wide.
Look: drafting stone #eceeeb, machined chalk empty slots, Braun orange #e54d1f for writes.
Type: 156px status, 66px tabular indices, 56px slot IDs. No second legend.
Open: both needles at slot 0; count 0. Ask for the state.
Change: lift and fill sectors clockwise. Read stays at 0. Stop at slot 7.
Payoff: fill last slot; orange needle meets graphite at 0. Hold 8/8. One click.
Reject: rotating the ring instead of the writer; showing one slot empty at full.
```

**`beats.json`**: every beat needs a unique ID, scene, act, layout, treatment, camera and spoken or display text. Add real `termMap` entries for new teaching terms; symbols/values already explained by the experiment need no extra glossary. `realityMap` records the constraint that must survive every reframe. `expectText` is an exact visible text assertion per standalone `#id`, not a CSS expression. It runs at the landing frame, normally `speechEnd - 0.30s`. Leave enough time for it to land.

```json
{
  "title": "Does zero mean empty?",
  "archetype": "drafting-vellum", "language": "en", "fps": 30, "bgm": "none",
  "termMap": [{"term":"write", "worldObject":"orange index", "worldVerb":"points at the next slot"}],
  "realityMap": [{"realThing":"eight usable slots", "visualForm":"eight raised or recessed sectors", "invariant":"filled sectors equal count; the next write index is count modulo eight while no reads occur"}],
  "beats": [
    {"id":"b01", "scene":"s01-main", "act":"hook", "layout":"one-stage", "camera":"hold", "treatment":"controlled-comparison", "spoken":"Do two zeros mean empty?", "pauseAfterSec":0.3, "expectText":{"#count":"0", "#write":"0"}},
    {"id":"b02", "scene":"s01-main", "act":"mechanism", "layout":"one-stage", "camera":"hold", "treatment":"state-trace", "spoken":"Write seven items without reading. One slot left.", "onScreenTerms":["write"], "pauseAfterSec":0.4, "expectText":{"#count":"7", "#write":"7"}},
    {"id":"b03", "scene":"s01-main", "act":"recap", "layout":"one-stage", "camera":"hold", "treatment":"visual-callback", "spoken":"Write the last item. Both zero, but full. Check the count.", "pauseAfterSec":2, "expectText":{"#count":"8", "#write":"0"}, "sfx":[{"type":"click", "at":"start", "offsetSec":0.78}]}
  ]
}
```

For `--silent`, set `silent: true`, make each `display` a short editorial line, not the full narration. Aim for at most 8 English words or 14 CJK characters; verify actual reading time. Use `suppressCaption: true` only if the scene already carries the equivalent message. It suppresses the burned-in text, not the exported SRT.

## Check before committing to a script

- Trace **both** the expected and mistaken paths from the same starting state. If they coincide, choose a discriminating input. Never exaggerate a failure with arbitrary skew, a red X or an invented output.
- Check the convention, units, rounding, sign and direction. For example, a projection output in homogeneous clip coordinates is not yet NDC: divide by `w` after clipping, and state the API convention if discussing ranges. Do not label a schematic as measured data.
- For nonnumeric ideas, name an observable relation (which object is shared, which work can overlap). A meaningful `expectText` can check a computed value but not whether a line actually ends on the right object. Verify that in the images.
- Keep the promises aligned: cover question, opening bet, experiment and final answer must be about the same thing. Do not introduce a second mechanism for the sake of variety.
