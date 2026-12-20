#!/usr/bin/env python3
"""Kokoro or Edge speech synthesis, unprompted ASR and estimated word timing.

Default local stack:
- English: local offline Kokoro-82M (kokoro-onnx)
- Pure Chinese: local offline Kokoro-82M with Misaki Mandarin phonemes or Edge-TTS for mixed ZH+EN code-switching
- Edge-TTS captures native WordBoundary events (estimated CJK phrase timing) with timeout & retries
- Alignment & audit: local offline Faster-Whisper small via padded 16kHz PCM pipe
- Beat-level content-hash cache: checks synthesis settings and WAV contents
- Silent mode (--silent): computes reading-pace durations & synthetic word windows

Outputs inside <project>:
- assets/audio/beats/<beat-id>.wav (narrated mode)
- assets/audio/beats/.tts_cache.json (content-hashed beat cache)
- assets/audio/voice_full.wav (concatenated voice track at 44.1kHz mono)
- cues.json (authoritative beat + word timestamps in global film time)
- captions.srt (exact SRT exported from cues.json; copied to --srt-out if provided)
"""

from __future__ import annotations

import argparse
import asyncio
import difflib
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import soundfile as sf

CACHE_DIR = Path(os.environ.get("RENDER_CACHE") or os.environ.get("TEACH_RENDER_CACHE") or str(Path.home() / ".cache" / "render"))
KOKORO_MODEL = CACHE_DIR / "models" / "kokoro" / "kokoro-v1.0.onnx"
KOKORO_VOICES = CACHE_DIR / "models" / "kokoro" / "voices-v1.0.bin"
WHISPER_DIR = CACHE_DIR / "models" / "whisper" / "small"
OUT_SR = 44100
CACHE_SCHEMA_VERSION = 4
CJK_RE = re.compile(r"[\u4e00-\u9fff]")
LATIN_RE = re.compile(r"[A-Za-z]{2,}")


def detect_lang(text: str, explicit: str = "auto") -> str:
    if explicit in ("en", "zh", "bilingual"):
        return explicit
    cjk = len(CJK_RE.findall(text))
    latin = len(LATIN_RE.findall(text))
    if cjk >= 3 and latin >= 1:
        return "bilingual"
    if cjk >= 3:
        return "zh"
    return "en"


def load_pcm_16k(path: Path) -> np.ndarray:
    raw = subprocess.check_output(
        [
            "ffmpeg", "-v", "error", "-i", str(path),
            "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", "16000", "-",
        ]
    )
    return np.frombuffer(raw, dtype=np.float32)


def resample_and_trim_wav(src: Path, dst: Path) -> tuple[float, float]:
    """Convert audio clip to 44.1kHz mono WAV and trim dead head/tail silence while keeping 35ms cushion.

    Returns (trimmed_duration_sec, head_trimmed_sec).
    """
    raw = subprocess.check_output(
        [
            "ffmpeg", "-v", "error", "-i", str(src),
            "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", str(OUT_SR), "-",
        ]
    )
    samples = np.frombuffer(raw, dtype=np.float32).copy()
    head_trimmed_sec = 0.0
    if samples.size == 0:
        samples = np.zeros(int(OUT_SR * 0.5), dtype=np.float32)
    else:
        abs_s = np.abs(samples)
        peak = float(np.max(abs_s))
        thresh = max(0.008, peak * 0.025)
        active = np.where(abs_s > thresh)[0]
        if active.size > 0:
            pad = int(OUT_SR * 0.035)
            i0 = max(0, int(active[0]) - pad)
            i1 = min(samples.size, int(active[-1]) + pad)
            head_trimmed_sec = i0 / OUT_SR
            samples = samples[i0:i1]
        # Peak normalize speech beat gently to -2 dBFS so beat volumes match
        peak = float(np.max(np.abs(samples)))
        if peak > 1e-4:
            samples = samples * (0.79 / peak)

    dst.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(dst), samples, OUT_SR, subtype="PCM_16")
    return round(samples.size / OUT_SR, 4), round(head_trimmed_sec, 4)


