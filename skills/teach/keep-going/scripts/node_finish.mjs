#!/usr/bin/env node
// Mark a node done in courses/<topic>/plan.json.
// Usage: node node_finish.mjs <course-dir> <slug> [--date YYYY-MM-DD]
// Sets the node's status to done and its day to the completion date. When no
// planned or active landmark/proof remains, sets the plan's status to done.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SPINE = new Set(["landmark", "proof"]);
const SATISFIED = new Set(["done", "skipped"]);

function localDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function fail(message) {
  console.error(`node_finish.mjs: ${message}`);
  process.exit(1);
}

const realpath = (file) => { try { return fs.realpathSync(file); } catch { return path.resolve(file); } };
const isMain = process.argv[1] && realpath(process.argv[1]) === realpath(fileURLToPath(import.meta.url));
if (isMain) {
  const args = process.argv.slice(2);
  const dateAt = args.indexOf("--date");
  const date = dateAt >= 0 ? args[dateAt + 1] : localDate();
  const [courseDir, slug] = args.filter((arg, i) => !arg.startsWith("--") && (dateAt < 0 || i !== dateAt + 1));
  if (!courseDir || !slug || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) {
    console.error("usage: node node_finish.mjs <course-dir> <slug> [--date YYYY-MM-DD]");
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

  const wasDone = node.status === "done";
  if (!wasDone) {
    node.status = "done";
    node.day = date;
  }
  const left = plan.nodes.filter((n) => SPINE.has(n.kind) && !SATISFIED.has(n.status)).length;
  if (left === 0 && plan.status !== "done") {
    plan.status = "done";
    fs.writeFileSync(planFile, `${JSON.stringify(plan, null, 2)}\n`);
  } else if (!wasDone) {
    fs.writeFileSync(planFile, `${JSON.stringify(plan, null, 2)}\n`);
  }

  console.log(`${slug}: ${wasDone ? "already done" : `done ${date}`}; ${left} critical node${left === 1 ? "" : "s"} left${left === 0 ? " (course done)" : ""}`);
}
