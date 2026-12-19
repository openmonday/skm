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
      for (const name of readdirSync(directory)) {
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
  assert.equal(node(script('schedule', 'plan_check.mjs'), join(openEnded, 'plan.json')).status, 0);

  const dated = goal(t, [
    landmark('l1', { day: '2025-12-01' }),
    landmark('l2', { requires: ['l1'], day: '2025-12-03' }),
  ], { deadline: '2025-12-05' });
  assert.equal(node(script('schedule', 'plan_check.mjs'), join(dated, 'plan.json')).status, 0);

  const bad = goal(t, [
    landmark('a', { requires: ['missing'], day: '2025-12-02' }),
    landmark('b', { requires: ['c'], day: '2025-12-01', extra: 1 }),
    landmark('c', { requires: ['b'], around: 'a' }),
    { slug: 'd', title: 'd', objective: 'd', kind: 'concept', requires: [], sources: [], status: 'planned' },
    branch('e', 'd', { day: '2025-12-10' }),
    branch('f', 'ghost', { minutes: 30 }),
  ], { deadline: '2025-12-05', dailyMinutes: 100 });
  const result = node(script('schedule', 'plan_check.mjs'), join(bad, 'plan.json'));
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
    landmark('l2', { requires: ['l1'] }),
    { slug: 'final-proof', title: 'Final proof', objective: 'Pass', kind: 'proof', requires: ['l2'], sources: [], status: 'planned' },
  ]);

  const first = JSON.parse(node(script('keep-going', 'plan_focus.mjs'), dir, '--date', '2025-12-01', '--json', '--write').stdout);
  assert.equal(first.promoted, 'l1');
  assert.equal(first.focus.slug, 'l1');
  assert.equal(first.status, 'on track');
  assert.equal(read(dir, 'plan.json').nodes[0].status, 'active');

  assert.equal(node(script('keep-going', 'node_add.mjs'), dir, '--slug', 'b1', '--title', 'Why X', '--objective', 'Explain X', '--kind', 'concept', '--around', 'l1', '--status', 'done', '--date', '2025-12-01').status, 0);
  const withBranch = JSON.parse(node(script('keep-going', 'plan_focus.mjs'), dir, '--date', '2025-12-02', '--json').stdout);
  assert.deepEqual(withBranch.branches.map(b => b.slug), ['b1']);

  const dated = goal(t, [landmark('l1')], { deadline: '2025-12-03' });
  const late = JSON.parse(node(script('keep-going', 'plan_focus.mjs'), dated, '--date', '2025-12-05', '--json').stdout);
  assert.equal(late.status, 'deadline passed');

  const done = goal(t, [landmark('l1', { status: 'done', day: '2025-12-01' })]);
  const complete = JSON.parse(node(script('keep-going', 'plan_focus.mjs'), done, '--date', '2025-12-02', '--json', '--write').stdout);
  assert.equal(complete.status, 'course complete');
  assert.equal(read(done, 'plan.json').status, 'done');
});

