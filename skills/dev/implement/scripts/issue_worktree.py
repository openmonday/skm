#!/usr/bin/env python3
"""Find or create the git worktree on an issue's Branch:, and print its path, branch, and review base."""
import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

PROG = Path(sys.argv[0]).name


class Fatal(Exception):
    """The script cannot run; the message says what to fix."""


def git(*args, cwd=None):
    result = subprocess.run(['git', *args], cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode:
        raise Fatal(f'git {" ".join(args)} failed: {result.stderr.decode().strip()}')
    return result.stdout.decode().strip()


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


def run():
    parser = argparse.ArgumentParser(description=__doc__,
                                     epilog='New worktrees go to ../<repo>-<issue-slug>, branching from the main '
                                            "repository's HEAD when the branch does not exist. Exit 2: cannot run.")
    parser.add_argument('slug', help='issue folder under .ir/issues/')
    args = parser.parse_args()
    try:
        root = Path(git('rev-parse', '--path-format=absolute', '--git-common-dir')).parent
    except Fatal:
        raise Fatal('not inside a Git repository; run from the project')
    spec = root / '.ir/issues' / args.slug / 'spec.md'
    if not spec.is_file():
        raise Fatal(f'{spec} does not exist')
    branch = ''
    for line in spec.read_text(encoding='utf-8').splitlines():
        m = re.fullmatch(r'Branch:\s*(\S+)', line.strip())
        if m:
            branch = m.group(1)
            break
    if not branch or '<' in branch:
        raise Fatal(f'{spec} has no Branch:')
    git('check-ref-format', '--branch', branch)

    path, state = None, 'reused'
    current = None
    for line in git('worktree', 'list', '--porcelain', cwd=root).splitlines():
        if line.startswith('worktree '):
            current = line[len('worktree '):]
        elif line == f'branch refs/heads/{branch}':
            path = Path(current)
    if path is None:
        path = root.parent / f'{root.name}-{args.slug}'
        if path.exists():
            raise Fatal(f'{path} exists but is not a worktree on {branch}; move it aside and rerun')
        exists = subprocess.run(['git', 'show-ref', '--verify', '-q', f'refs/heads/{branch}'], cwd=root).returncode == 0
        git('worktree', 'add', '-q', str(path), branch, cwd=root) if exists else \
            git('worktree', 'add', '-q', '-b', branch, str(path), 'HEAD', cwd=root)
        state = 'created'
    base = git('rev-parse', 'HEAD', cwd=path)
    icon, color = ('✔', '32') if state == 'created' else ('↻', '36')
    print(f'{style(icon, color)} {style(state, color)} {style("worktree", "1")}')
    for label, value in (('path', path), ('branch', branch), ('review base', base)):
        print(f'  {style(label, "2")}{" " * (11 - len(label))}  {value}')
    return 0


if __name__ == '__main__':
    try:
        sys.exit(run())
    except Fatal as e:
        message = str(e)
    except OSError as e:
        message = f'unexpected failure: {e}'
    print(f'{PROG}: {message}', file=sys.stderr)
    sys.exit(2)
