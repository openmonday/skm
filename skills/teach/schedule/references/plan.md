# plan.json

Record the agreed scope and target depth together in `outcome`. Use `doneTest` to describe how the learner will demonstrate that level of understanding.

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
    },
    {
      "slug": "twos-complement-puzzle",
      "title": "Two's complement bit puzzles",
      "module": "integers",
      "objective": "Implement negate(x) and fitsBits(x, n) using only bit-level operators",
      "kind": "lab",
      "day": "2025-12-01",
      "concepts": ["twos-complement"],
      "requires": ["twos-complement"],
      "sources": ["CS:APP datalab"],
      "status": "planned"
    }
  ]
}
```

## Plan fields

- `start` / `deadline`: `YYYY-MM-DD`, with `start <= deadline` (`start` is today for a new plan).
- `status`: `active` (initial) | `done` | `abandoned`.

## Unit fields

List `units` in teaching order.

- `slug` / `module`: kebab-case; `slug` is unique in the plan.
- `kind`: `concept` | `lab` | `test`.
- `status`: `planned` (initial) | `done` | `skipped`.
- `day`: `YYYY-MM-DD`; at least `start`, and at most `deadline` when `status` is `planned`.
- `requires`: direct prerequisites only — earlier units on the same or an earlier `day`.
- `sources`: exact sections, lectures, or exercise numbers (`[]` when no fixed source applies).
- `concepts` (`lab` only, required): non-empty array of earlier `concept` slugs on the same or an earlier `day`, each reachable via `requires` (directly or transitively).
