# Story, Pedagogy, Reality Map, and Numeric SPEC

A viral teaching video succeeds when a stranger can explain the core causal mechanism back in two plain sentences after one watch. It is a guided visual discovery on one continuous mental model—never a narrated slide deck.

## 1. Viewer mental model and five cognitive laws

At every timestamp, track what the viewer **knows** (everyday intuition + what this video has shown), **asks** (the edge case your last claim invited), and **believes** (the working model built strictly from your visuals and words).

Apply five laws across voice and picture together:

1. **Show first, name second (0–3 frames lead):** Let the visual state change happen 0–3 frames before the narration announces the conclusion. Never spoil the answer with an early header banner.
2. **One Thing per Term:** Zero technical jargon in sentence 1. Ground the concrete object performing its job first, then attach the real term aloud and on screen. Every `onScreenTerm` must map in `termMap` to one `worldObject` and one `worldVerb`.
3. **Coherence and Signaling:** Cut off-topic decoration (floating icons, ambient particles, borders, watermarks). Put motion, scale, and the single accent color strictly on the one element currently acting; keep inactive context quiet and still.
4. **Modality and conversational voice:** Put complete sentences in narration and `.srt` captions; keep on-screen words to crisp labels, numbers, live state values, or punchy 1–4 word kinetic turns. Speak directly to one learner ("watch what hits the queue first").
5. **Show real mechanisms, not boilerplate:** Use real identifiers (`ACK`, `O(log n)`, `0x1A`) only when a learner would look them up; keep concrete worked values traceable to `facts.md`.

## 2. Reality Map (isomorphic visual truth) and Mechanism as Contact

Most weak AI explainers decorate narration with generic boxes. Before authoring scenes, map every core concept into an **isomorphic visual** in `beats.json` (`realityMap`) where geometry obeys the same rules as reality:

| Real Concept | Minimalist Visual Form | Invariant That Stays True |
| --- | --- | --- |
| Quantity / magnitude | Line length, bar height, or discrete dot count | Bigger value = proportionally bigger mark |
| Process / order | Travel along one drawn hairline path | Direction and sequence never invert |
| Cause -> effect | **Physical contact** (collision, lock-on, push, split, morph) | Actor A touches Actor B and visibly transforms B |
| Growth / complexity | Curve drawn live with dynamic axis rescaling | Linear stays straight; exponential bends upward |
| Category / variable | One fixed semantic color across film | Same color = same variable in geometry & formula |
| Misconception vs truth | Intuitive prediction struck cleanly beside true state | Failure plays out visibly before the true rule lands |

**Cut any picture that has no invariant.** Show mechanisms as **contact** (a packet locking onto a slot, a bar splitting into thinner slices, a pointer colliding with a stale head)—never two floating rectangles with a vague arrow between them.

## 3. Flexible viral teaching arc (35–85s, voice-clock driven)

Scale naturally from the measured voiceover clock. Prefer **one continuous visual motif** (a dot, line, axis, or vessel) evolving across the whole film rather than disjoint scenes:

| Beat Role | Share | Job |
| --- | --- | --- |
| **1. Cold-Open Paradox (`hook`)** | ~10% (0–3s) | Frame 0 is already visually grounded and legible as a thumbnail—never blank or bare title card. Open on a broken prediction, stark contrast, or surprising live behavior. Zero jargon in line 1. |
| **2. Grounded Anchor (`world`)** | ~12% | Lock one concrete worked example (exact input, payload, or scenario) and the learner's misconception if `courses/<topic>/profile.md` records one. |
| **3. Causal Mechanism (`mechanism`)** | ~48% | Build and transform **one growing visual model** step by step on a continuous stage (morph, contact, or axis rescale) as each spoken word reaches it. |
| **4. Edge Case / Twist (`twist` or `pause-guess`)** | ~15% | Stress-test the rule on the counterintuitive case. Optionally hold **3.0s** for `pause-guess` with a minimal ticking ring (or trigger a single canvas polarity flip on the twist) before revealing why the rule holds or breaks. |
| **5. Visual Callback & Resolution (`recap` / `outro`)** | ~15% | Pull camera back to the whole settled model (or flash compact visual callbacks of earlier states—never invent brand-new graphics), land the 1-sentence takeaway dead still, and resolve over a 1.5–2.0s hold/fade. |

