# Voice, captions and contact

## Rhythm

- **Hook inside 3s.** Frame 0 already shows the evidence; the first clause poses the question over it. No greeting, title card or agenda.
- **One operation per clause.** Every visible change is motivated by speech within about a frame. Budget roughly 2-6s per beat at the measured voice clock, and cut any line that changes neither the prediction nor the explanation.
- **Fast where it is deterministic, slow at the irreversible step.** Routine steps can be brisk; slow the one action the viewer cannot redo in their head, and let the narration stop across the pause that follows.
- **Pause after the reveal, not before it.** Use `pauseAfterSec` for reading holds; leave about 2s on the closing inference. Tension belongs before the answer. For a real bet, use `pause-guess` with `pauseAfterSec: 3` — a pause is a question, not a countdown.
- **Silence is part of the mix.** Speech plus sparse contact Foley is the default. Music only when it earns its place.

## Voice

Write for one listener: short clauses with a concrete subject, a verb and a consequence. Put the stressed word near the visible action. Say what cannot be seen — never colors, never a recital of on-screen text, never a play-by-play of the cursor. Rewrite a crowded sentence instead of speeding it up.

- `tts_and_align.py` reads `spoken` for captions and optional `tts_text` for pronunciation. Keep identifiers legible in `spoken`; put what the speaker should say in `tts_text` (e.g. `HTTP 404` vs `H T T P four oh four`), preserving signs and units. Do not split code identifiers visually to fix audio.
- Pin `language` to `en`, `zh` or `bilingual` when automatic detection is ambiguous. `bilingual` means mixed Chinese and English speech, **not translation**; the SRT carries the supplied display language only.
- Auto mode uses local Kokoro for English (`af_heart`) and Chinese (`zf_xiaoxiao`); mixed language or a missing local model falls back to online Edge-TTS (`zh-CN-YunxiNeural` for Chinese/mixed). Pick a voice with `--provider kokoro|edge --voice NAME`. `--offline` forbids network speech and makes a missing local model an error. If Edge fails, retry or regenerate the whole voice with one local speaker; never splice unlike voices. Edge-TTS sends text to a network service, so use `--offline` for private material.
- Local Mandarin uses Kokoro with Misaki tone-aware phonemes (and separately phonemized embedded English). If an existing cache lacks the frontend: `uv pip install --python "$PY" 'misaki[zh]==0.9.4' opencc-python-reimplemented==0.1.7`. Check a difficult sentence early and audit homophones and numbers.
- Default rate is 1.02; try 0.98-1.08, with 0.25-0.45s between actions and longer at a change of idea. Read the measured `speechEnd`, not the word count. `--silent` uses estimated reading time and skips synthesis and ASR.

## Evidence and synchronization

`cues.json` is global seconds. Native Edge `WordBoundary` timings are preferred; otherwise local Faster-Whisper estimates words. The recognition pass decodes each padded beat **without the script as a prompt**; a missing model or empty recognition is not evidence of success. Refresh old cues with `tts_and_align.py` (it caches by text, settings, schema and WAV contents; `--no-cache` forces a rebuild).

`heard_check.py --json` compares `ttsText` with the independent transcript as token-sequence similarity (default 0.78, `--min-recall`). OpenCC normalizes script for comparison only. Read the numbers, negations, operators and onset lag even when the ratio passes; a failure may be recognition rather than pronunciation. Compare actual audio where you can, never paste expected words into the transcript or lower the threshold. For local Kokoro: `heard_check.py --saytest "<term>" --candidates "<one>,<two>" --lang en`. Rerun the clock, timing, audio and reviews whenever speech changes.

## Captions

Favor complete clauses and real word ends. Keep a prediction and its answer in separate beats; never reveal the answer in subtitles while the viewer is still deciding. Width is an estimate, not a guarantee — check rendered lines at 360px, and shorten or repartition anything that wraps or flashes. Use `--aspect 9:16` or a matching scaffold for portrait. `suppressCaption` hides burned-in text only, not the exported SRT. Never call a mixed-language script a translated track.

## Foley and mastering

Lead with clear speech, then restrained tactile cues that give state changes physical weight — machined switch clicks rather than noisy effects. Place cues only after the visual timing is confirmed, never by beat count. The [bundled CC0 clips](../assets/audio/sfx/LICENSES.md) rotate through takes.

```json
{"sfx":[{"type":"click", "at":"word:commit", "offsetSec":0.45, "gainDb":-6}]}
```

`at` may be `start`, `speechEnd`, `end`, a numeric offset from beat start, or a unique `word:phrase`. Anchor to **contact**, not departure; the audio anchor uses word time while the visual clock defaults to a one-frame lead, so use `clock.B("b02", "commit", 0)` for an equal base. The mixer places the transient one frame later, or aligns a `riser` peak to the reveal. Use `click`/`keytick` for commits, `pop`/`marker` for a meaningful appearance, and `whoosh`, `impact`, `riser`, `error_buzz` or `chime_resolve` only when the action warrants it. Check `sfxPlaced` against the intended count.

Music defaults to none. If it adds something, use a licensed local file or a cached track (`--bgm calm_ambient`, `clean_minimal` or `tension_pulse`; optional Mixkit downloads, not distributed with this skill). `audio_master.py --wire-html` writes `assets/audio/master.wav` at -14 LUFS integrated and -1.5 dBTP. Measure **the delivered MP4**, not just the WAV: `hyperframes audio <file.mp4> --json`; expect -16 to -13 LUFS, true peak <= -1.0 dBTP, no clipping. Sidechain attenuation varies with speech level — report measurements, not assumptions.
