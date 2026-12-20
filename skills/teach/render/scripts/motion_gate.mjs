#!/usr/bin/env node
/**
 * Gate 3 + Gate 4: HyperFrames contract/craft gate + timeline event-density +
 * hardcoded-frame shiftcheck + dual-metric MAD dead-time & real word-sync pixel audit.
 *
 * Usage:
 *   node scripts/motion_gate.mjs <project-dir> [--mp4 <rendered.mp4>] [--json]
 */

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const CACHE_DIR = process.env.RENDER_CACHE || process.env.TEACH_RENDER_CACHE || join(homedir(), ".cache", "render");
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

function resolveWordTimeGlobal(beat, phrase, fps = 30, leadFrames = 1) {
  const target = normalizeToken(phrase);
  if (!target) return Number(beat.start);
  const words = Array.isArray(beat.words) ? beat.words : [];
  if (words.length > 0) {
    const normWords = words.map((w) => normalizeToken(w.word || w.text));
    for (let i = 0; i < words.length; i++) {
      if (normWords[i] && normWords[i] === target) {
        return Math.max(0, Number(words[i].start) - leadFrames / fps);
      }
    }
    const maxSpan = Math.min(words.length, Math.max(12, target.length + 4));
    for (let i = 0; i < words.length; i++) {
      if (!normWords[i]) continue;
      let acc = "";
      for (let j = i; j < Math.min(words.length, i + maxSpan); j++) {
        acc += normWords[j];
        if (acc === target) {
          return Math.max(0, Number(words[i].start) - leadFrames / fps);
        }
        if (acc.length >= target.length) break;
      }
    }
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
              return Math.max(0, Number(words[k].start) - leadFrames / fps);
            }
            pos += len;
          }
          return Math.max(0, Number(words[i].start) - leadFrames / fps);
        }
        if (acc.length > target.length + 8) break;
      }
    }
    for (let i = 0; i < words.length; i++) {
      const wn = normWords[i];
      if (!wn) continue;
      if (wn.includes(target)) {
        return Math.max(0, Number(words[i].start) - leadFrames / fps);
      }
      if (wn.length >= 2 && target.length >= 2 && target.includes(wn) && wn.length >= Math.ceil(target.length * 0.6)) {
        return Math.max(0, Number(words[i].start) - leadFrames / fps);
      }
    }
  }
  const full = normalizeToken(beat.spoken || "");
  const idx = full.indexOf(target);
  if (idx >= 0 && full.length > 0) {
    const speechDur = Math.max(0.1, Number(beat.speechEnd || beat.end) - Number(beat.start));
    return Math.max(0, Number(beat.start) + (speechDur * idx) / full.length - leadFrames / fps);
  }
  return Number(beat.start);
}

function extractSceneClockEvents(projectDir, cues, fps = 30) {
  const compDir = join(projectDir, "compositions");
  const allTimes = [];
  const wordEvents = [];
  if (!existsSync(compDir)) return { allTimes, wordEvents };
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
    const bCallRe = new RegExp(`\\b(?:${aliasPat})\\.(B|Wd)\\(\\s*["']([^"']+)["']\\s*,\\s*["']([^"']+)["'](?:\\s*,\\s*([-+]?\\d+))?`, "g");

    for (const m of text.matchAll(tCallRe)) {
      const b = beatsById.get(m[2]);
      if (!b) continue;
      const base = m[1] === "T" ? Number(b.start) : m[1] === "E" ? Number(b.end) : Number(b.speechEnd || b.end);
      const delta = m[3] ? parseFloat(m[3]) : 0;
      allTimes.push(Math.max(0, base + delta));
    }
    for (const m of text.matchAll(pCallRe)) {
      const b = beatsById.get(m[1]);
      if (!b) continue;
      const frac = Math.max(0, Math.min(1, parseFloat(m[2])));
      allTimes.push(Number(b.start) + Number(b.duration || 0) * frac);
    }
    for (const m of text.matchAll(bCallRe)) {
      const b = beatsById.get(m[2]);
      if (!b) continue;
      const t = Number(resolveWordTimeGlobal(b, m[3], fps, m[4] == null ? 1 : Number(m[4])).toFixed(3));
      allTimes.push(t);
      wordEvents.push({ file, beatId: m[2], phrase: m[3], timeSec: t });
    }
  }
  return { allTimes, wordEvents };
}

