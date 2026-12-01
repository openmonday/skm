---
name: init
description: Create the local `.ir/` workspace and exclude it from Git.
disable-model-invocation: true
---

# Set up the `.ir` workspace

Run `scripts/ir_init.sh` from the project root. It creates the missing parts of `.ir/`, keeps existing content, adds `/.ir` to `.git/info/exclude`, and prints each path as `created` or `unchanged`.

- If it exits with an error, show the message to the user and rerun once they resolve it.
- If it prints `not excluded`, tell the user the project is not a Git repository, so `.ir/` is not excluded.

**Done:** the script exits 0. Report its summary line.
