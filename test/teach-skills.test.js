import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

const teach = resolve('skills/teach');
const cli = resolve('src/cli.js');
const skills = readdirSync(teach, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && existsSync(join(teach, entry.name, 'SKILL.md')))
  .map(entry => entry.name);
const script = (skill, name) => join(teach, skill, 'scripts', name);
const node = (file, ...args) => spawnSync(process.execPath, [file, ...args], { encoding: 'utf8' });

function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}

function temp(t, prefix) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function landmark(slug, extra = {}) {
  return { slug, title: slug, objective: `command ${slug}`, kind: 'landmark', requires: [], sources: [], status: 'planned', ...extra };
}

function branch(slug, around, extra = {}) {
  return { slug, title: slug, objective: `explore ${slug}`, kind: 'concept', around, requires: [], sources: [], status: 'planned', ...extra };
}

function goal(t, nodes, extra = {}) {
  const dir = join(temp(t, 'workspace-'), 'courses', 'topic');
  mkdirSync(dir, { recursive: true });
  const plan = { title: 'T', outcome: 'o', proof: 'd', start: '2025-12-01', status: 'active', nodes, ...extra };
  writeFileSync(join(dir, 'plan.json'), JSON.stringify(plan));
  return dir;
}

const read = (dir, name) => JSON.parse(readFileSync(join(dir, name), 'utf8'));

test('each teach skill copied alone has self-contained Markdown links', t => {
  const root = temp(t, 'teach-skills-');
  for (const skill of skills) {
    const project = join(root, skill);
    mkdirSync(project);
    const env = { ...process.env };
    delete env.SKM_HOME;
    delete env.SKM_TARGET_DIR;
    execFileSync(process.execPath, [cli, 'add', skill, '--copy'], { cwd: project, env });
    const copied = join(project, '.agents/skills', skill);
    for (const file of files(copied).filter(path => path.endsWith('.md'))) {
      for (const match of readFileSync(file, 'utf8').matchAll(/\]\(([^)]+)\)/g)) {
        const link = match[1].split('#')[0];
        if (!link || /^[a-z][a-z\d+.-]*:/i.test(link)) continue;
        assert.ok(!isAbsolute(link), `${file}: absolute link ${link}`);
        const target = resolve(dirname(file), decodeURIComponent(link));
        const within = relative(copied, target);
        assert.ok(within !== '..' && !within.startsWith(`..${sep}`) && !isAbsolute(within), `${file}: link escapes skill: ${link}`);
        assert.ok(existsSync(target), `${file}: missing ${link}`);
      }
    }
  }
});

test('teach skills never name another skill', () => {
  const names = readdirSync(resolve('skills'), { recursive: true })
    .filter(path => path.endsWith(`${sep}SKILL.md`))
    .map(path => dirname(path).split(sep).at(-1));
  for (const skill of skills) {
    for (const file of files(join(teach, skill)).filter(path => path.endsWith('.md'))) {
      const text = readFileSync(file, 'utf8');
      for (const other of names.filter(name => name !== skill)) {
        const reference = new RegExp(`(^|\\s)/${other}\\b|\`${other}\` skill|the ${other} skill`, 'm');
        assert.ok(!reference.test(text), `${file} names ${other}`);
      }
    }
  }
});

test('teach skills are user-invoked and written in English', () => {
  for (const skill of skills) {
    assert.match(readFileSync(join(teach, skill, 'SKILL.md'), 'utf8'), /^disable-model-invocation: true$/m, `${skill} is model-invoked`);
    for (const file of files(join(teach, skill)).filter(path => /\.(md|mjs|yaml)$/.test(path))) {
      assert.ok(!/[\u3000-\u9fff\uff00-\uffef]/.test(readFileSync(file, 'utf8')), `${file} contains CJK text`);
    }
  }
});

test('copies shared by several teach skills stay identical', () => {
  const copies = new Map();
  for (const skill of skills) {
    for (const folder of ['scripts', 'references']) {
      const directory = join(teach, skill, folder);
      if (!existsSync(directory)) continue;
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const name = entry.name;
        const key = `${folder}/${name}`;
        const text = readFileSync(join(directory, name), 'utf8');
        if (copies.has(key)) assert.equal(text, copies.get(key).text, `${skill}/${key} differs from ${copies.get(key).skill}`);
        else copies.set(key, { skill, text });
      }
    }
  }
});

