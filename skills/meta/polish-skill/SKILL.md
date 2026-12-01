---
name: polish-skill
description: Rewrites an existing skill's instructions so an agent executes them exactly, with a clear procedure, concrete rules, and only the words each step needs, without losing behavior.
disable-model-invocation: true
---

# Polish a skill

Rewrite how a skill is expressed so that a capable new hire who reads it knows exactly what to do at each step. Keep every behavior; change only how it is said and where it lives.

## 1. Audit

Run `scripts/skill_audit.py <skill-dir>` and keep its output as the baseline. It lists each file with its role and word count and the words in each numbered step of `SKILL.md`. It flags misplaced files, frontmatter errors, broken or unreachable links, references loaded before the step that reads them, and `SKILL.md` sentences that repeat a reference.

Read every file and list the skill's job, its trigger, and each behavior: step, rule, format, example. If the skill has two jobs, propose a split and wait for the user.

**Done:** the behavior list is complete and the job fits in one sentence.

## 2. Diagnose

Read [references/principles.md](references/principles.md) now. Judge every file of the skill against each principle and record each finding with its location. For a review-only request, report the findings and stop.

**Done:** every audit flag and every principle has a finding or an explicit "fine".

## 3. Rewrite

Fix the findings while keeping every listed behavior. For each business rule the skill leaves open, ask the user with a recommended answer instead of inventing one.

**Done:** every behavior is kept, merged, or intentionally removed.

## 4. Verify

Rerun the audit until it ends with `✔ no issues`, or explain each remaining flag. Run the target skill's tests if it has any. Then report:

- Words before → after, in total and per step
- Main changes, by principle
- Removed or changed behavior, with reasons
- Open questions and any check you could not run
