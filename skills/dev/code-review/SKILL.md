---
name: code-review
description: Review an issue branch against its spec and interface, merge it into main when clean, record the issue's rules and interface changes in the project map, and remove its worktree and branch.
disable-model-invocation: true
---

# Code review

Review one issue's branch, `issue/<issue-slug>`, merge it into `main` when clean, update the map, and clean up. If the issue is unclear, ask which one is meant.

**Merge ONLY when the review has no findings.** With any finding, report it and stop.

## 1. Review the branch

Read the issue's `spec.md` and `interface.md`, and `git diff main...<branch>`. Run `scripts/issue_scope.py changes <issue-slug> main...<branch>` (exit `1` means files outside the spec's modules changed) and the project's tests in the branch's worktree. Record a finding for each unmet case or rule, each unchecked item in `## Verification`, each file outside the spec's modules, each public interface change in the diff missing from the spec's `### Changes`, and each failing check. Report findings as `<path>:<line>: <problem> (<case, rule, or check>)`.

**Done:** the review has no findings, or they are reported and you stopped.

## 2. Merge

Check out `main` in the main repository; stop if it has uncommitted changes or, when an upstream is configured, cannot fast-forward to it. Record its commit as `<before>`, run `git merge --no-ff <branch>`, and run the full test suite. On a conflict or failure, stop and report it.

**Done:** the branch is merged and the tests pass.

## 3. Update the map

Skip this step when `.ir/mods/` does not exist. For each module section in the spec, update `.ir/mods/<module>/`, creating it when missing, following [the map files](references/mod-files.md): replace or add each interface entry under its Changes by symbol and delete those on its `Removed:` line, apply its Rules to `rules.md` (for `[add] <rule>: <reason>`, copy `- <rule>: <reason>`; for `[replace] <new rule>: <reason> -> replaces: <old rule>`, replace the old rule with `- <new rule>: <reason>`; for `[remove] <old rule>: <reason>`, delete the old rule), update `files` added or deleted by the merge, and keep `inputs`/`outputs` symmetric across affected modules. Then run `scripts/mods_fmt.py` and fix what it lists, and run `scripts/mods_stale.py` and set `since` of each of those module folders to its expected hash.

**Done:** neither check lists a module folder of the spec.

## 4. Flag affected issues and clean up

Run `scripts/issues_affected.py <issue-slug> <before>..main` (exit `1` means affected issues were found; exit `2` means the check could not run). Under `## Open questions` in each listed issue's `spec.md` (replacing `None` if present), add:

```text
- issue/<issue-slug> changed <files>, which this issue names; do its modules and Boundary still hold? (recommended: refresh the issue against main)
```

Then remove the worktree and delete the branch.

**Done:** every affected issue has its open question, and the worktree and branch are removed.

## Report

Give the merge commit, the test result, the map folders updated, the affected issues, and what was removed.
