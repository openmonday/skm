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

test('render skill scripts validate minimalist beats, reality map, camera grammar, voice clock, scaffolding, and CC0 SFX', t => {
  const dir = temp(t, 'render-scripts-');
  const proj = join(dir, 'demo-project');
  mkdirSync(join(proj, 'assets'), { recursive: true });
  mkdirSync(join(proj, 'compositions'), { recursive: true });

  writeFileSync(join(proj, 'facts.md'), '# Facts\n- Key maps to slot 3 directly.\n');
  writeFileSync(join(proj, 'SPEC.md'), '# SPEC\n- GOAL: Explain direct hash indexing.\n');
  writeFileSync(join(proj, 'index.html'), '<div id="root" data-duration="10"><div id="s01-main" data-composition-id="s01-main" data-start="0" data-duration="10"></div></div>');
  writeFileSync(join(proj, 'compositions', 's01-main.html'), '<template><div id="root" data-composition-id="s01-main"><div data-beat="b01">Hi</div></div><script>const c = window.__CLOCK__.forScene("s01-main"); c.T("b01"); c.B("b01", "slot");</script></template>');

  // Minimalist one-stage film: consecutive beats share layout="one-stage" without forced pause-guess/postcard-recap
  const validBeats = {
    fps: 30,
    language: 'en',
    archetype: 'drafting-vellum',
    termMap: [
      { term: 'hash', worldObject: 'slot dial', worldVerb: 'maps label to slot' },
    ],
    realityMap: [
      { realThing: 'direct lookup', visualForm: 'carrier dot locking onto slot 3', invariant: 'single hop regardless of table size' },
    ],
    beats: [
      { id: 'b01', scene: 's01-main', act: 'hook', layout: 'one-stage', treatment: 'misconception-strike', camera: 'hold', spoken: 'Checking lockers one by one takes forever for slot three.', onScreenTerms: [] },
      { id: 'b02', scene: 's01-main', act: 'world', layout: 'one-stage', treatment: 'contact-mechanism', camera: 'push', spoken: 'A hash jumps straight to the target slot.', onScreenTerms: ['hash'] },
      { id: 'b03', scene: 's01-main', act: 'mechanism', layout: 'one-stage', treatment: 'axis-rescale', camera: 'hold', spoken: 'Even with ten thousand items the jump stays one step.', onScreenTerms: [] },
      { id: 'b04', scene: 's01-main', act: 'twist', layout: 'one-stage', treatment: 'polarity-flip', camera: 'punch', spoken: 'Only when two keys share slot three must a tie break.', onScreenTerms: [] },
      { id: 'b05', scene: 's01-main', act: 'outro', layout: 'one-stage', treatment: 'zoom-reframe', camera: 'pull', spoken: 'Compute the slot, jump once, and resolve ties.', onScreenTerms: ['hash'] },
    ],
  };
  writeFileSync(join(proj, 'beats.json'), JSON.stringify(validBeats));

  const cues = {
    fps: 30,
    language: 'en',
    silent: true,
    totalDuration: 18.0,
    beats: validBeats.beats.map((b, idx) => ({
      id: b.id,
      scene: b.scene,
      act: b.act,
      start: idx * 3.5,
      speechEnd: idx * 3.5 + 2.8,
      end: (idx + 1) * 3.5,
      duration: 3.5,
      pauseAfter: 0.7,
      spoken: b.spoken,
      words: [{ word: 'slot', start: idx * 3.5 + 1.2, end: idx * 3.5 + 1.5 }],
    })),
    captions: [],
  };
  writeFileSync(join(proj, 'cues.json'), JSON.stringify(cues));

  const pyCheck = spawnSync('python3', [script('render', 'script_check.py'), proj, '--json'], { encoding: 'utf8' });
  assert.equal(pyCheck.status, 0, pyCheck.stderr || pyCheck.stdout);
  const pyReport = JSON.parse(pyCheck.stdout);
  assert.equal(pyReport.ok, true);
  assert.equal(pyReport.realityMapCount, 1);

  const compiled = node(script('render', 'beat_compiler.mjs'), proj, '--sync-html', '--check', '--json');
  assert.equal(compiled.status, 0, compiled.stderr || compiled.stdout);
  const cJson = JSON.parse(compiled.stdout);
  assert.equal(cJson.ok, true);
  assert.equal(cJson.anchorCheck.checkedCalls, 3);
  assert.match(readFileSync(join(proj, 'compositions', 's01-main.html'), 'utf8'), /data-beat="b01" data-start="0"/);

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

  // Verify scaffold_project copies only archetype-scoped fonts & requested libs (no SFX/BGM duplication)
  const fakeCache = temp(t, 'render-cache-');
  mkdirSync(join(fakeCache, 'fonts'), { recursive: true });
  mkdirSync(join(fakeCache, 'vendor'), { recursive: true });
  writeFileSync(join(fakeCache, 'fonts', 'InterTight-Bold.woff2'), 'font-it');
  writeFileSync(join(fakeCache, 'fonts', 'InstrumentSerif-Regular.woff2'), 'font-is');
  writeFileSync(join(fakeCache, 'fonts', 'SpaceGrotesk-Bold.woff2'), 'font-sg');
  writeFileSync(
    join(fakeCache, 'fonts', 'fonts.css'),
    `@font-face { font-family: 'Inter Tight'; src: url('InterTight-Bold.woff2') format('woff2'); }\n` +
    `@font-face { font-family: 'Instrument Serif'; src: url('InstrumentSerif-Regular.woff2') format('woff2'); }\n` +
    `@font-face { font-family: 'Space Grotesk'; src: url('SpaceGrotesk-Bold.woff2') format('woff2'); }\n`
  );
  for (const libFile of ['gsap.min.js', 'katex.min.js', 'katex.min.css', 'three.module.min.js', 'rough.js']) {
    writeFileSync(join(fakeCache, 'vendor', libFile), `// ${libFile}`);
  }
  const scafDir = join(temp(t, 'render-scaf-'), 'swiss-proj');
  mkdirSync(scafDir, { recursive: true });
  const scafRes = spawnSync(
    process.execPath,
    [script('render', 'scaffold_project.mjs'), scafDir, '--aspect', '9:16', '--archetype', 'swiss-paper', '--title', 'Test Swiss'],
    { encoding: 'utf8', env: { ...process.env, TEACH_RENDER_CACHE: fakeCache } }
  );
  assert.equal(scafRes.status, 0, scafRes.stderr || scafRes.stdout);
  const scafJson = JSON.parse(scafRes.stdout);
  assert.equal(scafJson.width, 1080);
  assert.equal(scafJson.height, 1920);
  assert.deepEqual(scafJson.vendorsCopied, ['gsap.min.js']);
  assert.ok(existsSync(join(scafDir, 'assets', 'fonts', 'InterTight-Bold.woff2')));
  assert.ok(!existsSync(join(scafDir, 'assets', 'fonts', 'SpaceGrotesk-Bold.woff2')));
  assert.ok(!existsSync(join(scafDir, 'assets', 'audio', 'sfx')));
  assert.match(readFileSync(join(scafDir, 'index.html'), 'utf8'), /#F6F3EC/);

  // The claude-linen material scaffold ships ivory paper, terracotta and its serif display face only
  const linenDir = join(temp(t, 'render-linen-'), 'linen-proj');
  mkdirSync(linenDir, { recursive: true });
  const linenRes = spawnSync(
    process.execPath,
    [script('render', 'scaffold_project.mjs'), linenDir, '--archetype', 'claude-linen', '--title', 'Test Linen'],
    { encoding: 'utf8', env: { ...process.env, TEACH_RENDER_CACHE: fakeCache } }
  );
  assert.equal(linenRes.status, 0, linenRes.stderr || linenRes.stdout);
  const linenJson = JSON.parse(linenRes.stdout);
  assert.equal(linenJson.archetype, 'claude-linen');
  assert.deepEqual(linenJson.vendorsCopied, ['gsap.min.js']);
  const linenIndex = readFileSync(join(linenDir, 'index.html'), 'utf8');
  assert.match(linenIndex, /#FAF9F5/);
  assert.match(linenIndex, /#C96442/);
  assert.match(linenIndex, /'Instrument Serif'/);
  assert.ok(existsSync(join(linenDir, 'assets', 'fonts', 'InstrumentSerif-Regular.woff2')));
  assert.ok(!existsSync(join(linenDir, 'assets', 'fonts', 'SpaceGrotesk-Bold.woff2')));
  assert.equal(spawnSync(process.execPath, [script('render', 'scaffold_project.mjs'), join(linenDir, 'x'), '--archetype', 'no-such-theme'], { encoding: 'utf8' }).status, 1);

  // Direct code/CLI opener without realityMap and with technical term in line 1 should pass Gate 1 (with advisory review only)
  const directCodeBeats = {
    fps: 60,
    language: 'en',
    archetype: 'mineral-slate',
    termMap: [{ term: 'pipe', worldObject: 'kernel ring buffer', worldVerb: 'blocks writer at 64KB' }],
    beats: [
      { id: 'b01', scene: 's01-main', act: 'hook', layout: 'one-stage', treatment: 'state-trace', camera: 'hold', spoken: 'Why does pipe block at 64KB?', onScreenTerms: ['pipe'] },
      { id: 'b02', scene: 's01-main', act: 'mechanism', layout: 'one-stage', treatment: 'state-trace', camera: 'hold', spoken: 'Because the kernel buffer is full.', onScreenTerms: [] },
    ],
  };
  writeFileSync(join(proj, 'beats.json'), JSON.stringify(directCodeBeats));
  const directRes = spawnSync('python3', [script('render', 'script_check.py'), proj, '--json'], { encoding: 'utf8' });
  assert.equal(directRes.status, 0, directRes.stdout || directRes.stderr);
  const directJson = JSON.parse(directRes.stdout);
  assert.equal(directJson.ok, true);
  assert.ok(directJson.reviews.some(r => r.code === 'jargon_in_line_1'));

  // Verify script_check still blocks banned hype, incomplete realityMap entries, and repeated static slides,
  // while surfacing style/taxonomy checks as advisory reviews
  const badBeats = {
    ...validBeats,
    realityMap: [{ realThing: 'lookup', visualForm: '', invariant: '' }],
    beats: [
      { id: 'b01', scene: 's01-main', act: 'hook', layout: 'card', treatment: 'fade', camera: 'push', spoken: 'A hash is great and seamless.', onScreenTerms: ['hash'] },
      { id: 'b02', scene: 's01-main', act: 'world', layout: 'card', treatment: 'fade', camera: 'push', spoken: 'Next slide shows another point.', onScreenTerms: [] },
      { id: 'b03', scene: 's01-main', act: 'mechanism', layout: 'slide', treatment: 'fade', camera: 'punch', spoken: 'Third inward push in a row.', onScreenTerms: [] },
      { id: 'b04', scene: 's01-main', act: 'twist', layout: 'one-stage', treatment: 'fade', camera: 'hold', spoken: 'Fourth beat without any spatial transform.', onScreenTerms: [] },
      { id: 'b05', scene: 's01-main', act: 'outro', layout: 'one-stage', treatment: 'fade', camera: 'hold', spoken: 'Fifth beat wraps up plainly.', onScreenTerms: [] },
    ],
  };
  writeFileSync(join(proj, 'beats.json'), JSON.stringify(badBeats));
  const badRes = spawnSync('python3', [script('render', 'script_check.py'), proj, '--json'], { encoding: 'utf8' });
  assert.equal(badRes.status, 1);
  const badJson = JSON.parse(badRes.stdout);
  const badCodes = badJson.blocks.map(b => b.code);
  const reviewCodes = badJson.reviews.map(r => r.code);
  assert.ok(badCodes.includes('banned_hype_word'));
  assert.ok(badCodes.includes('incomplete_reality_map'));
  assert.ok(badCodes.includes('adjacent_duplicate_static_layout'));
  assert.ok(reviewCodes.includes('jargon_in_line_1'));
  assert.ok(reviewCodes.includes('consecutive_inward_camera'));
  assert.ok(reviewCodes.includes('missing_spatial_transform'));

  // Taste rules stay advisory: a 50% static-card ratio, a short pause-guess, and absolute wording no longer block;
  // an on-screen term with no termMap entry is a review, not a failure.
  const relaxedBeats = {
    fps: 30,
    language: 'en',
    archetype: 'claude-linen',
    beats: [
      { id: 'b01', scene: 's01-main', act: 'hook', layout: 'card', treatment: 'pause-guess', camera: 'hold', spoken: 'The slot always holds the value.', onScreenTerms: ['slot'], pauseAfterSec: 1.5 },
      { id: 'b02', scene: 's01-main', act: 'world', layout: 'one-stage', treatment: 'state-trace', camera: 'hold', spoken: 'One more write fills the ring.' },
      { id: 'b03', scene: 's01-main', act: 'mechanism', layout: 'card', treatment: 'state-trace', camera: 'hold', spoken: 'Now the count matters.' },
      { id: 'b04', scene: 's01-main', act: 'outro', layout: 'one-stage', treatment: 'state-trace', camera: 'hold', spoken: 'Read the count, not the index.' },
    ],
  };
  writeFileSync(join(proj, 'beats.json'), JSON.stringify(relaxedBeats));
  const relaxedRes = spawnSync('python3', [script('render', 'script_check.py'), proj, '--json'], { encoding: 'utf8' });
  assert.equal(relaxedRes.status, 0, relaxedRes.stdout || relaxedRes.stderr);
  const relaxedJson = JSON.parse(relaxedRes.stdout);
  assert.equal(relaxedJson.ok, true);
  assert.ok(relaxedJson.blocks.length === 0);
  assert.ok(relaxedJson.reviews.some(r => r.code === 'unanchored_term'));
  assert.ok(!relaxedJson.reviews.some(r => r.code === 'absolute_claim'));
});

test('render phrase matching avoids CJK single-char & short-word collisions and shiftcheck ignores nested args', async t => {
  // 1. Test beat-runtime.js phrase anchor resolution directly
  const runtimeSrc = readFileSync(join(teach, 'render', 'assets', 'rig', 'beat-runtime.js'), 'utf8');
  const sandbox = {};
  new Function('window', runtimeSrc)(sandbox);

  const zhBeat = {
    id: 'b01',
    scene: 's01',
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
  const enBeat = {
    id: 'b02',
    scene: 's01',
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
    fps: 30,
    totalDuration: 9.5,
    scenes: { s01: { start: 0, duration: 9.5 } },
    beats: { b01: zhBeat, b02: enBeat },
  });
  // Must resolve to "you-hua-qi" at 2.0s (not earlier single char "qi" at 0.3s)
  assert.ok(Math.abs(clock.B('b01', '\u4f18\u5316\u5668', 0) - 2.0) < 0.001);
  // Must resolve to "san-tiao" at 4.5s (not earlier "san" in "san-ceng" at 3.0s)
  assert.ok(Math.abs(clock.B('b01', '\u4e09\u8df3', 0) - 4.5) < 0.001);
  // Must resolve to "table" at 7.2s (not earlier "A" at 6.4s)
  assert.ok(Math.abs(clock.B('b02', 'table', 0) - 7.2) < 0.001);

  // 2. Test audio_master.py resolve_word_phrase_time on the same CJK + EN cases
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
    JSON.stringify(enBeat),
  ], { encoding: 'utf8' });
  assert.equal(pyRes.status, 0, pyRes.stderr);
  const pyMatched = JSON.parse(pyRes.stdout);
  assert.equal(pyMatched.opt, 2.0);
  assert.equal(pyMatched.hops, 4.5);
  assert.equal(pyMatched.table, 7.2);

  // 3. Test motion_gate.mjs shiftcheck parser ignores nested stepEase(..., 12) & clock.T(..., 2.5)
  //    while still flagging raw numeric tween position >= 1.5s
  const dir = temp(t, 'motion-shiftcheck-');
  mkdirSync(join(dir, 'compositions'), { recursive: true });
  writeFileSync(join(dir, 'compositions', 's01.html'), `<template><script>
    const clock = window.__CLOCK__.forScene("s01");
    tl.fromTo("#card", { scale: 0.9 }, { scale: 1, ease: HFBeat.stepEase("back.out(1.4)", 0.3, 12) }, clock.B("b01", "hash"));
    tl.to("#node", { x: 100, duration: 0.4 }, clock.T("b01", 2.5));
  </script></template>`);
  const mgSrc = readFileSync(script('render', 'motion_gate.mjs'), 'utf8');
  const helperTest = spawnSync(process.execPath, [
    '--input-type=module',
    '-e',
    `import { existsSync, readdirSync, readFileSync } from 'node:fs';
     import { join } from 'node:path';
     const src = ${JSON.stringify(mgSrc)};
     const fnBlock = src.slice(src.indexOf('function splitTopLevelArgs'), src.indexOf('function normalizeToken'));
     const run = new Function('existsSync', 'readdirSync', 'readFileSync', 'join', fnBlock + '; return checkHardcodedTimes;')(existsSync, readdirSync, readFileSync, join);
     console.log(JSON.stringify(run(${JSON.stringify(dir)})));`,
  ], { encoding: 'utf8' });
  assert.equal(helperTest.status, 0, helperTest.stderr);
  assert.equal(JSON.parse(helperTest.stdout).ok, true);

  writeFileSync(join(dir, 'compositions', 's02.html'), `<template><script>
    tl.fromTo("#bad", { x: 0 }, { x: 100, duration: 0.4 }, 4.5);
  </script></template>`);
  const helperBad = spawnSync(process.execPath, [
    '--input-type=module',
    '-e',
    `import { existsSync, readdirSync, readFileSync } from 'node:fs';
     import { join } from 'node:path';
     const src = ${JSON.stringify(mgSrc)};
     const fnBlock = src.slice(src.indexOf('function splitTopLevelArgs'), src.indexOf('function normalizeToken'));
     const run = new Function('existsSync', 'readdirSync', 'readFileSync', 'join', fnBlock + '; return checkHardcodedTimes;')(existsSync, readdirSync, readFileSync, join);
     console.log(JSON.stringify(run(${JSON.stringify(dir)})));`,
  ], { encoding: 'utf8' });
  assert.equal(helperBad.status, 0, helperBad.stderr);
  const badParsed = JSON.parse(helperBad.stdout);
  assert.equal(badParsed.ok, false);
  assert.equal(badParsed.suspects.length, 1);
  assert.equal(badParsed.suspects[0].timeSec, 4.5);

  // 4. Test real wordsync pixel-response audit on a short FFmpeg-generated MP4 (if ffmpeg + numpy available)
  const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).status === 0;
  const hasNumpy = spawnSync('python3', ['-c', 'import numpy'], { encoding: 'utf8' }).status === 0;
  if (hasFfmpeg && hasNumpy) {
    const mp4 = join(dir, 'wordsync-test.mp4');
    // 8s clip with motion at 1.0-1.4s -> 6.6s still tail (> 5.0s review threshold)
    const mk = spawnSync('ffmpeg', [
      '-v', 'error', '-y',
      '-f', 'lavfi', '-i', 'color=c=#09090B:s=640x360:d=8:r=10',
      '-vf', "drawbox=x=100:y=100:w=200:h=160:color=white@1:t=fill:enable='between(t,1.0,1.4)'",
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', mp4,
    ], { encoding: 'utf8' });
    assert.equal(mk.status, 0, mk.stderr);
    const wsTest = spawnSync(process.execPath, [
      '--input-type=module',
      '-e',
      `import { spawnSync } from 'node:child_process';
       import { existsSync } from 'node:fs';
       const src = ${JSON.stringify(mgSrc)};
       const fnBlock = src.slice(src.indexOf('function runCmd'), src.indexOf('function splitTopLevelArgs'))
         + '\\n' + src.slice(src.indexOf('function runPixelMadAndWordSync'), src.indexOf('function main'));
       const fn = new Function('spawnSync', 'existsSync', 'VENV_PY', fnBlock + '; return runPixelMadAndWordSync;')(spawnSync, existsSync, 'python3');
       const res = fn(${JSON.stringify(mp4)}, [
         { file: 's01-main.html', beatId: 'b01', phrase: 'jump', timeSec: 1.0 },
         { file: 's01-main.html', beatId: 'b01', phrase: 'frozen', timeSec: 4.0 }
       ], []);
       console.log(JSON.stringify(res));`,
    ], { encoding: 'utf8' });
    assert.equal(wsTest.status, 0, wsTest.stderr);
    const wsJson = JSON.parse(wsTest.stdout);
    assert.equal(wsJson.ok, false);
    assert.equal(wsJson.stillRuns.length, 1);
    assert.equal(wsJson.wordsync.checkedCount, 2);
    assert.equal(wsJson.wordsync.missed.length, 1);
    assert.equal(wsJson.wordsync.missed[0].phrase, 'frozen');

    // A calm 4s editorial hold (5.5s clip, motion 1.0-1.4s -> 4.1s tail <= 5.0s) passes cleanly
    const holdMp4 = join(dir, 'editorial-hold.mp4');
    const mkHold = spawnSync('ffmpeg', [
      '-v', 'error', '-y',
      '-f', 'lavfi', '-i', 'color=c=#09090B:s=640x360:d=5.5:r=10',
      '-vf', "drawbox=x=100:y=100:w=200:h=160:color=white@1:t=fill:enable='between(t,1.0,1.4)'",
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', holdMp4,
    ], { encoding: 'utf8' });
    assert.equal(mkHold.status, 0, mkHold.stderr);
    const holdTest = spawnSync(process.execPath, [
      '--input-type=module',
      '-e',
      `import { spawnSync } from 'node:child_process';
       import { existsSync } from 'node:fs';
       const src = ${JSON.stringify(mgSrc)};
       const fnBlock = src.slice(src.indexOf('function runCmd'), src.indexOf('function splitTopLevelArgs'))
         + '\\n' + src.slice(src.indexOf('function runPixelMadAndWordSync'), src.indexOf('function main'));
       const fn = new Function('spawnSync', 'existsSync', 'VENV_PY', fnBlock + '; return runPixelMadAndWordSync;')(spawnSync, existsSync, 'python3');
       console.log(JSON.stringify(fn(${JSON.stringify(holdMp4)}, [], [])));`,
    ], { encoding: 'utf8' });
    assert.equal(holdTest.status, 0, holdTest.stderr);
    assert.equal(JSON.parse(holdTest.stdout).ok, true);
  }
});

