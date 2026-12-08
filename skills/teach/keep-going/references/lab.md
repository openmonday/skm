# Lab unit

The learner solves a real problem in `labs/<topic>/<module>/<slug>/`, and an executable check proves the solution works. You write the task, starter files, and check; the learner writes every line of the solution.

## 1. Choose the task

Use the unit's `objective` and `sources` in `plan.json`, and read any archived notes of its `concepts` units (`notes/<topic>/<module>/<slug>.md`) when present to keep terms and notation consistent. Prefer the material's own exercise (a problem set, a lab, or the hardest-rated end-of-chapter problem) over an invented one. The task must make the learner use the objective, not restate it.

## 2. Build and hand over

Create `labs/<topic>/<module>/<slug>/`:

- `README.md`: the task statement, constraints, and check command.
- Starter files: only scaffolding the task does not teach, with no part of the solution.
- A check, as a script or tests, covering the main case and the edge cases the objective cares about. Use tools already installed and add no dependencies to the surrounding project.

Run the check against the starter to confirm it runs and fails for the expected reason, then present the task, directory path, and check command.

**Done:** the check runs and fails on the starter for the expected reason, and the learner has the task.

## 3. Coach

- Questions about the language, tool, or environment: answer directly and briefly.
- Stuck: give the smallest hint, as a question pointing at the failing case or line. After two hint questions without progress, show a short real example of the mechanism on a different case, never the solution, and hand back.
- Review requests: point at the line, say what fails and why, and leave the fix to the learner.

## 4. Verify

Run the check on the learner's code. When it passes, read the code and ask why it handles one specific edge case. A pass is a passing check plus a correct explanation in the learner's own words.

**Done:** the check passes on the learner's code and they explained the edge case.
