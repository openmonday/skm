#!/usr/bin/env node
// List the finished units of one or more courses in drill order.
// Usage: node reviews_due.mjs <course-dir>... [--date YYYY-MM-DD] [--limit N] [--json]
// A course dir is .courses/<topic>. Finished non-test units in plan.json default to
// box 1, due the day after completion, until reviews.json records a review for them.
// Due units come first (oldest due date, then lowest box), then not-yet-due units
// (lowest box first), marked early. Each line names the unit's note path at
// <topic>/<module>/<slug>.md beside the .courses folder.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DAY_MS = 86400000;
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
const byDueThenBox = (a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.box - b.box);
const byBoxThenDue = (a, b) => a.box - b.box || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0);

function localDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function notePath(courseDir, module, slug) {
  const dir = path.resolve(courseDir);
  return path.join(path.dirname(path.dirname(dir)), path.basename(dir), module ?? "", `${slug}.md`);
}

function entry(dir, unit, box, due) {
  const note = notePath(dir, unit.module, unit.slug);
  return {
    course: dir,
    unit: unit.slug,
    module: unit.module ?? null,
    objective: unit.objective ?? null,
    box,
    due,
    note,
    noteExists: fs.existsSync(note),
  };
}

export function pick(courses, today, limit = Infinity) {
  const items = courses.flatMap(({ dir, plan, reviews }) => {
    const saved = new Map((reviews?.items ?? []).map((item) => [item.unit, item]));
    const units = plan.units ?? [];
    const list = [];
    for (const unit of units) {
      if (unit.status !== "done" || unit.kind === "test") continue;
      const item = saved.get(unit.slug);
      saved.delete(unit.slug);
      list.push(entry(dir, unit, item?.box ?? 1, item?.due ?? addDays(unit.day, 1)));
    }
    for (const item of saved.values()) {
      const unit = units.find((u) => u.slug === item.unit) ?? { slug: item.unit };
      list.push(entry(dir, unit, item.box, item.due));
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

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const valueOf = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const skip = new Set(["--date", "--limit"].filter((name) => args.includes(name)).map((name) => args.indexOf(name) + 1));
  const dirs = args.filter((arg, i) => !arg.startsWith("--") && !skip.has(i));
  const today = valueOf("--date") ?? localDate();
  const limit = valueOf("--limit") === undefined ? Infinity : Number(valueOf("--limit"));
  if (!dirs.length || !/^\d{4}-\d{2}-\d{2}$/.test(today) || !(limit === Infinity || (Number.isInteger(limit) && limit > 0))) {
    console.error("usage: node reviews_due.mjs <course-dir>... [--date YYYY-MM-DD] [--limit N] [--json]");
    process.exit(2);
  }
  const courses = [];
  for (const dir of dirs) {
    try {
      const plan = JSON.parse(fs.readFileSync(path.join(dir, "plan.json"), "utf8"));
      const file = path.join(dir, "reviews.json");
      const reviews = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { items: [] };
      courses.push({ dir, plan, reviews });
    } catch (err) {
      console.error(`reviews_due.mjs: ${dir}: ${err.message}`);
      process.exit(1);
    }
  }
  const result = pick(courses, today, limit);
  if (args.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else {
    for (const item of result.items) {
      const when = item.state === "due" ? (item.overdueDays ? `${item.overdueDays}d overdue` : "due today") : `early, due ${item.due}`;
      const note = item.noteExists ? item.note : `${item.note} (missing)`;
      console.log(`${item.state.padEnd(5)}  ${item.course}  ${item.unit}  box ${item.box}  ${when}  ${note}`);
    }
    console.log(`${result.dueCount} due, ${result.items.length} listed, ${result.total} finished units in total`);
  }
}