test('render worked example and each visual reference have auditable literal clocks', t => {
  const project = temp(t, 'render-example-');
  const skill = join(teach, 'render');
  const guide = readFileSync(join(skill, 'references/story-and-pedagogy.md'), 'utf8');
  const doc = JSON.parse(guide.match(/```json\n([\s\S]+?)\n```/)[1]);
  writeFileSync(join(project, 'facts.md'), guide.match(/```python\n([\s\S]+?)\n```/)[1]);
  writeFileSync(join(project, 'SPEC.md'), guide.match(/```text\n([\s\S]+?)\n```/)[1]);
  writeFileSync(join(project, 'beats.json'), JSON.stringify(doc));
  const result = spawnSync('python3', [script('render', 'script_check.py'), project], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout || result.stderr);
  const trace = execFileSync('python3', [join(project, 'facts.md')], { encoding: 'utf8' });
  assert.deepEqual(trace.trim().split('\n'), doc.beats.map(({ expectText }) => `0 ${expectText['#write']} ${expectText['#count']}`));

  mkdirSync(join(project, 'assets'));
  mkdirSync(join(project, 'compositions'));
  const scene = join(project, 'compositions', 'scene.html');
  const check = () => node(script('render', 'beat_compiler.mjs'), project, '--check', '--json');
  const examples = join(skill, 'assets/examples');
  for (const file of readdirSync(examples).filter(f => f.endsWith('.html'))) {
    const html = readFileSync(join(examples, file), 'utf8');
    const id = html.match(/data-composition-id="([^"]+)"/)[1];
    const n = file === 'signal-aliasing-sampling.html' ? 7 : 3;
    const beats = Array.from({ length: n }, (_, i) => ({
      id: `b0${i + 1}`, scene: id, start: i * 3, end: i * 3 + 3, duration: 3,
      spoken: file === 'ring-buffer-wrap.html' ? doc.beats[i].spoken : '',
    }));
    writeFileSync(join(project, 'cues.json'), JSON.stringify({ beats, totalDuration: n * 3 }));
    writeFileSync(scene, html);
    const compiled = check();
    assert.equal(compiled.status, 0, `${file}: ${compiled.stdout || compiled.stderr}`);
    assert.ok(JSON.parse(compiled.stdout).anchorCheck.checkedCalls >= 2, file);
  }
  // Data-driven/wrapped clock calls pass with an advisory warning; real literal typos still fail
  writeFileSync(scene, '<script>const T = id => clock.T(id); T("b01");</script>');
  const dynamic = check();
  assert.equal(dynamic.status, 0, dynamic.stdout || dynamic.stderr);
  assert.equal(JSON.parse(dynamic.stdout).anchorCheck.warnings[0].kind, 'dynamic_clock');

  writeFileSync(scene, '<script>clock.T("missing");</script>');
  const unknown = check();
  assert.equal(unknown.status, 1);
  assert.equal(JSON.parse(unknown.stdout).anchorCheck.errors[0].kind, 'unknown_beat');
});

