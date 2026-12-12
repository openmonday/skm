# Concept unit

Write the unit as a chain of pure-Markdown files in `courses/<topic>/<module>/<slug>/` (**strictly one atomic knowledge point or one problem per file**), then resolve only the points where the learner gets stuck.

## 1. Load the unit

Read the unit's `objective`, `module`, and `sources` in `plan.json`, plus prior units in `requires` (`courses/<topic>/<req-module>/<req-slug>/`) when present to keep notation consistent.

## 2. Generate the knowledge points

Decompose the objective into **atomic** knowledge points — each `.md` file must explain **only one** knowledge point or solve **only one** problem (never bundle multiple mechanisms, attacks, derivations, or properties into one file; prefer several short files over one dense file):

```text
courses/<topic>/<module>/<slug>/
  01-<point-slug>.md
  02-<point-slug>.md
  03-<point-slug>.md
  ...
  assets/               # optional SVG diagrams
```

File format (omit `prev` on the first file, `next` on the last):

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

- **Why before how:** introduce each mechanism by the problem it solves or what breaks without it before stating the rule.
- **Concrete before abstract:** trace a small concrete example step by step first, then generalize to the formula—unpack multi-step expressions instead of writing dense summaries.
- **Zero assumed vocabulary:** define every abbreviation, symbol, and operator in plain language on first use (e.g. `DES (Data Encryption Standard)`, `||` for concatenation).
- **Draw diagrams liberally:** whenever a concept involves data flow, structure, state transitions, or geometry, render an SVG to `courses/<topic>/<module>/<slug>/assets/` (per [diagrams.md](diagrams.md)) and embed it as a Markdown image with descriptive alt text and the relative path `assets/<name>.svg`.
- Run `node <skill-dir>/scripts/check_unit.mjs courses/<topic>/<module>/<slug>` and fix any reported issues.

Share the folder path and a one-line list of the files, then wait for the learner to review them and reply.

## 3. Resolve doubts & confirm

- **Learner sends doubts:** Explain only the flagged points using concrete examples, traces, or a simpler diagram, and refine the corresponding `.md` file if its explanation was unclear.
- **No doubts left:** Proceed to Section 3 of `SKILL.md` to finish the unit.

**Done:** `check_unit.mjs` passes on `courses/<topic>/<module>/<slug>/` and all learner doubts are resolved.
