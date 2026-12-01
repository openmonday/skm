import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, symlinkSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
const script = resolve('skills/dev/init-ir/scripts/ir_init.sh');
const run = cwd => spawnSync('bash', [script], { cwd, encoding: 'utf8' });
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
test('setup creates and preserves workspace, with idempotent local exclusion', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ir-'));
  try {
    git(dir, 'init', '-q');
    const exclude = join(dir, '.git/info/exclude');
    writeFileSync(exclude, 'existing');
    assert.equal(run(dir).status, 0);
    for (const name of ['terms.md', 'mods', 'issues', 'repos']) assert.ok(existsSync(join(dir, '.ir', name)), name);
    writeFileSync(join(dir, '.ir/terms.md'), 'custom');
    assert.equal(run(dir).status, 0);
    assert.equal(readFileSync(join(dir, '.ir/terms.md'), 'utf8'), 'custom');
    assert.equal(readFileSync(exclude, 'utf8'), 'existing\n/.ir\n');
    assert.equal(git(dir, 'status', '--short', '--untracked-files=all', '--', '.ir'), '');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('non-git, shared symlink and conflicting entries', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ir-'));
  try {
    const shared = join(dir, 'shared'); mkdirSync(shared);
    const project = join(dir, 'project'); mkdirSync(project);
    symlinkSync(shared, join(project, '.ir'));
    assert.equal(run(project).status, 0);
    assert.ok(existsSync(join(shared, 'mods')));
    rmSync(join(project, '.ir'));
    writeFileSync(join(project, '.ir'), 'keep');
    assert.notEqual(run(project).status, 0);
    assert.equal(readFileSync(join(project, '.ir'), 'utf8'), 'keep');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('tracked workspace files stop setup without modifying them or exclusion', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ir-'));
  try {
    git(dir, 'init', '-q');
    mkdirSync(join(dir, '.ir'));
    writeFileSync(join(dir, '.ir', 'note'), 'tracked');
    git(dir, 'add', '.ir/note');
    const exclude = join(dir, '.git/info/exclude');
    const before = readFileSync(exclude, 'utf8');
    assert.notEqual(run(dir).status, 0);
    assert.equal(readFileSync(exclude, 'utf8'), before);
    assert.equal(readFileSync(join(dir, '.ir/note'), 'utf8'), 'tracked');
    assert.equal(existsSync(join(dir, '.ir/terms.md')), false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
