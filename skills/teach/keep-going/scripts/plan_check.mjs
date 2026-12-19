#!/usr/bin/env node
// Validate a courses/<topic>/plan.json file.
// Usage: node plan_check.mjs <plan.json>
// Exits 1 with one line per problem.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PLAN_FIELDS = new Set(["title", "outcome", "proof", "start", "deadline", "status", "nodes"]);
const NODE_FIELDS = new Set(["slug", "title", "objective", "kind", "around", "day", "box", "due", "requires", "sources", "status"]);
const GOAL_STATUSES = new Set(["active", "done", "abandoned"]);
const NODE_STATUSES = new Set(["planned", "active", "done", "skipped"]);
const KINDS = new Set(["landmark", "proof", "concept", "lab"]);
const SPINE_KINDS = new Set(["landmark", "proof"]);
const BRANCH_KINDS = new Set(["concept", "lab"]);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const text = (value) => typeof value === "string" && value.trim() !== "";
const isDate = (value) => typeof value === "string" && DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

function findCycles(nodes) {
  const bySlug = new Map(nodes.filter((n) => text(n?.slug)).map((n) => [n.slug, n]));
  const state = new Map();
  const stack = [];
  const cycles = [];
  const visit = (slug) => {
    const s = state.get(slug);
    if (s === 2) return;
    if (s === 1) {
      cycles.push([...stack.slice(stack.indexOf(slug)), slug]);
      return;
    }
    state.set(slug, 1);
    stack.push(slug);
    const node = bySlug.get(slug);
    if (Array.isArray(node?.requires)) {
      for (const req of node.requires) {
        if (bySlug.has(req) && req !== slug) visit(req);
      }
    }
    stack.pop();
    state.set(slug, 2);
  };
  for (const slug of bySlug.keys()) visit(slug);
  return cycles;
}

export function checkPlan(plan) {
  const problems = [];
  if (!plan || typeof plan !== "object" || Array.isArray(plan)) return ["plan must be a JSON object"];

  for (const key of Object.keys(plan)) if (!PLAN_FIELDS.has(key)) problems.push(`unknown field "${key}"`);
  for (const key of ["title", "outcome", "proof"]) if (!text(plan[key])) problems.push(`${key} must be a non-empty string`);
  if (!isDate(plan.start)) problems.push("start must be a YYYY-MM-DD date");
  if (plan.deadline !== undefined) {
    if (!isDate(plan.deadline)) problems.push("deadline must be a YYYY-MM-DD date");
    else if (isDate(plan.start) && plan.start > plan.deadline) problems.push("start is after deadline");
  }
  if (!GOAL_STATUSES.has(plan.status)) problems.push("status must be active, done, or abandoned");
  if (!Array.isArray(plan.nodes) || plan.nodes.length === 0) {
    problems.push("nodes must be a non-empty array");
    return problems;
  }

  const bySlug = new Map();
  plan.nodes.forEach((node, i) => {
    const at = `nodes[${i}]`;
    if (!node || typeof node !== "object" || Array.isArray(node)) {
      problems.push(`${at} must be an object`);
      return;
    }
    const name = text(node.slug) ? `${at} (${node.slug})` : at;
    for (const key of Object.keys(node)) if (!NODE_FIELDS.has(key)) problems.push(`${name}: unknown field "${key}"`);
    if (!text(node.slug) || !SLUG.test(node.slug)) problems.push(`${name}: slug must be kebab-case`);
    else if (bySlug.has(node.slug)) problems.push(`${name}: duplicate slug`);
    else bySlug.set(node.slug, node);

    for (const key of ["title", "objective"]) if (!text(node[key])) problems.push(`${name}: ${key} must be a non-empty string`);
    if (!KINDS.has(node.kind)) problems.push(`${name}: kind must be landmark, proof, concept, or lab`);
    if (!NODE_STATUSES.has(node.status)) problems.push(`${name}: status must be planned, active, done, or skipped`);
    if (!Array.isArray(node.sources) || !node.sources.every(text)) problems.push(`${name}: sources must be an array of strings`);

    if (node.day !== undefined) {
      if (!isDate(node.day)) problems.push(`${name}: day must be a YYYY-MM-DD date`);
      else {
        if (isDate(plan.start) && node.day < plan.start) problems.push(`${name}: day ${node.day} is before start`);
        if (isDate(plan.deadline) && node.day > plan.deadline && (node.status === "planned" || node.status === "active")) {
          problems.push(`${name}: day ${node.day} is after the deadline`);
        }
      }
    }
    if (node.box !== undefined) {
      if (node.kind !== "landmark" || node.status !== "done") problems.push(`${name}: box is only valid on done landmarks`);
      else if (!Number.isInteger(node.box) || node.box < 1 || node.box > 5) problems.push(`${name}: box must be an integer from 1 to 5`);
    }
    if (node.due !== undefined) {
      if (node.kind !== "landmark" || node.status !== "done") problems.push(`${name}: due is only valid on done landmarks`);
      else if (!isDate(node.due)) problems.push(`${name}: due must be a YYYY-MM-DD date`);
    }
    if (!Array.isArray(node.requires)) problems.push(`${name}: requires must be an array of slugs`);
  });

  if (!plan.nodes.some((n) => n && n.kind === "landmark")) {
    problems.push("nodes must include at least one landmark");
  }

  plan.nodes.forEach((node, i) => {
    if (!node || typeof node !== "object" || Array.isArray(node)) return;
    const name = text(node.slug) ? `nodes[${i}] (${node.slug})` : `nodes[${i}]`;

    if (SPINE_KINDS.has(node.kind)) {
      if (node.around !== undefined) problems.push(`${name}: around is only valid on concept or lab branches`);
    } else if (BRANCH_KINDS.has(node.kind)) {
      if (!text(node.around)) {
        problems.push(`${name}: ${node.kind} must set around to a landmark slug`);
      } else if (node.around === node.slug) {
        problems.push(`${name}: around cannot point to itself`);
      } else {
        const target = bySlug.get(node.around);
        if (!target) problems.push(`${name}: around "${node.around}", which is not in this plan`);
        else if (target.kind !== "landmark") problems.push(`${name}: around "${node.around}" is ${target.kind}, not a landmark`);
      }
    }

    if (Array.isArray(node.requires)) {
      for (const req of node.requires) {
        if (!text(req)) problems.push(`${name}: requires must contain non-empty strings`);
        else if (req === node.slug) problems.push(`${name}: requires itself`);
        else {
          const prev = bySlug.get(req);
          if (!prev) problems.push(`${name}: requires "${req}", which is not in this plan`);
          else if (
            isDate(node.day) && isDate(prev.day) && prev.day > node.day
            && (node.status === "planned" || node.status === "active")
          ) {
            problems.push(`${name}: scheduled ${node.day}, before required "${req}" on ${prev.day}`);
          }
        }
      }
    }
  });

  for (const cycle of findCycles(plan.nodes)) {
    problems.push(`dependency cycle: ${cycle.join(" -> ")}`);
  }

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
  const spine = plan.nodes.filter((n) => SPINE_KINDS.has(n.kind));
  const doneSpine = spine.filter((n) => n.status === "done").length;
  const branches = plan.nodes.filter((n) => BRANCH_KINDS.has(n.kind));
  const deadlinePart = plan.deadline ? `, deadline ${plan.deadline}` : "";
  console.log(`${file}: ok, ${doneSpine}/${spine.length} critical nodes done, ${branches.length} branches${deadlinePart}`);
}
