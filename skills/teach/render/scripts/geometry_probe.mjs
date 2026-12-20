#!/usr/bin/env node
/**
 * Zero-vision-token Geometry-Aware Probe & Hero Frame Capture for HyperFrames chapters.
 *
 * Modes:
 *   node geometry_probe.mjs check <chapter-work-dir> [--hz 4]
 *   node geometry_probe.mjs hero  <chapter-work-dir> --time <sec> -o <out.png>
 */

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);

function loadPuppeteer() {
  const candidates = [
    process.env.PUPPETEER_CORE,
    "puppeteer-core",
    "/opt/homebrew/lib/node_modules/hyperframes/node_modules/puppeteer-core",
    "/usr/local/lib/node_modules/hyperframes/node_modules/puppeteer-core",
  ].filter(Boolean);
  for (const id of candidates) {
    try {
      return require(id);
    } catch {
      // try next candidate
    }
  }
  throw new Error("Could not resolve puppeteer-core. Set PUPPETEER_CORE or install hyperframes globally.");
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  throw new Error("Could not locate Chrome/Chromium binary. Set CHROME_PATH.");
}

function overlapRatio(a, b) {
  const x0 = Math.max(a.x, b.x);
  const y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.w, b.x + b.w);
  const y1 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
  const denom = Math.min(a.w * a.h, b.w * b.h);
  return denom > 0 ? inter / denom : 0;
}

function outRatio(b, W, safeBottom) {
  const area = b.w * b.h;
  if (area <= 0) return 0;
  const x0 = Math.max(b.x, 0);
  const y0 = Math.max(b.y, 0);
  const x1 = Math.min(b.x + b.w, W);
  const y1 = Math.min(b.y + b.h, safeBottom);
  const inside = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
  return (area - inside) / area;
}

function buildHarnessHtml(absDir, chapterId, width, height) {
  const compPath = join(absDir, "compositions", `${chapterId}.html`);
  if (!existsSync(compPath)) {
    throw new Error(`Missing staged composition: ${compPath}`);
  }
  const rawComp = readFileSync(compPath, "utf8");
  const inner = rawComp.replace(/^\s*<template>\s*/i, "").replace(/\s*<\/template>\s*$/i, "");
  const indexHtml = existsSync(join(absDir, "index.html")) ? readFileSync(join(absDir, "index.html"), "utf8") : "";
  const rootVars = indexHtml.match(/:root\s*\{[\s\S]*?\}/)?.[0] || "";
  const hasKatex = existsSync(join(absDir, "assets", "vendor", "katex.min.js"));

  return `<!doctype html><html><head><meta charset="utf-8">
    <link rel="stylesheet" href="assets/fonts/fonts.css">
    ${hasKatex ? '<link rel="stylesheet" href="assets/vendor/katex.min.css"><script src="assets/vendor/katex.min.js"></script>' : ""}
    <script src="assets/vendor/gsap.min.js"></script>
    <script src="assets/beats.js"></script>
    <script src="assets/rig/beat-runtime.js"></script>
    <script src="assets/rig/motion-primitives.js"></script>
    <script src="assets/rig/camera-and-code.js"></script>
    <script src="assets/rig/components.js"></script>
    <script src="assets/rig/reactive-stage.js"></script>
    <style>
      ${rootVars}
      html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:var(--color-ground,#FAF9F5);}
    </style>
  </head><body>${inner}</body></html>`;
}

