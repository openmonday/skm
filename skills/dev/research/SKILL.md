---
name: research
description: Explain how reference projects implement a feature in plain language with a Graphviz diagram, then recommend how to solve it in this project.
disable-model-invocation: true
argument-hint: "Which feature or problem? Optional: reference paths or URLs."
---

# Research

Reconstruct how a feature works in reference projects, illustrate its main flow, and recommend how to build it in this project. Write for a reader who knows computers well but not software-engineering jargon. Use the terms in `.ir/terms.md`.

**Stop at recommendations: leave the user's code, specs, and references unmodified.**

## 1. Locate the mechanism

State the feature in one sentence; ask only if it is ambiguous. Name the issue `<issue-slug>` after an existing `.ir/issues/` folder, or in lowercase kebab-case. Read the references the user gave; for a Git URL or no reference at all, clone a well-maintained project into `.ir/repos/<project-slug>/`. Inspect references read-only, and trace the main path from user-visible names such as commands, flags, and error messages.

**Done:** the main flow in the references is traced.

## 2. Explain the mechanism

Explain the flow in plain words. For a flow with branching or more than 3 steps, write `.ir/issues/<issue-slug>/assets/<diagram>.dot`, render it with `dot -Tsvg`, and check the SVG for overlaps. If Graphviz is missing, ask the user; **NEVER install tools yourself.**

**Done:** the mechanism is explained, with any diagram rendered and checked.

## 3. Map onto this project

Read the parts of this project the feature would touch. Run `scripts/mods_of.py <file>...` from the project root: read `interface.md` and `rules.md` for the modules the feature changes, and only `interface.md` for the modules it uses. Recommend how to build it here, listing the files to create or modify and any rule in `rules.md` it would break.

**Done:** the recommendation lists its files and the rules it would break.

## 4. Save and summarize

Write `.ir/issues/<issue-slug>/<topic>.md` from [the report template](assets/report-template.md). Give the user the report path, the core answer in 3–5 lines, and any open decisions.

**Done:** the report is saved and the user has the summary.
