---
name: draw-map
description: Bring the project map in line with committed code, covering every file, fixing module folder format, updating `since` and neighbor links, and logging breaches of rules.
disable-model-invocation: true
---

# Map the project

Bring the module folders under `.ir/mods/` in line with the committed code. **Edit ONLY files under `.ir/mods/`.**

Run the checks in `scripts/` from the project root. Each prints ✔ when it passes, or lists what is wrong and how to fix it.

## 1. Fix the format

Run `mods_fmt.py` and fix every module folder it lists, following **Map files** below. The other checks skip invalid module folders.

**Done:** `mods_fmt.py` prints ✔.

## 2. Cover every file

Run `mods_cover.py`. Add each uncovered file to the `files` of the module whose responsibility fits it, or create a module folder following **Map files** below (only leaf folders with lowercase hyphenated names and no subfolders hold `interface.md` and `rules.md`). Derive new entries and rules from the code and mark them `(inferred)`.

**Done:** `mods_cover.py` prints ✔.

## 3. Update expired module folders

Run `mods_stale.py` (exit `1` means expired or invalid folders exist; ignore `Uncommitted covered files` until those files are committed). For each expired module folder, read the changes its `review` line shows and update `interface.md` to match the code. When a change contradicts a rule in `rules.md`, **ask the user** which is wrong: keep the rule and add a Breaches line, or rewrite the rule. Then set `since` to the expected hash.

**Done:** `mods_stale.py` prints ✔.

## 4. Recheck

Rerun all three checks and repeat the matching step until each prints ✔.

## Report

List the module folders created, inferred rules for the user to review, and Breaches lines added or removed.

## Map files

Each module folder under `.ir/mods/`, such as `.ir/mods/auth/sessions/`, holds one responsibility in two files. `interface.md` holds everything a caller relies on, because callers never read `rules.md`; `rules.md` holds what someone changing the module's code must keep.

### Example

`.ir/mods/auth/sessions/interface.md`:

```markdown
---
files:
  - src/auth/sessions/
since: 4f2a9c1
inputs:
  - .ir/mods/store
  - .ir/mods/users
outputs:
  - .ir/mods/http/middleware
---

# Sessions

## Role

Issues and checks login sessions; HTTP middleware asks it whether a request's session id is valid.

## Interface

- `type Session = { id: string; userId: string; expiresAt: Date }` (`src/auth/sessions/types.ts`): a login session; `expiresAt` is UTC.
- `createSession(user: User): Promise<Session>` (`src/auth/sessions/create.ts`): saves and returns a session expiring in 30 days; call only after `connectStore()` resolves; rejects with `StoreUnavailable` when the store is down.
- `findSession(id: string): Promise<Session | null>` (`src/auth/sessions/find.ts`): returns null for an unknown or expired id and never throws on malformed ids; rejects with `StoreUnavailable` when the store is down.
- `SESSION_TTL_DAYS: number` (`src/auth/sessions/config.ts`): env var read once at startup; default 30 (inferred)
```

`.ir/mods/auth/sessions/rules.md`:

```markdown
# Sessions: rules

## Rules

- Generate session ids with `crypto.randomUUID`: guessable ids allow session hijacking.
- Never log a session id: support staff can read application logs.
- Sessions end exactly 30 days after login: the login page promises 30 days.
- Touch the sessions table only through the store module: one module owns the table layout (inferred)

## Breaches

- 9b1e3d7 src/auth/sessions/find.ts: logs the id on a cache miss; breaks "Never log a session id".
```