def mandarin_phonemes(kokoro_inst, text: str) -> str:
    # Kokoro v1.0 needs the tone symbols from Misaki, not generic eSpeak Mandarin.
    # Its legacy Chinese frontend passes Latin letters through as if they were IPA.
    try:
        from misaki.zh import ZHG2P
    except ImportError as exc:
        raise RuntimeError("Missing Mandarin frontend misaki[zh]; run setup_env.sh first.") from exc
    zh = ZHG2P()
    parts = re.split(r"([A-Za-z]+(?:[ '’-][A-Za-z]+)*)", text)
    return " ".join(
        kokoro_inst.tokenizer.phonemize(part, lang="en-us") if i % 2 else zh(part)[0]
        for i, part in enumerate(parts) if part.strip()
    )


def synth_kokoro(kokoro_inst, text: str, voice: str, lang_code: str, speed: float, out_wav: Path) -> tuple[float, float]:
    if lang_code == "cmn":
        phonemes = mandarin_phonemes(kokoro_inst, text)
        samples, sr = kokoro_inst.create(phonemes, voice=voice, speed=speed, is_phonemes=True)
    else:
        samples, sr = kokoro_inst.create(text, voice=voice, speed=speed, lang=lang_code)
    tmp = out_wav.with_suffix(".raw.wav")
    sf.write(str(tmp), samples, sr, subtype="PCM_16")
    try:
        return resample_and_trim_wav(tmp, out_wav)
    finally:
        tmp.unlink(missing_ok=True)


def synth_edge(
    text: str,
    voice: str,
    rate_pct: int,
    out_wav: Path,
    timeout_sec: float = 30.0,
    retries: int = 3,
) -> tuple[float, list[dict]]:
    """Synthesize speech via Edge-TTS with timeout, retries, and native WordBoundary extraction.

    Returns (duration_sec, relative_words_list).
    """
    import edge_tts

    tmp_mp3 = out_wav.with_suffix(".edge.mp3")
    rate_str = f"{rate_pct:+d}%"

    async def _run_once() -> list[dict]:
        comm = edge_tts.Communicate(text, voice=voice, rate=rate_str, boundary="WordBoundary")
        boundaries: list[dict] = []
        with tmp_mp3.open("wb") as fh:
            async for chunk in comm.stream():
                ctype = chunk.get("type")
                if ctype == "audio":
                    fh.write(chunk["data"])
                elif ctype == "WordBoundary":
                    w_txt = str(chunk.get("text") or "").strip()
                    if w_txt:
                        off = float(chunk.get("offset", 0)) / 1e7
                        dur = float(chunk.get("duration", 0)) / 1e7
                        boundaries.append({"word": w_txt, "startOffset": off, "endOffset": off + dur})
        return boundaries

    last_err: Exception | None = None
    raw_boundaries: list[dict] = []
    for attempt in range(max(1, retries)):
        try:
            raw_boundaries = asyncio.run(asyncio.wait_for(_run_once(), timeout=timeout_sec))
            if tmp_mp3.exists() and tmp_mp3.stat().st_size > 200:
                last_err = None
                break
            raise RuntimeError("Edge-TTS returned empty audio stream")
        except Exception as exc:
            last_err = exc
            tmp_mp3.unlink(missing_ok=True)
            if attempt + 1 < max(1, retries):
                time.sleep(min(4.0, 1.0 * (attempt + 1)))

    if last_err is not None:
        raise last_err

    try:
        speech_dur, head_trim = resample_and_trim_wav(tmp_mp3, out_wav)
    finally:
        tmp_mp3.unlink(missing_ok=True)

    rel_words: list[dict] = []
    for wb in raw_boundaries:
        s = max(0.0, round(wb["startOffset"] - head_trim, 3))
        e = max(s, min(speech_dur, round(wb["endOffset"] - head_trim, 3)))
        rel_words.append({"word": wb["word"], "startOffset": s, "endOffset": e})
    return speech_dur, rel_words


