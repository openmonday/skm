---
name: schedule
description: Plan a learning goal as a critical path of capability landmarks toward a final proof in courses/<topic>/plan.json.
disable-model-invocation: true
argument-hint: "What do you want to master, and what should you be able to prove?"
---

# Schedule a course

Turn a multi-session learning goal into `courses/<topic>/plan.json`: a concise **critical path** of 3–6 load-bearing capability **landmarks** leading to a final **proof**. Do not pre-slice the entire subject into daily micro-lessons up front; diverging `concept` and `lab` branches grow around each landmark during study.

## 1. Read the ground

If the learner gave no goal or topic, ask what capability they want to build and wait. If the request is just one isolated question or quick concept with no multi-session goal, explain it directly instead of creating a course plan.

Pick a kebab-case `<topic>`, reusing an existing `courses/<topic>/` or `notes/<topic>/` folder when the goal belongs to it. When `courses/<topic>/plan.json` already exists, this run revises it: preserve `start`, keep all `done` nodes (`slug`, `day`, `status`, `around`, `box`, `due`), keep existing `slug`s where unchanged, and modify only what the learner asked.

Read `courses/<topic>/profile.md` and any notes under `notes/<topic>/` when present. Inspect any local files, syllabi, exams, or project targets the learner named. If a named source cannot be read, tell the learner what is missing and ask for its outline or permission to use a standard structure before continuing.

**Done:** you know the scope, any named sources, and what `profile.md` and `notes/<topic>/` show the learner already commands.

## 2. Fix the destination

Fix three core facts (plus a deadline when one exists) before laying out landmarks:

- **Outcome**: the capability boundary the learner wants to cross (what they will be able to explain, derive, build, or debug).
- **Target depth**: *intuition / survey* (core mechanisms and trade-offs), *standard / applied* (working calculations, protocols, or implementations), or *deep mastery* (full derivations, failure modes, edge cases, and non-trivial builds). Recommend one matching the goal when omitted.
- **Proof**: concrete unseen evidence at the end calibrated to that target depth. Having read or watched everything is not evidence.
- **Deadline (optional)**: set an absolute `YYYY-MM-DD` date only when the learner has a real external target date (e.g., an exam or interview). Leave `deadline` unset for open-ended mastery instead of inventing a fake calendar.

Infer what the request, the material, or an existing `plan.json` already states. Ask about any missing or ambiguous facts in one round—each with a recommended answer so "yes" accepts it—and wait. When `ask_user` is available, use it with the recommended answer preselected.

**Done:** `outcome`, target depth, `proof`, and optional `deadline` are fixed.

## 3. Lay the critical path

Work backward from `proof` at the agreed **target depth**: keep only the load-bearing **landmarks** required to cross `proof`, cutting material outside the goal even if a reference covers it.

<path_rules>
- **Critical path size:** choose **3 to 6 `landmark` nodes** plus one terminal **`proof`** node (`kind: "proof"`).
- **Capability landmarks, not chapter headings:** each `landmark` must name a real capability checkpoint finable on an unseen problem or build (e.g., *"Trace TCP byte-stream framing and implement a receiver that survives partial reads"*, not *"Chapter 3: TCP"*). Ground objectives in `sources` when given.
- **Do not pre-plan branches:** never create `concept` or `lab` detail branches on day 0. Those sprout around each landmark when real gaps, contrasts, or coding tasks emerge during study.
- **Dependencies:** order landmarks with `requires` from earliest prerequisite to `proof`.
- **Dates only when dated:** only assign target `day` dates on `landmark` nodes if a `deadline` was agreed and the learner wants milestone dates; otherwise omit `day` until each node is finished.
- **Exclusions:** omit landmarks that `profile.md`, `notes/<topic>/`, or the learner's request show they already command.
</path_rules>

If the goal does not fit before an agreed `deadline`, show the landmark load and ask whether to trim scope, lower target depth, or extend the deadline (recommending one), and wait.

**Done:** the critical path has 3–6 landmarks leading cleanly to `proof`.

## 4. Save and check

Read [references/plan.md](references/plan.md) and write `courses/<topic>/plan.json`. Run:

```bash
node <skill-dir>/scripts/plan_check.mjs courses/<topic>/plan.json
```

The script exits 1 with one problem per line when invalid, or exits 0 when valid. Fix every reported problem and re-run until it exits 0.

**Done:** `plan_check.mjs` exits 0. Report `courses/<topic>/plan.json`, `outcome`, `proof`, and the critical path — for each landmark, give its title, capability objective, and **one plain-language sentence explaining why it is load-bearing** (what breaks or remains a black box without it), plus any omitted material.
