---
name: workflow
description: Orchestrate the end-to-end `.ir/` development pipeline from the main session by delegating each stage to focused subagents in order.
disable-model-invocation: true
---

# Development workflow

Coordinate the full feature delivery pipeline from the main session, delegating each stage to a fresh subagent so the main session stays clean and owns sequencing, approvals, and state transitions.

The pipeline runs over `.ir/`:

```text
init -> draw-map -> research (optional) -> to-issues -> [implement -> code-review] per ready issue
```

## 1. Check workspace state

Inspect `.ir/` and Git status from the main session to see which stages are already done:

- If `.ir/` is missing, run a subagent to initialize the local `.ir/` workspace and exclude it from Git.
- If `.ir/mods/` is missing or stale after commits made outside the issue loop, run a subagent to build or synchronize the module map under `.ir/mods/` before planning.

**Done:** `.ir/` exists and `.ir/mods/` reflects committed code.

## 2. Research (optional)

When the feature depends on an unfamiliar mechanism or external reference projects, delegate a read-only subagent to investigate the reference implementation, trace how it maps onto this codebase's modules, and save a report under `.ir/issues/<issue-slug>/<topic>.md`.

Skip this step when the codebase and requirements are already clear.

**Done:** any needed research report is saved under `.ir/issues/`.

## 3. Split into issues

Delegate a subagent to inspect the affected modules and neighbors under `.ir/mods/`, propose a split into small, single-commit issues with blockers, and return the proposed split to the main session.

Present the proposed split (and any open questions or rule conflicts) to the user for approval. Only after the user confirms, have the subagent write `.ir/issues/<issue-slug>/spec.md` and `interface.md` and verify that issue readiness checks pass.

**Done:** the user approved the split and all planned issues are written under `.ir/issues/`.

## 4. Execute ready issues in blocker order

Repeat until all planned issues are merged:

1. **Select ready issues:** pick issues whose blockers are merged and whose `Open questions` are resolved. If an issue has open questions (including ones added after an earlier merge), surface them to the user and update the issue spec before implementing.
2. **Implement in isolated worktrees:** for each ready issue, launch a fresh subagent to implement that single issue on branch `issue/<issue-slug>` in its own git worktree, strictly within the spec's modules, with tests and verification recorded as one commit. Independent ready issues whose spec modules do not overlap may run in parallel subagents.
3. **Review and merge sequentially:** once an implementation subagent finishes, launch a fresh review subagent (separate from the implementer) to review `issue/<issue-slug>` against its `spec.md` and `interface.md`, run tests, merge it into `main` when clean, update `.ir/mods/`, flag affected unfinished issues, and clean up the worktree and branch.
   - If the review reports findings, send them back to an implementation subagent on the same branch to fix, then re-run review.
   - Always merge one issue at a time onto `main` so map updates and affected-issue checks stay ordered.

**Done:** every planned issue is merged into `main`, `.ir/mods/` is up to date, and temporary worktrees and branches are removed.

## Report

Summarize the delivered issues, merge commits, test results, updated `.ir/mods/` folders, and any remaining open questions or deferred issues.
