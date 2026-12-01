---
name: recap
description: Review a day's study dialogue, re-ask stuck points, and write logs/<date>.md and each course's learner.md.
disable-model-invocation: true
argument-hint: "Which day? (default: today)"
---

# Recap

Retrospect a day of study from what was actually said: where the learner got stuck, which wrong mental model produced each wrong answer, and whether they can answer those questions now.

<rules>

- Ask one question per message, then stop. Give no hint, choice, or answer inside a question.
- Judge each answer plainly: say "wrong" and exactly what is wrong. Explain in the subject's own terms, with its real values and parts; analogies from other domains stay out.

</rules>

## 1. Read the day

Run `node <skill-dir>/scripts/transcript.mjs [--date YYYY-MM-DD] > <temp-file>` from the workspace root and read the whole file. It prints the learner's and the agent's messages from that day's sessions in this directory, in order. The date is today unless the learner names one. When it reports no messages, say so and stop.

Also read `plan.json` and `learner.md` of each course under `.courses/` whose subject or units appear in the day's dialogue, and any `logs/` files from the previous seven days.

**Done:** you have read every message of the day and the matching course files and recent logs.

## 2. Find the stuck points

A stuck point is a place where the learner:

- answered wrong, or right with a wrong reason;
- needed more than one attempt or a hint;
- said they did not understand, or asked for the same thing to be explained again;
- skipped a check question, so their claim to understand was never tested.

For each, record the question as asked, what the learner said, and the matching `<topic>/<unit-slug>` from `plan.json` when it belongs to a course. Name the **wrong model**: the specific belief that would produce that answer ("halves always round up", "the public key is one number like a password"), not a restatement of the error. Merge stuck points caused by the same wrong model, and mark one as recurring when it appears in an earlier log or in `Gaps` of `learner.md`.

When there are no stuck points, say so in one line, skip step 3, and go to step 4. Otherwise post the stuck points as a numbered list of short titles without the correct ideas, and ask the first question of step 3 in the same message.

**Done:** every stuck point has its question, the learner's answer, and a wrong model (or 0 stuck points were found).

## 3. Re-ask

Ask each stuck point's original question again, with the same values, recurring ones first. The learner answers from memory and states why.

- Correct with the right reason: confirm in one line and move on.
- Correct without a reason, or with the wrong one: ask for the reason.
- Wrong: when the learner was sure, first ask what made that answer feel right. Then state what is wrong, give the correct idea and its reason in a few lines, and ask the same idea on a new case. Repeat until the learner answers a new case correctly.

**Done:** every stuck point has been answered correctly with its reason, or the learner chose to stop re-asking.

## 4. Write the log and profiles

Read [references/outputs.md](references/outputs.md). Write `logs/<YYYY-MM-DD>.md` for the reviewed day, then update `.courses/<topic>/learner.md` for each course covered in the day's dialogue, dating new entries with the reviewed day.

**Done:** `logs/<YYYY-MM-DD>.md` and each relevant `learner.md` are written. Show the log path and its `Retry` and `Tomorrow` sections.
