---
name: schedule
description: Plan a deadline-bound learning goal as scheduled units in courses/<topic>/plan.json.
disable-model-invocation: true
argument-hint: "What do you want to master, and by when?"
---

# Schedule a course

Turn a deadline-bound learning goal (such as "finish CS:APP chapters 2–3 and solve their homework problems within 7 days") into `courses/<topic>/plan.json`: one-objective units grouped by module and scheduled from today (day 1) to the deadline.

## 1. Read the ground

If the learner gave no goal or topic, ask what they want to master and by when, and wait.

Pick a kebab-case `<topic>`, reusing an existing `courses/<topic>/` or `notes/<topic>/` folder when the goal belongs to it. When `courses/<topic>/plan.json` already exists, this run revises it: keep `start` unchanged, keep every `done` unit's `slug`, `module`, `day`, and `status`, preserve unchanged units' `slug` and `module`, and change only what the learner asked.

Read `courses/<topic>/learner.md` and any notes under `notes/<topic>/` when present. Gather the remaining facts from the material itself: syllabus, table of contents, exercise sets, exams, and any local files or links the learner named. If a named source cannot be read, tell the learner what is missing and ask for its outline or permission to use a standard structure before continuing.

**Done:** you know the chapters, lectures, and exercise sets the goal covers, plus what `learner.md` and `notes/<topic>/` show the learner already commands.

## 2. Fix the goal

Fix four facts before drafting units:

- **Scope**: the chapters, lectures, or topics the goal covers.
- **Target depth**: how deep the learner wants to go—for example, *intuition / survey* (core ideas and trade-offs), *standard / exam-ready* (strictly the material's formulas, examples, and standard problems), or *deep mastery* (full derivations, proofs, edge cases, and hardest problems). Recommend a depth matching the material and time span when the learner does not state one.
- **Deadline**: an absolute `YYYY-MM-DD` date. Today is day 1, so a span of `N` days ends `N - 1` days after today ("in a week" = 7 days = 6 days after today).
- **Done test**: evidence on the deadline calibrated to the chosen **target depth** (not automatically the hardest possible exam). Having read or watched everything is not evidence.

Infer what the request, the material, or an existing `plan.json` already states. Ask about any missing or ambiguous facts in one round—each with a recommended answer so "yes" accepts it—and wait. When `ask_user` is available, use it with the recommended answer preselected.

**Done:** scope, target depth, deadline, and done test are all fixed.

## 3. Draft the units

Calibrate every unit strictly to the agreed **target depth** and `sources`:

<unit_rules>
- **Modules:** group units into modules matching the material's chapters or parts.
- **Objectives:** give each unit one checkable objective finishable in one sitting, matching the target depth (e.g., *explain/compare* for survey, *apply/compute* from the material for standard, *derive/prove* for deep mastery). Ground objectives in `sources` rather than injecting unmentioned theorems or algorithms.
- **Kinds:** use `concept` for objectives to explain, derive, or work out by hand, and `lab` only for parts that require writing and running code (drawing from the material's coding exercises and labs—avoid adding unnecessary `lab` units). Always teach before practice: never bundle new theory into a `lab` unit, and make every `lab` directly practice or verify earlier `concept` units.
- **Final test:** when `doneTest` is an exam or graded build, end the last day with a `test` unit that runs it, assessing the terminal units.
- **Pacing:** schedule prerequisites first and spread units evenly across the days to the deadline. On multi-day plans, leave the last day light (only the `test` unit, or at most one new unit when there is no `test` unit) for testing and catch-up.
- **Exclusions:** omit material that `learner.md`, existing notes under `notes/<topic>/`, or the learner's request show they already command.
</unit_rules>

If the scope at the chosen depth does not fit before the deadline, show the load and ask the learner to choose between lowering the target depth, cutting named low-value units, or extending the deadline (recommending one), and wait.

**Done:** every unit has a module, kind, checkable objective, sources, prerequisites, and a day on or before the deadline.

## 4. Confirm once

Present the plan compactly: scope, target depth, done test, deadline, one line per day listing its units (`kind`, `module`, `title`), and any omitted material. Ask the learner to approve or name changes, and wait.

Apply requested changes and move to step 5 without re-confirming, unless a change alters `doneTest` or `deadline`—in that case, confirm once more.

**Done:** the learner approved, or named changes you applied.

## 5. Save and check

Read [references/plan.md](references/plan.md) and write `courses/<topic>/plan.json`. Run:

```bash
node <skill-dir>/scripts/plan_check.mjs courses/<topic>/plan.json
```

The script exits 1 with one problem per line when invalid, or exits 0 with a summary line when valid. Fix every reported problem and re-run until it exits 0.

**Done:** `plan_check.mjs` exits 0. Report `courses/<topic>/plan.json` and today's scheduled units.
