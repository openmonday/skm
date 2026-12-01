---
name: schedule
description: Plan a deadline-bound learning goal as scheduled units in .courses/<topic>/plan.json.
disable-model-invocation: true
argument-hint: "What do you want to master, and by when?"
---

# Schedule a course

Turn a goal with a deadline, such as "finish CS:APP chapters 2–3 and solve their homework problems within 7 days", into `.courses/<topic>/plan.json`: units with one objective each, grouped by module and scheduled from today, day 1, to the deadline.

## 1. Read the ground

Pick a kebab-case `<topic>`, reusing an existing `.courses/<topic>/` or `<topic>/` folder when the goal belongs to it. When `.courses/<topic>/plan.json` exists, this run revises it: keep every unit's `slug`, `module`, and `status`, and change only what the learner asked.

Read `.courses/<topic>/learner.md` and any notes under `<topic>/` when they exist. Gather the remaining facts from the material itself: the syllabus, table of contents, exercise sets, exams, and any local files the learner named.

**Done:** you know every chapter, lecture, and exercise set the goal covers, plus what `learner.md` and `<topic>/` show the learner already commands.

## 2. Fix the goal

The plan needs three facts:

- **Outcome**: the whole scope the goal names, at full depth.
- **Deadline**: an absolute `YYYY-MM-DD` date. "In a week" ends six days after today.
- **Done test**: evidence on the deadline that the outcome is reached, at the level of the material's hardest assessments: the course's final exam, every starred exercise, or a working build. Having read or watched everything is not evidence.

Infer what the request and the material state. Ask about the rest in one round, each question with a recommended answer so "yes" accepts it, and wait.

**Done:** all three facts are fixed.

## 3. Draft the units

Plot for a fast, capable learner, aiming at mastery of the whole scope:

- Group units into modules that follow the material's own chapters or parts.
- Give each unit one checkable objective ("derive the IEEE 754 encoding of -6.25", "write a malloc that passes the trace tests") that a focused learner finishes in one sitting.
- Make an objective to build, run, or compute a `lab` unit, and one to explain or derive a `concept` unit, using the material's own exercises and labs. When the done test is an exam or a graded build, end the last day with a `test` unit that runs it.
- Schedule prerequisites first, spread units evenly over the days to the deadline, and leave the last day light for the test and catch-up.
- Leave out material that `learner.md`, existing notes under `<topic>/`, or the learner's request show they already command.

When the scope does not fit before the deadline, keep the outcome and the done test, show the units per day it would take, and ask the learner to choose a named cut of the lowest-value units or a later deadline; recommend one.

**Done:** every unit has a module, kind, checkable objective, sources, prerequisites, and day within the deadline.

## 4. Confirm once

Show the course compactly: outcome, done test, deadline, one line per day listing its units (kind, module, title), and any material left out. Ask the learner to approve it or name changes. Apply requested changes without showing the plan again, unless a change alters the done test or the deadline.

**Done:** the learner approved, or named changes you applied.

## 5. Save and check

Write `.courses/<topic>/plan.json` in the format of [references/plan.md](references/plan.md), then run `node <skill-dir>/scripts/plan_check.mjs .courses/<topic>/plan.json` and fix every problem it reports.

**Done:** `plan_check.mjs` exits 0. Report `.courses/<topic>/plan.json` and today's scheduled units.
