import fs from 'node:fs/promises';
import path from 'node:path';

async function existingLink(name, destination) {
  try {
    if (!(await fs.lstat(destination)).isSymbolicLink()) {
      throw new Error(`Cannot install "${name}": ${destination} already exists and is not a symlink.`);
    }
    return await fs.readlink(destination);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function checkDestination(name, destination, expected) {
  if (await existingLink(name, destination) !== expected) {
    throw new Error(`Cannot install "${name}": ${destination} changed during installation.`);
  }
}

export function linkPointsTo(linkPath, linkTarget, sourcePath) {
  return path.resolve(path.dirname(linkPath), linkTarget) === path.resolve(sourcePath);
}

async function removeCreatedDirs(targetDir, firstCreated) {
  // mkdir reports the first directory it created. Never remove its parent.
  let dir = targetDir;
  while (dir === firstCreated || dir.startsWith(firstCreated + path.sep)) {
    try {
      await fs.rmdir(dir);
    } catch (error) {
      if (error.code === 'ENOTEMPTY' || error.code === 'ENOENT') return;
      throw error;
    }
    dir = path.dirname(dir);
  }
}

async function stageChanges(staging, changes, copy) {
  for (const { name, source } of changes) {
    const staged = path.join(staging, name);
    if (copy) {
      await fs.cp(source, staged, { recursive: true, dereference: true, force: false, errorOnExist: true });
    } else {
      await fs.symlink(source, staged, 'dir');
    }
  }
}

async function applyChanges(targetDir, changes, copy) {
  const created = await fs.mkdir(targetDir, { recursive: true });
  const undo = [];
  let staging;
  try {
    // Stage on the target filesystem so publishing only needs renames.
    staging = await fs.mkdtemp(path.join(targetDir, '.skm-'));
    const backups = path.join(staging, '.previous');
    if (changes.some(({ previous }) => previous !== null)) await fs.mkdir(backups);
    await stageChanges(staging, changes, copy);

    for (const { name, destination, previous } of changes) {
      await checkDestination(name, destination, previous);
      const staged = path.join(staging, name);
      const backup = path.join(backups, name);
      // Keep the link itself, including its exact relative or dangling target.
      if (previous !== null) await fs.rename(destination, backup);
      let installed = false;
      undo.push(async () => {
        if (installed) await fs.rename(destination, staged);
        if (previous !== null) {
          await checkDestination(name, destination, null);
          await fs.rename(backup, destination);
        }
      });
      await fs.rename(staged, destination);
      installed = true;
    }
  } catch (error) {
    const failures = [];
    for (const restore of undo.reverse()) {
      try {
        await restore();
      } catch (rollbackError) {
        failures.push(rollbackError.message);
      }
    }
    if (failures.length) {
      throw new Error(`${error.message}. Rollback failed: ${failures.join('; ')}. Backups kept in ${staging}.`);
    }
    if (staging) await fs.rm(staging, { recursive: true, force: true });
    if (created) await removeCreatedDirs(targetDir, created);
    throw error;
  }
  await fs.rm(staging, { recursive: true, force: true });
}

export async function installSkills(config, catalog, names, output = console.log, warn = console.warn, { copy = false } = {}) {
  const selected = resolveNames(catalog, names, warn);
  const changes = [];
  const messages = [];
  for (const name of selected) {
    const destination = path.join(config.targetDir, name);
    const source = catalog.skills.get(name);
    const previous = await existingLink(name, destination);
    if (!copy && previous !== null && linkPointsTo(destination, previous, source)) {
      messages.push(`already linked ${name}`);
      continue;
    }
    changes.push({ name, source, destination, previous });
    const action = copy ? 'copied' : previous === null ? 'linked' : 'updated';
    messages.push(`${action} ${name}`);
  }

  if (changes.length) await applyChanges(path.resolve(config.targetDir), changes, copy);
  for (const message of messages) output(message);
  return selected;
}

export function resolveNames(catalog, requests, warn = console.warn) {
  const selected = new Map();
  const warnings = [];
  const addSkill = (name, origin) => {
    if (!catalog.skills.has(name)) {
      throw new Error(`Skill "${name}" was not found in the local repository.`);
    }
    if (selected.has(name)) {
      warnings.push(
        `WARNING: "${name}" selected by both ${selected.get(name)} and ${origin}; installing once.`,
      );
    } else {
      selected.set(name, origin);
    }
  };
  const addGroup = (name) => {
    if (!name || !Object.hasOwn(catalog.groups, name)) {
      throw new Error(`Skill group "${name}" was not found in the local repository.`);
    }
    for (const member of catalog.groups[name]) addSkill(member, `@${name}`);
  };

  for (const request of requests) {
    if (request.startsWith('@')) addGroup(request.slice(1));
    else addSkill(request, `explicit "${request}"`);
  }
  for (const warning of warnings) warn(warning);
  return [...selected.keys()];
}
