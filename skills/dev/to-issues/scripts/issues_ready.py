#!/usr/bin/env python3
"""Check the issues under .ir/issues/ and show which are ready to start. Never modifies files."""
import argparse
import graphlib
import os
import re
import subprocess
import sys
from pathlib import Path

PROG = Path(sys.argv[0]).name
STATUSES = ('pending', 'in-progress', 'done', 'dropped')
ENTRY = re.compile(r'- `([^`]+)` \(`([^`]+)`\): \S.*')
FIXED_SECTIONS = ('Goal', 'Open questions', 'Verification')
MODULE_PARTS = ('Changes', 'Cases', 'Rules')
MODULE_FIELDS = ('Files',)

class Fatal(Exception):
    """The check cannot run; the message says what to fix."""


def git(*args, cwd=None):
    return subprocess.run(['git', *args], cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                          check=True).stdout.decode().strip()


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


def main_root():
    """Return the main repository's root, also when run inside a linked worktree."""
    try:
        common = Path(git('rev-parse', '--path-format=absolute', '--git-common-dir'))
    except subprocess.CalledProcessError:
        raise Fatal('not inside a Git repository; run from the project')
    return common.parent


def header(text):
    """Return the metadata lines above the first section heading."""
    fields = {}
    for line in text.splitlines():
        if line.startswith('## '):
            break
        m = re.fullmatch(r'(Status|Blocked by|Branch|Base):\s*(.*)', line.strip())
        if m and m.group(1) not in fields:
            fields[m.group(1)] = m.group(2).strip()
    return fields


def sections(text):
    """Map each '## ' heading to its lines."""
    result, current = {}, None
    for line in text.splitlines():
        if line.startswith('## '):
            current = line[3:].strip()
            result[current] = []
        elif current:
            result[current].append(line)
    return result


def blocks(lines):
    """Map each '### ' heading to its lines, and the lines before the first one to ''."""
    result, current = {'': []}, ''
    for line in lines:
        if line.startswith('### '):
            current = line[4:].strip()
            result[current] = []
        else:
            result[current].append(line)
    return result


def items(lines):
    return [line.strip() for line in lines if line.startswith('- ')]


def check_spec(parts):
    """Return problems with the spec's fixed sections and its module sections."""
    problems = [f'spec.md needs "## {s}"' for s in FIXED_SECTIONS if s not in parts]
    for s in ('Goal', 'Open questions'):
        if s in parts and not any(line.strip() for line in parts[s]):
            problems.append(f'"## {s}" in spec.md is empty' + ('; write None when there is nothing' if s == 'Open questions' else ''))
    if 'Verification' in parts:
        v_lines = parts['Verification']
        if not any(line.strip() for line in v_lines):
            problems.append('"## Verification" in spec.md is empty; write Commit: pending and "- [ ] `<check>`" items')
        else:
            if not any(re.fullmatch(r'Commit:\s*\S+', line.strip()) for line in v_lines):
                problems.append('"## Verification" in spec.md needs a "Commit:" line (e.g. Commit: pending)')
            v_items = items(v_lines)
            for line in v_items:
                if not re.fullmatch(r'- \[[ x]\] \S.*', line):
                    problems.append(f'Verification item {line!r} in spec.md must read: - [ ] `<check>` or - [x] `<check>`: <result>')
            if not any(re.fullmatch(r'- \[[ x]\] \S.*', line) for line in v_items):
                problems.append('"## Verification" in spec.md needs at least one "- [ ] `<check>`" item')
    modules = {name: blocks(lines) for name, lines in parts.items() if name not in FIXED_SECTIONS}
    if not modules:
        problems.append('spec.md has no "## <module>" section')
    for module, subs in modules.items():
        where = f'"## {module}" in spec.md'
        for field in MODULE_FIELDS:
            if not any(re.match(field + r':\s*\S', line) for line in subs['']):
                problems.append(f'{where} needs a "{field}:" line')
        for sub in subs:
            if sub and sub not in MODULE_PARTS:
                problems.append(f'{where} has unknown "### {sub}"; allowed: ' + ', '.join(MODULE_PARTS))
        for sub in MODULE_PARTS:
            if sub not in subs:
                problems.append(f'{where} needs "### {sub}"')
            elif not any(line.strip() for line in subs[sub]):
                problems.append(f'"### {sub}" under {where} is empty' + ('; write None when there is nothing' if sub == 'Rules' else ''))
        for line in items(subs.get('Changes', [])):
            if not ENTRY.fullmatch(line):
                problems.append(f'Changes entry {line!r} under {where} must read: - `<signature>` (`<path>`): <behavior>')
        for line in items(subs.get('Rules', [])):
            if re.fullmatch(r'- \[(?:add|remove)\] .+?: \S.*', line):
                continue
            if re.fullmatch(r'- \[replace\] .+?: \S.* -> replaces: \S.*', line):
                continue
            problems.append(
                f'Rules line {line!r} under {where} must read: '
                '- [add] <rule>: <reason>, - [replace] <new rule>: <reason> -> replaces: <old rule>, or - [remove] <old rule>: <reason>'
            )
    return problems, set(modules)


