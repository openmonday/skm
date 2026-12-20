#!/usr/bin/env python3
"""Gate 2: Whisper round-trip pronunciation audit & --saytest phonetic optimizer.

Checks unprompted local ASR evidence recorded in cues.json for likely
dropped/garbled words or excessive onset lag; not a listening test.
Also supports --saytest to compare respelling candidates for tricky acronyms or
technical terms.
"""

from __future__ import annotations

import argparse
import difflib
from functools import lru_cache
import json
import os
import re
import sys
import tempfile
from pathlib import Path

CACHE_DIR = Path(os.environ.get("RENDER_CACHE") or os.environ.get("TEACH_RENDER_CACHE") or str(Path.home() / ".cache" / "render"))
KOKORO_MODEL = CACHE_DIR / "models" / "kokoro" / "kokoro-v1.0.onnx"
KOKORO_VOICES = CACHE_DIR / "models" / "kokoro" / "voices-v1.0.bin"
WHISPER_DIR = CACHE_DIR / "models" / "whisper" / "small"
CJK_RE = re.compile(r"[\u4e00-\u9fff]")


@lru_cache(maxsize=1)
def script_converter():
    try:
        from opencc import OpenCC
    except ImportError:
        print("OpenCC unavailable; comparing Chinese without script normalization. Run setup_env.sh.", file=sys.stderr)
        return None
    return OpenCC("t2s")


def tokenize(text: str) -> list[str]:
    # Whisper can alternate scripts mid-film. Retain the unmodified recognition
    # in the report; never replace homophones, technical terms or omitted words.
    if CJK_RE.search(text) and (converter := script_converter()):
        text = converter.convert(text)
    text = text.lower()
    return re.findall(r"[\u4e00-\u9fff]|[a-z0-9]+", text)


def run_saytest(target: str, candidates: list[str], lang: str, voice: str) -> int:
    from faster_whisper import WhisperModel
    from kokoro_onnx import Kokoro
    from tts_and_align import align_with_whisper, synth_kokoro

    kokoro = Kokoro(str(KOKORO_MODEL), str(KOKORO_VOICES))
    if not all((WHISPER_DIR / f).is_file() for f in ("model.bin", "tokenizer.json")):
        print("Missing local Whisper model/tokenizer; run setup_env.sh first.", file=sys.stderr)
        return 1
    whisper = WhisperModel(str(WHISPER_DIR), device="cpu", compute_type="int8", local_files_only=True)
    k_lang = "cmn" if lang == "zh" else "en-us"
    v = voice or ("zf_xiaoxiao" if lang == "zh" else "af_heart")
    w_lang = "zh" if lang == "zh" else "en"
    target_toks = tokenize(target)

    results = []
    with tempfile.TemporaryDirectory() as td:
        for idx, cand in enumerate(candidates):
            wav_p = Path(td) / f"cand_{idx}.wav"
            duration, _ = synth_kokoro(kokoro, cand, v, k_lang, 1.0, wav_p)
            heard, _ = align_with_whisper(whisper, wav_p, w_lang, duration)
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

    if not cues.get("beats"):
        failures.append({"beat": "-", "code": "no_beats", "message": "No narration to audit."})
    for b in cues.get("beats", []):
        bid = b["id"]
        expected = b.get("ttsText") or b.get("spoken") or ""
        heard = b.get("transcript") or ""
        exp_toks = tokenize(expected)
        heard_toks = tokenize(heard)
        matcher = difflib.SequenceMatcher(None, exp_toks, heard_toks)
        ratio = matcher.ratio() if exp_toks and heard_toks else 0.0
        missing = [t for op, i, j, _, _ in matcher.get_opcodes() if op != "equal" for t in exp_toks[i:j]]

        words = b.get("words") or []
        first_lag = round(words[0]["start"] - b["start"], 3) if words else None

        row = {
            "beat": bid,
            "similarity": round(ratio, 3),
            "firstWordLagSec": first_lag,
            "missingTokens": missing[:6],
            "expected": expected,
            "heard": heard,
        }
        checked.append(row)

        if not heard_toks or b.get("transcriptSource") != "whisper-unprompted":
            failures.append({
                "beat": bid,
                "code": "unverified_transcript",
                "message": f"Beat '{bid}' lacks unprompted ASR evidence. Check Whisper and rerun tts_and_align.py.",
            })
        elif ratio < args.min_recall:
            failures.append(
                {
                    "beat": bid,
                    "code": "low_intelligibility",
                    "message": f"Beat '{bid}' Whisper similarity {ratio:.2f} < {args.min_recall:.2f}; missing={missing[:5]}. Add tts_text respelling or run --saytest.",
                }
            )
        if first_lag is None:
            warnings.append({"beat": bid, "code": "missing_timing", "message": "No first-word timestamp to check."})
        elif first_lag > args.max_lag:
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
