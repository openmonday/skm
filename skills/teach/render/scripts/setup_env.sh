#!/usr/bin/env bash
set -euo pipefail

# One-time local studio setup for teach/render.
# Provisions an isolated Python venv, offline TTS + ASR models, minimalist CJK+Latin fonts,
# offline JS libraries, optional cached minimalist BGM tracks, and verifies bundled CC0 SFX.

CACHE_DIR="${RENDER_CACHE:-${TEACH_RENDER_CACHE:-$HOME/.cache/render}}"
VENV_DIR="$CACHE_DIR/venv"
MODELS_DIR="$CACHE_DIR/models"
FONTS_DIR="$CACHE_DIR/fonts"
VENDOR_DIR="$CACHE_DIR/vendor"
BGM_DIR="$CACHE_DIR/bgm"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

mkdir -p "$MODELS_DIR/kokoro" "$MODELS_DIR/whisper" "$FONTS_DIR" "$VENDOR_DIR" "$BGM_DIR"

echo "[1/6] Checking core binaries (hyperframes, ffmpeg, ffprobe, node, python3)..."
for bin in hyperframes ffmpeg ffprobe node python3; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    echo "ERROR: missing required binary '$bin'." >&2
    if [ "$bin" = "hyperframes" ]; then
      echo "Install with: npm install -g hyperframes" >&2
    elif [ "$bin" = "ffmpeg" ] || [ "$bin" = "ffprobe" ]; then
      echo "Install with: brew install ffmpeg (macOS) or apt install ffmpeg (Linux)" >&2
    fi
    exit 1
  fi
done

echo "[2/6] Verifying HyperFrames headless Chrome..."
hyperframes browser ensure

# Detect HuggingFace reachability and auto-select mirror if direct access fails
if [ -z "${HF_ENDPOINT:-}" ]; then
  if curl -sI --max-time 4 https://huggingface.co >/dev/null 2>&1; then
    export HF_ENDPOINT="https://huggingface.co"
  else
    export HF_ENDPOINT="https://hf-mirror.com"
  fi
fi
echo "Using HF_ENDPOINT=$HF_ENDPOINT"

echo "[3/6] Provisioning Python 3.12 studio venv at $VENV_DIR..."
if [ ! -x "$VENV_DIR/bin/python" ]; then
  if command -v uv >/dev/null 2>&1; then
    uv venv --python 3.12 "$VENV_DIR"
  else
    python3 -m venv "$VENV_DIR"
  fi
fi

PKGS=(numpy pillow soundfile edge-tts faster-whisper kokoro-onnx "misaki[zh]==0.9.4" opencc-python-reimplemented==0.1.7 huggingface-hub)
if command -v uv >/dev/null 2>&1; then
  uv pip install --python "$VENV_DIR/bin/python" --upgrade "${PKGS[@]}"
else
  "$VENV_DIR/bin/pip" install --upgrade "${PKGS[@]}"
fi

echo "[4/6] Downloading local Kokoro-82M TTS + Faster-Whisper small models..."
"$VENV_DIR/bin/python" - "$MODELS_DIR" "$HF_ENDPOINT" <<'PY'
import os, sys, urllib.request
from pathlib import Path

models_dir = Path(sys.argv[1])
hf_endpoint = sys.argv[2].rstrip("/")
os.environ["HF_ENDPOINT"] = hf_endpoint

kokoro_dir = models_dir / "kokoro"
kokoro_files = {
    "kokoro-v1.0.onnx": [
        "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx",
        f"{hf_endpoint}/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/onnx/model.onnx",
    ],
    "voices-v1.0.bin": [
        "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin",
    ],
}

def download(url: str, dest: Path) -> bool:
    tmp = dest.with_suffix(dest.suffix + ".part")
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "teach-render-setup/2.0"})
        with urllib.request.urlopen(req, timeout=180) as r, open(tmp, "wb") as f:
            while True:
                chunk = r.read(1024 * 512)
                if not chunk:
                    break
                f.write(chunk)
        if tmp.stat().st_size > 10000:
            tmp.replace(dest)
            return True
    except Exception as exc:
        print(f"  mirror fallback ({url}): {exc}", file=sys.stderr)
        if tmp.exists():
            tmp.unlink()
    return False