export async function probeChapter(chapterWorkDir, { hz = 4 } = {}) {
  const started = Date.now();
  const absDir = resolve(chapterWorkDir);
  const cuesPath = join(absDir, "cues.json");
  const cues = existsSync(cuesPath) ? JSON.parse(readFileSync(cuesPath, "utf8")) : null;
  const chapterId = cues?.chapterId || "c01";
  const isPortrait = cues?.aspect === "9:16";
  const width = isPortrait ? 1080 : 1920;
  const height = isPortrait ? 1920 : 1080;
  const safeBottom = isPortrait ? 1680 : 945;
  const beats = cues?.beats || [];
  const duration = cues?.totalDuration || 10;

  const puppeteer = loadPuppeteer();
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: "shell",
    args: ["--no-sandbox", "--allow-file-access-from-files", "--disable-dev-shm-usage"],
    defaultViewport: { width, height },
  });

  const pageErrors = [];
  const harnessPath = join(absDir, `.probe-${process.pid}.html`);
  try {
    const page = await browser.newPage();
    page.on("pageerror", (e) => pageErrors.push(String(e.message || e)));
    page.on("console", (m) => {
      if (m.type() === "error") pageErrors.push(m.text());
    });

    writeFileSync(harnessPath, buildHarnessHtml(absDir, chapterId, width, height), "utf8");
    await page.goto(pathToFileURL(harnessPath).href, { waitUntil: "load", timeout: 30000 });
    await page.evaluate(() => (document.fonts ? document.fonts.ready : true));

    const defects = [];
    let maxVisibleNonCodeChars = 0;

    for (let k = 0; k / hz < duration; k++) {
      const t = Math.round((k / hz) * 1000) / 1000;
      const beat = beats.find((b) => t >= b.start && t < b.end)?.id || "tail";

      const items = await page.evaluate((tt) => {
        const tls = window.__timelines || {};
        for (const tl of Object.values(tls)) {
          if (tl && typeof tl.seek === "function") tl.seek(tt, false);
        }
        if (window.HFSignal && window.HFSignal.syncAll) window.HFSignal.syncAll();

        const root = document.getElementById("root") || document.body;
        const out = [];
        const seen = new Set();
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
        let node = walker.nextNode();
        while (node) {
          const tag = node.tagName.toLowerCase();
          if (node.closest("#caption-rail, #chapter-rail, [data-layout-ignore='true']")) {
            node = walker.nextNode();
            continue;
          }
          let op = 1;
          let hidden = false;
          let cur = node;
          while (cur && cur !== document.body) {
            const st = getComputedStyle(cur);
            if (st.display === "none" || st.visibility === "hidden") {
              hidden = true;
              break;
            }
            op *= parseFloat(st.opacity || "1");
            if (op < 0.35) {
              hidden = true;
              break;
            }
            cur = cur.parentElement;
          }
          if (hidden) {
            node = walker.nextNode();
            continue;
          }

          const isSvgText = tag === "text";
          const isLeafHtml =
            !isSvgText &&
            !node.closest(".katex-mathml") &&
            node.children.length === 0 &&
            (node.textContent || "").trim().length > 0 &&
            !["script", "style", "path", "line", "circle", "rect", "polygon"].includes(tag);

          if (isSvgText || isLeafHtml) {
            const text = (node.textContent || "").trim();
            const r = node.getBoundingClientRect();
            if (text && r.width > 1 && r.height > 1) {
              const key = `${Math.round(r.x)},${Math.round(r.y)},${text}`;
              if (!seen.has(key)) {
                seen.add(key);
                out.push({
                  text: text.slice(0, 48),
                  isKatex: Boolean(node.closest(".katex")),
                  isCode: Boolean(node.closest(".hf-code-line, .hf-code-root")),
                  x: r.x,
                  y: r.y,
                  w: r.width,
                  h: r.height,
                });
              }
            }
          }
          node = walker.nextNode();
        }
        return out;
      }, t);

      const nonCodeChars = items
        .filter((it) => !it.isCode && !it.isKatex)
        .reduce((sum, it) => sum + it.text.replace(/\s+/g, "").length, 0);
      if (nonCodeChars > maxVisibleNonCodeChars) maxVisibleNonCodeChars = nonCodeChars;

      for (const it of items) {
        const out = outRatio(it, width, safeBottom);
        if (out > 0.05) {
          defects.push({
            type: "overflow_or_subtitle_zone",
            beat,
            t,
            text: it.text,
            ratio: +out.toFixed(2),
            box: [Math.round(it.x), Math.round(it.y), Math.round(it.w), Math.round(it.h)],
          });
        }
      }

      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          if (a.isKatex && b.isKatex) continue;
          if (a.isCode && b.isCode) continue;
          // Ignore intentional clone/lift transitions where an identical label lifts off itself
          if (a.text === b.text) continue;
          const ov = overlapRatio(a, b);
          if (ov > 0.08) {
            defects.push({
              type: "overlap",
              beat,
              t,
              a: a.text,
              b: b.text,
              ratio: +ov.toFixed(2),
            });
          }
        }
      }
    }

    const unique = [];
    const seenKey = new Set();
    for (const d of defects) {
      const k = `${d.type}|${d.beat}|${d.text || `${d.a}+${d.b}`}`;
      if (!seenKey.has(k)) {
        seenKey.add(k);
        unique.push(d);
      }
    }

    return {
      ok: unique.length === 0 && pageErrors.length === 0,
      chapterId,
      sampledFrames: Math.ceil(duration * hz),
      elapsedSec: +((Date.now() - started) / 1000).toFixed(2),
      maxVisibleNonCodeChars,
      pageErrors,
      defects: unique,
    };
  } finally {
    rmSync(harnessPath, { force: true });
    await browser.close();
  }
}

