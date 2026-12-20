# Teaching Video Pedagogy and Viewer Mental Model

A viral teaching video succeeds when a newcomer can explain the core mechanism back in two plain sentences after a single watch. It is a guided causal discovery, not a narrated slide deck.

## 1. Track the viewer's mental model second by second

A teaching film is half of a conversation; the viewer supplies the other half silently. At every timestamp track three states:

1. **What they know.** Only everyday intuition plus what this video has explicitly shown and said so far. Never assume knowledge from the textbook, source code, or earlier chat turns that has not been grounded on screen.
2. **What they are asking.** Every claim and state transition plants an immediate question ("what happens to the old value?", "what if packets arrive out of order?", "why doesn't that deadlock?").
3. **What they believe.** A working mental model built solely from your words and pictures. One sloppy metaphor or absolute word ("never deletes", "always locks") installs a wrong model that collides with later scenes.

Apply five operational laws across voice and picture together:

- **Answer the question where it arises.** Follow every rule immediately with the obvious edge case it invites.
- **Let the viewer arrive before you announce.** Show the visual state change 0 to 3 frames before the voice names the conclusion. Never let a chapter banner spoil an answer before the tension lands.
- **Never cut the causal thread.** If a line promises an action ("two pointers cross"), the very next visual frame must show those exact pointers moving.
- **Hand them each word before spending it (One Thing per Term).** Every technical term shown on screen must be spoken aloud once where its physical counterpart acts. Never put jargon in the first sentence. Introduce the concrete world object first, then attach the real term to it. Keep every world sentence inside one world by assigning world verbs to system states (e.g., if a segment is a notebook page, a sealed segment is "a taped-shut page", never "a closed page" mixed with a metaphor).
- **Teach the mechanism, not incidental machinery.** Show real identifiers only when a learner would actually look them up (`ACK`, `validDocIds`, `O(log n)`), never boilerplate helper names.

## 2. Evidence-based multimedia design

Ground every visual and pacing choice in proven instructional effects:

- **Coherence (cut off-topic decoration):** Seductive extras actively harm learning across 68 studies. A tangible physical world with character is helpful; meaningless floating icons or background particles hurt retention.
- **Signaling (g = 0.52 retention):** Place motion, glow, and accent color strictly on the single part being explained right now. Dim inactive context to 35-55% contrast.
- **Dynamic drawing over static reveals:** Watching a diagram construct itself step by step outperforms revealing a finished diagram and pointing at pieces.
- **Modality (d = 0.72):** Spoken narration paired with concise visual labels beats silent paragraphs when the video controls pacing. Put full sentences in the spoken track and `.srt` captions; keep on-screen text to crisp terms, numbers, and live state values.
- **Conversational address (d = 0.54):** Speak directly to one learner ("watch what happens to your query", "what do you think lands first?"). Never read like a specification manual.
- **Retrieval via Pause-to-Guess:** Inserting one explicit prediction pause mid-video halves mind wandering and strongly boosts transfer, especially when the answer surprises the viewer's initial guess.
- **Segmenting (d = 0.42):** Give each beat one clear causal job separated by clean 0.25-0.45s breath pauses so working memory can consolidate each transition.

## 3. The 6-act viral teaching arc (45-90s default)

Scale durations naturally from the measured voiceover clock rather than padding or rushing:

| Act | Target Share | Job | Concrete Requirement |
| --- | --- | --- | --- |
| **1. Cold-Open Paradox** | ~8% (0-4s) | Manufacture curiosity immediately | Frame 0 is visually rich (never black or logo-only). Show a familiar scenario breaking an intuitive prediction, or a striking visual surprise. Zero jargon in line 1. |
| **2. Single Grounded World** | ~12% | Establish one concrete worked example | Introduce the exact input, payload, or problem from the conversation (and address any recorded misconception in `courses/<topic>/profile.md`). |
| **3. Stepwise Mechanism** | ~45% | Build one growing physical diagram | Add or morph one component per beat as the voice reaches it. Include at least one continuous **Morph** where an element transforms into the next conceptual view without a hard cut. |
| **4. Stress Test + Pause-to-Guess** | ~15% | Test the rule on a tricky edge case | Present a twist case, ask "what happens now?", hold **3.0 seconds** with an in-world ticking countdown clock (no answer shown early), then strike through the wrong intuitive guess and reveal the true outcome. |
| **5. Postcard Recap** | ~10% | Consolidate without new cognitive load | Re-display 3 miniature postcard callbacks of earlier scenes already shown in this film, lighting each in causal order. Never invent brand-new graphics for the recap. |
| **6. Resolution + Soft Outro** | ~10% | Close the opening loop cleanly | Answer the opening question in one memorable sentence, resolve the music onto a home chord, and fade picture and sound together over 1.5-2.0s. Never stop abruptly. |

## 4. Handling misconceptions from `profile.md`

When `courses/<topic>/profile.md` exists, extract any recorded wrong mental model for the current topic and make it explicit in Act 1 or Act 4:

1. Render the learner's predicted (wrong) state clearly alongside the real input.
2. Animate the concrete failure (collision, stale read, overflow, mismatched invariant) rather than merely writing "wrong".
3. Strike through the broken prediction and morph or transition directly into the real mechanism's output side by side.

## 5. Silent-mode adaptation (`--silent`)

Only when `--silent` is explicitly requested:
- Replace spoken narration with short high-contrast editorial lines (max 8-10 English words or 14-18 CJK characters per beat).
- Hold each readable line at least `0.5s + 0.3s * words` (English) or `0.5s + 0.14s * chars` (CJK), and hold the final takeaway at least `2.5s`.
- Retain all visual signaling, Pause-to-Guess countdown, Postcard Recap, and causal transitions.
