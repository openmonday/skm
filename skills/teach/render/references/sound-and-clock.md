# Sound Craft, Voice-as-Clock, and Real CC0 Foley

In a minimalist film, negative space puts audio under a microscope. Clean, well-paced voiceover paired with crisp, real-recorded physical Foley feels studio-grade; synthesized oscillator beeps or mistimed hits break authority immediately.

## 1. Voice is the master clock (default narrated mode)

1. **Synthesize and align speech before animating.** Never author animation timestamps ahead of `scripts/tts_and_align.py`.
2. **Display vs pronunciation (`tts_text`):** Keep clean caption text in `spoken` (`"O(log n)"`, `"HTTP 404"`, `"validDocIds"`) and add `tts_text` only when the voice needs phonetic guidance (`"O of log n"`, `"H T T P four oh four"`, `"valid doc I Ds"`).
3. **Zero-cost bilingual TTS ladder (`scripts/tts_and_align.py`):**
   - **English:** Local offline **Kokoro-82M** (`af_heart` warm clarity; `am_michael` / `bm_george` crisp STEM explainer; fallback `edge-tts`).
   - **Chinese / Bilingual (ZH-EN):** Local offline **Kokoro ZH** (`zf_xiaoxiao` / `zm_yunxi`) for pure Chinese, with automatic **Edge-TTS** (`zh-CN-YunxiNeural` / `zh-CN-XiaoxiaoNeural`) for clean mixed ZH+EN code-switching and native `WordBoundary` timing.
   - **Alignment & Gate 2 (`scripts/heard_check.py`):** Faster-Whisper aligns word timestamps (with 200ms padding for opening CJK tokens) and runs round-trip intelligibility verification. Fix mispronounced acronyms via `--saytest` -> `tts_text` before writing scenes.
4. **Natural pacing & breath pauses:** Keep speech speed in `0.98–1.08x` (never stretch outside `0.85–1.15x`). Insert `0.25–0.45s` breath pauses between beats, `0.55s` at major conceptual turns, `3.0s` when using `pause-guess`, and `1.8–2.0s` resolving tail at the end.

## 2. Real Recorded CC0 Foley SFX (never synthesize beeps)

Every bundled clip in `<skill-dir>/assets/audio/sfx/` is a **real recorded CC0 1.0 (Public Domain)** sound effect (Freesound / Kenney; full attribution in `assets/audio/sfx/LICENSES.md`) with pre-measured `onsetSec` / `peakSec` in `manifest.json`. Never generate oscillator/sine beeps in code.

`scripts/audio_master.py` reads directly from `<skill-dir>/assets/audio/sfx/` (no need to duplicate SFX files into each project), automatically rotates takes so no identical clip repeats back-to-back, and places transients **`+1 frame` (`+0.033s`) after visual impact** (light arrives before sound; `riser` aligns its **peak** directly onto the reveal frame):

| Category (`sfx[].type`) | Use Strictly On (Causal Hits Only) | Alignment |
| --- | --- | --- |
| `whoosh` *(alias `transition`)* | Camera push/pull/whip, full-canvas polarity flip, morph sweep | `+1 frame` after peak move |
| `pop` | Clean geometric node, dot, or data point landing | `+1 frame` after landing |
| `click` | Physical contact, lock-on, pointer snap, switch state change | `+1 frame` after contact |
| `keytick` | Rapid stepping, code/register updates, dot-grid stagger start | On step frame |
| `marker` *(aliases `swipe`, `paper`)* | Razor strike-through, hairline wipe, highlight sweep | Start of stroke |
| `tick` | Optional 3-second `pause-guess` countdown ticks (auto-added at 1Hz) | Exact countdown beat |
| `impact` *(alias `sub_drop`)* | Cold-open paradox hit, paradigm twist, axis-rescale climax (max 1–2/film) | `+1 frame` after impact |
| `riser` | Tension build into the central reveal (max 1/film) | **Peak** on reveal frame |
| `chime_resolve` *(aliases `ding`, `resolve`)* | Verified invariant click, final resolution insight | `+1 frame` after payoff |
| `error_buzz` *(aliases `error`, `glitch`)* | Misconception collision, failed assertion, rejected state | `+1 frame` after failure |

Restraint is minimalist craft: use **1 crisp sound per meaningful physical event**, never stack multiple SFX on one beat.

## 3. Music Policy & Dynamic Mastering (`scripts/audio_master.py`)

For minimalist teaching videos, **Voice + Real CC0 Foley** works cleanly on its own (`--bgm none`) or paired with an understated ambient/minimalist music bed:

- **Music sources (never commit non-CC0 tracks to the skill repo):**
  - User-supplied local track: `--bgm /path/to/track.mp3`
  - Optional local cache (`~/.cache/teach-render/bgm/`): `setup_env.sh` caches curated minimalist tracks (Mixkit Stock Music Free License—allowed for YouTube, social, education; never redistributed in skill bundles):
    - `calm_ambient` (Mixkit #419 — quiet ambient bed for `obsidian-line` / `luminous-math`)
    - `clean_minimal` (Mixkit #634 — crisp understated bed for `swiss-paper`)
    - `tension_pulse` (Mixkit #723 — subtle focused pulse for high-tension paradox explainers)
  - If no track is cached or `--bgm none` is set, `audio_master.py` mixes crisp Voice + Real CC0 Foley cleanly without error.
- **Automated mastering rules:**
  1. **Sidechain vocal ducking:** BGM ducks ~15 dB under narration (`60ms` attack, `320ms` release) so music breathes gently in pauses.
  2. **Pause-to-Guess silence pocket:** Extra `-6 dB` drop during any 3s prediction countdown.
  3. **Resolving fade:** Smooth `2.0s` outro fade aligned with visual hold.
  4. **Broadcast loudness:** FFmpeg two-pass `loudnorm` to **`-14.0 LUFS` integrated**, **`-1.5 dBTP` max true peak**, `LRA <= 8 LU` -> `<project>/assets/audio/master.wav`.

## 4. Post-render audio measurement

Always measure the **exported MP4** (never only intermediate WAV) with `hyperframes audio <final.mp4> --json` (unless `--silent`):
- Integrated loudness in `-16.0` to `-13.0 LUFS`, true peak `<= -1.0 dBTP`.
- Record explicitly in `REVIEW.md` that audio levels and timings were measured programmatically rather than auditioned by ear.
