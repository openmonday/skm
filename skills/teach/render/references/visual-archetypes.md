# Visual Archetypes, Typography, and Cover Design

Never leave visual style to vague adjectives ("clean, modern, cinematic"). Pick **one** calibrated archetype below that matches the subject's natural world, lock every token into `SPEC.md` and `index.html` CSS variables, and preserve exact contrast ratios.

## 1. Five curated teaching archetypes

### A. `3b1b-chalkboard` (Math, Algorithms, Proofs, Physics, Signal Processing)
- **World:** Precision luminous blackboard where geometric objects and equations co-evolve.
- **Palette:** Ground `#0B1020`, Surface `#131B33`, Ink `#F4F7FF`, Muted `#8EA0C6`, Accent Primary `#58C4DD` (cyan), Accent Secondary `#F7C948` (warm gold), Error `#FF6B6B`, Success `#52E5A0`.
- **Typography:** Display `Instrument Serif` / `Noto Serif SC` (600-700); UI/Labels `Inter` / `Noto Sans SC` (500-700); Math/Code `JetBrains Mono` + `KaTeX`.
- **Signature texture:** Subtle radial center pool (`rgba(88,196,221,0.08)`) + faint `dot-matrix.svg` coordinate field (8% opacity). Never use full-screen dark linear gradients (they band under H.264).
- **Motion signature:** Smooth SVG path drawing (`pathLength="100"`), continuous vector/curve morphs, clean highlight sweeps linking equation terms to geometric parts by shared color.

### B. `vox-editorial-collage` (System Evolution, Design Trade-offs, History, Concept Distinctions)
- **World:** Tactile print-journalism desk with crisp newsprint paper, bold headlines, and animated highlighter ink.
- **Palette:** Ground `#FBFAF8`, Surface `#F0ECE3`, Ink `#1A1A1A`, Muted `#5A5E66`, Accent Primary `#FFE619` (marker yellow highlight), Accent Secondary `#2B7FA8` (specimen blue for text/strokes >= 4.5:1 contrast), Error `#D64045`, Success `#2A8C5E`.
- **Typography:** Display `Archivo Black` / `Noto Sans SC` (900); Editorial emphasis `Playfair Display` italic / `Noto Serif SC` (700); Data `JetBrains Mono` (500-700).
- **Signature texture:** `paper-grain.svg` (6% multiply) + crisp 2px ink borders + hard offset drop shadows (`6px 6px 0 #1A1A1A`).
- **Motion signature:** Tactile 12fps `stepEase` pops on collage objects combined with butter-smooth camera pushes and animated marker highlight sweeps (never static highlights).

### C. `kurzgesagt-physical` (Distributed Systems, Networking, OS Concurrency, Biology, Economics)
- **World:** Saturated flat-vector physical world with crisp outlines, clear depth planes, and dramatic day/night scene flips.
- **Palette:** Ground Dark `#141038` / Ground Light `#EEF6FF` (alternate polarity on major act turn), Surface `#211B54`, Ink `#FFFFFF` (on dark) / `#141038` (on light), Accent Primary `#FF6B4A` (coral), Accent Secondary `#2FD4C5` (teal), Highlight `#FFD447`, Error `#FF3B6B`, Success `#3EE08F`.
- **Typography:** Display `Space Grotesk` / `Noto Sans SC` (800-900); Labels `Inter` / `Noto Sans SC` (600); Counters `JetBrains Mono` (700).
- **Signature texture:** Crisp `3px` dark outlines on hero actors, 2.5D parallax depth planes, radial atmospheric glows at 18-24% opacity (never <10%, which vanishes in H.264).
- **Motion signature:** Snappy springs (`back.out(1.4)` / damping 0.72), physical particles/packets obeying cause-and-effect, 10x10 visual stat proof grids.

### D. `paper-and-ink-lab` (Software Architecture, Databases, Compilers, Memory, Protocols)
- **World:** Warm engineering workbench with blueprint hairlines, hand-sketched annotations, and real payloads/registers.
- **Palette:** Ground `#F6F2EA`, Surface `#FFFFFF`, Ink `#1D232A`, Muted `#5C6672`, Accent Primary `#D95D39` (terracotta ink), Accent Secondary `#1F6FEB` (technical blue), Error `#C92A2A`, Success `#1B7F4B`, Code Surface `#161B22` (with `#E6EDF3` ink).
- **Typography:** Display `Playfair Display` / `Noto Serif SC` (700-800); UI `Inter` / `Noto Sans SC` (600); Code/Registers `JetBrains Mono` (500-700).
- **Signature texture:** `blueprint-grid.svg` hairline grid (10% opacity) + `Rough.js` hand-drawn callout circles, arrows, and underlines.
- **Motion signature:** Mechanical snaps, crisp packet travel along explicit bus lines, hand-drawn Rough.js circles animating around active memory addresses or diff lines.

