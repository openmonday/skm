---
name: implement
description: Implement one local issue in a git worktree on its assigned branch from its spec and interface, reading only the modules it changes, then review and commit.
disable-model-invocation: true
---

# Implement an issue

Implement the issue at `.ir/issues/<issue-slug>/` as one commit on its branch, `issue/<issue-slug>`, in a git worktree. If the issue is unclear, ask which one is meant.

**Edit ONLY the modules that have a section in the spec.** Use every Boundary module through its entries in `interface.md`, without opening its code unless an entry is wrong; then correct the entry. If the work needs another module changed, stop and ask the user.

## 1. Check the issue

Run `scripts/issues_ready.py <issue-slug>`; it exits 0 only when the issue can start. Otherwise stop and show the user its output. Then read the issue's `spec.md` and `interface.md`, and `.ir/terms.md`.

**Done:** the script exits 0 and you know the cases, changes, and boundary.

## 2. Prepare the worktree

Run `scripts/issue_worktree.py <issue-slug>`. It prints the worktree path, branch, and **review base**. Prepare the worktree so tests run, for example by linking `.env` files and installing dependencies. Edit code in the worktree; update the issue files in the main repository's `.ir/`.

**Done:** tests can run in the worktree.

## 3. Check for drift

In the worktree, run `scripts/issue_scope.py drift <issue-slug>` to check whether any path named in `spec.md` or `interface.md` changed between `Base:` and `HEAD` (exit `1` means paths outside the spec's modules changed; exit `2` means the check could not run). For any listed path, inspect `git diff <Base>..HEAD -- <path>` or the worktree file:

- For paths under `Changed in the issue's modules`, check that `spec.md`'s Changes and Cases still hold.
- For paths under `Changed outside the issue's modules`, read the changed code (or updated map) and update any outdated `Boundary` or `Dependency chain` entries in the main repository's `interface.md`; leave unaffected entries as is.

If any drift changes or invalidates what `spec.md` asks for, stop and ask the user. Otherwise, set `Status:` to `in-progress` in the main repository's `spec.md`.

**Done:** `interface.md` matches the worktree's code, no unresolved drift affects the spec, and `spec.md` has `Status: in-progress`.

## 4. Build and verify

Read each spec module's code and tests, and its `.ir/mods/<module>/rules.md` when it exists; keep those rules except the ones the spec replaces. Pin each case with a test before changing the code, and run the checks in `## Verification` and the full test suite at the end. If a failure remains that you cannot fix, stop and report it.

**Done:** every case in the spec is met and the full suite passes.

## 5. Review and commit

In the worktree, run `scripts/issue_scope.py changes <issue-slug> <review-base>` and revert any change outside the spec's modules. Review the diff against the spec, then **commit only this work**. Under the spec's `## Verification`, replace `Commit: pending` with `Commit: <hash>`, mark each check `- [x] \`<check>\`: <result>` (adding any extra checks run), and set `Status:` to `done`.

**Done:** the commit is on the issue's branch and the spec's Status is `done`.

## Report

Give the commit, branch, worktree path, check results, and the Boundary entries you corrected.
