---
name: keep-going
description: Teach the next planned units of a course in .courses/<topic>/ in conversation, updating plan.json and learner.md as each unit finishes.
disable-model-invocation: true
argument-hint: "Course path or topic (e.g. .courses/<topic>/)"
---

# Keep going

Teach the next planned units of a course in `.courses/<topic>/`, calibrated to the learner's level and finishing each started unit in full.

## 1. Build the agenda

Resolve the course directory `.courses/<topic>/` from the path or topic name the learner passed (such as `.courses/<topic>/` or `<topic>`). If none was given, look for `.courses/*/plan.json` with `"status": "active"`: use it if there is only one, ask which course to continue if there are several, or tell the learner no active course was found and stop if there are none.

Run `node <skill-dir>/scripts/units_today.mjs .courses/<topic> --write`. It updates `plan.json` for today and prints today's units, any carried-over or pulled-forward units, and the status:

| Status | Action |
| --- | --- |
| `on track` | Continue. |
| `behind` | Name the carried-over units in one line. When carried-over units push today's agenda past 4 units, note the backlog and ask whether to work through them in order or revise `plan.json` first; otherwise continue with the carried-over units first. |
| `deadline passed` | Ask whether to extend `deadline` in `plan.json` or mark `status` as `abandoned`, and wait. If extended, update `plan.json` and re-run `units_today.mjs`; if abandoned, update `plan.json` and stop. |
| `all units done` | Report that the course is complete, and stop. |

Read `.courses/<topic>/learner.md` when present to check `Commands` and `Gaps` for today's units, their `requires`, and any `concepts` they practice. Also check the most recent file in `logs/` (when present) for `Retry` items or `Stuck points` tagged `<topic>/`, and treat them alongside `learner.md` `Gaps` in step 2.

**Done:** `units_today.mjs` lists at least one unit for today.

## 2. Teach the unit

Before teaching each unit, read the reference for its `kind`:

| Kind | Reference |
| --- | --- |
| `concept` | [references/concept.md](references/concept.md) |
| `lab` | [references/lab.md](references/lab.md) |
| `test` | [references/test.md](references/test.md) |

For the first unit of the session, list today's agenda (one line per unit: `kind`, `module/slug`, `objective`) and start the unit in the same message with its title and objective. For subsequent units today, start directly with the unit's title and objective.

For `concept` and `lab` units, set the starting point from `learner.md`:

- **Recorded gap** on this unit, a unit in `requires`, or a unit in `concepts`: ask that idea on a new case first, and teach it when the answer is wrong.
- **Prerequisites in `Commands`** with no `Gaps`: start directly at the unit's objective.
- **Level unclear** (`learner.md` missing or silent on the prerequisites): ask one diagnostic question (up to two if needed) on a prerequisite the objective rests on, and start teaching from where the answer lands.

Follow these rules while teaching:

- **Explain in the subject's own terms.** State what the thing physically or formally is, what it does, and its mechanism with real parts and numbers—for example, "A CPU cache is on-die SRAM, ~100× faster than DRAM, holding copies of recently used 64-byte lines so loads take a few cycles instead of hundreds." Analogies and metaphors from other domains stay out. When the real mechanism is too large to show, show a smaller real instance. Introduce a term only when the objective uses it, defined by what it concretely is.
- **Let the learner do the thinking.** End each message with one question or task (predict, derive, compute, write—or the whole test for a `test` unit) and stop. Hold back answers, hints, solution code, and summaries until the learner responds.
- **Hold a high bar.** Take large steps while answers come back fast and right. Judge each answer plainly: say "wrong" and exactly what is wrong. Agreement, recognition, or "makes sense" shows nothing; only an answer the learner produced counts.

**Done:** the unit's objective is passed.

## 3. Finish the unit

1. Run `node <skill-dir>/scripts/unit_finish.mjs .courses/<topic> <slug>`. It marks the unit `done` on today's date in `plan.json` and closes the course when no planned units remain.
2. Read [references/learner.md](references/learner.md) and update `.courses/<topic>/learner.md` (creating it if missing) for today's date.
3. Summarize in two or three lines what the unit established and any misconception corrected along the way.
4. Decide what happens next:
   - **0 planned units remain in the course:** report the course complete and stop.
   - **Another unit remains on today's agenda:** ask whether to start `<module>/<slug>` now; continue from Section 2 for the next unit if the learner continues, or stop if they choose to pause.
   - **No units remain on today's agenda:** report today's agenda complete and stop.

**Done:** every started unit is marked `done` in `plan.json`, `.courses/<topic>/learner.md` is updated, and today's agenda is complete or the learner chose to stop after finishing the unit.
