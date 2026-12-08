---
name: keep-going
description: Teach the next planned units of a course in courses/<topic>/ (generating Folio study units for concepts and running labs/tests), updating plan.json and learner.md as each unit finishes.
disable-model-invocation: true
argument-hint: "Course path or topic (e.g. courses/<topic>/)"
---

# Keep going

Teach the next planned units of a course in `courses/<topic>/`, calibrated to the learner's level and finishing each started unit in full.

## 1. Build the agenda

Resolve the course directory `courses/<topic>/` from the path or topic name the learner passed (such as `courses/<topic>/` or `<topic>`). If none was given, look for `courses/*/plan.json` with `"status": "active"`: use it if there is only one, ask which course to continue if there are several, or tell the learner no active course was found and stop if there are none.

Run `node <skill-dir>/scripts/units_today.mjs courses/<topic> --write`. It updates `plan.json` for today and prints today's units, any carried-over or pulled-forward units, and the status:

| Status | Action |
| --- | --- |
| `on track` | Continue. |
| `behind` | Name the carried-over units in one line. When carried-over units push today's agenda past 4 units, note the backlog and ask whether to work through them in order or revise `plan.json` first; otherwise continue with the carried-over units first. |
| `deadline passed` | Ask whether to extend `deadline` in `plan.json` or mark `status` as `abandoned`, and wait. If extended, update `plan.json` and re-run `units_today.mjs`; if abandoned, update `plan.json` and stop. |
| `all units done` | Report that the course is complete, and stop. |

Read `courses/<topic>/learner.md` when present to know what the learner already commands and where past misconceptions are.

**Done:** `units_today.mjs` lists at least one unit for today.

## 2. Teach the unit

Before teaching each unit, read the reference for its `kind`:

| Kind | Reference |
| --- | --- |
| `concept` | [references/concept.md](references/concept.md) |
| `lab` | [references/lab.md](references/lab.md) |
| `test` | [references/test.md](references/test.md) |

For the first unit of the session, briefly list today's unit titles (just `module/slug` and a short plain-language label — do not dump long jargon-heavy objectives for every unit up front), then start the first unit with its title and a plain-language summary of what we will learn. For subsequent units today, start directly with the unit's title and plain-language goal.

Default to teaching from scratch / intuition rather than assuming prior mastery. Use `learner.md` as background context; only skip basics if the learner explicitly shows they already know them.

**Done:** the unit's objective is passed.

## 3. Finish the unit

1. Run `node <skill-dir>/scripts/unit_finish.mjs courses/<topic> <slug>`. It marks the unit `done` on today's date in `plan.json` and closes the course when no planned units remain.
2. Read [references/learner.md](references/learner.md) and update `courses/<topic>/learner.md` (creating it if missing) for today's date.
3. Summarize in two or three lines what the unit established and any misconception corrected along the way.
4. Decide what happens next:
   - **0 planned units remain in the course:** report the course complete and stop.
   - **Another unit remains on today's agenda:** ask whether to start `<module>/<slug>` now; continue from Section 2 for the next unit if the learner continues, or stop if they choose to pause.
   - **No units remain on today's agenda:** report today's agenda complete and stop.

**Done:** every started unit is marked `done` in `plan.json`, `courses/<topic>/learner.md` is updated, and today's agenda is complete or the learner chose to stop after finishing the unit.
