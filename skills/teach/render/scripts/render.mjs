#!/usr/bin/env node
/**
 * Unified zero-copy, chapter-based video orchestrator for HyperFrames teaching films.
 *
 * Subcommands:
 *   init    <project-dir> [--title ...] [--dark] [--aspect 16:9|9:16] [--fps 60|30] [--chapters 1] [--libs ...] [--motion-blur] [--force]
 *   sync    <project-dir> [--chapter c01,c02] [--provider auto|kokoro|edge] [--voice NAME] [--speed 1.02] [--silent] [--offline] [--no-cache] [--audit]
 *   check   <project-dir> [--chapter c01,c02] [--hz 4] [--silent]
 *   hero    <project-dir> [--chapter c01] [--beat b01] [--at 0.85] [-o assets/hero-frame.png] [--silent]
 *   build   <project-dir> [-o <out.mp4>] [--chapter c01,c02] [--quality delivery|looks|draft] [--resolution 1080p|1440p|4k] [--skip-cover] [--force]
 *   frames  <project-dir> [--chapter c01] [--beats b01,b02] [--at 0,2.5,5.0]
 *   preview <project-dir> [--chapter c01] [--port 3002] [--background]
 *   pack    <project-dir> -o <portable-dir>
 *   clean   <project-dir> [--all]
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = resolve(SCRIPT_DIR, "..");
const CACHE_DIR = process.env.RENDER_CACHE || process.env.TEACH_RENDER_CACHE || join(homedir(), ".cache", "render");
const VENV_PY = join(CACHE_DIR, "venv", "bin", "python");
const PYTHON = existsSync(VENV_PY) ? VENV_PY : "python3";

const PAPER = {
  ground: "#FAF9F5", surface: "#FFFFFF", surface2: "#F1EDE3", ink: "#1C1917",
  muted: "#66615A", hairline: "#DDD6C9", rim: "#1C1917", accent: "#C9522B",
  accent2: "#22557A", success: "#2F6F56", error: "#B93829",
  codeDim: "#8A8277", codeKey: "#22557A", codeStr: "#2F6F56",
  stageGlow: "rgba(255, 255, 255, 0.78)", shadowPlate: "none",
  flipGround: "#F1EDE3", flipInk: "#1C1917", captionBg: "#1C1917", captionInk: "#FAF9F5",
  display: "'Instrument Serif', serif", serif: "'Instrument Serif', serif",
  body: "'Inter', sans-serif", mono: "'JetBrains Mono', monospace",
};
const DARK = {
  ground: "#1C1917", surface: "#272421", surface2: "#37322D", ink: "#FAF9F5",
  muted: "#C4BDB1", hairline: "#514A43", rim: "#DDD6C9", accent: "#FF9169",
  accent2: "#92CAF0", success: "#8ED4B5", error: "#FF9388",
  codeDim: "#B6AB9D", codeKey: "#92CAF0", codeStr: "#8ED4B5",
  stageGlow: "rgba(255, 249, 230, 0.04)", flipGround: "#37322D", flipInk: "#FAF9F5",
  captionBg: "#FAF9F5", captionInk: "#1C1917",
};

const OPTIONAL_LIBS = {
  katex: ["katex.min.js", "katex.min.css"],
  rough: ["rough.js"],
  d3: ["d3.min.js"],
  three: ["three.module.min.js"],
};

const RIG_FILES = ["beat-runtime.js", "motion-primitives.js", "camera-and-code.js", "components.js", "reactive-stage.js"];
const CJK_RE = /[\u3000-\u9fff\uff00-\uffef]/;

function sha256(input) {
  return createHash("sha256").update(input).digest("hex");
}

function sha256File(filePath) {
  if (!existsSync(filePath)) return "";
  return sha256(readFileSync(filePath));
}

function workDirFor(projectDir) {
  const abs = resolve(projectDir);
  const slug = basename(abs).replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 36) || "video";
  const hash = createHash("sha1").update(abs).digest("hex").slice(0, 10);
  return join(CACHE_DIR, "work", `${slug}-${hash}`);
}

function linkOrCopy(src, dst, forceCopy = false) {
  mkdirSync(dirname(dst), { recursive: true });
  if (existsSync(dst)) {
    if (!forceCopy) {
      try {
        const s = statSync(src);
        const d = statSync(dst);
        if (s.ino === d.ino && s.dev === d.dev) return;
      } catch {
        // re-link below
      }
    }
    rmSync(dst, { force: true });
  }
  if (!forceCopy) {
    try {
      linkSync(src, dst);
      return;
    } catch {
      // cross-device link fallback
    }
  }
  copyFileSync(src, dst);
}

function syncTree(srcDir, dstDir, forceCopy = false) {
  if (!existsSync(srcDir)) return;
  mkdirSync(dstDir, { recursive: true });
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const s = join(srcDir, entry.name);
    const d = join(dstDir, entry.name);
    if (entry.isDirectory()) syncTree(s, d, forceCopy);
    else linkOrCopy(s, d, forceCopy);
  }
}

function runCmd(bin, args, opts = {}) {
  const res = spawnSync(bin, args, { encoding: "utf8", maxBuffer: 50 * 1024 * 1024, ...opts });
  if (res.status !== 0) {
    const detail = (res.stderr || res.stdout || res.error?.message || "").trim();
    throw new Error(`Command failed (${bin} ${args.join(" ")}):\n${detail}`);
  }
  return res;
}

function resolvePalette(video, cjk = CJK_RE.test(JSON.stringify(video))) {
  const fonts = cjk ? {
    display: "'Instrument Serif', 'Noto Serif SC', serif",
    serif: "'Instrument Serif', 'Noto Serif SC', serif",
    body: "'Inter', 'Noto Sans SC', sans-serif",
    mono: "'JetBrains Mono', 'Noto Sans SC', monospace",
  } : {};
  return { ...PAPER, ...(video.dark ? DARK : {}), ...fonts, ...video.themeOverrides, includeCjk: cjk };
}

function projectNeedsCjk(projectDir, video) {
  if (video.language === "zh" || video.language === "bilingual") return true;
  if (CJK_RE.test(JSON.stringify(video))) return true;
  const coverPath = join(projectDir, "cover.html");
  if (existsSync(coverPath) && CJK_RE.test(readFileSync(coverPath, "utf8"))) return true;
  for (const ch of video.chapters || []) {
    const f = join(projectDir, ch.file || `chapters/${ch.id}.html`);
    if (existsSync(f) && CJK_RE.test(readFileSync(f, "utf8"))) return true;
  }
  return false;
}

function stageFonts(cacheFontsDir, dstFontsDir, prefixes, includeCjk, forceCopy = false) {
  mkdirSync(dstFontsDir, { recursive: true });
  const cssPath = join(cacheFontsDir, "fonts.css");
  if (!existsSync(cssPath)) {
    writeFileSync(join(dstFontsDir, "fonts.css"), "/* Run setup_env.sh to cache offline fonts */\n");
    return [];
  }
  const activePrefixes = includeCjk
    ? prefixes
    : prefixes.filter((p) => !p.startsWith("NotoSansSC") && !p.startsWith("NotoSerifSC"));

  const blocks = readFileSync(cssPath, "utf8")
    .split(/(?=@font-face\s*\{)/g)
    .map((b) => b.trim())
    .filter(Boolean);
  const keptCss = [];
  const staged = [];

  for (const block of blocks) {
    const m = block.match(/url\(['"]?([^'")]+)['"]?\)/);
    if (!m) continue;
    const fname = m[1];
    if (!activePrefixes.some((p) => fname.startsWith(p))) continue;
    const src = join(cacheFontsDir, fname);
    if (existsSync(src)) {
      linkOrCopy(src, join(dstFontsDir, fname), forceCopy);
      keptCss.push(block);
      staged.push(fname);
    }
  }

  writeFileSync(
    join(dstFontsDir, "fonts.css"),
    keptCss.length > 0 ? keptCss.join("\n\n") + "\n" : "/* No matching cached fonts */\n"
  );
  return staged;
}

