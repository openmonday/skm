---
name: polish-skill
description: Rewrites an existing skill's instructions so an agent executes them exactly, with a clear procedure, concrete rules, and only the words each step needs, without losing behavior.
disable-model-invocation: true
---

# Polish a skill

Rewrite how a skill is expressed so that a capable new hire who reads it knows exactly what to do at each step. Keep every behavior; change only how it is said and where it lives.

## 1. Audit

Run `scripts/skill_audit.py <skill-dir>` and keep its output as the baseline. It lists each file with its role and word count and the words in each numbered step of `SKILL.md`. It flags misplaced files, frontmatter errors, broken or unreachable links, references loaded before the step that reads them, and `SKILL.md` sentences that repeat a reference.

Read every file and list the skill's job, its trigger, and each behavior: step, rule, format, example. If the skill has two jobs, propose a split and wait for the user.

**Done:** the behavior list is complete and the job fits in one sentence.

## 2. Diagnose

Judge every file of the skill against each principle in **Principles** below and record each finding with its location. For a review-only request, report the findings and stop.

**Done:** every audit flag and every principle has a finding or an explicit "fine".

## 3. Rewrite

Fix the findings while keeping every listed behavior. For each business rule the skill leaves open, ask the user with a recommended answer instead of inventing one.

**Done:** every behavior is kept, merged, or intentionally removed.

## 4. Verify

Rerun the audit until it ends with `✔ no issues`, or explain each remaining flag. Run the target skill's tests if it has any. Then report:

- Words before → after, in total and per step
- Main changes, by principle
- Removed or changed behavior, with reasons
- Open questions and any check you could not run

## Principles

The bar for every file: a capable new hire who reads it knows exactly what to do, in what order, and when to stop.

### Flow

Write sequential work as a numbered procedure, like a standard operating procedure. Each step has a goal, what to do when it fails, and a checkable **Done** condition for moving on. Put each rule in the step where it applies, so the agent handles a problem from the step it is in instead of searching every rule.

```markdown
## 1. Validate

Check that the file exists and is readable. If not, report the path and stop.

**Done:** the file is readable.

## 2. Prepare

Back up config files. Stream files larger than 1 MB.

**Done:** the file is ready to process.
```

A procedure the agent would repeat identically every run, such as parsing, counting, or validating, belongs in `scripts/`. The step says what the script prints, not how it works.

### Disclosure

Optimize for **minimum sufficient context on the common path** and **phase focus**, not minimum `SKILL.md` word count.

`SKILL.md` holds the shared rules, the numbered procedure (each step's goal, failure handling, and **Done** condition), and the essential instructions required by **every normal run** up front or across earlier steps. Do not split core upfront rules out of `SKILL.md` merely because a section exceeds a line count: in a cumulative-context agent, deferring content that earlier steps already depend on adds file reads and creates dependency-order gaps without reducing total context.

Move content to `references/` (instructions) or `assets/` (output templates) when any of these apply:
- **Conditional disclosure:** a branch, optional workflow, specialized feature, or deep lookup table that many runs can skip.
- **Late-stage phase guides or output templates:** instructions, formatting templates, file schemas, or worked examples needed only after an earlier investigation or verification gate — keeping them out of `SKILL.md` keeps earlier phases focused, prevents skipping the gate, and puts those rules in recent context right when needed.
- **Bulky single-step reference:** genuinely large material (typically hundreds of lines or a heavy schema/API reference) that harms scannability of the surrounding SOP.

Before moving a section out, verify earlier steps can pass their **Done** gate without peeking at it. Link each external file inside the earliest step that can need it, state the condition for reading it, never link it earlier, and never restate its contents in `SKILL.md`.

### Rules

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

### Wording

Use Markdown headings for the hierarchy a reader scans. Use XML tags selectively around blocks the model must isolate as a single unit (such as prompt templates, multi-part examples, or cross-cutting rule sets); do not wrap every heading in a redundant tag when the heading already bounds the section.

State the target behavior. Keep a prohibition only as a hard guardrail, paired with what to do instead. Reserve capitals and bold for the few rules whose violation is costly; emphasis on everything dilutes it.

Cut what the model does by default, duplicates, exposition, and facts the agent can check itself, such as configuration, `--help` output, and directory layout. Give each concept one term and keep it.

### Self-contained

The skill names and requires no other skill; it states the setup, inputs, or outcome it needs in its own terms. The description of a skill the model may invoke states the job and its triggers; a user-invoked skill's description is a one-line summary.
