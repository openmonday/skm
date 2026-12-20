#!/usr/bin/env node
/**
 * Scaffold a persistent, minimalist HyperFrames teaching project with on-demand
 * offline fonts and JS libraries (never dumps unused vendor/audio files).
 *
 * Usage:
 *   node scripts/scaffold_project.mjs <project-dir> [--aspect 16:9|9:16] [--fps 30|60]
 *     [--archetype obsidian-line|swiss-paper|luminous-math] [--libs katex,rough,d3,three]
 *     [--motion-blur] [--title "..."]
 */

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = resolve(SCRIPT_DIR, "..");
const CACHE_DIR = process.env.TEACH_RENDER_CACHE || join(homedir(), ".cache", "teach-render");

const ARCHETYPES = {
  "obsidian-line": {
    ground: "#09090B",
    surface: "#121318",
    surface2: "#1A1C24",
    ink: "#FAFAFA",
    muted: "#A1A1AA",
    hairline: "#2E2E35",
    rim: "rgba(255, 255, 255, 0.09)",
    stageGlow: "rgba(255, 255, 255, 0.045)",
    shadowPlate: "0 20px 56px rgba(0, 0, 0, 0.48), 0 2px 8px rgba(0, 0, 0, 0.32)",
    accent: "#FF4D2E",
    accent2: "#FFD166",
    success: "#34D399",
    error: "#FB7185",
    codeDim: "#6E7382",
    codeKey: "#C4B5FD",
    codeStr: "#6EE7B7",
    flipGround: "#F7F5F0",
    flipInk: "#111114",
    captionBg: "rgba(18, 19, 24, 0.88)",
    captionInk: "#FAFAFA",
    display: "'Inter Tight', 'Space Grotesk', 'Noto Sans SC', sans-serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    serif: "'Instrument Serif', 'Noto Serif SC', serif",
    fonts: ["InterTight-", "Inter-", "SpaceGrotesk-", "JetBrainsMono-", "NotoSansSC-"],
  },
  "swiss-paper": {
    ground: "#F7F5F0",
    surface: "#FFFFFF",
    surface2: "#EFECE4",
    ink: "#111114",
    muted: "#52525B",
    hairline: "#D4D4D8",
    rim: "rgba(17, 17, 20, 0.10)",
    stageGlow: "rgba(255, 255, 255, 0.72)",
    shadowPlate: "0 18px 48px rgba(17, 17, 20, 0.08), 0 2px 6px rgba(17, 17, 20, 0.05)",
    accent: "#E03E1A",
    accent2: "#1D4ED8",
    success: "#0F766E",
    error: "#DC2626",
    codeDim: "#71717A",
    codeKey: "#1D4ED8",
    codeStr: "#0F766E",
    flipGround: "#0B0B0D",
    flipInk: "#FAFAFA",
    captionBg: "rgba(17, 17, 20, 0.90)",
    captionInk: "#F7F5F0",
    display: "'Inter Tight', 'Noto Sans SC', sans-serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    serif: "'Instrument Serif', 'Noto Serif SC', serif",
    fonts: ["InterTight-", "Inter-", "InstrumentSerif-", "JetBrainsMono-", "NotoSansSC-", "NotoSerifSC-"],
  },
  "luminous-math": {
    ground: "#0B0D12",
    surface: "#121722",
    surface2: "#192030",
    ink: "#F4F6FA",
    muted: "#8B95A8",
    hairline: "#2A3040",
    rim: "rgba(180, 215, 255, 0.11)",
    stageGlow: "rgba(79, 209, 255, 0.06)",
    shadowPlate: "0 22px 58px rgba(3, 6, 14, 0.54), 0 2px 10px rgba(3, 6, 14, 0.34)",
    accent: "#4FD1FF",
    accent2: "#FFD166",
    success: "#4ADE80",
    error: "#FF5C77",
    codeDim: "#6B768C",
    codeKey: "#93C5FD",
    codeStr: "#5EEAD4",
    flipGround: "#F4F6FA",
    flipInk: "#0B0D12",
    captionBg: "rgba(18, 23, 34, 0.90)",
    captionInk: "#F4F6FA",
    display: "'Instrument Serif', 'Noto Serif SC', serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    serif: "'Instrument Serif', 'Noto Serif SC', serif",
    fonts: ["InstrumentSerif-", "Inter-", "JetBrainsMono-", "NotoSerifSC-", "NotoSansSC-"],
  },
};

