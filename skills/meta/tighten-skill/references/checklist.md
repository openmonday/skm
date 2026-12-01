# Checklist

Apply each item to every file of the skill. Record each finding with its location.

- **Intuitive `SKILL.md`:** A reader sees the steps and their done conditions at a glance. `SKILL.md` says what to do and which reference to read at which step; it never re-teaches what a reference explains.
- **Flow:** Sequential work is a numbered procedure. Each stage has a goal, failure handling, and a checkable **Done** condition. Scattered rules sit in the stage where they apply.
- **Scripts:** A fixed, complex procedure (one the agent would repeat identically each run, such as parsing, counting, or validating) is a script in `scripts/`. `SKILL.md` describes that step by what the script prints, not by how it works.
- **Concrete rules:** Every decision has explicit conditions and outcomes: thresholds, mappings, units, rounding, boundaries. "Choose an appropriate X" becomes a rule. If the rule is a business decision, ask the user instead of inventing it.
- **Output contract:** Length, format, and the response for failure or missing input are stated where they affect the result.
- **Emphasis:** Capitals and bold mark only the few rules whose violation is costly.
- **Positive phrasing:** Instructions state the target behavior. A prohibition stays only as a hard guardrail, paired with what to do instead.
- **Structure:** Markdown headings give the hierarchy; XML tags bound blocks the model should treat as a unit, such as rule sets, templates, and examples. Each concept's rules and caveats sit together.
- **Examples:** A format, tone, or report style that rules cannot pin down gets two or three high-quality input→output examples instead of more description.
- **Pruning:** Delete instructions the model follows by default, duplicates, exposition, and facts the agent can check directly (configuration, `--help` output, directory layout). A repeated phrase becomes one stable term.
- **Progressive disclosure:** `SKILL.md` is the step index: each step's goal, procedure, and **Done** condition, plus rules that apply to every step. Material that only one step needs (a template, a format, a rule table, a long lookup) moves to `references/` (instructions) or `assets/` (output templates). The step that needs it points to the file. Move a block when one step uses it and it runs longer than about 10 lines; keep shorter blocks inline. Nothing is loaded before the step that needs it, so no preamble says "read X first" or "follow X". The step's pointer names the file, and the step says when to read it.
- **Self-contained:** No other skill is named or required. A model-invoked description states the job and its distinct triggers; a user-invoked description is a one-line summary.
