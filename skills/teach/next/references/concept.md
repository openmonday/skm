# Concept unit

Teach the unit's objective by making the learner produce each step of it.

## 1. Load the unit

Read the unit's `objective` and `sources` in `plan.json`, and any notes of its `requires` units (`<topic>/<module>/<slug>.md`) when present to reuse consistent terms and examples.

## 2. Pre-test

Once prerequisites are placed, ask one question that applies the objective to a concrete case before teaching, and stop.

- Correct, with the right reason, in the learner's own words: ask one harder transfer question. Passing both completes the unit without teaching.
- Otherwise the attempt shows where the gap starts; teach from there.

## 3. Teach by questions

Build the subject's causal chain: the problem that exists, the mechanism that solves it, and the consequences that follow. For each link:

1. Set up the situation with real details (code, values, hardware, data from the unit's sources) and ask the learner to predict, derive, or propose the next link.
2. Judge the answer. Correct: confirm in one line and move on. Wrong or partial: state what is wrong, give the correct link and its reason in a few lines, then ask a follow-up that makes the learner use it.

Skip every link the learner already demonstrates. Take facts from the unit's sources, verify claims that are specialized, recent, or easy to misremember against a primary source, and cite the section.

When structure, data flow, or changing state would make the learner hold a picture in their head, render an SVG diagram of the real mechanism to `<topic>/<module>/assets/`. Read [diagrams.md](diagrams.md) before the first one.

## 4. Check transfer

Ask one question that applies the objective to a case not used while teaching. A pass is a correct answer in the learner's own words without hints. After a miss, repair that specific gap and ask a different transfer question.

**Done:** the learner passed a transfer question, or both pre-test questions.