def align_with_whisper(whisper_inst, out_wav: Path, lang: str, speech_dur: float) -> tuple[str, list[dict]]:
    """Decode padded speech independently of the script and previous segments."""
    pcm = load_pcm_16k(out_wav)
    pad_sec = 0.20
    pad = np.zeros(int(16000 * pad_sec), dtype=np.float32)
    padded = np.concatenate([pad, pcm, pad])
    segs, _ = whisper_inst.transcribe(
        padded,
        language=lang,
        condition_on_previous_text=False,
        word_timestamps=True,
    )
    t_parts: list[str] = []
    rel_words: list[dict] = []
    for s in segs:
        txt = s.text.strip()
        if txt:
            t_parts.append(txt)
        for w in s.words or []:
            wt = w.word.strip()
            if not wt:
                continue
            ws = max(0.0, min(speech_dur, round(float(w.start) - pad_sec, 3)))
            we = max(ws, min(speech_dur, round(float(w.end) - pad_sec, 3)))
            rel_words.append({"word": wt, "startOffset": ws, "endOffset": we})

    transcript = " ".join(t_parts).strip()
    return transcript, rel_words


def beat_cache_key(
    tts_text: str,
    spoken: str,
    provider: str,
    voice: str,
    speed: float,
    b_lang: str,
) -> str:
    payload = json.dumps(
        {
            "v": CACHE_SCHEMA_VERSION,
            "tts_text": tts_text,
            "spoken": spoken,
            "provider": provider,
            "voice": voice,
            "speed": round(speed, 4),
            "lang": b_lang,
        },
        ensure_ascii=False,
        sort_keys=True,
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:20]


def format_srt_time(sec: float) -> str:
    ms = max(0, int(round(sec * 1000)))
    hh = ms // 3600000
    mm = (ms % 3600000) // 60000
    ss = (ms % 60000) // 1000
    rem = ms % 1000
    return f"{hh:02d}:{mm:02d}:{ss:02d},{rem:03d}"


def caption_width(text: str) -> float:
    """Conservative em estimate for Inter / Noto Sans SC, not font measurement."""
    def advance(c):
        if not c.isascii() or c in "MW@%":
            return 1.0
        if c in " iljft.,:;'!|":
            return 0.36
        return 0.78 if c.isupper() or c in "mw" else 0.65

    return sum(map(advance, text))


def caption_anchors(text: str, words: list[dict], start: float, end: float) -> dict[int, float]:
    """Map normalized display offsets to actual word ends, including MVP ↔ M V P."""
    display = "".join(c.lower() for c in text if c.isalnum())
    heard = []
    times = {}
    for word in words:
        token = [c.lower() for c in word["word"] if c.isalnum()]
        if token:
            heard.extend(token)
            times[len(heard)] = round(word["end"], 3)

    anchors = {0: start}
    matcher = difflib.SequenceMatcher(None, display, "".join(heard), autojunk=False)
    last_time = start
    for i, j, size in matcher.get_matching_blocks():
        for k in range(1, size + 1):
            t = times.get(j + k)
            if t is not None and last_time < t < end:
                last_time = t
                anchors[i + k] = t
    anchors[len(display)] = end
    return anchors


