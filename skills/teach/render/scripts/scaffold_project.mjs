#!/usr/bin/env node
/**
 * Scaffold a persistent, editable HyperFrames teaching project with offline
 * rig helpers, vendor libraries, CJK+Latin fonts, textures, and Foley/BGM packs.
 *
 * Usage:
 *   node scripts/scaffold_project.mjs <project-dir> [--aspect 16:9|9:16] [--archetype <name>] [--title "..."]
 */

import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = resolve(SCRIPT_DIR, "..");
const CACHE_DIR = process.env.TEACH_RENDER_CACHE || join(homedir(), ".cache", "teach-render");

const ARCHETYPES = {
  "3b1b-chalkboard": {
    ground: "#0B1020",
    surface: "#131B33",
    ink: "#F4F7FF",
    muted: "#8EA0C6",
    accent: "#58C4DD",
    accent2: "#F7C948",
    error: "#FF6B6B",
    success: "#52E5A0",
    display: "'Instrument Serif', 'Noto Serif SC', serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    bgm: "deep_space_88bpm",
  },
  "vox-editorial-collage": {
    ground: "#FBFAF8",
    surface: "#F0ECE3",
    ink: "#1A1A1A",
    muted: "#5A5E66",
    accent: "#FFE619",
    accent2: "#2B7FA8",
    error: "#D64045",
    success: "#2A8C5E",
    display: "'Archivo Black', 'Noto Sans SC', sans-serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    bgm: "editorial_piano_96bpm",
  },
  "kurzgesagt-physical": {
    ground: "#141038",
    surface: "#211B54",
    ink: "#FFFFFF",
    muted: "#B4BCE0",
    accent: "#FF6B4A",
    accent2: "#2FD4C5",
    error: "#FF3B6B",
    success: "#3EE08F",
    display: "'Space Grotesk', 'Noto Sans SC', sans-serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    bgm: "tech_pulse_120bpm",
  },
  "paper-and-ink-lab": {
    ground: "#F6F2EA",
    surface: "#FFFFFF",
    ink: "#1D232A",
    muted: "#5C6672",
    accent: "#D95D39",
    accent2: "#1F6FEB",
    error: "#C92A2A",
    success: "#1B7F4B",
    display: "'Playfair Display', 'Noto Serif SC', serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    bgm: "curious_minimal_110bpm",
  },
  "obsidian-spatial-3d": {
    ground: "#070910",
    surface: "#121726",
    ink: "#F3F5FA",
    muted: "#8A94AC",
    accent: "#E8B866",
    accent2: "#5DA9FF",
    error: "#F25F5C",
    success: "#48D597",
    display: "'Space Grotesk', 'Noto Sans SC', sans-serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    bgm: "tech_pulse_120bpm",
  },
};