const OPTIONAL_LIBS = {
  katex: ["katex.min.js", "katex.min.css"],
  rough: ["rough.js"],
  d3: ["d3.min.js"],
  three: ["three.module.min.js"],
};

function parseArgs(argv) {
  const opts = {
    projectDir: "",
    aspect: "16:9",
    fps: 30,
    archetype: "obsidian-line",
    title: "Mechanism Explained",
    libs: [],
    motionBlur: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--aspect" && argv[i + 1]) opts.aspect = argv[++i];
    else if (a === "--fps" && argv[i + 1]) opts.fps = Number(argv[++i]);
    else if (a === "--archetype" && argv[i + 1]) opts.archetype = argv[++i];
    else if (a === "--title" && argv[i + 1]) opts.title = argv[++i];
    else if (a === "--motion-blur") opts.motionBlur = true;
    else if (a === "--libs" && argv[i + 1]) {
      opts.libs = argv[++i]
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
    } else if (!a.startsWith("--") && !opts.projectDir) {
      opts.projectDir = a;
    }
  }
  if (!opts.projectDir) {
    console.error(
      "Usage: node scaffold_project.mjs <project-dir> [--aspect 16:9|9:16] [--fps 30|60] [--archetype obsidian-line|swiss-paper|luminous-math] [--libs katex,rough,d3,three] [--motion-blur] [--title <text>]"
    );
    process.exit(1);
  }
  if (!ARCHETYPES[opts.archetype]) {
    console.error(`Unknown archetype '${opts.archetype}'. Choose one of: ${Object.keys(ARCHETYPES).join(", ")}`);
    process.exit(1);
  }
  if (opts.aspect !== "16:9" && opts.aspect !== "9:16") {
    console.error(`Invalid aspect '${opts.aspect}'. Use 16:9 or 9:16.`);
    process.exit(1);
  }
  if (!Number.isInteger(opts.fps) || opts.fps < 1 || opts.fps > 120) {
    console.error(`Invalid fps '${opts.fps}'. Use an integer like 30 or 60.`);
    process.exit(1);
  }
  return opts;
}