for fname, urls in kokoro_files.items():
    dest = kokoro_dir / fname
    if dest.exists() and dest.stat().st_size > 10000:
        print(f"  ok: {dest.name} (cached)")
        continue
    ok = False
    for u in urls:
        print(f"  fetching {fname} from {u} ...")
        if download(u, dest):
            ok = True
            print(f"  ok: {fname} ({dest.stat().st_size // 1024 // 1024} MB)")
            break
    if not ok:
        print(f"  WARN: could not download {fname}; edge-tts fallback remains available.", file=sys.stderr)

from huggingface_hub import snapshot_download
whisper_target = models_dir / "whisper" / "small"
if not all((whisper_target / f).is_file() for f in ("model.bin", "tokenizer.json")):
    print("  fetching Systran/faster-whisper-small ...")
    snapshot_download(
        repo_id="Systran/faster-whisper-small",
        local_dir=str(whisper_target),
        endpoint=hf_endpoint,
    )
print(f"  ok: faster-whisper small cached at {whisper_target}")
PY

echo "[5/6] Caching offline JS libraries & minimalist CJK+Latin fonts..."
"$VENV_DIR/bin/python" - "$VENDOR_DIR" "$FONTS_DIR" <<'PY'
import re, sys, urllib.request
from pathlib import Path

vendor_dir = Path(sys.argv[1])
fonts_dir = Path(sys.argv[2])

vendors = {
    "gsap.min.js": "https://cdn.jsdelivr.net/npm/gsap@3.12.7/dist/gsap.min.js",
    "three.module.min.js": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js",
    "rough.js": "https://cdn.jsdelivr.net/npm/roughjs@4.6.6/bundled/rough.js",
    "katex.min.js": "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js",
    "katex.min.css": "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css",
    "d3.min.js": "https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js",
}

def fetch(url: str, dest: Path, ua: str = "teach-render-setup/2.0") -> bool:
    if dest.exists() and dest.stat().st_size > 500:
        return True
    tmp = dest.with_suffix(dest.suffix + ".part")
    try:
        req = urllib.request.Request(url, headers={"User-Agent": ua})
        with urllib.request.urlopen(req, timeout=90) as r, open(tmp, "wb") as f:
            f.write(r.read())
        if tmp.stat().st_size > 500:
            tmp.replace(dest)
            return True
    except Exception as exc:
        print(f"  WARN fetch failed {dest.name}: {exc}", file=sys.stderr)
        if tmp.exists():
            tmp.unlink()
    return False

for name, url in vendors.items():
    ok = fetch(url, vendor_dir / name)
    print(f"  vendor {name}: {'ok' if ok else 'failed'}")

# Chromium uses WOFF2. Preserve the sibling fonts/ URLs in the pinned KaTeX CSS.
katex_css = vendor_dir / "katex.min.css"
if katex_css.is_file():
    (vendor_dir / "fonts").mkdir(exist_ok=True)
    for font in sorted(set(re.findall(r"fonts/KaTeX_[\w-]+\.woff2", katex_css.read_text()))):
        fetch(vendors["katex.min.css"].rsplit("/", 1)[0] + "/" + font, vendor_dir / font)

