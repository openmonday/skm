# Map files

Each module folder under `.ir/mods/`, such as `.ir/mods/auth/sessions/`, holds one responsibility in two files. `interface.md` holds everything a caller relies on, because callers never read `rules.md`; `rules.md` holds what someone changing the module's code must keep.

## Shape

`interface.md`:

```markdown
---
files:
  - <file or directory/>
since: <commit-hash>
inputs:
  - .ir/mods/<upstream-module>
outputs:
  - .ir/mods/<downstream-module>
---

# <Module title>

## Role

<responsibility and place in the system>

## Interface

- `<signature>` (`<declaring-file>`): <behavior, errors, preconditions, guarantees>
```

`rules.md`:

```markdown
# <Module title>: rules

## Rules

- <rule>: <reason>

## Breaches

- <commit-hash> <file>: <what broke and which rule>
```

## Example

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