def split_caption_chunks(text: str, start: float, end: float, words: list[dict], *, aspect: str | None = None) -> list[dict]:
    """Fit one line per cue; prefer complete clauses, real word ends and ≥1s holds."""
    clean = " ".join(text.split())
    start, end = round(start, 3), round(end, 3)
    if not clean:
        return []
    if start >= end:
        raise ValueError(f"No positive caption window: {clean}")
    limit = 21 if aspect == "9:16" else 27  # leave room for padding and font variance
    # A new sentence can reveal the answer. Split it at the spoken boundary
    # even if the entire beat would technically fit on a single line.
    if caption_width(clean) <= limit and not re.search(r"[。！？]\s*\S|[.!?]\s+\S", clean):
        return [{"start": start, "end": end, "text": clean}]

    # Keep Latin identifiers, contractions, decimal numbers and closing punctuation intact.
    tokens = list(re.finditer(r"[\u4e00-\u9fff]|[A-Za-z0-9_]+(?:[.’'/-][A-Za-z0-9_]+)*", clean))
    anchors = caption_anchors(clean, words, start, end)
    positions = [0]
    times = [start]
    penalties = [0]
    sentence_ends = [0]
    offset = 0
    for token in tokens[1:]:
        pos = token.start()
        while pos and clean[pos - 1] in "（(“‘《【":
            pos -= 1
        prefix = clean[positions[-1]:pos].rstrip()
        offset += sum(c.isalnum() for c in prefix)
        # Interpolate only inside a gap between known anchors. Penalize such
        # breaks heavily so they are used only if real words cannot fit.
        t = anchors.get(offset)
        penalty = 0 if re.search(r"[,.;:!?，。；：！？、][”’）】]*$", prefix) else 4
        sentence = bool(re.search(r"[.!?。！？][”’）】]*$", prefix))
        if t is None:
            left = max(i for i in anchors if i < offset)
            right = min(i for i in anchors if i > offset)
            t = round(anchors[left] + (anchors[right] - anchors[left]) * (offset - left) / (right - left), 3)
            penalty += 8 if sentence else 100
        sentence_ends.append(sentence_ends[-1] + int(sentence))
        positions.append(pos)
        times.append(t)
        penalties.append(penalty)
    positions.append(len(clean))
    times.append(end)
    penalties.append(0)

    # Shortest path over legal breaks: avoid stranding a brief final fragment
    # rather than greedily filling the first line and snapping its estimated end.
    costs = [0.0] + [float("inf")] * (len(positions) - 1)
    previous = [None] * len(positions)
    for j in range(1, len(positions)):
        for i in range(j - 1, -1, -1):
            width = caption_width(clean[positions[i]:positions[j]].strip())
            if width > limit:
                break
            duration = times[j] - times[i]
            if duration <= 0:
                continue
            crossed = sentence_ends[j - 1] - sentence_ends[i]
            cost = (costs[i] + penalties[j] + 1 + 12 * crossed + (1 - width / limit) ** 2
                    + 12 * max(0, 1 - duration) ** 2)
            if cost < costs[j]:
                costs[j], previous[j] = cost, i

    chunks = []
    j = len(positions) - 1
    while j:
        i = previous[j]
        if i is None:
            raise ValueError(f"Cannot fit caption; shorten the beat or long identifier: {clean}")
        chunks.append({"start": times[i], "end": times[j], "text": clean[positions[i]:positions[j]].strip()})
        j = i
    return chunks[::-1]


def write_srt(path: Path, captions: list[dict]) -> None:
    lines = []
    for idx, cap in enumerate(captions, 1):
        lines.append(str(idx))
        lines.append(f"{format_srt_time(cap['start'])} --> {format_srt_time(cap['end'])}")
        lines.append(cap["text"])
        lines.append("")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines), encoding="utf-8")


def default_pause_after(beat: dict, next_beat: dict | None) -> float:
    if beat.get("pauseAfterSec") is not None:
        return float(beat["pauseAfterSec"])
    treatment = str(beat.get("treatment", "")).lower()
    act = str(beat.get("act", "")).lower()
    if treatment == "pause-guess" or act == "pause-guess":
        return 3.0
    if next_beat is None:
        return 2.0
    if beat.get("scene") != next_beat.get("scene") or beat.get("act") != next_beat.get("act"):
        return 0.52
    return 0.32


