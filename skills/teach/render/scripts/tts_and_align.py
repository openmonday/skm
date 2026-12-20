#!/usr/bin/env python3
"""Local zero-cost bilingual TTS synthesis + millisecond word-timestamp alignment.

Default local stack:
- English: local offline Kokoro-82M (kokoro-onnx)
- Pure Chinese: local offline Kokoro-82M (lang="cmn") or Edge-TTS for mixed ZH+EN code-switching
- Edge-TTS captures native WordBoundary events (exact CJK phrase timing) with timeout & retries
- Alignment & audit: local offline Faster-Whisper small via padded 16kHz PCM pipe
- Beat-level content-hash cache: only re-synthesizes beats whose text/voice/speed changed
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

CACHE_DIR = Path(os.environ.get("TEACH_RENDER_CACHE", str(Path.home() / ".cache" / "teach-render")))
KOKORO_MODEL = CACHE_DIR / "models" / "kokoro" / "kokoro-v1.0.onnx"
KOKORO_VOICES = CACHE_DIR / "models" / "kokoro" / "voices-v1.0.bin"
WHISPER_DIR = CACHE_DIR / "models" / "whisper" / "small"
OUT_SR = 44100
CACHE_SCHEMA_VERSION = 2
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


def synth_kokoro(kokoro_inst, text: str, voice: str, lang_code: str, speed: float, out_wav: Path) -> tuple[float, float]:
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


def align_with_whisper(whisper_inst, out_wav: Path, lang: str, prompt_text: str, speech_dur: float) -> tuple[str, list[dict]]:
    """Run Faster-Whisper with 200ms silence padding and condition_on_previous_text=False
    so opening CJK words and long (>10s) beats stay aligned cleanly.
    """
    pcm = load_pcm_16k(out_wav)
    pad_sec = 0.20
    pad = np.zeros(int(16000 * pad_sec), dtype=np.float32)
    padded = np.concatenate([pad, pcm, pad])
    clean_prompt = re.sub(r"[\u2014\u2013]+|--+", ", ", prompt_text)

    segs, _ = whisper_inst.transcribe(
        padded,
        language=lang,
        initial_prompt=clean_prompt,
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

    transcript = " ".join(t_parts).strip() if t_parts else prompt_text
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


def split_caption_chunks(text: str, start: float, end: float, words: list[dict], max_en: int = 11, max_cjk: int = 16) -> list[dict]:
    """Split a beat into readable subtitle blocks aligned cleanly to word boundaries."""
    clean = text.strip()
    if not clean:
        return []
    cjk_count = len(CJK_RE.findall(clean))
    en_count = len([w for w in clean.split() if w])
    if (cjk_count > 0 and cjk_count <= max_cjk) or (cjk_count == 0 and en_count <= max_en):
        return [{"start": round(start, 3), "end": round(end, 3), "text": clean}]

    # Split on clause punctuation first
    clauses = [c.strip() for c in re.split(r"(?<=[,.;:!?\u3002\uff0c\uff1b\uff1a\uff01\uff1f])\s*", clean) if c.strip()]
    if len(clauses) <= 1:
        if cjk_count > 0:
            clauses = [clean[i : i + max_cjk] for i in range(0, len(clean), max_cjk)]
        else:
            toks = clean.split()
            clauses = [" ".join(toks[i : i + max_en]) for i in range(0, len(toks), max_en)]

    total_chars = sum(max(1, len(c)) for c in clauses)
    dur = max(0.2, end - start)
    chunks = []
    cur = start
    for idx, cl in enumerate(clauses):
        share = dur * (max(1, len(cl)) / total_chars)
        c_end = end if idx == len(clauses) - 1 else min(end, cur + share)
        # Snap boundary to nearest word timestamp if available
        if words and idx < len(clauses) - 1:
            nearest = min(words, key=lambda w: abs(w["end"] - c_end))
            if abs(nearest["end"] - c_end) < 0.45 and nearest["end"] > cur + 0.25:
                c_end = nearest["end"]
        chunks.append({"start": round(cur, 3), "end": round(c_end, 3), "text": cl})
        cur = c_end
    return chunks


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
    parser.add_argument("--srt-out", default="", help="Optional additional path to copy captions.srt")
    args = parser.parse_args()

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
        if whisper_inst is None and WHISPER_DIR.exists():
            from faster_whisper import WhisperModel

            whisper_inst = WhisperModel(str(WHISPER_DIR), device="cpu", compute_type="int8")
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
            transcript = spoken
        else:
            out_wav = beats_audio_dir / f"{bid}.wav"
            provider, voice = resolve_provider_and_voice(
                args.provider, args.offline, args.voice, data_voice, b_lang, has_kokoro
            )
            key = beat_cache_key(tts_text, spoken, provider, voice, args.speed, b_lang)
            cached = None if args.no_cache else beat_cache.get(bid)

            if cached and cached.get("hash") == key and out_wav.exists() and out_wav.stat().st_size > 200:
                cache_hits += 1
                pcm, sr = sf.read(str(out_wav), dtype="float32")
                speech_dur = round(len(pcm) / sr, 4)
                rel_words = cached.get("relWords", [])
                transcript = cached.get("transcript", spoken)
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
                        if not has_kokoro:
                            raise RuntimeError(f"TTS failed on beat {bid}: {exc}") from exc
                        k = get_kokoro()
                        fallback_v = "zf_xiaoxiao" if b_lang in ("zh", "bilingual") else "af_heart"
                        fallback_lang = "cmn" if b_lang in ("zh", "bilingual") else "en-us"
                        synth_kokoro(k, tts_text, fallback_v, fallback_lang, args.speed, out_wav)
                        engine_used = "kokoro-fallback"

                pcm, sr = sf.read(str(out_wav), dtype="float32")
                speech_dur = round(len(pcm) / sr, 4)

                whisper_rel_words: list[dict] = []
                transcript = spoken
                w_inst = get_whisper()
                if w_inst is not None:
                    w_lang = "zh" if b_lang in ("zh", "bilingual") else "en"
                    transcript, whisper_rel_words = align_with_whisper(w_inst, out_wav, w_lang, spoken, speech_dur)

                # Prefer Edge-TTS native WordBoundary timings when available (crisp CJK phrase tokens,
                # zero opening-word drop on dashes/long beats); otherwise use padded Whisper timestamps.
                rel_words = edge_rel_words if len(edge_rel_words) >= 2 else whisper_rel_words

                beat_cache[bid] = {
                    "hash": key,
                    "engine": engine_used,
                    "voice": voice,
                    "speechDuration": speech_dur,
                    "transcript": transcript,
                    "relWords": rel_words,
                }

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

        chunks = split_caption_chunks(spoken, b_start, speech_end, words)
        for ch in chunks:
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
