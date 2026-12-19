# Outputs

## notes/logs/<YYYY-MM-DD>.md

```markdown
# 2025-12-03 review

## Retry

1. [cs-app/float-rounding] Round 1.0110|1 to 4 fraction bits, and say which rule decides.
2. [cs-app/float-encoding] What is the bias of a 16-bit float with a 5-bit exponent, and why?

## Stuck points

### float-rounding · ties (recurring, also 2025-12-01)
- Asked: round 1.0101|1 to 4 fraction bits
- Learner: rounded up because "halves always round up"
- Wrong model: ties round away from zero
- Correct: a tie goes to the neighbor whose last kept bit is 0, so the error averages out
- Re-asked: correct on 1.0110|1

## Tomorrow

- First, answer Retry 2 without notes; float-encoding has failed twice.
```

- `Retry`: one question per stuck point on a new case, without the answer, tagged `[<topic>/<slug>]` when it belongs to a course (`None` when there were no stuck points).
- `Stuck points`: one `###` block per stuck point with its re-ask outcome (`None` when there were none), recurring ones marked in the heading.
- `Tomorrow`: one line naming the first thing to tackle next: the recurring or costliest wrong model when there were stuck points, or the active landmark/branch when there were none.

When the file already exists, keep its content and merge into these sections.
