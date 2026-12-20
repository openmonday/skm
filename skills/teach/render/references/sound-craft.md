# Sound Craft, Voice Clock, and Mastering

Sound carries half the perceived quality of a teaching video. A silent animation feels like an incomplete draft; poorly timed or clipping audio destroys authority. Build sound deterministically on the voice clock.

## 1. Voice is the master clock (default narrated mode)

1. **Synthesize speech first, animate second.** Never write animation timestamps before generating and aligning voice clips (`scripts/tts_and_align.py`).
2. **Pronunciation script vs display text:** Keep two strings per beat when technical tokens appear:
   - `display` / `spoken`: clean caption text (`"O(log n)"`, `"HTTP 404"`, `"validDocIds"`, `"1839"`).
   - `tts_text` (optional override): phonetic/spoken spelling (`"O of log n"`, `"H T T P four oh four"`, `"valid doc I Ds"`, `"eighteen thirty nine"`).
3. **Local zero-cost TTS ladder** (handled automatically by `scripts/tts_and_align.py`):
   - **English:** Local **Kokoro-82M** (`kokoro-onnx` in `~/.cache/teach-render/venv`, fallback `hyperframes tts`, fallback `edge-tts`). Default voices: `af_heart` (warm clarity) or `am_michael` / `bm_george` (crisp STEM explainer).
   - **Chinese / Bilingual (ZH-EN):** Local **MLX Qwen3-TTS / Kokoro ZH** (`zf_xiaoxiao` / `zm_yunxi` / `zf_xiaobei`), with automatic **Edge-TTS** (`zh-CN-YunxiNeural` / `zh-CN-XiaoxiaoNeural`) fallback for ultra-crisp mixed Chinese+English technical pronunciation when local MLX weights are absent.
   - **Word timestamps + round-trip audit:** Every generated clip is aligned with **Faster-Whisper / Parakeet** (or native word boundaries) and verified by `scripts/heard_check.py` so dropped words or mispronounced acronyms are caught and fixed via `--saytest` BEFORE building scenes.
4. **Natural pacing & breaths:** Keep speaking speed at `0.98-1.08x` (never stretch speech outside `0.85-1.15x`). Insert `0.25-0.45s` silence after normal beats, `0.55s` across act turns, `3.0s` during the `pause-guess` countdown, and `2.0s` tail at the ending.

## 2. Causal Foley SFX table (bundled real-sounding variants)

Every SFX clip in `assets/audio/sfx/` has pre-measured transient onset timing in `assets/audio/sfx/manifest.json`. Place SFX strictly on visible physical causes and **rotate variants** so the same sound never repeats twice in a row:

| Category | Variants in `assets/audio/sfx/` | Use Strictly On | Timing Offset |
| --- | --- | --- | --- |
| `whoosh` | `whoosh_1..4.wav` | Scene transitions, zoom-throughs, large cards sweeping | Transient `+1 frame` (`+0.033s`) after move peak |
| `pop` | `pop_1..4.wav` | Diagram node, value pill, or counter landing | Transient `+1 frame` after landing |
| `click` | `click_1..3.wav` | Cursor click, switch toggle, packet lock-in | Transient `+1 frame` after contact |
| `keytick` | `keytick_1..3.wav` | Code typing, pointer stepping, short rapid ticks | On keystroke / step frame |
| `marker` | `marker_1..2.wav` | Highlighter sweep, Rough.js circle draw, strike-through | Start of stroke |
| `paper` | `paper_1..2.wav` | Postcard recap landing, collage card flip | Transient `+1 frame` after flip |
| `tick` | `tick_1..2.wav` | 3-second Pause-to-Guess countdown ticks (1 per sec) | Exact countdown beat |
| `sub_drop` | `sub_drop_1..2.wav` | Act 1 paradox reveal, major paradigm flip (max 1-2/film) | Transient `+1 frame` after impact |
| `riser` | `riser_1..2.wav` | Tension build leading into climax/payoff (max 1/film) | **Peak** lands exactly on reveal frame |
| `chime_resolve` | `chime_resolve_1..2.wav` | Correct mechanism verified, final closing insight | Transient `+1 frame` after payoff |
| `error_buzz` | `error_buzz_1..2.wav` | Misconception failure, collision, rejected prediction | Transient `+1 frame` after error state |

Rule: **Light arrives before sound.** Landing a sharp transient 1 frame (`33ms` at 30fps) *after* the visual hit feels natural; landing it even 1 frame early feels artificial. `scripts/audio_master.py` trims quiet lead-ins using each clip's measured `onsetSec` automatically.

## 3. Music arc and vocal ducking (`assets/audio/bgm/`)

Select one mood stem from `assets/audio/bgm/manifest.json` matching the visual archetype:
- `curious_minimal_110bpm.mp3` — `paper-and-ink-lab` / `3b1b-chalkboard` (clean inquisitive pulse)
- `tech_pulse_120bpm.mp3` — `kurzgesagt-physical` / `obsidian-spatial-3d` (energetic forward drive)
- `editorial_piano_96bpm.mp3` — `vox-editorial-collage` (warm documentary curiosity)
- `deep_space_88bpm.mp3` — `3b1b-chalkboard` / `obsidian-spatial-3d` (contemplative math/physics)
- `warm_resolve_100bpm.mp3` — general concept intuition & story-led explainers

**Dynamic mixing rules (automated by `scripts/audio_master.py`):**
1. **Sidechain vocal ducking:** Under spoken narration, BGM ducks by **14-16 dB** (roughly `0.14-0.18` relative gain) with smooth `60ms` attack and `320ms` release so music breathes gently up during pauses between sentences.
2. **Pause-to-Guess silence pocket:** During the 3s prediction countdown, drop BGM an extra 6 dB so the ticking clock commands full focus.
3. **Final resolve:** Fade BGM smoothly to silence over the last `1.8-2.2s` aligned with the visual fade-out.
4. **Broadcast / social loudness target:** Master the combined mix (`assets/audio/master.wav`) to **`-14.0 LUFS` integrated**, **`-1.5 dBTP` max true peak**, `LRA <= 9 LU` via FFmpeg two-pass `loudnorm`. Never clip.

## 4. Verification after render

Always run `hyperframes audio <final.mp4> --json` after rendering (and record in `REVIEW.md` that audio levels and transient alignments were measured programmatically, not auditioned by ear):
- Confirm audio stream is present (unless `--silent`).
- Confirm integrated loudness falls within `-16.0` to `-13.0 LUFS` and true peak `<= -1.0 dBTP`.
- Confirm SFX hits align within `<= 60ms` of target visual beat timestamps.
