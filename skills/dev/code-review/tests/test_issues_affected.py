import os
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts/issues_affected.py'

SPEC = '''# {slug}

Status: {state}
Blocked by: None
Branch: issue/{slug}
Base: {base}

## one

Files: `{change}`
'''

INTERFACE = '''# {slug}: interface

## Dependency chain

```text
* one: run ({change})
    two: call ({boundary})
```

## Boundary

### two

- `call() -> None` (`{boundary}`): calls out.
'''


class CheckAffected(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        for args in (['init', '-q', '-b', 'main'], ['config', 'user.email', 't@e.com'], ['config', 'user.name', 'T']):
            self.git(*args)
        for name in ('a.py', 'b.py', 'lib/c.py', 'd.py'):
            self.put(name, 'x')
        self.git('add', '.')
        self.git('commit', '-qm', 'init')
        base = self.git('rev-parse', 'HEAD').strip()
        (self.root / '.git/info/exclude').write_text('/.ir\n')
        for slug, state, change, boundary in (('merged', 'done', 'a.py', 'b.py'),
                                               ('shares-file', 'pending', 'a.py', 'd.py'),
                                               ('shares-dir', 'in-progress', 'd.py', 'lib/'),
                                               ('finished', 'done', 'a.py', 'd.py'),
                                               ('unrelated', 'pending', 'd.py', 'd.py')):
            folder = self.root / '.ir/issues' / slug
            folder.mkdir(parents=True)
            (folder / 'spec.md').write_text(SPEC.format(slug=slug, state=state, base=base, change=change))
            (folder / 'interface.md').write_text(INTERFACE.format(slug=slug, change=change, boundary=boundary))
        self.git('checkout', '-qb', 'issue/merged')
        self.put('a.py', 'y')
        self.put('lib/c.py', 'y')
        self.git('commit', '-qam', 'change')

    def git(self, *args):
        return subprocess.check_output(['git', *args], cwd=self.root, text=True)

    def put(self, path, content):
        p = self.root / path
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(content)

    def check(self, *args):
        return subprocess.run(['python3', str(SCRIPT), *args], cwd=self.root, text=True, capture_output=True)

    def test_lists_unfinished_issues_that_name_changed_files(self):
        r = self.check('merged', 'main...issue/merged')
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn('shares-file', r.stdout)
        self.assertRegex(r.stdout, r'a\.py\s+module')
        self.assertIn('shares-dir', r.stdout)
        self.assertRegex(r.stdout, r'lib/c\.py\s+boundary')
        for absent in ('finished', 'unrelated', ' merged '):
            self.assertNotIn(absent, r.stdout)
        self.assertNotIn('\x1b', r.stdout)
        colored = subprocess.run(['python3', str(SCRIPT), 'merged', 'main...issue/merged'], cwd=self.root,
                                 text=True, capture_output=True, env={**os.environ, 'FORCE_COLOR': '1'})
        self.assertIn('\x1b[1mshares-file\x1b[0m', colored.stdout)

    def test_none_affected_and_failures(self):
        clean = self.check('merged', 'main...main')
        self.assertEqual(clean.returncode, 0)
        self.assertIn('changed files', clean.stdout)
        self.assertEqual(self.check('merged', 'no-such-ref...main').returncode, 2)


if __name__ == '__main__':
    unittest.main()
