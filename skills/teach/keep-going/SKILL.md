---
name: keep-going
description: Advance a course in courses/<topic>/ around its active landmark through live causal dialogue and labs, spawning diverging branches in plan.json as needed.
disable-model-invocation: true
argument-hint: "Course path or topic (e.g. courses/<topic>/)"
---

# Keep going

Advance a course in `courses/<topic>/` by working around the current **landmark** on the critical path, expanding diverging branches only where understanding or practice actually calls for them, and clearing the landmark only when the learner proves its capability boundary.

## 1. Locate the focus

Resolve `courses/<topic>/` from the path or topic name passed (such as `courses/<topic>/` or `<topic>`). If none was given, look for `courses/*/plan.json` with `"status": "active"`: use it if there is only one, ask which course to continue if there are several, or report that no active course was found and stop if there are none.

Run:

```bash
node <skill-dir>/scripts/plan_focus.mjs courses/<topic> --write
```

It promotes the next `ready` critical-path node to `active` when none is active yet, lists any existing branches around it, and reports status:

| Status | Action |
| --- | --- |
| `on track` | Continue. |
| `deadline passed` | Ask whether to extend `deadline` in `plan.json` (or remove `deadline` if open-ended) or mark `status` as `abandoned`, and wait. |
| `course complete` | Report that all landmarks and `proof` are complete, and stop. |

Read `courses/<topic>/profile.md` when present to know what the learner already commands and where past misconceptions sit.

**Done:** `plan_focus.mjs` reports an active `landmark` or `proof` node.

## 2. Work the focus

If the active `landmark` already has an unfinished (`active` or `planned`) `concept` or `lab` branch under it, offer to continue that branch first or move straight to verifying the landmark.

- For a `lab` branch (or when a coding exercise is needed to build or debug a mechanism), follow [references/lab.md](references/lab.md).
- For `proof`, follow [references/proof.md](references/proof.md).
- For a `landmark` or `concept` branch, work interactively as follows:

### Orient in the landscape

Check the node's `objective` and `sources` in `plan.json`, plus `courses/<topic>/profile.md`. Do not pre-dump static multi-file lecture walls before teaching. Open with a scannable **orientation** covering:
- Where this landmark sits on the critical path to `proof`.
- What concrete bottleneck or failure forces this mechanism to exist.
- Which alternatives address the same problem and how they differ.

Then ask **one concrete diagnostic question** on the prerequisite or core mechanism (unless `profile.md` already pinpoints the exact starting gap) and stop for the learner's answer.

### Teach live and let the process diverge

- **Explain in the subject's own terms.** Use real components, numbers, packets, bits, or code traces; analogies and metaphors from other domains stay out.
- **One step at a time.** End each message with one prediction, derivation, or diagnosis question and wait. Hold back answers, hints, and summaries until the learner responds.
- **Judge plainly and repair.** Say "wrong" and exactly what breaks when an answer misses, give the missing link in a few lines, then ask a follow-up that applies it.
- **Light up neighbors naturally.** When comparing against an adjacent mechanism clarifies why this design works (or where its boundary breaks), contrast them concretely rather than artificially hiding related ideas.
- **Draw when state or flow demands it.** Whenever structure, data flow, or multi-step transitions would overload working memory, render a static SVG to `notes/<topic>/assets/<diagram>.svg` (no scripts or embedded pages) and show it with its path rather than suggesting one or showing source: use Graphviz for static structures/flows, D3 for step-by-step state changes (one static SVG per state), and ELK with SVG only when compound graphs or explicit ports need layout control. Check `dot -V` / `npx --version` first; if missing, ask whether to install or use a hand-written minimal SVG without touching project dependencies. Draw real components with real names/values/states, spell out unclear abbreviations, cover every compared variant (splitting crowded canvases), match prose terms to diagram labels, and inspect the rendered output to fix overlaps or confusing connections (say so if inspection is unavailable).
- **Record diverging branches in `plan.json`.** Whenever a distinct sub-mechanism, misconception repair, neighbor contrast, or hands-on coding need emerges, add a `concept` or `lab` branch node to `nodes` in `courses/<topic>/plan.json` (`around: "<landmark-slug>"`, `status: "active"` or `"done"` with today's `day`, plus `requires` when ordered after another branch), and run `node <skill-dir>/scripts/plan_check.mjs courses/<topic>/plan.json`. Run `plan_done.mjs courses/<topic> <branch-slug>` once an `active` branch is resolved.

### Verify the capability boundary

Never mark a `landmark` done solely because the dialogue covered it. Once any open branches around the landmark are resolved, test the landmark's `objective` directly with **one unseen problem, trace, or task** without hints or notes. A pass is an unaided correct answer with the right reason (or a passing lab check plus edge-case explanation). If the learner misses, keep teaching or spawn a branch for the uncovered gap until they pass on a fresh case.

**Done:** the active branch or landmark capability check is passed.

## 3. Advance the boundary

1. Run `node <skill-dir>/scripts/plan_done.mjs courses/<topic> <slug>`. It marks the node `done` on today's date in `plan.json` and sets `plan.status` to `done` when no critical-path node remains unfinished.
2. Read [references/profile.md](references/profile.md) and update `courses/<topic>/profile.md` (creating it if missing) for today's date.
3. When a `landmark` finishes, archive a concise self-contained note at `notes/<topic>/<slug>.md` (covering the causal chain, concrete examples, neighbor contrast, any SVGs in `notes/<topic>/assets/`, and stuck points resolved) unless a current note already covers it.
4. State only what the learner can now do, which misconceptions they resolved, and why it matters for `proof`. Make the summary easy to scan.
5. If the learner cleared a `landmark` and upcoming `planned` landmarks remain:
   - Briefly check whether today's gaps or strengths call for adjusting the remaining critical path in `plan.json` (inserting a prerequisite landmark, marking something already commanded as `skipped`, or pruning redundancy, then running `node <skill-dir>/scripts/plan_check.mjs courses/<topic>/plan.json`).
   - If the course is now complete (`0` critical nodes left), report completion and stop; otherwise ask whether to continue straight into the next focus node or stop here.

**Done:** the finished node is marked `done` in `plan.json`, `courses/<topic>/profile.md` (and `notes/<topic>/<slug>.md` for a finished landmark) is updated, and the next step is clear.
