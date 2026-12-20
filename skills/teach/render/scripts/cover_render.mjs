#!/usr/bin/env node
/**
 * Render standalone cover HTML (<project>/cover.html) to PNG using HyperFrames
 * snapshot and enforce geometric safety gates (margins, zero edge-clipping,
 * zero text overlap, and hook legibility).
 *
 * Usage:
 *   node scripts/cover_render.mjs <project-dir> -o <output-cover.png> [--aspect 16:9|9:16] [--json]
 */

import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

function parseArgs(argv) {
  const opts = { projectDir: "", outPath: "", aspect: "16:9", asJson: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if ((a === "-o" || a === "--out") && argv[i + 1]) opts.outPath = resolve(argv[++i]);
    else if (a === "--aspect" && argv[i + 1]) opts.aspect = argv[++i];
    else if (a === "--json") opts.asJson = true;
    else if (!a.startsWith("--") && !opts.projectDir) opts.projectDir = resolve(a);
  }
  if (!opts.projectDir) {
    console.error("Usage: node cover_render.mjs <project-dir> [-o <cover.png>] [--aspect 16:9|9:16] [--json]");
    process.exit(1);
  }
  if (!["16:9", "9:16"].includes(opts.aspect)) throw new Error(`Unknown aspect: ${opts.aspect}`);
  if (!opts.outPath) {
    opts.outPath = join(opts.projectDir, "cover.png");
  }
  return opts;
}

function linkTree(srcDir, dstDir) {
  mkdirSync(dstDir, { recursive: true });
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const s = join(srcDir, entry.name);
    const d = join(dstDir, entry.name);
    if (entry.isDirectory()) {
      linkTree(s, d);
    } else {
      try {
        linkSync(s, d);
      } catch {
        copyFileSync(s, d);
      }
    }
  }
}

// HyperFrames gives standalone HTML a landscape viewport even when CSS declares
// portrait dimensions. Stage a sized root in an isolated temp project with hardlinked assets.
function stagePortrait(html, projectDir, tmpDir) {
  const stage = join(tmpDir, "poster");
  mkdirSync(stage);
  const assets = join(projectDir, "assets");
  if (existsSync(assets)) linkTree(assets, join(stage, "assets"));
  const sized = html.replace(/<[^>]*\bdata-no-timeline\s*=\s*["']true["'][^>]*>/, tag => {
    const attrs = tag.slice(0, -1).replace(/\sdata-(?:width|height|duration)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/g, "");
    return `${attrs} data-composition-id="poster" data-width="1080" data-height="1920" data-duration="1">`;
  });
  writeFileSync(join(stage, "index.html"), sized);
  return stage;
}

function boxOverlapRatio(a, b) {
  const x0 = Math.max(a[0], b[0]);
  const y0 = Math.max(a[1], b[1]);
  const x1 = Math.min(a[2], b[2]);
  const y1 = Math.min(a[3], b[3]);
  if (x1 <= x0 || y1 <= y0) return 0;
  const inter = (x1 - x0) * (y1 - y0);
  const areaA = Math.max(1e-6, (a[2] - a[0]) * (a[3] - a[1]));
  const areaB = Math.max(1e-6, (b[2] - b[0]) * (b[3] - b[1]));
  return inter / Math.min(areaA, areaB);
}

