---
name: write-notes
description: Summarize the units taught in the current conversation into lesson notes at <topic>/<module>/<unit-slug>.md, one per unit.
disable-model-invocation: true
argument-hint: "Optional: which topic, module, or unit to record"
---

# Write notes

Summarize the units taught in this conversation into lesson notes on disk. The conversation is the only source of content. A lesson note is an explanation, not a transcript: a reader without the conversation could meet the unit's objective from the note alone.

## 1. Find the units

From the conversation, list each unit it taught, in order, narrowed to any topic, module, or unit the learner named. When the conversation taught nothing to record, say so and stop.

Resolve each unit's path `<topic>/<module>/<slug>.md` and objective:

- When a `.courses/<topic>/plan.json` exists with a matching unit, use `<topic>` and that unit's `module`, `slug`, `kind`, and `objective`.
- Otherwise take the objective from what the conversation taught and choose `<topic>`, `<module>`, and a kebab-case `<slug>`: reuse an existing `<topic>/` and module folder when the subject belongs there, or name new ones after the subject. Ask once only when no destination can be inferred.

**Done:** every unit to record has an objective and a path `<topic>/<module>/<slug>.md`.

## 2. Write each note

Read [references/example-lesson.md](references/example-lesson.md) once. Then write each note in the language the learner used in the conversation:

- The objective as the first line.
- The explanation, built on the real example used while teaching, in whichever form matches the idea:
  - **Derived**, when the conversation reached a mechanism or design through linked reasons: start from the basic facts of the thing and the problem they create, then state each step as the consequence of the ones before it, so every heading names one step and its text shows why that step follows. Order the steps by this chain even when the conversation arrived at them in another order.
  - **Direct**, when the unit is a definition, single fact, or straightforward rule: state it concisely in a few lines with the concrete example.
- Any diagrams created during the lesson under `<topic>/<module>/assets/`, linked as `assets/<diagram>.svg`.
- Each question the learner missed or got stuck on: the question, the wrong idea, and the answer that resolved it.
- For hands-on lab work under `<topic>/<module>/labs/<slug>/`: links to the key files in `labs/<slug>/` and the check command. For a graded test: each question, the learner's answer, the verdict, the correct answer for each miss, and the score.
- The primary sources cited in the conversation.

Write only what the conversation established, in the subject's own terms. Leave out false starts, small talk, and process. When `<topic>/<module>/<slug>.md` already exists, merge new material into the matching sections and keep its existing accurate content.

**Done:** every unit has its note written, and every relative link in each note resolves.

## 3. Report

List each note written or updated, its path, and one line on what it covers.
