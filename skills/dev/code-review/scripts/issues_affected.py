#!/usr/bin/env python3
"""List the unfinished issues whose spec.md or interface.md names a file changed in a diff. Never modifies files."""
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


def status(spec):
    for line in spec.read_text(encoding='utf-8').splitlines():
        if line.startswith('## '):
            break
        m = re.fullmatch(r'Status:\s*(\S+)', line.strip())
        if m:
            return m.group(1)
    return ''


def named_paths(*files):
    """Map each path named in the issue files to 'module' or 'boundary'."""
    paths, section, in_block = {}, '', False
    for line in '\n'.join(f.read_text(encoding='utf-8') for f in files if f.is_file()).splitlines():
        stripped = line.strip()
        if line.startswith('## '):
            section, in_block = line[3:].strip(), False
        elif stripped.startswith('```'):
            in_block = not in_block
        elif stripped.startswith('Files:') and section not in ('Boundary', 'Dependency chain'):
            for p in re.findall(r'`([^`]+)`', stripped):
                paths[p] = 'module'
        elif section == 'Boundary' and (m := re.fullmatch(r'- `[^`]+` \(`([^`]+)`\): .*', stripped)):
            paths.setdefault(m.group(1), 'boundary')
        elif section == 'Dependency chain' and in_block:
            for p in re.findall(r'\(([^()\s]+)\)\s*$', stripped):
                paths.setdefault(p, 'module' if stripped.startswith('*') else 'boundary')
    return paths


def run():
    parser = argparse.ArgumentParser(
        description=__doc__,
        epilog='Unfinished means Status pending or in-progress. Exit 0: none affected. 1: some are. 2: cannot run.')
    parser.add_argument('slug', help='the issue being reviewed; it is left out of the results')
    parser.add_argument('diff', help='a range such as main...issue/<slug>')
    args = parser.parse_args()
    try:
        root = Path(git('rev-parse', '--path-format=absolute', '--git-common-dir').strip()).parent
    except Fatal:
        raise Fatal('not inside a Git repository; run from the project')
    issues_dir = root / '.ir/issues'
    if not issues_dir.is_dir():
        raise Fatal('.ir/issues is not a directory')
    os.chdir(root)
    changed = [f for f in git('diff', '--name-only', '-z', args.diff).split('\0') if f]
    affected = []
    for folder in sorted(p for p in issues_dir.iterdir() if p.is_dir() and p.name != args.slug):
        spec, interface = folder / 'spec.md', folder / 'interface.md'
        if not spec.is_file() or status(spec) not in ('pending', 'in-progress'):
            continue
        named = named_paths(spec, interface)
        hits = sorted({(f, where) for f in changed for p, where in named.items()
                       if f == p or (p.endswith('/') and f.startswith(p))})
        if hits:
            affected.append((folder.name, status(spec), hits))
    if not affected:
        noun = 'file' if len(changed) == 1 else 'files'
        print(style('✔', '32') + f' no unfinished issue names the {len(changed)} changed {noun}')
        return 0
    print(style('Affected issues', '1') + ' ' + style(f'({len(affected)})', '2'))
    for slug, state, hits in affected:
        print(f'  {style("!", "33")} {style(slug, "1")}  {style(state, "2")}')
        hit_w = max(len(f) for f, _ in hits)
        for f, where in hits:
            print(f'    {f.ljust(hit_w)}  {style(where, "2")}')
    return 1


if __name__ == '__main__':
    try:
        sys.exit(run())
    except Fatal as e:
        message = str(e)
    except (OSError, UnicodeError) as e:
        message = f'unexpected failure: {e}'
    print(f'{PROG}: {message}', file=sys.stderr)
    sys.exit(2)
