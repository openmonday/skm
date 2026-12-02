---
name: write-notes
description: Summarize the units taught in the current conversation into lesson notes at <topic>/<module>/<unit-slug>.md, one per unit.
disable-model-invocation: true
argument-hint: "Optional: topic, module, or unit to record"
---

# Write notes

Summarize the units taught in this conversation into lesson notes on disk. Rely only on what was covered in the conversation. Write each note as a standalone explanation rather than a transcript, so a reader without the conversation could meet the unit's objective from the note alone.

## 1. Find the units

Identify the units taught in this conversation in order (filtering to any topic, module, or unit the learner specified). If nothing was taught in this conversation yet, say so and stop.

Resolve each unit's output path (`<topic>/<module>/<slug>.md`) and objective:

- If `.courses/<topic>/plan.json` exists (for the course discussed in the conversation or matching the topic) and contains the unit, take `<topic>` and the unit's `module`, `slug`, `kind`, and `objective` from it.
- Otherwise, infer the objective from what was taught and choose `<topic>`, `<module>`, and a kebab-case `<slug>`—reusing an existing `<topic>/` and module folder if the subject fits, or creating new ones named after the subject. Ask once only if no destination can be inferred.

**Done:** every unit to record has an objective and an output path `<topic>/<module>/<slug>.md`.

## 2. Write each note

Read [references/example-lesson.md](references/example-lesson.md) once. Write each note in the language the learner used in the conversation, including:

- A clear heading and the unit's objective right at the top.
- The explanation, built on the real examples used while teaching, in whichever form fits the idea:
  - **Derived**, when the conversation reached a mechanism or design through a chain of reasons: start from the basic facts and the problem they create, then state each step as the consequence of the ones before it so every heading names one step and its text shows why it follows. Order the steps by this chain even if the conversation arrived at them in another order.
  - **Direct**, when the unit is a definition, single fact, or straightforward rule: state it concisely with the concrete example.
- Any diagrams created during the lesson under `<topic>/<module>/assets/`, linked as `assets/<diagram>.svg`.
- Each question the learner missed or got stuck on: the question, the wrong idea, and the answer that resolved it.
- For hands-on lab work under `<topic>/<module>/labs/<slug>/`: links to the key files in `labs/<slug>/` and the check command. For a graded test: each question, the learner's answer, the verdict, the correct answer for each miss, and the score.
- The primary sources cited in the conversation (using working relative links when they are local files).

Record only what was established in the conversation, in the subject's own terms—omit false starts, small talk, and process chatter. If `<topic>/<module>/<slug>.md` already exists, merge new content into the matching sections while preserving accurate existing material.

**Done:** every unit's note is written, and every relative link in each note resolves.

## 3. Report

List each note written or updated, its path, and a one-line summary of what it covers.
