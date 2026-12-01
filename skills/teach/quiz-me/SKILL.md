---
name: quiz-me
description: Review concepts from finished units across courses, checking due spaced-retrieval units first and then probing deeper until a miss.
disable-model-invocation: true
argument-hint: "Which courses or topics? (default: all)"
---

# Quiz me

Review concepts across finished units to find the edge of what the learner knows: check the units due for spaced retrieval first, then press every finished unit deeper until a question finds a miss.

<rules>

- Ask one question per message, then stop. Give no hint, choice, or answer inside a question.
- Every question tests conceptual understanding by making the learner produce: explain why a mechanism holds, compute, derive, predict behavior, diagnose a bug, or construct a counterexample. Recognition, recited definitions, and yes/no questions do not count.
- Use only cases that appear in no lesson note or log, so the learner answers from the idea rather than memory of the case.
- Judge each answer plainly: say "wrong" and exactly what is wrong, in the subject's own terms, with its real values and parts.
- After a miss, give the correct idea with its reason in a few lines, then ask the same idea on a new case until the learner answers it correctly once.

</rules>

## 1. Load what was learned

Use the courses the learner names (as `.courses/<topic>/` or `<topic>`); otherwise every `.courses/*/` with a `plan.json`. Run:

```bash
node <skill-dir>/scripts/reviews_due.mjs .courses/<topic>...
```

It lists every finished unit from `plan.json` and `reviews.json` in drill order, `due` ones first, each with its note path `<topic>/<module>/<slug>.md`. Read each existing note, each course's `learner.md` when present, and any files in `logs/`, and list the wrong models and stuck points that concern these units.

When the learner names a note folder `<topic>/` with no `.courses/<topic>/plan.json`, read its notes directly, skip step 2, and run step 3 on them. When there are neither finished course units nor named notes, say so and stop.

**Done:** you have the drill order and the list of known weak points.

## 2. Review the due units

When no units are `due`, skip to step 3. Otherwise tell the learner once: answer from memory, without notes, and end each answer with `sure` or `guess`.

Ask one question per `due` unit at the level of its objective (for a `lab` unit, test the mechanism, invariant, or edge case behind what it built), aimed at its known weak point when it has one. Interleave so no two questions in a row come from the same unit. Grade:

| Answer | Result |
| --- | --- |
| Correct, complete, and `sure` | `pass` |
| Correct but `guess` | `fail`; confirm it is right and say what makes it right |
| Wrong, vague, or recognition-level | `fail` |

When a `fail` was answered `sure`, ask what made the wrong answer feel right before correcting it. Record the first question's result for each unit with `node <skill-dir>/scripts/review_record.mjs .courses/<topic> <slug> pass|fail`.

**Done:** every `due` unit has one recorded result in `reviews.json`.

## 3. Go deeper

Take every finished unit in drill order. Ask follow-ups that each go one level further than the last answer reached:

1. The reason behind the last answer: why it holds, and what it depends on.
2. Boundary and edge cases: the smallest, largest, empty, overflowing, concurrent, or degenerate case.
3. A changed assumption: what breaks when one condition of the mechanism is removed or reversed.
4. Combination: a problem that needs this unit together with another finished unit, across courses when they connect.
5. The hardest problems in the unit's sources, or counterexamples the learner must construct.

Leave a unit after repairing its first miss, or after level 5 without one.

**Done:** the learner stopped, or every finished unit has been pressed. Report the due-review score per course, the next due date of each failed unit, and each unit's deepest level answered with the miss that stopped it.
