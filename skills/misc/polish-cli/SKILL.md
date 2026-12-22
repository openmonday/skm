---
name: polish-cli
description: Redesigns human-facing command-line output in the restrained style of skm, desk, and the Pi setup script. Applies when improving CLI lists, status messages, reports, help, errors, and terminal styling without breaking scripting interfaces.
disable-model-invocation: true
---

# Polish CLI

Make CLI output look deliberate, quiet and easy to scan—not merely colorful. Use the concrete visual recipes below: they encode the spacing, hierarchy, symbols and exact styling of `skm`, `desk`, and the Pi setup script. The target project's established conventions and an explicit user preference take precedence, but when asked to improve an inconsistent style, apply these patterns rather than preserving the inconsistency.

## 1. Inspect and choose

Find the relevant commands, shared formatters, help, tests and existing output. Safely capture representative success, empty, warning and error cases, or use fixtures; do not run destructive commands to inspect output. Identify structured output, stdout/stderr routing, exit codes, color controls and known script consumers.

Choose a primary pattern per command from **Visual recipes** below: **inventory**, **batch changes**, **startup report**, **table**, or **single result**. Adapt the nouns and actual data, not the visual grammar, and prefer one cohesive treatment over combining recipes or mixing decorative elements. Sketch the actual output with representative data—including the TTY styling of each element, not just uncolored text—before editing. For a design-only request, present the sketch; for an implementation request, implement it.

Treat existing output as a compatibility surface: preserve structured output, stream routing and exit codes. If a visual change would break a known consumer or a documented contract, explain the tradeoff and ask before changing it. Do not alter operations, prompts, or permissions just to restyle them.

**Done:** The output contract and chosen visual pattern are clear, and a concrete sample covers the important states.

## 2. Implement the visual design

Follow the selected recipe's exact spacing, hierarchy, and styling. Use one visual accent per purpose—avoid coloring whole lines of successful actions, every value, or every heading, and avoid emoji, boxes, banners, excessive icons, borders, gradients, and progress animation unless explicitly requested. Use only meaningful sections, rows and summaries, with accurate action words that distinguish dry runs from completed work. Reuse existing formatters and libraries where suitable, and keep presentation separate from operations where practical.

Color is emphasis, not content: keep redirected plain text intelligible without ANSI or Unicode, and never replace color with literal markup. Evaluate TTY color per output stream under the project's existing `NO_COLOR`, `FORCE_COLOR`, and terminal policies; never add decoration, progress, or diagnostics to JSON or other machine-readable stdout. Do not add a new output mode or dependency unless needed and in scope.

**Done:** The actual result matches the chosen recipe's visual hierarchy and reflects real operation outcomes.

## 3. Compare and verify

Run the command with representative fixture data and **inspect the rendered output** line by line against the chosen recipe: blank lines, two-space indentation and gaps, alignment, density, marker placement, and styled spans. Inspect both colored TTY output and redirected plain output when available; if terminal rendering cannot be inspected, say so rather than claiming visual validation. Refine the result if it looks cluttered or inconsistent—do not rely solely on unit tests or uncolored snapshots to judge appearance.

Add or update focused tests for relevant success, empty, warning and failure cases, dry runs where applicable, and redirected output without ANSI escapes. Verify stream routing, exit codes, structured output, and long or varied values. Exercise color-enabled output when supported. Run the relevant suite and report the visual checks, tests and any remaining limitations.

**Done:** The presentation has been visually compared with the recipe and its behavioral and machine-interface contracts are verified, or any unverified check is explicitly reported.

## Visual recipes

### Inventory: skm and desk

```text
Repository  ~/work/skills
Target      ~/project/.agents/skills

Skills (2 of 4 installed)
  ● code-review  installed
  ○ research
  ● tdd  installed
  ○ to-spec

Groups (2)
  dev:    code-review, research, tdd, to-spec
  teach:  teach
```

- Metadata labels are dim and padded to a shared column; values are normal. Include only metadata that helps interpret the list.
- Section name is bold; its parenthesized count is dim. No section icon, colon, box, or divider.
- Indent rows two spaces. Active marker is green, item name bold, trailing status green (two spaces before status); inactive marker is dim and name normal. Do not repeat `not installed` on every inactive row.
- Group names including colons are cyan, aligned by the longest name; members are normal and comma separators dim. Empty lists show an indented dim `(none)` and empty groups show dim `(empty)`.
- Desk uses the same row treatment for `Files (N detected)`, with `opened` for the active file. Use a stable, meaningful order; omit headings for absent sections.

### Batch changes: Pi setup

```text
▸ pi
  ✔ installed  ~/.pi/agent/settings.json
  ✔ updated  ~/.pi/agent/models.json
  • unchanged  ~/.pi/agent/AGENTS.md

  1 new · 1 updated · 1 unchanged
```

- Start a batch section with a blank line, then `▸ ` and a short lowercase label in bold cyan. Indent rows two spaces. Color only `✔` green; keep action and path normal. Render the entire unchanged row after its indentation dim. Use `!` yellow for warnings and `✘` red for failures, with an informative normal-text message.
- Use exactly two spaces between the short action and its target; do not pad verbs into a table. Shorten a home path to `~` only for display, never by changing the underlying value.
- Separate the summary from rows with one blank line; indent two spaces and dim the whole line. Show it only when it adds useful batch information. For dry runs, say `would install`/`would update` and prefix the summary `dry run · `. Report backup location separately when relevant.
- An isolated action can be one line without a section or summary: green `✔`, colored action, and bold item name (e.g. `✔ linked code-review`). Do not mix styles within a single batch.

### Startup report: desk

```text
desk  http://localhost:3000  (live)
  ~/project/.desk

Files (3 detected)
  ○ CONTEXT.md
  ● architecture/search.md  opened
  ○ features/login/spec.md

  2 features · 3 tickets (1 done) · 1 architecture record
```

Keep the first line compact: program, address, then state separated by two spaces. Put the root on the next line, indented two spaces. Use the inventory styling above for the list and a single indented summary line below it.

### Tables, empty states, help and errors

- **Tables:** for rows with multiple equal-status fields, use a borderless table: uppercase headers, two spaces between columns, width from visible cell contents (no ANSI escapes in width math; account for display width where wide characters are supported), no trailing padding on the last column.
- **Empty states & one-off results:** print a brief line such as `desk: no running servers` (not an empty table, success icon, and summary together) or `desk: stopped 1234 (http://localhost:3000)`.
- **Help & errors:** use plain `Usage:`, `Commands:`, and `Options:` blocks with aligned descriptions without decorative punctuation around options. Keep failures brief and actionable, e.g. `desk: no running server with PID 1234; run "desk list"`.
