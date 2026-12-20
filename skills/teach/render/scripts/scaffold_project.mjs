#!/usr/bin/env node
/**
 * Scaffold a persistent, minimalist HyperFrames teaching project with on-demand
 * offline fonts and JS libraries (never dumps unused vendor/audio files).
 *
 * Usage:
 *   node scripts/scaffold_project.mjs <project-dir> [--aspect 16:9|9:16] [--fps 30|60]
 *     [--archetype swiss-paper|drafting-vellum|mineral-slate|claude-linen]
 *     [--libs katex,rough,d3,three] [--motion-blur] [--title "..."]
 */

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = resolve(SCRIPT_DIR, "..");
const CACHE_DIR = process.env.RENDER_CACHE || process.env.TEACH_RENDER_CACHE || join(homedir(), ".cache", "render");

const ARCHETYPES = {
  "swiss-paper": {
    ground: "#F6F3EC",
    surface: "#FFFFFF",
    surface2: "#ECE7DC",
    ink: "#111114",
    muted: "#57554F",
    hairline: "#D6D1C6",
    rim: "#111114",
    stageGlow: "rgba(255, 255, 255, 0.78)",
    shadowPlate: "none",
    accent: "#DF3B1A",
    accent2: "#1D4ED8",
    success: "#0F766E",
    error: "#DC2626",
    codeDim: "#78756E",
    codeKey: "#1D4ED8",
    codeStr: "#0F766E",
    flipGround: "#E7E1D5",
    flipInk: "#111114",
    captionBg: "rgba(17, 17, 20, 0.92)",
    captionInk: "#F6F3EC",
    display: "'Inter Tight', 'Noto Sans SC', sans-serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    serif: "'Instrument Serif', 'Noto Serif SC', serif",
    fonts: ["InterTight-", "Inter-", "InstrumentSerif-", "JetBrainsMono-", "NotoSansSC-", "NotoSerifSC-"],
  },
  "drafting-vellum": {
    ground: "#ECEEEB",
    surface: "#FAFBFA",
    surface2: "#DFE3DE",
    ink: "#16191D",
    muted: "#555D63",
    hairline: "#C9CFC9",
    rim: "#16191D",
    stageGlow: "rgba(255, 255, 255, 0.68)",
    shadowPlate: "5px 5px 0 rgba(22, 25, 29, 0.11)",
    accent: "#E54D1F",
    accent2: "#0D7A6F",
    success: "#0D7A6F",
    error: "#C81E1E",
    codeDim: "#666F75",
    codeKey: "#0D7A6F",
    codeStr: "#B45309",
    flipGround: "#DDE2DC",
    flipInk: "#16191D",
    captionBg: "rgba(22, 25, 29, 0.92)",
    captionInk: "#FAFBFA",
    display: "'Inter Tight', 'Space Grotesk', 'Noto Sans SC', sans-serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    serif: "'Instrument Serif', 'Noto Serif SC', serif",
    fonts: ["InterTight-", "Inter-", "SpaceGrotesk-", "JetBrainsMono-", "NotoSansSC-"],
  },
  "mineral-slate": {
    ground: "#EAECEF",
    surface: "#F8F9FA",
    surface2: "#DCE0E6",
    ink: "#14171A",
    muted: "#5B6570",
    hairline: "#C5CCD4",
    rim: "#14171A",
    stageGlow: "rgba(255, 255, 255, 0.68)",
    shadowPlate: "4px 4px 0 rgba(27, 73, 101, 0.14)",
    accent: "#1B4965",
    accent2: "#C85A17",
    success: "#1B5E4A",
    error: "#B91C1C",
    codeDim: "#7E8894",
    codeKey: "#1B4965",
    codeStr: "#1B5E4A",
    flipGround: "#DDE1E7",
    flipInk: "#14171A",
    captionBg: "rgba(20, 23, 26, 0.92)",
    captionInk: "#F8F9FA",
    display: "'Inter Tight', 'Space Grotesk', 'Noto Sans SC', sans-serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    serif: "'Instrument Serif', 'Noto Serif SC', serif",
    fonts: ["InterTight-", "Inter-", "SpaceGrotesk-", "JetBrainsMono-", "NotoSansSC-"],
  },
  "claude-linen": {
    ground: "#FAF9F5",
    surface: "#FFFFFF",
    surface2: "#F1EDE3",
    ink: "#26221D",
    muted: "#6B655B",
    hairline: "#DED8CC",
    rim: "#26221D",
    stageGlow: "rgba(255, 253, 248, 0.86)",
    shadowPlate: "none",
    accent: "#C96442",
    accent2: "#3F5B4F",
    success: "#4F7A5C",
    error: "#B0452B",
    codeDim: "#8C8579",
    codeKey: "#A4522F",
    codeStr: "#4A6B58",
    flipGround: "#EFEBE0",
    flipInk: "#26221D",
    captionBg: "rgba(38, 34, 29, 0.90)",
    captionInk: "#FAF9F5",
    display: "'Instrument Serif', 'Noto Serif SC', serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    serif: "'Instrument Serif', 'Noto Serif SC', serif",
    fonts: ["InstrumentSerif-", "Inter-", "JetBrainsMono-", "NotoSansSC-", "NotoSerifSC-"],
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
    archetype: "swiss-paper",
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
      "Usage: node scaffold_project.mjs <project-dir> [--aspect 16:9|9:16] [--fps 30|60] [--archetype swiss-paper|drafting-vellum|mineral-slate|claude-linen] [--libs katex,rough,d3,three] [--motion-blur] [--title <text>]"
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
    .replaceAll("#F6F3EC", palette.ground)
    .replaceAll("#f6f3ec", palette.ground)
    .replaceAll("#ECE7DC", palette.surface2)
    .replaceAll("#ece7dc", palette.surface2)
    .replaceAll("#111114", palette.ink)
    .replaceAll("#57554F", palette.muted)
    .replaceAll("#57554f", palette.muted)
    .replaceAll("#D6D1C6", palette.hairline)
    .replaceAll("#d6d1c6", palette.hairline)
    .replaceAll("#DF3B1A", palette.accent)
    .replaceAll("#df3b1a", palette.accent)
    .replaceAll("#1D4ED8", palette.accent2)
    .replaceAll("#1d4ed8", palette.accent2)
    .replaceAll("#0F766E", palette.success)
    .replaceAll("#0f766e", palette.success)
    .replaceAll("#DC2626", palette.error)
    .replaceAll("#dc2626", palette.error)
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
