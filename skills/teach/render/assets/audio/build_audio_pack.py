#!/usr/bin/env python3
"""Generate crisp, physically-modeled Foley SFX variants and musical stereo BGM stems.

All SFX are saved as 44.1 kHz 16-bit mono WAV with zero encoder delay and a
pre-measured transient onset table in sfx/manifest.json.
All BGM stems are saved as 192 kbps stereo MP3 loops with BPM and beat grids in
bgm/manifest.json.
"""

from __future__ import annotations

import json
import math
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np
from scipy import signal

SR = 44100


def write_wav_mono(path: Path, samples: np.ndarray) -> None:
    peak = float(np.max(np.abs(samples))) if samples.size else 1.0
    if peak > 0.96:
        samples = samples * (0.94 / peak)
    pcm = np.clip(samples * 32767.0, -32768, 32767).astype(np.int16)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def write_mp3_stereo(path: Path, left: np.ndarray, right: np.ndarray) -> None:
    stereo = np.stack([left, right], axis=1)
    peak = float(np.max(np.abs(stereo))) if stereo.size else 1.0
    if peak > 0.92:
        stereo = stereo * (0.90 / peak)
    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_path = Path(tmp.name)
    try:
        with wave.open(str(tmp_path), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(pcm.tobytes())
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-i", str(tmp_path),
                "-c:a", "libmp3lame", "-b:a", "192k", "-ar", str(SR),
                str(path),
            ],
            check=True,
        )
    finally:
        tmp_path.unlink(missing_ok=True)


def bandpass(x: np.ndarray, lo: float, hi: float, order: int = 3) -> np.ndarray:
    nyq = SR * 0.5
    sos = signal.butter(order, [max(20.0, lo) / nyq, min(nyq - 50.0, hi) / nyq], btype="band", output="sos")
    return signal.sosfilt(sos, x)


def lowpass(x: np.ndarray, cutoff: float, order: int = 3) -> np.ndarray:
    nyq = SR * 0.5
    sos = signal.butter(order, min(nyq - 50.0, max(30.0, cutoff)) / nyq, btype="low", output="sos")
    return signal.sosfilt(sos, x)


def highpass(x: np.ndarray, cutoff: float, order: int = 3) -> np.ndarray:
    nyq = SR * 0.5
    sos = signal.butter(order, max(20.0, cutoff) / nyq, btype="high", output="sos")
    return signal.sosfilt(sos, x)


def measure_onset_sec(samples: np.ndarray) -> float:
    win = int(SR * 0.005)
    hop = int(SR * 0.002)
    rms = []
    for i in range(0, max(1, len(samples) - win), hop):
        seg = samples[i : i + win]
        rms.append(float(np.sqrt(np.mean(seg * seg) + 1e-12)))
    if not rms:
        return 0.0
    peak = max(rms)
    thresh = peak * 0.35
    for idx, val in enumerate(rms):
        if val >= thresh:
            return round((idx * hop) / SR, 4)
    return 0.0


def gen_whoosh(seed: int, dur: float, f_lo: float, f_hi: float) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = rng.standard_normal(n)
    # Time-varying air sweep via overlapping bands
    env = np.sin(np.pi * (t / dur) ** 0.72) ** 1.8
    low_air = bandpass(noise, f_lo, f_lo * 2.2) * np.exp(-((t - dur * 0.36) / (dur * 0.25)) ** 2)
    mid_air = bandpass(noise, f_lo * 2.0, f_hi) * np.exp(-((t - dur * 0.48) / (dur * 0.22)) ** 2)
    hi_air = bandpass(noise, f_hi * 0.7, min(12000, f_hi * 2.5)) * np.exp(-((t - dur * 0.55) / (dur * 0.16)) ** 2)
    body = np.sin(2 * np.pi * (95 + 110 * np.exp(-((t - dur * 0.45) / (dur * 0.25)) ** 2)) * t) * 0.14
    out = (0.55 * low_air + 0.75 * mid_air + 0.35 * hi_air + body) * env
    return out * 0.75


def gen_pop(seed: int, base_hz: float, sweep_hz: float) -> np.ndarray:
    rng = np.random.default_rng(seed)
    dur = 0.16
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    freq = base_hz + sweep_hz * np.exp(-t * 48.0)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    env = (1 - np.exp(-t * 450.0)) * np.exp(-t * 32.0)
    thump = np.sin(phase) * env
    click = bandpass(rng.standard_normal(n), 1400, 4200) * np.exp(-t * 180.0) * 0.22
    return (thump + click) * 0.8