function collectHoldWindows(beatsDoc, cues) {
  const totalDur = Number(cues.totalDuration || 0);
  const cuesById = new Map((cues.beats || []).map((b) => [b.id, b]));
  const holdWindows = [];
  for (const b of beatsDoc.beats || []) {
    const c = cuesById.get(b.id);
    if (!c) continue;
    const tr = String(b.treatment || "").toLowerCase();
    const act = String(b.act || "").toLowerCase();
    if (tr === "pause-guess" || act === "pause-guess") {
      holdWindows.push([Number(c.speechEnd), Number(c.end)]);
    }
  }
  const last = cues.beats?.at(-1);
  if (last && last.speechEnd < totalDur && !holdWindows.some(([t]) => t === last.speechEnd)) {
    holdWindows.push([Number(last.speechEnd), totalDur]);
  }
  return holdWindows;
}

function checkEventDensity(projectDir, keyframesJson) {
  const cuesPath = join(projectDir, "cues.json");
  const beatsPath = join(projectDir, "beats.json");
  if (!existsSync(cuesPath) || !existsSync(beatsPath)) {
    return { ok: true, maxGapSec: 0, violations: [], wordEvents: [], holdWindows: [] };
  }
  const cues = JSON.parse(readFileSync(cuesPath, "utf8"));
  const beatsDoc = JSON.parse(readFileSync(beatsPath, "utf8"));
  const totalDur = Number(cues.totalDuration || 0);
  const fps = Number(cues.fps || 30);
  const holdWindows = collectHoldWindows(beatsDoc, cues);
  const { allTimes, wordEvents } = extractSceneClockEvents(projectDir, cues, fps);

  if (totalDur <= 3.0) {
    return { ok: true, maxGapSec: 0, violations: [], wordEvents, holdWindows };
  }

  const sceneStarts = new Map();
  for (const b of cues.beats || []) {
    if (!sceneStarts.has(b.scene)) sceneStarts.set(b.scene, Number(b.start));
  }

  const effectiveGap = (t0, t1) => {
    let holdOverlap = 0;
    for (const [h0, h1] of holdWindows) {
      const ov = Math.min(t1, h1) - Math.max(t0, h0);
      if (ov > 0) holdOverlap += ov;
    }
    return Number(Math.max(0, t1 - t0 - holdOverlap).toFixed(3));
  };

  const times = new Set([0]);
  for (const b of cues.beats || []) times.add(Number(b.start));
  for (const t of allTimes) {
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
    if (gap > 5.0) {
      violations.push({
        fromSec: t0,
        toSec: t1,
        gapSec: gap,
        message: `No detected boundary for ${gap}s (${t0}s -> ${t1}s). Inspect whether this is an intentional reading hold.`,
      });
    }
  }
  return { ok: violations.length === 0, maxGapSec: maxGap, eventCount: sorted.length, violations, wordEvents, holdWindows };
}