function resolveVendorFiles(cacheVendorDir, libs) {
  const wanted = new Set(["gsap.min.js"]);
  for (const lib of libs || []) {
    if (!Object.hasOwn(OPTIONAL_LIBS, lib)) {
      throw new Error(`Unknown library '${lib}'. Supported: ${Object.keys(OPTIONAL_LIBS).join(", ")}`);
    }
    for (const f of OPTIONAL_LIBS[lib]) wanted.add(f);
  }
  for (const fname of wanted) {
    const src = join(cacheVendorDir, fname);
    if (!existsSync(src)) {
      throw new Error(`Missing cached vendor ${src}. Run scripts/setup_env.sh first.`);
    }
    if (fname === "katex.min.css") {
      const fonts = readFileSync(src, "utf8").match(/fonts\/KaTeX_[\w-]+\.woff2/g) || [];
      for (const font of fonts) wanted.add(font);
    }
  }
  return [...wanted];
}

function stageSharedAssets(projectDir, targetDir, video, palette, forceCopy = false) {
  const fontsStaged = stageFonts(
    join(CACHE_DIR, "fonts"),
    join(targetDir, "assets", "fonts"),
    ["InstrumentSerif-", "Inter-", "JetBrainsMono-", "NotoSansSC-", "NotoSerifSC-"],
    palette.includeCjk,
    forceCopy
  );

  const vendorDir = join(CACHE_DIR, "vendor");
  const vendorFiles = resolveVendorFiles(vendorDir, video.libs || []);
  for (const file of vendorFiles) {
    linkOrCopy(join(vendorDir, file), join(targetDir, "assets", "vendor", file), forceCopy);
  }

  for (const f of RIG_FILES) {
    const src = join(SKILL_DIR, "assets", "rig", f);
    if (existsSync(src)) linkOrCopy(src, join(targetDir, "assets", "rig", f), forceCopy);
  }

  // Forward any user-provided custom assets in <project>/assets/ (images, SVGs, custom media)
  const userAssets = join(projectDir, "assets");
  if (existsSync(userAssets)) {
    for (const entry of readdirSync(userAssets, { withFileTypes: true })) {
      if (["fonts", "vendor", "rig"].includes(entry.name)) continue;
      const s = join(userAssets, entry.name);
      const d = join(targetDir, "assets", entry.name);
      if (entry.isDirectory()) syncTree(s, d, forceCopy);
      else linkOrCopy(s, d, forceCopy);
    }
  }

  return { fontsStaged, vendorFiles };
}

function applyPalette(html, palette) {
  const tokens = {};
  for (const key of Object.keys(PAPER)) {
    const name = key.replace(/[A-Z0-9]/g, c => `-${c.toLowerCase()}`);
    const prefix = ["display", "body", "serif", "mono"].includes(key) ? "font-"
      : /^(caption|shadow)/.test(key) ? "" : "color-";
    tokens[prefix + name] = palette[key];
  }
  return html
    .replace(/(--([\w-]+):\s*)([^;]+);/g, (match, start, key) =>
      Object.hasOwn(tokens, key) ? `${start}${tokens[key]};` : match)
    .replace(/("id":"(color-[\w-]+)"[^}]*"default":")[^"]*/g,
      (match, start, key) => tokens[key] ? start + tokens[key] : match);
}