def gen_click(seed: int, center_hz: float) -> np.ndarray:
    rng = np.random.default_rng(seed)
    dur = 0.08
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    impulse = bandpass(rng.standard_normal(n), center_hz * 0.6, center_hz * 1.8) * np.exp(-t * 210.0)
    wood = np.sin(2 * np.pi * center_hz * 0.52 * t) * np.exp(-t * 140.0) * 0.35
    return (impulse * 0.85 + wood) * 0.82


def gen_keytick(seed: int, center_hz: float) -> np.ndarray:
    rng = np.random.default_rng(seed)
    dur = 0.055
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    snap = bandpass(rng.standard_normal(n), center_hz * 0.8, min(11000, center_hz * 2.3)) * np.exp(-t * 260.0)
    body = np.sin(2 * np.pi * (center_hz * 0.28) * t) * np.exp(-t * 190.0) * 0.25
    return (snap + body) * 0.65


def gen_marker(seed: int, dur: float) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    felt = bandpass(rng.standard_normal(n), 900, 3800)
    grit = bandpass(rng.standard_normal(n), 3200, 7600) * (0.6 + 0.4 * np.sin(2 * np.pi * 18.0 * t))
    env = (1 - np.exp(-t * 55.0)) * (1 - np.exp(-(dur - t) * 40.0))
    return (felt * 0.55 + grit * 0.35) * env * 0.65


def gen_paper(seed: int, dur: float) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    crisp = bandpass(rng.standard_normal(n), 1500, 6800)
    rustle = bandpass(rng.standard_normal(n), 400, 1400)
    env = np.exp(-((t - 0.06) / 0.045) ** 2) + 0.55 * np.exp(-((t - 0.14) / 0.075) ** 2)
    return (crisp * 0.7 + rustle * 0.4) * env * 0.72


def gen_tick(seed: int, hz: float) -> np.ndarray:
    rng = np.random.default_rng(seed)
    dur = 0.09
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    escapement = np.sin(2 * np.pi * hz * t) * np.exp(-t * 95.0)
    overtone = np.sin(2 * np.pi * hz * 2.41 * t) * np.exp(-t * 150.0) * 0.42
    transient = bandpass(rng.standard_normal(n), 2200, 6500) * np.exp(-t * 240.0) * 0.35
    return (escapement + overtone + transient) * 0.76


def gen_sub_drop(seed: int, start_hz: float, end_hz: float) -> np.ndarray:
    rng = np.random.default_rng(seed)
    dur = 0.95
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    freq = end_hz + (start_hz - end_hz) * np.exp(-t * 5.2)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    sub = np.sin(phase) * (1 - np.exp(-t * 180.0)) * np.exp(-t * 3.1)
    punch = bandpass(rng.standard_normal(n), 110, 850) * np.exp(-t * 45.0) * 0.45
    return (sub * 0.9 + punch) * 0.88


def gen_riser(seed: int, dur: float) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    p = t / dur
    freq = 160.0 * (2.0 ** (2.6 * p))
    phase = 2 * np.pi * np.cumsum(freq) / SR
    shimmer = (np.sin(phase) + 0.5 * np.sin(phase * 1.5)) * (p ** 2.1) * 0.38
    air = bandpass(rng.standard_normal(n), 600, 5200) * (p ** 2.4) * 0.52
    tail_cut = np.where(t > dur - 0.03, (dur - t) / 0.03, 1.0)
    return (shimmer + air) * np.clip(tail_cut, 0, 1) * 0.85


def gen_chime_resolve(seed: int, notes: list[float]) -> np.ndarray:
    dur = 1.15
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    out = np.zeros(n)
    for idx, hz in enumerate(notes):
        delay = idx * 0.038
        td = np.maximum(0.0, t - delay)
        active = (t >= delay).astype(float)
        env = active * (1 - np.exp(-td * 160.0)) * np.exp(-td * 3.4)
        tone = np.sin(2 * np.pi * hz * td) + 0.32 * np.sin(2 * np.pi * hz * 2.0 * td) * np.exp(-td * 6.0)
        out += tone * env * (0.45 / len(notes) * 2.2)
    return lowpass(out, 6800) * 0.82


