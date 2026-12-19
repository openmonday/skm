#!/usr/bin/env node
// List finished course landmarks (scheduled by completion day / box / due in plan.json)
// and archived standalone notes in drill order.
// Usage: node reviews_due.mjs [--workspace DIR] [<course-dir>...] [--date YYYY-MM-DD] [--limit N] [--json]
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

export function pick(courses, today, limit = Infinity) {
  const landmarks = [];
  const standalone = [];

  for (const { dir, plan, notes = [] } of courses) {
    const nodes = plan?.nodes ?? [];
    const noteBySlug = new Map(notes.map((n) => [n.slug, n]));
    const landmarkSlugs = new Set();

    for (const node of nodes) {
      if (node.kind !== "landmark" || node.status !== "done") continue;
      landmarkSlugs.add(node.slug);
      const box = node.box ?? 1;
      const due = node.due ?? (node.day ? addDays(node.day, 1) : today);
      const note = noteBySlug.get(node.slug)?.note ?? notePath(dir, node.slug);
      landmarks.push({
        course: dir,
        node: node.slug,
        kind: "landmark",
        objective: node.objective ?? null,
        box,
        due,
        note,
        noteExists: fs.existsSync(note),
      });
    }

    for (const n of notes) {
      if (landmarkSlugs.has(n.slug)) continue;
      standalone.push({
        course: dir,
        node: n.slug,
        kind: "note",
        objective: null,
        box: null,
        due: null,
        note: n.note,
        noteExists: true,
        state: "note",
      });
    }
  }

  const due = landmarks.filter((item) => item.due <= today).sort(byDueThenBox);
  const early = landmarks.filter((item) => item.due > today).sort(byBoxThenDue);
  const chosen = [
    ...due.map((item) => ({ ...item, state: "due", overdueDays: daysBetween(item.due, today) })),
    ...early.map((item) => ({ ...item, state: "early" })),
    ...standalone,
  ].slice(0, limit);

  return { today, dueCount: due.length, total: landmarks.length + standalone.length, items: chosen };
}

function loadTopic(courseDir) {
  const planFile = path.join(courseDir, "plan.json");
  const plan = fs.existsSync(planFile) ? JSON.parse(fs.readFileSync(planFile, "utf8")) : { nodes: [] };
  const resolved = path.resolve(courseDir);
  const topicDir = path.join(path.dirname(path.dirname(resolved)), "notes", path.basename(resolved));
  const notes = discoverNotes(topicDir);
  return { dir: courseDir, plan, notes };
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
      const boxPart = item.box ? `box ${item.box}  ` : "";
      const when = item.state === "due"
        ? (item.overdueDays ? `${item.overdueDays}d overdue` : "due today")
        : item.state === "early"
          ? `early, due ${item.due}`
          : "archived note";
      const note = item.noteExists ? item.note : `${item.note} (missing)`;
      console.log(`${item.state.padEnd(5)}  ${item.course}  ${item.node}  ${boxPart}${when}  ${note}`);
    }
    console.log(`${result.dueCount} due, ${result.items.length} listed, ${result.total} items in total`);
  }
}