test('plan_check.mjs accepts critical path + branch plans and reports schema problems', t => {
  const openEnded = goal(t, [
    landmark('l1'),
    branch('b1', 'l1', { status: 'done', day: '2025-12-01' }),
    branch('b2', 'l1', { kind: 'lab', requires: ['b1'] }),
    landmark('l2', { requires: ['l1'] }),
    { slug: 'final-proof', title: 'Final proof', objective: 'Pass', kind: 'proof', requires: ['l2'], sources: [], status: 'planned' },
  ]);
  assert.equal(node(script('roadmap', 'plan_check.mjs'), join(openEnded, 'plan.json')).status, 0);

  const dated = goal(t, [
    landmark('l1', { day: '2025-12-01' }),
    landmark('l2', { requires: ['l1'], day: '2025-12-03' }),
  ], { deadline: '2025-12-05' });
  assert.equal(node(script('roadmap', 'plan_check.mjs'), join(dated, 'plan.json')).status, 0);

  const bad = goal(t, [
    landmark('a', { requires: ['missing'], day: '2025-12-02' }),
    landmark('b', { requires: ['c'], day: '2025-12-01', extra: 1 }),
    landmark('c', { requires: ['b'], around: 'a' }),
    { slug: 'd', title: 'd', objective: 'd', kind: 'concept', requires: [], sources: [], status: 'planned' },
    branch('e', 'd', { day: '2025-12-10' }),
    branch('f', 'ghost', { minutes: 30 }),
  ], { deadline: '2025-12-05', dailyMinutes: 100 });
  const result = node(script('roadmap', 'plan_check.mjs'), join(bad, 'plan.json'));
  assert.equal(result.status, 1);
  for (const problem of [
    'requires "missing", which is not in this plan',
    'unknown field "extra"',
    'unknown field "dailyMinutes"',
    'around is only valid on concept or lab branches',
    'concept must set around to a landmark slug',
    'around "d" is concept, not a landmark',
    'after the deadline',
    'around "ghost", which is not in this plan',
    'unknown field "minutes"',
    'dependency cycle: b -> c -> b',
  ]) {
    assert.ok(result.stderr.includes(problem), problem);
  }
});

test('plan_focus.mjs promotes ready landmarks, lists branches, and detects deadline/completion', t => {
  const dir = goal(t, [
    landmark('l1'),
    branch('b1', 'l1', { status: 'done', day: '2025-12-01' }),
    landmark('l2', { requires: ['l1'] }),
    { slug: 'final-proof', title: 'Final proof', objective: 'Pass', kind: 'proof', requires: ['l2'], sources: [], status: 'planned' },
  ]);

  const first = JSON.parse(node(script('keep-going', 'plan_focus.mjs'), dir, '--date', '2025-12-01', '--json', '--write').stdout);
  assert.equal(first.promoted, 'l1');
  assert.equal(first.focus.slug, 'l1');
  assert.deepEqual(first.branches.map(b => b.slug), ['b1']);
  assert.equal(first.status, 'on track');
  assert.equal(read(dir, 'plan.json').nodes[0].status, 'active');

  const blocked = goal(t, [landmark('l1', { requires: ['missing'] })]);
  assert.equal(node(script('keep-going', 'plan_focus.mjs'), blocked, '--date', '2025-12-01').status, 1);

  const dated = goal(t, [landmark('l1')], { deadline: '2025-12-03' });
  const late = JSON.parse(node(script('keep-going', 'plan_focus.mjs'), dated, '--date', '2025-12-05', '--json').stdout);
  assert.equal(late.status, 'deadline passed');

  const done = goal(t, [landmark('l1', { status: 'done', day: '2025-12-01' })]);
  const complete = JSON.parse(node(script('keep-going', 'plan_focus.mjs'), done, '--date', '2025-12-02', '--json', '--write').stdout);
  assert.equal(complete.status, 'course complete');
  assert.equal(read(done, 'plan.json').status, 'done');
});

test('plan_done.mjs marks nodes done and closes completed courses', t => {
  const dir = goal(t, [
    landmark('l1', { status: 'active' }),
    branch('b1', 'l1', { status: 'active' }),
    landmark('l2', { requires: ['l1'] }),
    { slug: 'final-proof', title: 'Final proof', objective: 'Pass', kind: 'proof', requires: ['l2'], sources: [], status: 'planned' },
  ]);

  assert.equal(node(script('keep-going', 'plan_done.mjs'), dir, 'missing').status, 1);
  assert.equal(node(script('keep-going', 'plan_done.mjs'), dir, 'b1', '--date', '2025-12-01').status, 0);
  assert.equal(node(script('keep-going', 'plan_done.mjs'), dir, 'l1', '--date', '2025-12-01').status, 0);
  assert.equal(read(dir, 'plan.json').status, 'active');

  for (const s of ['l2', 'final-proof']) {
    assert.equal(node(script('keep-going', 'plan_done.mjs'), dir, s, '--date', '2025-12-03').status, 0);
  }
  assert.equal(read(dir, 'plan.json').status, 'done');
});