def gen_error_buzz(seed: int, hz: float) -> np.ndarray:
    rng = np.random.default_rng(seed)
    dur = 0.32
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    env = (1 - np.exp(-t * 140.0)) * np.exp(-t * 9.5)
    # Soft muted double-pulse dissonance (never harsh alarm)
    pulse = 0.65 + 0.35 * np.cos(2 * np.pi * 12.0 * t)
    body = np.sin(2 * np.pi * hz * t) + 0.65 * np.sin(2 * np.pi * hz * 1.06 * t) + 0.25 * np.sin(2 * np.pi * hz * 2.0 * t)
    thud = lowpass(rng.standard_normal(n), 420) * np.exp(-t * 30.0) * 0.3
    return lowpass((body * pulse * env * 0.45 + thud), 1800) * 0.82


def build_sfx_pack(sfx_dir: Path) -> dict:
    specs = {
        "whoosh": [
            ("whoosh_1.wav", gen_whoosh(101, 0.34, 240, 2200)),
            ("whoosh_2.wav", gen_whoosh(102, 0.42, 180, 1800)),
            ("whoosh_3.wav", gen_whoosh(103, 0.28, 320, 2900)),
            ("whoosh_4.wav", gen_whoosh(104, 0.48, 150, 1600)),
        ],
        "pop": [
            ("pop_1.wav", gen_pop(201, 220, 520)),
            ("pop_2.wav", gen_pop(202, 260, 580)),
            ("pop_3.wav", gen_pop(203, 195, 480)),
            ("pop_4.wav", gen_pop(204, 295, 620)),
        ],
        "click": [
            ("click_1.wav", gen_click(301, 2200)),
            ("click_2.wav", gen_click(302, 2750)),
            ("click_3.wav", gen_click(303, 1850)),
        ],
        "keytick": [
            ("keytick_1.wav", gen_keytick(401, 3100)),
            ("keytick_2.wav", gen_keytick(402, 3600)),
            ("keytick_3.wav", gen_keytick(403, 2650)),
        ],
        "marker": [
            ("marker_1.wav", gen_marker(501, 0.34)),
            ("marker_2.wav", gen_marker(502, 0.42)),
        ],
        "paper": [
            ("paper_1.wav", gen_paper(601, 0.28)),
            ("paper_2.wav", gen_paper(602, 0.32)),
        ],
        "tick": [
            ("tick_1.wav", gen_tick(701, 1480)),
            ("tick_2.wav", gen_tick(702, 1720)),
        ],
        "sub_drop": [
            ("sub_drop_1.wav", gen_sub_drop(801, 128, 42)),
            ("sub_drop_2.wav", gen_sub_drop(802, 112, 36)),
        ],
        "riser": [
            ("riser_1.wav", gen_riser(901, 1.1)),
            ("riser_2.wav", gen_riser(902, 1.4)),
        ],
        "chime_resolve": [
            ("chime_resolve_1.wav", gen_chime_resolve(1001, [523.25, 659.25, 783.99])),
            ("chime_resolve_2.wav", gen_chime_resolve(1002, [440.0, 554.37, 659.25])),
        ],
        "error_buzz": [
            ("error_buzz_1.wav", gen_error_buzz(1101, 155)),
            ("error_buzz_2.wav", gen_error_buzz(1102, 138)),
        ],
    }
    manifest: dict[str, list[dict]] = {}
    for category, items in specs.items():
        manifest[category] = []
        for filename, samples in items:
            out_path = sfx_dir / filename
            write_wav_mono(out_path, samples)
            dur = round(len(samples) / SR, 4)
            onset = measure_onset_sec(samples)
            if category == "riser":
                onset = round(max(0.0, dur - 0.04), 4)
            manifest[category].append(
                {
                    "file": filename,
                    "durationSec": dur,
                    "onsetSec": onset,
                    "alignMode": "peak" if category == "riser" else "transient",
                }
            )
    (sfx_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return manifest


def synth_bgm_stem(
    seed: int,
    bpm: int,
    bars: int,
    chords_hz: list[list[float]],
    arp_pattern: list[int],
    perc_level: float,
    pad_cutoff: float,
) -> tuple[np.ndarray, np.ndarray, list[float]]:
    rng = np.random.default_rng(seed)
    beat_sec = 60.0 / bpm
    total_beats = bars * 4
    dur = total_beats * beat_sec
    n = int(round(dur * SR))
    t = np.linspace(0, dur, n, endpoint=False)
    left = np.zeros(n)
    right = np.zeros(n)

    bar_sec = 4 * beat_sec
    for bar_idx in range(bars):
        chord = chords_hz[bar_idx % len(chords_hz)]
        b0 = int(round(bar_idx * bar_sec * SR))
        b1 = min(n, int(round((bar_idx + 1) * bar_sec * SR)))
        seg_n = b1 - b0
        st = np.linspace(0, seg_n / SR, seg_n, endpoint=False)
        pad_env = (1 - np.exp(-st * 4.5)) * np.minimum(1.0, (seg_n / SR - st) * 5.0 + 0.15)
        pad_l = np.zeros(seg_n)
        pad_r = np.zeros(seg_n)
        for ni, hz in enumerate(chord):
            detune = 1.0022 if ni % 2 == 0 else 0.9978
            wave_l = np.sin(2 * np.pi * hz * st) + 0.25 * np.sin(2 * np.pi * hz * 2.0 * st)
            wave_r = np.sin(2 * np.pi * hz * detune * st + 0.4) + 0.25 * np.sin(2 * np.pi * hz * 2.0 * detune * st)
            pad_l += wave_l
            pad_r += wave_r
        # Sub-bass root
        bass_hz = chord[0] * 0.5
        bass = np.sin(2 * np.pi * bass_hz * st) * 0.35 * pad_env
        left[b0:b1] += lowpass(pad_l / len(chord), pad_cutoff) * pad_env * 0.30 + bass
        right[b0:b1] += lowpass(pad_r / len(chord), pad_cutoff) * pad_env * 0.30 + bass

        # Gentle rhythmic plucked motif on eighth notes
        step_sec = beat_sec * 0.5
        for step in range(8):
            note_idx = arp_pattern[step % len(arp_pattern)]
            if note_idx < 0:
                continue
            hz = chord[note_idx % len(chord)] * (2.0 if note_idx >= len(chord) else 1.0)
            p0 = b0 + int(round(step * step_sec * SR))
            plen = min(n - p0, int(SR * 0.38))
            if plen <= 0:
                continue
            pt = np.linspace(0, plen / SR, plen, endpoint=False)
            penv = (1 - np.exp(-pt * 220.0)) * np.exp(-pt * 9.5)
            pluck = (np.sin(2 * np.pi * hz * pt) + 0.22 * np.sin(2 * np.pi * hz * 3.0 * pt) * np.exp(-pt * 18.0)) * penv * 0.16
            pan = 0.38 if step % 2 == 0 else 0.62
            left[p0 : p0 + plen] += pluck * (1 - pan) * 1.4
            right[p0 : p0 + plen] += pluck * pan * 1.4

    # Soft pulse percussion (kick + brushed shaker)
    if perc_level > 0:
        for beat in range(total_beats):
            p0 = int(round(beat * beat_sec * SR))
            if beat % 2 == 0:
                klen = min(n - p0, int(SR * 0.16))
                kt = np.linspace(0, klen / SR, klen, endpoint=False)
                kf = 52 + 65 * np.exp(-kt * 32.0)
                kick = np.sin(2 * np.pi * np.cumsum(kf) / SR) * np.exp(-kt * 19.0) * 0.24 * perc_level
                left[p0 : p0 + klen] += kick
                right[p0 : p0 + klen] += kick
            # Subtle brushed off-beat hi-hat
            off = int(round((beat + 0.5) * beat_sec * SR))
            hlen = min(n - off, int(SR * 0.055))
            if hlen > 0:
                ht = np.linspace(0, hlen / SR, hlen, endpoint=False)
                hat = bandpass(rng.standard_normal(hlen), 5500, 10500) * np.exp(-ht * 95.0) * 0.06 * perc_level
                left[off : off + hlen] += hat * 0.9
                right[off : off + hlen] += hat * 1.1

    # Gentle crossfade loop boundary & highpass sub rumble
    left = highpass(left, 34.0)
    right = highpass(right, 34.0)
    fade = int(SR * 0.04)
    ramp = np.linspace(0, 1, fade)
    left[:fade] *= ramp
    right[:fade] *= ramp
    left[-fade:] *= ramp[::-1]
    right[-fade:] *= ramp[::-1]

    beats = [round(i * beat_sec, 4) for i in range(total_beats)]
    return left, right, beats


def build_bgm_pack(bgm_dir: Path) -> dict:
    # Note frequencies in Hz (warm modern educational chords)
    stems = [
        {
            "id": "curious_minimal_110bpm",
            "file": "curious_minimal_110bpm.mp3",
            "bpm": 110,
            "mood": "inquisitive clean pulse for algorithms, architecture, and diagrams",
            "archetypes": ["paper-and-ink-lab", "3b1b-chalkboard"],
            "bars": 16,
            "chords": [
                [220.0, 261.63, 329.63, 392.0],   # Am7
                [174.61, 220.0, 261.63, 329.63],  # Fmaj7
                [130.81, 196.0, 246.94, 329.63],  # Cmaj7
                [196.0, 246.94, 293.66, 392.0],   # G6
            ],
            "arp": [0, 2, 1, 3, 2, -1, 1, 2],
            "perc": 0.65,
            "cutoff": 1450.0,
            "seed": 41,
        },
        {
            "id": "tech_pulse_120bpm",
            "file": "tech_pulse_120bpm.mp3",
            "bpm": 120,
            "mood": "energetic forward-driving 120 BPM electronic pulse for systems and physics",
            "archetypes": ["kurzgesagt-physical", "obsidian-spatial-3d"],
            "bars": 16,
            "chords": [
                [146.83, 220.0, 261.63, 349.23],  # Dm7
                [116.54, 174.61, 220.0, 293.66],  # Bbmaj7
                [130.81, 196.0, 261.63, 329.63],  # C
                [164.81, 196.0, 246.94, 329.63],  # Em7
            ],
            "arp": [0, 1, 2, 3, 1, 2, 3, 4],
            "perc": 0.95,
            "cutoff": 1950.0,
            "seed": 42,
        },
        {
            "id": "editorial_piano_96bpm",
            "file": "editorial_piano_96bpm.mp3",
            "bpm": 96,
            "mood": "warm documentary curiosity for collage stories and trade-off comparisons",
            "archetypes": ["vox-editorial-collage", "paper-and-ink-lab"],
            "bars": 12,
            "chords": [
                [196.0, 246.94, 293.66, 369.99],  # Gmaj7
                [164.81, 196.0, 246.94, 293.66],  # Em7
                [130.81, 164.81, 196.0, 246.94],  # Cmaj7
                [146.83, 220.0, 293.66, 369.99],  # Dadd9
            ],
            "arp": [0, -1, 2, 1, 3, -1, 2, 0],
            "perc": 0.40,
            "cutoff": 1650.0,
            "seed": 43,
        },
        {
            "id": "deep_space_88bpm",
            "file": "deep_space_88bpm.mp3",
            "bpm": 88,
            "mood": "spacious contemplative ambient bed for math proofs and 3D spatial journeys",
            "archetypes": ["3b1b-chalkboard", "obsidian-spatial-3d"],
            "bars": 12,
            "chords": [
                [130.81, 196.0, 246.94, 293.66],  # Cmaj9
                [110.0, 164.81, 246.94, 261.63],  # Am9
                [174.61, 220.0, 261.63, 329.63],  # Fmaj7
                [196.0, 246.94, 293.66, 329.63],  # G6
            ],
            "arp": [0, -1, -1, 2, -1, 3, -1, 1],
            "perc": 0.18,
            "cutoff": 1150.0,
            "seed": 44,
        },
        {
            "id": "warm_resolve_100bpm",
            "file": "warm_resolve_100bpm.mp3",
            "bpm": 100,
            "mood": "friendly clear cadence for approachable concept intuition and recaps",
            "archetypes": ["kurzgesagt-physical", "vox-editorial-collage"],
            "bars": 12,
            "chords": [
                [174.61, 220.0, 261.63, 329.63],  # Fmaj7
                [196.0, 246.94, 293.66, 392.0],   # G6
                [164.81, 196.0, 246.94, 329.63],  # Em7
                [220.0, 261.63, 329.63, 392.0],   # Am7
            ],
            "arp": [0, 2, -1, 3, 1, 2, -1, 0],
            "perc": 0.55,
            "cutoff": 1550.0,
            "seed": 45,
        },
    ]

    manifest = []
    for st in stems:
        l, r, beats = synth_bgm_stem(
            st["seed"], st["bpm"], st["bars"], st["chords"], st["arp"], st["perc"], st["cutoff"]
        )
        out_path = bgm_dir / st["file"]
        write_mp3_stereo(out_path, l, r)
        manifest.append(
            {
                "id": st["id"],
                "file": st["file"],
                "bpm": st["bpm"],
                "durationSec": round(len(l) / SR, 3),
                "mood": st["mood"],
                "archetypes": st["archetypes"],
                "beats": beats,
            }
        )
    (bgm_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return {"stems": manifest}


def main() -> int:
    base = Path(__file__).resolve().parent
    sfx_manifest = build_sfx_pack(base / "sfx")
    bgm_manifest = build_bgm_pack(base / "bgm")
    total_sfx = sum(len(v) for v in sfx_manifest.values())
    print(f"Generated {total_sfx} SFX WAV variants in {base / 'sfx'}")
    print(f"Generated {len(bgm_manifest['stems'])} BGM MP3 stems in {base / 'bgm'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
