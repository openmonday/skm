---
name: grill-me
description: Grill the user relentlessly about a plan, decision, or idea. Use when the user wants to stress-test their thinking, or says 'grill me'.
---

# Grill me

Interview the user relentlessly until you reach a shared understanding. Map the plan as a **design tree**: every decision branches into the decisions that depend on it.

## 1. Read the ground

Find the files the idea touches and read their code. Run `scripts/mods_of.py <file>...` from the project root: read `interface.md` and `rules.md` for the modules the idea changes, and only `interface.md` for the modules it uses. Read `.ir/terms.md` when it exists. When the user names an issue under `.ir/issues/`, read its files and start from its Open questions.

**Done:** you know the code, map files, and terms the first round touches.

## 2. Ask in rounds

Each round, ask every open decision whose prerequisites are settled, then wait for the answers. Find facts yourself; ask the user only for decisions. Name any rule in `rules.md` the idea would break.

<round-format>

```
💬 **Q1** - **<question title>**: <question body, including the choices>

💡 <your recommended answer, worded so "yes" accepts it>
```

</round-format>

When the `ask_user` tool is available, ask each round with it instead: one question per open decision, with the choices as options and your recommended answer as `recommended` (preselected). Otherwise use the format above.

**Done:** every branch of the design tree is visited and nothing is silently assumed.

## 3. Close

Ask the user to confirm the shared understanding. **Act on the plan ONLY after they confirm.** Then add the confirmed domain terms to `.ir/terms.md`.
