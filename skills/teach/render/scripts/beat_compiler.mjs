#!/usr/bin/env node
/**
 * Voice-as-clock compiler & anchor reference validator.
 *
 * Reads <project>/beats.json and <project>/cues.json:
 * - Computes exact scene windows, beat windows, word anchors, and caption cues.
 * - Writes <project>/assets/beats.js exposing window.__BEATS_DATA__.
 * - With --sync-html: updates root data-duration, sequential scene host data-start /
 *   data-duration, and #audio-master duration inside <project>/index.html.
 * - With --check: scans all compositions/*.html and fails if any clock.T/E/S/D/P/B/Wd
 *   reference targets a missing beat ID or unresolvable anchor phrase.
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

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
    // 1. Exact single-token match
    for (let i = 0; i < normWords.length; i++) {
      if (normWords[i] && normWords[i] === target) return true;
    }
    // 2. Contiguous multi-token sliding match (handles CJK single-char tokenization)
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
    // 3. Safe substring fallback (never match a 1-char token inside a multi-char target)
    for (let i = 0; i < normWords.length; i++) {
      const wn = normWords[i];
      if (!wn) continue;
      if (wn.includes(target)) return true;
      if (wn.length >= 2 && target.length >= 2 && target.includes(wn) && wn.length >= Math.ceil(target.length * 0.6)) return true;
    }
  }
  const full = normalizeToken(beat.spoken || "");
  return full.includes(target);
}

function compileData(beatsDoc, cuesDoc) {
  const beatMap = {};
  const sceneMap = {};
  const sceneOrder = [];

  for (const cb of cuesDoc.beats || []) {
    beatMap[cb.id] = {
      id: cb.id,
      scene: cb.scene,
      act: cb.act,
      start: cb.start,
      speechEnd: cb.speechEnd,
      end: cb.end,
      duration: cb.duration,
      pauseAfter: cb.pauseAfter,
      spoken: cb.spoken,
      words: cb.words || [],
    };
    if (!sceneMap[cb.scene]) {
      sceneMap[cb.scene] = { id: cb.scene, start: cb.start, end: cb.end, duration: cb.duration, beats: [cb.id] };
      sceneOrder.push(cb.scene);
    } else {
      const sc = sceneMap[cb.scene];
      sc.start = Math.min(sc.start, cb.start);
      sc.end = Math.max(sc.end, cb.end);
      sc.duration = Number((sc.end - sc.start).toFixed(3));
      sc.beats.push(cb.id);
    }
  }

  // Ensure scene 1 starts cleanly at 0 so Frame 0 is never blank
  if (sceneOrder.length > 0) {
    const first = sceneMap[sceneOrder[0]];
    first.start = 0;
    first.duration = Number((first.end - first.start).toFixed(3));
    for (let i = 1; i < sceneOrder.length; i++) {
      const prev = sceneMap[sceneOrder[i - 1]];
      const cur = sceneMap[sceneOrder[i]];
      cur.start = prev.end;
      cur.duration = Number(Math.max(0.1, cur.end - cur.start).toFixed(3));
    }
  }

  const totalDuration = Number(
    Math.max(
      cuesDoc.totalDuration || 0,
      ...Object.values(sceneMap).map((s) => s.end)
    ).toFixed(3)
  );

  return {
    fps: cuesDoc.fps || beatsDoc.fps || 30,
    language: cuesDoc.language || beatsDoc.language || "en",
    silent: Boolean(cuesDoc.silent),
    totalDuration,
    sceneOrder,
    scenes: sceneMap,
    beats: beatMap,
    captions: cuesDoc.captions || [],
  };
}

function syncIndexHtml(projectDir, compiled) {
  const indexPath = join(projectDir, "index.html");
  if (!existsSync(indexPath)) return false;
  let html = readFileSync(indexPath, "utf8");

  // Update root data-duration
  html = html.replace(
    /(<div[^>]*\bid="root"[^>]*\bdata-duration=")[^"]*(")/,
    `$1${compiled.totalDuration}$2`
  );

  // Update each mounted scene host's data-start and data-duration
  for (const [sceneId, sc] of Object.entries(compiled.scenes)) {
    const hostRe = new RegExp(`(<div[^>]*data-composition-id="${sceneId}"[^>]*>)`, "g");
    html = html.replace(hostRe, (tag) => {
      let updated = tag.replace(/data-start="[^"]*"/, `data-start="${sc.start}"`);
      updated = updated.replace(/data-duration="[^"]*"/, `data-duration="${sc.duration}"`);
      return updated;
    });
  }

  // Update #audio-master duration if present
  html = html.replace(
    /(<audio[^>]*\bid="audio-master"[^>]*\bdata-duration=")[^"]*(")/,
    `$1${compiled.totalDuration}$2`
  );

  writeFileSync(indexPath, html, "utf8");

  // Also sync local data-start onto any data-beat="<id>" markers inside compositions/*.html
  // for the early --review frames. Review actual landings separately with review_frames.py.
  const compDir = join(projectDir, "compositions");
  if (existsSync(compDir)) {
    for (const file of readdirSync(compDir).filter((f) => f.endsWith(".html"))) {
      const fullPath = join(compDir, file);
      let cHtml = readFileSync(fullPath, "utf8");
      let changed = false;
      cHtml = cHtml.replace(/(<[^>]*\bdata-beat="([^"]+)"[^>]*>)/g, (tag, _full, bid) => {
        const beat = compiled.beats[bid];
        if (!beat) return tag;
        const sc = compiled.scenes[beat.scene];
        const localStart = Number(Math.max(0, beat.start - (sc ? sc.start : 0)).toFixed(3));
        const beatDur = Number(Math.max(0.1, beat.duration || (beat.end - beat.start)).toFixed(3));
        changed = true;
        let out = tag;
        if (/\bdata-start="[^"]*"/.test(out)) {
          out = out.replace(/\bdata-start="[^"]*"/, `data-start="${localStart}"`);
        } else {
          out = out.replace(/\bdata-beat="([^"]+)"/, `data-beat="$1" data-start="${localStart}"`);
        }
        if (/\bdata-duration="[^"]*"/.test(out)) {
          out = out.replace(/\bdata-duration="[^"]*"/, `data-duration="${beatDur}"`);
        } else if (/\bclass="[^"]*\bclip\b[^"]*"/.test(out)) {
          out = out.replace(/\bdata-start="([^"]+)"/, `data-start="$1" data-duration="${beatDur}"`);
        }
        return out;
      });
      if (changed) writeFileSync(fullPath, cHtml, "utf8");
    }
  }
  return true;
}

function checkReferences(projectDir, compiled) {
  const compDir = join(projectDir, "compositions");
  const errors = [];
  const warnings = [];
  let checkedCalls = 0;

  const files = existsSync(compDir) ? readdirSync(compDir).filter((f) => f.endsWith(".html")) : [];
  if (!files.length) errors.push({ file: "compositions/", ref: "--check", kind: "empty", message: "No scenes to check" });
  const sceneCallRe = /forScene\(\s*["']([^"']+)["']\s*\)/g;

  for (const file of files) {
    const text = readFileSync(join(compDir, file), "utf8");
    const aliases = new Set(["clock", "__CLOCK__"]);
    for (const m of text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=[^;\n]*forScene\(/g)) {
      aliases.add(m[1]);
    }
    const aliasPat = [...aliases].map((a) => a.replace(/\$/g, "\\$")).join("|");
    const beatCallRe = new RegExp(`\\b(?:${aliasPat})\\.(T|E|S|D|P|beat)\\(\\s*["']([^"']+)["']`, "g");
    const wordCallRe = new RegExp(`\\b(?:${aliasPat})\\.(B|Wd)\\(\\s*["']([^"']+)["']\\s*,\\s*["']([^"']+)["']`, "g");

    // Validate all statically visible literal anchors; allow data-driven/wrapped clock
    // calls with an advisory warning instead of blocking procedural animations.
    const headRe = new RegExp(`\\b(?:${aliasPat})\\.(?:T|E|S|D|P|beat|B|Wd)\\s*\\(`, "g");
    const heads = [...text.matchAll(headRe)].length;
    const literalCount = [...text.matchAll(beatCallRe), ...text.matchAll(wordCallRe)].length;
    if (heads > literalCount || heads === 0) {
      warnings.push({
        file,
        kind: "dynamic_clock",
        ref: "clock",
        message:
          heads === 0
            ? "No static clock anchors found; verify runtime synchronization in rendered review frames."
            : `${heads - literalCount} dynamic/wrapped clock call(s) skipped by static regex; verify runtime timing in review frames.`,
      });
    }

    for (const m of text.matchAll(sceneCallRe)) {
      checkedCalls++;
      const sceneId = m[1];
      if (!compiled.scenes[sceneId]) {
        errors.push({ file, kind: "unknown_scene", ref: sceneId, message: `forScene("${sceneId}") not found in cues.json scenes` });
      }
    }

    for (const m of text.matchAll(beatCallRe)) {
      checkedCalls++;
      const [, fn, bid] = m;
      if (!compiled.beats[bid]) {
        errors.push({ file, kind: "unknown_beat", ref: `${fn}("${bid}")`, message: `Unknown beat id "${bid}"` });
      }
    }

    for (const m of text.matchAll(wordCallRe)) {
      checkedCalls++;
      const [, fn, bid, phrase] = m;
      const beat = compiled.beats[bid];
      if (!beat) {
        errors.push({ file, kind: "unknown_beat", ref: `${fn}("${bid}", "${phrase}")`, message: `Unknown beat id "${bid}"` });
      } else if (!canResolvePhrase(beat, phrase)) {
        errors.push({
          file,
          kind: "missing_phrase",
          ref: `${fn}("${bid}", "${phrase}")`,
          message: `Phrase "${phrase}" not found in beat "${bid}" words or spoken text ("${beat.spoken}")`,
        });
      }
    }
  }

  return { ok: errors.length === 0, checkedCalls, errors, warnings };
}

function main() {
  const argv = process.argv.slice(2);
  const projectArg = argv.find((a) => !a.startsWith("--"));
  const doSync = argv.includes("--sync-html");
  const doCheck = argv.includes("--check");
  const asJson = argv.includes("--json");

  if (!projectArg) {
    console.error("Usage: node beat_compiler.mjs <project-dir> [--sync-html] [--check] [--json]");
    process.exit(1);
  }

  const projectDir = resolve(projectArg);
  const beatsDoc = JSON.parse(readFileSync(join(projectDir, "beats.json"), "utf8"));
  const cuesDoc = JSON.parse(readFileSync(join(projectDir, "cues.json"), "utf8"));
  const compiled = compileData(beatsDoc, cuesDoc);

  const beatsJs =
    "/* Generated by scripts/beat_compiler.mjs — do not edit by hand */\n" +
    `window.__BEATS_DATA__ = ${JSON.stringify(compiled, null, 2)};\n` +
    "if (window.HFBeat) { window.__CLOCK__ = window.HFBeat.createClock(window.__BEATS_DATA__); }\n";
  writeFileSync(join(projectDir, "assets", "beats.js"), beatsJs, "utf8");

  const syncedHtml = doSync ? syncIndexHtml(projectDir, compiled) : false;
  const checkRes = doCheck ? checkReferences(projectDir, compiled) : { ok: true, checkedCalls: 0, errors: [], warnings: [] };

  const out = {
    ok: checkRes.ok,
    totalDuration: compiled.totalDuration,
    scenes: compiled.sceneOrder.map((id) => compiled.scenes[id]),
    beatsJs: join(projectDir, "assets", "beats.js"),
    syncedHtml,
    anchorCheck: checkRes,
  };

  if (asJson) {
    console.log(JSON.stringify(out, null, 2));
  } else {
    console.log(`[beat_compiler] compiled ${Object.keys(compiled.beats).length} beats across ${compiled.sceneOrder.length} scenes (${compiled.totalDuration}s)`);
    if (doCheck) {
      console.log(`[beat_compiler] anchor check: ${checkRes.ok ? "PASS" : "FAIL"} (${checkRes.checkedCalls} calls, ${checkRes.errors.length} error(s), ${checkRes.warnings.length} warning(s))`);
      for (const warn of checkRes.warnings) {
        console.warn(`  WARN ${warn.file}: ${warn.ref} -> ${warn.message}`);
      }
      for (const err of checkRes.errors) {
        console.error(`  FAIL ${err.file}: ${err.ref} -> ${err.message}`);
      }
    }
  }
  process.exit(checkRes.ok ? 0 : 1);
}

main();
