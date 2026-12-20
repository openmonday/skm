#!/usr/bin/env python3
"""Causal real-recorded CC0 Foley SFX + optional vocal-ducked BGM + two-pass -14 LUFS mastering.

Reads <project>/beats.json and <project>/cues.json:
1. Places every beat's declared SFX events on assets/audio/sfx_bus.wav from the bundled
   real-recorded CC0 library (<skill-dir>/assets/audio/sfx/, or project override),
   rotating takes automatically and aligning transient onsets +1 frame (+0.0333s) after
   visual impact (except 'riser', whose peak lands directly on the reveal frame).
2. Optionally mixes a local/cached minimalist BGM track (--bgm none disables music for
   pure Voice + Foley clarity), dips an extra -6 dB during Pause-to-Guess countdowns,
   applies a 2.0s resolving outro fade, and ducks ~15 dB under speech via sidechaincompress.
3. Masters the mix via FFmpeg two-pass loudnorm to I=-14.0 LUFS, TP=-1.5 dBTP ->
   <project>/assets/audio/master.wav and enables <audio id="audio-master"> when --wire-html is set.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

SR = 44100
SKILL_DIR = Path(__file__).resolve().parent.parent
CACHE_DIR = Path(os.environ.get("TEACH_RENDER_CACHE", str(Path.home() / ".cache" / "teach-render")))

ARCHETYPE_DEFAULT_BGM = {
    "obsidian-line": "calm_ambient",
    "swiss-paper": "clean_minimal",
    "luminous-math": "calm_ambient",
}


def norm_tok(s: str) -> str:
    return re.sub(r"[^a-z0-9\u4e00-\u9fff]+", "", s.lower())


def resolve_word_phrase_time(cue: dict, raw_phrase: str) -> float | None:
    target = norm_tok(raw_phrase)
    if not target:
        return None
    words = cue.get("words") or []
    if words:
        norm_words = [norm_tok(str(w.get("word") or w.get("text") or "")) for w in words]
        # 1. Exact single-token match
        for i, wn in enumerate(norm_words):
            if wn and wn == target:
                return float(words[i]["start"])
        # 2a. Exact contiguous multi-token boundary match
        max_span = min(len(words), max(12, len(target) + 4))
        for i in range(len(words)):
            if not norm_words[i]:
                continue
            acc = ""
            for j in range(i, min(len(words), i + max_span)):
                acc += norm_words[j]
                if acc == target:
                    return float(words[i]["start"])
                if len(acc) >= len(target):
                    break
        # 2b. Contiguous multi-token substring match mapped to exact starting token
        for i in range(len(words)):
            if not norm_words[i]:
                continue
            acc = ""
            for j in range(i, min(len(words), i + max_span)):
                acc += norm_words[j]
                if target in acc:
                    start_idx = acc.index(target)
                    pos = 0
                    for k in range(i, j + 1):
                        ln = len(norm_words[k])
                        if pos + ln > start_idx:
                            return float(words[k]["start"])
                        pos += ln
                    return float(words[i]["start"])
                if len(acc) > len(target) + 8:
                    break
        # 3. Safe substring fallback (never match a 1-char token inside a multi-char target)
        for i, wn in enumerate(norm_words):
            if not wn:
                continue
            if target in wn:
                return float(words[i]["start"])
            if len(wn) >= 2 and len(target) >= 2 and wn in target and len(wn) >= (len(target) * 3 + 4) // 5:
                return float(words[i]["start"])
    full = norm_tok(str(cue.get("spoken") or ""))
    if target in full and full:
        frac = full.index(target) / len(full)
        speech_dur = max(0.1, float(cue.get("speechEnd", cue["end"])) - float(cue["start"]))
        return float(cue["start"]) + speech_dur * frac
    return None


def resolve_sfx_time(cue: dict, spec: dict, fps: int) -> float:
    at = spec.get("at", "start")
    offset = float(spec.get("offsetSec", 0.0))
    if isinstance(at, (int, float)):
        return max(0.0, float(cue["start"]) + float(at) + offset)
    s = str(at).strip()
    if s == "start":
        return max(0.0, float(cue["start"]) + offset)
    if s == "end":
        return max(0.0, float(cue["end"]) + offset)
    if s == "speechEnd":
        return max(0.0, float(cue["speechEnd"]) + offset)
    if s.startswith("word:"):
        matched = resolve_word_phrase_time(cue, s[5:])
        if matched is not None:
            return max(0.0, matched + offset)
        return max(0.0, float(cue["start"]) + offset)
    return max(0.0, float(cue["start"]) + offset)


def decode_mono_float32(path: Path) -> "np.ndarray":
    import numpy as np

    raw = subprocess.check_output(
        [
            "ffmpeg", "-v", "error", "-i", str(path),
            "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", str(SR), "-",
        ]
    )
    return np.frombuffer(raw, dtype=np.float32).copy()


def resolve_sfx_dir(proj: Path) -> Path | None:
    for candidate in (proj / "assets" / "audio" / "sfx", SKILL_DIR / "assets" / "audio" / "sfx"):
        if (candidate / "manifest.json").exists():
            return candidate
    return None


def build_sfx_bus(proj: Path, beats_doc: dict, cues_doc: dict, total_dur: float) -> tuple[Path, int]:
    import numpy as np
    import soundfile as sf

    out = proj / "assets" / "audio" / "sfx_bus.wav"
    out.parent.mkdir(parents=True, exist_ok=True)
    bus = np.zeros(int(round(total_dur * SR)) + SR, dtype=np.float32)

    sfx_dir = resolve_sfx_dir(proj)
    if sfx_dir is None:
        sf.write(str(out), bus[: int(round(total_dur * SR))], SR, subtype="PCM_16")
        return out, 0

    manifest = json.loads((sfx_dir / "manifest.json").read_text(encoding="utf-8"))
    fps = int(cues_doc.get("fps", 30))
    frame_sec = 1.0 / fps
    cues_by_id = {b["id"]: b for b in cues_doc.get("beats", [])}
    rot_idx: dict[str, int] = {}
    placed = 0

    for beat in beats_doc.get("beats", []):
        bid = beat["id"]
        cue = cues_by_id.get(bid)
        if not cue:
            continue
        sfx_list = list(beat.get("sfx", []))
        if (str(beat.get("treatment", "")).lower() == "pause-guess" or str(beat.get("act", "")).lower() == "pause-guess") and not any(
            x.get("type") == "tick" for x in sfx_list
        ):
            for k in range(3):
                sfx_list.append({"type": "tick", "at": "speechEnd", "offsetSec": 0.35 + k * 0.92, "gainDb": -5.0})

        for ev in sfx_list:
            cat = str(ev.get("type", "")).strip().lower()
            variants = manifest.get(cat)
            if not variants:
                continue
            vi = rot_idx.get(cat, 0) % len(variants)
            rot_idx[cat] = vi + 1
            meta = variants[vi]
            clip_path = sfx_dir / meta["file"]
            if not clip_path.exists():
                continue
            samples = decode_mono_float32(clip_path)

            target_t = resolve_sfx_time(cue, ev, fps)
            onset_sec = float(meta.get("onsetSec", 0.0))
            if meta.get("alignMode") == "peak":
                start_t = max(0.0, target_t - onset_sec)
            else:
                # Optical-first sync: transient lands +1 frame after visual contact
                start_t = max(0.0, target_t + frame_sec - onset_sec)

            gain_db = float(ev.get("gainDb", -4.0))
            gain = 10.0 ** (gain_db / 20.0)
            i0 = int(round(start_t * SR))
            i1 = min(len(bus), i0 + len(samples))
            if i1 > i0:
                bus[i0:i1] += samples[: i1 - i0] * gain
                placed += 1

    n_total = int(round(total_dur * SR))
    bus = np.clip(bus[:n_total], -0.98, 0.98)
    sf.write(str(out), bus, SR, subtype="PCM_16")
    return out, placed


def choose_bgm(proj: Path, beats_doc: dict, explicit: str) -> Path | None:
    req = (explicit or str(beats_doc.get("bgm", ""))).strip()
    if req.lower() == "none":
        return None
    if req:
        p = Path(req).expanduser()
        if p.is_file():
            return p

    arch = str(beats_doc.get("archetype", "")).strip().lower()
    stem_id = req or ARCHETYPE_DEFAULT_BGM.get(arch, "calm_ambient")

    search_dirs = [proj / "assets" / "audio" / "bgm", CACHE_DIR / "bgm"]
    for d in search_dirs:
        if not d.exists():
            continue
        for ext in ("", ".mp3", ".wav", ".ogg", ".m4a"):
            cand = d / f"{stem_id}{ext}"
            if cand.is_file():
                return cand
        manifest_path = d / "manifest.json"
        if manifest_path.exists():
            try:
                stems = json.loads(manifest_path.read_text(encoding="utf-8"))
                for st in stems:
                    if st.get("id") == stem_id or st.get("file") == stem_id:
                        cand = d / st["file"]
                        if cand.is_file():
                            return cand
            except Exception:
                pass
    return None


def run_loudnorm_two_pass(src: Path, dst: Path, target_i: float = -14.0, target_tp: float = -1.5, target_lra: float = 8.0) -> dict:
    cmd1 = [
        "ffmpeg", "-y", "-i", str(src),
        "-af", f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}:print_format=json",
        "-f", "null", "-",
    ]
    res1 = subprocess.run(cmd1, capture_output=True, text=True, check=True)
    m = re.search(r"\{\s*\"input_i\"[\s\S]*?\}", res1.stderr)
    if not m:
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-af", f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}", "-ar", str(SR), str(dst)],
            check=True,
        )
        return {"mode": "single-pass"}
    stats = json.loads(m.group(0))
    af2 = (
        f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}:linear=true:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:print_format=json"
    )
    res2 = subprocess.run(
        ["ffmpeg", "-y", "-i", str(src), "-af", af2, "-ar", str(SR), "-c:a", "pcm_s16le", str(dst)],
        capture_output=True,
        text=True,
        check=True,
    )
    m2 = re.search(r"\{\s*\"input_i\"[\s\S]*?\}", res2.stderr)
    out_stats = json.loads(m2.group(0)) if m2 else stats
    return {
        "mode": "two-pass",
        "output_i": out_stats.get("output_i"),
        "output_tp": out_stats.get("output_tp"),
        "output_lra": out_stats.get("output_lra"),
    }


def wire_index_html(proj: Path, total_dur: float) -> bool:
    idx = proj / "index.html"
    if not idx.exists():
        return False
    html = idx.read_text(encoding="utf-8")
    audio_tag = (
        f'      <audio\n'
        f'        id="audio-master"\n'
        f'        class="clip"\n'
        f'        src="assets/audio/master.wav"\n'
        f'        data-start="0"\n'
        f'        data-duration="{total_dur}"\n'
        f'        data-volume="1"\n'
        f'        data-track-index="3"\n'
        f'      ></audio>'
    )
    if 'id="audio-master"' in html:
        html = re.sub(r"<!--\s*Uncomment once[\s\S]*?-->", audio_tag, html, count=1)
        html = re.sub(
            r'(<audio[^>]*\bid="audio-master"[^>]*\bdata-duration=")[^"]*(")',
            rf"\g<1>{total_dur}\g<2>",
            html,
        )
    else:
        html = html.replace("    </div>\n\n    <script>", f"\n{audio_tag}\n    </div>\n\n    <script>", 1)
    idx.write_text(html, encoding="utf-8")
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description="Mix voice, real CC0 Foley SFX, and optional ducked BGM into a -14 LUFS master.")
    parser.add_argument("project", help="HyperFrames project directory")
    parser.add_argument("--bgm", default="", help="Cached BGM stem id, local file path, or 'none' for pure Voice+Foley")
    parser.add_argument("--bgm-vol", type=float, default=0.24, help="Base BGM volume before vocal ducking")
    parser.add_argument("--wire-html", action="store_true", help="Wire <audio id='audio-master'> into index.html")
    args = parser.parse_args()

    proj = Path(args.project).resolve()
    beats_doc = json.loads((proj / "beats.json").read_text(encoding="utf-8"))
    cues_doc = json.loads((proj / "cues.json").read_text(encoding="utf-8"))
    total_dur = float(cues_doc["totalDuration"])
    silent = bool(cues_doc.get("silent", False))

    if silent:
        print(json.dumps({"ok": True, "silent": True, "note": "Silent mode: no audio master created."}, indent=2))
        return 0

    voice_path = proj / "assets" / "audio" / "voice_full.wav"
    if not voice_path.exists():
        print(f"FAIL: missing {voice_path}. Run scripts/tts_and_align.py first.", file=sys.stderr)
        return 1

    sfx_bus, sfx_count = build_sfx_bus(proj, beats_doc, cues_doc, total_dur)
    bgm_path = choose_bgm(proj, beats_doc, args.bgm)
    master_path = proj / "assets" / "audio" / "master.wav"

    cues_by_id = {b["id"]: b for b in cues_doc.get("beats", [])}
    pg_windows = []
    for beat in beats_doc.get("beats", []):
        if str(beat.get("treatment", "")).lower() == "pause-guess" or str(beat.get("act", "")).lower() == "pause-guess":
            c = cues_by_id.get(beat["id"])
            if c:
                pg_windows.append((float(c["speechEnd"]), float(c["end"])))

    with tempfile.TemporaryDirectory() as td:
        premix = Path(td) / "premix.wav"
        fade_out_start = max(0.0, total_dur - 2.0)

        if bgm_path and bgm_path.exists():
            vol_expr = f"{args.bgm_vol:.3f}"
            for w0, w1 in pg_windows:
                vol_expr = f"if(between(t,{w0:.2f},{w1:.2f}),{args.bgm_vol * 0.5:.3f},{vol_expr})"
            fc = (
                f"[0:a]aformat=sample_rates={SR}:channel_layouts=stereo,asplit=2[v_mix][v_sc];"
                f"[1:a]aformat=sample_rates={SR}:channel_layouts=stereo,volume=0.85[sfx];"
                f"[2:a]atrim=0:{total_dur:.3f},asetpts=PTS-STARTPTS,"
                f"aformat=sample_rates={SR}:channel_layouts=stereo,"
                f"volume='{vol_expr}':eval=frame,"
                f"afade=t=in:st=0:d=0.6,afade=t=out:st={fade_out_start:.3f}:d=2.0[bgm_pre];"
                f"[bgm_pre][v_sc]sidechaincompress=threshold=0.02:ratio=9:attack=60:release=320:makeup=1[bgm_ducked];"
                f"[v_mix][bgm_ducked][sfx]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.95[out]"
            )
            subprocess.run(
                [
                    "ffmpeg", "-y", "-loglevel", "error",
                    "-i", str(voice_path),
                    "-i", str(sfx_bus),
                    "-stream_loop", "-1", "-i", str(bgm_path),
                    "-filter_complex", fc,
                    "-map", "[out]",
                    "-t", f"{total_dur:.3f}",
                    "-ar", str(SR), "-c:a", "pcm_s16le",
                    str(premix),
                ],
                check=True,
            )
        else:
            fc = (
                f"[0:a]aformat=sample_rates={SR}:channel_layouts=stereo[v_mix];"
                f"[1:a]aformat=sample_rates={SR}:channel_layouts=stereo,volume=0.85[sfx];"
                f"[v_mix][sfx]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[out]"
            )
            subprocess.run(
                [
                    "ffmpeg", "-y", "-loglevel", "error",
                    "-i", str(voice_path),
                    "-i", str(sfx_bus),
                    "-filter_complex", fc,
                    "-map", "[out]",
                    "-t", f"{total_dur:.3f}",
                    "-ar", str(SR), "-c:a", "pcm_s16le",
                    str(premix),
                ],
                check=True,
            )

        loudness = run_loudnorm_two_pass(premix, master_path)

    wired = wire_index_html(proj, total_dur) if args.wire_html else False
    print(
        json.dumps(
            {
                "ok": True,
                "master": str(master_path),
                "totalDuration": total_dur,
                "sfxPlaced": sfx_count,
                "bgm": bgm_path.name if bgm_path else None,
                "loudness": loudness,
                "wiredHtml": wired,
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
