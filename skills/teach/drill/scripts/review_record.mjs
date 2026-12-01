#!/usr/bin/env node
// Record one retrieval result in <course>/reviews.json (Leitner boxes).
// Usage: node review_record.mjs <course-dir> <unit-slug> pass|fail [--date YYYY-MM-DD]
// pass moves the unit up one box (max 5); fail returns it to box 1.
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

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const dateAt = args.indexOf("--date");
  const date = dateAt >= 0 ? args[dateAt + 1] : localDate();
  const [courseDir, slug, result] = args.filter((arg, i) => !arg.startsWith("--") && (dateAt < 0 || i !== dateAt + 1));
  if (!courseDir || !slug || !["pass", "fail"].includes(result) || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) {
    console.error("usage: node review_record.mjs <course-dir> <unit-slug> pass|fail [--date YYYY-MM-DD]");
    process.exit(2);
  }

  const planFile = path.join(courseDir, "plan.json");
  const reviewsFile = path.join(courseDir, "reviews.json");
  let plan;
  let reviews = { items: [] };
  try {
    plan = JSON.parse(fs.readFileSync(planFile, "utf8"));
    if (fs.existsSync(reviewsFile)) reviews = JSON.parse(fs.readFileSync(reviewsFile, "utf8"));
  } catch (err) {
    fail(err.message);
  }
  const unit = plan.units?.find((u) => u.slug === slug);
  if (!unit) fail(`no unit "${slug}" in ${planFile}`);
  if (unit.status !== "done") fail(`unit "${slug}" is not done yet; only finished units are reviewed`);

  reviews.items ??= [];
  let item = reviews.items.find((i) => i.unit === slug);
  if (!item) {
    item = { unit: slug, box: 1, due: date, history: [] };
    reviews.items.push(item);
  }
  item.box = result === "pass" ? Math.min(item.box + 1, INTERVALS.length) : 1;
  item.due = addDays(date, INTERVALS[item.box - 1]);
  item.history.push({ date, result });
  fs.writeFileSync(reviewsFile, `${JSON.stringify(reviews, null, 2)}\n`);
  console.log(`${slug}: ${result}, box ${item.box}, next review ${item.due}`);
}