function applyThemeTokens(html, palette, { width, height, fps, title, isPortrait, motionBlur }) {
  const safeTitle = String(title || "Mechanism Explained")
    .replaceAll("&", "&amp;")
    .replaceAll("'", "&#39;")
    .replaceAll('"', "&quot;");

  let out = applyPalette(html, palette)
    .replaceAll("Mechanism Explained", () => safeTitle)
    .replace(/data-width="1920"/g, `data-width="${width}"`)
    .replace(/data-height="1080"/g, `data-height="${height}"`)
    .replace(/data-fps="\d+"/g, `data-fps="${fps}"`)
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

function buildIndexHtml(palette, video, { hosts, totalDuration, hasAudio }) {
  const isPortrait = video.aspect === "9:16";
  const width = isPortrait ? 1080 : 1920;
  const height = isPortrait ? 1920 : 1080;
  const fps = Number(video.fps || 60);
  const rigDir = join(SKILL_DIR, "assets", "rig");
  let html = applyThemeTokens(readFileSync(join(rigDir, "index-shell.html"), "utf8"), palette, {
    width,
    height,
    fps,
    title: video.title,
    isPortrait,
    motionBlur: Boolean(video.motionBlur),
  });

  if ((video.libs || []).includes("katex")) {
    html = html.replace(
      "</head>",
      '    <link rel="stylesheet" href="assets/vendor/katex.min.css" />\n    <script src="assets/vendor/katex.min.js"></script>\n  </head>'
    );
  }

  html = html.replace(
    /(<div[^>]*\bid="root"[^>]*\bdata-duration=")[^"]*(")/,
    `$1${totalDuration}$2`
  );

  const hostsMarkup = hosts
    .map(
      (h) =>
        `      <div\n` +
        `        id="${h.id}"\n` +
        `        class="clip scene-host"\n` +
        `        data-composition-id="${h.id}"\n` +
        `        data-composition-src="compositions/${h.id}.html"\n` +
        `        data-start="${h.start}"\n` +
        `        data-duration="${h.duration}"\n` +
        `        data-track-index="1"\n` +
        `        data-track-kind="graphics"\n` +
        `        data-width="${width}"\n` +
        `        data-height="${height}"\n` +
        `      ></div>`
    )
    .join("\n");

  html = html.replace(
    /<!-- __SCENE_HOSTS__ -->[\s\S]*?<\/div>\s*\n/,
    `<!-- __SCENE_HOSTS__ -->\n${hostsMarkup}\n`
  );

  const audioMarkup = hasAudio
    ? `      <audio\n` +
      `        id="audio-master"\n` +
      `        class="clip"\n` +
      `        src="assets/audio/master.wav"\n` +
      `        data-start="0"\n` +
      `        data-duration="${totalDuration}"\n` +
      `        data-volume="1"\n` +
      `        data-track-index="3"\n` +
      `      ></audio>`
    : "";

  html = html.replace("<!-- __AUDIO_TAG__ -->", audioMarkup);
  return html;
}

function loadVideoSpec(projectDir) {
  const specPath = join(projectDir, "video.json");
  if (!existsSync(specPath)) {
    throw new Error(`Missing ${specPath}. Run 'render.mjs init <dir>' first.`);
  }
  const video = JSON.parse(readFileSync(specPath, "utf8"));
  if (!Array.isArray(video.chapters) || video.chapters.length === 0) {
    throw new Error("video.json must contain a non-empty 'chapters' array.");
  }
  for (const ch of video.chapters) {
    if (!ch.id || !Array.isArray(ch.beats) || ch.beats.length === 0) {
      throw new Error(`Chapter '${ch.id || "?"}' must define 'id' and a non-empty 'beats' array.`);
    }
  }
  return video;
}

function normalizeToken(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "")
    .trim();
}

function canResolvePhrase(beat, phrase) {
  const target = normalizeToken(phrase);
  if (!target) return true;
  const words = Array.isArray(beat.words) ? beat.words : [];
  if (words.length > 0) {
    const normWords = words.map((w) => normalizeToken(w.word || w.text));
    for (let i = 0; i < normWords.length; i++) {
      if (normWords[i] && normWords[i] === target) return true;
    }
    const maxSpan = Math.min(normWords.length, Math.max(12, target.length + 4));
    for (let i = 0; i < normWords.length; i++) {
      if (!normWords[i]) continue;
      let acc = "";
      for (let j = i; j < Math.min(normWords.length, i + maxSpan); j++) {
        acc += normWords[j];
        if (acc === target || acc.includes(target)) return true;
        if (acc.length > target.length + 8) break;
      }
    }
    for (let i = 0; i < normWords.length; i++) {
      const wn = normWords[i];
      if (!wn) continue;
      if (wn.includes(target)) return true;
      if (wn.length >= 2 && target.length >= 2 && target.includes(wn) && wn.length >= Math.ceil(target.length * 0.6)) {
        return true;
      }
    }
  }
  return normalizeToken(beat.spoken || "").includes(target);
}

function stripJsComments(src) {
  return src
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");
}

function checkChapterAnchors(chapterHtmlPath, chapterId, beatMap) {
  const errors = [];
  if (!existsSync(chapterHtmlPath)) {
    errors.push(`Missing chapter file: ${chapterHtmlPath}`);
    return errors;
  }
  const text = stripJsComments(readFileSync(chapterHtmlPath, "utf8"));
  const aliases = new Set(["clock", "__CLOCK__"]);
  for (const m of text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=[^;\n]*forScene\(/g)) {
    aliases.add(m[1]);
  }
  const aliasPat = [...aliases].map((a) => a.replace(/\$/g, "\\$")).join("|");
  const beatCallRe = new RegExp(`\\b(?:${aliasPat})\\.(T|E|S|D|P|beat)\\(\\s*["']([^"']+)["']`, "g");
  const wordCallRe = new RegExp(`\\b(?:${aliasPat})\\.(B|Wd)\\(\\s*["']([^"']+)["']\\s*,\\s*["']([^"']+)["']`, "g");

  for (const m of text.matchAll(/forScene\(\s*["']([^"']+)["']\s*\)/g)) {
    if (m[1] !== chapterId) {
      errors.push(`${basename(chapterHtmlPath)}: forScene("${m[1]}") does not match chapter id "${chapterId}"`);
    }
  }
  for (const m of text.matchAll(beatCallRe)) {
    if (!beatMap[m[2]]) {
      errors.push(`${basename(chapterHtmlPath)}: unknown beat "${m[2]}" in ${m[1]}()`);
    }
  }
  for (const m of text.matchAll(wordCallRe)) {
    const b = beatMap[m[2]];
    if (!b) {
      errors.push(`${basename(chapterHtmlPath)}: unknown beat "${m[2]}" in ${m[1]}()`);
    } else if (!canResolvePhrase(b, m[3])) {
      errors.push(`${basename(chapterHtmlPath)}: anchor phrase "${m[3]}" not found in beat "${m[2]}" ("${b.spoken}")`);
    }
  }
  return errors;
}

function formatChapterTimestamp(sec, includeHours) {
  const whole = Math.max(0, Math.floor(sec + 0.001));
  const hh = Math.floor(whole / 3600);
  const mm = Math.floor((whole % 3600) / 60);
  const ss = whole % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return includeHours || hh > 0 ? `${pad(hh)}:${pad(mm)}:${pad(ss)}` : `${pad(mm)}:${pad(ss)}`;
}

function formatSrtTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const hh = Math.floor(ms / 3600000);
  const mm = Math.floor((ms % 3600000) / 60000);
  const ss = Math.floor((ms % 60000) / 1000);
  const rem = ms % 1000;
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  return `${pad(hh)}:${pad(mm)}:${pad(ss)},${pad(rem, 3)}`;
}