test('review_record.mjs updates landmark box and due directly in plan.json', t => {
  const dir = goal(t, [
    landmark('a', { status: 'done', day: '2025-12-01' }),
    branch('br', 'a', { status: 'done', day: '2025-12-01' }),
    landmark('b', { requires: ['a'] }),
  ]);
  const record = (slug, result, date) => node(script('quiz-me', 'review_record.mjs'), dir, slug, result, '--date', date);
  assert.equal(record('a', 'pass', '2025-12-02').status, 0);
  assert.equal(record('a', 'pass', '2025-12-04').status, 0);
  assert.equal(existsSync(join(dir, 'reviews.json')), false, 'no reviews.json file should be created');
  const first = read(dir, 'plan.json').nodes.find(n => n.slug === 'a');
  assert.equal(first.box, 3);
  assert.equal(first.due, '2025-12-08');
  assert.equal(node(script('roadmap', 'plan_check.mjs'), join(dir, 'plan.json')).status, 0);

  assert.equal(record('a', 'fail', '2025-12-08').status, 0);
  assert.equal(read(dir, 'plan.json').nodes.find(n => n.slug === 'a').due, '2025-12-09');
  assert.equal(record('br', 'pass', '2025-12-02').status, 1, 'branches are not scheduled for review');
  assert.equal(record('b', 'pass', '2025-12-02').status, 1, 'unfinished landmarks are rejected');
});

test('due lists finished landmarks by completion/due date, excluding branches and proof nodes', t => {
  const one = goal(t, [landmark('a', { status: 'done', day: '2025-12-01', box: 2, due: '2025-12-03' })]);
  const two = goal(t, [
    landmark('l1', { status: 'done', day: '2025-12-01', box: 3, due: '2025-12-10' }),
    landmark('b', { status: 'done', day: '2025-12-01', box: 1, due: '2025-12-02' }),
    branch('c', 'l1', { status: 'done', day: '2025-12-01' }),
  ]);
  const three = goal(t, [
    landmark('d', { status: 'done', day: '2025-12-03' }),
    landmark('e', { status: 'done', day: '2025-12-04' }),
    landmark('p'),
    { slug: 't', title: 't', objective: 't', kind: 'proof', requires: [], sources: [], status: 'done', day: '2025-12-03' },
  ]);
  const note = join(dirname(dirname(two)), 'notes', 'topic', 'b.md');
  mkdirSync(dirname(note), { recursive: true });
  writeFileSync(note, 'note');
  const due = (...args) => JSON.parse(node(script('quiz-me', 'review_due.mjs'), one, two, three, '--date', '2025-12-04', '--json', ...args).stdout);
  const all = due();
  assert.equal(all.dueCount, 3);
  assert.deepEqual(all.items.map(i => [i.node, i.state]), [['b', 'due'], ['a', 'due'], ['d', 'due'], ['e', 'early'], ['l1', 'early']]);
  assert.equal(all.items[0].overdueDays, 2);
  assert.equal(all.items[2].box, 1);
  assert.equal(all.items[2].due, '2025-12-04');
  assert.equal(all.items[0].note, note);
  assert.equal(all.items[0].noteExists, true);
  assert.equal(all.items[1].noteExists, false);
  assert.deepEqual(due('--limit', '1').items.map(i => i.node), ['b']);
});

test('review_due --workspace includes standalone archived notes without creating reviews.json', t => {
  const ws = temp(t, 'workspace-notes-');
  const courseDir = join(ws, 'courses', 'cs');
  mkdirSync(courseDir, { recursive: true });
  writeFileSync(join(courseDir, 'plan.json'), JSON.stringify({
    title: 'CS', outcome: 'o', proof: 'd', start: '2025-12-01', status: 'active',
    nodes: [landmark('u1', { status: 'done', day: '2025-12-01' }), landmark('u2', { requires: ['u1'] })],
  }));
  mkdirSync(join(ws, 'notes', 'http'), { recursive: true });
  mkdirSync(join(ws, 'labs', 'http', 'cors'), { recursive: true });
  writeFileSync(join(ws, 'notes', 'http', 'cors.md'), '# CORS\n');
  writeFileSync(join(ws, 'labs', 'http', 'cors', 'README.md'), '# ignore lab readme\n');
  mkdirSync(join(ws, 'notes', 'logs'), { recursive: true });
  writeFileSync(join(ws, 'notes', 'logs', '2025-12-01.md'), '# ignore log\n');

  const out = JSON.parse(node(script('quiz-me', 'review_due.mjs'), '--workspace', ws, '--date', '2099-01-01', '--json').stdout);
  assert.deepEqual(out.items.map(i => [i.node, i.state]), [['u1', 'due'], ['cors', 'note']]);
  assert.equal(out.items.find(i => i.node === 'cors').noteExists, true);
  assert.equal(existsSync(join(ws, 'courses', 'http', 'reviews.json')), false);
});