def check_interface(parts, changed):
    """Return problems with Boundary blocks and dependency-chain nodes."""
    problems = []
    boundary = {m: lines for m, lines in blocks(parts.get('Boundary', [])).items() if m}
    for module, lines in boundary.items():
        for line in items(lines):
            if not ENTRY.fullmatch(line):
                problems.append(f'Boundary entry {line!r} under "### {module}" must read: - `<signature>` (`<path>`): <behavior>')
    entries = {m: [e.group(1) for e in map(ENTRY.fullmatch, items(lines)) if e] for m, lines in boundary.items()}
    inside, nodes = False, []
    for line in parts.get('Dependency chain', []):
        if line.strip().startswith('```'):
            inside = not inside
        elif inside and line.strip():
            nodes.append(line.strip())
    if not nodes:
        problems.append('interface.md has no nodes in a dependency chain code block')
    for node in nodes:
        m = re.fullmatch(r'(\*\s*)?([^:*]+?):\s*(\S+)(?:\s*\(.*\))?', node)
        if not m:
            problems.append(f'chain node {node!r} is not "<module>: <symbol> (<path>)"')
            continue
        module, symbol = m.group(2).strip(), m.group(3)
        if m.group(1):
            if module not in changed:
                problems.append(f'chain node {node!r} has no "## {module}" in spec.md')
        elif module not in entries:
            problems.append(f'chain node {node!r} has no "### {module}" under Boundary')
        elif not any(re.search(r'(?<![\w$])' + re.escape(symbol) + r'(?![\w$])', sig) for sig in entries[module]):
            problems.append(f'chain node {node!r} has no entry for {symbol!r} under "### {module}" in Boundary')
    return problems


def load(root):
    issues_dir = root / '.ir/issues'
    if not issues_dir.is_dir():
        raise Fatal('.ir/issues is not a directory; set up the .ir workspace, then rerun')
    issues = {}
    for folder in sorted(p for p in issues_dir.iterdir() if p.is_dir()):
        spec, interface = folder / 'spec.md', folder / 'interface.md'
        if not spec.is_file():
            continue
        spec_text = spec.read_text(encoding='utf-8')
        fields = header(spec_text)
        questions = [l for l in sections(spec_text).get('Open questions', []) if l.startswith('- ')]
        problems = []
        status = fields.get('Status', '')
        if status not in STATUSES:
            problems.append(f'Status {status!r} is not one of {", ".join(STATUSES)}')
        blocked = fields.get('Blocked by')
        blockers = [] if blocked in (None, '', 'None') else [b.strip() for b in blocked.split(',') if b.strip()]
        if blocked is None:
            problems.append('Blocked by: is missing; write None or issue slugs')
        branch = fields.get('Branch', '')
        if branch != f'issue/{folder.name}':
            problems.append(f'Branch: is {branch!r}; write issue/{folder.name}')
        base = fields.get('Base', '')
        if not re.fullmatch(r'[0-9a-f]{40}|[0-9a-f]{64}', base):
            problems.append('Base: is not a full commit hash')
        elif subprocess.run(['git', 'cat-file', '-e', base + '^{commit}'], cwd=root,
                            stderr=subprocess.DEVNULL).returncode:
            problems.append(f'Base {base[:12]} is not a commit in this repository')
        spec_problems, changed = check_spec(sections(spec_text))
        problems += spec_problems
        if not interface.is_file():
            problems.append('interface.md is missing')
        else:
            problems += check_interface(sections(interface.read_text(encoding='utf-8')), changed)
        issues[folder.name] = {'status': status, 'blockers': blockers, 'branch': branch, 'problems': problems,
                               'questions': len(questions)}
    for slug, issue in issues.items():
        for b in issue['blockers']:
            if b not in issues:
                issue['problems'].append(f'blocker {b!r} has no .ir/issues/{b}/spec.md')
    sorter = graphlib.TopologicalSorter({s: [b for b in i['blockers'] if b in issues] for s, i in issues.items()})
    try:
        sorter.prepare()
    except graphlib.CycleError as e:
        cycle = e.args[1]
        for slug in set(cycle):
            issues[slug]['problems'].append('blocker cycle: ' + ' -> '.join(cycle))
    return issues