function escapeFfmeta(text) {
  return String(text || "").replace(/[=;#\\\n]/g, (ch) => (ch === "\n" ? " " : `\\${ch}`));
}

/* ========================================================================
 * Subcommand: init
 * ====================================================================== */
function cmdInit(args) {
  const opts = {
    projectDir: "",
    title: "Mechanism Explained",
    dark: false,
    aspect: "16:9",
    fps: 60,
    chapters: 1,
    libs: [],
    motionBlur: false,
    force: false,
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--title" && args[i + 1]) opts.title = args[++i];
    else if (a === "--dark") opts.dark = true;
    else if (a === "--aspect" && args[i + 1]) opts.aspect = args[++i];
    else if (a === "--fps" && args[i + 1]) opts.fps = Number(args[++i]);
    else if (a === "--chapters" && args[i + 1]) opts.chapters = Math.max(1, Number(args[++i]));
    else if (a === "--motion-blur") opts.motionBlur = true;
    else if (a === "--force") opts.force = true;
    else if (a === "--libs" && args[i + 1]) {
      opts.libs = args[++i].split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    } else if (!a.startsWith("--") && !opts.projectDir) {
      opts.projectDir = a;
    } else throw new Error(`Unexpected init argument: ${a}`);
  }
  if (!opts.projectDir) {
    throw new Error("Usage: render.mjs init <project-dir> [--title ...] [--dark] [--aspect 16:9|9:16] [--fps 60] [--chapters 1]");
  }
  if (!["16:9", "9:16"].includes(opts.aspect)) {
    throw new Error(`Invalid aspect '${opts.aspect}'. Use 16:9 or 9:16.`);
  }
  if (!Number.isInteger(opts.fps) || opts.fps < 1 || opts.fps > 120) {
    throw new Error(`Invalid fps '${opts.fps}'.`);
  }

  const projectDir = resolve(opts.projectDir);
  const specPath = join(projectDir, "video.json");
  if (existsSync(specPath) && !opts.force) {
    throw new Error(`Project already has video.json at ${specPath}. Edit it in place or pass --force.`);
  }

  const palette = resolvePalette({ title: opts.title, dark: opts.dark });
  const isPortrait = opts.aspect === "9:16";
  const width = isPortrait ? 1080 : 1920;
  const height = isPortrait ? 1920 : 1080;
  const rigDir = join(SKILL_DIR, "assets", "rig");
  const sceneTemplate = readFileSync(join(rigDir, "scene-shell.html"), "utf8");
  const coverTemplate = readFileSync(join(rigDir, "cover-shell.html"), "utf8");

  mkdirSync(join(projectDir, "chapters"), { recursive: true });

  const chapterList = [];
  for (let idx = 1; idx <= opts.chapters; idx++) {
    const cid = `c${String(idx).padStart(2, "0")}`;
    const relFile = `chapters/${cid}.html`;
    chapterList.push({
      id: cid,
      title: opts.chapters === 1 ? opts.title : `Chapter ${idx}`,
      file: relFile,
      beats: [
        {
          id: "b01",
          spoken: "Pose the concrete question or starting state here.",
          pauseAfter: 0.4,
        },
        {
          id: "b02",
          spoken: "Show the decisive change and explain why it happens.",
          pauseAfter: 1.4,
        },
      ],
    });

    const sceneHtml = applyThemeTokens(
      sceneTemplate.replaceAll('"c01"', `"${cid}"`).replaceAll("'c01'", `'${cid}'`),
      palette,
      { width, height, fps: opts.fps, title: opts.title, isPortrait, motionBlur: false }
    );
    writeFileSync(join(projectDir, relFile), sceneHtml, "utf8");
  }

  const video = {
    title: opts.title,
    dark: opts.dark,
    aspect: opts.aspect,
    fps: opts.fps,
    language: "auto",
    motionBlur: opts.motionBlur,
    chapterBar: opts.chapters >= 2,
    bgm: "none",
    libs: opts.libs,
    chapters: chapterList,
  };
  writeFileSync(specPath, JSON.stringify(video, null, 2) + "\n", "utf8");

  const coverHtml = applyThemeTokens(coverTemplate, palette, {
    width,
    height,
    fps: opts.fps,
    title: opts.title,
    isPortrait,
    motionBlur: false,
  });
  writeFileSync(join(projectDir, "cover.html"), coverHtml, "utf8");

  console.log(
    JSON.stringify(
      {
        ok: true,
        projectDir,
        dark: opts.dark,
        aspect: opts.aspect,
        fps: opts.fps,
        chapters: chapterList.map((c) => c.id),
        copiedAssets: 0,
      },
      null,
      2
    )
  );
}

/* ========================================================================
 * Subcommand: sync
 * ====================================================================== */
function syncProject(projectDir, opts = {}) {
  const absProject = resolve(projectDir);
  const video = loadVideoSpec(absProject);
  const palette = resolvePalette(video, projectNeedsCjk(absProject, video));
  const workDir = workDirFor(absProject);
  mkdirSync(join(workDir, "chapters"), { recursive: true });
  mkdirSync(join(workDir, "renders"), { recursive: true });

  const silent = Boolean(opts.silent || video.silent);
  const fps = Number(video.fps || 60);
  const aspect = video.aspect || "16:9";
  const selectedIds = opts.chapters && opts.chapters.length ? new Set(opts.chapters) : null;

  // Phase 1: synthesize & master each chapter (beat-cached + master-hashed)
  const chapterResults = [];
  for (let i = 0; i < video.chapters.length; i++) {
    const ch = video.chapters[i];
    const cid = ch.id;
    const chWork = join(workDir, "chapters", cid);
    mkdirSync(join(chWork, "compositions"), { recursive: true });

    stageSharedAssets(absProject, chWork, video, palette, false);

    // Sync chapter HTML into staged compositions/<cid>.html
    const srcHtml = join(absProject, ch.file || `chapters/${cid}.html`);
    if (existsSync(srcHtml)) {
      copyFileSync(srcHtml, join(chWork, "compositions", `${cid}.html`));
    }

    const beatsDoc = {
      title: ch.title || video.title,
      chapterId: cid,
      aspect,
      fps,
      language: ch.language || video.language || "auto",
      voice: ch.voice || video.voice || "",
      speed: ch.speed || video.speed || opts.speed || 1.02,
      silent,
      bgm: ch.bgm ?? video.bgm ?? "none",
      leadInSec: ch.leadInSec ?? (i === 0 ? 0.25 : 0.35),
      isLastChapter: i === video.chapters.length - 1,
      beats: ch.beats.map((b) => ({ ...b, scene: cid })),
    };
    writeFileSync(join(chWork, "beats.json"), JSON.stringify(beatsDoc, null, 2) + "\n", "utf8");

    const needSynth = !selectedIds || selectedIds.has(cid) || !existsSync(join(chWork, "cues.json"));
    if (needSynth) {
      const ttsArgs = [join(SCRIPT_DIR, "tts_and_align.py"), chWork, "--aspect", aspect];
      if (opts.provider) ttsArgs.push("--provider", opts.provider);
      if (opts.voice) ttsArgs.push("--voice", opts.voice);
      if (opts.speed) ttsArgs.push("--speed", String(opts.speed));
      if (silent) ttsArgs.push("--silent");
      if (opts.offline) ttsArgs.push("--offline");
      if (opts.noCache) ttsArgs.push("--no-cache");
      if (opts.audit) ttsArgs.push("--audit");
      runCmd(PYTHON, ttsArgs);
    }

    const cues = JSON.parse(readFileSync(join(chWork, "cues.json"), "utf8"));

    // Master audio only when voice_full.wav, SFX specs, or BGM changed
    if (!silent) {
      const voiceHash = sha256File(join(chWork, "assets", "audio", "voice_full.wav"));
      const masterSig = sha256(
        JSON.stringify({
          voiceHash,
          bgm: beatsDoc.bgm,
          sfx: ch.beats.map((b) => ({ id: b.id, sfx: b.sfx || [] })),
        })
      );
      const sigPath = join(chWork, "assets", "audio", ".master.sha256");
      const masterWav = join(chWork, "assets", "audio", "master.wav");
      const prevSig = existsSync(sigPath) ? readFileSync(sigPath, "utf8").trim() : "";
      if (opts.noCache || !existsSync(masterWav) || prevSig !== masterSig) {
        const masterArgs = [join(SCRIPT_DIR, "audio_master.py"), chWork];
        if (beatsDoc.bgm) masterArgs.push("--bgm", String(beatsDoc.bgm));
        runCmd(PYTHON, masterArgs);
        writeFileSync(sigPath, masterSig + "\n", "utf8");
      }
    }

    chapterResults.push({ ch, cid, chWork, srcHtml, cues });
  }

  // Phase 2: compute global chapter timeline & write per-chapter beats.js + index.html
  let cursor = 0;
  const globalChapters = [];
  for (const item of chapterResults) {
    const dur = Number(item.cues.totalDuration || 0);
    const start = Number(cursor.toFixed(3));
    const end = Number((cursor + dur).toFixed(3));
    globalChapters.push({
      id: item.cid,
      title: item.ch.title || item.cid,
      start,
      end,
      duration: Number(dur.toFixed(3)),
    });
    cursor = end;
  }
  const totalDuration = Number(cursor.toFixed(3));
  const showBar = video.chapterBar !== false && globalChapters.length >= 2;
  const anchorErrors = [];

  for (let i = 0; i < chapterResults.length; i++) {
    const { cid, chWork, srcHtml, cues } = chapterResults[i];
    const chDur = globalChapters[i].duration;

    const beatMap = {};
    for (const cb of cues.beats || []) {
      beatMap[cb.id] = {
        id: cb.id,
        scene: cid,
        start: cb.start,
        speechEnd: cb.speechEnd,
        end: cb.end,
        duration: cb.duration,
        pauseAfter: cb.pauseAfter,
        spoken: cb.spoken,
        words: cb.words || [],
      };
    }

    const compiled = {
      fps,
      language: cues.language || video.language || "auto",
      silent,
      totalDuration: chDur,
      sceneOrder: [cid],
      scenes: { [cid]: { id: cid, start: 0, end: chDur, duration: chDur, beats: Object.keys(beatMap) } },
      beats: beatMap,
      captions: cues.captions || [],
    };

    const chaptersPayload = {
      totalDuration,
      currentIndex: i,
      showBar,
      chapters: globalChapters,
    };

    const beatsJs =
      "/* Generated by scripts/render.mjs — do not edit by hand */\n" +
      `window.__CHAPTERS__ = ${JSON.stringify(chaptersPayload, null, 2)};\n` +
      `window.__BEATS_DATA__ = ${JSON.stringify(compiled, null, 2)};\n` +
      "if (window.HFBeat) { window.__CLOCK__ = window.HFBeat.createClock(window.__BEATS_DATA__); }\n";
    writeFileSync(join(chWork, "assets", "beats.js"), beatsJs, "utf8");

    const indexHtml = buildIndexHtml(palette, video, {
      hosts: [{ id: cid, start: 0, duration: chDur }],
      totalDuration: chDur,
      hasAudio: !silent,
    });
    writeFileSync(join(chWork, "index.html"), indexHtml, "utf8");

    if (!opts.skipAnchorCheck) {
      anchorErrors.push(...checkChapterAnchors(srcHtml, cid, beatMap));
    }
  }

  const timeline = {
    title: video.title,
    fps,
    aspect,
    silent,
    totalDuration,
    chapterBar: showBar,
    workDir,
    chapters: globalChapters.map((gc, idx) => ({
      ...gc,
      beats: chapterResults[idx].cues.beats.map((b) => ({
        id: b.id,
        start: b.start,
        speechEnd: b.speechEnd,
        end: b.end,
        spoken: b.spoken,
        words: b.words,
      })),
    })),
  };
  writeFileSync(join(workDir, "timeline.json"), JSON.stringify(timeline, null, 2) + "\n", "utf8");

  return { video, palette, workDir, chapterResults, globalChapters, totalDuration, showBar, anchorErrors, timeline };
}

function parseCommonSyncFlags(args) {
  const opts = {
    projectDir: "",
    chapters: [],
    provider: "",
    voice: "",
    speed: 0,
    silent: false,
    offline: false,
    noCache: false,
    audit: false,
    outPath: "",
    quality: "delivery",
    resolution: "",
    skipCover: false,
    force: false,
    beats: "",
    at: "",
    port: "",
    background: false,
    all: false,
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if ((a === "-o" || a === "--out") && args[i + 1]) opts.outPath = resolve(args[++i]);
    else if (a === "--chapter" && args[i + 1]) {
      opts.chapters.push(...args[++i].split(",").map((s) => s.trim()).filter(Boolean));
    } else if (a === "--provider" && args[i + 1]) opts.provider = args[++i];
    else if (a === "--voice" && args[i + 1]) opts.voice = args[++i];
    else if (a === "--speed" && args[i + 1]) opts.speed = Number(args[++i]);
    else if (a === "--quality" && args[i + 1]) opts.quality = args[++i];
    else if (a === "--resolution" && args[i + 1]) opts.resolution = args[++i];
    else if (a === "--beats" && args[i + 1]) opts.beats = args[++i];
    else if (a === "--at" && args[i + 1]) opts.at = args[++i];
    else if (a === "--port" && args[i + 1]) opts.port = args[++i];
    else if (a === "--silent") opts.silent = true;
    else if (a === "--offline") opts.offline = true;
    else if (a === "--no-cache") opts.noCache = true;
    else if (a === "--audit") opts.audit = true;
    else if (a === "--skip-cover") opts.skipCover = true;
    else if (a === "--force") opts.force = true;
    else if (a === "--background") opts.background = true;
    else if (a === "--all") opts.all = true;
    else if (!a.startsWith("--") && !opts.projectDir) opts.projectDir = a;
  }
  return opts;
}

function cmdSync(args) {
  const opts = parseCommonSyncFlags(args);
  if (!opts.projectDir) throw new Error("Usage: render.mjs sync <project-dir> [--chapter c01] [--silent]");
  const res = syncProject(opts.projectDir, { ...opts, skipAnchorCheck: true });
  console.log(
    JSON.stringify(
      {
        ok: true,
        workDir: res.workDir,
        timeline: join(res.workDir, "timeline.json"),
        totalDuration: res.totalDuration,
        chapters: res.globalChapters,
      },
      null,
      2
    )
  );
}

/* ========================================================================
 * Subcommand: build (per-chapter cached render + FFmpeg stitch + MP4 chapters)
 * ====================================================================== */
function cmdBuild(args) {
  const opts = parseCommonSyncFlags(args);
  if (!opts.projectDir) throw new Error("Usage: render.mjs build <project-dir> [-o <output.mp4>] [--chapter c01]");
  const absProject = resolve(opts.projectDir);
  const res = syncProject(absProject, opts);

  if (res.anchorErrors.length > 0) {
    throw new Error("Clock anchor errors detected before render:\n  - " + res.anchorErrors.join("\n  - "));
  }

  const fps = Number(res.video.fps || 60);
  const silent = Boolean(opts.silent || res.video.silent);
  const explicitSet = opts.chapters.length ? new Set(opts.chapters) : null;
  const rendered = [];
  const reused = [];

  for (let i = 0; i < res.chapterResults.length; i++) {
    const { cid, chWork } = res.chapterResults[i];
    const mp4Out = join(res.workDir, "renders", `${cid}.mp4`);
    const hashFile = join(res.workDir, "renders", `${cid}.sha256`);

    const fingerprint = sha256(
      JSON.stringify({
        html: sha256File(join(chWork, "compositions", `${cid}.html`)),
        index: sha256File(join(chWork, "index.html")),
        rig: RIG_FILES.map(file => sha256File(join(chWork, "assets", "rig", file))),
        beatsJs: sha256File(join(chWork, "assets", "beats.js")),
        audio: silent ? "silent" : sha256File(join(chWork, "assets", "audio", "master.wav")),
        quality: opts.quality,
        fps,
        resolution: opts.resolution || "native",
      })
    );

    const prevHash = existsSync(hashFile) ? readFileSync(hashFile, "utf8").trim() : "";
    const mustRender =
      opts.force ||
      !existsSync(mp4Out) ||
      (explicitSet ? explicitSet.has(cid) && (opts.force || prevHash !== fingerprint) : prevHash !== fingerprint);

    if (!mustRender) {
      reused.push(cid);
      continue;
    }

    const hfArgs = ["render", chWork, "--quality", opts.quality, "--fps", String(fps), "-o", mp4Out];
    if (opts.resolution) hfArgs.push("--resolution", opts.resolution);
    runCmd("hyperframes", hfArgs, { stdio: ["ignore", "pipe", "pipe"] });
    writeFileSync(hashFile, fingerprint + "\n", "utf8");
    rendered.push(cid);
  }

  // Output paths
  const defaultSlug = basename(absProject).replace(/-project$/, "");
  const outMp4 = opts.outPath || join(dirname(absProject), `${defaultSlug}.mp4`);
  const outStem = outMp4.replace(/\.mp4$/i, "");
  const outSrt = `${outStem}.srt`;
  const outChaptersTxt = `${outStem}-chapters.txt`;
  const outCover = `${outStem}-cover.png`;
  mkdirSync(dirname(outMp4), { recursive: true });

  // Stitch chapters + embed native MP4 chapter markers (FFMETADATA1)
  const chapterMp4s = res.globalChapters.map((gc) => join(res.workDir, "renders", `${gc.id}.mp4`));
  if (chapterMp4s.length === 1) {
    runCmd("ffmpeg", ["-y", "-v", "error", "-i", chapterMp4s[0], "-c", "copy", "-movflags", "+faststart", outMp4]);
  } else {
    const concatFile = join(res.workDir, "concat.txt");
    const concatLines = chapterMp4s.map((p) => `file '${p.replaceAll("'", "'\\''")}'`);
    writeFileSync(concatFile, concatLines.join("\n") + "\n", "utf8");

    const metaFile = join(res.workDir, "chapters.ffmeta");
    const metaLines = [";FFMETADATA1", `title=${escapeFfmeta(res.video.title)}`, ""];
    for (const gc of res.globalChapters) {
      const startMs = Math.round(gc.start * 1000);
      const endMs = Math.max(startMs + 1, Math.round(gc.end * 1000));
      metaLines.push("[CHAPTER]", "TIMEBASE=1/1000", `START=${startMs}`, `END=${endMs}`, `title=${escapeFfmeta(gc.title)}`, "");
    }
    writeFileSync(metaFile, metaLines.join("\n"), "utf8");

    const ffArgs = [
      "-y", "-v", "error",
      "-f", "concat", "-safe", "0", "-i", concatFile,
      "-i", metaFile,
      "-map", "0:v:0",
      "-map_metadata", "1",
      "-map_chapters", "1",
    ];
    if (!silent) {
      ffArgs.push("-map", "0:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k");
    } else {
      ffArgs.push("-c:v", "copy", "-an");
    }
    ffArgs.push("-movflags", "+faststart", outMp4);
    runCmd("ffmpeg", ffArgs);
  }

  // Merge global SRT across all chapters
  const srtLines = [];
  let srtIdx = 1;
  for (let i = 0; i < res.chapterResults.length; i++) {
    const offset = res.globalChapters[i].start;
    for (const cap of res.chapterResults[i].cues.captions || []) {
      srtLines.push(
        String(srtIdx++),
        `${formatSrtTime(offset + cap.start)} --> ${formatSrtTime(offset + cap.end)}`,
        cap.text,
        ""
      );
    }
  }
  writeFileSync(outSrt, srtLines.join("\n"), "utf8");

  // Export Bilibili / YouTube chapter timestamps when >= 2 chapters
  let wroteChaptersTxt = null;
  if (res.globalChapters.length >= 2) {
    const includeHours = res.totalDuration >= 3600;
    const lines = res.globalChapters.map((gc) => `${formatChapterTimestamp(gc.start, includeHours)} ${gc.title}`);
    writeFileSync(outChaptersTxt, lines.join("\n") + "\n", "utf8");
    wroteChaptersTxt = outChaptersTxt;
  }

  // Render standalone cover poster
  let wroteCover = null;
  const srcCover = join(absProject, "cover.html");
  if (!opts.skipCover && existsSync(srcCover)) {
    const coverStage = join(res.workDir, "cover-stage");
    mkdirSync(coverStage, { recursive: true });
    stageSharedAssets(absProject, coverStage, res.video, res.palette, false);
    writeFileSync(join(coverStage, "cover.html"), applyPalette(readFileSync(srcCover, "utf8"), res.palette));
    runCmd(process.execPath, [
      join(SCRIPT_DIR, "cover_render.mjs"),
      coverStage,
      "-o",
      outCover,
      "--aspect",
      res.video.aspect || "16:9",
      "--json",
    ]);
    wroteCover = outCover;
  }

  // Probe delivered MP4
  const probe = JSON.parse(
    runCmd("ffprobe", [
      "-v", "error",
      "-show_entries", "stream=codec_type,codec_name,width,height,avg_frame_rate:format=duration,size:chapter=id,start_time,end_time",
      "-of", "json",
      outMp4,
    ]).stdout
  );
  const vStream = (probe.streams || []).find((s) => s.codec_type === "video") || {};

  console.log(
    JSON.stringify(
      {
        ok: true,
        mp4: outMp4,
        srt: outSrt,
        chaptersTxt: wroteChaptersTxt,
        cover: wroteCover,
        project: absProject,
        durationSec: Number(Number(probe.format?.duration || res.totalDuration).toFixed(2)),
        sizeBytes: Number(probe.format?.size || 0),
        video: { codec: vStream.codec_name, width: vStream.width, height: vStream.height, fps: vStream.avg_frame_rate },
        embeddedChapters: (probe.chapters || []).length,
        renderedChapters: rendered,
        reusedChapters: reused,
        chapters: res.globalChapters,
      },
      null,
      2
    )
  );
}

/* ========================================================================
 * Subcommand: frames (lightweight chapter spot-check sheet)
 * ====================================================================== */
function cmdFrames(args) {
  const opts = parseCommonSyncFlags(args);
  if (!opts.projectDir) throw new Error("Usage: render.mjs frames <project-dir> [--chapter c01] [--beats b01,b02] [--at 0,2.5,5.0]");
  const absProject = resolve(opts.projectDir);
  const res = syncProject(absProject, opts);
  const targetId = opts.chapters[0] || res.globalChapters[0].id;
  const chIdx = res.chapterResults.findIndex((c) => c.cid === targetId);
  if (chIdx < 0) throw new Error(`Unknown chapter '${targetId}'.`);
  const { chWork, cues } = res.chapterResults[chIdx];

  let samples = [];
  if (opts.at) {
    samples = opts.at
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n >= 0)
      .map((t) => ({ label: `${t.toFixed(2)}s`, time: Number(t.toFixed(3)) }));
  } else {
    const pick = opts.beats ? new Set(opts.beats.split(",").map((s) => s.trim())) : null;
    for (let i = 0; i < cues.beats.length; i++) {
      const b = cues.beats[i];
      if (pick && !pick.has(b.id)) continue;
      const tEntry = i === 0 ? 0 : Number(Math.min(b.start + 0.2, (b.start + b.speechEnd) / 2).toFixed(3));
      const tLand = Number(Math.max(tEntry + 0.1, b.speechEnd - 0.25).toFixed(3));
      samples.push({ label: `${b.id} entry`, time: tEntry });
      samples.push({ label: `${b.id} land`, time: Math.min(cues.totalDuration, tLand) });
    }
  }
  if (!samples.length) throw new Error("No frames selected to snapshot.");

  const uniqueTimes = [...new Set(samples.map((s) => s.time))].sort((a, b) => a - b);
  const reviewDir = join(res.workDir, "review", targetId);
  rmSync(reviewDir, { recursive: true, force: true });
  mkdirSync(reviewDir, { recursive: true });
  const elemFile = join(reviewDir, "elements.json");

  runCmd("hyperframes", [
    "snapshot", chWork,
    "--at", uniqueTimes.join(","),
    "--no-end",
    "--elements", elemFile,
    "-o", join(reviewDir, "frames"),
    "--json",
  ]);

  const sheetPath = join(res.workDir, "review", `${targetId}-sheet.jpg`);
  const sheetPy = `
import json, math, sys
from pathlib import Path
from PIL import Image, ImageDraw

elem_path, samples_json, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
frames = {round(f["time"], 3): f["path"] for f in json.loads(Path(elem_path).read_text())["frames"]}
samples = json.loads(samples_json)
first = Image.open(frames[samples[0]["time"]])
w = 480
h = round(w * first.height / first.width)
cols = 3 if first.height > first.width else 4
rows = math.ceil(len(samples) / cols)
sheet = Image.new("RGB", (cols * (w + 10) + 10, rows * (h + 34) + 10), "#222326")
draw = ImageDraw.Draw(sheet)
for idx, s in enumerate(samples):
    r, c = divmod(idx, cols)
    x = 10 + c * (w + 10)
    y = 10 + r * (h + 34)
    draw.text((x + 4, y + 6), f"{s['label']}  ({s['time']:.2f}s)", fill="white")
    with Image.open(frames[s["time"]]) as im:
        sheet.paste(im.resize((w, h), Image.Resampling.LANCZOS), (x, y + 26))
sheet.save(out_path, quality=92, subsampling=0)
`;
  runCmd(PYTHON, ["-c", sheetPy, elemFile, JSON.stringify(samples), sheetPath]);

  console.log(JSON.stringify({ ok: true, chapter: targetId, frames: samples.length, sheet: sheetPath }, null, 2));
}

/* ========================================================================
 * Subcommand: preview
 * ====================================================================== */
function cmdPreview(args) {
  const opts = parseCommonSyncFlags(args);
  if (!opts.projectDir) throw new Error("Usage: render.mjs preview <project-dir> [--chapter c01] [--port 3002]");
  const res = syncProject(resolve(opts.projectDir), opts);
  const targetId = opts.chapters[0] || res.globalChapters[0].id;
  const target = res.chapterResults.find((c) => c.cid === targetId);
  if (!target) throw new Error(`Unknown chapter '${targetId}'.`);
  const hfArgs = ["preview", target.chWork];
  if (opts.port) hfArgs.push("--port", opts.port);
  if (opts.background) hfArgs.push("--background");
  spawnSync("hyperframes", hfArgs, { stdio: "inherit" });
}

/* ========================================================================
 * Subcommand: pack (export lean standalone portable HyperFrames project)
 * ====================================================================== */
function cmdPack(args) {
  const opts = parseCommonSyncFlags(args);
  if (!opts.projectDir || !opts.outPath) {
    throw new Error("Usage: render.mjs pack <project-dir> -o <portable-dir>");
  }
  const absProject = resolve(opts.projectDir);
  const outDir = resolve(opts.outPath);
  const res = syncProject(absProject, opts);
  const silent = Boolean(opts.silent || res.video.silent);

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, "compositions"), { recursive: true });
  mkdirSync(join(outDir, "chapters"), { recursive: true });

  // Copy lean source files
  copyFileSync(join(absProject, "video.json"), join(outDir, "video.json"));
  if (existsSync(join(absProject, "cover.html"))) {
    writeFileSync(join(outDir, "cover.html"), applyPalette(readFileSync(join(absProject, "cover.html"), "utf8"), res.palette));
  }

  // Real-copy only needed fonts (omits CJK .otf when unused), vendor libs, and rig
  const { fontsStaged, vendorFiles } = stageSharedAssets(absProject, outDir, res.video, res.palette, true);

  // Merge all chapters into one standalone multi-scene HyperFrames composition
  const mergedBeats = {};
  const mergedScenes = {};
  const mergedCaptions = [];
  const hosts = [];

  for (let i = 0; i < res.chapterResults.length; i++) {
    const { ch, cid, srcHtml, cues } = res.chapterResults[i];
    const gc = res.globalChapters[i];
    copyFileSync(srcHtml, join(outDir, "chapters", `${cid}.html`));
    copyFileSync(srcHtml, join(outDir, "compositions", `${cid}.html`));
    hosts.push({ id: cid, start: gc.start, duration: gc.duration });

    const beatIds = [];
    for (const cb of cues.beats || []) {
      // Namespace beat IDs if multiple chapters share b01/b02? No: keep chapter-local map if single chapter,
      // or store per-scene lookup so each chapter's clock.forScene(cid) resolves cleanly!
      const globalKey = res.chapterResults.length === 1 ? cb.id : `${cid}:${cb.id}`;
      beatIds.push(globalKey);
      const entry = {
        id: cb.id,
        scene: cid,
        start: Number((gc.start + cb.start).toFixed(3)),
        speechEnd: Number((gc.start + cb.speechEnd).toFixed(3)),
        end: Number((gc.start + cb.end).toFixed(3)),
        duration: cb.duration,
        pauseAfter: cb.pauseAfter,
        spoken: cb.spoken,
        words: (cb.words || []).map((w) => ({
          word: w.word,
          start: Number((gc.start + w.start).toFixed(3)),
          end: Number((gc.start + w.end).toFixed(3)),
        })),
      };
      mergedBeats[globalKey] = entry;
      if (!mergedBeats[cb.id]) mergedBeats[cb.id] = entry;
    }

    mergedScenes[cid] = {
      id: cid,
      title: ch.title || cid,
      start: gc.start,
      end: gc.end,
      duration: gc.duration,
      beats: beatIds,
    };
    for (const cap of cues.captions || []) {
      mergedCaptions.push({
        ...cap,
        start: Number((gc.start + cap.start).toFixed(3)),
        end: Number((gc.start + cap.end).toFixed(3)),
      });
    }
  }

  // Merge mastered audio (only final master.wav, never intermediate beats/*.wav!)
  if (!silent) {
    mkdirSync(join(outDir, "assets", "audio"), { recursive: true });
    const wavs = res.chapterResults.map((c) => join(c.chWork, "assets", "audio", "master.wav"));
    const dstMaster = join(outDir, "assets", "audio", "master.wav");
    if (wavs.length === 1) {
      copyFileSync(wavs[0], dstMaster);
    } else {
      const listPath = join(res.workDir, "pack-audio.txt");
      writeFileSync(listPath, wavs.map((w) => `file '${w.replaceAll("'", "'\\''")}'`).join("\n") + "\n", "utf8");
      runCmd("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", dstMaster]);
    }
  }

  const compiled = {
    fps: Number(res.video.fps || 60),
    language: res.video.language || "auto",
    silent,
    totalDuration: res.totalDuration,
    sceneOrder: res.globalChapters.map((g) => g.id),
    scenes: mergedScenes,
    beats: mergedBeats,
    captions: mergedCaptions,
  };
  const chaptersPayload = {
    totalDuration: res.totalDuration,
    currentIndex: -1,
    showBar: res.showBar,
    chapters: res.globalChapters,
  };
  writeFileSync(
    join(outDir, "assets", "beats.js"),
    "/* Standalone portable bundle generated by scripts/render.mjs */\n" +
      `window.__CHAPTERS__ = ${JSON.stringify(chaptersPayload, null, 2)};\n` +
      `window.__BEATS_DATA__ = ${JSON.stringify(compiled, null, 2)};\n` +
      "if (window.HFBeat) { window.__CLOCK__ = window.HFBeat.createClock(window.__BEATS_DATA__); }\n",
    "utf8"
  );

  const indexHtml = buildIndexHtml(res.palette, res.video, {
    hosts,
    totalDuration: res.totalDuration,
    hasAudio: !silent,
  });
  writeFileSync(join(outDir, "index.html"), indexHtml, "utf8");

  console.log(
    JSON.stringify(
      {
        ok: true,
        portableDir: outDir,
        chapters: res.globalChapters.length,
        fontsBundled: fontsStaged.length,
        vendorsBundled: vendorFiles,
        audioBundled: !silent,
      },
      null,
      2
    )
  );
}

