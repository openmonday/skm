# Learner profile

One file per course at `.courses/<topic>/learner.md`, created when missing:

```markdown
# Learner · CS:APP data representation

## Commands

- twos-complement: converts 8-bit values both ways; derived x + ~x + 1 == 0 unaided (2025-12-01)

## Gaps

- float-encoding: believes the exponent bias of a 32-bit float is 128; it is 127 = 2^(8-1) - 1 (2025-12-03, 2025-12-05)
```

- `Commands`: what the learner produced unaided (derived, computed, explained with the right reason, or implemented), by unit slug, with the date (`YYYY-MM-DD`). Having been told or shown something is not evidence.
- `Gaps`: each wrong model, by unit slug, with the correct idea and every date it showed up. Append the new date when a gap recurs. Move a gap to `Commands` when the learner answers it unaided on a new case on a later day than its last date.
