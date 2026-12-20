#!/usr/bin/env python3
"""Local zero-cost bilingual TTS synthesis + millisecond word-timestamp alignment.

Default local stack:
- English: local offline Kokoro-82M (kokoro-onnx)
- Pure Chinese: local offline Kokoro-82M (lang="cmn") or Edge-TTS for mixed ZH+EN code-switching
- Alignment: local offline Faster-Whisper small via ffmpeg 16kHz float32 PCM pipe
- Silent mode (--silent): computes reading-pace durations & synthetic word windows

Outputs inside <project>:
- assets/audio/beats/<beat-id>.wav (narrated mode)
- assets/audio/voice_full.wav (concatenated voice track at 44.1kHz mono)
- cues.json (authoritative beat + word timestamps in global film time)
- captions.srt (exact SRT exported from cues.json; copied to --srt-out if provided)
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np
import soundfile as sf

CACHE_DIR = Path(os.environ.get("TEACH_RENDER_CACHE", str(Path.home() / ".cache" / "teach-render")))
KOKORO_MODEL = CACHE_DIR / "models" / "kokoro" / "kokoro-v1.0.onnx"
KOKORO_VOICES = CACHE_DIR / "models" / "kokoro" / "voices-v1.0.bin"
WHISPER_DIR = CACHE_DIR / "models" / "whisper" / "small"
OUT_SR = 44100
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


def resample_and_trim_wav(src: Path, dst: Path) -> float:
    """Convert any audio clip to 44.1kHz mono WAV and trim dead head/tail silence while keeping 35ms cushion."""
    raw = subprocess.check_output(
        [
            "ffmpeg", "-v", "error", "-i", str(src),
            "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", str(OUT_SR), "-",
        ]
    )
    samples = np.frombuffer(raw, dtype=np.float32).copy()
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
            samples = samples[i0:i1]
        # Peak normalize speech beat gently to -2 dBFS so beat volumes match
        peak = float(np.max(np.abs(samples)))
        if peak > 1e-4:
            samples = samples * (0.79 / peak)

    dst.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(dst), samples, OUT_SR, subtype="PCM_16")
    return round(samples.size / OUT_SR, 4)


def synth_kokoro(kokoro_inst, text: str, voice: str, lang_code: str, speed: float, out_wav: Path) -> None:
    samples, sr = kokoro_inst.create(text, voice=voice, speed=speed, lang=lang_code)
    tmp = out_wav.with_suffix(".raw.wav")
    sf.write(str(tmp), samples, sr, subtype="PCM_16")
    resample_and_trim_wav(tmp, out_wav)
    tmp.unlink(missing_ok=True)


def synth_edge(text: str, voice: str, rate_pct: int, out_wav: Path) -> None:
    import edge_tts

    tmp_mp3 = out_wav.with_suffix(".edge.mp3")
    rate_str = f"{rate_pct:+d}%"

    async def _run() -> None:
        comm = edge_tts.Communicate(text, voice=voice, rate=rate_str)
        await comm.save(str(tmp_mp3))

    asyncio.run(_run())
    resample_and_trim_wav(tmp_mp3, out_wav)
    tmp_mp3.unlink(missing_ok=True)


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


def main() -> int:
    parser = argparse.ArgumentParser(description="Synthesize bilingual voiceover and align word timestamps.")
    parser.add_argument("project", help="HyperFrames project directory containing beats.json")
    parser.add_argument("--provider", choices=["auto", "kokoro", "edge"], default="auto")
    parser.add_argument("--lang", choices=["auto", "en", "zh", "bilingual"], default="auto")
    parser.add_argument("--voice", default="", help="Override voice id (e.g. af_heart, zf_xiaoxiao, zh-CN-YunxiNeural)")
    parser.add_argument("--speed", type=float, default=1.02, help="Speech speed multiplier (0.85-1.15)")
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

    kokoro_inst = None
    whisper_inst = None
    if not silent:
        if KOKORO_MODEL.exists() and KOKORO_VOICES.exists():
            from kokoro_onnx import Kokoro

            kokoro_inst = Kokoro(str(KOKORO_MODEL), str(KOKORO_VOICES))
        if WHISPER_DIR.exists():
            from faster_whisper import WhisperModel

            whisper_inst = WhisperModel(str(WHISPER_DIR), device="cpu", compute_type="int8")

    beats_audio_dir = proj / "assets" / "audio" / "beats"
    beats_audio_dir.mkdir(parents=True, exist_ok=True)

    cues_beats = []
    all_captions = []
    voice_segments: list[np.ndarray] = []
    cursor = float(data.get("leadInSec", 0.25))
    if not silent and cursor > 0:
        voice_segments.append(np.zeros(int(round(cursor * OUT_SR)), dtype=np.float32))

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
            provider = args.provider
            if provider == "auto":
                if args.offline:
                    provider = "kokoro"
                elif b_lang == "bilingual":
                    provider = "edge"
                else:
                    provider = "kokoro" if kokoro_inst is not None else "edge"

            engine_used = provider
            if provider == "kokoro" and kokoro_inst is not None:
                if b_lang in ("zh", "bilingual"):
                    v = args.voice or str(data.get("voice", "")) or "zf_xiaoxiao"
                    if not v.startswith(("zf_", "zm_")):
                        v = "zf_xiaoxiao"
                    synth_kokoro(kokoro_inst, tts_text, v, "cmn", args.speed, out_wav)
                else:
                    v = args.voice or str(data.get("voice", "")) or "af_heart"
                    synth_kokoro(kokoro_inst, tts_text, v, "en-us", args.speed, out_wav)
            else:
                try:
                    rate_pct = int(round((args.speed - 1.0) * 100))
                    if b_lang in ("zh", "bilingual"):
                        v = args.voice if args.voice.endswith("Neural") else "zh-CN-YunxiNeural"
                    else:
                        v = args.voice if args.voice.endswith("Neural") else "en-US-AndrewNeural"
                    synth_edge(tts_text, v, rate_pct, out_wav)
                    engine_used = "edge"
                except Exception as exc:
                    if kokoro_inst is None:
                        raise RuntimeError(f"TTS failed on beat {bid}: {exc}") from exc
                    fallback_v = "zf_xiaoxiao" if b_lang in ("zh", "bilingual") else "af_heart"
                    fallback_lang = "cmn" if b_lang in ("zh", "bilingual") else "en-us"
                    synth_kokoro(kokoro_inst, tts_text, fallback_v, fallback_lang, args.speed, out_wav)
                    engine_used = "kokoro-fallback"

            pcm, sr = sf.read(str(out_wav), dtype="float32")
            speech_dur = round(len(pcm) / sr, 4)
            voice_segments.append(pcm)
            if pause_after > 0:
                voice_segments.append(np.zeros(int(round(pause_after * OUT_SR)), dtype=np.float32))

            words = []
            transcript = spoken
            if whisper_inst is not None:
                w_lang = "zh" if b_lang in ("zh", "bilingual") else "en"
                segs, _ = whisper_inst.transcribe(
                    load_pcm_16k(out_wav),
                    language=w_lang,
                    initial_prompt=spoken,
                    word_timestamps=True,
                )
                t_parts = []
                for s in segs:
                    t_parts.append(s.text.strip())
                    for w in s.words or []:
                        words.append(
                            {
                                "word": w.word.strip(),
                                "start": round(cursor + float(w.start), 3),
                                "end": round(cursor + float(w.end), 3),
                            }
                        )
                if t_parts:
                    transcript = " ".join(t_parts).strip()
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
