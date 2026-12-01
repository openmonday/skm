#!/usr/bin/env python3
"""Compare changed files with the module sections of .ir/issues/<slug>/spec.md. Never modifies files.

drift:   paths named in spec.md or interface.md that changed between Base and HEAD.
changes: files changed in a diff, and those outside the issue's modules.
"""
import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

PROG = Path(sys.argv[0]).name


class Fatal(Exception):
    """The check cannot run; the message says what to fix."""


def git(*args):
    result = subprocess.run(['git', *args], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode:
        raise Fatal(f'git {" ".join(args)} failed: {result.stderr.decode().strip()}')
    return result.stdout.decode()


def use_color(stream=None):
    stream = stream or sys.stdout
    force = os.environ.get('FORCE_COLOR')
    if force:
        return force != '0'
    return not os.environ.get('NO_COLOR') and stream.isatty() and os.environ.get('TERM') != 'dumb'


def style(text, code):
    """Emphasize text only on a color-capable terminal."""
    if use_color(sys.stdout):
        return f'\033[{code}m{text}\033[0m'
    return text


def parse(*files):
    """Return (Base, module paths, all paths named in the issue files)."""
    base, section, change, named, in_block = '', '', [], [], False
    for line in '\n'.join(f.read_text(encoding='utf-8') for f in files if f.is_file()).splitlines():
        stripped = line.strip()
        m = re.fullmatch(r'Base:\s*(\S+)', stripped)
        if m and not base:
            base = m.group(1)
        if line.startswith('## '):
            section, in_block = line[3:].strip(), False
        elif stripped.startswith('```'):
            in_block = not in_block
        elif stripped.startswith('Files:') and section not in ('Boundary', 'Dependency chain'):
            paths = re.findall(r'`([^`]+)`', stripped)
            change += paths
            named += paths
        elif section == 'Boundary' and (m := re.fullmatch(r'- `[^`]+` \(`([^`]+)`\): .*', stripped)):
            named.append(m.group(1))
        elif section == 'Dependency chain' and in_block:
            named += re.findall(r'\(([^()\s]+)\)\s*$', stripped)
    if not change:
        raise Fatal(f'{files[0]} lists no module files; write each path in backticks on a "Files:" line')
    return base, change, list(dict.fromkeys(named))


def covers(paths, file):
    return any(file == p or (p.endswith('/') and file.startswith(p)) for p in paths)


def changed(diff, untracked):
    files = git('diff', '--name-only', '-z', *diff).split('\0')
    if untracked:
        files += git('ls-files', '--others', '--exclude-standard', '-z').split('\0')
    return sorted({f for f in files if f})


def show(title, files, mark, code):
    print(style(title, '1') + ' ' + style(f'({len(files)})', '2'))
    for f in files:
        print(f'  {style(mark, code)} {f}')
    if not files:
        print('  ' + style('(none)', '2'))


def run():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter,
                                     epilog="Exit 0: nothing outside the issue's modules. 1: some files are. 2: cannot run.")
    parser.add_argument('mode', choices=('drift', 'changes'))
    parser.add_argument('slug', help='issue folder under .ir/issues/')
    parser.add_argument('diff', nargs='?', help='changes: a commit (compared with the working tree, '
                        'including untracked files) or a range such as main...branch')
    args = parser.parse_args()
    try:
        common = Path(git('rev-parse', '--path-format=absolute', '--git-common-dir').strip())
        top = Path(git('rev-parse', '--show-toplevel').strip())
    except Fatal:
        raise Fatal('not inside a Git repository; run from the project or its worktree')
    os.chdir(top)
    folder = common.parent / '.ir/issues' / args.slug
    if not (folder / 'spec.md').is_file():
        raise Fatal(f'{folder / "spec.md"} does not exist')
    base, change, named = parse(folder / 'spec.md', folder / 'interface.md')
    if args.mode == 'drift':
        if not re.fullmatch(r'[0-9a-f]{7,64}', base):
            raise Fatal('spec.md has no Base: commit hash')
        files = changed([base, 'HEAD', '--', *(':(literal)' + p for p in named)], False)
        outside = [f for f in files if not covers(change, f)]
        show("Changed in the issue's modules", [f for f in files if covers(change, f)], '•', '2')
        print()
        show("Changed outside the issue's modules", outside, '!', '33')
        if outside:
            print('\n  ' + style('Read the boundary entries for these paths and correct them in interface.md.', '2'))
        return 1 if outside else 0
    if not args.diff:
        parser.error('changes needs a commit or range')
    files = changed([args.diff], '..' not in args.diff)
    outside = [f for f in files if not covers(change, f)]
    show("Changed in the issue's modules", [f for f in files if covers(change, f)], '✔', '32')
    print()
    show("Changed outside the issue's modules", outside, '✘', '31')
    if outside:
        print('\n  ' + style('Revert changes outside the issue\'s modules or update the spec.', '2'))
    return 1 if outside else 0


if __name__ == '__main__':
    try:
        sys.exit(run())
    except Fatal as e:
        message = str(e)
    except (OSError, UnicodeError) as e:
        message = f'unexpected failure: {e}'
    print(f'{PROG}: {message}', file=sys.stderr)
    sys.exit(2)