test('node_add.mjs and node_finish.mjs grow diverging branches and close completed courses', t => {
  const dir = goal(t, [
    landmark('l1', { status: 'active' }),
    landmark('l2', { requires: ['l1'] }),
    { slug: 'final-proof', title: 'Final proof', objective: 'Pass', kind: 'proof', requires: ['l2'], sources: [], status: 'planned' },
  ]);

  assert.equal(node(script('keep-going', 'node_add.mjs'), dir, '--slug', 'b1', '--title', 'Trace 1', '--objective', 'Trace', '--kind', 'concept', '--around', 'l1').status, 0);
  assert.equal(node(script('keep-going', 'node_add.mjs'), dir, '--slug', 'b2', '--title', 'Lab 1', '--objective', 'Build', '--kind', 'lab', '--around', 'l1', '--requires', 'b1').status, 0);
  assert.equal(node(script('keep-going', 'node_add.mjs'), dir, '--slug', 'l15', '--title', 'Bridge', '--objective', 'Bridge', '--kind', 'landmark', '--requires', 'l1').status, 0);
  assert.equal(node(script('keep-going', 'node_add.mjs'), dir, '--slug', 'bad', '--title', 'Bad', '--objective', 'X', '--kind', 'concept', '--around', 'l1', '--requires', 'ghost').status, 1);

  assert.deepEqual(read(dir, 'plan.json').nodes.map(n => n.slug), ['l1', 'b1', 'b2', 'l2', 'l15', 'final-proof']);

  assert.equal(node(script('keep-going', 'node_finish.mjs'), dir, 'missing').status, 1);
  assert.equal(node(script('keep-going', 'node_finish.mjs'), dir, 'b1', '--date', '2025-12-01').status, 0);
  assert.equal(node(script('keep-going', 'node_finish.mjs'), dir, 'l1', '--date', '2025-12-01').status, 0);
  assert.equal(read(dir, 'plan.json').status, 'active');

  for (const s of ['l2', 'l15', 'final-proof']) {
    assert.equal(node(script('keep-going', 'node_finish.mjs'), dir, s, '--date', '2025-12-03').status, 0);
  }
  assert.equal(read(dir, 'plan.json').status, 'done');
});

test('review_record.mjs moves Leitner boxes and rejects unfinished nodes', t => {
  const dir = goal(t, [landmark('a', { status: 'done', day: '2025-12-01' }), landmark('b')]);
  const record = (slug, result, date) => node(script('quiz-me', 'review_record.mjs'), dir, slug, result, '--date', date);
  assert.equal(record('a', 'pass', '2025-12-02').status, 0);
  assert.equal(record('a', 'pass', '2025-12-04').status, 0);
  assert.deepEqual(read(dir, 'reviews.json').items[0], {
    node: 'a', box: 3, due: '2025-12-08',
    history: [{ date: '2025-12-02', result: 'pass' }, { date: '2025-12-04', result: 'pass' }],
  });
  assert.equal(record('a', 'fail', '2025-12-08').status, 0);
  assert.equal(read(dir, 'reviews.json').items[0].due, '2025-12-09');
  assert.equal(record('b', 'pass', '2025-12-02').status, 1);
});

test('due lists finished nodes across courses first, excluding proof nodes', t => {
  const one = goal(t, [landmark('a', { status: 'done', day: '2025-12-01' })]);
  const two = goal(t, [
    landmark('l1', { status: 'done', day: '2025-12-01' }),
    branch('b', 'l1', { status: 'done', day: '2025-12-01' }),
    branch('c', 'l1', { status: 'done', day: '2025-12-01' }),
  ]);
  const three = goal(t, [
    landmark('d', { status: 'done', day: '2025-12-03' }),
    landmark('e', { status: 'done', day: '2025-12-04' }),
    landmark('p'),
    { slug: 't', title: 't', objective: 't', kind: 'proof', requires: [], sources: [], status: 'done', day: '2025-12-03' },
  ]);
  writeFileSync(join(one, 'reviews.json'), JSON.stringify({ items: [{ node: 'a', box: 2, due: '2025-12-03', history: [] }] }));
  writeFileSync(join(two, 'reviews.json'), JSON.stringify({ items: [
    { node: 'l1', box: 3, due: '2025-12-10', history: [] },
    { node: 'b', box: 1, due: '2025-12-02', history: [] },
    { node: 'c', box: 3, due: '2025-12-09', history: [] },
  ] }));
  const note = join(dirname(dirname(two)), 'notes', 'topic', 'b.md');
  mkdirSync(dirname(note), { recursive: true });
  writeFileSync(note, 'note');
  const due = (...args) => JSON.parse(node(script('quiz-me', 'reviews_due.mjs'), one, two, three, '--date', '2025-12-04', '--json', ...args).stdout);
  const all = due();
  assert.equal(all.dueCount, 3);
  assert.deepEqual(all.items.map(i => [i.node, i.state]), [['b', 'due'], ['a', 'due'], ['d', 'due'], ['e', 'early'], ['c', 'early'], ['l1', 'early']]);
  assert.equal(all.items[0].overdueDays, 2);
  assert.equal(all.items[2].box, 1);
  assert.equal(all.items[2].due, '2025-12-04');
  assert.equal(all.items[0].note, note);
  assert.equal(all.items[0].noteExists, true);
  assert.equal(all.items[1].noteExists, false);
  assert.deepEqual(due('--limit', '1').items.map(i => i.node), ['b']);
});

