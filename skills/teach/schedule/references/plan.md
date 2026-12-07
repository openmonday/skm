# plan.json

```json
{
  "title": "CS:APP data representation",
  "outcome": "Master CS:APP chapter 2 and solve its homework problems",
  "doneTest": "Solve 8 unseen chapter-2 homework problems in 2 hours without notes, and pass every datalab puzzle",
  "start": "2025-12-01",
  "deadline": "2025-12-07",
  "status": "active",
  "units": [
    {
      "slug": "twos-complement",
      "title": "Two's complement",
      "module": "integers",
      "objective": "Convert between 8-bit two's complement and decimal, and explain why x + ~x + 1 == 0",
      "kind": "concept",
      "day": "2025-12-01",
      "requires": [],
      "sources": ["CS:APP 2.2.3"],
      "status": "planned"
    }
  ]
}
```

- `start` is today for a new plan; keep the existing `start` when revising.
- Plan `status` starts `active` (`done` or `abandoned` when closed); unit `status` starts `planned` (`done` when finished, `skipped` when dropped on revision).
- List units in teaching order. `slug` is unique in the plan; `slug` and `module` are kebab-case.
- `day` is the planned day, between `start` and `deadline` (for `planned` units).
- `requires` lists direct prerequisites only, each an earlier unit on the same or an earlier day. `sources` names exact sections, lectures, or exercise numbers (or `[]` when no fixed source applies).