def resolve_provider_and_voice(
    args_provider: str,
    args_offline: bool,
    args_voice: str,
    data_voice: str,
    b_lang: str,
    has_kokoro: bool,
) -> tuple[str, str]:
    if args_offline and args_provider == "edge":
        raise ValueError("--offline cannot use --provider edge")
    if (args_offline or args_provider == "kokoro") and not has_kokoro:
        raise ValueError("Local Kokoro model/voices missing; run setup_env.sh first")
    provider = args_provider
    if provider == "auto":
        if args_offline:
            provider = "kokoro"
        elif b_lang == "bilingual":
            provider = "edge"
        else:
            provider = "kokoro" if has_kokoro else "edge"

    if provider == "kokoro" and has_kokoro:
        if b_lang in ("zh", "bilingual"):
            v = args_voice or data_voice or "zf_xiaoxiao"
            if not v.startswith(("zf_", "zm_")):
                v = "zf_xiaoxiao"
            return "kokoro", v
        v = args_voice or data_voice or "af_heart"
        return "kokoro", v

    if b_lang in ("zh", "bilingual"):
        v = args_voice if args_voice.endswith("Neural") else (data_voice if data_voice.endswith("Neural") else "zh-CN-YunxiNeural")
    else:
        v = args_voice if args_voice.endswith("Neural") else (data_voice if data_voice.endswith("Neural") else "en-US-AndrewNeural")
    return "edge", v


