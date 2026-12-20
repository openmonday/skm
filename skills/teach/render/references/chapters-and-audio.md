# Chapters, Narration and Audio

## `video.json` Schema

`video.json` is the single human-readable manifest in the project folder:

```json
{
  "title": "How TCP Flow Control Prevents Overflow",
  "dark": false,
  "aspect": "16:9",
  "fps": 60,
  "language": "auto",
  "motionBlur": false,
  "chapterBar": true,
  "bgm": "none",
  "libs": [],
  "chapters": [
    {
      "id": "c01",
      "title": "Why a Fast Sender Breaks a Slow Receiver",
      "file": "chapters/c01.html",
      "beats": [
        {
          "id": "b01",
          "spoken": "The server writes 100 megabytes per second, but the receiver only drains 10.",
          "pauseAfter": 0.4
        },
        {
          "id": "b02",
          "spoken": "Without backpressure, the kernel receive buffer fills and drops packets.",
          "pauseAfter": 0.8,
          "sfx": [{ "type": "impact", "at": "word:drops", "gainDb": -6 }]
        }
      ]
    },
    {
      "id": "c02",
      "title": "The Advertised Receive Window",
      "file": "chapters/c02.html",
      "beats": [
        {
          "id": "b01",
          "spoken": "Every ACK carries one crucial number: rwnd, the free bytes left in the buffer.",
          "tts_text": "Every ack carries one crucial number: R window, the free bytes left in the buffer.",
          "pauseAfter": 1.6
        }
      ]
    }
  ]
}
```

### Field Reference
- **Top-level:** `title`, `dark` (default `false`), `aspect` (`16:9` | `9:16`), `fps` (default `60`), `language` (`auto` | `en` | `zh` | `bilingual`), `voice` (optional), `speed` (`0.85`–`1.15`, default `1.02`), `silent` (boolean), `motionBlur` (boolean), `chapterBar` (boolean, defaults on when `chapters.length >= 2`), `bgm` (`none` or cached/local track), `libs` (`katex`, `rough`, `d3`, `three`), `themeOverrides` (optional CSS palette token overrides).
- **Chapter:** `id` (`c01`, `c02`, ...), `title` (shown in MP4 chapters, `chapters.txt`, and the top segmented bar), `file` (`chapters/c01.html`), `beats`.
- **Beat:** `id` (`b01`, `b02`, ...), `spoken` (caption + narration), optional `tts_text` (pronunciation override while keeping clean code/acronyms in captions), optional `display` (for silent mode), optional `pauseAfter` (seconds; defaults to `0.34s` mid-chapter, `0.65s` at non-final chapter end, `1.6s` at final beat), optional `suppressCaption` (`true` hides burned-in caption only, keeps SRT), optional `sfx`.

## Chapter boundaries

Name each chapter for the question a viewer would seek to. End it when the trace proves the answer. Start the next chapter from the consequence, carrying forward only the state needed to explain it. Split a beat if the listener must follow competing changes. Extend `pauseAfter` until the result can be read before the next claim.

Multi-chapter builds embed MP4 markers and write `<slug>-chapters.txt`. Set `chapterBar` to `false` to hide the segmented rail.

## Narration & Voice Clock

Write for one listener: short, causal clauses. Say what cannot be seen — **never** narrate colors, boxes, or cursor choreography ("now the red box moves right"). Put the stressed word near the visual change.

- **TTS engines:** Auto mode uses local offline **Kokoro-82M** for English (`af_heart`) and pure Mandarin (`zf_xiaoxiao`), and online **Edge-TTS** (`zh-CN-YunxiNeural` / `en-US-AndrewNeural`) for mixed ZH+EN code-switching or when local Kokoro is absent. Pass `--offline` to forbid network TTS.
- **Fast timing:** Edge-TTS supplies native `WordBoundary` timestamps directly (no slow Whisper pass needed). Pass `--audit` for an unprompted Whisper transcript check.
- **Beat-level caching:** Editing one beat only re-synthesizes that beat's WAV.

Inside `chapters/cXX.html`, bind to the chapter clock:

```js
const clock = window.__CLOCK__.forScene("c01");
```

| Call | Meaning |
| --- | --- |
| `clock.T("b02", offset)` | Beat start + optional seconds offset |
| `clock.S("b02", offset)` | End of speech (before `pauseAfter`) + offset |
| `clock.E("b02", offset)` | Beat end (including `pauseAfter`) + offset |
| `clock.P("b02", 0.5)` | Fractional position (`0..1`) within beat |
| `clock.D("b02")` | Beat total duration in seconds |
| `clock.B("b02", "phrase", leadFrames)` | Exact start time of matching word/phrase (supports CJK multi-char spans), leading by 1 frame by default (`0` for exact contact) |

Prefer direct string literals (`clock.T("b02")`, `clock.B("b02", "overflow")`) so `render.mjs build` catches typos before rendering.

## Contact Foley and Mastering

Keep sound quiet and purposeful: clear voice first, sparse real-recorded CC0 Foley on physical commits (`click`, `keytick`, `pop`, `marker`, `whoosh`, `impact`, `riser`, `error_buzz`, `chime_resolve`, `tick` — see [LICENSES.md](../assets/audio/sfx/LICENSES.md)).

```json
{ "sfx": [{ "type": "click", "at": "word:commits", "offsetSec": 0.15, "gainDb": -6 }] }
```

`at` accepts `start`, `speechEnd`, `end`, a numeric offset, or `word:<phrase>`. Each chapter is mastered to `-14 LUFS` / `-1.5 dBTP` via two-pass FFmpeg `loudnorm` so volume stays uniform across all chapters. Music defaults to `none`; optional cached BGM tracks (`calm_ambient`, `clean_minimal`, `tension_pulse`) duck automatically under speech.