export async function captureHeroFrame(chapterWorkDir, seekSec, outPng) {
  const absDir = resolve(chapterWorkDir);
  const cuesPath = join(absDir, "cues.json");
  const cues = existsSync(cuesPath) ? JSON.parse(readFileSync(cuesPath, "utf8")) : null;
  const chapterId = cues?.chapterId || "c01";
  const isPortrait = cues?.aspect === "9:16";
  const width = isPortrait ? 1080 : 1920;
  const height = isPortrait ? 1920 : 1080;

  const puppeteer = loadPuppeteer();
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: "shell",
    args: ["--no-sandbox", "--allow-file-access-from-files", "--disable-dev-shm-usage"],
    defaultViewport: { width, height },
  });

  const harnessPath = join(absDir, `.hero-${process.pid}.html`);
  try {
    const page = await browser.newPage();
    writeFileSync(harnessPath, buildHarnessHtml(absDir, chapterId, width, height), "utf8");
    await page.goto(pathToFileURL(harnessPath).href, { waitUntil: "load", timeout: 30000 });
    await page.evaluate(() => (document.fonts ? document.fonts.ready : true));
    await page.evaluate((t) => {
      for (const tl of Object.values(window.__timelines || {})) {
        if (tl && typeof tl.seek === "function") tl.seek(t, false);
      }
      if (window.HFSignal && window.HFSignal.syncAll) window.HFSignal.syncAll();
    }, seekSec);
    await new Promise((r) => setTimeout(r, 80));
    mkdirSync(dirname(resolve(outPng)), { recursive: true });
    await page.screenshot({ path: resolve(outPng), type: "png" });
    return { ok: true, chapterId, time: seekSec, out: resolve(outPng), width, height };
  } finally {
    rmSync(harnessPath, { force: true });
    await browser.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const [mode, dir, ...rest] = process.argv.slice(2);
  if (!mode || !dir) {
    console.error("Usage:\n  geometry_probe.mjs check <chapter-work-dir> [--hz 4]\n  geometry_probe.mjs hero  <chapter-work-dir> --time <sec> -o <out.png>");
    process.exit(1);
  }
  if (mode === "check") {
    const hzIdx = rest.indexOf("--hz");
    const hz = hzIdx >= 0 ? Number(rest[hzIdx + 1]) : 4;
    const res = await probeChapter(dir, { hz });
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.ok ? 0 : 2);
  } else if (mode === "hero") {
    const tIdx = rest.indexOf("--time");
    const oIdx = rest.indexOf("-o");
    const sec = tIdx >= 0 ? Number(rest[tIdx + 1]) : 0;
    const out = oIdx >= 0 ? rest[oIdx + 1] : join(dir, "hero-frame.png");
    const res = await captureHeroFrame(dir, sec, out);
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.error(`Unknown mode: ${mode}`);
    process.exit(1);
  }
}