/* ========================================================================
 * Subcommand: check (zero-vision-token DOM/SVG geometry probe)
 * ====================================================================== */
function cmdCheck(args) {
  let hz = 4;
  const filtered = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--hz" && args[i + 1]) hz = Number(args[++i]);
    else filtered.push(args[i]);
  }
  const opts = parseCommonSyncFlags(filtered);
  if (!opts.projectDir) throw new Error("Usage: render.mjs check <project-dir> [--chapter c01] [--hz 4]");
  const res = syncProject(opts.projectDir, opts);
  const selected = opts.chapters.length ? new Set(opts.chapters) : null;
  const reports = [];
  let allOk = true;
  for (const item of res.chapterResults) {
    if (selected && !selected.has(item.cid)) continue;
    const probe = spawnSync(
      process.execPath,
      [join(SCRIPT_DIR, "geometry_probe.mjs"), "check", item.chWork, "--hz", String(hz)],
      { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 }
    );
    const parsed = probe.stdout.trim()
      ? JSON.parse(probe.stdout)
      : { ok: false, chapterId: item.cid, error: (probe.stderr || "probe failed").trim() };
    if (!parsed.ok) allOk = false;
    reports.push(parsed);
  }
  console.log(JSON.stringify({ ok: allOk, hz, chapters: reports }, null, 2));
  if (!allOk) process.exit(2);
}

