---
name: critic
description: Build and verify a feature using a multi-agent Generator-Critic loop.
disable-model-invocation: true
---

Complete this task using a multi-agent **Generator–Critic** loop:

1. Use the harness's native multi-agent team/collaboration tool if available; otherwise coordinate two independent subagents (Generator and Critic) iteratively.
2. **Generator** implements or revises the changes and runs relevant checks.
3. **Critic** independently audits the diff, edge cases, and verification results, requesting concrete fixes until it approves (or escalates a blocking ambiguity).
4. If the harness supports per-agent model selection, prefer `gemini-4-neon` (`low`) and `gpt-6.3-astra` (`low`) for Generator and Critic; otherwise use the available default model(s).
5. Return the verified outcome and a concise summary of what changed and what the critic caught.
