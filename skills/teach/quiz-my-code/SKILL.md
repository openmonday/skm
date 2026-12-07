---
name: quiz-my-code
description: Quiz archived study notes in code form through short hands-on coding exercises (implement, debug, trace, or extend).
disable-model-invocation: true
argument-hint: "Optional: topic, note path, or concept to practice in code"
---

# Quiz my code

Turn archived study notes into hands-on coding exercises so the learner proves understanding in working code rather than prose.

## 1. Load archived notes

Scan archived study notes across the workspace (`<topic>/<module>/<slug>.md` and `<topic>/<slug>.md`, ignoring `.courses/`, `logs/`, `labs/`, `assets/`, hidden directories, and root `README.md`). When the learner named a topic, folder, or note, filter to it. If no archived notes exist, say so and stop.

Read `.courses/<topic>/learner.md`, `.courses/<topic>/plan.json`, and recent `logs/` files when present. Prioritize notes that have:

1. Recorded `Gaps` in `learner.md` or recurring stuck points in `logs/`.
2. Mechanisms, algorithms, invariants, or protocols that have not yet been proven in code (`labs/`).
3. Ideas that connect across two archived notes when the learner asks for a combined drill.

Pick one target note (or ask the learner to choose when they requested a menu), state the chosen note and exercise goal in one line, and open the exercise in step 2 in the same message.

**Done:** one archived note target is selected and its context is loaded.

## 2. Run a coding exercise

Pick the exercise form that best tests the note's mechanism:

| Note content | Code exercise |
| --- | --- |
| An algorithm, data structure, or protocol | **Implement**: give minimal starter files and an executable check covering core behavior and boundary cases; the learner writes every line of the solution. |
| A subtle invariant, failure mode, or recorded gap | **Debug**: present a short realistic implementation with a concrete bug tied to that gap or edge case; the learner identifies what breaks, explains why, and fixes the code so the check passes. |
| Branching control flow, state transitions, or bit/memory layout | **Predict & Trace**: present concrete code implementing the note's mechanism on an unseen boundary input; ask the learner to trace state and predict output before running it. |
| A mechanism already implemented or well understood | **Extend**: give a working baseline implementation and ask the learner to support a changed constraint (e.g., concurrency, overflow, eviction, retry) and pass new tests. |

For **Implement**, **Debug**, and **Extend**:

- Place starter files and an executable check in a practice directory beside the note (`<topic>/<module>/labs/practice-<slug>/` for a course note, `<topic>/labs/practice-<slug>/` for a standalone note), using tools already installed with no added dependencies.
- Run the check against the starter first to confirm it runs and fails for the expected reason, then present the task, path, and check command.
- Use unseen cases that do not appear in the archived note or logs.

Follow these coaching rules throughout the exercise:

- **One task or question per message.** End each message at one coding task or question and stop; hold back solution code, hints, and summaries until the learner responds.
- **Let the learner write the code.** Answer language or tool questions briefly. When stuck, give the smallest hint as a question pointing at the failing case or line; never write the solution for the learner.
- **Judge plainly in real terms.** Say "wrong" and state what fails and why using the subject's and code's real values, states, and lines; analogies to other domains stay out.
- **Verify understanding after green checks.** When the executable check passes (or after a prediction is verified), ask the learner to explain why the code handles one specific edge case or invariant in their own words.

**Done:** the check passes and the learner explained the edge case (or completed the trace and repaired any exposed gap), or chose to skip.

## 3. Update learner state and report

Update `.courses/<topic>/learner.md` (creating `.courses/<topic>/` and `learner.md` if missing) for today's date (`YYYY-MM-DD`):

- Record unaided passing implementations or fixes under `## Commands` by slug.
- Move a previously recorded gap from an earlier date to `## Commands` when the learner solved it unaided in code today.
- Add or append today's date under `## Gaps` for any new or recurring wrong model exposed during coding or verification.

Report the practiced note, exercise form, check result, and any gap exposed or repaired.

**Done:** `learner.md` is updated (unless skipped before any attempt) and the summary is reported.
