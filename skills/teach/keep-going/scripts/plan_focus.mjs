#!/usr/bin/env node
// Find the current focus landmark (or proof) and its active/planned branches.
// Usage: node plan_focus.mjs <course-dir> [--date YYYY-MM-DD] [--write] [--json]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DAY_MS = 86400000;
const SPINE = new Set(["landmark", "proof"]);
const SATISFIED = new Set(["done", "skipped"]);
const toTime = (date) => Date.parse(`${date}T00:00:00Z`);
const daysBetween = (from, to) => Math.round((toTime(to) - toTime(from)) / DAY_MS);

export function localDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const brief = ({ slug, title, kind, around, objective, requires, sources, status, day }) => ({
  slug, title, kind, ...(around ? { around } : {}), objective, requires, sources, status, ...(day ? { day } : {}),
});

export function focus(plan, today) {
  const nodes = plan.nodes ?? [];
  const doneSet = new Set(nodes.filter((n) => SATISFIED.has(n.status)).map((n) => n.slug));
  const isReady = (n) => n.status === "planned" && (n.requires ?? []).every((r) => doneSet.has(r));

  const spine = nodes.filter((n) => SPINE.has(n.kind));
  const landmarks = spine.filter((n) => n.kind === "landmark");
  const openSpine = spine.filter((n) => !SATISFIED.has(n.status));

  let active = spine.find((n) => n.status === "active") ?? null;
  let promoted = null;
  if (!active && openSpine.length > 0) {
    const nextReady = spine.find(isReady) ?? null;
    if (!nextReady) {
      throw new Error(`no ready landmark or proof among open critical nodes (${openSpine.map((n) => n.slug).join(", ")}); check requires in plan.json`);
    }
    nextReady.status = "active";
    active = nextReady;
    promoted = nextReady.slug;
  }

  let status = "on track";
  let statusChanged = Boolean(promoted);
  if (openSpine.length === 0) {
    status = "course complete";
    if (plan.status !== "done") {
      plan.status = "done";
      statusChanged = true;
    }
  } else if (plan.deadline && today > plan.deadline) {
    status = "deadline passed";
  }

  const branches = active
    ? nodes.filter((n) => n.around === active.slug).map(brief)
    : [];

  return {
    title: plan.title,
    outcome: plan.outcome,
    proof: plan.proof,
    today,
    day: daysBetween(plan.start, today) + 1,
    deadline: plan.deadline ?? null,
    daysLeft: plan.deadline ? Math.max(0, daysBetween(today, plan.deadline) + 1) : null,
    landmarksDone: landmarks.filter((n) => SATISFIED.has(n.status)).length,
    landmarksTotal: landmarks.length,
    spineRemaining: openSpine.length,
    promoted,
    focus: active ? brief(active) : null,
    branches,
    status,
    _dirty: statusChanged,
  };
}

function format(f) {
  const lines = [
    `Course: ${f.title}`,
    `Outcome: ${f.outcome}`,
    `Proof: ${f.proof}`,
    `Progress: ${f.landmarksDone}/${f.landmarksTotal} landmarks cleared · Day ${f.day}${f.deadline ? ` · deadline ${f.deadline} (${f.daysLeft}d left)` : ""}`,
  ];
  if (f.focus) {
    lines.push(`Focus (${f.focus.kind}): ${f.focus.slug} — ${f.focus.title}`);
    lines.push(`  Objective: ${f.focus.objective}`);
    if (f.focus.sources?.length) lines.push(`  Sources: ${f.focus.sources.join(", ")}`);
    if (f.branches.length) {
      lines.push(`Branches around ${f.focus.slug}:`);
      for (const b of f.branches) lines.push(`  - [${b.status}] ${b.kind} ${b.slug} · ${b.title}`);
    } else {
      lines.push(`Branches around ${f.focus.slug}: none yet`);
    }
  }
  lines.push(`Status: ${f.status}`);
  return lines.join("\n");
}

const realpath = (file) => { try { return fs.realpathSync(file); } catch { return path.resolve(file); } };
const isMain = process.argv[1] && realpath(process.argv[1]) === realpath(fileURLToPath(import.meta.url));
if (isMain) {
  const args = process.argv.slice(2);
  const flag = (name) => args.includes(name);
  const dateAt = args.indexOf("--date");
  const today = dateAt >= 0 ? args[dateAt + 1] : localDate();
  const courseDir = args.find((arg, i) => !arg.startsWith("--") && (dateAt < 0 || i !== dateAt + 1));
  if (!courseDir || !/^\d{4}-\d{2}-\d{2}$/.test(today ?? "")) {
    console.error("usage: node plan_focus.mjs <course-dir> [--date YYYY-MM-DD] [--write] [--json]");
    process.exit(2);
  }
  const planFile = path.join(courseDir, "plan.json");
  let plan;
  let focused;
  try {
    plan = JSON.parse(fs.readFileSync(planFile, "utf8"));
    focused = focus(plan, today);
  } catch (err) {
    console.error(`plan_focus.mjs: ${err.message}`);
    process.exit(1);
  }
  const { _dirty, ...result } = focused;
  if (flag("--write") && _dirty) fs.writeFileSync(planFile, `${JSON.stringify(plan, null, 2)}\n`);
  console.log(flag("--json") ? JSON.stringify(result, null, 2) : format(result));
}
