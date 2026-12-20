#!/usr/bin/env python3
"""Review a teaching sequence at 360px wide, not just the first frame of each clip.

Columns: entry, middle of speech, landing, last readable frame. Use --beats to
proof a subset before animating the rest; use --mp4 to inspect actual delivery.
"""

import argparse
import json
import subprocess
import tempfile
from pathlib import Path


def sample_rows(cues, selected):
    rows = []
    frame = 1 / cues["fps"]
    for index, beat in enumerate(cues["beats"]):
        if selected and beat["id"] not in selected:
            continue
        start = beat["start"]
        end = min(beat["end"], cues["totalDuration"])
        speech_end = min(beat.get("speechEnd", end), end)
        if not 0 <= start < speech_end <= end:
            raise ValueError(f"Invalid timing for {beat['id']}")
        mid = (start + speech_end) / 2
        times = [0 if index == 0 else min(start + .15, mid), mid,
                 max(mid, speech_end - .30), max(mid, end - 2 * frame)]
        rows.append((beat["id"], [round(t, 3) for t in times]))
    missing = selected.difference(bid for bid, _ in rows)
    if not rows or missing:
        raise ValueError(f"No cues for: {sorted(missing) or 'project'}")
    return rows


def snapshot(project, times, out):
    elements = out / "elements.json"
    cmd = ["hyperframes", "snapshot", str(project), "--at", ",".join(map(str, times)),
           "--no-end", "--elements", str(elements), "-o", str(out / "frames"), "--json"]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)
    frames = json.loads(elements.read_text())["frames"]
    return {round(f["time"], 3): f for f in frames}


def decode(mp4, times, out):
    frames = {}
    for index, t in enumerate(times):
        path = out / f"decoded-{index:03}.png"
        subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-i", str(mp4),
                        "-frames:v", "1", str(path)], check=True)
        if not path.is_file():
            raise ValueError(f"No decoded frame at {t}s: verify MP4 duration")
        frames[t] = {"path": path}
    return frames


def audit_landing(frame, expected):
    # HyperFrames reports normalized text boxes, not font sizes or SVG path bounds.
    labels = [e for e in frame["elements"] if e["kind"] == "text" and e.get("label")]
    scale = 360 * frame["height"] / frame["width"]
    tiny = [e["label"] for e in labels if (e["box"][3] - e["box"][1]) * scale < 9]
    failures = []
    for selector, wanted in expected.items():
        actual = [e["label"].strip() for e in labels if e["selector"] == selector]
        if not selector.startswith("#") or selector == "#caption-line" or actual != [str(wanted)]:
            failures.append(f"{selector}: expected {wanted!r}, saw {actual!r}")
    return tiny, failures


def make_sheet(rows, frames, path):
    from PIL import Image, ImageDraw

    with Image.open(frames[rows[0][1][0]]["path"]) as first:
        height = round(360 * first.height / first.width)
    sheet = Image.new("RGB", (4 * 368, len(rows) * (height + 30)), "#27282b")
    draw = ImageDraw.Draw(sheet)
    for i, (bid, times) in enumerate(rows):
        y = i * (height + 30)
        for j, (role, t) in enumerate(zip(("entry", "middle", "landing", "hold"), times)):
            x = j * 368 + 4
            draw.text((x, y + 5), f"{bid}   {role}   {t:.3f}s", fill="white")
            with Image.open(frames[t]["path"]) as im:
                sheet.paste(im.resize((360, height), Image.Resampling.LANCZOS), (x, y + 24))
    sheet.save(path, quality=95, subsampling=0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("--beats", help="Comma-separated beat IDs; default all")
    parser.add_argument("--mp4", type=Path, help="Review decoded video instead of the DOM")
    args = parser.parse_args()
    project = args.project.resolve()
    cues = json.loads((project / "cues.json").read_text())
    beats = json.loads((project / "beats.json").read_text())["beats"]
    if [b["id"] for b in cues["beats"]] != [b["id"] for b in beats]:
        parser.error("Beat IDs changed; regenerate cues.json first")
    expected = {b["id"]: b.get("expectText", {}) for b in beats}
    rows = sample_rows(cues, set(args.beats.split(",")) if args.beats else set())
    times = sorted({t for _, row in rows for t in row})
    base = project / ".hyperframes" / "artifacts"
    base.mkdir(parents=True, exist_ok=True)
    out = Path(tempfile.mkdtemp(prefix="delivery-" if args.mp4 else "proof-", dir=base))
    frames = decode(args.mp4, times, out) if args.mp4 else snapshot(project, times, out)
    if sorted(frames) != times:
        parser.error(f"Snapshot timestamps incomplete; inspect {out}")
    from PIL import Image
    with Image.open(frames[times[0]]["path"]) as first:
        page = 3 if first.height > first.width else 8
    for offset in range(0, len(rows), page):
        sheet = out / f"phone-{1 + offset // page:02}.jpg"
        make_sheet(rows[offset:offset + page], frames, sheet)
        print(f"OPEN {sheet}")
    failures = []
    if not args.mp4:
        for bid, times in rows:
            tiny, errors = audit_landing(frames[times[2]], expected[bid])
            if tiny:
                print(f"REVIEW {bid} at {times[2]}s: text boxes under 9px at phone width: {tiny}")
            failures.extend(f"{bid} at {times[2]}s: {msg}" for msg in errors)
    for error in failures:
        print(f"FAIL {error}")
    print("Inspect the images. Text matches do not verify the drawing, explanation or pacing.")
    return int(bool(failures))


if __name__ == "__main__":
    raise SystemExit(main())
