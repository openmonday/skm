---
name: workflow
description: Orchestrate the end-to-end `.ir/` development pipeline using autonomous multi-agent teams with fallback to sequential subagents.
disable-model-invocation: true
---

# Development workflow

Coordinate the full feature delivery pipeline from the main session while keeping the main session clean and owning user approvals and final reporting.

The pipeline runs over `.ir/`:

```text
research (optional) -> to-issues (debate) -> [implement (generator-critic) -> final review] per ready issue
```

## Orchestration model

- Use the harness's native multi-agent team/collaboration tool if available so role-focused agents can debate, hand off, and iterate autonomously with minimal main-session orchestration; otherwise coordinate independent subagents iteratively from the main session.
- If the harness supports per-agent model selection, use the preferred models and thinking levels below (otherwise use the available default model(s)):
  - **Split into issues (debate)** and **Implement (Generator–Critic)**: `gemini-4-neon` (`low`) and `gpt-6.3-astra` (`low`).
  - **Final review**: `gpt-6.3-astra` (`medium`).
- Escalate to the main session whenever user approval is required or a blocking ambiguity cannot be resolved from the codebase.

## 1. Research (optional)

When the feature depends on an unfamiliar mechanism or external reference projects, delegate a read-only **Researcher** agent to investigate the reference implementation, trace how it maps onto this codebase's modules, and save a report under `.ir/issues/<issue-slug>/<topic>.md`.

Skip this step when the codebase and requirements are already clear.

**Done:** any needed research report is saved under `.ir/issues/`.

## 2. Split into issues (Multi-Agent Debate)

Run a **Multi-Agent Debate** between two independent **Planner** agents to design the issue split:

1. Both planners inspect the affected modules and neighbors under `.ir/mods/` (plus any research report), propose competing or complementary splits into small, single-commit issues with blockers, challenge each other's module boundaries, sequencing, and trade-offs, and converge on an agreed split.
2. Escalate/return the agreed split (along with key trade-offs resolved and any open questions or rule conflicts) to the main session for user approval.
3. Only after the user confirms, have a planner write `.ir/issues/<issue-slug>/spec.md` and `interface.md` and verify that issue readiness checks pass.

**Done:** the user approved the split and all planned issues are written under `.ir/issues/`.

## 3. Execute ready issues in blocker order

Repeat until all planned issues are merged:

1. **Select ready issues:** pick issues whose blockers are merged and whose `Open questions` are resolved. If an issue has open questions (including ones added after an earlier merge), surface them to the user and update the issue spec before implementing.
2. **Implement via a Generator–Critic loop per ready issue:** launch a multi-agent **Generator–Critic** team on branch `issue/<issue-slug>` in its own git worktree so the two agents iterate autonomously until the implementation is solid or escalates a blocking ambiguity:
   - **Generator** implements or revises the single issue strictly within the spec's modules, runs relevant tests/checks, and records verification as one commit.
   - **Critic** independently audits the diff, spec compliance, edge cases, and verification results, requesting concrete fixes until it approves.
   - Independent ready issues whose spec modules do not overlap may run in parallel teams.
3. **Final review and sequential merge:** once a Generator–Critic loop approves an issue, launch a **fresh, clean Reviewer agent** (independent of the Generator and Critic, with no prior implementation context) to perform the final audit on `issue/<issue-slug>` against its `spec.md` and `interface.md`, run tests, merge it into `main` when clean, update `.ir/mods/`, flag affected unfinished issues, and clean up the worktree and branch.
   - If the final reviewer reports findings, send them back to the implementation branch to fix, then re-run final review.
   - Always merge one issue at a time onto `main` so map updates and affected-issue checks stay ordered.

**Done:** every planned issue is merged into `main`, `.ir/mods/` is up to date, and temporary worktrees and branches are removed.

## Report

Summarize the delivered issues, merge commits, test results, updated `.ir/mods/` folders, and any remaining open questions or deferred issues.
