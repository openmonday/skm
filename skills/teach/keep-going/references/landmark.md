# Landmark & branch study

Work interactively around the active `landmark` (or a focused `concept` branch around its landmark) so the learner sees both the surrounding landscape and the causal chain, and passes the capability boundary unaided before advancing.

## 1. Orient in the landscape

Check the node's `objective` and `sources` in `plan.json`, plus `courses/<topic>/profile.md`.

Open with a compact **3–5 line orientation**:
- Where this landmark sits on the critical path to `proof`.
- What concrete bottleneck or failure forces this mechanism to exist.
- What adjacent alternatives or neighbor designs border it (one line each so the learner sees where this room sits in the city).

Then ask **one concrete diagnostic question** on the prerequisite or core mechanism (unless `profile.md` already pinpoints the exact starting gap) and stop for the learner's answer.

## 2. Teach live and let the process diverge

Follow these rules throughout the dialogue:

- **Explain in the subject's own terms.** Use real components, numbers, packets, bits, or code traces; analogies and metaphors from other domains stay out.
- **One step at a time.** End each message with one prediction, derivation, or diagnosis question and wait. Hold back answers, hints, and summaries until the learner responds.
- **Judge plainly and repair.** Say "wrong" and exactly what breaks when an answer misses, give the missing link in a few lines, then ask a follow-up that applies it.
- **Light up neighbors naturally.** When comparing against an adjacent mechanism clarifies why this design works (or where its boundary breaks), contrast them concretely rather than artificially hiding related ideas.
- **Draw when state or flow demands it.** Render static SVGs to `notes/<topic>/assets/<diagram>.svg` (per [diagrams.md](diagrams.md)) and display them whenever structure, data flow, or multi-step transitions would overload working memory.
- **Record diverging branches in `plan.json`.** Whenever a distinct sub-mechanism, misconception repair, neighbor contrast, or hands-on coding need emerges while working on the landmark, sprout it into the graph:

```bash
node <skill-dir>/scripts/node_add.mjs courses/<topic> \
  --slug <branch-slug> \
  --title "<Short title>" \
  --objective "<Checkable objective>" \
  --kind concept|lab \
  --around <landmark-slug> \
  --status active|done
```

Use `--requires <earlier-branch-slug>` when one branch builds on another, and run `node_finish.mjs courses/<topic> <branch-slug>` once an `active` branch is resolved. If a coding exercise is needed to build or debug the mechanism, switch to [lab.md](lab.md).

## 3. Verify the capability boundary

Never mark a `landmark` done solely because the dialogue covered it.

Once any open branches around the landmark are resolved, test the landmark's `objective` directly with **one unseen problem, trace, or task** without hints or notes. A pass is an unaided correct answer with the right reason (or a passing lab check plus edge-case explanation). If the learner misses, keep teaching or spawn a branch for the uncovered gap until they pass on a fresh case.

**Done:** the learner passes the unseen check for the landmark (or resolves the active `concept` branch).
