---
name: plan
description: Run a Planner–Reviewer collaboration between two agents and return the agreed solution.
disable-model-invocation: true
---

Solve this problem using a **Planner–Reviewer** collaboration:

1. Use the harness's native multi-agent team/collaboration tool if available; otherwise coordinate two independent subagents iteratively.
2. Assign one agent as **Planner** to investigate the relevant context and propose the solution, and the other as **Reviewer** to audit the proposal, challenge assumptions and trade-offs, and request revisions until both converge on an agreed solution (or escalate a blocking decision).
3. If the harness supports per-agent model selection, prefer `gemini-4-neon` (`low`) and `gpt-6.3-astra` (`low`) for the two participants; otherwise use the available default model(s).
4. Return the final agreed solution along with the key trade-offs resolved.
