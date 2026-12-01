---
name: tighten-skill
description: Tightens an existing skill so an agent executes it predictably, using fewer words without losing behavior.
disable-model-invocation: true
---

# Tighten a skill

Make a skill shorter and more predictable without losing behavior. Each step of the optimized skill should carry only the material that step needs, so the agent keeps its attention on the current step.

## 1. Audit

Run `scripts/skill_lint.py <skill-dir>` and keep its output as the baseline. It lists each file with its role and word count, the word count of each numbered step in `SKILL.md`, and flags misplaced files, frontmatter errors, broken or unreachable links, pointers loaded before their step, and `SKILL.md` sentences that repeat a reference.

Read every file and list the skill's job, its trigger, and each behavior (step, rule, format, example). If the skill has two jobs, propose a split and wait for the user.

**Done:** the behavior list is complete and the job fits in one sentence.

## 2. Diagnose

Open `references/checklist.md` and judge each file of the skill against its items. Record each finding with its location. For a review-only request, report the findings and stop.

**Done:** every audit flag and checklist item has a finding or an explicit "fine".

## 3. Rewrite

Fix the findings while keeping every listed behavior:

- Move each block that only one step uses out of `SKILL.md` into `references/` (instructions) or `assets/` (output templates). Point to it from that step, and say when the step reads it. Use the size rule in the checklist's Progressive disclosure item.
- Keep each step's goal, procedure, and **Done** condition in `SKILL.md`.
- Ask the user, with a recommended answer, about any business rule the skill leaves open.

**Done:** every behavior is kept, merged, or intentionally removed, and no file is read before the step that needs it.

## 4. Verify

Rerun the audit until it ends with `✔ no issues`, or explain each remaining flag. Run the target skill's tests if it has any. Then report:

- Words before → after, from the two audits
- Per-step words before → after, from the two audits
- Main changes, by checklist item
- Removed or changed behavior, with reasons
- Open questions and any check you could not run
