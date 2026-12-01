import os
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts/issues_ready.py'

MODULE = '''## sessions

Files: `src/sessions.py`

### Changes

Store sessions in memory.

- `create(user: str) -> Session` (`src/sessions.py`): creates a session.
{change}
### Cases

1. create is called → a session exists.

### Rules

{rules}

'''

INTERFACE = '''# Title: interface

## Dependency chain

```text
cli: run (src/cli.py)
  * sessions: create (src/sessions.py)
{extra}```

## Boundary

### cli

- `run(argv: list[str]) -> int` (`src/cli.py`): runs a command.
{boundary}'''


class CheckIssues(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        for args in (['init', '-q'], ['config', 'user.email', 't@e.com'], ['config', 'user.name', 'T'],
                     ['commit', '-q', '--allow-empty', '-m', 'init']):
            self.git(*args)
        self.base = self.git('rev-parse', 'HEAD').strip()

    def git(self, *args, cwd=None):
        return subprocess.check_output(['git', *args], cwd=cwd or self.root, text=True)

    def issue(self, slug, status='pending', blocked='None', branch=None, extra='', base=None, questions='None', boundary='',
              change='', rules='None', verification='Commit: pending\n- [ ] `pytest`'):
        folder = self.root / '.ir/issues' / slug
        folder.mkdir(parents=True, exist_ok=True)
        (folder / 'spec.md').write_text(f'# {slug}\n\nStatus: {status}\nBlocked by: {blocked}\n'
                                        f'Branch: {branch or "issue/" + slug}\nBase: {base or self.base}\n\n## Goal\n\nLog in once.\n\n'
                                        + MODULE.format(change=change, rules=rules)
                                        + f'## Verification\n\n{verification}\n\n## Open questions\n\n{questions}\n')
        (folder / 'interface.md').write_text(INTERFACE.format(extra=extra, boundary=boundary))

    def check(self, *args, cwd=None):
        return subprocess.run(['python3', str(SCRIPT), *args], cwd=cwd or self.root, text=True, capture_output=True)

    def test_valid_issues_and_readiness(self):
        self.issue(
            'first',
            status='done',
            rules=(
                '- [add] Track idle time: detects inactive sessions.\n'
                '- [replace] Sessions expire: limits stale access. -> replaces: Sessions live forever\n'
                '- [remove] Legacy v1 cookies: v1 login was retired.'
            ),
            verification=f'Commit: {self.base}\n- [x] `pytest`: 12 passed',
        )
        self.issue('second', blocked='first')
        self.issue('third', blocked='second')
        r = self.check()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertRegex(r.stdout, r'second\s+pending\s+ready')
        self.assertRegex(r.stdout, r'third\s+pending\s+blocked by second')
        self.assertEqual(self.check('second').returncode, 0)
        not_ready = self.check('third')
        self.assertEqual(not_ready.returncode, 1)
        self.assertIn('not ready: blocked by second', not_ready.stdout)
        self.assertIn('status is done', self.check('first').stdout)
        self.assertNotIn('\x1b', r.stdout)
        colored = subprocess.run(['python3', str(SCRIPT)], cwd=self.root, text=True, capture_output=True,
                                 env={**os.environ, 'FORCE_COLOR': '1'})
        self.assertIn('\x1b[32mready\x1b[0m', colored.stdout)

    def test_open_questions_block_start(self):
        self.issue('first', status='done')
        self.issue('second', blocked='first', questions='- Keep the old flag? (recommended: yes)\n- Rename it? (recommended: no)')
        r = self.check()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertRegex(r.stdout, r'second\s+pending\s+open questions \(2\)')
        one = self.check('second')
        self.assertEqual(one.returncode, 1)
        self.assertIn('not ready: open questions (2)', one.stdout)

    def test_problems(self):
        self.issue('a', blocked='b')
        self.issue('b', blocked='a, ghost', status='open', branch='<branch-name>')
        self.issue('c', base='abc1234', extra='      store: save (src/store.py)\n    cli: stop (src/cli.py)\n')
        self.issue('d', boundary='- Location: `src/cli.py`\n', change='- close the session\n',
                   rules='- [replace] New rule: reason without old rule',
                   verification='- `pytest`')
        r = self.check()
        self.assertEqual(r.returncode, 1)
        for text in ('blocker cycle', "blocker 'ghost'", "Status 'open'", 'write issue/b',
                     'Base: is not a full commit hash', '"### store" under Boundary',
                     "no entry for 'stop' under \"### cli\"", "Boundary entry '- Location: `src/cli.py`'", "Changes entry '- close the session'",
                     "Rules line '- [replace] New rule: reason without old rule' under \"## sessions\" in spec.md must read",
                     '"## Verification" in spec.md needs a "Commit:" line',
                     "Verification item '- `pytest`' in spec.md must read"):
            self.assertIn(text, r.stdout)

    def test_structure(self):
        self.issue('a', rules='', boundary='', verification='')
        folder = self.root / '.ir/issues/a'
        spec = folder / 'spec.md'
        spec.write_text(spec.read_text().replace('### Cases\n\n1. create is called → a session exists.\n\n', '')
                        .replace('Files: `src/sessions.py`\n', '')
                        .replace('## Goal\n\nLog in once.\n\n', '## Goal\n\n'))
        out = self.check().stdout
        for text in ('"## sessions" in spec.md needs "### Cases"', '"### Rules" under "## sessions" in spec.md is empty; write None',
                     '"## sessions" in spec.md needs a "Files:" line', '"## Goal" in spec.md is empty',
                     '"## Verification" in spec.md is empty'):
            self.assertIn(text, out)

    def test_runs_from_a_worktree_and_reports_missing_workspace(self):
        self.assertEqual(self.check().returncode, 2)
        self.issue('a')
        self.git('worktree', 'add', '-q', '-b', 'issue/a', str(self.root / 'wt'))
        r = self.check('a', cwd=self.root / 'wt')
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


if __name__ == '__main__':
    unittest.main()