test('transcript prints one day of dialogue from the active branches of pi sessions', t => {
  const agentDir = temp(t, 'agent-');
  const cwd = '/work/study';
  const sessions = join(agentDir, 'sessions', '--work-study--');
  mkdirSync(sessions, { recursive: true });
  const at = (hh, mm, day = 2) => new Date(2025, 11, day, hh, mm).toISOString();
  const msg = (id, parentId, timestamp, role, content) => ({ type: 'message', id, parentId, timestamp, message: { role, content } });
  const lines = (entries) => entries.map(e => JSON.stringify(e)).join('\n') + '\n';
  const first = [
    { type: 'session', id: 's1', timestamp: at(9, 0), cwd },
    msg('u0', null, at(9, 0, 1), 'user', [{ type: 'text', text: 'yesterday' }]),
    msg('u1', 'u0', at(9, 1), 'user', [{ type: 'text', text: '<skill name="keep-going" location="x">\nlong prompt\n</skill>\n\ncontinue the plan' }]),
    msg('a1', 'u1', at(9, 2), 'assistant', [{ type: 'thinking', thinking: 'hidden' }, { type: 'toolCall', name: 'read' }]),
    msg('r1', 'a1', at(9, 2), 'toolResult', [{ type: 'text', text: 'file body' }]),
    msg('a2', 'r1', at(9, 3), 'assistant', [{ type: 'text', text: 'What is 2+2?' }]),
    msg('u2', 'a2', at(9, 4), 'user', [{ type: 'text', text: 'abandoned branch' }]),
    msg('u3', 'a2', at(9, 5), 'user', [{ type: 'text', text: '5' }]),
    msg('a3', 'u3', at(9, 6), 'assistant', []),
    { type: 'context_edit', id: 'e1', parentId: 'a3', timestamp: at(9, 6), targetId: 'a3', replacement: null },
    msg('a4', 'e1', at(9, 7), 'assistant', [{ type: 'text', text: 'Wrong: 4.' }]),
  ];
  writeFileSync(join(sessions, '2025-12-02T01-00-00-000Z_s1.jsonl'), lines(first));
  const fork = [{ type: 'session', id: 's2', timestamp: at(10, 0), cwd }, ...first.slice(1), msg('u4', 'a4', at(10, 1), 'user', [{ type: 'text', text: 'again' }])];
  writeFileSync(join(sessions, '2025-12-02T02-00-00-000Z_s2.jsonl'), lines(fork));

  const run = (...args) => spawnSync(process.execPath, [script('recap', 'transcript.mjs'), '--cwd', cwd, ...args], { encoding: 'utf8', env: { ...process.env, PI_CODING_AGENT_DIR: agentDir } });
  const result = JSON.parse(run('--date', '2025-12-02', '--json').stdout);
  assert.equal(result.dir, sessions);
  assert.deepEqual(result.sessions.map(s => s.id), ['s1', 's2']);
  assert.deepEqual(result.sessions[0].messages.map(m => [m.role, m.text]), [
    ['learner', '[skill keep-going]\ncontinue the plan'],
    ['agent', 'What is 2+2?'],
    ['learner', '5'],
    ['agent', 'Wrong: 4.'],
  ]);
  assert.deepEqual(result.sessions[1].messages.map(m => m.text), ['again']);
  assert.match(run('--date', '2025-12-03').stdout, /No study messages/);
});

test('teach skill CLI scripts execute when invoked through project-local symlinks', t => {
  const ws = temp(t, 'symlink-scripts-');
  const env = { ...process.env };
  delete env.SKM_HOME;
  delete env.SKM_TARGET_DIR;
  execFileSync(process.execPath, [cli, 'add', 'roadmap', 'keep-going', 'quiz-me', 'recap'], { cwd: ws, env });

  const courseDir = join(ws, 'courses', 'topic');
  mkdirSync(courseDir, { recursive: true });
  writeFileSync(join(courseDir, 'plan.json'), JSON.stringify({
    title: 'T', outcome: 'o', proof: 'd', start: '2025-12-01', status: 'active',
    nodes: [landmark('a')],
  }));

  const linked = (skill, name) => join(ws, '.agents/skills', skill, 'scripts', name);
  const check = node(linked('roadmap', 'plan_check.mjs'), join(courseDir, 'plan.json'));
  assert.equal(check.status, 0);
  assert.match(check.stdout, /ok, 0\/1 critical nodes done/);

  const focusOut = node(linked('keep-going', 'plan_focus.mjs'), courseDir, '--date', '2025-12-01', '--json', '--write');
  assert.equal(focusOut.status, 0);
  assert.equal(JSON.parse(focusOut.stdout).focus.slug, 'a');

  const withBranch = read(courseDir, 'plan.json');
  withBranch.nodes.push(branch('b1', 'a', { status: 'active' }));
  writeFileSync(join(courseDir, 'plan.json'), JSON.stringify(withBranch));
  assert.equal(node(linked('keep-going', 'plan_check.mjs'), join(courseDir, 'plan.json')).status, 0);
  assert.equal(node(linked('keep-going', 'plan_done.mjs'), courseDir, 'b1', '--date', '2025-12-01').status, 0);
  assert.equal(node(linked('keep-going', 'plan_done.mjs'), courseDir, 'a', '--date', '2025-12-01').status, 0);
  assert.equal(node(linked('quiz-me', 'review_record.mjs'), courseDir, 'a', 'pass', '--date', '2025-12-01').status, 0);

  const due = node(linked('quiz-me', 'review_due.mjs'), courseDir, '--date', '2025-12-02', '--json');
  assert.equal(due.status, 0);
  assert.equal(JSON.parse(due.stdout).items.length, 1);

  const sessions = join(ws, 'agent', 'sessions', '--empty--');
  mkdirSync(sessions, { recursive: true });
  const tr = node(linked('recap', 'transcript.mjs'), '--sessions', sessions, '--date', '2025-12-02');
  assert.equal(tr.status, 0);
  assert.match(tr.stdout, /No study messages/);
});