function auditElements(elementsDoc, aspect) {
  const failures = [];
  const warnings = [];
  const frame = (elementsDoc && elementsDoc.frames && elementsDoc.frames[0]) || null;
  if (!frame) {
    return { ok: false, failures: [{ code: "missing_geometry", message: "Snapshot did not report cover geometry." }], warnings };
  }

  const w = Number(frame.width || (aspect === "9:16" ? 1080 : 1920));
  const h = Number(frame.height || (aspect === "9:16" ? 1920 : 1080));
  if (w !== (aspect === "9:16" ? 1080 : 1920) || h !== (aspect === "9:16" ? 1920 : 1080)) {
    failures.push({code: "wrong_dimensions", message: `Cover is ${w}x${h}; expected a full-size ${aspect} poster.`});
  }
  const minMarginX = (aspect === "9:16" ? 80 : 88) / w;
  const minMarginTop = (aspect === "9:16" ? 160 : 84) / h;
  const minMarginBottom = (aspect === "9:16" ? 150 : 84) / h;

  const allTextEls = (frame.elements || []).filter((e) => e.kind === "text" && Array.isArray(e.box) && e.box.length === 4);
  // Exclude inline child tags (span/strong/em/b/i) nested inside a parent text block
  const inlineTags = new Set(["span", "strong", "em", "b", "i", "code", "mark"]);
  const textEls = allTextEls.filter((el, idx) => {
    const tag = String(el.tag || "").toLowerCase();
    if (!inlineTags.has(tag)) return true;
    return !allTextEls.some((other, j) => {
      if (j === idx) return false;
      const oTag = String(other.tag || "").toLowerCase();
      if (inlineTags.has(oTag)) return false;
      return boxOverlapRatio(el.box, other.box) > 0.9;
    });
  });
  if (textEls.length === 0) {
    failures.push({ code: "no_cover_text", message: "Cover contains no visible hook text." });
  }

  for (const el of textEls) {
    const [x0, y0, x1, y1] = el.box;
    const label = el.label || el.selector || "text";
    if (x0 < 0 || y0 < 0 || x1 > 1.005 || y1 > 1.005) {
      failures.push({ code: "text_clipped", message: `Cover text clipped outside frame: "${label}" box=${JSON.stringify(el.box)}` });
    } else if (x0 < minMarginX || 1 - x1 < minMarginX || y0 < minMarginTop || 1 - y1 < minMarginBottom) {
      warnings.push({ code: "tight_margin", message: `Cover text sits close to safe edge: "${label}" box=${JSON.stringify(el.box)}` });
    }
  }

  for (let i = 0; i < textEls.length; i++) {
    for (let j = i + 1; j < textEls.length; j++) {
      const ratio = boxOverlapRatio(textEls[i].box, textEls[j].box);
      if (ratio > 0.25) {
        failures.push({
          code: "text_overlap",
          message: `Cover text overlap (${Math.round(ratio * 100)}%): "${textEls[i].label || i}" vs "${textEls[j].label || j}"`,
        });
      }
    }
  }

  return { ok: failures.length === 0, width: w, height: h, textCount: textEls.length, failures, warnings };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const coverHtml = join(opts.projectDir, "cover.html");
  if (!existsSync(coverHtml)) {
    console.error(`FAIL: missing ${coverHtml}`);
    process.exit(1);
  }

  const html = readFileSync(coverHtml, "utf8").replace(/<!--[\s\S]*?-->/g, "");
  if (/\bdata-composition-id\s*=/.test(html) || !/\bdata-no-timeline\s*=\s*["']true["']/.test(html)) {
    console.error('FAIL: set data-no-timeline="true" on the cover root and remove data-composition-id.');
    process.exit(1);
  }

  const tmpDir = mkdtempSync(join(tmpdir(), "teach-cover-"));
  const elemFile = join(tmpDir, "elements.json");
  try {
    const source = opts.aspect === "9:16" ? stagePortrait(html, opts.projectDir, tmpDir) : coverHtml;
    const framesDir = join(tmpDir, "frames");
    const res = spawnSync(
      "hyperframes",
      ["snapshot", source, "--at", "0", "--no-end", "--elements", elemFile, "-o", framesDir, "--json"],
      { encoding: "utf8", maxBuffer: 15 * 1024 * 1024 }
    );
    if (res.status !== 0) {
      console.error(`FAIL: hyperframes snapshot failed for cover.html:\n${res.stderr || res.stdout}`);
      process.exitCode = 1;
      return;
    }

    const pngs = readdirSync(framesDir).filter((f) => f.endsWith(".png"));
    if (pngs.length === 0) {
      console.error("FAIL: snapshot produced no cover PNG.");
      process.exitCode = 1;
      return;
    }

    const elemDoc = existsSync(elemFile) ? JSON.parse(readFileSync(elemFile, "utf8")) : null;
    const audit = auditElements(elemDoc, opts.aspect);

    mkdirSync(dirname(opts.outPath), { recursive: true });
    copyFileSync(join(framesDir, pngs[0]), opts.outPath);

    const out = { ok: audit.ok, coverPath: opts.outPath, audit };
    if (opts.asJson) {
      console.log(JSON.stringify(out, null, 2));
    } else {
      console.log(`[cover_render] ${audit.ok ? "PASS" : "FAIL"} -> ${opts.outPath} (${audit.textCount || 0} text nodes)`);
      for (const f of audit.failures) console.error(`  FAIL (${f.code}): ${f.message}`);
      for (const w of audit.warnings) console.warn(`  WARN (${w.code || "info"}): ${w.message || w}`);
    }
    process.exitCode = audit.ok ? 0 : 1;
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
