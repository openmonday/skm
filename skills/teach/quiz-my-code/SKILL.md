---
name: quiz-my-code
description: Turn code written or changed in the current session into one short hands-on exercise the learner solves.
disable-model-invocation: true
argument-hint: "Optional: which file, function, or change to practice"
license: CC-BY-4.0
---

# Quiz my code

Code the agent writes is code the learner has not reasoned through. Run one 10–15 minute exercise on an important code change so the learner reconstructs how and why it works.

## 1. Pick the target

Use the file, function, or change the learner named. Otherwise take the first match in this session's code changes, falling back to `git diff HEAD` or `git show --stat HEAD` when this session made none: something the learner asked "why" about, an architectural decision, a schema change, a new module, or an unfamiliar pattern. When there is no code change to practice, say so and stop.

State the chosen target in one line and open the exercise in step 2 in the same message.

**Done:** one code target is named.

## 2. Run one exercise

Pick the exercise that fits the target, reading [references/PRINCIPLES.md](references/PRINCIPLES.md) only when the target fits none of these types:

| Target | Exercise |
| --- | --- |
| A function or algorithm | **Predict**: give a concrete input, ask what the code returns, then trace the real behavior together. For branching control flow, **Trace** instead: set values and ask what happens at each decision point, one step at a time. |
| A design or architectural decision | **Generate**: ask how the learner would structure or implement it before showing how it was built, then compare what differs and why. |
| Error handling, validation, or edge cases | **Debug**: present a plausible bug or edge-case input, ask what breaks and why, then have the learner write or state the fix. |
| A module or component as a whole | **Teach back**: ask the learner to explain how it works to a developer joining the project, then point out what is right and what to sharpen. |

Make the learner locate code instead of pasting it: "Open `src/session.ts` and find where the token is refreshed. What happens when the request fails?" Show code directly only for 1–3 lines, unfamiliar syntax, or a file too large to search. As the learner shows familiarity, fade the setup from "open file X near line N" to "where would you change how X works?".

Follow these coaching rules throughout the exercise:

- **One question per message.** End each message at one question or small coding task. After it, only content-free reassurance ("wrong predictions are useful data") or an escape hatch ("or we can skip this") may follow; example answers, "think about…" hints, and second questions wait until the learner replies.
- **Diagnose gaps plainly.** Wrong answer: say so plainly, state what is wrong, and explore the gap. Right on *what* but silent on *why*: credit the what, then ask the why.
- **Explain in the code's own terms.** Use the code's real functions, values, and data; analogies to other domains stay out.
- **Calibrate difficulty.** Raise the difficulty while answers come back right; make the question more specific, without hinting at the answer, when the learner struggles.

**Done:** the learner has worked through the exercise and repaired any gap their answers exposed, or chose to skip.
