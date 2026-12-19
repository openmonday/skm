#!/usr/bin/env node
// Add a diverging branch (concept/lab around a landmark) or new landmark to plan.json.
// Usage: node node_add.mjs <course-dir> --slug <slug> --title <title> --objective <obj> --kind <concept|lab|landmark> [--around <landmark>] [--requires <a,b>] [--sources <s1,s2>] [--status <planned|active|done>] [--date YYYY-MM-DD]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = new Set(["concept", "lab", "landmark"]);
const STATUSES = new Set(["planned", "active", "done"]);

function localDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function fail(message) {
  console.error(`node_add.mjs: ${message}`);
  process.exit(1);
}

function hasCycle(nodes) {
  const bySlug = new Map(nodes.map((n) => [n.slug, n]));
  const state = new Map();
  const visit = (slug) => {
    const s = state.get(slug);
    if (s === 1) return true;
    if (s === 2) return false;
    state.set(slug, 1);
    for (const req of bySlug.get(slug)?.requires ?? []) {
      if (bySlug.has(req) && visit(req)) return true;
    }
    state.set(slug, 2);
    return false;
  };
  return nodes.some((n) => visit(n.slug));
}

function parseArgs(argv) {
  const opts = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const val = argv[i + 1];
      if (val === undefined || val.startsWith("--")) fail(`missing value for --${key}`);
      opts[key] = val;
      i++;
    } else positional.push(arg);
  }
  return { courseDir: positional[0], opts };
}

const realpath = (file) => { try { return fs.realpathSync(file); } catch { return path.resolve(file); } };
const isMain = process.argv[1] && realpath(process.argv[1]) === realpath(fileURLToPath(import.meta.url));
if (isMain) {
  const { courseDir, opts } = parseArgs(process.argv.slice(2));
  const { slug, title, objective, kind = "concept", around, requires = "", sources = "", status, date } = opts;
  const resolvedStatus = status ?? (kind === "landmark" ? "planned" : "active");
  const day = date ?? localDate();

  if (!courseDir || !slug || !title || !objective) {
    console.error("usage: node node_add.mjs <course-dir> --slug <slug> --title <title> --objective <obj> [--kind concept|lab|landmark] [--around <landmark>] [--requires a,b] [--sources s1,s2] [--status planned|active|done] [--date YYYY-MM-DD]");
    process.exit(2);
  }
  if (!SLUG.test(slug)) fail(`slug "${slug}" must be kebab-case`);
  if (!KINDS.has(kind)) fail(`kind "${kind}" must be concept, lab, or landmark`);
  if (!STATUSES.has(resolvedStatus)) fail(`status "${resolvedStatus}" must be planned, active, or done`);
  if (!DATE.test(day)) fail(`invalid date "${day}"`);

  const planFile = path.join(courseDir, "plan.json");
  let plan;
  try {
    plan = JSON.parse(fs.readFileSync(planFile, "utf8"));
  } catch (err) {
    fail(err.message);
  }
  plan.nodes ??= [];
  if (plan.nodes.some((n) => n.slug === slug)) fail(`duplicate slug "${slug}" in ${planFile}`);

  if (kind === "landmark") {
    if (around !== undefined) fail("landmark nodes cannot specify --around");
  } else {
    if (!around) fail(`${kind} branch requires --around <landmark-slug>`);
    const anchor = plan.nodes.find((n) => n.slug === around);
    if (!anchor) fail(`landmark "${around}" not found in ${planFile}`);
    if (anchor.kind !== "landmark") fail(`"${around}" is ${anchor.kind}, not a landmark`);
  }

  const reqList = requires ? requires.split(",").map((s) => s.trim()).filter(Boolean) : [];
  for (const r of reqList) {
    if (r === slug) fail("node cannot require itself");
    if (!plan.nodes.some((n) => n.slug === r)) fail(`requires "${r}" not found in ${planFile}`);
  }
  const sourceList = sources ? sources.split(",").map((s) => s.trim()).filter(Boolean) : [];

  const node = {
    slug,
    title: title.trim(),
    objective: objective.trim(),
    kind,
    ...(around ? { around } : {}),
    ...(resolvedStatus === "done" ? { day } : {}),
    requires: reqList,
    sources: sourceList,
    status: resolvedStatus,
  };

  let insertAt = plan.nodes.length;
  if (around) {
    for (let i = 0; i < plan.nodes.length; i++) {
      if (plan.nodes[i].slug === around || plan.nodes[i].around === around) insertAt = i + 1;
    }
  } else {
    const proofIdx = plan.nodes.findIndex((n) => n.kind === "proof");
    if (proofIdx >= 0) insertAt = proofIdx;
  }

  plan.nodes.splice(insertAt, 0, node);
  if (hasCycle(plan.nodes)) fail("adding this node creates a dependency cycle");
  if (resolvedStatus !== "done" && plan.status === "done") plan.status = "active";

  fs.writeFileSync(planFile, `${JSON.stringify(plan, null, 2)}\n`);
  console.log(`added ${kind} ${slug}${around ? ` around ${around}` : ""} (${resolvedStatus})`);
}
