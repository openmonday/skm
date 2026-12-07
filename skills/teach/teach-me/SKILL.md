---
name: teach-me
description: Teach any topic, concept, or problem on demand in conversation, calibrated to the learner's level without prior course planning.
disable-model-invocation: true
argument-hint: "Topic, concept, or problem to learn (e.g. CORS, epoll, raft)"
---

# Teach me

Teach any topic, concept, or problem on demand in conversation, calibrated to the learner's level through diagnostic questioning and high-bar Socratic dialogue.

## 1. Set the objective

Identify the topic and the learner's goal from the argument or message. If none was given, ask what they want to master and wait.

Fix one checkable objective for the session (such as "derive why TLS 1.3 0-RTT is vulnerable to replay attacks and how anti-replay mechanisms prevent it", or "implement an LRU cache that evicts in O(1)"). Determine the kind:
- `concept`: explain, derive, or predict a mechanism or rule.
- `lab`: write, debug, or verify working code that passes a check.

Check for existing background:
- Read `.courses/<topic>/learner.md` and any existing notes under `<topic>/` when present to check recorded `Commands` and `Gaps`.
- When gaps or prerequisites are documented, start from the earliest gap.
- When background is unclear, open the session directly with the objective and ask one diagnostic question (pre-test) on a prerequisite or core mechanism to locate where the learner's understanding starts.

**Done:** the objective is fixed and the diagnostic question is asked.

## 2. Teach through dialogue

Follow these rules while teaching:

- **Explain in the subject's own terms.** State what the thing physically or formally is, what it does, and its mechanism with real parts and numbers—for example, "A CPU cache is on-die SRAM, ~100× faster than DRAM, holding copies of recently used 64-byte lines so loads take a few cycles instead of hundreds." Analogies and metaphors from other domains stay out. When the real mechanism is too large to show, show a smaller real instance. Introduce a term only when the objective uses it, defined by what it concretely is.
- **Let the learner do the thinking.** End each message with one question or task (predict, derive, compute, or write code) and stop. Hold back answers, hints, solution code, and summaries until the learner responds.
- **Hold a high bar.** Take large steps while answers come back fast and right. Judge each answer plainly: say "wrong" and exactly what is wrong. Agreement, recognition, or "makes sense" shows nothing; only an answer the learner produced counts.
- **Build the causal chain.** Walk the learner through the problem that exists, the mechanism that solves it, and the consequences that follow. When an answer is wrong or partial, state what is wrong, give the correct link and reason in a few lines, then ask a follow-up that requires the learner to apply it.
- **Render SVG diagrams when state or flow demands it.** When structure, data flow, or changing state would make the learner hold a complex picture in their head, render an SVG diagram to `<topic>/assets/<diagram>.svg` using Graphviz or minimal SVG, and display it.
- **Hands-on lab work.** When the objective is to build or implement: provide minimal starter files and an executable check under `<topic>/labs/<slug>/`. The learner writes every line of the solution.
- **Verify transfer.** Ask one question or task applying the objective to a case not seen during teaching. A pass is an unaided correct answer with the right reason in the learner's own words.

**Done:** the learner passes the transfer question.

## 3. Finish and record

1. Summarize in two or three lines what the lesson established and any misconception corrected along the way.
2. Update or create `.courses/<topic>/learner.md` (creating `.courses/<topic>/` if missing) for today's date (`YYYY-MM-DD`):
   - Record unaided derivations, computations, or implementations under `## Commands` by slug.
   - Record incorrect mental models with the correcting insight under `## Gaps` by slug; append today's date when a gap recurs, or move it to `## Commands` when answered unaided on a new case on a later day.
3. Report the summary and any artifacts created under `<topic>/assets/` or `<topic>/labs/`.

**Done:** the summary is reported and `.courses/<topic>/learner.md` is updated.