test('reviews_due --workspace and review_record include standalone archived notes', t => {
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

  const out = JSON.parse(node(script('quiz-me', 'reviews_due.mjs'), '--workspace', ws, '--date', '2099-01-01', '--json').stdout);
  assert.deepEqual(out.items.map(i => i.node).sort(), ['cors', 'u1']);
  assert.equal(out.items.find(i => i.node === 'cors').noteExists, true);

  const httpCourse = join(ws, 'courses', 'http');
  assert.equal(node(script('quiz-me', 'review_record.mjs'), httpCourse, 'cors', 'pass', '--date', '2025-12-02').status, 0);
  assert.equal(read(httpCourse, 'reviews.json').items[0].box, 2);
  assert.equal(node(script('quiz-me', 'review_record.mjs'), httpCourse, 'missing', 'pass', '--date', '2025-12-02').status, 1);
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
  execFileSync(process.execPath, [cli, 'add', 'schedule', 'keep-going', 'quiz-me', 'recap'], { cwd: ws, env });

  const courseDir = join(ws, 'courses', 'topic');
  mkdirSync(courseDir, { recursive: true });
  writeFileSync(join(courseDir, 'plan.json'), JSON.stringify({
    title: 'T', outcome: 'o', proof: 'd', start: '2025-12-01', status: 'active',
    nodes: [landmark('a')],
  }));

  const linked = (skill, name) => join(ws, '.agents/skills', skill, 'scripts', name);
  const check = node(linked('schedule', 'plan_check.mjs'), join(courseDir, 'plan.json'));
  assert.equal(check.status, 0);
  assert.match(check.stdout, /ok, 0\/1 critical nodes done/);

  const focusOut = node(linked('keep-going', 'plan_focus.mjs'), courseDir, '--date', '2025-12-01', '--json', '--write');
  assert.equal(focusOut.status, 0);
  assert.equal(JSON.parse(focusOut.stdout).focus.slug, 'a');

  assert.equal(node(linked('keep-going', 'node_add.mjs'), courseDir, '--slug', 'b1', '--title', 'Branch', '--objective', 'Explore', '--kind', 'concept', '--around', 'a').status, 0);
  assert.equal(node(linked('keep-going', 'node_finish.mjs'), courseDir, 'b1', '--date', '2025-12-01').status, 0);
  assert.equal(node(linked('keep-going', 'node_finish.mjs'), courseDir, 'a', '--date', '2025-12-01').status, 0);
  assert.equal(node(linked('quiz-me', 'review_record.mjs'), courseDir, 'a', 'pass', '--date', '2025-12-01').status, 0);

  const due = node(linked('quiz-me', 'reviews_due.mjs'), courseDir, '--date', '2025-12-02', '--json');
  assert.equal(due.status, 0);
  assert.equal(JSON.parse(due.stdout).items.length, 2);

  const sessions = join(ws, 'agent', 'sessions', '--empty--');
  mkdirSync(sessions, { recursive: true });
  const tr = node(linked('recap', 'transcript.mjs'), '--sessions', sessions, '--date', '2025-12-02');
  assert.equal(tr.status, 0);
  assert.match(tr.stdout, /No study messages/);
});