### E. `obsidian-spatial-3d` (Hardware, Neural Networks, 3D Geometry, Deep Systems)
- **World:** Lit physical 3D stage rendered in Three.js or layered isometric DOM/SVG with real cast light and controlled camera flight.
- **Palette:** Ground `#070910`, Surface `#121726`, Ink `#F3F5FA`, Muted `#8A94AC`, Accent Primary `#E8B866` (warm amber focal light), Accent Secondary `#5DA9FF` (cool rim light), Error `#F25F5C`, Success `#48D597`.
- **Typography:** Display `Space Grotesk` / `Noto Sans SC` (700); Editorial subtitles `Instrument Serif` / `Noto Serif SC`; Telemetry `JetBrains Mono` (500).
- **Signature texture:** Three.js `ACESFilmicToneMapping` + soft directional lighting + `vignette.svg` framing.
- **Motion signature:** Continuous camera orbit/dolly (3-6 deg/s) driven via `hf-seek`, physical 3D lock-on reticles, zero flat SaaS card walls.

## 2. Aspect ratio, safe zones, and typography floors

Support both formats via root variables and responsive stage containers:

| Format | Dimensions | Action-Safe Box | Title-Safe Box | Min Label Size | Hero Display Size | Subtitle Band |
| --- | --- | --- | --- | --- | --- | --- |
| **16:9 (default)** | `1920 x 1080` | 90% (`96px` X, `54px` Y) | 80% (`192px` X, `108px` Y) | `>= 28px` (`2.6%` of 1080) | `72-128px` | Bottom `72-156px` reserved when captions enabled |
| **9:16 (`--aspect 9:16`)** | `1080 x 1920` | Left/Right `>= 72px`, Top `>= 180px`, Bottom `>= 260px` | Left/Right `>= 96px`, Top `>= 200px`, Bottom `>= 320px` | `>= 32px` | `68-112px` | Bottom `260-360px` (clear of Shorts/Reels/TikTok UI) |

Never build 9:16 by shrinking or cropping a 16:9 two-column layout. Stack vertically (visual mechanism in upper 48%, live contrast/takeaway in middle 28%, caption band clear below).

## 3. Offline font loading rule

Never rely on unbundled system fonts or remote Google Fonts links during render:
1. Copy required `.woff2` files from `~/.cache/teach-render/fonts/` into `<project>/assets/fonts/` (done automatically by `scripts/scaffold_project.mjs`).
2. Declare explicit `@font-face` rules pointing to `assets/fonts/<file>.woff2` inside `index.html` and every sub-composition that uses non-bundled families (especially CJK faces).
3. Always provide explicit Latin + CJK fallback chains (e.g., `'Space Grotesk', 'Noto Sans SC', sans-serif`) so mixed technical terms and Chinese prose align cleanly on baseline.

## 4. Standalone cover design (`<slug>-cover.png`)

Every render produces a dedicated, independently composed `<slug>-cover.png` (never a blurred screenshot of frame 0):

1. **Three mandatory elements:**
   - **Bold hook headline:** 2-3 short lines, `>= 96px` (16:9) or `>= 120px` (9:16), max 6-8 words or 6-8 CJK characters per line, containing tension or contrast (never a dry chapter title).
   - **Core paradox visual:** One unmistakable hero diagram (two contrasting numbers, broken vs fixed state, split comparison, or the central machine) occupying 40-50% of the canvas.
   - **Generous breathing margin:** `>= 96px` on all edges in 16:9; `>= 90px` horizontal, `>= 180px` top, `>= 160px` bottom in 9:16. Zero edge-touching glyphs, zero text collisions, no two-column split in 9:16.
2. Share the exact palette and typography tokens of the video so the cover and Frame 0 feel seamlessly connected.
3. Validate every cover with `scripts/cover_render.mjs`, which enforces all geometric margins, font-size floors, and zero overlap before saving `<slug>-cover.png`.
