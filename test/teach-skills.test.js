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

function unit(slug, day, extra = {}) {
  return { slug, title: slug, module: 'basics', objective: `do ${slug}`, kind: 'concept', day, requires: [], sources: [], status: 'planned', ...extra };
}

function goal(t, units, extra = {}) {
  const dir = join(temp(t, 'workspace-'), 'courses', 'topic');
  mkdirSync(dir, { recursive: true });
  const plan = { title: 'T', outcome: 'o', proof: 'd', start: '2025-12-01', deadline: '2025-12-03', status: 'active', units, ...extra };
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

test('plan_check.mjs accepts a valid plan and reports schedule problems', t => {
  const ok = goal(t, [
    unit('a', '2025-12-01'),
    unit('b', '2025-12-02', { kind: 'lab', requires: ['a'], concepts: ['a'] }),
    unit('c', '2025-12-02', { kind: 'lab', module: 'other', requires: ['b'], concepts: ['a'] }),
    unit('d', '2025-12-01', { kind: 'lab' }),
  ]);
  assert.equal(node(script('schedule', 'plan_check.mjs'), join(ok, 'plan.json')).status, 0);

  const bad = goal(t, [
    unit('a', '2025-12-02', { requires: ['b'] }),
    unit('b', '2025-12-01'),
    unit('c', '2025-12-04', { requires: ['b'] }),
    unit('d', '2025-12-01', { requires: ['e'], status: 'done', extra: 1 }),
    unit('e', '2025-12-01', { module: 'Not Kebab' }),
    unit('f', '2025-12-01', { minutes: 30, concepts: ['b'] }),
    unit('g', '2025-12-01', { kind: 'lab', concepts: 'a' }),
    unit('h', '2025-12-02', { kind: 'lab', requires: ['g'], concepts: ['g'] }),
    unit('i', '2025-12-02', { kind: 'lab', requires: ['a'], concepts: ['b'] }),
  ], { dailyMinutes: 100 });
  const result = node(script('schedule', 'plan_check.mjs'), join(bad, 'plan.json'));
  assert.equal(result.status, 1);
  for (const problem of [
    'requires "b", which is not an earlier unit',
    'after the deadline',
    'unknown field "extra"',
    'module must be kebab-case',
    'unknown field "minutes"',
    'unknown field "dailyMinutes"',
    'units[5] (f): concepts is only valid on lab units',
    'units[6] (g): concepts must be an array of slugs',
    'units[7] (h): concepts "g" is lab, not a concept unit',
    'units[8] (i): concepts "b" must be in requires (directly or through an earlier unit)',
  ]) {
    assert.ok(result.stderr.includes(problem), problem);
  }
});

test('today carries overdue units over, pulls the next one forward, and closes a finished plan', t => {
  const dir = goal(t, [
    unit('a', '2025-12-01', { status: 'done' }),
    unit('b', '2025-12-01'),
    unit('c', '2025-12-02'),
    unit('d', '2025-12-03', { kind: 'test' }),
  ]);
  const first = JSON.parse(node(script('keep-going', 'units_today.mjs'), dir, '--date', '2025-12-01', '--json').stdout);
  assert.deepEqual(first.carried, []);
  assert.equal(first.pulled, null);
  assert.deepEqual(first.units.map(u => u.slug), ['b']);
  assert.equal(first.status, 'on track');

  const result = JSON.parse(node(script('keep-going', 'units_today.mjs'), dir, '--date', '2025-12-02', '--json', '--write').stdout);
  assert.deepEqual(result.carried, [{ slug: 'b', from: '2025-12-01' }]);
  assert.deepEqual(result.units.map(u => u.slug), ['b', 'c']);
  assert.equal(result.status, 'behind');
  assert.deepEqual(read(dir, 'plan.json').units.map(u => u.day), ['2025-12-01', '2025-12-02', '2025-12-02', '2025-12-03']);

  const late = JSON.parse(node(script('keep-going', 'units_today.mjs'), dir, '--date', '2025-12-05', '--json').stdout);
  assert.equal(late.status, 'deadline passed');

  const ahead = goal(t, [unit('a', '2025-12-01', { status: 'done' }), unit('b', '2025-12-03')]);
  const pulled = JSON.parse(node(script('keep-going', 'units_today.mjs'), ahead, '--date', '2025-12-01', '--json', '--write').stdout);
  assert.deepEqual(pulled.pulled, { slug: 'b', from: '2025-12-03' });
  assert.deepEqual(pulled.units.map(u => u.slug), ['b']);
  assert.equal(read(ahead, 'plan.json').units[1].day, '2025-12-01');

  const finished = goal(t, [unit('a', '2025-12-01', { status: 'done' })]);
  assert.equal(JSON.parse(node(script('keep-going', 'units_today.mjs'), finished, '--date', '2025-12-02', '--json', '--write').stdout).status, 'all units done');
  assert.equal(read(finished, 'plan.json').status, 'done');
});

test('unit_finish.mjs marks the unit done in plan.json and closes the course when none remain', t => {
  const dir = goal(t, [unit('a', '2025-12-02'), unit('t', '2025-12-03', { kind: 'test' })]);
  const finish = (slug) => node(script('keep-going', 'unit_finish.mjs'), dir, slug, '--date', '2025-12-01');
  assert.equal(finish('missing').status, 1);
  assert.equal(finish('a').status, 0);
  assert.equal(finish('a').status, 0);
  const afterFirst = read(dir, 'plan.json');
  assert.equal(afterFirst.status, 'active');
  assert.equal(afterFirst.units[0].status, 'done');
  assert.equal(afterFirst.units[0].day, '2025-12-01');
  assert.equal(existsSync(join(dir, 'reviews.json')), false);
  assert.equal(finish('t').status, 0);
  assert.equal(read(dir, 'plan.json').status, 'done');
});

test('review_record.mjs moves Leitner boxes and rejects unfinished units', t => {
  const dir = goal(t, [unit('a', '2025-12-01', { status: 'done' }), unit('b', '2025-12-02')]);
  const record = (slug, result, date) => node(script('quiz-me', 'review_record.mjs'), dir, slug, result, '--date', date);
  assert.equal(record('a', 'pass', '2025-12-02').status, 0);
  assert.equal(record('a', 'pass', '2025-12-04').status, 0);
  assert.deepEqual(read(dir, 'reviews.json').items[0], {
    unit: 'a', box: 3, due: '2025-12-08',
    history: [{ date: '2025-12-02', result: 'pass' }, { date: '2025-12-04', result: 'pass' }],
  });
  assert.equal(record('a', 'fail', '2025-12-08').status, 0);
  assert.equal(read(dir, 'reviews.json').items[0].due, '2025-12-09');
  assert.equal(record('b', 'pass', '2025-12-02').status, 1);
});

test('due lists due units across courses first, including unreviewed done units from plan.json', t => {
  const one = goal(t, [unit('a', '2025-12-01', { status: 'done' })]);
  const two = goal(t, [unit('b', '2025-12-01', { status: 'done', module: 'mod' }), unit('c', '2025-12-01', { status: 'done' })]);
  const three = goal(t, [
    unit('d', '2025-12-03', { status: 'done' }),
    unit('e', '2025-12-04', { status: 'done' }),
    unit('p', '2025-12-04'),
    unit('t', '2025-12-03', { status: 'done', kind: 'test' }),
  ]);
  writeFileSync(join(one, 'reviews.json'), JSON.stringify({ items: [{ unit: 'a', box: 2, due: '2025-12-03', history: [] }] }));
  writeFileSync(join(two, 'reviews.json'), JSON.stringify({ items: [
    { unit: 'b', box: 1, due: '2025-12-02', history: [] },
    { unit: 'c', box: 3, due: '2025-12-09', history: [] },
  ] }));
  const note = join(dirname(dirname(two)), 'notes', 'topic', 'mod', 'b.md');
  mkdirSync(dirname(note), { recursive: true });
  writeFileSync(note, 'note');
  const due = (...args) => JSON.parse(node(script('quiz-me', 'reviews_due.mjs'), one, two, three, '--date', '2025-12-04', '--json', ...args).stdout);
  const all = due();
  assert.equal(all.dueCount, 3);
  assert.deepEqual(all.items.map(i => [i.unit, i.state]), [['b', 'due'], ['a', 'due'], ['d', 'due'], ['e', 'early'], ['c', 'early']]);
  assert.equal(all.items[0].overdueDays, 2);
  assert.equal(all.items[2].box, 1);
  assert.equal(all.items[2].due, '2025-12-04');
  assert.equal(all.items[0].note, note);
  assert.equal(all.items[0].noteExists, true);
  assert.equal(all.items[1].noteExists, false);
  assert.deepEqual(due('--limit', '1').items.map(i => i.unit), ['b']);
});

test('reviews_due --workspace and review_record include standalone archived notes', t => {
  const ws = temp(t, 'workspace-notes-');
  const courseDir = join(ws, 'courses', 'cs');
  mkdirSync(courseDir, { recursive: true });
  writeFileSync(join(courseDir, 'plan.json'), JSON.stringify({
    title: 'CS', outcome: 'o', proof: 'd', start: '2025-12-01', deadline: '2025-12-05', status: 'active',
    units: [unit('u1', '2025-12-01', { status: 'done' }), unit('u2', '2025-12-02')],
  }));
  mkdirSync(join(ws, 'notes', 'http'), { recursive: true });
  mkdirSync(join(ws, 'labs', 'http', 'cors'), { recursive: true });
  writeFileSync(join(ws, 'notes', 'http', 'cors.md'), '# CORS\n');
  writeFileSync(join(ws, 'labs', 'http', 'cors', 'README.md'), '# ignore lab readme\n');
  mkdirSync(join(ws, 'notes', 'logs'), { recursive: true });
  writeFileSync(join(ws, 'notes', 'logs', '2025-12-01.md'), '# ignore log\n');

  const out = JSON.parse(node(script('quiz-me', 'reviews_due.mjs'), '--workspace', ws, '--date', '2099-01-01', '--json').stdout);
  assert.deepEqual(out.items.map(i => i.unit).sort(), ['cors', 'u1']);
  assert.equal(out.items.find(i => i.unit === 'cors').noteExists, true);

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
    title: 'T', outcome: 'o', proof: 'd', start: '2025-12-01', deadline: '2025-12-02', status: 'active',
    units: [unit('a', '2025-12-01')],
  }));

  const linked = (skill, name) => join(ws, '.agents/skills', skill, 'scripts', name);
  const check = node(linked('schedule', 'plan_check.mjs'), join(courseDir, 'plan.json'));
  assert.equal(check.status, 0);
  assert.match(check.stdout, /ok, 0\/1 units done/);

  const today = node(linked('keep-going', 'units_today.mjs'), courseDir, '--date', '2025-12-01', '--json');
  assert.equal(today.status, 0);
  assert.deepEqual(JSON.parse(today.stdout).units.map(u => u.slug), ['a']);

  assert.equal(node(linked('keep-going', 'unit_finish.mjs'), courseDir, 'a', '--date', '2025-12-01').status, 0);
  assert.equal(node(linked('quiz-me', 'review_record.mjs'), courseDir, 'a', 'pass', '--date', '2025-12-01').status, 0);

  const due = node(linked('quiz-me', 'reviews_due.mjs'), courseDir, '--date', '2025-12-02', '--json');
  assert.equal(due.status, 0);
  assert.equal(JSON.parse(due.stdout).items.length, 1);

  const sessions = join(ws, 'agent', 'sessions', '--empty--');
  mkdirSync(sessions, { recursive: true });
  const tr = node(linked('recap', 'transcript.mjs'), '--sessions', sessions, '--date', '2025-12-02');
  assert.equal(tr.status, 0);
  assert.match(tr.stdout, /No study messages/);
});