function parseArgs(argv) {
  const opts = { projectDir: "", aspect: "16:9", archetype: "paper-and-ink-lab", title: "Mechanism Explained" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--aspect" && argv[i + 1]) opts.aspect = argv[++i];
    else if (a === "--archetype" && argv[i + 1]) opts.archetype = argv[++i];
    else if (a === "--title" && argv[i + 1]) opts.title = argv[++i];
    else if (!a.startsWith("--") && !opts.projectDir) opts.projectDir = a;
  }
  if (!opts.projectDir) {
    console.error("Usage: node scaffold_project.mjs <project-dir> [--aspect 16:9|9:16] [--archetype <name>] [--title <text>]");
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

function copyIfPresent(src, dst) {
  if (!existsSync(src)) return false;
  mkdirSync(dst, { recursive: true });
  cpSync(src, dst, { recursive: true, force: true });
  return true;
}

function applyTokens(html, palette, width, height, title, isPortrait) {
  let out = html
    .replaceAll("#0B1020", palette.ground)
    .replaceAll("#0b1020", palette.ground)
    .replaceAll("#131B33", palette.surface)
    .replaceAll("#131b33", palette.surface)
    .replaceAll("#F4F7FF", palette.ink)
    .replaceAll("#f4f7ff", palette.ink)
    .replaceAll("#8EA0C6", palette.muted)
    .replaceAll("#8ea0c6", palette.muted)
    .replaceAll("#58C4DD", palette.accent)
    .replaceAll("#58c4dd", palette.accent)
    .replaceAll("#F7C948", palette.accent2)
    .replaceAll("#f7c948", palette.accent2)
    .replaceAll("#FF6B6B", palette.error)
    .replaceAll("#ff6b6b", palette.error)
    .replaceAll("#52E5A0", palette.success)
    .replaceAll("#52e5a0", palette.success)
    .replaceAll("Mechanism Explained", title.replace(/"/g, "&quot;"));

  out = out
    .replace(/--font-display:\s*[^;]+;/g, `--font-display: ${palette.display};`)
    .replace(/--font-body:\s*[^;]+;/g, `--font-body: ${palette.body};`)
    .replace(/data-width="1920"/g, `data-width="${width}"`)
    .replace(/data-height="1080"/g, `data-height="${height}"`)
    .replace(/width:\s*1920px;/g, `width: ${width}px;`)
    .replace(/height:\s*1080px;/g, `height: ${height}px;`);

  if (isPortrait) {
    out = out.replace("<body>", '<body class="portrait">');
    out = out.replace("bottom: 64px;", "bottom: 270px;").replace("left: 160px;", "left: 72px;").replace("right: 160px;", "right: 72px;");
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

  if (!existsSync(projectDir)) {
    mkdirSync(dirname(projectDir), { recursive: true });
    execFileSync("hyperframes", ["init", projectDir, "--skip-skills"], { stdio: "inherit" });
  } else {
    mkdirSync(join(projectDir, "compositions"), { recursive: true });
    mkdirSync(join(projectDir, "assets"), { recursive: true });
  }

  // Copy bundled rig, textures, audio packs from skill assets
  copyIfPresent(join(SKILL_DIR, "assets", "rig"), join(projectDir, "assets", "rig"));
  copyIfPresent(join(SKILL_DIR, "assets", "textures"), join(projectDir, "assets", "textures"));
  copyIfPresent(join(SKILL_DIR, "assets", "audio", "sfx"), join(projectDir, "assets", "audio", "sfx"));
  copyIfPresent(join(SKILL_DIR, "assets", "audio", "bgm"), join(projectDir, "assets", "audio", "bgm"));

  // Copy cached offline fonts and JS vendor bundles
  const hasFonts = copyIfPresent(join(CACHE_DIR, "fonts"), join(projectDir, "assets", "fonts"));
  const hasVendor = copyIfPresent(join(CACHE_DIR, "vendor"), join(projectDir, "assets", "vendor"));
  if (!hasFonts) {
    mkdirSync(join(projectDir, "assets", "fonts"), { recursive: true });
    writeFileSync(join(projectDir, "assets", "fonts", "fonts.css"), "/* Run setup_env.sh to cache offline fonts */\n");
  }
  if (!hasVendor) {
    console.warn(`WARN: Offline vendor cache missing at ${join(CACHE_DIR, "vendor")}. Run scripts/setup_env.sh first.`);
  }

  // Write starter shells tailored to aspect & archetype
  const rigDir = join(SKILL_DIR, "assets", "rig");
  const indexHtml = applyTokens(readFileSync(join(rigDir, "index-shell.html"), "utf8"), palette, width, height, opts.title, isPortrait);
  const sceneHtml = applyTokens(readFileSync(join(rigDir, "scene-shell.html"), "utf8"), palette, width, height, opts.title, isPortrait);
  const coverHtml = applyTokens(readFileSync(join(rigDir, "cover-shell.html"), "utf8"), palette, width, height, opts.title, isPortrait);

  writeFileSync(join(projectDir, "index.html"), indexHtml);
  mkdirSync(join(projectDir, "compositions"), { recursive: true });
  if (!existsSync(join(projectDir, "compositions", "s01-hook.html"))) {
    writeFileSync(join(projectDir, "compositions", "s01-hook.html"), sceneHtml);
  }
  if (!existsSync(join(projectDir, "cover.html"))) {
    writeFileSync(join(projectDir, "cover.html"), coverHtml);
  }
  if (!existsSync(join(projectDir, "assets", "beats.js"))) {
    writeFileSync(join(projectDir, "assets", "beats.js"), "window.__BEATS_DATA__ = { fps: 30, totalDuration: 30, scenes: {}, beats: {}, captions: [] };\n");
  }
  if (!existsSync(join(projectDir, "main.motion.json"))) {
    writeFileSync(
      join(projectDir, "main.motion.json"),
      JSON.stringify(
        {
          assertions: [
            { kind: "staysInFrame", selector: ".scene-hero" },
            { kind: "keepsMoving", withinSelector: "#root" },
          ],
        },
        null,
        2
      ) + "\n"
    );
  }

  const summary = {
    ok: true,
    projectDir,
    aspect: opts.aspect,
    width,
    height,
    archetype: opts.archetype,
    recommendedBgm: palette.bgm,
    offlineFontsCached: hasFonts,
    offlineVendorCached: hasVendor,
  };
  console.log(JSON.stringify(summary, null, 2));
}

main();
