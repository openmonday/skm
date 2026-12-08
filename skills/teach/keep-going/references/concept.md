# Concept unit

Generate a folder of linked pure-Markdown knowledge points in `courses/<topic>/<module>/<slug>/` (one `.md` file per knowledge point, chained via `prev` / `next` front matter) for Folio to render interactively, then resolve only the points where the learner gets stuck.

## 1. Load the unit

Read the unit's `objective`, `module`, and `sources` in `plan.json`, plus any prior study units of its `requires` units (`courses/<topic>/<req-module>/<req-slug>/`) when present to keep terms and notation consistent.

## 2. Write the knowledge-point files

Break the unit's objective into 3–6 focused knowledge points, ordered from motivation/intuition to mechanism and edge cases. Write one pure-Markdown file per knowledge point in `courses/<topic>/<module>/<slug>/`:

```text
courses/<topic>/<module>/<slug>/
  01-<point-slug>.md
  02-<point-slug>.md
  03-<point-slug>.md
  assets/               # optional SVG diagrams
```

Each file uses `prev` / `next` in front matter (no `mode` flag needed — Folio detects study chains automatically from `prev` / `next`):

```markdown
---
prev: 01-<prev-point>.md
next: 03-<next-point>.md
---

# <Knowledge point title>

> <One-sentence plain-language lead / intuition for this point.>

<Body prose: free to use ## / ### headings, tables, KaTeX math ($...$ / $$...$$), code blocks, and GFM callouts (> [!tip] / > [!warning]).>

## Check

### <Multiple-choice question>

- [ ] <Distractor>
- [x] <Correct option>
- [ ] <Distractor>

> <Concise explanation of why the correct option holds and why the main distractor fails.>

### <Optional reflection question>

> <Reference answer revealed on click.>
```

Authoring rules:

- **Chain every file cleanly:** Omit `prev` (or set `prev: null`) on the first file, omit `next` (or set `next: null`) on the last file, and link every adjacent pair with exact sibling filenames (`01-....md`, `02-....md`).
- **One idea per file:** Keep each file concise (~2–4 minutes of reading). Start from zero with intuition and a concrete small example. Expand abbreviations on first use (e.g., `OFB (Output Feedback)`) and define every formula symbol before using it in a check.
- **Diagrams when structure matters:** For data flow, module wiring, state transitions, or encrypt/decrypt symmetry, render an SVG diagram to `courses/<topic>/<module>/<slug>/assets/` (read [diagrams.md](diagrams.md) first) and link it with a relative path `assets/<file>.svg`.
- **End each file with `## Check`:** Include 1–2 targeted `###` questions (MCQ via GFM checkboxes `- [ ]` / `- [x]` + `>` explanation, or open-ended reflection via `>` alone). No raw HTML or custom code fences.
- **Verify against sources:** Take facts from the unit's `sources`; verify specialized or easy-to-misremember claims against a primary source.

After writing the files, tell the learner the folder path `courses/<topic>/<module>/<slug>/` and list the generated files with one-line summaries, then wait for them to study in Folio and reply (either pasting doubts from Folio's Review drawer or confirming they are done).

## 3. Resolve doubts & confirm

- **Learner pastes doubts:** Address only the flagged files directly in chat using concrete numbers, bit-level traces, or a simpler diagram — never repeat the same abstract wording. If a file in `courses/<topic>/<module>/<slug>/` was unclear, refine it in place so Folio live-reloads the improved version. Ask one brief follow-up check only for the repaired gap.
- **Learner reports no doubts (or clears all doubts):** The unit passes. Proceed to Section 3 of `SKILL.md` to finish the unit.

**Done:** the study folder `courses/<topic>/<module>/<slug>/` is written and the learner has cleared all doubts.