test('render review samples speech landings and holds; wrong and absent values fail even with matching captions', () => {
  const result = spawnSync('python3', ['-B', '-c', `
import runpy, sys
r = runpy.run_path(sys.argv[1])
cues = dict(fps=30, totalDuration=7, beats=[
    dict(id='a',start=.25,speechEnd=2,end=2.4),
    dict(id='b',start=2.4,speechEnd=5,end=7)])
rows = r['sample_rows'](cues, set())
assert rows[0][1][0] == 0
assert rows[1] == ('b', [2.55,3.7,4.7,6.933]), rows
assert r['sample_rows'](cues, {'b'}) == rows[1:]
frame = dict(width=1920,height=1080,elements=[
    dict(kind='text',selector='#value',label='7',box=[.2,.2,.25,.23]),
    dict(kind='text',selector='#caption-line',label='8',box=[.2,.8,.25,.88])])
audit = r['audit_landing']
assert audit(frame, {'#value':'7'}) == (['7'], [])
assert len(audit(frame, {'#value':'8','#missing':'8'})[1]) == 2
`, script('render', 'review_frames.py')], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});

test('render rejects unverified speech and a poster that could register as a second root', t => {
  const project = temp(t, 'render-evidence-');
  const check = transcriptSource => {
    const beats = [{ id: 'b01', start: 0, spoken: 'test', transcript: 'test', transcriptSource }];
    writeFileSync(join(project, 'cues.json'), JSON.stringify({ beats }));
    return spawnSync('python3', [script('render', 'heard_check.py'), project, '--json'], { encoding: 'utf8' });
  };
  const old = check(undefined);
  assert.equal(old.status, 1);
  assert.equal(JSON.parse(old.stdout).failures[0].code, 'unverified_transcript');
  assert.equal(check('whisper-unprompted').status, 0);
  writeFileSync(join(project, 'cover.html'), '<div data-composition-id="cover" data-no-timeline="true"></div>');
  const cover = node(script('render', 'cover_render.mjs'), project);
  assert.equal(cover.status, 1);
  assert.match(cover.stderr, /remove data-composition-id/);
});

test('render carriers compensate SVG coordinates and avoid blur unless explicitly requested', () => {
  const src = readFileSync(join(teach, 'render/assets/rig/motion-primitives.js'), 'utf8');
  const window = {};
  const positions = [], tweens = [];
  new Function('window', 'gsap', src)(window, { set: (_, p) => positions.push(p) });
  const tl = { fromTo: (_, a, b) => tweens.push(a, b), to() {} };
  const polygon = { tagName: 'polygon', getBBox: () => ({ x: 80, y: 70, width: 40, height: 60 }) };
  const path = { getTotalLength: () => 50, getPointAtLength: () => ({ x: 320, y: 220 }) };
  const motion = window.HFMotion;
  motion.travelAlongPath(tl, polygon, path, 0);
  motion.travelAlongPath(tl, polygon, path, 0, { anchor: { x: 10, y: 10 } });
  assert.deepEqual(positions, [{ x: 220, y: 120 }, { x: 310, y: 210 }]);
  for (const fn of ['slamWord', 'blurReveal', 'exitClean']) motion[fn](tl, '#target', 0);
  assert.ok(tweens.every(v => !('filter' in v)));
  motion.blurReveal(tl, '#target', 0, { blur: 4 });
  assert.equal(tweens.at(-2).filter, 'blur(4px)');
});

test('render spring, focus and state-drive helpers add weighted continuous motion', () => {
  const runtimeSrc = readFileSync(join(teach, 'render', 'assets', 'rig', 'beat-runtime.js'), 'utf8');
  const sandbox = {};
  new Function('window', runtimeSrc)(sandbox);
  const spring = sandbox.HFBeat.springEase({ damping: 0.62, cycles: 1.1 });
  assert.equal(spring(0), 0);
  assert.equal(spring(1), 1);
  let peak = 0;
  for (let i = 0; i <= 200; i++) peak = Math.max(peak, spring(i / 200));
  assert.ok(peak > 1.03, `expected visible overshoot, got ${peak}`);
  assert.ok(spring(0.2) > 0.5, 'spring should arrive decisively');
  assert.ok(Math.abs(spring(0.999) - 1) < 0.005, `expected smooth tail settle, got ${spring(0.999)}`);

  const motionSrc = readFileSync(join(teach, 'render', 'assets', 'rig', 'motion-primitives.js'), 'utf8');
  const win = { HFBeat: sandbox.HFBeat };
  const calls = [];
  const tl = {
    to: (target, vars, at) => { calls.push({ target, vars, at }); return tl; },
    fromTo: (target, from, to, at) => { calls.push({ target, from, to, at }); return tl; },
  };
  new Function('window', 'gsap', motionSrc)(win, { set() {} });
  const state = { step: 0 };
  win.HFMotion.springTo(tl, '#node', { x: 40 }, 1.0, { duration: 0.5 });
  win.HFMotion.drive(tl, state, { step: 1 }, 1.2, { duration: 2, draw: () => {} });
  win.HFMotion.focusOn(tl, '#active', '#context', 1.5, { dim: 0.3 });
  win.HFMotion.releaseFocus(tl, '#context', 2.0);
  assert.equal(calls[0].vars.duration, 0.5);
  assert.equal(typeof calls[0].vars.ease, 'function');
  assert.equal(calls[0].at, 1.0);
  assert.equal(calls[1].target, state);
  assert.equal(calls[1].vars.duration, 2);
  assert.equal(typeof calls[1].vars.onUpdate, 'function');
  assert.equal(calls[2].vars.opacity, 0.3);
  assert.equal(calls[3].vars.opacity, 1);
  assert.equal(calls[4].vars.opacity, 1);
  assert.equal(calls[4].at, 2.0);

  // Overlapping active/context selectors must exclude active nodes from the dim tween
  const line1 = { id: 'line1' };
  const line2 = { id: 'line2' };
  const line3 = { id: 'line3' };
  const domCalls = [];
  const domTl = { to: (target, vars, at) => { domCalls.push({ target, vars, at }); return domTl; } };
  const domWin = {
    HFBeat: sandbox.HFBeat,
    gsap: {
      set() {},
      utils: {
        toArray: sel => (sel === '#line2' ? [line2] : sel === '#code .line' ? [line1, line2, line3] : []),
      },
    },
  };
  new Function('window', 'gsap', motionSrc)(domWin, domWin.gsap);
  domWin.HFMotion.focusOn(domTl, '#line2', '#code .line', 2.5, { dim: 0.34 });
  assert.deepEqual(domCalls[0].target, [line1, line3]);
  assert.equal(domCalls[0].vars.opacity, 0.34);
  assert.equal(domCalls[1].target, '#line2');
  assert.equal(domCalls[1].vars.opacity, 1);
});

test('render keeps ASR independent, preserves timed caption sentences, and never sends offline speech to Edge', () => {
  // Exercise the timing and policy logic without downloading voices or requiring a studio venv.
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