def readiness(issues, slug):
    issue = issues[slug]
    if issue['status'] in ('done', 'dropped'):
        return ''
    waiting = [b for b in issue['blockers'] if issues.get(b, {}).get('status') != 'done']
    reasons = [f'open questions ({issue["questions"]})'] if issue['questions'] else []
    reasons += ['blocked by ' + ', '.join(waiting)] if waiting else []
    return '; '.join(reasons) or 'ready'


def run():
    parser = argparse.ArgumentParser(
        description=__doc__,
        epilog='Exit 0: all shown issues are valid (and, with a slug, ready). 1: problems or not ready. 2: cannot run.')
    parser.add_argument('slug', nargs='?', help='check one issue and whether it can start')
    args = parser.parse_args()
    root = main_root()
    issues = load(root)
    if args.slug and args.slug not in issues:
        raise Fatal(f'.ir/issues/{args.slug}/spec.md does not exist')
    shown = [args.slug] if args.slug else list(issues)
    if not shown:
        print(style('✔', '32') + ' no issues under .ir/issues/')
        return 0
    slug_w = max(len(s) for s in shown)
    status_w = max(len(issues[s]['status']) for s in shown)
    print(style('Issues', '1') + ' ' + style(f'({len(shown)})', '2'))
    for slug in shown:
        issue, state = issues[slug], readiness(issues, slug)
        status = issue['status']
        if issue['problems']:
            mark, name_text, state_text = style('✘', '31'), style(slug, '1'), style(state, '2')
        elif state == 'ready':
            mark, name_text, state_text = style('✔', '32'), style(slug, '1'), style(state, '32')
        elif status in ('done', 'dropped'):
            mark, name_text, state_text = style('•', '2'), style(slug, '2'), ''
        else:
            mark, name_text, state_text = style('•', '2'), slug, style(state, '2')
        name_col = name_text + ' ' * (slug_w - len(slug))
        status_col = style(status, '2') + (' ' * (status_w - len(status)) if state_text else '')
        row_text = f'  {mark} {name_col}  {status_col}'
        if state_text:
            row_text += f'  {state_text}'
        print(row_text)
    problems = [(s, p) for s in shown for p in issues[s]['problems']]
    if problems:
        print('\n' + style('Problems', '1') + ' ' + style(f'({len(problems)})', '2'))
        for slug, problem in problems:
            print(f'  {style("✘", "31")} {style(slug, "1")}{style(":", "2")} {problem}')
    if args.slug and not problems and readiness(issues, args.slug) != 'ready':
        status = issues[args.slug]['status']
        print('\n  ' + style(f'not ready: {readiness(issues, args.slug) or "status is " + status}', '2'))
        return 1
    return 1 if problems else 0


if __name__ == '__main__':
    try:
        sys.exit(run())
    except Fatal as e:
        message = str(e)
    except (OSError, UnicodeError, subprocess.CalledProcessError) as e:
        message = f'unexpected failure: {e}'
    print(f'{PROG}: {message}', file=sys.stderr)
    sys.exit(2)