def main() -> int:
    parser = argparse.ArgumentParser(description="Synthesize bilingual voiceover and align word timestamps.")
    parser.add_argument("project", help="HyperFrames project directory containing beats.json")
    parser.add_argument("--provider", choices=["auto", "kokoro", "edge"], default="auto")
    parser.add_argument("--lang", choices=["auto", "en", "zh", "bilingual"], default="auto")
    parser.add_argument("--voice", default="", help="Override voice id (e.g. af_heart, zf_xiaoxiao, zh-CN-YunxiNeural)")
    parser.add_argument("--speed", type=float, default=1.02, help="Speech speed multiplier (0.85-1.15)")
    parser.add_argument("--timeout", type=float, default=30.0, help="Per-beat network TTS timeout in seconds (default 30)")
    parser.add_argument("--retries", type=int, default=3, help="Retry attempts for network TTS (default 3)")
    parser.add_argument("--no-cache", action="store_true", help="Ignore cached beat WAVs/timings and re-synthesize all beats")
    parser.add_argument("--silent", action="store_true", help="Compute reading-pace timing without synthesizing speech")
    parser.add_argument("--offline", action="store_true", help="Never use network TTS (force local kokoro-onnx)")
    parser.add_argument("--aspect", choices=["16:9", "9:16"], help="Caption band (default: beats.json aspect or scaffold orientation)")
    parser.add_argument("--srt-out", default="", help="Optional additional path to copy captions.srt")
    args = parser.parse_args()
    if not 0.85 <= args.speed <= 1.15:
        parser.error("Use --speed between 0.85 and 1.15; edit long lines instead of racing.")

    proj = Path(args.project).resolve()
    beats_path = proj / "beats.json"
    data = json.loads(beats_path.read_text(encoding="utf-8"))
    beats = data.get("beats", [])
    silent = args.silent or bool(data.get("silent", False))
    fps = int(data.get("fps", 30))

    full_text = " ".join(str(b.get("spoken", "") or b.get("display", "")) for b in beats)
    lang = detect_lang(full_text, args.lang if args.lang != "auto" else str(data.get("language", "auto")))
    has_kokoro = KOKORO_MODEL.exists() and KOKORO_VOICES.exists()
    data_voice = str(data.get("voice", "") or "")

    aspect = args.aspect or data.get("aspect")
    shell = proj / "index.html"
    if not aspect and shell.exists() and 'data-width="1080"' in shell.read_text(encoding="utf-8"):
        aspect = "9:16"
    if not silent:
        if not all((WHISPER_DIR / f).is_file() for f in ("model.bin", "tokenizer.json")):
            parser.error("Missing local Whisper model/tokenizer; run setup_env.sh before synthesis.")
        try:
            provider, voice = resolve_provider_and_voice(
                args.provider, args.offline, args.voice, data_voice, lang, has_kokoro
            )
        except ValueError as exc:
            parser.error(str(exc))
        if args.offline:
            os.environ["HF_HUB_OFFLINE"] = "1"

    beats_audio_dir = proj / "assets" / "audio" / "beats"
    beats_audio_dir.mkdir(parents=True, exist_ok=True)
    cache_path = beats_audio_dir / ".tts_cache.json"
    beat_cache: dict[str, dict] = {}
    if not args.no_cache and cache_path.exists():
        try:
            beat_cache = json.loads(cache_path.read_text(encoding="utf-8"))
        except Exception:
            beat_cache = {}

    kokoro_inst = None
    whisper_inst = None

    def get_kokoro():
        nonlocal kokoro_inst
        if kokoro_inst is None and has_kokoro:
            from kokoro_onnx import Kokoro

            kokoro_inst = Kokoro(str(KOKORO_MODEL), str(KOKORO_VOICES))
        return kokoro_inst

    def get_whisper():
        nonlocal whisper_inst
        if whisper_inst is None:
            from faster_whisper import WhisperModel

            whisper_inst = WhisperModel(str(WHISPER_DIR), device="cpu", compute_type="int8", local_files_only=True)
        return whisper_inst

    cues_beats = []
    all_captions = []
    voice_segments: list[np.ndarray] = []
    cursor = float(data.get("leadInSec", 0.25))
    if not silent and cursor > 0:
        voice_segments.append(np.zeros(int(round(cursor * OUT_SR)), dtype=np.float32))

    cache_hits = 0
    synthesized = 0

    for idx, b in enumerate(beats):
        bid = str(b["id"])
        spoken = str(b.get("spoken", "") or b.get("display", "")).strip()
        tts_text = str(b.get("tts_text") or spoken).strip()
        next_b = beats[idx + 1] if idx + 1 < len(beats) else None
        pause_after = default_pause_after(b, next_b)
        b_lang = detect_lang(tts_text, lang)

        if silent:
            cjk = len(CJK_RE.findall(spoken))
            en_w = len([w for w in CJK_RE.sub(" ", spoken).split() if w])
            speech_dur = round(max(2.0, 0.5 + en_w * 0.32 + cjk * 0.16), 3)
            tokens = [t for t in re.findall(r"[\u4e00-\u9fff]|[A-Za-z0-9_+-]+", spoken) if t]
            step = speech_dur / max(1, len(tokens))
            words = [
                {
                    "word": tok,
                    "start": round(cursor + i * step, 3),
                    "end": round(cursor + (i + 1) * step, 3),
                }
                for i, tok in enumerate(tokens)
            ]
            audio_rel = None
            engine_used = "silent"
            transcript = ""
        else:
            out_wav = beats_audio_dir / f"{bid}.wav"
            key = beat_cache_key(tts_text, spoken, provider, voice, args.speed, b_lang)
            cached = None if args.no_cache else beat_cache.get(bid)

            if (cached and cached.get("hash") == key and cached.get("transcript")
                    and cached.get("engine") == provider and out_wav.is_file()
                    and cached.get("audioSha256") == hashlib.sha256(out_wav.read_bytes()).hexdigest()):
                cache_hits += 1
                pcm, sr = sf.read(str(out_wav), dtype="float32")
                speech_dur = round(len(pcm) / sr, 4)
                rel_words = cached.get("relWords", [])
                transcript = cached["transcript"]
                engine_used = f"{cached.get('engine', provider)}(cached)"
            else:
                synthesized += 1
                edge_rel_words: list[dict] = []
                engine_used = provider

                if provider == "kokoro" and has_kokoro:
                    k = get_kokoro()
                    k_lang = "cmn" if b_lang in ("zh", "bilingual") else "en-us"
                    synth_kokoro(k, tts_text, voice, k_lang, args.speed, out_wav)
                else:
                    try:
                        rate_pct = int(round((args.speed - 1.0) * 100))
                        _, edge_rel_words = synth_edge(
                            tts_text,
                            voice,
                            rate_pct,
                            out_wav,
                            timeout_sec=args.timeout,
                            retries=args.retries,
                        )
                        engine_used = "edge"
                    except Exception as exc:
                        raise RuntimeError(f"Edge-TTS failed on beat {bid}; not switching voices: {exc}") from exc

                pcm, sr = sf.read(str(out_wav), dtype="float32")
                speech_dur = round(len(pcm) / sr, 4)

                w_lang = "zh" if b_lang in ("zh", "bilingual") else "en"
                transcript, whisper_rel_words = align_with_whisper(get_whisper(), out_wav, w_lang, speech_dur)

                # Native synthesis times can guide captions, never the transcript.
                rel_words = edge_rel_words if len(edge_rel_words) >= 2 else whisper_rel_words

                beat_cache[bid] = {
                    "hash": key,
                    "audioSha256": hashlib.sha256(out_wav.read_bytes()).hexdigest(),
                    "engine": engine_used,
                    "voice": voice,
                    "speechDuration": speech_dur,
                    "transcript": transcript,
                    "relWords": rel_words,
                }

            if not transcript:
                print(f"Beat {bid}: no Whisper transcript; check local model and audio. Gate 2 will fail.", file=sys.stderr)
            voice_segments.append(pcm)
            if pause_after > 0:
                voice_segments.append(np.zeros(int(round(pause_after * OUT_SR)), dtype=np.float32))

            words = [
                {
                    "word": rw["word"],
                    "start": round(cursor + float(rw["startOffset"]), 3),
                    "end": round(cursor + float(rw["endOffset"]), 3),
                }
                for rw in rel_words
            ]
            audio_rel = f"assets/audio/beats/{bid}.wav"

        b_start = round(cursor, 3)
        speech_end = round(cursor + speech_dur, 3)
        b_end = round(cursor + speech_dur + pause_after, 3)
        suppress = bool(b.get("suppressCaption", False))

        chunks = split_caption_chunks(spoken, b_start, speech_end, words, aspect=aspect)
        for ch in chunks:
            if ch["end"] - ch["start"] < 0.8:
                print(f"REVIEW {bid}: caption under 0.8s: {ch['text']!r}. Rephrase or split the beat.", file=sys.stderr)
            all_captions.append({**ch, "beatId": bid, "suppressCaption": suppress})

        cues_beats.append(
            {
                "id": bid,
                "scene": b["scene"],
                "act": b.get("act", ""),
                "start": b_start,
                "speechEnd": speech_end,
                "end": b_end,
                "duration": round(b_end - b_start, 3),
                "speechDuration": round(speech_dur, 3),
                "pauseAfter": round(pause_after, 3),
                "spoken": spoken,
                "ttsText": tts_text,
                "transcript": transcript,
                "transcriptSource": "whisper-unprompted" if transcript else None,
                "engine": engine_used,
                "audio": audio_rel,
                "words": words,
            }
        )
        cursor = b_end

    if not silent:
        cache_path.write_text(json.dumps(beat_cache, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    total_dur = round(cursor, 3)
    voice_full_path = proj / "assets" / "audio" / "voice_full.wav"
    if not silent and voice_segments:
        full_pcm = np.concatenate(voice_segments)
        sf.write(str(voice_full_path), full_pcm, OUT_SR, subtype="PCM_16")
        total_dur = round(len(full_pcm) / OUT_SR, 3)

    cues_doc = {
        "fps": fps,
        "language": lang,
        "silent": silent,
        "totalDuration": total_dur,
        "voiceFull": None if silent else "assets/audio/voice_full.wav",
        "beats": cues_beats,
        "captions": all_captions,
    }
    (proj / "cues.json").write_text(json.dumps(cues_doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    srt_path = proj / "captions.srt"
    write_srt(srt_path, all_captions)
    if args.srt_out:
        dst_srt = Path(args.srt_out).resolve()
        dst_srt.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(srt_path, dst_srt)

    print(
        json.dumps(
            {
                "ok": True,
                "language": lang,
                "silent": silent,
                "beats": len(cues_beats),
                "synthesized": synthesized,
                "cacheHits": cache_hits,
                "totalDuration": total_dur,
                "cues": str(proj / "cues.json"),
                "srt": str(srt_path),
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
