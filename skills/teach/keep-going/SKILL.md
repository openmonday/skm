---
name: keep-going
description: Teach the next planned units of a course in .courses/<topic>/ in conversation, finishing each unit completely.
disable-model-invocation: true
argument-hint: "Which course? e.g. .courses/<topic>/"
---

# Keep going

Teach the next planned units of a course in `.courses/<topic>/`, calibrated to the learner's level and finishing each started unit in full.

<rules>

- **Explain the thing in its own terms.** Say what it physically or formally is, what it does, and the mechanism, with its real parts and numbers: "A CPU cache is SRAM on the processor die, much smaller than DRAM main memory and about 100× faster; it holds copies of recently used 64-byte memory lines, so most loads finish in a few cycles instead of hundreds." Analogies and metaphors from other domains stay out. When the real mechanism is too large to show, show a smaller real instance of it. Add a term only when the objective uses it, defined by what it concretely is.
- **The learner does the thinking.** End each message with one question or task (predict, derive, compute, write) and stop there. Answers, hints, solution code, and summaries come only after the learner's attempt.
- **Hold a high bar.** Take large steps while answers come back fast and right. Judge each answer plainly: say "wrong" and exactly what is wrong. Agreement, recognition, or "makes sense" shows nothing; only an answer the learner produced counts.

</rules>

## 1. Build the agenda

Use the course the learner names, as `.courses/<topic>/` or `<topic>`; otherwise the only `.courses/*/plan.json` with `"status": "active"`, asking when there are several.

Run `node <skill-dir>/scripts/units_today.mjs .courses/<topic> --write`. It carries overdue planned units to today, pulls the next unit forward when today has none, saves `plan.json`, and prints today's units and a status:

| Status | Action |
| --- | --- |
| `on track` | Continue. |
| `behind` | Name the carried-over units in one line and continue with them first. |
| `deadline passed` | Ask whether to move `deadline` in `plan.json` or set `status` to `abandoned`, and wait. |
| `all units done` | Report that the course is complete, and stop. |

Read `.courses/<topic>/learner.md` when present to check `Commands` and `Gaps` for today's units and their `requires`.

**Done:** `units_today.mjs` lists at least one unit for today.

## 2. Teach the unit

Show today's agenda as one line per unit (kind, `module/slug`, objective) and start the first unit in the same message, naming its title and objective.

For `concept` and `lab` units, calibrate the starting point from `learner.md`:

- **Recorded gap** on this unit or a unit in `requires`: ask that idea on a new case first, and teach it when the answer is wrong.
- **Prerequisites in `Commands`** with no `Gaps`: start directly at the unit's objective.
- **Level unclear** (`learner.md` missing or silent on the prerequisites): ask one diagnostic question (up to two if needed) on a prerequisite the objective rests on, and start teaching from where the answer lands.

Read the unit's reference before teaching it:

| Kind | Reference |
| --- | --- |
| `concept` | [references/concept.md](references/concept.md) |
| `lab` | [references/lab.md](references/lab.md) |
| `test` | [references/test.md](references/test.md) |

**Done:** the unit's objective is passed.

## 3. Finish the unit

1. Run `node <skill-dir>/scripts/unit_finish.mjs .courses/<topic> <slug>`. It marks the unit `done` on today's date in `plan.json` and closes the course when no planned units remain.
2. Summarize in two or three lines what the unit established and any misconception corrected along the way.
3. When 0 planned units remain in the course, report the course complete and stop. When another unit remains on today's agenda, ask whether to start `<module>/<slug>` now, and repeat steps 2–3 if the learner continues; otherwise report today's agenda complete and stop.

**Done:** every started unit is marked `done` in `plan.json`, and today's agenda is complete or the learner chose to stop after finishing the unit.
