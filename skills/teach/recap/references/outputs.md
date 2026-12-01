# Outputs

## logs/<YYYY-MM-DD>.md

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

- `Retry`: one question per stuck point on a new case, without the answer, tagged `[<topic>/<unit-slug>]` when it belongs to a course (`None` when there were no stuck points).
- `Stuck points`: one `###` block per stuck point with its re-ask outcome (`None` when there were none), recurring ones marked in the heading.
- `Tomorrow`: one line naming the first thing to tackle next: the recurring or costliest wrong model when there were stuck points, or the next planned unit when there were none.

When the file already exists, keep its content and merge into these sections.

## .courses/<topic>/learner.md

One profile per course, created when missing:

```markdown
# Learner · CS:APP data representation

## Commands

- twos-complement: converts 8-bit values both ways; derived x + ~x + 1 == 0 unaided (2025-12-01)

## Gaps

- float-encoding: believes the exponent bias of a 32-bit float is 128; it is 127 = 2^(8-1) - 1 (2025-12-03, 2025-12-05)
```

- `Commands`: what the learner produced unaided in the day's dialogue (derived, computed, explained with the right reason, or implemented), by unit slug, with the date. Having been told or shown something is not evidence.
- `Gaps`: each wrong model, by unit slug, with the correct idea and every date it showed up. Append the new date when a gap recurs. Move a gap to `Commands` when the learner answers it unaided on a new case on a later day than its last date.