/* ========================================================================
 * Subcommand: hero (capture a climax frame PNG for visual cover art)
 * ====================================================================== */
function cmdHero(args) {
  let beatId = "";
  let atFrac = 0.85;
  let explicitSec = null;
  let outPath = "";
  const filtered = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--beat" && args[i + 1]) beatId = args[++i];
    else if (a === "--at" && args[i + 1]) atFrac = Number(args[++i]);
    else if (a === "--time" && args[i + 1]) explicitSec = Number(args[++i]);
    else if ((a === "-o" || a === "--out") && args[i + 1]) outPath = args[++i];
    else filtered.push(a);
  }
  const opts = parseCommonSyncFlags(filtered);
  if (!opts.projectDir) throw new Error("Usage: render.mjs hero <project-dir> [--chapter c01] [--beat b01] [--at 0.85 | --time SEC] [-o assets/hero-frame.png]");
  const absProject = resolve(opts.projectDir);
  const res = syncProject(absProject, opts);
  const cid = opts.chapters[0] || res.chapterResults[0].cid;
  const item = res.chapterResults.find((c) => c.cid === cid);
  if (!item) throw new Error(`Unknown chapter '${cid}'.`);
  const cues = JSON.parse(readFileSync(join(item.chWork, "cues.json"), "utf8"));
  let sec = explicitSec;
  if (sec === null || Number.isNaN(sec)) {
    const b = (beatId ? cues.beats.find((x) => x.id === beatId) : cues.beats.at(-1)) || cues.beats[0];
    sec = Number((b.start + (b.end - b.start) * Math.max(0, Math.min(1, atFrac))).toFixed(3));
  }
  const dst = outPath ? resolve(absProject, outPath) : join(absProject, "assets", "hero-frame.png");
  const cap = runCmd(process.execPath, [
    join(SCRIPT_DIR, "geometry_probe.mjs"),
    "hero",
    item.chWork,
    "--time",
    String(sec),
    "-o",
    dst,
  ]);
  process.stdout.write(cap.stdout);
}

