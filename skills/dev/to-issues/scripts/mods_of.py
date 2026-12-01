#!/usr/bin/env python3
"""List the .ir/mods/ interface.md and rules.md files that cover each given file. Never modifies files."""
import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

PROG = Path(sys.argv[0]).name
MODULE_FIELDS = {'files', 'since', 'inputs', 'outputs'}


def git(*args):
    return subprocess.run(['git', *args], stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True).stdout


def use_color(stream=None):
    stream = stream or sys.stdout
    force = os.environ.get('FORCE_COLOR')
    if force:
        return force != '0'
    return not os.environ.get('NO_COLOR') and stream.isatty() and os.environ.get('TERM') != 'dumb'


def style(text, code, stream=None):
    """Emphasize text only on a color-capable terminal."""
    if use_color(stream):
        return f'\033[{code}m{text}\033[0m'
    return text


def show(path):
    return path if path.isprintable() and path.strip() == path else repr(path)


def valid_path(path):
    parts = path.rstrip('/').split('/')
    return bool(path) and not path.startswith('/') and not any(p in ('', '.', '..') for p in parts) and not any(c in path for c in '*?[]\\')


def parse_files(lines):
    """Return the files list from interface.md's deliberately limited front matter syntax."""
    if not lines or lines[0] != '---' or '---' not in lines[1:]:
        raise ValueError('front matter is missing or unclosed')
    fields, paths, current = set(), [], None
    for line in lines[1:lines.index('---', 1)]:
        m = re.fullmatch(r'(files|since|inputs|outputs):(?:\s+(.*))?', line)
        item = re.fullmatch(r'  - (.+)', line)
        if m:
            key, value = m.group(1), m.group(2) or ''
            if key in fields:
                raise ValueError(f'{key} appears more than once')
            fields.add(key)
            if key == 'files' and value:
                raise ValueError('files must be a block list')
            current = None if key == 'since' else key
        elif item and current:
            if current == 'files':
                paths.append(item.group(1))
        else:
            raise ValueError(f'unsupported front matter line {line!r}')
    if fields != MODULE_FIELDS or not paths:
        raise ValueError('front matter needs files, since, inputs, and outputs')
    bad = [p for p in paths if not valid_path(p)]
    if bad:
        raise ValueError(f'files entry {bad[0]!r} is not a literal project-relative path')
    return paths


def scan(root, directory):
    """Return (module folder label, files list) pairs and the problems that skipped module folders."""
    modules, problems = [], []
    # Do not follow symbolic links: they could point outside the map.
    for current, dirs, names in os.walk(directory, followlinks=False, onerror=lambda e: problems.append(str(e))):
        base = Path(current)
        for name in sorted(dirs):
            if (base / name).is_symlink():
                problems.append(f'{(base / name).relative_to(root)}: symbolic-link folder skipped')
        dirs[:] = sorted(d for d in dirs if not (base / d).is_symlink())
        label = str(base.relative_to(root))
        if 'interface.md' not in names:
            continue
        module_file = base / 'interface.md'
        if module_file.is_symlink():
            problems.append(f'{label}/interface.md: symbolic-link file skipped')
            continue
        try:
            modules.append((label, parse_files(module_file.read_text(encoding='utf-8').splitlines())))
        except (OSError, UnicodeError, ValueError) as e:
            problems.append(f'{label}/interface.md: {e}')
    return modules, problems


def main():
    parser = argparse.ArgumentParser(
        description=__doc__,
        epilog='Paths are literal and relative to the project root. Exit 1 means some module folders '
               'were unreadable, so the results may be incomplete; 2 means the query could not run.')
    parser.add_argument('files', nargs='+', metavar='file', help='project-root-relative file path')
    args = parser.parse_args()
    for path in args.files:
        if not valid_path(path) or path.endswith('/'):
            parser.error(f'{path!r} is not a project-relative file path')
    try:
        root = Path(os.fsdecode(git('rev-parse', '--show-toplevel').strip()))
    except subprocess.CalledProcessError:
        print(f'{PROG}: not inside a Git repository; run from the project', file=sys.stderr)
        return 2
    ir = root / '.ir'
    if (ir.exists() or ir.is_symlink()) and not ir.is_dir():
        print(f'{PROG}: .ir must be a directory', file=sys.stderr)
        return 2
    directory = ir / 'mods'
    if directory.is_symlink() or (directory.exists() and not directory.is_dir()):
        print(f'{PROG}: .ir/mods must be a real directory', file=sys.stderr)
        return 2
    modules, problems = scan(root, directory) if directory.exists() else ([], [])
    for i, query in enumerate(args.files):
        if i:
            print()
        found = [label for label, paths in modules
                 if any((query == p and not p.endswith('/')) or query.startswith(p.rstrip('/') + '/') for p in paths)]
        print(style(show(query), '1'))
        for label in sorted(found):
            print('  ' + f'{label}/interface.md')
            print('  ' + f'{label}/rules.md')
        if not found:
            print('  ' + style('(no module folder)', '2'))
    for problem in problems:
        print(f'{PROG}: {problem}', file=sys.stderr)
    if problems:
        print(f'{PROG}: results may be incomplete; fix the module folders above and rerun', file=sys.stderr)
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
