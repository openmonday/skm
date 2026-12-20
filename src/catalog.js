import fs from 'node:fs/promises';
import path from 'node:path';

async function discoverSkills(root) {
  const skills = new Map();

  async function visit(directory, ancestors) {
    const realDirectory = await fs.realpath(directory);
    if (ancestors.has(realDirectory)) return;
    const nextAncestors = new Set([...ancestors, realDirectory]);
    const entries = await fs.readdir(directory, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));

    for (const entry of entries) {
      if (entry.name.startsWith('.') || (!entry.isDirectory() && !entry.isSymbolicLink())) continue;
      const candidate = path.join(directory, entry.name);
      let stat;
      try {
        stat = await fs.stat(candidate);
      } catch (error) {
        if (error.code === 'ENOENT') continue;
        throw error;
      }
      if (!stat.isDirectory()) continue;

      let hasSkill = false;
      try {
        hasSkill = (await fs.stat(path.join(candidate, 'SKILL.md'))).isFile();
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      if (hasSkill) {
        if (skills.has(entry.name)) {
          throw new Error(
            `Duplicate skill name "${entry.name}": ${skills.get(entry.name)} and ${candidate}.`,
          );
        }
        skills.set(entry.name, candidate);
      } else {
        await visit(candidate, nextAncestors);
      }
    }
  }

  await visit(root, new Set());
  return skills;
}

function inferGroups(skillsDir, skills) {
  const categories = new Map();
  for (const [name, sourcePath] of skills) {
    const parts = path.relative(skillsDir, sourcePath).split(path.sep);
    if (parts.length < 2) continue;
    const category = parts[0];
    if (!categories.has(category)) categories.set(category, []);
    categories.get(category).push(name);
  }
  return Object.fromEntries(
    [...categories]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([category, members]) => [category, members.sort()]),
  );
}

export async function readCatalog(config) {
  try {
    await fs.access(config.skillsDir);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(
        `Local skill repository not found: ${config.skillsDir}. Run "skm init" or set SKM_HOME.`,
      );
    }
    throw error;
  }
  const skills = await discoverSkills(config.skillsDir);
  const groups = inferGroups(config.skillsDir, skills);

  return { skills, groups };
}

export async function initRepository(config) {
  await fs.mkdir(config.skillsDir, { recursive: true });
}