When `courses/<topic>/profile.md` records a wrong mental model: render the learner's predicted state on the concrete input, animate the exact failure (collision, stale read, overflow), strike it cleanly, and transform directly into the true output.

**Silent mode (`--silent`):** Replace narration with bold 2–6 word editorial lines (max 8–10 EN words / 14–18 CJK chars), holding each readable line at least `0.5s + 0.3s * words` (or `0.5s + 0.14s * CJK chars`) and the final line `>= 2.5s`.

## 4. Three lean planning artifacts (Gate 1)

Author three concise files inside `<project>/` before writing any scene HTML:

1. **`facts.md` (Truth ledger):** Core 1-sentence mechanism, recorded misconception from `profile.md`, worked example input, and a verified table of every claim/number/transition (mark simplified values `illustrative`; unverified numbers stay out).
2. **`SPEC.md` (Numeric director brief):** Express every choice as numbers—never vague adjectives ("clean, modern, cinematic"):
   ```markdown
   # SPEC: <slug>
   - **GOAL:** <1 sentence: the exact causal insight a stranger can explain back>
   - **OUTPUT:** 1920x1080 (or 1080x1920), 30fps, voice-clock driven, language=<en|zh|bilingual>
   - **ARCHETYPE:** <obsidian-line | swiss-paper | luminous-math>
   - **MOTIF:** <the single recurring visual object/stage carried from Frame 0 to the final hold>
   - **LOOK:** ground=#..., ink=#..., muted=#..., hairline=#..., accent=#..., flipGround=#..., display="<font> 800 96px", label="<font> 600 32px", mono="<font> 500 28px"
   - **MOTION:** arrival=expo.out 0.42s, exit=power3.in 0.22s, overlap=39%, cameraMode=<one-stage-reframe | multi-scene>, motionBlur=<scenes or none>
   - **SOUND:** voice=<engine/voice>, sfx=<real CC0 Foley cues>, bgm=<none | cached-track (-15dB ducked)>, master=-14 LUFS / -1.5 dBTP
   - **BANNED:** <baseline banned list below + topic-specific cliches>
   - **SHOTS:**
     - `b01` [act=hook, layout=one-stage, treatment=misconception-strike, camera=hold]: ...
   ```
3. **`beats.json`:** Contains `archetype`, `termMap` (`term`, `worldObject`, `worldVerb`), `realityMap` (`realThing`, `visualForm`, `invariant`), and `beats[]` (`id`, `scene`, `act`, `layout`, `treatment`, `camera`, `spoken`, `tts_text?`, `onScreenTerms`, `sfx`, `pauseAfterSec?`).

## 5. `BANNED` by default (reject on sight)

Every film inherits this ban list—never let generated defaults sneak back in:

1. **SaaS card walls:** Rounded dark-navy cards (`#0B1020` / `#131B33`), three feature cards in a row, KPI grids, or split-box wrappers around diagrams.
2. **AI-slop editorial defaults:** Cream paper with serif display + italic accents + numbered `"01 / 02 / 03"` labels + small uppercase monospace kicker tags + pill badges.
3. **Decorative clutter:** Ambient particle clouds, neon blooms, fake lens flares, HUD corner brackets, floating icons in circles, or docked corner logos.
4. **Uniform `opacity: 0, y: 24 -> opacity: 1, y: 0` fade-and-slide-up** repeated across scenes.
5. **Idle filler motion:** Breathing, floating, or wobbling sine loops on diagrams, charts, or titles while waiting.
6. **Whole finished diagram dumped on Frame 1** with a pointer merely highlighting pieces.
7. **Visible `0` / `0%` counters** sitting idle before counting begins.
8. **Verbatim prose paragraphs on screen** repeating spoken narration word for word.
9. **Marketing hype words:** `unlock`, `seamless`, `supercharge`, `game-changer`, `revolutionize`, `effortless`.
