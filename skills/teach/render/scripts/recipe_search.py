#!/usr/bin/env python3
"""Search the bundled viral educational video recipe library (assets/data/viral-recipes.jsonl)."""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

RECIPES_PATH = Path(__file__).resolve().parent.parent / "assets" / "data" / "viral-recipes.jsonl"


def load_recipes() -> list[dict]:
    items = []
    with RECIPES_PATH.open("r", encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if line:
                items.append(json.loads(line))
    return items


def score_recipe(item: dict, tokens: list[str]) -> int:
    if not tokens:
        return 1
    haystack = json.dumps(item, ensure_ascii=False).lower()
    score = 0
    for tok in tokens:
        if tok in haystack:
            score += 2
        if tok in item.get("id", "").lower() or tok in item.get("title", "").lower():
            score += 3
        if any(tok in tag.lower() for tag in item.get("best_for", [])):
            score += 4
    return score


def main() -> int:
    parser = argparse.ArgumentParser(description="Search local viral teaching video recipes.")
    parser.add_argument("query", nargs="*", help="Search keywords (e.g. morph, misconception, zoom, recursion)")
    parser.add_argument("--category", default="", help="Filter by category (hook, morph, proof, transition, pedagogy, data, code, 3d)")
    parser.add_argument("--archetype", default="", help="Filter by visual archetype")
    parser.add_argument("--limit", type=int, default=5, help="Maximum matches to print")
    parser.add_argument("--stats", action="store_true", help="Print dataset statistics")
    parser.add_argument("--json", action="store_true", help="Output JSON")
    args = parser.parse_args()

    recipes = load_recipes()
    if args.stats:
        cats = Counter(r.get("category", "unknown") for r in recipes)
        archs = Counter(r.get("archetype", "unknown") for r in recipes)
        out = {"total": len(recipes), "categories": dict(cats), "archetypes": dict(archs)}
        print(json.dumps(out, indent=2))
        return 0

    tokens = [t.lower() for q in args.query for t in q.split() if t.strip()]
    filtered = []
    for r in recipes:
        if args.category and r.get("category") != args.category:
            continue
        if args.archetype and r.get("archetype") != args.archetype:
            continue
        sc = score_recipe(r, tokens)
        if sc > 0:
            filtered.append((sc, r))
    filtered.sort(key=lambda pair: (-pair[0], pair[1]["id"]))
    top = [r for _, r in filtered[: args.limit]]

    if args.json:
        print(json.dumps(top, indent=2))
        return 0

    if not top:
        print("No matching recipes found.")
        return 0

    for idx, r in enumerate(top, 1):
        print(f"{idx}. [{r['category']}] {r['title']} ({r['id']})  archetype={r['archetype']}  ~{r['duration_s']}s")
        print(f"   Summary: {r['summary']}")
        print(f"   Timing:  {r['recipe']['timing']}")
        print(f"   Ease:    {r['recipe']['ease']} | Sound: {r['recipe']['sound']}")
        print(f"   Best for: {', '.join(r.get('best_for', []))}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