# Curated minimalist Latin + CJK fonts (copied per archetype by scaffold_project.mjs)
font_specs = [
    ("Inter Tight", 600, "normal", "InterTight-SemiBold.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/inter-tight@latest/latin-600-normal.woff2"),
    ("Inter Tight", 700, "normal", "InterTight-Bold.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/inter-tight@latest/latin-700-normal.woff2"),
    ("Inter Tight", 800, "normal", "InterTight-ExtraBold.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/inter-tight@latest/latin-800-normal.woff2"),
    ("Inter Tight", 900, "normal", "InterTight-Black.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/inter-tight@latest/latin-900-normal.woff2"),
    ("Inter", 500, "normal", "Inter-Medium.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-500-normal.woff2"),
    ("Inter", 600, "normal", "Inter-SemiBold.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-600-normal.woff2"),
    ("Inter", 700, "normal", "Inter-Bold.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-700-normal.woff2"),
    ("Space Grotesk", 700, "normal", "SpaceGrotesk-Bold.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/space-grotesk@latest/latin-700-normal.woff2"),
    ("Instrument Serif", 400, "normal", "InstrumentSerif-Regular.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/instrument-serif@latest/latin-400-normal.woff2"),
    ("JetBrains Mono", 500, "normal", "JetBrainsMono-Medium.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/jetbrains-mono@latest/latin-500-normal.woff2"),
    ("JetBrains Mono", 600, "normal", "JetBrainsMono-SemiBold.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/jetbrains-mono@latest/latin-600-normal.woff2"),
    ("JetBrains Mono", 700, "normal", "JetBrainsMono-Bold.woff2", "https://cdn.jsdelivr.net/fontsource/fonts/jetbrains-mono@latest/latin-700-normal.woff2"),
    ("Noto Sans SC", 500, "normal", "NotoSansSC-Medium.otf", "https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@main/Sans/SubsetOTF/SC/NotoSansSC-Medium.otf"),
    ("Noto Sans SC", 700, "normal", "NotoSansSC-Bold.otf", "https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@main/Sans/SubsetOTF/SC/NotoSansSC-Bold.otf"),
    ("Noto Sans SC", 900, "normal", "NotoSansSC-Black.otf", "https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@main/Sans/SubsetOTF/SC/NotoSansSC-Black.otf"),
    ("Noto Serif SC", 700, "normal", "NotoSerifSC-Bold.otf", "https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@main/Serif/SubsetOTF/SC/NotoSerifSC-Bold.otf"),
]

css_rules = []
for family, weight, style, fname, url in font_specs:
    dest = fonts_dir / fname
    ok = fetch(url, dest)
    print(f"  font {fname}: {'ok' if ok else 'failed'}")
    if ok:
        fmt = "woff2" if fname.endswith(".woff2") else "opentype"
        css_rules.append(
            f"@font-face {{\n"
            f"  font-family: '{family}';\n"
            f"  font-weight: {weight};\n"
            f"  font-style: {style};\n"
            f"  font-display: swap;\n"
            f"  src: url('{fname}') format('{fmt}');\n"
            f"}}\n"
        )

(fonts_dir / "fonts.css").write_text("\n".join(css_rules), encoding="utf-8")
print(f"  wrote {fonts_dir / 'fonts.css'} ({len(css_rules)} font faces)")
PY

echo "[6/6] Verifying bundled CC0 Foley SFX & optionally caching local minimalist BGM..."
if [ ! -f "$SKILL_DIR/assets/audio/sfx/manifest.json" ]; then
  echo "ERROR: missing bundled CC0 SFX manifest at $SKILL_DIR/assets/audio/sfx/manifest.json" >&2
  exit 1
fi
echo "  ok: bundled real CC0 SFX pack verified"

# Optional runtime cache of free minimalist BGM tracks (Mixkit Free License; stored locally in user cache only, never committed)
"$VENV_DIR/bin/python" - "$BGM_DIR" <<'PY'
import sys, urllib.request
from pathlib import Path

bgm_dir = Path(sys.argv[1])
tracks = {
    "calm_ambient.mp3": "https://assets.mixkit.co/music/419/419.mp3",
    "clean_minimal.mp3": "https://assets.mixkit.co/music/634/634.mp3",
    "tension_pulse.mp3": "https://assets.mixkit.co/music/723/723.mp3",
}
for fname, url in tracks.items():
    dest = bgm_dir / fname
    if dest.exists() and dest.stat().st_size > 10000:
        print(f"  bgm {fname}: ok (cached)")
        continue
    tmp = dest.with_suffix(".part")
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "teach-render-setup/2.0"})
        with urllib.request.urlopen(req, timeout=45) as r, open(tmp, "wb") as f:
            f.write(r.read())
        if tmp.stat().st_size > 10000:
            tmp.replace(dest)
            print(f"  bgm {fname}: ok ({dest.stat().st_size // 1024} KB)")
        else:
            tmp.unlink(missing_ok=True)
    except Exception as exc:
        tmp.unlink(missing_ok=True)
        print(f"  bgm {fname}: skipped ({exc}); pure Voice+Foley mode remains available")
PY

echo "Setup complete! Local studio cache ready at: $CACHE_DIR"
