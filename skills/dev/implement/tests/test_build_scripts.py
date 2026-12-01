import os
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parents[1] / 'scripts'

SPEC = '''# Add

Status: pending
Blocked by: None
Branch: issue/add-session
Base: {base}

## sessions

Files: `src/sessions.py`, `tests/`
'''

INTERFACE = '''# Title: interface

## Dependency chain

```text
cli: run (src/cli.py)
  * sessions: create (src/sessions.py)
```

## Boundary

### cli

- `run(argv: list[str]) -> int` (`src/cli.py`): runs a command.
'''


class IssueScripts(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name) / 'repo'
        self.root.mkdir()
        for args in (['init', '-q', '-b', 'main'], ['config', 'user.email', 't@e.com'], ['config', 'user.name', 'T']):
            self.git(*args)
        self.put('src/cli.py', 'a')
        self.put('src/sessions.py', 'a')
        self.put('src/other.py', 'a')
        self.commit()
        self.base = self.git('rev-parse', 'HEAD').strip()
        (self.root / '.git/info/exclude').write_text('/.ir\n')
        folder = self.root / '.ir/issues/add-session'
        folder.mkdir(parents=True)
        (folder / 'spec.md').write_text(SPEC.format(base=self.base))
        (folder / 'interface.md').write_text(INTERFACE)

    def git(self, *args, cwd=None):
        return subprocess.check_output(['git', *args], cwd=cwd or self.root, text=True)

    def put(self, path, content, root=None):
        p = (root or self.root) / path
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(content)

    def commit(self, cwd=None):
        self.git('add', '.', cwd=cwd)
        self.git('commit', '-qm', 'change', cwd=cwd)

    def run_script(self, name, *args, cwd=None):
        return subprocess.run(['python3', str(SCRIPTS / name), *args], cwd=cwd or self.root,
                              text=True, capture_output=True)

    def test_drift(self):
        self.assertEqual(self.run_script('issue_scope.py', 'drift', 'add-session').returncode, 0)
        self.put('src/cli.py', 'b')
        self.put('src/sessions.py', 'b')
        self.put('src/other.py', 'b')
        self.commit()
        r = self.run_script('issue_scope.py', 'drift', 'add-session')
        self.assertEqual(r.returncode, 1)
        self.assertIn("Changed in the issue's modules (1)\n  • src/sessions.py\n\nChanged outside", r.stdout)
        self.assertNotIn('\x1b', r.stdout)
        outside = r.stdout.split('Changed outside')[1]
        self.assertIn('src/cli.py', outside)
        self.assertNotIn('src/other.py', r.stdout)
        self.assertIn('src/sessions.py', r.stdout.split('Changed outside')[0])

    def test_worktree_and_changes(self):
        r = self.run_script('issue_worktree.py', 'add-session')
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn('created', r.stdout)
        worktree = self.root.parent / 'repo-add-session'
        self.assertIn(str(worktree), r.stdout)
        self.assertIn(self.base, r.stdout)
        again = self.run_script('issue_worktree.py', 'add-session', cwd=worktree)
        self.assertIn('↻ reused worktree', again.stdout)
        self.assertNotIn('\x1b', again.stdout)
        colored = subprocess.run(['python3', str(SCRIPTS / 'issue_worktree.py'), 'add-session'],
                                 cwd=worktree, text=True, capture_output=True,
                                 env={**os.environ, 'FORCE_COLOR': '1'})
        self.assertIn('\x1b[36m↻\x1b[0m', colored.stdout)
        self.assertIn('\x1b[1mworktree\x1b[0m', colored.stdout)

        self.put('src/sessions.py', 'new', root=worktree)
        self.put('tests/test_new.py', 'new', root=worktree)
        r = self.run_script('issue_scope.py', 'changes', 'add-session', self.base, cwd=worktree)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.put('src/other.py', 'new', root=worktree)
        r = self.run_script('issue_scope.py', 'changes', 'add-session', self.base, cwd=worktree)
        self.assertEqual(r.returncode, 1)
        self.assertIn('src/other.py', r.stdout.split('Changed outside')[1])

        self.commit(cwd=worktree)
        r = self.run_script('issue_scope.py', 'changes', 'add-session', 'main...issue/add-session')
        self.assertEqual(r.returncode, 1)
        self.assertIn('src/other.py', r.stdout.split('Changed outside')[1])

    def test_failures(self):
        self.assertEqual(self.run_script('issue_scope.py', 'drift', 'missing').returncode, 2)
        self.assertEqual(self.run_script('issue_worktree.py', 'missing').returncode, 2)
        (self.root.parent / 'repo-add-session').mkdir()
        r = self.run_script('issue_worktree.py', 'add-session')
        self.assertEqual(r.returncode, 2)
        self.assertIn('move it aside', r.stderr)


if __name__ == '__main__':
    unittest.main()