test('render init is zero-copy, supports unified paper + dark mode, and ships valid CC0 SFX', t => {
  const dir = temp(t, 'render-init-');
  const proj = join(dir, 'demo-project');

  const initRes = node(
    script('render', 'render.mjs'),
    'init', proj,
    '--title', 'Hash Table Lookup',
    '--aspect', '9:16',
    '--fps', '60',
    '--chapters', '3'
  );
  assert.equal(initRes.status, 0, initRes.stderr || initRes.stdout);
  const info = JSON.parse(initRes.stdout);
  assert.equal(info.copiedAssets, 0);
  assert.equal(info.dark, false);
  assert.deepEqual(info.chapters, ['c01', 'c02', 'c03']);
  assert.equal(existsSync(join(proj, 'assets')), false, 'init must not copy fonts/vendor/rig into project');
  assert.ok(existsSync(join(proj, 'video.json')));
  assert.ok(existsSync(join(proj, 'cover.html')));
  assert.ok(existsSync(join(proj, 'chapters', 'c03.html')));

  const spec = read(proj, 'video.json');
  assert.equal(spec.dark, false);
  assert.equal(spec.aspect, '9:16');
  assert.equal(spec.fps, 60);
  assert.equal(spec.chapterBar, true);
  assert.equal(spec.chapters.length, 3);
  const c01Html = readFileSync(join(proj, 'chapters', 'c01.html'), 'utf8');
  assert.match(c01Html, /#FAF9F5/);
  assert.match(c01Html, /data-width="1080"/);
  assert.match(c01Html, /data-height="1920"/);

  // Dark mode flips the exact same design system tokens
  const darkProj = join(dir, 'dark-project');
  const darkRes = node(script('render', 'render.mjs'), 'init', darkProj, '--dark');
  assert.equal(darkRes.status, 0, darkRes.stderr || darkRes.stdout);
  assert.equal(read(darkProj, 'video.json').dark, true);
  assert.match(readFileSync(join(darkProj, 'cover.html'), 'utf8'), /--color-ground:\s*#1C1917/);

  // Unexpected flags fail cleanly
  assert.equal(node(script('render', 'render.mjs'), 'init', join(dir, 'bad'), '--theme', 'swiss-paper').status, 1);

  // Verify bundled real CC0 SFX pack manifest integrity
  const sfxDir = join(teach, 'render', 'assets', 'audio', 'sfx');
  const sfxManifest = JSON.parse(readFileSync(join(sfxDir, 'manifest.json'), 'utf8'));
  for (const cat of ['whoosh', 'pop', 'click', 'keytick', 'tick', 'marker', 'impact', 'riser', 'chime_resolve', 'error_buzz']) {
    assert.ok(Array.isArray(sfxManifest[cat]) && sfxManifest[cat].length >= 2, `Missing CC0 takes for ${cat}`);
    for (const item of sfxManifest[cat]) {
      assert.equal(item.license, 'CC0 1.0');
      assert.ok(existsSync(join(sfxDir, item.file)), `Missing bundled SFX file ${item.file}`);
    }
  }
});

test('render sync stages hardlinked assets in cache and pack exports a lean language-scoped bundle', t => {
  const fakeCache = temp(t, 'render-cache-');
  mkdirSync(join(fakeCache, 'fonts'), { recursive: true });
  mkdirSync(join(fakeCache, 'vendor'), { recursive: true });
  writeFileSync(join(fakeCache, 'fonts', 'InstrumentSerif-Regular.woff2'), 'font-is');
  writeFileSync(join(fakeCache, 'fonts', 'Inter-Medium.woff2'), 'font-inter');
  writeFileSync(join(fakeCache, 'fonts', 'JetBrainsMono-Medium.woff2'), 'font-jb');
  writeFileSync(join(fakeCache, 'fonts', 'NotoSansSC-Bold.otf'), 'huge-cjk-font');
  writeFileSync(
    join(fakeCache, 'fonts', 'fonts.css'),
    `@font-face { font-family: 'Instrument Serif'; src: url('InstrumentSerif-Regular.woff2') format('woff2'); }\n` +
    `@font-face { font-family: 'Inter'; src: url('Inter-Medium.woff2') format('woff2'); }\n` +
    `@font-face { font-family: 'JetBrains Mono'; src: url('JetBrainsMono-Medium.woff2') format('woff2'); }\n` +
    `@font-face { font-family: 'Noto Sans SC'; src: url('NotoSansSC-Bold.otf') format('opentype'); }\n`
  );
  writeFileSync(join(fakeCache, 'vendor', 'gsap.min.js'), '// gsap');

  const dir = temp(t, 'render-sync-');
  const proj = join(dir, 'multi-project');
  const env = { ...process.env, RENDER_CACHE: fakeCache, TEACH_RENDER_CACHE: fakeCache };

  assert.equal(
    spawnSync(process.execPath, [script('render', 'render.mjs'), 'init', proj, '--chapters', '2'], { encoding: 'utf8', env }).status,
    0
  );

  // Sync in silent mode (works without TTS models or studio venv)
  const syncRes = spawnSync(
    process.execPath,
    [script('render', 'render.mjs'), 'sync', proj, '--silent'],
    { encoding: 'utf8', env }
  );
  assert.equal(syncRes.status, 0, syncRes.stderr || syncRes.stdout);
  const syncJson = JSON.parse(syncRes.stdout);
  assert.equal(syncJson.ok, true);
  assert.equal(syncJson.chapters.length, 2);
  assert.ok(syncJson.totalDuration > 6);
  assert.equal(existsSync(join(proj, 'assets')), false, 'sync keeps project source folder clean');
  assert.ok(existsSync(syncJson.timeline));
  assert.ok(existsSync(join(syncJson.workDir, 'chapters', 'c01', 'assets', 'rig', 'camera-and-code.js')));
  assert.ok(existsSync(join(syncJson.workDir, 'chapters', 'c01', 'assets', 'rig', 'components.js')));
  assert.ok(existsSync(join(syncJson.workDir, 'chapters', 'c01', 'assets', 'rig', 'reactive-stage.js')));
  assert.match(readFileSync(join(syncJson.workDir, 'chapters', 'c01', 'assets', 'beats.js'), 'utf8'), /__CHAPTERS__/);

  // Pack English-only project: skips CJK .otf font and merges both chapters into standalone index.html
  const packOut = join(dir, 'portable');
  const packRes = spawnSync(
    process.execPath,
    [script('render', 'render.mjs'), 'pack', proj, '-o', packOut, '--silent'],
    { encoding: 'utf8', env }
  );
  assert.equal(packRes.status, 0, packRes.stderr || packRes.stdout);
  const packJson = JSON.parse(packRes.stdout);
  assert.equal(packJson.chapters, 2);
  assert.ok(existsSync(join(packOut, 'assets', 'fonts', 'InstrumentSerif-Regular.woff2')));
  assert.equal(existsSync(join(packOut, 'assets', 'fonts', 'NotoSansSC-Bold.otf')), false, 'English pack omits CJK font');
  const packedIndex = readFileSync(join(packOut, 'index.html'), 'utf8');
  assert.match(packedIndex, /data-composition-id="c01"/);
  assert.match(packedIndex, /data-composition-id="c02"/);
  assert.match(packedIndex, /camera-and-code\.js/);
  assert.match(packedIndex, /components\.js/);
  assert.match(packedIndex, /reactive-stage\.js/);

  // Clean removes work cache
  const cleanRes = spawnSync(process.execPath, [script('render', 'render.mjs'), 'clean', proj], { encoding: 'utf8', env });
  assert.equal(cleanRes.status, 0, cleanRes.stderr);
  assert.equal(existsSync(syncJson.workDir), false);
});

test('render phrase matching handles CJK spans and multi-chapter scoped beat IDs', () => {
  const runtimeSrc = readFileSync(join(teach, 'render', 'assets', 'rig', 'beat-runtime.js'), 'utf8');
  const sandbox = {};
  new Function('window', runtimeSrc)(sandbox);

  const zhBeat = {
    id: 'b01',
    scene: 'c01',
    start: 0,
    speechEnd: 6.0,
    end: 6.4,
    duration: 6.4,
    spoken: '\u89e3\u6790\u5668\u548c\u4f18\u5316\u5668\u4e09\u5c42\u53ea\u8981\u4e09\u8df3',
    words: [
      { word: '\u89e3', start: 0.1, end: 0.2 },
      { word: '\u6790', start: 0.2, end: 0.3 },
      { word: '\u5668', start: 0.3, end: 0.4 },
      { word: '\u548c', start: 0.6, end: 0.7 },
      { word: '\u4f18', start: 2.0, end: 2.1 },
      { word: '\u5316', start: 2.1, end: 2.2 },
      { word: '\u5668', start: 2.2, end: 2.3 },
      { word: '\u4e09', start: 3.0, end: 3.1 },
      { word: '\u5c42', start: 3.1, end: 3.2 },
      { word: '\u53ea', start: 3.8, end: 3.9 },
      { word: '\u8981', start: 4.0, end: 4.1 },
      { word: '\u4e09', start: 4.5, end: 4.6 },
      { word: '\u8df3', start: 4.6, end: 4.7 },
    ],
  };
  const ch2Beat = {
    id: 'b01',
    scene: 'c02',
    start: 6.4,
    speechEnd: 9.0,
    end: 9.5,
    duration: 3.1,
    spoken: 'A hash table jumps cleanly',
    words: [
      { word: 'A', start: 6.4, end: 6.5 },
      { word: 'hash', start: 6.6, end: 6.9 },
      { word: 'table', start: 7.2, end: 7.6 },
      { word: 'jumps', start: 7.8, end: 8.1 },
    ],
  };

  const clock = sandbox.HFBeat.createClock({
    fps: 60,
    totalDuration: 9.5,
    scenes: {
      c01: { start: 0, duration: 6.4 },
      c02: { start: 6.4, duration: 3.1 },
    },
    beats: {
      'c01:b01': zhBeat,
      'c02:b01': ch2Beat,
      b01: zhBeat,
    },
  });
  const c1 = clock.forScene('c01');
  const c2 = clock.forScene('c02');
  assert.ok(Math.abs(c1.B('b01', '\u4f18\u5316\u5668', 0) - 2.0) < 0.001);
  assert.ok(Math.abs(c1.B('b01', '\u4e09\u8df3', 0) - 4.5) < 0.001);
  // Chapter 2 resolves its own local b01 relative to c02 origin (7.2 - 6.4 = 0.8s)
  assert.ok(Math.abs(c2.B('b01', 'table', 0) - 0.8) < 0.001);

  // Verify audio_master.py word matching on the same CJK + EN cases
  const pyRes = spawnSync('python3', [
    '-B',
    '-c',
    `import importlib.util, json, sys
spec = importlib.util.spec_from_file_location('am', sys.argv[1])
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
zh = json.loads(sys.argv[2])
en = json.loads(sys.argv[3])
print(json.dumps({
  "opt": mod.resolve_word_phrase_time(zh, "\\u4f18\\u5316\\u5668"),
  "hops": mod.resolve_word_phrase_time(zh, "\\u4e09\\u8df3"),
  "table": mod.resolve_word_phrase_time(en, "table"),
}))`,
    script('render', 'audio_master.py'),
    JSON.stringify(zhBeat),
    JSON.stringify(ch2Beat),
  ], { encoding: 'utf8' });
  assert.equal(pyRes.status, 0, pyRes.stderr);
  const pyMatched = JSON.parse(pyRes.stdout);
  assert.equal(pyMatched.opt, 2.0);
  assert.equal(pyMatched.hops, 4.5);
  assert.equal(pyMatched.table, 7.2);
});

test('render HFCamera, HFCode, and progressive motion primitives are deterministic and seekable', () => {
  const camCodeSrc = readFileSync(join(teach, 'render', 'assets', 'rig', 'camera-and-code.js'), 'utf8');
  const setCalls = [];
  const toCalls = [];
  const gsapMock = { set: (el, vars) => setCalls.push({ el, vars }) };
  const win = { gsap: gsapMock };
  const stageEl = {
    style: {},
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 1920, bottom: 1080, width: 1920, height: 1080 }),
  };
  const heroEl = {
    nodeType: 1,
    getBoundingClientRect: () => ({ left: 200, top: 200, right: 800, bottom: 600, width: 600, height: 400 }),
  };
  const docMock = {
    getElementById: () => ({ dataset: { width: '1920', height: '1080' } }),
    querySelector: sel => (sel === '#camera-stage' ? stageEl : heroEl),
    querySelectorAll: () => [heroEl],
  };
  new Function('window', 'document', 'gsap', camCodeSrc)(win, docMock, gsapMock);

  // HFCamera computes centered pose and tweens a single seekable state object
  const cam = win.HFCamera.create('#camera-stage');
  const tl = { to: (target, vars, at) => { toCalls.push({ target, vars, at }); return tl; } };
  const landed = cam.focus(tl, '#hero', 1.2, { zoom: 1.5, duration: 0.8 });
  assert.equal(landed, 2.0);
  assert.equal(toCalls[0].target, cam.state);
  assert.equal(toCalls[0].vars.x, 500);
  assert.equal(toCalls[0].vars.y, 400);
  assert.equal(toCalls[0].vars.zoom, 1.5);

  // HFCode tokenizes and pairs unchanged tokens across states via LCS
  const a = win.HFCode.tokenizeCode('const x = 1\nreturn x');
  const b = win.HFCode.tokenizeCode('const x = 2\nreturn x');
  const pairs = win.HFCode.pairTokens(a.tokens, b.tokens);
  assert.ok(pairs.size >= 5, `expected unchanged tokens to pair, got ${pairs.size}`);
  // 'const' (0), 'x' (1), '=' (2), 'return' (4), 'x' (5) pair; '1' vs '2' (index 3) does not
  assert.equal(pairs.get(0), 0);
  assert.equal(pairs.get(4), 4);
  assert.equal(pairs.has(3), false);

  // Progressive reveal / retire + existing spring/focus/carrier primitives
  const runtimeSrc = readFileSync(join(teach, 'render', 'assets', 'rig', 'beat-runtime.js'), 'utf8');
  const motionSrc = readFileSync(join(teach, 'render', 'assets', 'rig', 'motion-primitives.js'), 'utf8');
  const sandbox = {};
  new Function('window', runtimeSrc)(sandbox);
  const spring = sandbox.HFBeat.springEase({ damping: 0.62, cycles: 1.1 });
  assert.equal(spring(0), 0);
  assert.equal(spring(1), 1);

  const mWin = { HFBeat: sandbox.HFBeat };
  const mCalls = [];
  const mTl = {
    to: (target, vars, at) => { mCalls.push({ kind: 'to', target, vars, at }); return mTl; },
    fromTo: (target, from, to, at) => { mCalls.push({ kind: 'fromTo', target, from, to, at }); return mTl; },
  };
  new Function('window', 'gsap', motionSrc)(mWin, { set() {} });
  mWin.HFMotion.reveal(mTl, '#panel', 0.5, { from: 'right', distance: 40 });
  mWin.HFMotion.retire(mTl, '#panel', 3.0, { to: 'up' });
  assert.equal(mCalls[0].kind, 'fromTo');
  assert.equal(mCalls[0].from.autoAlpha, 0);
  assert.equal(mCalls[0].from.x, 40);
  assert.equal(mCalls[1].kind, 'to');
  assert.equal(mCalls[1].vars.autoAlpha, 0);

  // HFSignal reactive values, lazy computed values, and timeline attachment stay deterministic
  const reactiveSrc = readFileSync(join(teach, 'render', 'assets', 'rig', 'reactive-stage.js'), 'utf8');
  const rWin = {};
  new Function('window', 'document', reactiveSrc)(rWin, { createElement: () => ({ style: {}, appendChild() {} }) });
  const x = rWin.HFSignal.value(2);
  const sq = rWin.HFSignal.computed(() => x.get() * x.get());
  const observed = [];
  rWin.HFSignal.effect(() => observed.push(sq.get()));
  assert.deepEqual(observed, [4]);
  x.set(5);
  assert.deepEqual(observed, [4, 25]);
  x.set(2);
  assert.deepEqual(observed, [4, 25, 4]);
});

