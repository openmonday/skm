# plan.json

A plan holds the goal (`outcome`, `proof`), optional `deadline`, and a growing `nodes` graph: a critical path of `landmark` nodes ending in `proof`, plus diverging `concept` and `lab` branches attached via `around` as study unfolds.

```json
{
  "title": "TCP & Congestion Control",
  "outcome": "Build a reliable stream framing receiver and diagnose why TCP congestion control oscillates or stalls",
  "proof": "Diagnose 5 unseen packet captures without notes and pass all loss/reordering simulator checks",
  "start": "2026-12-19",
  "status": "active",
  "nodes": [
    {
      "slug": "stream-framing",
      "title": "Reliable stream framing",
      "objective": "Trace how TCP splits/coalesces segments and implement a receiver surviving 1-byte reads",
      "kind": "landmark",
      "requires": [],
      "sources": ["RFC 9293 §3.1"],
      "status": "active"
    },
    {
      "slug": "length-prefix-vs-delimiter",
      "title": "Length prefix vs delimiter",
      "objective": "Contrast length-prefixed and delimiter framing under binary payloads and partial segments",
      "kind": "concept",
      "around": "stream-framing",
      "day": "2026-12-19",
      "requires": [],
      "sources": [],
      "status": "done"
    },
    {
      "slug": "flow-and-congestion",
      "title": "Flow vs congestion control",
      "objective": "Distinguish rwnd from cwnd and predict AIMD window behavior across packet loss",
      "kind": "landmark",
      "requires": ["stream-framing"],
      "sources": ["RFC 5681"],
      "status": "planned"
    },
    {
      "slug": "final-proof",
      "title": "Final proof",
      "objective": "Diagnose 5 unseen packet captures and verify the simulator under loss and reordering",
      "kind": "proof",
      "requires": ["flow-and-congestion"],
      "sources": [],
      "status": "planned"
    }
  ]
}
```

## Plan fields

- `title`, `outcome`, `proof`: non-empty strings.
- `start`: `YYYY-MM-DD` (today when created).
- `deadline` (optional): `YYYY-MM-DD` with `start <= deadline`; include only when a real target date applies.
- `status`: `active` (initial) | `done` | `abandoned`.

## Node fields

- `slug`: unique kebab-case identifier.
- `title`, `objective`: non-empty strings (`objective` states a checkable capability).
- `kind`:
  - `landmark`: critical-path capability checkpoint (no `around`).
  - `proof`: terminal critical-path verification node (no `around`).
  - `concept`: diverging exploration, causal derivation, or neighbor contrast (`around` required, naming a `landmark`).
  - `lab`: diverging hands-on implementation or debugging task (`around` required, naming a `landmark`).
- `around` (`concept` and `lab` only): slug of the `landmark` this branch diverged from.
- `status`: `planned` | `active` | `done` | `skipped`.
- `day` (optional): `YYYY-MM-DD` completion date (or milestone date when a `deadline` exists).
- `box` / `due` (optional, `done` `landmark` only): Leitner review level (`1`–`5`) and next review date (`YYYY-MM-DD`), updated when quizzed.
- `requires`: prerequisite slugs (acyclic across `nodes`).
- `sources`: relevant sections, specs, or exercises (`[]` when none).
