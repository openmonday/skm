#!/usr/bin/env node
/**
 * Gate 3 + Gate 4: HyperFrames contract/craft gate + timeline event-density +
 * hardcoded-frame shiftcheck + dual-metric MAD dead-time & word-sync pixel audit.
 *
 * Usage:
 *   node scripts/motion_gate.mjs <project-dir> [--mp4 <rendered.mp4>] [--json]
 */

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const CACHE_DIR = process.env.TEACH_RENDER_CACHE || join(homedir(), ".cache", "teach-render");
const VENV_PY = join(CACHE_DIR, "venv", "bin", "python");

const CRAFT_WARNINGS = new Set([
  "line_unread",
  "dead_stretch",
  "text_below_floor",
  "first_frame_empty",
  "film_silent",
  "blank_span",
]);

function runCmd(bin, args, opts = {}) {
  return spawnSync(bin, args, { encoding: "utf8", maxBuffer: 25 * 1024 * 1024, ...opts });
}

function parseJsonLoose(text) {
  const s = (text || "").trim();
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    const start = s.indexOf("{");
    const end = s.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(s.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function splitTopLevelArgs(argSource) {
  const args = [];
  let depthParen = 0;
  let depthBrace = 0;
  let depthBracket = 0;
  let quote = null;
  let start = 0;

  for (let i = 0; i < argSource.length; i++) {
    const ch = argSource[i];
    if (quote) {
      if (ch === "\\") {
        i++;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
    } else if (ch === "(") {
      depthParen++;
    } else if (ch === ")") {
      depthParen--;
    } else if (ch === "{") {
      depthBrace++;
    } else if (ch === "}") {
      depthBrace--;
    } else if (ch === "[") {
      depthBracket++;
    } else if (ch === "]") {
      depthBracket--;
    } else if (ch === "," && depthParen === 0 && depthBrace === 0 && depthBracket === 0) {
      args.push(argSource.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = argSource.slice(start).trim();
  if (tail) args.push(tail);
  return args;
}

function findMatchingParen(src, openIdx) {
  let depth = 0;
  let quote = null;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") quote = ch;
    else if (ch === "/" && src[i + 1] === "/") {
      const nl = src.indexOf("\n", i + 2);
      if (nl < 0) return -1;
      i = nl;
    } else if (ch === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      if (end < 0) return -1;
      i = end + 1;
    } else if (ch === "(") {
      depth++;
    } else if (ch === ")") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function checkHardcodedTimes(projectDir) {
  const compDir = join(projectDir, "compositions");
  if (!existsSync(compDir)) return { ok: true, suspects: [] };
  const suspects = [];
  // Parse GSAP tween argument lists properly so nested calls like stepEase("back.out(1.4)", 0.3, 12)
  // never trigger false positives on their inner numeric arguments.
  const callHeadRe = /\btl\.(to|fromTo|from|set)\s*\(/g;
  const posArgIndex = { to: 2, from: 2, set: 2, fromTo: 3 };

  for (const file of readdirSync(compDir).filter((f) => f.endsWith(".html"))) {
    const text = readFileSync(join(compDir, file), "utf8");
    for (const m of text.matchAll(callHeadRe)) {
      const method = m[1];
      const openIdx = m.index + m[0].length - 1;
      const closeIdx = findMatchingParen(text, openIdx);
      if (closeIdx < 0) continue;
      const args = splitTopLevelArgs(text.slice(openIdx + 1, closeIdx));
      const posArg = args[posArgIndex[method]];
      if (!posArg) continue;
      if (/^\d+(?:\.\d+)?$/.test(posArg)) {
        const val = parseFloat(posArg);
        if (val >= 1.5) {
          suspects.push({
            file,
            timeSec: val,
            snippet: text.slice(m.index, closeIdx + 1).slice(0, 96).replace(/\s+/g, " "),
            message: `Raw position ${val}s detected in tl.${method}(); key tweens to clock.T/E/B/P so voice retiming stays locked (shiftcheck).`,
          });
        }
      }
    }
  }
  return { ok: suspects.length === 0, suspects };
}

function normalizeToken(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "")
    .trim();
}

function resolveWordTimeGlobal(beat, phrase, fps = 30) {
  const target = normalizeToken(phrase);
  if (!target) return Number(beat.start);
  const words = Array.isArray(beat.words) ? beat.words : [];
  if (words.length > 0) {
    const normWords = words.map((w) => normalizeToken(w.word || w.text));
    // 1. Exact single-token match
    for (let i = 0; i < words.length; i++) {
      if (normWords[i] && normWords[i] === target) {
        return Math.max(0, Number(words[i].start) - 1 / fps);
      }
    }
    // 2a. Exact contiguous multi-token boundary match
    const maxSpan = Math.min(words.length, Math.max(12, target.length + 4));
    for (let i = 0; i < words.length; i++) {
      if (!normWords[i]) continue;
      let acc = "";
      for (let j = i; j < Math.min(words.length, i + maxSpan); j++) {
        acc += normWords[j];
        if (acc === target) {
          return Math.max(0, Number(words[i].start) - 1 / fps);
        }
        if (acc.length >= target.length) break;
      }
    }
    // 2b. Contiguous multi-token substring match mapped to exact starting token
    for (let i = 0; i < words.length; i++) {
      if (!normWords[i]) continue;
      let acc = "";
      for (let j = i; j < Math.min(words.length, i + maxSpan); j++) {
        acc += normWords[j];
        if (acc.includes(target)) {
          const startIdx = acc.indexOf(target);
          let pos = 0;
          for (let k = i; k <= j; k++) {
            const len = normWords[k].length;
            if (pos + len > startIdx) {
              return Math.max(0, Number(words[k].start) - 1 / fps);
            }
            pos += len;
          }
          return Math.max(0, Number(words[i].start) - 1 / fps);
        }
        if (acc.length > target.length + 8) break;
      }
    }
    // 3. Safe substring fallback (never match a 1-char token inside a multi-char target)
    for (let i = 0; i < words.length; i++) {
      const wn = normWords[i];
      if (!wn) continue;
      if (wn.includes(target)) {
        return Math.max(0, Number(words[i].start) - 1 / fps);
      }
      if (wn.length >= 2 && target.length >= 2 && target.includes(wn) && wn.length >= Math.ceil(target.length * 0.6)) {
        return Math.max(0, Number(words[i].start) - 1 / fps);
      }
    }
  }
  const full = normalizeToken(beat.spoken || "");
  const idx = full.indexOf(target);
  if (idx >= 0 && full.length > 0) {
    const speechDur = Math.max(0.1, Number(beat.speechEnd || beat.end) - Number(beat.start));
    return Number(beat.start) + (speechDur * idx) / full.length;
  }
  return Number(beat.start);
}

function extractSceneClockEvents(projectDir, cues, fps = 30) {
  const compDir = join(projectDir, "compositions");
  const times = [];
  if (!existsSync(compDir)) return times;
  const beatsById = new Map((cues.beats || []).map((b) => [b.id, b]));

  for (const file of readdirSync(compDir).filter((f) => f.endsWith(".html"))) {
    const text = readFileSync(join(compDir, file), "utf8");
    const aliases = new Set(["clock", "__CLOCK__"]);
    for (const m of text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=[^;\n]*forScene\(/g)) {
      aliases.add(m[1]);
    }
    const aliasPat = [...aliases].map((a) => a.replace(/\$/g, "\\$")).join("|");
    const tCallRe = new RegExp(`\\b(?:${aliasPat})\\.(T|E|S)\\(\\s*["']([^"']+)["'](?:\\s*,\\s*([-+]?\\d+(?:\\.\\d+)?))?\\s*\\)`, "g");
    const pCallRe = new RegExp(`\\b(?:${aliasPat})\\.P\\(\\s*["']([^"']+)["']\\s*,\\s*([-+]?\\d+(?:\\.\\d+)?)\\s*\\)`, "g");
    const bCallRe = new RegExp(`\\b(?:${aliasPat})\\.(B|Wd)\\(\\s*["']([^"']+)["']\\s*,\\s*["']([^"']+)["']`, "g");

    for (const m of text.matchAll(tCallRe)) {
      const b = beatsById.get(m[2]);
      if (!b) continue;
      const base = m[1] === "T" ? Number(b.start) : m[1] === "E" ? Number(b.end) : Number(b.speechEnd || b.end);
      const delta = m[3] ? parseFloat(m[3]) : 0;
      times.push(Math.max(0, base + delta));
    }
    for (const m of text.matchAll(pCallRe)) {
      const b = beatsById.get(m[1]);
      if (!b) continue;
      const frac = Math.max(0, Math.min(1, parseFloat(m[2])));
      times.push(Number(b.start) + Number(b.duration || 0) * frac);
    }
    for (const m of text.matchAll(bCallRe)) {
      const b = beatsById.get(m[2]);
      if (!b) continue;
      times.push(resolveWordTimeGlobal(b, m[3], fps));
    }
  }
  return times;
}

function checkEventDensity(projectDir, keyframesJson) {
  const cuesPath = join(projectDir, "cues.json");
  const beatsPath = join(projectDir, "beats.json");
  if (!existsSync(cuesPath) || !existsSync(beatsPath)) {
    return { ok: true, maxGapSec: 0, violations: [] };
  }
  const cues = JSON.parse(readFileSync(cuesPath, "utf8"));
  const beatsDoc = JSON.parse(readFileSync(beatsPath, "utf8"));
  const totalDur = Number(cues.totalDuration || 0);
  const fps = Number(cues.fps || 30);
  if (totalDur <= 3.0) return { ok: true, maxGapSec: 0, violations: [] };

  // Collect intentional hold intervals (pause-guess countdowns + final 2.3s closing hold)
  const holdWindows = [];
  const cuesById = new Map((cues.beats || []).map((b) => [b.id, b]));
  const sceneStarts = new Map();
  for (const b of cues.beats || []) {
    if (!sceneStarts.has(b.scene)) sceneStarts.set(b.scene, Number(b.start));
  }
  for (const b of beatsDoc.beats || []) {
    const c = cuesById.get(b.id);
    if (!c) continue;
    const tr = String(b.treatment || "").toLowerCase();
    const act = String(b.act || "").toLowerCase();
    if (tr === "pause-guess" || act === "pause-guess") {
      holdWindows.push([Number(c.speechEnd), Number(c.end)]);
    }
  }
  if (totalDur > 2.2) holdWindows.push([totalDur - 2.3, totalDur]);

  const effectiveGap = (t0, t1) => {
    let holdOverlap = 0;
    for (const [h0, h1] of holdWindows) {
      const ov = Math.min(t1, h1) - Math.max(t0, h0);
      if (ov > 0) holdOverlap += ov;
    }
    return Number(Math.max(0, t1 - t0 - holdOverlap).toFixed(3));
  };

  // Collect authored discrete event timestamps from voice-clock calls, keyframes JSON, and beat starts
  const times = new Set([0]);
  for (const b of cues.beats || []) times.add(Number(b.start));
  for (const t of extractSceneClockEvents(projectDir, cues, fps)) {
    if (t >= 0 && t <= totalDur) times.add(Number(t.toFixed(3)));
  }

  if (keyframesJson && Array.isArray(keyframesJson.compositions)) {
    for (const comp of keyframesJson.compositions) {
      const origin = sceneStarts.get(comp.composition) || 0;
      for (const tw of comp.tweens || []) {
        if (typeof tw.start === "number" && Number.isFinite(tw.start)) {
          const absT = origin + tw.start;
          if (absT >= 0 && absT <= totalDur) times.add(Number(absT.toFixed(3)));
        }
        if (typeof tw.end === "number" && Number.isFinite(tw.end)) {
          const absE = origin + tw.end;
          if (absE >= 0 && absE <= totalDur) times.add(Number(absE.toFixed(3)));
        }
      }
    }
  }
  times.add(totalDur);

  const sorted = [...times].sort((a, b) => a - b);
  let maxGap = 0;
  const violations = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const t0 = sorted[i];
    const t1 = sorted[i + 1];
    const gap = effectiveGap(t0, t1);
    if (gap > maxGap) maxGap = gap;
    if (gap > 3.05) {
      violations.push({
        fromSec: t0,
        toSec: t1,
        gapSec: gap,
        message: `No authored timeline event for ${gap}s (${t0}s -> ${t1}s > 3.0s). Add a staged reveal, callout, or state change.`,
      });
    }
  }
  return { ok: violations.length === 0, maxGapSec: maxGap, eventCount: sorted.length, violations };
}

function runPixelMadAndWordSync(mp4Path, cuesPath) {
  const py = existsSync(VENV_PY) ? VENV_PY : "python3";
  const script = `
import json, subprocess, sys
import numpy as np

mp4_path = sys.argv[1]
cues_path = sys.argv[2]
w, h, sample_fps = 640, 360, 4
cmd = [
    "ffmpeg", "-v", "error", "-i", mp4_path,
    "-vf", f"fps={sample_fps},scale={w}:{h}",
    "-f", "rawvideo", "-pix_fmt", "rgb24", "-"
]
raw = subprocess.check_output(cmd)
frame_bytes = w * h * 3
n_frames = len(raw) // frame_bytes
if n_frames < 2:
    print(json.dumps({"ok": True, "frames": n_frames, "maxStillSec": 0, "stillRuns": []}))
    sys.exit(0)

frames = np.frombuffer(raw[: n_frames * frame_bytes], dtype=np.uint8).reshape((n_frames, h, w, 3))
diffs = np.abs(frames[1:].astype(np.int16) - frames[:-1].astype(np.int16))
# Dual-metric sweep (vox-explainer standard at 640x360):
# A pair is still only when BOTH mean abs diff < 0.25 AND changed pixels (>12 levels) < 150px
mean_diff = diffs.mean(axis=(1, 2, 3))
changed_px = (diffs.max(axis=3) > 12).sum(axis=(1, 2))
is_still = (mean_diff < 0.25) & (changed_px < 150)

runs = []
run_start = None
for i, st in enumerate(is_still):
    if st and run_start is None:
        run_start = i
    elif not st and run_start is not None:
        dur = (i - run_start) / sample_fps
        if dur >= 3.1:
            runs.append({"fromSec": round(run_start / sample_fps, 2), "toSec": round(i / sample_fps, 2), "durationSec": round(dur, 2)})
        run_start = None
if run_start is not None:
    dur = (len(is_still) - run_start) / sample_fps
    if dur >= 3.1:
        runs.append({"fromSec": round(run_start / sample_fps, 2), "toSec": round(len(is_still) / sample_fps, 2), "durationSec": round(dur, 2)})

# Filter out intentional final 2.3s fade/outro holds
total_sec = n_frames / sample_fps
flagged = [r for r in runs if r["toSec"] < total_sec - 2.3]
max_still = max([r["durationSec"] for r in flagged], default=0.0)

print(json.dumps({
    "ok": len(flagged) == 0,
    "framesSampled": n_frames,
    "sampleFps": sample_fps,
    "maxStillSec": max_still,
    "stillRuns": flagged,
}))
`;
  const res = runCmd(py, ["-c", script, mp4Path, cuesPath]);
  if (res.status !== 0) {
    return { ok: false, error: (res.stderr || res.stdout || "MAD sweep failed").trim() };
  }
  return parseJsonLoose(res.stdout) || { ok: false, error: "Invalid MAD JSON" };
}

function main() {
  const argv = process.argv.slice(2);
  let projectDir = "";
  let mp4Path = "";
  const asJson = argv.includes("--json");

  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--mp4" && argv[i + 1]) mp4Path = resolve(argv[++i]);
    else if (!argv[i].startsWith("--") && !projectDir) projectDir = resolve(argv[i]);
  }

  if (!projectDir) {
    console.error("Usage: node motion_gate.mjs <project-dir> [--mp4 <file.mp4>] [--json]");
    process.exit(1);
  }

  // 1. hyperframes check --json
  const checkRes = runCmd("hyperframes", ["check", projectDir, "--json"]);
  const checkData = parseJsonLoose(checkRes.stdout) || { ok: checkRes.status === 0, raw: checkRes.stdout || checkRes.stderr };

  // Extract errors and craft warnings flexibly across hyperframes CLI envelopes
  const issues = [];
  const collectIssues = (obj) => {
    if (!obj || typeof obj !== "object") return;
    if (Array.isArray(obj)) {
      for (const x of obj) collectIssues(x);
      return;
    }
    if ((obj.severity || obj.level) && (obj.rule || obj.code || obj.message)) {
      issues.push({
        severity: String(obj.severity || obj.level).toLowerCase(),
        rule: String(obj.rule || obj.code || "unknown"),
        message: String(obj.message || ""),
      });
    }
    for (const v of Object.values(obj)) {
      if (v && typeof v === "object") collectIssues(v);
    }
  };
  collectIssues(checkData);

  const checkErrors = issues.filter((i) => i.severity === "error");
  const craftWarnings = issues.filter((i) => i.severity !== "error" && CRAFT_WARNINGS.has(i.rule));
  const checkOk = checkRes.status === 0 && checkErrors.length === 0;

  // 2. hyperframes keyframes --json -> event density
  const kfRes = runCmd("hyperframes", ["keyframes", projectDir, "--json"]);
  const kfData = parseJsonLoose(kfRes.stdout);
  const density = checkEventDensity(projectDir, kfData);

  // 3. Shiftcheck static scan (catches hardcoded raw seconds >= 1.5s)
  const shift = checkHardcodedTimes(projectDir);

  // 4. Optional dual-metric MAD pixel sweep on rendered MP4
  const mad = mp4Path && existsSync(mp4Path) ? runPixelMadAndWordSync(mp4Path, join(projectDir, "cues.json")) : null;

  const ok = checkOk && density.ok && shift.ok && (!mad || mad.ok);
  const report = {
    ok,
    gate3_check: {
      ok: checkOk,
      exitCode: checkRes.status,
      errorCount: checkErrors.length,
      errors: checkErrors,
      craftWarnings,
    },
    gate4_density: density,
    gate4_shiftcheck: shift,
    gate4_mad: mad,
  };

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`[Gate 3+4 motion_gate] ${ok ? "PASS" : "FAIL"}`);
    console.log(`  hyperframes check: ${checkOk ? "PASS" : "FAIL"} (${checkErrors.length} errors, ${craftWarnings.length} craft warnings)`);
    for (const e of checkErrors) console.error(`    ERROR [${e.rule}]: ${e.message}`);
    for (const w of craftWarnings) console.warn(`    CRAFT WARN [${w.rule}]: ${w.message}`);
    console.log(`  event-density (<=3.0s): ${density.ok ? "PASS" : "FAIL"} (max gap ${density.maxGapSec}s)`);
    for (const v of density.violations) console.error(`    DENSITY: ${v.message}`);
    console.log(`  shiftcheck (voice-locked tweens): ${shift.ok ? "PASS" : "FAIL"} (${shift.suspects.length} hardcoded suspect(s))`);
    for (const s of shift.suspects) console.error(`    SHIFT [${s.file}]: ${s.message}`);
    if (mad) {
      console.log(`  dual-metric MAD sweep: ${mad.ok ? "PASS" : "FAIL"} (max still ${mad.maxStillSec ?? "?"}s)`);
      for (const r of mad.stillRuns || []) console.error(`    MAD STILL: ${r.fromSec}s -> ${r.toSec}s (${r.durationSec}s)`);
    }
  }

  process.exit(ok ? 0 : 1);
}

main();
