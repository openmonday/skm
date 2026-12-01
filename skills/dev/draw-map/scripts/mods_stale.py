#!/usr/bin/env python3
"""Report module folders whose since is not the newest commit of their files. Never modifies files."""
import os
import re
import shlex
import subprocess
import sys
from pathlib import Path

PROG = Path(sys.argv[0]).name
MODULE_FILES = ('interface.md', 'rules.md')
MODULE_FIELDS = ('files', 'since', 'inputs', 'outputs')
MODULE_SECTIONS = ('Role', 'Interface')
MAX_ENTRIES = 40
MAX_RULES_LINES = 60
RULES_SECTIONS = ('Rules', 'Breaches')
SEGMENT = re.compile(r'[a-z]+(?:-[a-z]+)*')
BREACH = re.compile(r'- [0-9a-fA-F]{7,64} \S+: .+; breaks ".+"\.?')
ENTRY = re.compile(r'- `[^`]+` \(`([^`]+)`\): \S.*')


class Fatal(Exception):
    """The check cannot run; the message says what to fix."""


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


def heading(title, count):
    print(style(title, '1') + ' ' + style(f'({count})', '2'))


def ok(message):
    print(style('✔', '32') + ' ' + message)


def row(symbol, code, target, note=''):
    print('  ' + style(symbol, code) + ' ' + target + (f'  {note}' if note else ''))


def hint(message):
    print('\n  ' + style(message, '2'))


def valid_path(path):
    parts = path.rstrip('/').split('/')
    return bool(path) and not path.startswith('/') and not any(p in ('', '.', '..') for p in parts) and not any(c in path for c in '*?[]\\')


def new_record(name, issues=None):
    """One map entry: a module folder, or a stray entry that the map must not contain."""
    return {'name': name, 'issues': issues or [], 'parsed': False, 'since': '', 'paths': [],
            'matches': set(), 'inputs': [], 'outputs': []}


def load_project():
    """Return the project root, its eligible files, and one record per map entry, or raise Fatal."""
    try:
        root = Path(os.fsdecode(git('rev-parse', '--show-toplevel').strip()))
    except subprocess.CalledProcessError:
        raise Fatal('not inside a Git repository; run from the project')
    os.chdir(root)
    try:
        git('rev-parse', '--verify', '-q', 'HEAD^{commit}')
    except subprocess.CalledProcessError:
        raise Fatal('HEAD has no commit; make an initial commit, then rerun')
    mods_dir = root / '.ir/mods'
    if not mods_dir.is_dir():
        raise Fatal('.ir/mods is not a directory; create it, then rerun')
    raw = git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
    files = sorted({os.fsdecode(p) for p in raw.split(b'\0') if p})
    records = scan_mods(root, mods_dir, files)
    link_modules(records)
    return root, files, records


def scan_mods(root, mods_dir, files):
    """Return one record per module folder and per stray entry under .ir/mods."""
    records = []
    # Do not follow symbolic links: they could point outside the map.
    for current, dirs, names in os.walk(mods_dir):
        base = Path(current)
        for name in sorted(dirs):
            if (base / name).is_symlink():
                records.append(new_record(str((base / name).relative_to(root)), ['is a symbolic link; replace it with a real folder']))
        dirs[:] = sorted(d for d in dirs if not (base / d).is_symlink())
        if set(names) & set(MODULE_FILES):
            records.append(check_module_folder(root, mods_dir, base, names, dirs, files))
        else:
            for name in sorted(names):
                records.append(new_record(str((base / name).relative_to(root)), ['sits outside a module folder; move it into one or remove it']))
    return records


def check_module_folder(root, mods_dir, base, names, subdirs, files):
    record = new_record(str(base.relative_to(root)))
    issues = record['issues']
    if any(not SEGMENT.fullmatch(part) for part in base.relative_to(mods_dir).parts):
        issues.append('folder names must be lowercase words joined by hyphens')
    missing = [name for name in MODULE_FILES if name not in names]
    if missing:
        issues.append('lacks ' + ' and '.join(missing))
    extra = sorted(set(names) - set(MODULE_FILES))
    if extra:
        issues.append('has extra files ' + ', '.join(extra) + '; a module folder holds only interface.md and rules.md')
    if subdirs:
        issues.append('has subfolders; a module folder holds only interface.md and rules.md')
    if 'interface.md' in names:
        check_module(base / 'interface.md', record, files)
    if 'rules.md' in names:
        check_rules(base / 'rules.md', record)
    return record


def read_lines(path, name, issues):
    if path.is_symlink():
        issues.append(f'{name} is a symbolic link; replace it with a regular file')
        return None
    try:
        return path.read_text(encoding='utf-8').splitlines()
    except (UnicodeError, OSError) as e:
        issues.append(f'{name} cannot be read as UTF-8: {e}')
        return None


def check_common(lines, name, issues):
    if any(re.match(r'^\s*(?:```|~~~|\d+:)', line) for line in lines):
        issues.append(f'{name} contains a code fence or line-numbered snippet; describe it in prose')


