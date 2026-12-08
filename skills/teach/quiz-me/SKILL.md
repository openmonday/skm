---
name: quiz-me
description: Quiz archived study notes (both planned course units and standalone notes) in Q&A form, checking due spaced-retrieval items first and then probing deeper until a miss.
disable-model-invocation: true
argument-hint: "Which topics or note folders? (default: all archived notes)"
---

# Quiz me

Review all archived study notes through Q&A to find the edge of what the learner knows: check items due for spaced retrieval first, then press each item deeper until a question finds a miss.

## 1. Load archived notes

When the learner names specific topics or folders (such as `courses/<topic>/` or `notes/<topic>/`), pass them; otherwise scan the whole workspace:

```bash
node <skill-dir>/scripts/reviews_due.mjs --workspace .
```

It lists every finished course unit from `courses/*/plan.json` and every archived standalone note under `notes/<topic>/` in drill order (`due` items first, then `early`), paired with its note path and `courses/<topic>/reviews.json` state. If it lists 0 items, say no archived notes or finished units were found and stop.

Read each existing note, each topic's `courses/<topic>/learner.md` when present, and any files in `notes/logs/`, and list the wrong models and stuck points that concern these items.

**Done:** you have the drill order and the list of known weak points.

## 2. Drill through Q&A

Follow these rules for every question and answer throughout the drill:

- **One question per message.** Ask one question and stop; give no hint, choice, or answer inside a question.
- **Test production, not recall.** Make the learner explain why a mechanism holds, compute, derive, predict behavior, diagnose a bug, or construct a counterexample. Recognition, recited definitions, and yes/no questions do not count.
- **Use unseen cases.** Pick only cases that appear in no lesson note or log, so the learner answers from the idea rather than memory of the case.
- **Judge plainly in the subject's terms.** Say "wrong" and exactly what is wrong, using the subject's real values and parts; analogies from other domains stay out.
- **Repair every miss.** Give the correct idea with its reason in a few lines, then ask the same idea on a new case until the learner answers it correctly once.

### Review due items

Skip this part when no items are `due`. Otherwise tell the learner once: answer from memory, without notes, and end each answer with `sure` or `guess`.

Ask one question per `due` item at the level of its objective (for a `lab` unit, test the mechanism, invariant, or edge case behind what it built), aimed at its known weak point when it has one. Interleave across `due` items when more than one is due so no two questions in a row come from the same item. Grade:

| Answer | Result |
| --- | --- |
| Correct, complete, and `sure` | `pass` |
| Correct but `guess` | `fail`; confirm it is right and say what makes it right |
| Wrong, vague, or recognition-level | `fail` |

When a `fail` was answered `sure`, ask what made the wrong answer feel right before correcting it. Record the first question's result for each item with:

```bash
node <skill-dir>/scripts/review_record.mjs courses/<topic> <slug> pass|fail
```

### Go deeper

Take every listed item in drill order. Ask follow-ups that each go one level further than the last answer reached:

1. The reason behind the last answer: why it holds, and what it depends on.
2. Boundary and edge cases: the smallest, largest, empty, overflowing, concurrent, or degenerate case.
3. A changed assumption: what breaks when one condition of the mechanism is removed or reversed.
4. Combination: a problem that needs this item together with another archived note, across topics when they connect.
5. The hardest problems in the item's sources, or counterexamples the learner must construct.

Leave an item after repairing its first miss, or after level 5 without one.

**Done:** every `due` item (if any) has a recorded result in `reviews.json`, and either every item has been pressed or the learner chose to stop.

## 3. Update learner state and report

For each quizzed `<topic>`, update `courses/<topic>/learner.md` (creating it if missing) for today's date (`YYYY-MM-DD`):

- Move any previously recorded gap from an earlier date to `## Commands` when the learner answered it unaided and `sure` on a new case today.
- Add or append today's date under `## Gaps` for any new or recurring wrong model exposed during due review or deeper probing.

Report:

- For each topic with `due` items reviewed: the due-review score and the next due date of each failed item.
- For each item pressed: the deepest level answered and the miss that stopped it (if any).
