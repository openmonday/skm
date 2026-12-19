---
name: quiz-me
description: Quiz finished landmarks and archived study notes in Q&A form, reviewing due landmarks first (from completion time and box/due in plan.json) and probing deeper until a miss.
disable-model-invocation: true
argument-hint: "Which topics or note folders? (default: all finished landmarks and archived notes)"
---

# Quiz me

Review finished landmarks and archived notes through Q&A to find the edge of what the learner knows: check landmarks due for spaced retrieval first, then press each item deeper until a question finds a miss.

## 1. Load review items

When the learner names specific topics or folders (such as `courses/<topic>/` or `notes/<topic>/`), pass them; otherwise scan the whole workspace:

```bash
node <skill-dir>/scripts/reviews_due.mjs --workspace .
```

It lists every finished `landmark` from `courses/*/plan.json` (defaulting to box 1 due one day after completion `day`, or using `box` and `due` on the landmark node) followed by any other archived notes under `notes/<topic>/` (`due` landmarks first, then `early` landmarks, then archived `note`s). If it lists 0 items, say no finished landmarks or archived notes were found and stop.

Read each existing note, `courses/<topic>/plan.json`, `courses/<topic>/profile.md` when present, and any files in `notes/logs/`, and list the wrong models and stuck points that concern these items.

**Done:** you have the drill order and the list of known weak points.

## 2. Drill through Q&A

Follow these rules for every question and answer throughout the drill:

- **One question per message.** Ask one question and stop; give no hint, choice, or answer inside a question.
- **Test production, not recall.** Make the learner explain why a mechanism holds, compute, derive, predict behavior, diagnose a bug, or construct a counterexample. Recognition, recited definitions, and yes/no questions do not count.
- **Use unseen cases.** Pick only cases that appear in no lesson note or log, so the learner answers from the idea rather than memory of the case.
- **Judge plainly in the subject's terms.** Say "wrong" and exactly what is wrong, using the subject's real values and parts; analogies from other domains stay out.
- **Repair every miss.** Give the correct idea with its reason in a few lines, then ask the same idea on a new case until the learner answers it correctly once.

### Review due landmarks

Skip this part when no landmarks are `due`. Otherwise tell the learner once: answer from memory, without notes, and end each answer with `sure` or `guess`.

- **Interleave** across `due` landmarks when more than one is due so no two questions in a row come from the same landmark. Ask one question per `due` landmark at the level of its capability objective, aimed at its known weak point when it has one. Grade:

| Answer | Result |
| --- | --- |
| Correct, complete, and `sure` | `pass` |
| Correct but `guess` | `fail`; confirm it is right and say what makes it right |
| Wrong, vague, or recognition-level | `fail` |

When a `fail` was answered `sure`, ask what made the wrong answer feel right before correcting it. Record the first question's result directly in `plan.json` with:

```bash
node <skill-dir>/scripts/review_record.mjs courses/<topic> <landmark-slug> pass|fail
```

### Go deeper

Take every listed item in drill order (landmarks and archived notes). Ask follow-ups that each go one level further than the last answer reached:

1. The reason behind the last answer: why it holds, and what it depends on.
2. Boundary and edge cases: the smallest, largest, empty, overflowing, concurrent, or degenerate case.
3. A changed assumption: what breaks when one condition of the mechanism is removed or reversed.
4. Combination: a problem that needs this item together with another landmark or archived note, across topics when they connect.
5. The hardest problems in the item's sources, or counterexamples the learner must construct.

Leave an item after repairing its first miss, or after level 5 without one.

**Done:** every `due` landmark (if any) has an updated `box` and `due` in `plan.json`, and either every item has been pressed or the learner chose to stop.

## 3. Update learner state and report

For each quizzed `<topic>`, update `courses/<topic>/profile.md` (creating it if missing) for today's date (`YYYY-MM-DD`):

- Move any previously recorded gap from an earlier date to `## Commands` when the learner answered it unaided and `sure` on a new case today.
- Add or append today's date under `## Gaps` for any new or recurring wrong model exposed during due review or deeper probing.

Report:

- For each topic with `due` landmarks reviewed: the due-review score and the next `due` date of each updated landmark.
- For each item pressed: the deepest level answered and the miss that stopped it (if any).
