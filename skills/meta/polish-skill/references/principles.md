# Principles

The bar for every file: a capable new hire who reads it knows exactly what to do, in what order, and when to stop.

## Flow

Write sequential work as a numbered procedure, like a standard operating procedure. Each step has a goal, what to do when it fails, and a checkable **Done** condition for moving on. Put each rule in the step where it applies, so the agent handles a problem from the step it is in instead of searching every rule.

<example>

```markdown
## 1. Validate

Check that the file exists and is readable. If not, report the path and stop.

**Done:** the file is readable.

## 2. Prepare

Back up config files. Stream files larger than 1 MB.

**Done:** the file is ready to process.
```

</example>

A procedure the agent would repeat identically every run, such as parsing, counting, or validating, belongs in `scripts/`. The step says what the script prints, not how it works.

## Disclosure

`SKILL.md` is the step index: each step's goal, procedure, and **Done** condition, plus the rules every step shares. A block that only one step uses and that runs longer than about 10 lines moves to `references/` (instructions) or `assets/` (output templates). The step that needs it links the file and says when to read it; nothing sends the agent to it before that step. `SKILL.md` says which file to read and never restates what the file says.

## Rules

Spell out every decision as conditions and outcomes, down to thresholds, mappings, units, rounding, and boundaries. The model follows detailed rules well but should not decide business rules itself, so an open business rule is a finding.

Use concrete numbers only for real technical or domain parameters (rates, API limits, file-size thresholds, business cutoffs). State quality, depth, and structural constraints as intent and functional criteria rather than arbitrary numeric quotas (fixed word, item, line, chapter, or duration counts). An arbitrary quota standing in for quality is a finding: replace it with the underlying criteria, or ask the user if it might be a hard external requirement.

| Vague or quota-based | Concrete |
| --- | --- |
| Choose a suitable billing type. | Refunds and cancellations use `fixed_fee`, never `percentage_based_one_time`. |
| Decline tasks unlikely to succeed. | Above 60% estimated success, use the refundable mode; below 30%, decline. |
| Bill calls by usage. | Bill calls at $0.05 per minute and round the total to the nearest dollar. |
| Report the savings. | Savings compare against the current bill only, never a predicted future price. |
| Write at least 400 words. | Cover the core claim, its key assumptions, and one concrete example; stop once those are clear. |

State the output contract where it affects the result: scope, format, and the reply to failure or missing input (specify length only when a real limit applies). When a format, report style, or tone resists rules, give two or three high-quality input→output examples instead of more description.

## Wording

Use Markdown headings for the hierarchy a reader scans, and XML tags around blocks the model should treat as one unit, such as rule sets, templates, and examples:

```markdown
## File operations

<file_operations>
- Check that the path exists before reading.
- Back up a file before writing it.
</file_operations>
```

State the target behavior. Keep a prohibition only as a hard guardrail, paired with what to do instead. Reserve capitals and bold for the few rules whose violation is costly; emphasis on everything dilutes it.

Cut what the model does by default, duplicates, exposition, and facts the agent can check itself, such as configuration, `--help` output, and directory layout. Give each concept one term and keep it.

## Self-contained

The skill names and requires no other skill; it states the setup, inputs, or outcome it needs in its own terms. The description of a skill the model may invoke states the job and its triggers; a user-invoked skill's description is a one-line summary.
