---
name: write-notes
description: Generate an archived lesson note from the current conversation at notes/<topic>/<module>/<slug>.md (for planned courses) or notes/<topic>/<slug>.md.
disable-model-invocation: true
argument-hint: "Optional: topic or note path"
---

# Write notes

Generate a standalone lesson note from what was taught in this conversation. Rely only on what was covered in the conversation, written as a self-contained explanation rather than a transcript so a reader without the conversation can understand the subject from the note alone.

## 1. Resolve the destination

Identify the topic and the objective taught in this conversation (filtering to any topic or path the learner specified). If nothing was taught in this conversation yet, say so and stop.

Resolve the output path:

- Check `courses/<topic>/plan.json` when it exists. If the taught objective matches a unit in the plan, write to `notes/<topic>/<module>/<slug>.md` using that unit's `module` and `slug`.
- Otherwise, write to `notes/<topic>/<slug>.md`, inferring `<topic>` and a kebab-case `<slug>` from what was covered (reusing an existing `notes/<topic>/` folder if it fits, or creating a new one).
- Ask once only if no destination can be inferred.

**Done:** the topic, objective, and output path are resolved.

## 2. Generate the note

Read [references/example-lesson.md](references/example-lesson.md) once. Write the note in the language the learner used in the conversation, including:

- A clear heading and the objective right at the top.
- The explanation, built on the real examples used while teaching, in whichever form fits the idea:
  - **Derived**, when the conversation reached a mechanism or design through a chain of reasons: start from the basic facts and the problem they create, then state each step as the consequence of the ones before it so every heading names one step and its text shows why it follows. Order the steps by this chain even if the conversation arrived at them in another order.
  - **Direct**, when the subject is a definition, single fact, or straightforward rule: state it concisely with the concrete example.
- Any diagrams created during the lesson beside the note (`notes/<topic>/<module>/assets/` for a course unit, `notes/<topic>/assets/` otherwise), linked as `assets/<diagram>.svg`, and any lab path (`labs/<topic>/<module>/<slug>/` or `labs/<topic>/<slug>/`).
- Each question the learner missed or got stuck on: the question, the wrong idea, and the answer that resolved it.
- Primary sources or local files cited in the conversation (using working relative links).

Record only what was established in the conversation, in the subject's own terms—omit false starts, small talk, and process chatter. If the note already exists, merge new content into the matching sections while preserving accurate existing material.

**Done:** the note is written, and every relative link in the note resolves.

## 3. Report

Report the note written or updated, its path, and a one-line summary of what it covers.

**Done:** the report is presented.
