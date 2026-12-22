#!/usr/bin/env python3
"""Audit a skill directory's layout, frontmatter, links, pointers loaded up front, step sizes, and repetition. Never modifies files."""
import os
import re
import sys
from difflib import SequenceMatcher
from pathlib import Path

PROG = Path(sys.argv[0]).name
ROLES = {'references': 'reference', 'scripts': 'script', 'assets': 'asset', 'agents': 'metadata', 'tests': 'test'}
TEST = re.compile(r'(^test_|[._-]test\.|_test\.)')
SKIP = {'.git', '__pycache__', '.DS_Store'}
NAME = re.compile(r'^[a-z0-9]+(-[a-z0-9]+)*$')
LINK = re.compile(r'\[[^\]]*\]\(([^)\s]+)\)')
PATH_MENTION = re.compile(r'(?:references|scripts|assets)/[\w./-]+')
MIN_WORDS, SIMILAR = 8, 0.6
# A SKILL.md sentence before the first numbered step that tells the agent to read a
# reference or asset document, with no condition, loads it before the step that needs it.
POINTER_VERB = re.compile(r'\b(read|consult|see|follow|load|apply|open)\b', re.I)
CONDITION = re.compile(r'\b(when|whenever|if|unless|only|in case|before the first|for an?)\b', re.I)
DOCUMENT = re.compile(r'^(?:\./)?(?:references|assets)/[\w./-]+\.(?:md|txt)$')
STEP = re.compile(r'^## \d+\.\s', re.M)
SECTION = re.compile(r'^(?=## )', re.M)


def style(text, code):
    if sys.stdout.isatty() and 'NO_COLOR' not in os.environ and os.environ.get('TERM') != 'dumb':
        return f'\033[{code}m{text}\033[0m'
    return text


def heading(title, count):
    print('\n' + style(title, '1') + ' ' + style(f'({count})', '2'))


def row(symbol, code, target, note=''):
    print('  ' + style(symbol, code) + ' ' + target + (f'  {style(note, "2")}' if note else ''))


def words(text):
    return len(text.split())


def frontmatter(text):
    """Return (fields, body); fields is None when frontmatter is missing."""
    lines = text.split('\n')
    if not lines or lines[0].strip() != '---' or '---' not in [l.strip() for l in lines[1:]]:
        return None, text
    end = [l.strip() for l in lines].index('---', 1)
    fields, key = {}, None
    for line in lines[1:end]:
        if line.startswith((' ', '\t')) and key:
            fields[key] = (fields[key] + ' ' + line.strip()).strip()
        elif ':' in line:
            key, value = line.split(':', 1)
            key, value = key.strip(), value.strip()
            fields[key] = '' if value in ('>', '|', '>-', '|-') else value.strip('"\'')
    return fields, '\n'.join(lines[end + 1:])


def sentences(text):
    """Split Markdown prose into comparable sentences, skipping code and tags."""
    text = re.sub(r'```.*?```', ' ', text, flags=re.S)
    text = re.sub(r'<[^>]+>|[`*_#>|]', ' ', text)
    text = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', text)
    parts = re.split(r'(?<=[.!?:])\s+|\n\s*[-\d.]*\s*', text)
    return [p.lower().split() for p in parts if words(p) >= MIN_WORDS]


def strip_fences(text):
    """Replace fenced code blocks with spaces while preserving line structure."""
    return re.sub(r'```.*?```', lambda m: '\n' * m.group(0).count('\n'), text, flags=re.S)


def preamble(body):
    """Return the SKILL.md text before the first numbered step, where nothing is scoped to a step."""
    cleaned = strip_fences(body)
    first = STEP.search(cleaned)
    return cleaned[:first.start()] if first else cleaned


def steps(body):
    """Return (heading, word count) for each numbered step section of SKILL.md."""
    cleaned = strip_fences(body)
    parts = []
    # Split only on level-2 headings outside fenced code blocks, while counting original words per section.
    starts = [m.start() for m in SECTION.finditer(cleaned)]
    lines_orig = body.splitlines(keepends=True)
    lines_clean = cleaned.splitlines(keepends=True)
    # Map cleaned char offset -> line index to slice original text accurately.
    offsets, pos = [], 0
    for line in lines_clean:
        offsets.append(pos)
        pos += len(line)
    line_starts = [offsets.index(s) for s in starts if s in offsets]
    for i, li in enumerate(line_starts):
        end_li = line_starts[i + 1] if i + 1 < len(line_starts) else len(lines_orig)
        chunk = ''.join(lines_orig[li:end_li])
        if STEP.match(chunk):
            parts.append((chunk.split('\n', 1)[0][3:].strip(), words(chunk)))
    return parts


def loaded_up_front(text):
    """Yield sentences that send the agent to a reference or asset document without a condition."""
    text = re.sub(r'```.*?```', ' ', text, flags=re.S)
    for line in text.split('\n'):
        line = line.strip()
        if not line or line.startswith('|'):  # a table row maps a case to its file
            continue
        for sentence in re.split(r'(?<=[.!?])\s+', line):
            targets = [t.split('#')[0].rstrip('.,;:') for t in LINK.findall(sentence) + PATH_MENTION.findall(sentence)]
            if any(DOCUMENT.match(t) for t in targets) and POINTER_VERB.search(sentence) and not CONDITION.search(sentence):
                yield re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', sentence).lstrip('-* ')


