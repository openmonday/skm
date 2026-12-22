---
name: pair
description: Run a Multi-Agent Debate between independent agents and return the agreed solution.
disable-model-invocation: true
---

Solve this problem using a **Multi-Agent Debate**:

1. Use the harness's native multi-agent team/collaboration tool if available; otherwise coordinate two independent subagents iteratively.
2. Have two independent agents investigate the relevant context, propose competing or complementary approaches, challenge each other's assumptions and trade-offs, and iterate until they converge on an agreed solution (or escalate a blocking decision).
3. If the harness supports per-agent model selection, prefer `gemini-4-neon` (`low`) and `gpt-6.3-astra` (`low`) for the two participants; otherwise use the available default model(s).
4. Return the final agreed solution along with the key trade-offs resolved.
