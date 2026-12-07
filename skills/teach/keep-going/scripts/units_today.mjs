#!/usr/bin/env node
// Build today's agenda for a course.
// Usage: node units_today.mjs <course-dir> [--date YYYY-MM-DD] [--write] [--json]
// Planned units scheduled before today carry over to today, keeping their order. When
// today then has no planned unit, the next planned unit is pulled forward to today.
// When no planned unit is left, the course status becomes done. --write saves these
// changes to plan.json. Prints today's units and the course status.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DAY_MS = 86400000;
const toTime = (date) => Date.parse(`${date}T00:00:00Z`);
const daysBetween = (from, to) => Math.round((toTime(to) - toTime(from)) / DAY_MS);

export function localDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function carryOver(plan, today) {
  const carried = [];
  for (const unit of plan.units) {
    if (unit.status === "planned" && unit.day < today) {
      carried.push({ slug: unit.slug, from: unit.day });
      unit.day = today;
    }
  }
  return carried;
}

const brief = ({ slug, title, module, kind, objective, sources, day }) => ({ slug, title, module, kind, objective, sources, day });

export function agenda(plan, today) {
  const carried = carryOver(plan, today);
  const planned = plan.units.filter((u) => u.status === "planned");
  let pulled = null;
  if (planned.length && !planned.some((u) => u.day === today)) {
    const next = planned.find((u) => u.day > today);
    pulled = { slug: next.slug, from: next.day };
    next.day = today;
  }
  const todayUnits = planned.filter((u) => u.day === today);
  let status = "on track";
  if (planned.length === 0) {
    status = "all units done";
    plan.status = "done";
  } else if (today > plan.deadline) status = "deadline passed";
  else if (carried.length) status = "behind";
  return {
    title: plan.title,
    today,
    day: daysBetween(plan.start, today) + 1,
    totalDays: daysBetween(plan.start, plan.deadline) + 1,
    deadline: plan.deadline,
    daysLeft: Math.max(0, daysBetween(today, plan.deadline) + 1),
    carried,
    pulled,
    units: todayUnits.map(brief),
    doneToday: plan.units.filter((u) => u.status === "done" && u.day === today).map((u) => u.slug),
    remainingUnits: planned.length,
    status,
  };
}

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function format(a) {
  const lines = [
    `Course: ${a.title}`,
    `Day ${a.day} of ${a.totalDays} · ${a.today} · deadline ${a.deadline} (${count(a.daysLeft, "day")} left including today)`,
  ];
  if (a.carried.length) lines.push(`Carried over: ${a.carried.map((c) => `${c.slug} (from ${c.from})`).join(", ")}`);
  if (a.pulled) lines.push(`Pulled forward: ${a.pulled.slug} (from ${a.pulled.from})`);
  if (a.doneToday.length) lines.push(`Done today: ${a.doneToday.join(", ")}`);
  lines.push(`Today (${count(a.units.length, "unit")}):`);
  a.units.forEach((u, i) => lines.push(`  ${i + 1}. ${u.kind} ${u.module}/${u.slug} · ${u.objective}`));
  lines.push(`Remaining: ${count(a.remainingUnits, "unit")}`);
  lines.push(`Status: ${a.status}`);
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
    console.error("usage: node units_today.mjs <course-dir> [--date YYYY-MM-DD] [--write] [--json]");
    process.exit(2);
  }
  const planFile = path.join(courseDir, "plan.json");
  let plan;
  try {
    plan = JSON.parse(fs.readFileSync(planFile, "utf8"));
  } catch (err) {
    console.error(`units_today.mjs: ${err.message}`);
    process.exit(1);
  }
  const result = agenda(plan, today);
  if (flag("--write") && (result.carried.length || result.pulled || result.status === "all units done")) fs.writeFileSync(planFile, `${JSON.stringify(plan, null, 2)}\n`);
  console.log(flag("--json") ? JSON.stringify(result, null, 2) : format(result));
}
