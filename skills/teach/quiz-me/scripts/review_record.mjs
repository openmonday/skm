#!/usr/bin/env node
// Record one retrieval result on a done landmark directly in <course>/plan.json.
// Usage: node review_record.mjs <course-dir> <landmark-slug> pass|fail [--date YYYY-MM-DD]
// pass moves the landmark up one box (max 5); fail returns it to box 1.
// The next review is due 1, 2, 4, 8, or 16 days later for boxes 1 to 5.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const INTERVALS = [1, 2, 4, 8, 16];
const DAY_MS = 86400000;
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

function localDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function fail(message) {
  console.error(`review_record.mjs: ${message}`);
  process.exit(1);
}

const realpath = (file) => { try { return fs.realpathSync(file); } catch { return path.resolve(file); } };
const isMain = process.argv[1] && realpath(process.argv[1]) === realpath(fileURLToPath(import.meta.url));
if (isMain) {
  const args = process.argv.slice(2);
  const dateAt = args.indexOf("--date");
  const date = dateAt >= 0 ? args[dateAt + 1] : localDate();
  const [courseDir, slug, result] = args.filter((arg, i) => !arg.startsWith("--") && (dateAt < 0 || i !== dateAt + 1));
  if (!courseDir || !slug || !["pass", "fail"].includes(result) || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) {
    console.error("usage: node review_record.mjs <course-dir> <landmark-slug> pass|fail [--date YYYY-MM-DD]");
    process.exit(2);
  }

  const planFile = path.join(courseDir, "plan.json");
  let plan;
  try {
    plan = JSON.parse(fs.readFileSync(planFile, "utf8"));
  } catch (err) {
    fail(err.message);
  }

  const node = plan.nodes?.find((n) => n.slug === slug);
  if (!node) fail(`no node "${slug}" in ${planFile}`);
  if (node.kind !== "landmark") fail(`"${slug}" is ${node.kind}; only landmarks carry spaced-review state`);
  if (node.status !== "done") fail(`landmark "${slug}" is not done yet; only finished landmarks are reviewed`);

  const curBox = Number.isInteger(node.box) ? node.box : 1;
  node.box = result === "pass" ? Math.min(curBox + 1, INTERVALS.length) : 1;
  node.due = addDays(date, INTERVALS[node.box - 1]);
  fs.writeFileSync(planFile, `${JSON.stringify(plan, null, 2)}\n`);
  console.log(`${slug}: ${result}, box ${node.box}, next review ${node.due}`);
}
