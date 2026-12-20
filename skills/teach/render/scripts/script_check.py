#!/usr/bin/env python3
"""Gate 1: Cognitive, factual, and Technique-Floor validation on <project>/beats.json.

Checks:
- facts.md and SPEC.md exist and are non-empty.
- Every beat has required structural fields (id, scene, act, layout, treatment, spoken/display).
- One Thing per Term: termMap entries define worldObject + worldVerb; every onScreenTerm
  is mapped and spoken aloud by the time it appears; zero technical jargon in sentence 1.
- Technique Floor (anti-slideshow): static-card layouts <= 1/3, no adjacent duplicate layouts
  or treatments, and for >=5-beat films enforces >=1 morph, >=1 zoom-through, >=1 misconception-strike
  or visual-stat-proof, >=1 pause-guess (>=2.8s hold), and >=1 postcard-recap.
- Pacing & copy discipline: flags over-dense beats, banned hype words, and unverified absolute claims.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

STATIC_LAYOUTS = {"card", "side-by-side", "title-card", "bullets", "slide"}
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
    en_words = len([w for w in re.split(r"\s+", non_cjk.strip()) if w])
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

    seen_ids: set[str] = set()
    spoken_so_far_norm = ""
    static_count = 0
    prev_layout = None
    prev_treatment = None
    treatments_seen: set[str] = set()
    acts_seen: set[str] = set()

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

        treatments_seen.add(treatment)
        acts_seen.add(act)
        if layout in STATIC_LAYOUTS:
            static_count += 1

        if prev_layout and layout == prev_layout:
            add_block("adjacent_duplicate_layout", f"Beat '{bid}' repeats previous beat's layout '{layout}'.", bid)
        if prev_treatment and treatment == prev_treatment:
            add_block("adjacent_duplicate_treatment", f"Beat '{bid}' repeats previous beat's treatment '{treatment}'.", bid)
        prev_layout, prev_treatment = layout, treatment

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
            if mapped_terms and nt not in mapped_terms:
                add_block("unmapped_term", f"On-screen term '{raw_term}' is missing from termMap (One Thing per Term).", bid)
            if not silent and nt not in spoken_so_far_norm:
                add_block("unspoken_screen_term", f"On-screen term '{raw_term}' appears before being spoken aloud.", bid)

        # Pacing density check
        en_w, cjk_c = count_units(spoken)
        if en_w > 34 or cjk_c > 68:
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

        # Pause-to-guess hold check
        if treatment == "pause-guess" or act == "pause-guess":
            hold = float(b.get("pauseAfterSec", 0))
            if hold < 2.8:
                add_block("short_pause_guess", f"Pause-to-Guess beat '{bid}' must set pauseAfterSec >= 2.8 (found {hold}).", bid)

    # Global Technique Floor checks
    n = len(beats)
    if n >= 3 and static_count / n > (1.0 / 3.0 + 1e-6):
        add_block(
            "static_card_cap_exceeded",
            f"Static-card layouts used on {static_count}/{n} beats (> 33.3% Technique Floor cap).",
        )

    if n >= 5:
        if "morph" not in treatments_seen:
            add_block("missing_morph", "Technique Floor requires at least one beat with treatment 'morph'.")
        if "zoom-through" not in treatments_seen and "zoom-isolation" not in treatments_seen:
            add_block("missing_zoom_through", "Technique Floor requires at least one 'zoom-through' or 'zoom-isolation' beat.")
        if "misconception-strike" not in treatments_seen and "visual-stat-proof" not in treatments_seen:
            add_block("missing_contrast_proof", "Technique Floor requires at least one 'misconception-strike' or 'visual-stat-proof' beat.")
        if "pause-guess" not in treatments_seen and "pause-guess" not in acts_seen:
            add_block("missing_pause_guess", "6-Act arc requires a 'pause-guess' beat with a 3s prediction countdown.")
        if "postcard-recap" not in treatments_seen and "recap" not in acts_seen:
            add_block("missing_postcard_recap", "6-Act arc requires a 'postcard-recap' beat reusing earlier visual frames.")

    report = {
        "ok": len(blocks) == 0,
        "beatCount": n,
        "termCount": len(mapped_terms),
        "staticCardRatio": round(static_count / max(1, n), 3),
        "treatments": sorted(treatments_seen),
        "blockCount": len(blocks),
        "reviewCount": len(reviews),
        "blocks": blocks,
        "reviews": reviews,
    }

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        status = "PASS" if report["ok"] else "FAIL"
        print(f"[Gate 1 script_check] {status}: {n} beats, {len(mapped_terms)} mapped terms, {len(blocks)} BLOCK(s), {len(reviews)} REVIEW(s)")
        for item in blocks + reviews:
            loc = f" [{item['beat']}]" if item["beat"] else ""
            print(f"  {item['severity']} ({item['code']}){loc}: {item['message']}")

    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
