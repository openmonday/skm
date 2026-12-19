#!/usr/bin/env node
// List finished course nodes and archived standalone notes in drill order.
// Usage: node reviews_due.mjs [--workspace DIR] [<course-dir>...] [--date YYYY-MM-DD] [--limit N] [--json]
// Finished non-proof nodes in plan.json and archived notes under notes/<topic>/
// default to box 1, due the day after completion (or note mtime), until
// courses/<topic>/reviews.json records a review for them.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DAY_MS = 86400000;
const SKIP_DIRS = new Set(["courses", "logs", "node_modules", "labs", "assets"]);
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
const byDueThenBox = (a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.box - b.box);
const byBoxThenDue = (a, b) => a.box - b.box || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0);

function localDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function notePath(courseDir, slug) {
  const dir = path.resolve(courseDir);
  return path.join(path.dirname(path.dirname(dir)), "notes", path.basename(dir), `${slug}.md`);
}

export function discoverNotes(topicDir) {
  if (!fs.existsSync(topicDir)) return [];
  const found = [];
  for (const entry of fs.readdirSync(topicDir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(topicDir, entry.name);
    if (entry.isDirectory()) {
      found.push(...discoverNotes(full));
    } else if (entry.isFile() && entry.name.endsWith(".md") && entry.name.toLowerCase() !== "readme.md") {
      const slug = entry.name.slice(0, -3);
      const day = localDate(fs.statSync(full).mtime);
      found.push({ slug, note: path.resolve(full), day });
    }
  }
  return found;
}

function entry(dir, node, box, due, explicitNote = null) {
  const note = explicitNote ?? notePath(dir, node.slug);
  return {
    course: dir,
    node: node.slug,
    kind: node.kind ?? null,
    around: node.around ?? null,
    objective: node.objective ?? null,
    box,
    due,
    note,
    noteExists: fs.existsSync(note),
  };
}

export function pick(courses, today, limit = Infinity) {
  const items = courses.flatMap(({ dir, plan, reviews, notes = [] }) => {
    const saved = new Map((reviews?.items ?? []).map((item) => [item.node, item]));
    const nodes = plan?.nodes ?? [];
    const noteBySlug = new Map(notes.map((n) => [n.slug, n]));
    const seen = new Set();
    const list = [];
    for (const node of nodes) {
      seen.add(node.slug);
      if (node.status !== "done" || node.kind === "proof") continue;
      const item = saved.get(node.slug);
      saved.delete(node.slug);
      const due = item?.due ?? (node.day ? addDays(node.day, 1) : today);
      list.push(entry(dir, node, item?.box ?? 1, due, noteBySlug.get(node.slug)?.note ?? null));
    }
    for (const n of notes) {
      if (seen.has(n.slug)) continue;
      seen.add(n.slug);
      const item = saved.get(n.slug);
      saved.delete(n.slug);
      list.push(entry(dir, n, item?.box ?? 1, item?.due ?? addDays(n.day, 1), n.note));
    }
    for (const item of saved.values()) {
      const node = nodes.find((u) => u.slug === item.node) ?? { slug: item.node };
      list.push(entry(dir, node, item.box, item.due, noteBySlug.get(item.node)?.note ?? null));
    }
    return list;
  });
  const due = items.filter((item) => item.due <= today).sort(byDueThenBox);
  const early = items.filter((item) => item.due > today).sort(byBoxThenDue);
  const chosen = [
    ...due.slice(0, limit).map((item) => ({ ...item, state: "due", overdueDays: daysBetween(item.due, today) })),
    ...early.slice(0, Math.max(0, limit - due.length)).map((item) => ({ ...item, state: "early" })),
  ];
  return { today, dueCount: due.length, total: items.length, items: chosen };
}

function loadTopic(courseDir) {
  const planFile = path.join(courseDir, "plan.json");
  const reviewsFile = path.join(courseDir, "reviews.json");
  const plan = fs.existsSync(planFile) ? JSON.parse(fs.readFileSync(planFile, "utf8")) : { nodes: [] };
  const reviews = fs.existsSync(reviewsFile) ? JSON.parse(fs.readFileSync(reviewsFile, "utf8")) : { items: [] };
  const resolved = path.resolve(courseDir);
  const topicDir = path.join(path.dirname(path.dirname(resolved)), "notes", path.basename(resolved));
  const notes = discoverNotes(topicDir);
  return { dir: courseDir, plan, reviews, notes };
}

function resolveCourseDir(dir) {
  const resolved = path.resolve(dir);
  const parent = path.basename(path.dirname(resolved));
  if (parent === "courses") return dir;
  if (parent === "notes") return path.join(path.dirname(path.dirname(resolved)), "courses", path.basename(resolved));
  return path.join(path.dirname(resolved), "courses", path.basename(resolved));
}

function discoverWorkspace(workspaceDir) {
  const root = path.resolve(workspaceDir);
  const topics = new Set();
  const coursesRoot = path.join(root, "courses");
  if (fs.existsSync(coursesRoot)) {
    for (const entry of fs.readdirSync(coursesRoot, { withFileTypes: true })) {
      if (entry.isDirectory() && !entry.name.startsWith(".")) topics.add(entry.name);
    }
  }
  const notesRoot = path.join(root, "notes");
  if (fs.existsSync(notesRoot)) {
    for (const entry of fs.readdirSync(notesRoot, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith(".") || SKIP_DIRS.has(entry.name)) continue;
      if (discoverNotes(path.join(notesRoot, entry.name)).length > 0) topics.add(entry.name);
    }
  }
  return [...topics].sort().map((topic) => loadTopic(path.join(workspaceDir, "courses", topic)));
}

const realpath = (file) => { try { return fs.realpathSync(file); } catch { return path.resolve(file); } };
const isMain = process.argv[1] && realpath(process.argv[1]) === realpath(fileURLToPath(import.meta.url));
if (isMain) {
  const args = process.argv.slice(2);
  const valueOf = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const skip = new Set(["--date", "--limit", "--workspace"].filter((name) => args.includes(name)).map((name) => args.indexOf(name) + 1));
  const dirs = args.filter((arg, i) => !arg.startsWith("--") && !skip.has(i));
  const workspace = valueOf("--workspace");
  const today = valueOf("--date") ?? localDate();
  const limit = valueOf("--limit") === undefined ? Infinity : Number(valueOf("--limit"));
  if ((!dirs.length && !workspace) || !/^\d{4}-\d{2}-\d{2}$/.test(today) || !(limit === Infinity || (Number.isInteger(limit) && limit > 0))) {
    console.error("usage: node reviews_due.mjs [--workspace DIR] [<course-dir>...] [--date YYYY-MM-DD] [--limit N] [--json]");
    process.exit(2);
  }
  const courses = [];
  try {
    if (workspace) courses.push(...discoverWorkspace(workspace));
    else for (const dir of dirs) courses.push(loadTopic(resolveCourseDir(dir)));
  } catch (err) {
    console.error(`reviews_due.mjs: ${err.message}`);
    process.exit(1);
  }
  const result = pick(courses, today, limit);
  if (args.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else {
    for (const item of result.items) {
      const when = item.state === "due" ? (item.overdueDays ? `${item.overdueDays}d overdue` : "due today") : `early, due ${item.due}`;
      const note = item.noteExists ? item.note : `${item.note} (missing)`;
      console.log(`${item.state.padEnd(5)}  ${item.course}  ${item.node}  box ${item.box}  ${when}  ${note}`);
    }
    console.log(`${result.dueCount} due, ${result.items.length} listed, ${result.total} items in total`);
  }
}