def check_sections(body, name, allowed, required, issues):
    """Return the non-blank lines of each allowed section; report titles, unknown, repeated, missing, and empty sections."""
    found, current = {}, None
    if not any(re.fullmatch(r'# \S.*', line) for line in body):
        issues.append(f'{name} needs a "# Title" line')
    for line in body:
        if line.startswith('## '):
            current = line[3:].strip()
            if current not in allowed:
                issues.append(f'{name} has unknown section "## {current}"; allowed: ' + ', '.join(f'"## {a}"' for a in allowed))
                current = None
            elif current in found:
                issues.append(f'{name} repeats "## {current}"')
                current = None
            else:
                found[current] = []
        elif current is not None and line.strip():
            found[current].append(line)
    for section in required:
        if section not in found:
            issues.append(f'{name} needs "## {section}"')
        elif not found[section]:
            issues.append(f'"## {section}" in {name} is empty')
    for section, lines in found.items():
        if section not in required and not lines:
            issues.append(f'"## {section}" in {name} is empty; remove it or add an entry')
    return found


def parse_front_matter(lines):
    """Parse the deliberately limited front matter syntax: scalar fields and block lists."""
    fields, lists, issues, current = {}, {}, [], None
    for line in lines:
        m = re.fullmatch(r'(files|since|inputs|outputs):(?:\s+(.*))?', line)
        item = re.fullmatch(r'  - (.+)', line)
        if m:
            key, value = m.group(1), m.group(2) or ''
            if key in fields:
                issues.append(f'{key} appears more than once')
            fields[key] = value
            lists[key] = []
            current = None if key == 'since' else key
        elif item and current:
            lists[current].append(item.group(1))
        else:
            issues.append(f'unsupported front matter line {line!r}')
    return fields, lists, issues


def check_module(path, record, files):
    issues = record['issues']
    lines = read_lines(path, 'interface.md', issues)
    if lines is None:
        return
    check_common(lines, 'interface.md', issues)
    if not lines or lines[0] != '---' or '---' not in lines[1:]:
        issues.append('interface.md needs front matter opened and closed by "---"')
        return
    end = lines.index('---', 1)
    fields, lists, front_issues = parse_front_matter(lines[1:end])
    issues.extend('interface.md: ' + issue for issue in front_issues)
    missing = [key for key in MODULE_FIELDS if key not in fields]
    extra = sorted(set(fields) - set(MODULE_FIELDS))
    if missing:
        issues.append('interface.md: front matter lacks ' + ', '.join(missing))
    if extra:
        issues.append('interface.md: front matter has unsupported ' + ', '.join(extra))
    if not re.fullmatch(r'[0-9a-fA-F]{7,64}', fields.get('since', '')):
        issues.append('interface.md: since must be a commit hash of at least 7 hex characters')
    if 'files' in fields:
        entries = lists.get('files', [])
        if fields['files'] or not entries:
            issues.append('interface.md: files must be a block list with at least one "  - path" line')
        for entry in entries:
            if not valid_path(entry):
                issues.append(f'interface.md: files entry {entry!r} must be a literal project-relative path')
                continue
            found = {f for f in files if f == entry or f.startswith(entry.rstrip('/') + '/')}
            if not found:
                issues.append(f'interface.md: files entry {entry!r} matches no file; fix or remove it')
            record['matches'].update(found)
        record['paths'] = entries
    for key in ('inputs', 'outputs'):
        if key not in fields:
            continue
        entries = lists.get(key, [])
        if fields[key] == 'none' and not entries:
            continue
        if fields[key] or not entries:
            issues.append(f'interface.md: {key} must be "none" or a block list with "  - path" lines')
            continue
        for entry in entries:
            if not (entry.startswith('.ir/mods/') and valid_path(entry) and not entry.endswith('/')) or entry == record['name']:
                issues.append(f'interface.md: {key} entry {entry!r} must be another .ir/mods module folder path, without a trailing "/"')
        record[key] = entries
    record['since'] = fields.get('since', '')
    record['parsed'] = not (front_issues or missing or extra)
    found = check_sections(lines[end + 1:], 'interface.md', MODULE_SECTIONS, MODULE_SECTIONS, issues)
    for line in found.get('Interface', []):
        m = ENTRY.fullmatch(line)
        if not m:
            issues.append(f'interface.md: Interface line {line!r} must read: - `<signature>` (`<path>`): <behavior>')
        elif not any(m.group(1) == p or m.group(1).startswith(p.rstrip('/') + '/') for p in record['paths']):
            issues.append(f'interface.md: Interface path {m.group(1)!r} is not covered by files')
    entries = len(found.get('Interface', []))
    if entries > MAX_ENTRIES:
        issues.append(f'interface.md has {entries} Interface entries; keep at most {MAX_ENTRIES} by splitting the module')