function runPixelMadAndWordSync(mp4Path, wordEvents, holdWindows, portrait = false) {
  const py = existsSync(VENV_PY) ? VENV_PY : "python3";
  const payload = JSON.stringify({
    portrait,
    wordEvents: wordEvents || [],
    holdWindows: holdWindows || [],
  });
  const script = `
import json, subprocess, sys
import numpy as np

mp4_path = sys.argv[1]
meta = json.loads(sys.argv[2])
word_events = meta.get("wordEvents", [])
hold_windows = meta.get("holdWindows", [])

w, h = (360, 640) if meta["portrait"] else (640, 360)
sample_fps = 4
cmd = [
    "ffmpeg", "-v", "error", "-i", mp4_path,
    "-vf", f"fps={sample_fps},scale={w}:{h}",
    "-f", "rawvideo", "-pix_fmt", "rgb24", "-"
]
# Stream pairs, excluding the scaffold caption rail. A subtitle changing
# during a frozen explanation must not count as motion of the mechanism.
frame_bytes = w * h * 3
n_frames = 0
is_still = []
prev = None
with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
    while raw := proc.stdout.read(frame_bytes):
        frame = np.frombuffer(raw, dtype=np.uint8).reshape((h, w, 3))
        frame = frame[:int(h * (0.78 if meta["portrait"] else 0.86))].astype(np.int16)
        if prev is not None:
            diff = np.abs(frame - prev)
            is_still.append(bool(diff.mean() < 0.25 and (diff.max(axis=2) > 12).sum() < 150))
        prev = frame
        n_frames += 1
    if proc.wait() or n_frames < 2:
        sys.exit("Could not decode two video frames for motion audit")

def effective_still_dur(t0, t1):
    hold_ov = 0.0
    for h0, h1 in hold_windows:
        ov = min(t1, float(h1)) - max(t0, float(h0))
        if ov > 0:
            hold_ov += ov
    return max(0.0, (t1 - t0) - hold_ov)

runs = []
run_start = None
max_still = 0.0
for i, st in enumerate(is_still + [False]):
    if st and run_start is None:
        run_start = i
    elif not st and run_start is not None:
        t0, t1 = run_start / sample_fps, i / sample_fps
        eff = round(effective_still_dur(t0, t1), 3)
        max_still = max(max_still, eff)
        if eff > 5.0:
            runs.append({"fromSec": t0, "toSec": t1, "durationSec": eff})
        run_start = None

total_sec = n_frames / sample_fps

# Real wordsync audit: confirm measurable pixel response within [-0.15s, +0.65s] of every clock.B/Wd anchor
missed = []
checked_words = 0
for ev in word_events:
    t = float(ev.get("timeSec", -1))
    if t < 0 or t > total_sec - 0.4:
        continue
    checked_words += 1
    i0 = max(0, int(np.floor((t - 0.15) * sample_fps)))
    i1 = min(len(is_still), int(np.ceil((t + 0.65) * sample_fps)))
    if i1 <= i0:
        continue
    win_active = not all(is_still[i0:i1])
    if not win_active:
        missed.append({
            "beatId": ev.get("beatId"),
            "phrase": ev.get("phrase"),
            "timeSec": round(t, 2),
            "file": ev.get("file"),
            "message": f"No visible pixel change detected near word anchor '{ev.get('phrase')}' at t={t:.2f}s.",
        })

ws_ok = len(missed) == 0
mad_ok = len(runs) == 0
print(json.dumps({
    "ok": mad_ok,
    "framesSampled": n_frames,
    "sampleFps": sample_fps,
    "maxStillSec": max_still,
    "stillRuns": runs,
    "wordsync": {
        "ok": ws_ok,
        "checkedCount": checked_words,
        "missed": missed,
    },
}))
`;
  const res = runCmd(py, ["-c", script, mp4Path, payload]);
  if (res.status !== 0) {
    return { ok: false, error: (res.stderr || res.stdout || "MAD/wordsync sweep failed").trim() };
  }
  return parseJsonLoose(res.stdout) || { ok: false, error: "Invalid MAD/wordsync JSON" };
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

  for (const required of ["beats.json", "cues.json", "index.html", "main.motion.json"]) {
    if (!existsSync(join(projectDir, required))) {
      console.error(`Missing ${required} in ${projectDir}`);
      process.exit(1);
    }
  }
  if (argv.includes("--mp4") && (!mp4Path || !existsSync(mp4Path))) {
    console.error("Missing --mp4 file; refusing to skip the delivery audit.");
    process.exit(1);
  }

  // 1. hyperframes check --json
  const checkRes = runCmd("hyperframes", ["check", projectDir, "--json"]);
  const checkData = parseJsonLoose(checkRes.stdout);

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
  const checkOk = checkRes.status === 0 && checkData?.ok === true && !checkData.browserSkipped && checkErrors.length === 0;
  if (!checkOk && !checkErrors.length) console.error(checkRes.error?.message || checkRes.stderr || "No complete HyperFrames check report");

  // 2. hyperframes keyframes --json -> event density + word anchors
  const kfRes = runCmd("hyperframes", ["keyframes", projectDir, "--json"]);
  const kfData = parseJsonLoose(kfRes.stdout);
  const density = checkEventDensity(projectDir, kfData);
  if (!kfData) console.warn("REVIEW: hyperframes keyframes unavailable; using static anchors only.");

  // 3. Shiftcheck static scan (catches hardcoded raw seconds >= 1.5s)
  const shift = checkHardcodedTimes(projectDir);

  // 4. Optional dual-metric MAD pixel sweep + real wordsync audit on rendered MP4
  const portrait = /data-width="1080"/.test(readFileSync(join(projectDir, "index.html"), "utf8"));
  const pixelAudit = mp4Path ? runPixelMadAndWordSync(mp4Path, density.wordEvents, density.holdWindows, portrait) : null;

  // Editorial reading holds and subtle traces are valid in minimalist code/systems teaching.
  // Surface long stillness spans (>5s) and silent word anchors as REVIEW, not hard build blocks.
  const ok = checkOk && shift.ok && (!pixelAudit || !pixelAudit.error);
  const warnings = issues.filter((i) => i.severity === "warning");
  const needsReview =
    !kfData ||
    !density.ok ||
    warnings.length > 0 ||
    pixelAudit?.ok === false ||
    pixelAudit?.wordsync?.ok === false;
  const report = {
    ok,
    needsReview,
    gate3_check: {
      ok: checkOk,
      exitCode: checkRes.status,
      errorCount: checkErrors.length,
      errors: checkErrors,
      craftWarnings,
      warnings,
    },
    gate4_density: {
      ok: density.ok,
      maxGapSec: density.maxGapSec,
      eventCount: density.eventCount,
      violations: density.violations,
    },
    gate4_shiftcheck: shift,
    gate4_pixel: pixelAudit,
  };

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`[Gate 3+4 motion_gate] ${!ok ? "FAIL" : needsReview ? "REVIEW" : "PASS"}`);
    console.log(`  hyperframes check: ${checkOk ? "PASS" : "FAIL"} (${checkErrors.length} errors, ${craftWarnings.length} craft warnings)`);
    for (const e of checkErrors) console.error(`    ERROR [${e.rule}]: ${e.message}`);
    for (const w of warnings) console.warn(`    WARN [${w.rule}]: ${w.message}`);
    console.log(`  event-density (<=5.0s): ${density.ok ? "PASS" : "REVIEW"} (max gap ${density.maxGapSec}s)`);
    for (const v of density.violations) console.error(`    DENSITY: ${v.message}`);
    console.log(`  shiftcheck (voice-locked tweens): ${shift.ok ? "PASS" : "FAIL"} (${shift.suspects.length} hardcoded suspect(s))`);
    for (const s of shift.suspects) console.error(`    SHIFT [${s.file}]: ${s.message}`);
    if (pixelAudit) {
      if (pixelAudit.error) console.error(pixelAudit.error);
      console.log(`  dual-metric MAD sweep (<=5.0s): ${pixelAudit.stillRuns?.length === 0 ? "PASS" : "REVIEW"} (max still ${pixelAudit.maxStillSec ?? "?"}s)`);
      for (const r of pixelAudit.stillRuns || []) console.error(`    MAD STILL: ${r.fromSec}s -> ${r.toSec}s (${r.durationSec}s)`);
      const ws = pixelAudit.wordsync;
      if (ws) {
        console.log(`  wordsync pixel response: ${ws.ok ? "PASS" : "REVIEW"} (${ws.checkedCount} anchor(s), ${ws.missed.length} silent)`);
        for (const m of ws.missed) console.error(`    WORDSYNC [${m.file}]: ${m.message}`);
      }
    }
  }

  process.exit(ok ? 0 : 1);
}

main();
