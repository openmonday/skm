# Teaching Animation Pedagogy

An explainer animation succeeds when one concrete mechanism clicks by the end (usually 25-60 seconds). It is a causal demonstration, not a slide deck.

## 1. Ground it first

Open on the concrete situation or question where the learner got stuck, not a disembodied diagram. Introduce the mechanism as the thing that resolves that question, using the exact concrete input or scenario from the conversation.

## 2. Devices that explain

- **The object is the explanation.** Build the real mechanism (packets on a wire, memory cells, stack frames, state machine, queue) so its motion *is* the rule. Every number on screen comes from that object.
- **One diagram that grows.** Start from the simplest true picture and add or highlight one part per beat as the explanation reaches it. Never drop the entire finished diagram on screen at once.
- **Continuous transformation.** Morph one state into the next (a value moves, an edge lights up, a counter increments, a wrong prediction strikes through and updates) so the viewer never loses the thread across hard cuts.
- **One worked example.** Trace one real input through every step from start to finish rather than listing abstract rules.

## 3. Text and labels

- **Silent-first pacing.** Assume the learner watches without audio unless voiceover was requested. Keep text lines short (up to ~10 words) and hold each line at least `0.5s + 0.3s * words`.
- **Direct labeling.** Place labels directly beside the part they name, with a clean leader line if needed, appearing with that part. Never use a separate legend box or bullet-point slides.
- **Show the contrast.** For misconceptions, strike through the wrong prediction or broken state and show the real mechanism's output side by side.

## 4. Anti-patterns to reject

- Bullet-point slides or three feature cards in a row.
- Generic icons in circles instead of the real system components.
- Dumping the whole diagram in frame 1 and merely pointing at pieces.
- Long paragraphs that repeat prose instead of letting motion carry the change.
- Unchecked domain logic: verify every step, state transition, and number before animating.
