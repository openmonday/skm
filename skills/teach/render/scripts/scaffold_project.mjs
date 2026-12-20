#!/usr/bin/env node
/**
 * Scaffold a persistent, minimalist HyperFrames teaching project with on-demand
 * offline fonts and JS libraries (never dumps unused vendor/audio files).
 *
 * Usage:
 *   node scripts/scaffold_project.mjs <project-dir> [--aspect 16:9|9:16]
 *     [--archetype obsidian-line|swiss-paper|luminous-math] [--libs katex,rough,d3,three] [--title "..."]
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
    ink: "#FAFAFA",
    muted: "#A1A1AA",
    hairline: "#2E2E35",
    accent: "#FF4D2E",
    accent2: "#FFD166",
    success: "#34D399",
    error: "#FB7185",
    flipGround: "#F7F5F0",
    flipInk: "#111114",
    captionBg: "rgba(9, 9, 11, 0.86)",
    captionInk: "#FAFAFA",
    display: "'Inter Tight', 'Space Grotesk', 'Noto Sans SC', sans-serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    serif: "'Instrument Serif', 'Noto Serif SC', serif",
    fonts: ["InterTight-", "Inter-", "SpaceGrotesk-", "JetBrainsMono-", "NotoSansSC-"],
  },
  "swiss-paper": {
    ground: "#F7F5F0",
    ink: "#111114",
    muted: "#52525B",
    hairline: "#D4D4D8",
    accent: "#E03E1A",
    accent2: "#1D4ED8",
    success: "#0F766E",
    error: "#DC2626",
    flipGround: "#0B0B0D",
    flipInk: "#FAFAFA",
    captionBg: "rgba(17, 17, 20, 0.88)",
    captionInk: "#F7F5F0",
    display: "'Inter Tight', 'Noto Sans SC', sans-serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    serif: "'Instrument Serif', 'Noto Serif SC', serif",
    fonts: ["InterTight-", "Inter-", "InstrumentSerif-", "JetBrainsMono-", "NotoSansSC-", "NotoSerifSC-"],
  },
  "luminous-math": {
    ground: "#0B0D12",
    ink: "#F4F6FA",
    muted: "#8B95A8",
    hairline: "#2A3040",
    accent: "#4FD1FF",
    accent2: "#FFD166",
    success: "#4ADE80",
    error: "#FF5C77",
    flipGround: "#F4F6FA",
    flipInk: "#0B0D12",
    captionBg: "rgba(11, 13, 18, 0.88)",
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
    archetype: "obsidian-line",
    title: "Mechanism Explained",
    libs: [],
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--aspect" && argv[i + 1]) opts.aspect = argv[++i];
    else if (a === "--archetype" && argv[i + 1]) opts.archetype = argv[++i];
    else if (a === "--title" && argv[i + 1]) opts.title = argv[++i];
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
      "Usage: node scaffold_project.mjs <project-dir> [--aspect 16:9|9:16] [--archetype obsidian-line|swiss-paper|luminous-math] [--libs katex,rough,d3,three] [--title <text>]"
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

function applyTokens(html, palette, width, height, title, isPortrait) {
  let out = html
    .replaceAll("#09090B", palette.ground)
    .replaceAll("#09090b", palette.ground)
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
    .replace(/--color-flip-ground:\s*[^;]+;/g, `--color-flip-ground: ${palette.flipGround};`)
    .replace(/--color-flip-ink:\s*[^;]+;/g, `--color-flip-ink: ${palette.flipInk};`)
    .replace(/--caption-bg:\s*[^;]+;/g, `--caption-bg: ${palette.captionBg};`)
    .replace(/--caption-ink:\s*[^;]+;/g, `--caption-ink: ${palette.captionInk};`)
    .replace(/--font-display:\s*[^;]+;/g, `--font-display: ${palette.display};`)
    .replace(/--font-body:\s*[^;]+;/g, `--font-body: ${palette.body};`)
    .replace(/--font-serif:\s*[^;]+;/g, `--font-serif: ${palette.serif};`)
    .replace(/data-width="1920"/g, `data-width="${width}"`)
    .replace(/data-height="1080"/g, `data-height="${height}"`)
    .replace(/viewBox="0 0 1920 1080"/g, `viewBox="0 0 ${width} ${height}"`)
    .replace(/width:\s*1920px;/g, `width: ${width}px;`)
    .replace(/height:\s*1080px;/g, `height: ${height}px;`);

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
  let indexHtml = applyTokens(readFileSync(join(rigDir, "index-shell.html"), "utf8"), effectivePalette, width, height, opts.title, isPortrait);
  const sceneHtml = applyTokens(readFileSync(join(rigDir, "scene-shell.html"), "utf8"), effectivePalette, width, height, opts.title, isPortrait);
  const coverHtml = applyTokens(readFileSync(join(rigDir, "cover-shell.html"), "utf8"), effectivePalette, width, height, opts.title, isPortrait);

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
      "window.__BEATS_DATA__ = { fps: 30, totalDuration: 30, scenes: {}, beats: {}, captions: [] };\n"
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
