# Final proof

The `proof` node runs the plan's `proof`. Read `proof` and the `objective` of every `done` landmark and branch in `plan.json`, plus any notes under `notes/<topic>/` when present.

1. Present the whole assessment at once under `proof`'s conditions: unseen problems or build/diagnosis tasks across the mastered landmarks, timed when `proof` is timed. Tell the learner to work without notes.
2. Grade after the learner submits every answer. A correct, complete answer passes; anything else fails.
3. Post the result: each question, the verdict, the correct answer and reason for each miss, and the score.
4. When `proof` sets a passing bar that the attempt missed, repair each missed idea and test it on a fresh unseen problem until met.

**Done:** the assessment is graded, any passing bar in `proof` is met, and the result is posted.