function copyArchetypeFonts(cacheFontsDir, dstFontsDir, prefixes) {
  mkdirSync(dstFontsDir, { recursive: true });
  const cssPath = join(cacheFontsDir, "fonts.css");
  if (!existsSync(cssPath)) {
    writeFileSync(join(dstFontsDir, "fonts.css"), "/* Run setup_env.sh to cache offline fonts */\n");
    return [];
  }
  const fullCss = readFileSync(cssPath, "utf8");
  const blocks = fullCss.split(/(?=@font-face\s*\{)/g).map((b) => b.trim()).filter(Boolean);
  const keptCss = [];
  const copiedFiles = [];

  for (const block of blocks) {
    const m = block.match(/url\(['"]?([^'")]+)['"]?\)/);
    if (!m) continue;
    const fname = m[1];
    if (!prefixes.some((p) => fname.startsWith(p))) continue;
    const srcFile = join(cacheFontsDir, fname);
    if (existsSync(srcFile)) {
      copyFileSync(srcFile, join(dstFontsDir, fname));
      keptCss.push(block);
      copiedFiles.push(fname);
    }
  }

  writeFileSync(
    join(dstFontsDir, "fonts.css"),
    keptCss.length > 0 ? keptCss.join("\n\n") + "\n" : "/* No matching cached fonts found; run setup_env.sh */\n"
  );
  return copiedFiles;
}

function resolveVendors(cacheVendorDir, libs) {
  const wanted = new Set(["gsap.min.js"]);
  for (const lib of libs) {
    if (!Object.hasOwn(OPTIONAL_LIBS, lib)) throw new Error(`Unknown library: ${lib}`);
    for (const f of OPTIONAL_LIBS[lib]) wanted.add(f);
  }
  for (const fname of wanted) {
    const src = join(cacheVendorDir, fname);
    if (!existsSync(src)) throw new Error(`Missing ${src}. Run scripts/setup_env.sh first.`);
    if (fname === "katex.min.css") {
      const fonts = readFileSync(src, "utf8").match(/fonts\/KaTeX_[\w-]+\.woff2/g) || [];
      for (const font of fonts) wanted.add(font);
    }
  }
  return [...wanted];
}

function applyTokens(html, palette, width, height, title, isPortrait, fps = 30, motionBlur = false) {
  let out = html
    .replaceAll("#09090B", palette.ground)
    .replaceAll("#09090b", palette.ground)
    .replaceAll("#121318", palette.surface)
    .replaceAll("#1A1C24", palette.surface2)
    .replaceAll("#1a1c24", palette.surface2)
    .replaceAll("#FAFAFA", palette.ink)
    .replaceAll("#fafafa", palette.ink)
    .replaceAll("#A1A1AA", palette.muted)
    .replaceAll("#a1a1aa", palette.muted)
    .replaceAll("#2E2E35", palette.hairline)
    .replaceAll("#2e2e35", palette.hairline)
    .replaceAll("#FF4D2E", palette.accent)
    .replaceAll("#ff4d2e", palette.accent)
    .replaceAll("#FFD166", palette.accent2)
    .replaceAll("#ffd166", palette.accent2)
    .replaceAll("#34D399", palette.success)
    .replaceAll("#34d399", palette.success)
    .replaceAll("#FB7185", palette.error)
    .replaceAll("#fb7185", palette.error)
    .replaceAll("Mechanism Explained", () => JSON.stringify(title).slice(1, -1)
      .replaceAll("&", "&amp;").replaceAll("'", "&#39;").replaceAll('"', "&quot;"));

  out = out
    .replace(/--color-surface:\s*[^;]+;/g, `--color-surface: ${palette.surface};`)
    .replace(/--color-surface-2:\s*[^;]+;/g, `--color-surface-2: ${palette.surface2};`)
    .replace(/--color-rim:\s*[^;]+;/g, `--color-rim: ${palette.rim};`)
    .replace(/--color-stage-glow:\s*[^;]+;/g, `--color-stage-glow: ${palette.stageGlow};`)
    .replace(/--shadow-plate:\s*[^;]+;/g, `--shadow-plate: ${palette.shadowPlate};`)
    .replace(/--color-code-dim:\s*[^;]+;/g, `--color-code-dim: ${palette.codeDim};`)
    .replace(/--color-code-key:\s*[^;]+;/g, `--color-code-key: ${palette.codeKey};`)
    .replace(/--color-code-str:\s*[^;]+;/g, `--color-code-str: ${palette.codeStr};`)
    .replace(/--color-flip-ground:\s*[^;]+;/g, `--color-flip-ground: ${palette.flipGround};`)
    .replace(/--color-flip-ink:\s*[^;]+;/g, `--color-flip-ink: ${palette.flipInk};`)
    .replace(/--caption-bg:\s*[^;]+;/g, `--caption-bg: ${palette.captionBg};`)
    .replace(/--caption-ink:\s*[^;]+;/g, `--caption-ink: ${palette.captionInk};`)
    .replace(/--font-display:\s*[^;]+;/g, `--font-display: ${palette.display};`)
    .replace(/--font-body:\s*[^;]+;/g, `--font-body: ${palette.body};`)
    .replace(/--font-serif:\s*[^;]+;/g, `--font-serif: ${palette.serif};`)
    .replace(/data-width="1920"/g, `data-width="${width}"`)
    .replace(/data-height="1080"/g, `data-height="${height}"`)
    .replace(/data-fps="30"/g, `data-fps="${fps}"`)
    .replace(/viewBox="0 0 1920 1080"/g, `viewBox="0 0 ${width} ${height}"`)
    .replace(/width:\s*1920px;/g, `width: ${width}px;`)
    .replace(/height:\s*1080px;/g, `height: ${height}px;`);

  if (motionBlur) {
    out = out.replace(
      /(<div[^>]*\bid="root"[^>]*\bdata-composition-id="main"[^>]*)(>)/,
      '$1\n      data-motion-blur="on"\n      data-motion-blur-shutter="180"\n      data-motion-blur-samples="16"$2'
    );
  }

  if (isPortrait) {
    out = out.replace("<body>", '<body class="portrait">');
  }
  return out;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const projectDir = resolve(opts.projectDir);
  const palette = ARCHETYPES[opts.archetype];
  const isPortrait = opts.aspect === "9:16";
  const width = isPortrait ? 1080 : 1920;
  const height = isPortrait ? 1920 : 1080;

  if (existsSync(join(projectDir, "index.html"))) {
    throw new Error("Project already has an index.html. Edit it in place; scaffold only a new project.");
  }
  const vendorDir = join(CACHE_DIR, "vendor");
  const copiedVendors = resolveVendors(vendorDir, opts.libs);
  if (!existsSync(projectDir)) {
    mkdirSync(dirname(projectDir), { recursive: true });
    execFileSync("hyperframes", ["init", projectDir, "--skip-skills"], { stdio: "inherit" });
  } else {
    mkdirSync(join(projectDir, "compositions"), { recursive: true });
    mkdirSync(join(projectDir, "assets"), { recursive: true });
  }

  // Copy minimal JS rig only (SFX is read directly from skill assets by audio_master.py)
  const rigDst = join(projectDir, "assets", "rig");
  mkdirSync(rigDst, { recursive: true });
  for (const f of ["beat-runtime.js", "motion-primitives.js"]) {
    const src = join(SKILL_DIR, "assets", "rig", f);
    if (existsSync(src)) copyFileSync(src, join(rigDst, f));
  }

  // Copy only archetype-required fonts & requested offline libraries
  const copiedFonts = copyArchetypeFonts(join(CACHE_DIR, "fonts"), join(projectDir, "assets", "fonts"), palette.fonts);
  for (const file of copiedVendors) {
    const dest = join(projectDir, "assets", "vendor", file);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(vendorDir, file), dest);
  }
  // Only declare Inter Tight in CSS font stack when its offline woff2 is cached (avoids compiler warning)
  const effectivePalette = { ...palette };
  if (effectivePalette.display.includes("Inter Tight") && !copiedFonts.some((f) => f.startsWith("InterTight-"))) {
    effectivePalette.display = effectivePalette.display.replace(/'Inter Tight',\s*/g, "");
    if (!effectivePalette.display.includes("'Inter'")) {
      effectivePalette.display = `'Inter', ${effectivePalette.display}`;
    }
  }

  // Write minimalist starter shells tailored to aspect & archetype
  const rigDir = join(SKILL_DIR, "assets", "rig");
  let indexHtml = applyTokens(readFileSync(join(rigDir, "index-shell.html"), "utf8"), effectivePalette, width, height, opts.title, isPortrait, opts.fps, opts.motionBlur);
  const sceneHtml = applyTokens(readFileSync(join(rigDir, "scene-shell.html"), "utf8"), effectivePalette, width, height, opts.title, isPortrait, opts.fps, false);
  const coverHtml = applyTokens(readFileSync(join(rigDir, "cover-shell.html"), "utf8"), effectivePalette, width, height, opts.title, isPortrait, opts.fps, false);

  if (opts.libs.includes("katex")) {
    indexHtml = indexHtml.replace("</head>", '<link rel="stylesheet" href="assets/vendor/katex.min.css" />\n    <script src="assets/vendor/katex.min.js"></script>\n  </head>');
  }
  writeFileSync(join(projectDir, "index.html"), indexHtml);
  mkdirSync(join(projectDir, "compositions"), { recursive: true });
  if (!existsSync(join(projectDir, "compositions", "s01-main.html"))) {
    writeFileSync(join(projectDir, "compositions", "s01-main.html"), sceneHtml);
  }
  if (!existsSync(join(projectDir, "cover.html"))) {
    writeFileSync(join(projectDir, "cover.html"), coverHtml);
  }
  if (!existsSync(join(projectDir, "assets", "beats.js"))) {
    writeFileSync(
      join(projectDir, "assets", "beats.js"),
      `window.__BEATS_DATA__ = { fps: ${opts.fps}, totalDuration: 30, scenes: {}, beats: {}, captions: [] };\n`
    );
  }
  if (!existsSync(join(projectDir, "main.motion.json"))) {
    writeFileSync(
      join(projectDir, "main.motion.json"),
      JSON.stringify(
        {
          assertions: [
            { kind: "staysInFrame", selector: ".scene-hero" },
            { kind: "appearsBy", selector: ".scene-hero", bySec: 0.3 },
          ],
        },
        null,
        2
      ) + "\n"
    );
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        projectDir,
        aspect: opts.aspect,
        fps: opts.fps,
        motionBlur: opts.motionBlur,
        width,
        height,
        archetype: opts.archetype,
        recommendedBgm: "none",
        fontsCopied: copiedFonts.length,
        vendorsCopied: copiedVendors,
      },
      null,
      2
    )
  );
}

main();
