# Issue files

Each issue folder `.ir/issues/<issue-slug>/` holds `spec.md`, what to build and how, with one section per module it changes, and `interface.md`, the signatures of the modules around them, so the implementer never opens a Boundary module's code. A module's Changes list only the interface entries it adds or changes, in the map's form; each replaces the map entry for the same symbol. A module's Rules are copied into its map `rules.md` after the merge, so put one-off technical choices under Changes. Write `## Verification` as a checklist with `Commit: pending` while `Status:` is `pending`; when `Status:` becomes `done`, fill in the commit hash and check off each item with its result.

## Shape

`spec.md`:

```markdown
# <Issue title>

Status: pending
Blocked by: <None, or comma-separated issue slugs>
Branch: issue/<issue-slug>
Base: <full commit hash>

## Goal

<the user's problem with one concrete example, the solution and the overall approach with reasons, what is out of scope, research paths>

## <module>

Files: `<file>`, `<directory>/`
Removed: `<symbol>`, `<symbol>`

### Changes

<how this module changes: algorithm, data structures, libraries, with reasons>

- `<signature>` (`<path>`): <behavior>

### Cases

1. <trigger or condition> → <observable result>

### Rules

- [add] <rule>: <reason>
- [replace] <new rule>: <reason> -> replaces: <old rule>
- [remove] <old rule>: <reason>

## Verification

Commit: pending
- [ ] `<check>`

## Open questions

- <question> (recommended: <answer>)
```

`interface.md`:

````markdown
# <Issue title>: interface

## Boundary

### <module>

- `<signature>` (`<path>`): <behavior>

## Dependency chain

```text
<caller-module>: <symbol> (<path>)
  * <spec-module>: <symbol> (<path>)
      <callee-module>: <symbol> (<path>)
```
````

## Example

`.ir/issues/expire-idle-sessions/spec.md`:

```markdown
# Expire idle sessions

Status: pending
Blocked by: add-idle-until-column
Branch: issue/expire-idle-sessions
Base: 4f2a9c1e8d7b6a5f4e3d2c1b0a9f8e7d6c5b4a39

## Goal

A user who logs in on a shared library computer and walks away stays logged in for 30 days. Sessions now also end after 2 hours without a request. Store an idle deadline on each session and slide it forward when a request finds the session, instead of running a cleanup job, because a job leaves a window in which an idle session still works. Logging out other devices is out of scope. Research: `.ir/issues/expire-idle-sessions/research.md`.

## auth/sessions

Files: `src/auth/sessions/`, `test/auth/sessions/`

### Changes

`findSession` checks `idleUntil` after `expiresAt` and skips the store write when the stored deadline is less than a minute old. Compare times in UTC with the platform `Date`; add no time library. Test with Vitest fake timers.

- `type Session = { id: string; userId: string; expiresAt: Date; idleUntil: Date }` (`src/auth/sessions/types.ts`): a login session; both dates are UTC.
- `findSession(id: string): Promise<Session | null>` (`src/auth/sessions/find.ts`): returns null for an unknown, expired, or idle id; otherwise advances `idleUntil` to 2 hours ahead at most once a minute; rejects with `StoreUnavailable` when the store is down.

### Cases

1. `findSession` is called within 2 hours of the last request → it returns the session, and `idleUntil` moves to 2 hours ahead.
2. `findSession` is called more than 2 hours after the last request → it returns null.
3. A session in constant use reaches 30 days of age → `findSession` returns null, as before.
4. The store is down while `idleUntil` moves → it rejects with `StoreUnavailable` and the session is unchanged.

### Rules

- [add] Advance the idle deadline at most once a minute per session: writing on every request would overload the store.
- [replace] Sessions end 30 days after login or 2 hours after the last request, whichever comes first: shared computers must not stay logged in. -> replaces: Sessions end exactly 30 days after login

## Verification

Commit: pending
- [ ] `npx vitest run`
- [ ] `npm run typecheck`

## Open questions

None
```

When `Status:` is `done`, `## Verification` records the commit and checks off each item:

```markdown
## Verification

Commit: 8c41a2b9f0e1d2c3b4a5968778695a4b3c2d1e0f
- [x] `npx vitest run`: 18 passed
- [x] `npm run typecheck`: clean
```

`.ir/issues/expire-idle-sessions/interface.md`:

````markdown
# Expire idle sessions: interface

## Boundary

### http/middleware

- `requireSession(req: Request): Promise<User>` (`src/http/middleware/session.ts`): passes the `sid` cookie to `findSession` on every authenticated request; responds 401 on null and 503 on `StoreUnavailable`.

### store

- `type SessionRow = { id: string; user_id: string; expires_at: string; idle_until: string }` (`src/store/sessions.ts`): a sessions table row; dates are ISO 8601 UTC strings (after add-idle-until-column)
- `getSession(id: string): Promise<SessionRow | null>` (`src/store/sessions.ts`): returns the row or null; rejects with `StoreUnavailable` when the database is unreachable.
- `updateSession(id: string, fields: Partial<SessionRow>): Promise<void>` (`src/store/sessions.ts`): updates only the given fields; rejects with `StoreUnavailable` when the database is unreachable (after add-idle-until-column)

### users

- `type User = { id: string; email: string }` (`src/users/types.ts`): a registered user.

## Dependency chain

```text
http/middleware: requireSession (src/http/middleware/session.ts)
  * auth/sessions: findSession (src/auth/sessions/find.ts)
      store: getSession (src/store/sessions.ts)
      store: updateSession (src/store/sessions.ts)
```
````