test('render rejects a poster that could register as a second root', t => {
  const project = temp(t, 'render-cover-');
  writeFileSync(join(project, 'cover.html'), '<div data-composition-id="cover" data-no-timeline="true"></div>');
  const cover = node(script('render', 'cover_render.mjs'), project);
  assert.equal(cover.status, 1);
  assert.match(cover.stderr, /remove data-composition-id/);
});

test('render keeps ASR independent, preserves timed caption sentences, and never sends offline speech to Edge', () => {
  const result = spawnSync('python3', ['-B', '-c', String.raw`
import runpy, sys
from unittest.mock import Mock
sys.modules['numpy'] = Mock()
sys.modules['soundfile'] = Mock()
r = runpy.run_path(sys.argv[1])
decode = r['align_with_whisper']
decode.__globals__['load_pcm_16k'] = Mock()
model = Mock()
model.transcribe.return_value = ([], None)
assert decode(model, None, 'zh', 4) == ('', [])
kwargs = model.transcribe.call_args.kwargs
assert 'initial_prompt' not in kwargs and kwargs['condition_on_previous_text'] is False
choose = r['resolve_provider_and_voice']
assert choose('auto', True, '', '', 'bilingual', True)[0] == 'kokoro'
for provider, local in [('auto', False), ('edge', True)]:
    try: choose(provider, True, '', '', 'zh', local)
    except ValueError: pass
    else: raise AssertionError('Offline mode must fail closed')
split = r['split_caption_chunks']
words = [dict(word='H',end=.2),dict(word='T',end=.3),dict(word='T',end=.4),
         dict(word='P',end=.5),dict(word='404',end=1.85)]
chunks = split('HTTP 404? Try again.', .1, 5, words)
assert chunks == [dict(text='HTTP 404?', start=.1, end=1.85),dict(text='Try again.',start=1.85,end=5)], chunks
text = '\u6bcf\u9694\u516d\u5206\u4e4b\u4e00\u79d2\u6d4b\u4e00\u6b21\u3002'
chunks = split(text + 'HTTP 404', .1, 5, [dict(word=text,end=2.7)], aspect='9:16')
assert [c['text'] for c in chunks] == [text, 'HTTP 404'] and chunks[1]['start'] == 2.7
`, script('render', 'tts_and_align.py')], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});