def check_rules(path, record):
    issues = record['issues']
    lines = read_lines(path, 'rules.md', issues)
    if lines is None:
        return
    check_common(lines, 'rules.md', issues)
    if len(lines) >= MAX_RULES_LINES:
        issues.append(f'rules.md has {len(lines)} lines; keep it under {MAX_RULES_LINES}')
    if lines and lines[0] == '---':
        issues.append('rules.md has front matter; rules.md has none')
    found = check_sections(lines, 'rules.md', RULES_SECTIONS, ('Rules',), issues)
    for line in found.get('Rules', []):
        if not line.startswith('- ') or ': ' not in line:
            issues.append(f'rules.md: Rules line {line!r} must read: - <rule>: <reason>')
    for line in found.get('Breaches', []):
        if not BREACH.fullmatch(line):
            issues.append(f'rules.md: breach {line!r} must read: - <commit> <path>: <behavior>; breaks "<rule>".')


def link_modules(records):
    """Check that every inputs and outputs entry names a module folder that lists this one back."""
    known = {record['name']: record for record in records}
    for record in records:
        if not record['parsed']:
            continue
        for key, back in (('outputs', 'inputs'), ('inputs', 'outputs')):
            for entry in record[key]:
                target = known.get(entry)
                if target is None:
                    record['issues'].append(f'interface.md: {key} entry {entry!r} is not a module folder')
                elif target['parsed'] and record['name'] not in target[back]:
                    record['issues'].append(f'interface.md: {key} lists {entry!r}, but its interface.md does not list {record["name"]!r} in {back}')


def is_ancestor(ancestor, descendant='HEAD'):
    return subprocess.run(
        ['git', 'merge-base', '--is-ancestor', ancestor, descendant],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    ).returncode == 0


def newest_commit(paths):
    """Return the newest commit on HEAD touching any of the given committed paths."""
    candidates = []
    for i in range(0, len(paths), 200):
        batch = [':(literal)' + p for p in paths[i:i + 200]]
        commit = git('log', '-1', '--format=%H', 'HEAD', '--', *batch).decode().strip()
        if commit and commit not in candidates:
            candidates.append(commit)
    if len(candidates) <= 1:
        return candidates[0] if candidates else ''
    best = candidates[0]
    for candidate in candidates[1:]:
        if is_ancestor(best, candidate):
            best = candidate
        elif not is_ancestor(candidate, best):
            # Neither is an ancestor (merge branches): fall back to commit time.
            t_best = int(git('show', '-s', '--format=%ct', best).decode().strip())
            t_cand = int(git('show', '-s', '--format=%ct', candidate).decode().strip())
            if t_cand > t_best:
                best = candidate
    return best


def run():
    root, files, records = load_project()
    latest_cache, expired, pending, skipped = {}, [], [], []
    for record in records:
        if record['issues']:
            skipped.append(record['name'])
            continue
        commits, committed = set(), []
        for path in sorted(record['matches']):
            if path not in latest_cache:
                latest_cache[path] = git('log', '-1', '--format=%H', 'HEAD', '--', ':(literal)' + path).decode().strip()
            if latest_cache[path]:
                commits.add(latest_cache[path])
                committed.append(path)
            else:
                pending.append((path, record['name']))
        if not commits:
            continue
        expected = next(iter(commits)) if len(commits) == 1 else newest_commit(committed)
        since = record['since']
        try:
            resolved = git('rev-parse', '--verify', '-q', since + '^{commit}').decode().strip()
        except subprocess.CalledProcessError:
            resolved = None
        if resolved == expected:
            continue
        reachable = resolved is not None and is_ancestor(resolved, 'HEAD')
        if resolved is None:
            problem = f'since {since} is not a commit'
        elif not reachable:
            problem = f'since {since} is not reachable from HEAD'
        else:
            problem = f'since {since}'
        review = None
        if reachable:
            paths = ' '.join(shlex.quote(p) for p in record['paths'])
            review = f'git log -p {since}..{expected[:12]} -- {paths}'
        expired.append((record['name'], problem, expected, review))
    if not expired and not skipped:
        ok(f'all {len(records)} module folders are up to date')
    elif expired:
        heading('Expired module folders', len(expired))
        for name, problem, expected, review in expired:
            row('✘', '31', style(name, '1'), style(f'{problem}, expected {expected[:12]}', '2'))
            print('    ' + style('review  ' + (review or 'compare the whole module folder with the code'), '2'))
        hint('Reconcile each module folder with the changes shown, then set since in its interface.md to the expected hash.')
    if pending:
        print()
        heading('Uncommitted covered files', len(pending))
        for path, name in pending:
            row('!', '33', show(path), style(name, '2'))
        hint('These files do not affect since until they are committed.')
    if skipped:
        if expired or pending:
            print()
        heading('Skipped invalid map entries', len(skipped))
        for name in skipped:
            row('!', '33', name)
        hint('Fix these with mods_fmt.py, then rerun.')
    return 1 if expired or skipped else 0


def main(run):
    try:
        sys.exit(run())
    except Fatal as e:
        message = str(e)
    except (OSError, subprocess.CalledProcessError) as e:
        detail = os.fsdecode(e.stderr).strip() if getattr(e, 'stderr', None) else str(e)
        message = f'unexpected failure: {detail}'
    print(f'{PROG}: {message}', file=sys.stderr)
    sys.exit(2)


if __name__ == '__main__':
    main(run)
