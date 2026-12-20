#!/usr/bin/env python3
"""Gate 1: check a teaching plan, not the truth of its claims or its visual quality.

Checks:
- facts.md, SPEC.md, and beats.json exist and are non-empty.
- Every beat has required structural fields (id, scene, act, layout, treatment, spoken/display).
- One Thing per Term: termMap entries define worldObject + worldVerb; every onScreenTerm
  is mapped and spoken aloud by the time it appears; zero technical jargon in sentence 1.
- Reality Map: requires realityMap entries (realThing, visualForm, invariant).
- Minimalist Expressiveness Floor (anti-slideshow without rigid variety-show bloat):
  * Static-card layouts <= 1/3 and never repeated adjacently.
  * Continuous single-stage layouts (one-stage, growing-diagram, shared-axis, reframe-stage)
    ARE allowed across consecutive beats so minimalist models can evolve smoothly without cuts.
  * For >= 5-beat films: requires >= 1
    state change or spatial transformation (state-trace, morph, contact-mechanism, axis-rescale,
    zoom-reframe, zoom-through, zoom-isolation).
  * Optional pause-guess beats must still provide pauseAfterSec >= 2.8.
- Camera Grammar: blocks 3 consecutive inward zoom beats (push/punch) and flags excessive
  accent camera moves (punch/slam/whip > 1/3).
- Copy discipline: flags over-dense beats, banned hype words, and unverified absolute claims.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

STATIC_LAYOUTS = {"card", "side-by-side", "title-card", "bullets", "slide"}
CONTINUOUS_LAYOUTS = {
    "one-stage",
    "growing-diagram",
    "shared-axis",
    "reframe-stage",
    "world-canvas",
    "continuous-stage",
}
CONTINUOUS_TRANSFORMS = {
    "morph",
    "contact-mechanism",
    "axis-rescale",
    "state-trace",
    "controlled-comparison",
    "zoom-reframe",
    "zoom-through",
    "zoom-isolation",
}
SIGNATURE_TREATMENTS = CONTINUOUS_TRANSFORMS | {
    "polarity-flip",
    "misconception-strike",
    "visual-stat-proof",
    "kinetic-statement",
    "pause-guess",
    "visual-callback",
    "postcard-recap",
}
INWARD_CAMERAS = {"push", "punch"}
ACCENT_CAMERAS = {"punch", "slam", "whip"}
BANNED_HYPE = {
    "unlock",
    "seamless",
    "seamlessly",
    "supercharge",
    "game-changer",
    "revolutionize",
    "effortless",
    "effortlessly",
}
ABSOLUTE_WORDS = [
    r"\balways\b",
    r"\bnever\b",
    r"\bimpossible\b",
    r"\bforever\b",
    r"\b100%\b",
    r"\u6c38\u8fdc",
    r"\u7edd\u5bf9",
    r"\u4e0d\u53ef\u80fd",
]
CJK_RE = re.compile(r"[\u4e00-\u9fff]")


def normalize(text: str) -> str:
    return re.sub(r"[^a-z0-9\u4e00-\u9fff]+", "", text.lower())


def first_sentence(text: str) -> str:
    parts = re.split(r"[.!?;\u3002\uff01\uff1f]+", text.strip())
    return parts[0] if parts else text


def count_units(text: str) -> tuple[int, int]:
    cjk = len(CJK_RE.findall(text))
    non_cjk = CJK_RE.sub(" ", text)
    en_words = len(re.findall(r"[A-Za-z0-9_]+", non_cjk))
    return en_words, cjk


def main() -> int:
    parser = argparse.ArgumentParser(description="Gate 1: validate facts.md, SPEC.md, and beats.json.")
    parser.add_argument("project", help="HyperFrames project directory")
    parser.add_argument("--json", action="store_true", help="Emit structured JSON report")
    args = parser.parse_args()

    proj = Path(args.project).resolve()
    blocks: list[dict] = []
    reviews: list[dict] = []

    def add_block(code: str, msg: str, beat_id: str = "") -> None:
        blocks.append({"severity": "BLOCK", "code": code, "beat": beat_id, "message": msg})

    def add_review(code: str, msg: str, beat_id: str = "") -> None:
        reviews.append({"severity": "REVIEW", "code": code, "beat": beat_id, "message": msg})

    for req in ("facts.md", "SPEC.md", "beats.json"):
        p = proj / req
        if not p.exists() or p.stat().st_size < 20:
            add_block("missing_artifact", f"Required planning artifact missing or empty: {req}")

    beats_path = proj / "beats.json"
    if not beats_path.exists():
        report = {"ok": False, "blocks": blocks, "reviews": reviews}
        print(json.dumps(report, indent=2) if args.json else f"FAIL: {blocks[0]['message']}")
        return 1

    try:
        data = json.loads(beats_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        add_block("invalid_json", f"beats.json parse error: {exc}")
        report = {"ok": False, "blocks": blocks, "reviews": reviews}
        print(json.dumps(report, indent=2) if args.json else f"FAIL: invalid beats.json: {exc}")
        return 1

    beats = data.get("beats", [])
    term_map = data.get("termMap", [])
    reality_map = data.get("realityMap", [])
    silent = bool(data.get("silent", False))

    if not isinstance(beats, list) or len(beats) == 0:
        add_block("empty_beats", "beats.json must contain a non-empty 'beats' array.")

    # Validate One Thing per Term map
    mapped_terms: dict[str, dict] = {}
    for entry in term_map:
        term = str(entry.get("term", "")).strip()
        w_obj = str(entry.get("worldObject", "")).strip()
        w_verb = str(entry.get("worldVerb", "")).strip()
        if not term or not w_obj or not w_verb:
            add_block("incomplete_term_map", f"termMap entry must define term, worldObject, and worldVerb: {entry}")
            continue
        mapped_terms[normalize(term)] = entry

    # Validate Reality Map (isomorphic visual mapping)
    if not isinstance(reality_map, list) or len(reality_map) == 0:
        add_block(
            "missing_reality_map",
            "Add 'realityMap' entries ({realThing, visualForm, invariant}) so every visual keeps an isomorphic truth.",
        )
    else:
        for entry in reality_map:
            rt = str(entry.get("realThing", "")).strip()
            vf = str(entry.get("visualForm", "")).strip()
            inv = str(entry.get("invariant", "")).strip()
            if not rt or not vf or not inv:
                add_block(
                    "incomplete_reality_map",
                    f"realityMap entry must define realThing, visualForm, and invariant: {entry}",
                )

    seen_ids: set[str] = set()
    spoken_so_far_norm = ""
    static_count = 0
    prev_layout = None
    treatments_seen: set[str] = set()
    inward_streak = 0
    accent_cam_count = 0

    for idx, b in enumerate(beats):
        bid = str(b.get("id", f"index_{idx}")).strip()
        if bid in seen_ids:
            add_block("duplicate_beat_id", f"Duplicate beat id '{bid}'", bid)
        seen_ids.add(bid)

        for field in ("id", "scene", "act", "layout", "treatment"):
            if not str(b.get(field, "")).strip():
                add_block("missing_beat_field", f"Beat '{bid}' is missing required field '{field}'.", bid)

        spoken = str(b.get("spoken", "") or b.get("display", "")).strip()
        if not spoken:
            add_block("empty_copy", f"Beat '{bid}' has no spoken or display text.", bid)

        layout = str(b.get("layout", "")).strip().lower()
        treatment = str(b.get("treatment", "")).strip().lower()
        act = str(b.get("act", "")).strip().lower()
        camera = str(b.get("camera", "")).strip().lower()

        treatments_seen.add(treatment)
        if layout in STATIC_LAYOUTS:
            static_count += 1

        # Allow consecutive beats on a continuous single stage; block consecutive static or non-continuous duplicates
        if prev_layout and layout == prev_layout:
            if layout in STATIC_LAYOUTS:
                add_block("adjacent_duplicate_static_layout", f"Beat '{bid}' repeats static layout '{layout}'.", bid)
            elif layout not in CONTINUOUS_LAYOUTS:
                add_block(
                    "adjacent_duplicate_layout",
                    f"Beat '{bid}' repeats non-continuous layout '{layout}'. Use a continuous stage ('one-stage') or vary layout.",
                    bid,
                )
        prev_layout = layout

        # Camera grammar checks
        if camera in INWARD_CAMERAS:
            inward_streak += 1
            if inward_streak >= 3:
                add_block(
                    "consecutive_inward_camera",
                    f"Beat '{bid}' triggers 3 consecutive inward camera zooms ({camera}); break with hold, glide, or pull.",
                    bid,
                )
        else:
            inward_streak = 0
        if camera in ACCENT_CAMERAS:
            accent_cam_count += 1

        # First sentence jargon check
        if idx == 0 and mapped_terms:
            s1_norm = normalize(first_sentence(spoken))
            for norm_term, entry in mapped_terms.items():
                if norm_term and len(norm_term) >= 3 and norm_term in s1_norm:
                    add_block(
                        "jargon_in_line_1",
                        f"Opening sentence contains technical term '{entry['term']}'. Ground in everyday intuition first.",
                        bid,
                    )

        spoken_so_far_norm += normalize(spoken) + normalize(str(b.get("tts_text", "")))

        # Check every on-screen term is mapped and spoken
        for raw_term in b.get("onScreenTerms", []):
            nt = normalize(str(raw_term))
            if not nt:
                continue
            if nt not in mapped_terms:
                add_block("unmapped_term", f"On-screen term '{raw_term}' is missing from termMap (One Thing per Term).", bid)
            if not silent and nt not in spoken_so_far_norm:
                add_block("unspoken_screen_term", f"On-screen term '{raw_term}' appears before being spoken aloud.", bid)

        # Optional tests for concrete readouts on the rendered landing frame.
        expected = b.get("expectText", {})
        if not isinstance(expected, dict) or any(
            not re.fullmatch(r"#[A-Za-z_][\w-]*", key) or key == "#caption-line"
            or not isinstance(value, str) or not value.strip() for key, value in expected.items()
        ):
            add_block("invalid_expect_text", 'Use expectText: {"#readout": "42"} with visible non-caption element IDs.', bid)

        if idx == 0:
            en, cjk = count_units(first_sentence(spoken))
            if en / 3 + cjk / 5 > 3.5:
                add_review("slow_hook", "Lead with a visible contradiction or prediction before the setup. Check the first 3s.", bid)
        if len(b.get("sfx", [])) > 1:
            add_review("busy_sound", "Keep only impacts that distinguish state changes, not every spoken term.", bid)

        # Pacing density check
        en_w, cjk_c = count_units(spoken)
        if en_w / 3 + cjk_c / 5 > 8:
            add_review("dense_beat", f"Beat '{bid}' has {en_w} EN words / {cjk_c} CJK chars; consider splitting into 2 beats.", bid)

        # Banned marketing hype check
        low = spoken.lower()
        for hype in BANNED_HYPE:
            if re.search(rf"\b{re.escape(hype)}\b", low):
                add_block("banned_hype_word", f"Beat '{bid}' uses banned hype word '{hype}'.", bid)

        # Absolute word review check
        for pat in ABSOLUTE_WORDS:
            if re.search(pat, spoken, re.IGNORECASE):
                add_review("absolute_claim", f"Beat '{bid}' uses absolute phrasing matching /{pat}/; confirm exact truth in facts.md.", bid)

        # Optional Pause-to-Guess hold check (enforced whenever pause-guess is used)
        if treatment == "pause-guess" or act == "pause-guess":
            hold = float(b.get("pauseAfterSec", 0))
            if hold < 2.8:
                add_block("short_pause_guess", f"Pause-to-Guess beat '{bid}' must set pauseAfterSec >= 2.8 (found {hold}).", bid)

    # Global minimalist expressiveness & camera grammar checks
    n = len(beats)
    if n >= 3 and static_count / n > (1.0 / 3.0 + 1e-6):
        add_block(
            "static_card_cap_exceeded",
            f"Static-card layouts used on {static_count}/{n} beats (> 33.3% cap).",
        )

    if n >= 4 and accent_cam_count / n > (1.0 / 3.0 + 1e-6):
        add_review(
            "excessive_camera_accents",
            f"Accent camera moves (punch/slam/whip) used on {accent_cam_count}/{n} beats (> 33%); reserve fast moves for key reveals.",
        )

    matched_signatures = sorted(treatments_seen & SIGNATURE_TREATMENTS)
    matched_transforms = sorted(treatments_seen & CONTINUOUS_TRANSFORMS)
    if n >= 5 and not matched_transforms:
        add_block(
            "missing_spatial_transform",
            f"Films with >= 5 beats need one state change or transformation ({', '.join(sorted(CONTINUOUS_TRANSFORMS))}).",
        )

    report = {
        "ok": len(blocks) == 0,
        "beatCount": n,
        "termCount": len(mapped_terms),
        "realityMapCount": len(reality_map) if isinstance(reality_map, list) else 0,
        "staticCardRatio": round(static_count / max(1, n), 3),
        "signatureTreatments": matched_signatures,
        "continuousTransforms": matched_transforms,
        "blockCount": len(blocks),
        "reviewCount": len(reviews),
        "blocks": blocks,
        "reviews": reviews,
    }

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        status = "PASS" if report["ok"] else "FAIL"
        print(
            f"[Gate 1 script_check] {status}: {n} beats, {len(mapped_terms)} terms, "
            f"{report['realityMapCount']} reality-map entries, {len(blocks)} BLOCK(s), {len(reviews)} REVIEW(s)"
        )
        for item in blocks + reviews:
            loc = f" [{item['beat']}]" if item["beat"] else ""
            print(f"  {item['severity']} ({item['code']}){loc}: {item['message']}")

    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
