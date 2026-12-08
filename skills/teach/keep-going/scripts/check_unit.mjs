#!/usr/bin/env node
/* Validate a concept unit folder: prev/next chain integrity, H1 title,
 * and `## Check` question structure (MCQ or reflection) with no raw HTML. */
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: node check_unit.mjs <courses/<topic>/<module>/<slug>>");
  process.exit(2);
}

const absDir = path.resolve(dir);
if (!fs.existsSync(absDir) || !fs.statSync(absDir).isDirectory()) {
  console.error(`Not a directory: ${dir}`);
  process.exit(1);
}

const files = fs.readdirSync(absDir).filter((f) => /\.md$/i.test(f)).sort();
if (!files.length) {
  console.error(`No .md files found in ${dir}`);
  process.exit(1);
}

const EMPTY_REF = /^(none|null|n\/a|-|—)?$/i;
const CHECK_RE = /^##\s+(check|quiz|self-check|practice)\s*$/i;
const RAW_HTML_RE = /<\/?[a-z][a-z0-9-]*(?:\s[^>]*)?>/i;

function parseFrontMatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { fm: null, body: text };
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (kv) fm[kv[1].trim()] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return { fm, body: text.slice(m[0].length) };
}

function normRef(val) {
  if (!val || EMPTY_REF.test(val)) return null;
  return val.replace(/^\.\//, "");
}

function stripCode(md) {
  return md.replace(/```[\s\S]*?```/g, "").replace(/~~~[\s\S]*?~~~/g, "").replace(/`[^`\n]+`/g, "");
}

const errors = [];
const fileSet = new Set(files);
const nodes = new Map();

for (const file of files) {
  const raw = fs.readFileSync(path.join(absDir, file), "utf8");
  const { fm, body } = parseFrontMatter(raw);

  if (!fm) {
    errors.push(`${file}: missing YAML front matter`);
    continue;
  }

  const prev = normRef(fm.prev);
  const next = normRef(fm.next);
  if (files.length > 1 && !prev && !next) {
    errors.push(`${file}: must declare prev and/or next in front matter`);
  }
  if (prev && !fileSet.has(prev)) errors.push(`${file}: prev "${prev}" does not exist`);
  if (next && !fileSet.has(next)) errors.push(`${file}: next "${next}" does not exist`);
  nodes.set(file, { prev, next });

  const stripped = stripCode(body);
  if (RAW_HTML_RE.test(stripped)) {
    errors.push(`${file}: contains raw HTML outside code blocks`);
  }

  const lines = body.split(/\r?\n/);
  let inFence = false;
  let hasH1 = false;
  let checkIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^(```|~~~)/.test(l)) { inFence = !inFence; continue; }
    if (inFence) continue;
    if (!hasH1 && /^#\s+\S/.test(l)) hasH1 = true;
    if (checkIdx === -1 && CHECK_RE.test(l.trim())) checkIdx = i;
  }

  if (!hasH1) errors.push(`${file}: missing # H1 title`);
  if (checkIdx === -1) {
    errors.push(`${file}: missing "## Check" section`);
    continue;
  }

  // Parse ### questions under ## Check
  const qBlocks = [];
  let cur = null;
  inFence = false;
  for (let i = checkIdx + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^(```|~~~)/.test(l)) { inFence = !inFence; if (cur) cur.lines.push(l); continue; }
    if (!inFence && /^##\s+/.test(l)) break;
    if (!inFence && /^###\s+\S/.test(l)) {
      cur = { title: l.replace(/^###\s+/, "").trim(), lines: [] };
      qBlocks.push(cur);
    } else if (cur) {
      cur.lines.push(l);
    }
  }

  if (!qBlocks.length) {
    errors.push(`${file}: "## Check" has no ### questions`);
    continue;
  }

  qBlocks.forEach((q, qi) => {
    const checkboxes = q.lines.filter((l) => /^\s*-\s+\[([ xX])\]\s+\S/.test(l));
    const hasQuote = q.lines.some((l) => /^\s*>\s*\S/.test(l));
    if (checkboxes.length) {
      const checked = checkboxes.filter((l) => /^\s*-\s+\[[xX]\]/.test(l)).length;
      if (checkboxes.length < 2) errors.push(`${file}: Q${qi + 1} needs at least 2 options`);
      if (checked !== 1) errors.push(`${file}: Q${qi + 1} must have exactly 1 [x] option (found ${checked})`);
      if (!hasQuote) errors.push(`${file}: Q${qi + 1} missing ">" explanation`);
    } else if (!hasQuote) {
      errors.push(`${file}: Q${qi + 1} reflection question missing ">" reference answer`);
    }
  });
}

// Validate single linear prev/next chain
if (files.length > 1 && nodes.size === files.length) {
  for (const [file, { prev, next }] of nodes.entries()) {
    if (next && nodes.get(next)?.prev !== file) {
      errors.push(`${file}: next="${next}" does not link back with prev="${file}"`);
    }
    if (prev && nodes.get(prev)?.next !== file) {
      errors.push(`${file}: prev="${prev}" does not link forward with next="${file}"`);
    }
  }
  const heads = [...nodes.entries()].filter(([, n]) => !n.prev).map(([f]) => f);
  if (heads.length !== 1) {
    errors.push(`chain must have exactly 1 head (no prev), found ${heads.length}: ${heads.join(", ") || "none"}`);
  } else {
    const visited = new Set();
    let cur = heads[0];
    while (cur && !visited.has(cur)) {
      visited.add(cur);
      cur = nodes.get(cur)?.next || null;
    }
    if (visited.size !== files.length) {
      const missing = files.filter((f) => !visited.has(f));
      errors.push(`broken chain: unreachable files: ${missing.join(", ")}`);
    }
  }
}

if (errors.length) {
  console.error(`Unit check failed (${errors.length} issue${errors.length === 1 ? "" : "s"}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`OK: ${files.length} file${files.length === 1 ? "" : "s"} verified in ${dir}`);
