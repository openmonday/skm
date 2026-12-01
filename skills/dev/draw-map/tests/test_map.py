import os
import pty
from pathlib import Path
import subprocess
import tempfile
import unittest

SCRIPTS = Path(__file__).resolve().parents[1] / 'scripts'
COVERAGE = SCRIPTS / 'mods_cover.py'
FORMAT = SCRIPTS / 'mods_fmt.py'
EXPIRED = SCRIPTS / 'mods_stale.py'
LINKS = 'inputs: none\noutputs: none\n'


class Checks(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.git('init', '-q')
        self.git('config', 'user.email', 'test@example.com')
        self.git('config', 'user.name', 'Test')
        self.put('src/a', 'a')
        self.put('src/nested/b', 'b')
        self.git('add', '.')
        self.git('commit', '-qm', 'initial')
        self.put('.git/info/exclude', '/.ir/\n')
        self.initial = self.git('rev-parse', 'HEAD').strip()

    def git(self, *args):
        return subprocess.check_output(['git', *args], cwd=self.root, text=True)

    def put(self, path, content):
        p = self.root / path
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(content)

    def module(self, name='source', since=None, paths=('src/',), links=LINKS, extra=''):
        """Write a valid module folder; extra is appended to interface.md."""
        self.put(f'.ir/mods/{name}/interface.md', '---\nfiles:\n' + ''.join(f'  - {p}\n' for p in paths)
                 + f'since: {since or self.initial}\n' + links + '---\n# Source\n\n## Role\nSource files.\n\n'
                 + f'## Interface\n- `read(path: str) -> bytes` (`{paths[0]}`): returns the file bytes.\n' + extra)
        self.put(f'.ir/mods/{name}/rules.md', '# Source: rules\n\n## Rules\n- Stays small: keeps reviews short.\n')

    def check(self, script=COVERAGE):
        return subprocess.run(['python3', str(script)], cwd=self.root, text=True, capture_output=True)

    def test_directory_and_latest_file(self):
        self.module()
        self.assertEqual(self.check().returncode, 0, self.check().stdout)
        self.put('src/nested/b', 'changed')
        self.git('add', 'src/nested/b')
        self.git('commit', '-qm', 'change nested')
        latest = self.git('rev-parse', 'HEAD').strip()
        result = self.check(EXPIRED)
        self.assertEqual(result.returncode, 1)
        self.assertIn('expected ' + latest[:12], result.stdout)
        self.module(since=latest)
        self.assertEqual(self.check(EXPIRED).returncode, 0)

    def test_uncovered_and_invalid_format(self):
        self.module(paths=('src/a',))
        self.assertIn('✘ src/nested/b\n', self.check().stdout)
        self.module(extra='```\ncode\n```\n')
        self.assertIn('code fence', self.check(FORMAT).stdout)
        self.assertIn('✘ src/a\n', self.check().stdout)

    def test_invalid_since_and_staged_file(self):
        self.module('source', since='1234567')
        self.assertIn('is not a commit', self.check(EXPIRED).stdout)
        self.put('src/new', 'new')
        self.git('add', 'src/new')
        self.module()
        result = self.check(EXPIRED)
        self.assertIn('Uncommitted covered files (1)', result.stdout)
        self.assertIn('src/new', result.stdout)
        self.assertEqual(result.returncode, 0, result.stdout)

    def test_missing_map_and_non_git(self):
        missing = self.check()
        self.assertEqual(missing.returncode, 2)
        self.assertIn('.ir/mods is not a directory', missing.stderr)
        (self.root / '.ir/mods').mkdir(parents=True)
        self.assertIn('Uncovered files (2)', self.check().stdout)
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(subprocess.run(['python3', str(COVERAGE)], cwd=d, capture_output=True).returncode, 2)

    def test_bad_paths_and_tracked_module_files(self):
        self.module(paths=('../src',))
        self.assertIn('literal project-relative path', self.check(FORMAT).stdout)
        self.module()
        self.git('add', '-f', '.ir/mods/source/interface.md')
        self.assertIn('✘ .ir/mods/source/interface.md\n', self.check().stdout)

    def test_nested_folders_and_separate_reports(self):
        self.module('module/source')
        self.assertEqual(self.check().returncode, 0, self.check().stdout)
        self.assertEqual(self.check(EXPIRED).returncode, 0, self.check(EXPIRED).stdout)
        self.put('src/a', 'changed')
        self.git('add', 'src/a')
        self.git('commit', '-qm', 'update')
        self.assertIn('.ir/mods/module/source', self.check(EXPIRED).stdout)
        self.put('.ir/mods/module/source/interface.md', 'invalid')
        self.assertIn('Skipped invalid map entries (1)', self.check(EXPIRED).stdout)
        self.assertEqual(self.check(EXPIRED).returncode, 1)

    def test_output_styles_and_streams(self):
        self.module(extra='```\n')
        self.put('loose', 'x')
        self.put('src/a', 'changed')
        self.git('commit', '-qam', 'change')
        self.module('other')
        for script, title in ((COVERAGE, 'Uncovered files'), (FORMAT, 'Invalid module folders'), (EXPIRED, 'Expired module folders')):
            result = self.check(script)
            self.assertEqual(result.returncode, 1, result.stdout)
            self.assertEqual(result.stderr, '')
            self.assertIn(title + ' (1)\n  ✘ ', result.stdout)
            self.assertNotIn('\x1b', result.stdout)

            master, slave = pty.openpty()
            env = dict(os.environ, TERM='xterm')
            env.pop('NO_COLOR', None)
            try:
                proc = subprocess.Popen(['python3', str(script)], cwd=self.root, stdout=slave,
                                        stderr=subprocess.PIPE, env=env)
                os.close(slave)
                slave = None
                output = b''
                while True:
                    try:
                        chunk = os.read(master, 4096)
                    except OSError:
                        break
                    if not chunk:
                        break
                    output += chunk
            finally:
                if slave is not None:
                    os.close(slave)
                os.close(master)
            stderr = proc.communicate()[1]
            self.assertEqual(proc.returncode, 1)
            self.assertEqual(stderr, b'')
            self.assertIn(b'\x1b[1m' + title.encode() + b'\x1b[0m', output)
            self.assertIn(b'\x1b[2m(1)\x1b[0m', output)
            self.assertIn('\x1b[31m✘\x1b[0m'.encode(), output)

    def test_untracked_and_ignored_files(self):
        self.module()
        self.put('src/new', 'new')
        self.put('loose', 'untracked')
        self.put('.gitignore', 'ignored\n')
        self.put('ignored', 'ignored')
        result = self.check()
        self.assertIn('✘ loose\n', result.stdout)
        self.assertIn('✘ .gitignore\n', result.stdout)
        self.assertNotIn('✘ src/new\n', result.stdout)
        self.assertNotIn('✘ ignored\n', result.stdout)
        expired = self.check(EXPIRED)
        self.assertIn('Uncommitted covered files', expired.stdout)
        self.assertIn('src/new', expired.stdout)
        self.assertEqual(expired.returncode, 0, expired.stdout)

    def test_separate_format_findings(self):
        self.module(extra='```\n')
        self.assertNotIn('code fence', self.check().stdout)
        self.assertIn('code fence', self.check(FORMAT).stdout)
        result = self.check(EXPIRED)
        self.assertIn('.ir/mods/source', result.stdout)
        self.assertIn('mods_fmt.py', result.stdout)

    def test_clean_run_reports_success(self):
        self.module()
        expected = {
            COVERAGE: '✔ all 2 files are covered by a module folder\n',
            FORMAT: '✔ all 1 module folders are well-formed\n',
            EXPIRED: '✔ all 1 module folders are up to date\n',
        }
        for script, text in expected.items():
            result = self.check(script)
            self.assertEqual((result.returncode, result.stderr), (0, ''), result.stdout)
            self.assertEqual(result.stdout, text)

    def test_failure_output_is_stderr(self):
        with tempfile.TemporaryDirectory() as d:
            for script in (COVERAGE, FORMAT, EXPIRED):
                result = subprocess.run(['python3', str(script)], cwd=d, capture_output=True, text=True)
                self.assertEqual(result.returncode, 2)
                self.assertEqual(result.stdout, '')
                self.assertIn(script.name + ': not inside a Git repository', result.stderr)
                self.assertNotIn('\x1b', result.stderr)

    def test_scripts_run_without_sibling_modules(self):
        self.module()
        with tempfile.TemporaryDirectory() as directory:
            for script in (COVERAGE, FORMAT, EXPIRED):
                isolated = Path(directory) / script.name
                isolated.write_bytes(script.read_bytes())
                expected = self.check(script)
                result = self.check(isolated)
                self.assertEqual((result.returncode, result.stdout, result.stderr),
                                 (expected.returncode, expected.stdout, expected.stderr))
                isolated.unlink()

    def test_module_layout(self):
        self.module()
        self.put('.ir/mods/source/notes.md', 'extra')
        self.assertIn('has extra files notes.md', self.check(FORMAT).stdout)
        (self.root / '.ir/mods/source/notes.md').unlink()
        self.put('.ir/mods/source/sub/x.md', 'extra')
        self.assertIn('has subfolders', self.check(FORMAT).stdout)
        (self.root / '.ir/mods/source/sub/x.md').unlink()
        (self.root / '.ir/mods/source/sub').rmdir()
        (self.root / '.ir/mods/source/rules.md').unlink()
        self.assertIn('lacks rules.md', self.check(FORMAT).stdout)
        self.put('.ir/mods/loose.md', 'x')
        self.assertIn('sits outside a module folder', self.check(FORMAT).stdout)
        (self.root / '.ir/mods/loose.md').unlink()
        self.module('Bad_Name')
        self.assertIn('folder names must be lowercase', self.check(FORMAT).stdout)

    def test_module_front_matter(self):
        self.module(paths=tuple(f'src/f{i}' for i in range(30)) + ('src/',),
                    links='inputs: none\noutputs: none\n',
                    extra=''.join(f'- `f{i}()` (`src/a`): returns {i}.\n' for i in range(38)))
        for i in range(30):
            self.put(f'src/f{i}', 'x')
        self.assertEqual(self.check(FORMAT).returncode, 0, self.check(FORMAT).stdout)
        self.module(extra=''.join(f'- `f{i}()` (`src/a`): returns {i}.\n' for i in range(40)))
        self.assertIn('41 Interface entries; keep at most 40', self.check(FORMAT).stdout)
        self.module()
        (self.root / '.ir/mods/source/rules.md').write_text('# Source: rules\n\n## Rules\n' + '- Keep: reason.\n' * 60)
        self.assertIn('keep it under 60', self.check(FORMAT).stdout)
        self.put('.ir/mods/source/interface.md', '---\nfiles:\n  - src/\nsince: abcdef0\nsince: abcdef0\ninputs: none\noutputs: none\n---\n# Source\n\n## Role\nx\n\n## Interface\nx\n')
        self.assertIn('since appears more than once', self.check(FORMAT).stdout)
        self.put('.ir/mods/source/interface.md', '---\nfiles: []\nsince: abcdef0\ninputs: none\noutputs: none\n---\n# Source\n\n## Role\nx\n\n## Interface\nx\n')
        self.assertIn('files must be a block list', self.check(FORMAT).stdout)
        self.put('.ir/mods/source/interface.md', '---\nfiles:\n  - src/\nsince: abcdef0\ninputs: none\noutputs: none\ntype: feat\n---\n# Source\n\n## Role\nx\n\n## Interface\nx\n')
        self.assertIn('unsupported front matter line', self.check(FORMAT).stdout)

    def test_module_sections(self):
        self.module(extra='\n## Goal\nx\n')
        self.assertIn('unknown section "## Goal"', self.check(FORMAT).stdout)
        self.module()
        self.put('.ir/mods/source/interface.md', '---\nfiles:\n  - src/\nsince: ' + self.initial
                 + '\ninputs: none\noutputs: none\n---\n# Source\n\n## Role\nx\n')
        self.assertIn('needs "## Interface"', self.check(FORMAT).stdout)

    def test_interface_entries(self):
        self.module(extra='- reads files\n')
        self.assertIn('must read: - `<signature>` (`<path>`): <behavior>', self.check(FORMAT).stdout)
        self.module(extra='- `write(path: str) -> None` (`lib/w`): writes a file.\n')
        self.assertIn("Interface path 'lib/w' is not covered by files", self.check(FORMAT).stdout)
        self.module(extra='- `size(path: str) -> int` (`src/nested/b`): returns the size (inferred)\n')
        self.assertEqual(self.check(FORMAT).returncode, 0, self.check(FORMAT).stdout)

    def test_rules_file(self):
        self.module()
        rules = self.root / '.ir/mods/source/rules.md'
        rules.write_text('---\nsince: x\n---\n# Source: rules\n\n## Rules\n- Stays small: reason.\n')
        self.assertIn('rules.md has front matter', self.check(FORMAT).stdout)
        rules.write_text('# Source: rules\n\n## Rules\n- no reason here\n')
        self.assertIn('must read: - <rule>: <reason>', self.check(FORMAT).stdout)
        rules.write_text('# Source: rules\n\n## Rules\n- Stays small: reason.\n\n## Violations\n- x\n')
        self.assertIn('unknown section "## Violations"', self.check(FORMAT).stdout)
        rules.write_text('# Source: rules\n\n## Rules\n- Stays small: reason.\n\n## Breaches\n')
        self.assertIn('"## Breaches" in rules.md is empty; remove it or add an entry', self.check(FORMAT).stdout)
        rules.write_text('# Source: rules\n\n## Rules\n- Stays small: reason.\n\n## Breaches\n- not a breach\n')
        self.assertIn('must read: - <commit> <path>', self.check(FORMAT).stdout)
        rules.write_text('# Source: rules\n\n## Rules\n- Stays small: reason.\n\n## Breaches\n'
                         + '- ' + self.initial[:7] + ' src/a: reuses state; breaks "Stays small".\n')
        self.assertEqual(self.check(FORMAT).returncode, 0, self.check(FORMAT).stdout)

    def test_links_are_symmetric(self):
        self.module('a', links='inputs: none\noutputs:\n  - .ir/mods/b\n', paths=('src/a',))
        self.module('b', links='inputs: none\noutputs: none\n', paths=('src/nested/',))
        out = self.check(FORMAT).stdout
        self.assertIn("does not list '.ir/mods/a' in inputs", out)
        self.module('b', links='inputs:\n  - .ir/mods/a\noutputs: none\n', paths=('src/nested/',))
        self.assertEqual(self.check(FORMAT).returncode, 0, self.check(FORMAT).stdout)
        self.module('c', links='inputs:\n  - .ir/mods/missing\noutputs: none\n', paths=('src/c',))
        self.put('src/c', 'c')
        self.assertIn('is not a module folder', self.check(FORMAT).stdout)

    def test_clean_format_listing(self):
        self.module()
        self.assertEqual(self.check(FORMAT).returncode, 0, self.check(FORMAT).stdout)


if __name__ == '__main__':
    unittest.main()
