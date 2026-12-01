---
name: to-issues
description: Split the decisions in the current conversation into small local issues, each with a spec of what to change and an interface of the modules it changes and the modules around them.
disable-model-invocation: true
---

# Split into issues

Turn the decisions in the current conversation into small issues under `.ir/issues/<issue-slug>/`, or update existing ones. Synthesize what was decided; skip the interview. Use the terms in `.ir/terms.md`.

## 1. Trace the change

Find the modules the change touches and read their code. Run `scripts/mods_of.py <file>...` from the project root: read `interface.md` and `rules.md` for the modules that change, and only `interface.md` for their neighbors. Read a neighbor's code only when its `interface.md` is missing or lacks what you need. If the change would break a rule the conversation did not confirm, ask the user.

**Done:** the modules to change and their neighbors are known.

## 2. Split into issues

Cut new work into issues that each fit one commit, keep the build passing, and can be verified on their own. Present the split as a list of slug, title, blockers, and the behavior each delivers (or present the proposed changes when updating an existing issue), and iterate with the user. **Write files ONLY after the user approves the split or update.**

**Done:** the user approved the issues, updates, and blockers.

## 3. Write the files

Write each issue's `spec.md` and `interface.md` from [the issue files](references/issue-files.md), with `Base:` set to the full hash of `HEAD`. Put each decision the conversation did not make under Open questions with your recommended answer, instead of deciding it. When updating an issue, keep its confirmed decisions, `Status`, and `Verification`, remove answered Open questions (writing `None` when none remain), and update `Base:` to `HEAD` when refreshing against `main`.

Then run `scripts/issues_ready.py`, fix each problem it lists, and rerun.

**Done:** `issues_ready.py` exits 0.

## Report

List each issue path with its blockers, the issues ready to start, and the issues waiting on Open questions.