def main(argv):
    if len(argv) != 1 or argv[0] in ('-h', '--help'):
        print(f'usage: {PROG} <skill-dir>', file=sys.stderr)
        return 2
    root = Path(argv[0]).resolve()
    skill = root / 'SKILL.md'
    if not skill.is_file():
        print(f'{PROG}: {root} has no SKILL.md', file=sys.stderr)
        return 2

    files = sorted(p for p in root.rglob('*') if p.is_file() and not SKIP & set(p.relative_to(root).parts))
    texts = {p: p.read_text(errors='replace') for p in files if p.suffix in ('.md', '.txt', '.yaml', '.yml', '')
             or p.parent.name == 'scripts'}
    issues = []

    def role(p):
        rel = p.relative_to(root)
        if rel == Path('SKILL.md'):
            return 'skill'
        return ROLES.get(rel.parts[0], 'misplaced') if len(rel.parts) > 1 else 'misplaced'

    heading('Files', len(files))
    total, folded = 0, {}
    for p in files:
        rel, r = p.relative_to(root), role(p)
        n = words(texts[p]) if p in texts else 0
        total += n if r in ('skill', 'reference') else 0
        if r == 'misplaced' and len(rel.parts) > 1:
            folded[rel.parts[0]] = folded.get(rel.parts[0], 0) + 1
            continue
        bad = r == 'misplaced' or (r == 'script' and p.suffix == '.md')
        note = f'{r}, {n} words' if p in texts else r
        if bad:
            issues.append(rel.as_posix())
            note += ', belongs in references/' if p.suffix == '.md' else ''
        row('✗' if bad else '·', '31' if bad else '2', rel.as_posix(), note)
    for top, count in folded.items():
        issues.append(top)
        row('✗', '31', top + '/', f'misplaced, {count} file{"s" * (count != 1)}; not a standard directory')
    print(style(f'  SKILL.md + references: {total} words', '2'))

    fields, body = frontmatter(texts[skill])
    found = []
    if fields is None:
        found.append('frontmatter is missing')
    else:
        name, desc = fields.get('name', ''), fields.get('description', '')
        if name != root.name:
            found.append(f'name "{name}" differs from directory "{root.name}"')
        if not NAME.match(name) or len(name) > 64:
            found.append('name must be lowercase-hyphenated and at most 64 characters')
        if not desc:
            found.append('description is missing')
        elif len(desc) > 1024:
            found.append(f'description is {len(desc)} characters; limit is 1024')
    heading('Frontmatter', len(found))
    for f in found:
        row('✗', '31', f)
    issues += found

    broken, mentioned = [], set()
    for p, text in texts.items():
        if p.suffix != '.md':
            continue
        text = re.sub(r'```.*?```', ' ', text, flags=re.S)
        for target in LINK.findall(text) + PATH_MENTION.findall(text):
            target = target.split('#')[0].rstrip('.,;:')
            if not target or re.match(r'^[a-z]+:', target) or '<' in target:
                continue
            base = root if PATH_MENTION.fullmatch(target) and p == skill else p.parent
            resolved = (base / target).resolve()
            if resolved.exists():
                mentioned.add(resolved)
            elif (root / target).exists():
                mentioned.add((root / target).resolve())
            else:
                broken.append(f'{p.relative_to(root).as_posix()} → {target}')
    prose = ' '.join(texts.values())
    unlinked = [p.relative_to(root).as_posix() for p in files
                if role(p) in ('reference', 'script', 'asset') and p.resolve() not in mentioned
                and not TEST.search(p.name)
                and not re.search(rf'(?<![\w-]){re.escape(p.name)}(?![\w-])', prose)]
    heading('Links', len(broken) + len(unlinked))
    for b in broken:
        row('✗', '31', b, 'broken')
    for u in unlinked:
        row('✗', '31', u, 'never mentioned; unreachable')
    issues += broken + unlinked

    pointers = list(dict.fromkeys(loaded_up_front(preamble(body))))
    heading('Pointers loaded up front', len(pointers))
    for sentence in pointers:
        row('✗', '31', f'"{sentence[:90]}"', 'read before its step; move the pointer into the step that needs it')
    issues += pointers

    sizes = steps(body)
    heading('Steps', len(sizes))
    for title, n in sizes:
        row('·', '2', title, f'{n} words')

    refs = [(p, s) for p in files if role(p) == 'reference' and p.suffix == '.md' for s in sentences(texts[p])]
    repeats = []
    for s in sentences(body):
        best = max(refs, key=lambda r: SequenceMatcher(None, s, r[1]).ratio(), default=None)
        if best and SequenceMatcher(None, s, best[1]).ratio() >= SIMILAR:
            repeats.append((' '.join(s)[:90], best[0].relative_to(root).as_posix()))
    heading('Repeated in SKILL.md', len(repeats))
    for text, ref in repeats:
        row('✗', '31', f'"{text}…"', f'also in {ref}')
    issues += repeats

    print()
    if issues:
        print(style('✗', '31') + f' {len(issues)} issue(s)')
        return 1
    print(style('✔', '32') + ' no issues')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
