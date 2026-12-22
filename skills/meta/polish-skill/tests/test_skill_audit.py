import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts/skill_audit.py'


def audit(body, files=()):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / 'demo'
        (root / 'references').mkdir(parents=True)
        for name in files:
            (root / 'references' / name).write_text('# Reference\n')
        (root / 'SKILL.md').write_text(f'---\nname: demo\ndescription: Demo.\n---\n\n{body}\n')
        return subprocess.run([sys.executable, str(SCRIPT), str(root)], capture_output=True, text=True)


class PointerPlacementTests(unittest.TestCase):
    def test_flags_a_pointer_loaded_before_the_first_step(self):
        body = 'Read [the format](references/format.md) first.\n\n## 1. Write\n\nWrite it.'
        result = audit(body, ['format.md'])
        self.assertEqual(result.returncode, 1)
        self.assertIn('Pointers loaded up front (1)', result.stdout)

    def test_accepts_a_pointer_inside_the_step_that_needs_it(self):
        body = '## 1. Audit\n\nRun the audit.\n\n## 2. Write\n\nRead [the format](references/format.md) before writing.'
        result = audit(body, ['format.md'])
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn('Pointers loaded up front (0)', result.stdout)

    def test_accepts_conditional_pointers_and_table_rows(self):
        body = '\n'.join([
            'When the input has tables, read [tables](references/tables.md).',
            '',
            '| Kind | Reference |',
            '| --- | --- |',
            '| lab | [references/lab.md](references/lab.md) |',
        ])
        result = audit(body, ['tables.md', 'lab.md'])
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn('Pointers loaded up front (0)', result.stdout)


class StepSizeTests(unittest.TestCase):
    def test_lists_the_word_count_of_each_numbered_step(self):
        body = '# Title\n\nIntro words.\n\n## 1. Audit\n\nOne two three.\n\n## 2. Write\n\nFour five.\n\n## Report\n\nSix.'
        result = audit(body)
        self.assertIn('Steps (2)', result.stdout)
        self.assertIn('1. Audit', result.stdout)
        self.assertIn('2. Write', result.stdout)
        self.assertNotIn('Report', result.stdout.split('Steps (2)')[1])

    def test_ignores_numbered_headings_inside_fenced_code_blocks(self):
        body = '\n'.join([
            '## 1. Real',
            '',
            '```markdown',
            '## 1. Fake',
            '## 2. Also fake',
            '```',
            '',
            '## 2. Second',
            '',
            'Done.',
        ])
        result = audit(body)
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn('Steps (2)', result.stdout)
        self.assertIn('1. Real', result.stdout)
        self.assertIn('2. Second', result.stdout)
        self.assertNotIn('Fake', result.stdout)


if __name__ == '__main__':
    unittest.main()
