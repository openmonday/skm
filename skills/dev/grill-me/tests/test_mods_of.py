import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts/mods_of.py'


class QueryTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        subprocess.run(['git', 'init', '-q', str(self.root)], check=True)

    def module(self, name, paths):
        folder = self.root / '.ir/mods' / name
        folder.mkdir(parents=True, exist_ok=True)
        (folder / 'interface.md').write_text('---\nfiles:\n' + ''.join('  - ' + x + '\n' for x in paths)
                                          + 'since: abc1234\ninputs: none\noutputs: none\n---\n# Title\n')
        (folder / 'rules.md').write_text('# Title: rules\n\n## Rules\n- Keep: reason.\n')

    def query(self, *paths):
        return subprocess.run(['python3', str(SCRIPT), *paths], cwd=self.root, text=True, capture_output=True)

    def test_nested_exact_directory_multiple_and_prefix(self):
        self.module('module/one', ['src/a', 'lib/'])
        self.module('two', ['src/'])
        r = self.query('src/a', 'src/nested/file', 'src2/file', 'lib/new')
        self.assertEqual(r.returncode, 0, r.stderr)
        out = r.stdout
        self.assertIn('src/a\n  .ir/mods/module/one/interface.md\n  .ir/mods/module/one/rules.md\n', out)
        self.assertIn('src/a\n  .ir/mods/module/one/interface.md\n  .ir/mods/module/one/rules.md\n', out)
        self.assertIn('\n\nsrc/nested/file\n  .ir/mods/two/interface.md\n', out)
        self.assertNotIn('\x1b', out)
        self.assertIn('src2/file\n  (no module folder)\n', out)
        self.assertIn('lib/new\n  .ir/mods/module/one/interface.md\n', out)

    def test_missing_invalid_and_incomplete(self):
        self.assertIn('(no module folder)', self.query('new/file').stdout)
        for path in ('../x', '/x', 'a/./b', 'a//b', 'x*', 'foo/'):
            self.assertEqual(self.query(path).returncode, 2, path)
        self.module('ok', ['src'])
        (self.root / '.ir/mods/bad').mkdir()
        (self.root / '.ir/mods/bad/interface.md').write_text('broken')
        r = self.query('src/a')
        self.assertEqual(r.returncode, 1)
        self.assertIn('.ir/mods/ok/interface.md', r.stdout)
        self.assertIn('incomplete', r.stderr)

    def test_standalone_script_copy(self):
        self.module('module/one', ['src/'])
        standalone = self.root / 'standalone' / 'mods_of.py'
        standalone.parent.mkdir()
        standalone.write_bytes(SCRIPT.read_bytes())
        result = subprocess.run(['python3', '-I', str(standalone), 'src/file'],
                                cwd=self.root, text=True, capture_output=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('.ir/mods/module/one/interface.md', result.stdout)

    def test_symlink_module_file_and_folder(self):
        self.module('ok', ['src'])
        base = self.root / '.ir/mods'
        (base / 'linked').symlink_to(base / 'ok', target_is_directory=True)
        linked = base / 'other'
        linked.mkdir()
        (linked / 'interface.md').symlink_to(base / 'ok/interface.md')
        r = self.query('src/a')
        self.assertEqual(r.returncode, 1)
        self.assertIn('symbolic-link', r.stderr)
        self.assertIn('.ir/mods/ok/interface.md', r.stdout)

    def test_symlink_desk_directory(self):
        with tempfile.TemporaryDirectory() as shared:
            shared_ir = Path(shared) / '.ir'
            (shared_ir / 'mods/ok').mkdir(parents=True)
            (shared_ir / 'mods/ok/interface.md').write_text('---\nfiles:\n  - src/\nsince: abc1234\ninputs: none\noutputs: none\n---\n# Title\n')
            (self.root / '.ir').symlink_to(shared_ir, target_is_directory=True)
            r = self.query('src/a')
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertIn('.ir/mods/ok/interface.md', r.stdout)

    def test_broken_symlink_ir(self):
        (self.root / '.ir').symlink_to(self.root / 'missing-ir', target_is_directory=True)
        r = self.query('src/a')
        self.assertEqual(r.returncode, 2)
        self.assertIn('.ir must be a directory', r.stderr)


if __name__ == '__main__':
    unittest.main()
