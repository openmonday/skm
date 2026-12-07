#!/usr/bin/env node
// Validate a .courses/<topic>/plan.json file.
// Usage: node plan_check.mjs <plan.json>
// Exits 1 with one line per problem.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PLAN_FIELDS = new Set(["title", "outcome", "doneTest", "start", "deadline", "status", "units"]);
const UNIT_FIELDS = new Set(["slug", "title", "module", "objective", "kind", "day", "concepts", "requires", "sources", "status"]);
const GOAL_STATUSES = new Set(["active", "done", "abandoned"]);
const UNIT_STATUSES = new Set(["planned", "done", "skipped"]);
const KINDS = new Set(["concept", "lab", "test"]);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const text = (value) => typeof value === "string" && value.trim() !== "";
const isDate = (value) => typeof value === "string" && DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

export function checkPlan(plan) {
  const problems = [];
  if (!plan || typeof plan !== "object" || Array.isArray(plan)) return ["plan must be a JSON object"];

  for (const key of Object.keys(plan)) if (!PLAN_FIELDS.has(key)) problems.push(`unknown field "${key}"`);
  for (const key of ["title", "outcome", "doneTest"]) if (!text(plan[key])) problems.push(`${key} must be a non-empty string`);
  for (const key of ["start", "deadline"]) if (!isDate(plan[key])) problems.push(`${key} must be a YYYY-MM-DD date`);
  if (isDate(plan.start) && isDate(plan.deadline) && plan.start > plan.deadline) problems.push("start is after deadline");
  if (!GOAL_STATUSES.has(plan.status)) problems.push("status must be active, done, or abandoned");
  if (!Array.isArray(plan.units) || plan.units.length === 0) {
    problems.push("units must be a non-empty array");
    return problems;
  }

  const seen = new Map();
  plan.units.forEach((unit, i) => {
    const at = `units[${i}]`;
    if (!unit || typeof unit !== "object" || Array.isArray(unit)) {
      problems.push(`${at} must be an object`);
      return;
    }
    const name = text(unit.slug) ? `${at} (${unit.slug})` : at;
    for (const key of Object.keys(unit)) if (!UNIT_FIELDS.has(key)) problems.push(`${name}: unknown field "${key}"`);
    if (!text(unit.slug) || !SLUG.test(unit.slug)) problems.push(`${name}: slug must be kebab-case`);
    else if (seen.has(unit.slug)) problems.push(`${name}: duplicate slug`);
    if (!text(unit.module) || !SLUG.test(unit.module)) problems.push(`${name}: module must be kebab-case`);
    for (const key of ["title", "objective"]) if (!text(unit[key])) problems.push(`${name}: ${key} must be a non-empty string`);
    if (!KINDS.has(unit.kind)) problems.push(`${name}: kind must be concept, lab, or test`);
    if (!UNIT_STATUSES.has(unit.status)) problems.push(`${name}: status must be planned, done, or skipped`);
    if (!Array.isArray(unit.sources) || !unit.sources.every(text)) problems.push(`${name}: sources must be an array of strings`);

    if (!isDate(unit.day)) problems.push(`${name}: day must be a YYYY-MM-DD date`);
    else {
      if (isDate(plan.start) && unit.day < plan.start) problems.push(`${name}: day ${unit.day} is before start`);
      if (isDate(plan.deadline) && unit.day > plan.deadline && unit.status === "planned") {
        problems.push(`${name}: day ${unit.day} is after the deadline`);
      }
    }

    const ancestors = new Set();
    if (!Array.isArray(unit.requires)) problems.push(`${name}: requires must be an array of slugs`);
    else {
      for (const req of unit.requires) {
        if (req === unit.slug) problems.push(`${name}: requires itself`);
        else if (!seen.has(req)) problems.push(`${name}: requires "${req}", which is not an earlier unit`);
        else {
          const prev = seen.get(req);
          ancestors.add(req);
          for (const a of prev.ancestors) ancestors.add(a);
          if (isDate(unit.day) && isDate(prev.day) && prev.day > unit.day && unit.status === "planned") {
            problems.push(`${name}: scheduled ${unit.day}, before required "${req}" on ${prev.day}`);
          }
        }
      }
    }

    if (unit.kind === "lab") {
      if (!Array.isArray(unit.concepts) || unit.concepts.length === 0) {
        problems.push(`${name}: lab must list at least one concept slug in concepts`);
      }
    } else if (unit.concepts !== undefined) {
      problems.push(`${name}: concepts is only valid on lab units`);
    }

    if (Array.isArray(unit.concepts)) {
      for (const c of unit.concepts) {
        if (!text(c)) problems.push(`${name}: concepts must contain non-empty strings`);
        else if (c === unit.slug) problems.push(`${name}: concepts cannot include itself`);
        else if (!seen.has(c)) problems.push(`${name}: concepts "${c}", which is not an earlier unit`);
        else {
          const target = seen.get(c);
          if (target.kind !== "concept") {
            problems.push(`${name}: concepts "${c}" is ${target.kind}, not a concept unit`);
          }
          if (isDate(unit.day) && isDate(target.day) && target.day > unit.day && unit.status === "planned") {
            problems.push(`${name}: scheduled ${unit.day}, before concept "${c}" on ${target.day}`);
          }
          if (Array.isArray(unit.requires) && !ancestors.has(c)) {
            problems.push(`${name}: concepts "${c}" must be in requires (directly or through an earlier unit)`);
          }
        }
      }
    }
    if (text(unit.slug) && !seen.has(unit.slug)) seen.set(unit.slug, { day: unit.day, kind: unit.kind, ancestors });
  });
  return problems;
}

const realpath = (file) => { try { return fs.realpathSync(file); } catch { return path.resolve(file); } };
const isMain = process.argv[1] && realpath(process.argv[1]) === realpath(fileURLToPath(import.meta.url));
if (isMain) {
  const file = process.argv[2];
  if (!file) {
    console.error("usage: node plan_check.mjs <plan.json>");
    process.exit(2);
  }
  let plan;
  try {
    plan = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    console.error(`${file}: ${err.message}`);
    process.exit(1);
  }
  const problems = checkPlan(plan);
  if (problems.length) {
    for (const p of problems) console.error(`${file}: ${p}`);
    process.exit(1);
  }
  const done = plan.units.filter((u) => u.status === "done").length;
  const planned = plan.units.filter((u) => u.status === "planned").length;
  const days = new Set(plan.units.filter((u) => u.status === "planned").map((u) => u.day)).size;
  console.log(`${file}: ok, ${done}/${plan.units.length} units done, ${planned} planned over ${days} days, deadline ${plan.deadline}`);
}
