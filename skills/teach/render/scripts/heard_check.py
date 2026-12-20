#!/usr/bin/env python3
"""Gate 2: Whisper round-trip pronunciation audit & --saytest phonetic optimizer.

Verifies every spoken beat in cues.json was actually pronounced clearly by the
TTS engine (detecting dropped/garbled words or excessive onset lag).
Also supports --saytest to compare respelling candidates for tricky acronyms or
technical terms.
"""

from __future__ import annotations

import argparse
import difflib
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

CACHE_DIR = Path(os.environ.get("TEACH_RENDER_CACHE", str(Path.home() / ".cache" / "teach-render")))
KOKORO_MODEL = CACHE_DIR / "models" / "kokoro" / "kokoro-v1.0.onnx"
KOKORO_VOICES = CACHE_DIR / "models" / "kokoro" / "voices-v1.0.bin"
WHISPER_DIR = CACHE_DIR / "models" / "whisper" / "small"
CJK_RE = re.compile(r"[\u4e00-\u9fff]")


def tokenize(text: str) -> list[str]:
    text = text.lower()
    return re.findall(r"[\u4e00-\u9fff]|[a-z0-9]+", text)


def load_pcm_16k(path: Path) -> np.ndarray:
    raw = subprocess.check_output(
        [
            "ffmpeg", "-v", "error", "-i", str(path),
            "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", "16000", "-",
        ]
    )
    return np.frombuffer(raw, dtype=np.float32)


def run_saytest(target: str, candidates: list[str], lang: str, voice: str) -> int:
    from faster_whisper import WhisperModel
    from kokoro_onnx import Kokoro

    kokoro = Kokoro(str(KOKORO_MODEL), str(KOKORO_VOICES))
    whisper = WhisperModel(str(WHISPER_DIR), device="cpu", compute_type="int8")
    k_lang = "cmn" if lang == "zh" else "en-us"
    v = voice or ("zf_xiaoxiao" if lang == "zh" else "af_heart")
    w_lang = "zh" if lang == "zh" else "en"
    target_toks = tokenize(target)

    results = []
    with tempfile.TemporaryDirectory() as td:
        for idx, cand in enumerate(candidates):
            wav_p = Path(td) / f"cand_{idx}.wav"
            samples, sr = kokoro.create(cand, voice=v, speed=1.0, lang=k_lang)
            sf.write(str(wav_p), samples, sr, subtype="PCM_16")
            segs, _ = whisper.transcribe(load_pcm_16k(wav_p), language=w_lang)
            heard = " ".join(s.text.strip() for s in segs).strip()
            ratio = difflib.SequenceMatcher(None, target_toks, tokenize(heard)).ratio()
            results.append({"candidate": cand, "heard": heard, "score": round(ratio, 3)})

    results.sort(key=lambda r: -r["score"])
    print(json.dumps({"target": target, "best": results[0] if results else None, "results": results}, indent=2, ensure_ascii=False))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Gate 2: verify TTS intelligibility and alignment in cues.json.")
    parser.add_argument("project", nargs="?", help="HyperFrames project directory containing cues.json")
    parser.add_argument("--min-recall", type=float, default=0.78, help="Minimum token similarity threshold (0-1)")
    parser.add_argument("--max-lag", type=float, default=0.45, help="Maximum allowed first-word lag in seconds")
    parser.add_argument("--saytest", default="", help="Target word to test respelling candidates for")
    parser.add_argument("--candidates", default="", help="Comma-separated respelling candidates for --saytest")
    parser.add_argument("--lang", choices=["en", "zh"], default="en")
    parser.add_argument("--voice", default="")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    if args.saytest:
        cands = [c.strip() for c in args.candidates.split(",") if c.strip()] or [args.saytest]
        return run_saytest(args.saytest, cands, args.lang, args.voice)

    if not args.project:
        parser.error("Provide <project> directory or --saytest.")

    proj = Path(args.project).resolve()
    cues_path = proj / "cues.json"
    if not cues_path.exists():
        print(f"FAIL: missing {cues_path}. Run scripts/tts_and_align.py first.", file=sys.stderr)
        return 1

    cues = json.loads(cues_path.read_text(encoding="utf-8"))
    if cues.get("silent"):
        out = {"ok": True, "silent": True, "note": "Silent mode: voice round-trip skipped."}
        print(json.dumps(out, indent=2) if args.json else "[Gate 2 heard_check] PASS (silent mode)")
        return 0

    failures = []
    warnings = []
    checked = []

    for b in cues.get("beats", []):
        bid = b["id"]
        expected = b.get("ttsText") or b.get("spoken") or ""
        heard = b.get("transcript") or ""
        exp_toks = tokenize(expected)
        heard_toks = tokenize(heard)
        ratio = difflib.SequenceMatcher(None, exp_toks, heard_toks).ratio() if exp_toks else 1.0
        # Also compute exact token coverage
        heard_set = set(heard_toks)
        missing = [t for t in exp_toks if len(t) >= 3 and t not in heard_set]

        words = b.get("words") or []
        first_lag = round(words[0]["start"] - b["start"], 3) if words else 0.0

        row = {
            "beat": bid,
            "similarity": round(ratio, 3),
            "firstWordLagSec": first_lag,
            "missingTokens": missing[:6],
            "expected": expected,
            "heard": heard,
        }
        checked.append(row)

        if ratio < args.min_recall:
            failures.append(
                {
                    "beat": bid,
                    "code": "low_intelligibility",
                    "message": f"Beat '{bid}' Whisper recall {ratio:.2f} < {args.min_recall:.2f}; missing={missing[:5]}. Add tts_text respelling or run --saytest.",
                }
            )
        if first_lag > args.max_lag:
            warnings.append(
                {
                    "beat": bid,
                    "code": "high_onset_lag",
                    "message": f"Beat '{bid}' first spoken word starts {first_lag:.2f}s after beat start.",
                }
            )

    report = {
        "ok": len(failures) == 0,
        "beatsChecked": len(checked),
        "failures": failures,
        "warnings": warnings,
        "details": checked,
    }
    if args.json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        status = "PASS" if report["ok"] else "FAIL"
        print(f"[Gate 2 heard_check] {status}: {len(checked)} beats checked, {len(failures)} failure(s), {len(warnings)} warning(s)")
        for item in failures + warnings:
            print(f"  {item['code']} [{item['beat']}]: {item['message']}")
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
