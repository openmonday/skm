#!/usr/bin/env node
// Print the learner/agent dialogue of one day's pi sessions for a working directory.
// Usage: node transcript.mjs [--date YYYY-MM-DD] [--cwd DIR] [--sessions DIR] [--json]
// Sessions are read from <agent-dir>/sessions/--<cwd with / and : as ->--/*.jsonl, where
// <agent-dir> is $PI_CODING_AGENT_DIR or ~/.pi/agent. Each session follows its active
// branch; messages removed by a context edit, thinking, tool calls, and tool results are
// left out, and messages a fork or clone copied from an earlier session appear once.
// Skill prompts are reduced to "[skill <name>]" plus the text typed after them.
// Messages are kept when their local date is the given date (default today).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pad = (n) => String(n).padStart(2, "0");
export const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function sessionDir(cwd, agentDir = process.env.PI_CODING_AGENT_DIR || path.join(os.homedir(), ".pi", "agent")) {
  const resolved = path.resolve(cwd);
  const safe = `--${resolved.replace(/^[/\\]/, "").replace(/[/\\:]/g, "-")}--`;
  return path.join(agentDir.replace(/^~(?=$|[/\\])/, os.homedir()), "sessions", safe);
}

function parseEntries(text) {
  const entries = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      entries.push(JSON.parse(line));
    } catch {
      // A partially written last line is skipped.
    }
  }
  return entries;
}

function activePath(entries) {
  const byId = new Map(entries.filter((e) => e.type !== "session" && e.id).map((e) => [e.id, e]));
  let current = [...byId.values()].at(-1);
  const chain = [];
  const seen = new Set();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.push(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return chain.reverse();
}

function userText(content) {
  if (typeof content === "string") return content;
  return content.map((block) => {
    if (block.type === "image") return "[image]";
    if (block.type !== "text") return "";
    return block.text.replace(/<skill name="([^"]+)"[^>]*>[\s\S]*?<\/skill>\s*/g, (_, name) => `[skill ${name}]\n`);
  }).join("\n").trim();
}

function assistantText(content) {
  if (typeof content === "string") return content.trim();
  return content.filter((block) => block.type === "text").map((block) => block.text).join("\n").trim();
}

export function readSession(file, date) {
  const entries = parseEntries(fs.readFileSync(file, "utf8"));
  const header = entries.find((e) => e.type === "session");
  const removed = new Set(entries.filter((e) => e.type === "context_edit" && e.replacement === null).map((e) => e.targetId));
  const messages = [];
  for (const entry of activePath(entries)) {
    if (entry.type !== "message" || removed.has(entry.id)) continue;
    const { role, content } = entry.message ?? {};
    if (role !== "user" && role !== "assistant") continue;
    const when = new Date(entry.timestamp);
    if (Number.isNaN(when.getTime()) || localDate(when) !== date) continue;
    const text = role === "user" ? userText(content ?? []) : assistantText(content ?? []);
    if (!text) continue;
    messages.push({ key: `${entry.timestamp}\u0000${role}\u0000${text}`, time: localTime(when), role: role === "user" ? "learner" : "agent", text });
  }
  return { file, id: header?.id ?? path.basename(file, ".jsonl"), messages };
}

export function transcript(dir, date) {
  if (!fs.existsSync(dir)) return [];
  const seen = new Set();
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith(".jsonl"))
    .sort()
    .map((name) => readSession(path.join(dir, name), date))
    .map((session) => {
      // A forked or cloned session repeats its parent's messages; keep only the first copy.
      const messages = session.messages.filter((m) => !seen.has(m.key)).map(({ key, ...m }) => m);
      for (const m of session.messages) seen.add(m.key);
      return { ...session, messages };
    })
    .filter((session) => session.messages.length > 0)
    .sort((a, b) => (a.messages[0].time < b.messages[0].time ? -1 : a.messages[0].time > b.messages[0].time ? 1 : 0));
}

function format(sessions, date, dir) {
  if (!sessions.length) return `No study messages on ${date} in ${dir}`;
  const lines = [`# Sessions on ${date}`, ""];
  for (const session of sessions) {
    lines.push(`## ${session.messages[0].time} session ${session.id}`, "");
    for (const m of session.messages) lines.push(`[${m.time}] ${m.role}:`, m.text, "");
  }
  return lines.join("\n");
}

const realpath = (file) => { try { return fs.realpathSync(file); } catch { return path.resolve(file); } };
const isMain = process.argv[1] && realpath(process.argv[1]) === realpath(fileURLToPath(import.meta.url));
if (isMain) {
  const args = process.argv.slice(2);
  const valueOf = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const date = valueOf("--date") ?? localDate();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || args.some((a) => a.startsWith("--") && !["--date", "--cwd", "--sessions", "--json"].includes(a))) {
    console.error("usage: node transcript.mjs [--date YYYY-MM-DD] [--cwd DIR] [--sessions DIR] [--json]");
    process.exit(2);
  }
  const dir = valueOf("--sessions") ?? sessionDir(valueOf("--cwd") ?? process.cwd());
  const sessions = transcript(dir, date);
  console.log(args.includes("--json") ? JSON.stringify({ date, dir, sessions }, null, 2) : format(sessions, date, dir));
}