/* ========================================================================
 * Subcommand: clean
 * ====================================================================== */
function cmdClean(args) {
  const opts = parseCommonSyncFlags(args);
  if (opts.all) {
    const workRoot = join(CACHE_DIR, "work");
    rmSync(workRoot, { recursive: true, force: true });
    console.log(JSON.stringify({ ok: true, removed: workRoot }, null, 2));
    return;
  }
  if (!opts.projectDir) throw new Error("Usage: render.mjs clean <project-dir> | render.mjs clean --all");
  const w = workDirFor(resolve(opts.projectDir));
  rmSync(w, { recursive: true, force: true });
  console.log(JSON.stringify({ ok: true, removed: w }, null, 2));
}

function main() {
  const [sub, ...rest] = process.argv.slice(2);
  if (!sub || sub === "-h" || sub === "--help") {
    console.error("Usage: node render.mjs <init|sync|check|hero|build|frames|preview|pack|clean> ...");
    process.exit(sub ? 0 : 1);
  }
  try {
    if (sub === "init") cmdInit(rest);
    else if (sub === "sync") cmdSync(rest);
    else if (sub === "check") cmdCheck(rest);
    else if (sub === "hero") cmdHero(rest);
    else if (sub === "build") cmdBuild(rest);
    else if (sub === "frames") cmdFrames(rest);
    else if (sub === "preview") cmdPreview(rest);
    else if (sub === "pack") cmdPack(rest);
    else if (sub === "clean") cmdClean(rest);
    else throw new Error(`Unknown subcommand '${sub}'. Use: init, sync, check, hero, build, frames, preview, pack, clean.`);
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  }
}

main();
