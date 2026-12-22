---
name: workflow
description: Orchestrate the end-to-end `.ir/` development pipeline using autonomous multi-agent teams with fallback to sequential subagents.
disable-model-invocation: true
---

# Development workflow

Coordinate the full feature delivery pipeline from the main session while keeping the main session clean and owning user approvals and final reporting.

The pipeline runs over `.ir/`:

```text
research (optional) -> to-issues (planner-reviewer) -> [implement (generator-critic) -> final review] per ready issue
```

## Orchestration model

- Use the harness's native multi-agent team/collaboration tool if available so role-focused agents can debate, hand off, and iterate autonomously with minimal main-session orchestration; otherwise coordinate independent subagents iteratively from the main session.
- If the harness supports per-agent model selection, use the preferred models and thinking levels below (otherwise use the available default model(s)):
  - **Split into issues (Planner–Reviewer)** and **Implement (Generator–Critic)**: `gemini-4-neon` (`low`) and `gpt-6.3-astra` (`low`).
  - **Final review**: `gpt-6.3-astra` (`medium`).
- Instruct the executing subagent in each stage to read and follow its corresponding skill under `.agents/skills/` (`research`, `to-issues`, `implement`, or `code-review`) rather than restating those skills' rules in prompts.
- Escalate to the main session whenever user approval is required or a blocking ambiguity cannot be resolved from the codebase.

## 1. Research (optional)

When the feature depends on an unfamiliar mechanism or external reference projects, delegate a read-only **Researcher** agent and instruct it to read and follow `.agents/skills/research/SKILL.md`.

Skip this step when the codebase and requirements are already clear.

**Done:** any needed research report is saved.

## 2. Split into issues (Planner–Reviewer)

Run a **Planner–Reviewer** collaboration to design and review the issue split:

1. **Planner** reads and follows `.agents/skills/to-issues/SKILL.md` to inspect the codebase and propose the issue split.
2. **Reviewer** reviews the proposed split, challenges module boundaries, sequencing, and trade-offs, and iterates with the Planner until they converge on an agreed split.
3. Return the agreed split (with key resolved trade-offs and any open questions) to the main session for user approval.
4. Only after the user confirms, have the Planner finish writing the approved issues per `.agents/skills/to-issues/SKILL.md`.

**Done:** the user approved the split and all planned issues are written under `.ir/issues/`.

## 3. Execute ready issues in blocker order

Repeat until all planned issues are merged:

1. **Select ready issues:** pick issues whose blockers are merged and whose `Open questions` are resolved. If an issue has open questions (including ones added after an earlier merge), surface them to the user and update the issue via `.agents/skills/to-issues/SKILL.md` before implementing.
2. **Implement via a Generator–Critic loop per ready issue:** launch a multi-agent **Generator–Critic** team for each ready issue:
   - **Generator** reads and follows `.agents/skills/implement/SKILL.md`, and revises based on Critic feedback.
   - **Critic** independently audits the branch diff, spec compliance, edge cases, and verification results, requesting concrete fixes until it approves.
   - Independent ready issues whose spec modules do not overlap may run in parallel teams.
3. **Final review and sequential merge:** once a Generator–Critic loop approves an issue, launch a **fresh, clean Reviewer agent** (independent of the Generator and Critic, with no prior implementation context) and instruct it to read and follow `.agents/skills/code-review/SKILL.md`.
   - If the final reviewer reports findings, send them back to the implementation branch to fix, then re-run final review.
   - Always run final review and merge one issue at a time onto `main` so map updates and affected-issue checks stay ordered.

**Done:** every planned issue is merged into `main`, `.ir/mods/` is up to date, and temporary worktrees and branches are removed.

## Report

Summarize the delivered issues, merge commits, test results, updated `.ir/mods/` folders, and any remaining open questions or deferred issues.
