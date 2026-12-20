# AGENTS.md

## Project purpose

SKM manages reusable agent skills and installs them into projects as symlinks or standalone copies.

## Directory responsibilities

- `skills/` contains project-owned skills and all customized copies intended for use by agents.
- `scripts/` contains project automation and maintenance utilities.
- `src/` and `test/` contain project code and its tests.

## Skill design rules

- Give each skill one responsibility and one job. When a task needs a second job, create a second skill instead of broadening the first.
- Keep every skill self-contained. Never name or depend on another skill in any skill file; state the required setup, inputs, or outcome in the skill's own terms.
- State design constraints as intent and functional criteria rather than arbitrary numeric quotas (such as fixed item, line, chapter, or duration counts). Use concrete numbers only for real technical or domain parameters.
- Follow the standard skill layout, with `SKILL.md` as the execution guide:

  ```text
  skill-name/
  |-- SKILL.md
  |-- scripts/       Optional executable helpers
  |-- references/    Optional instructions or documentation loaded on demand
  `-- assets/        Optional templates or files used in generated output
  ```

- Place each supporting file in the directory that matches its role instead of leaving it beside `SKILL.md` or in `scripts/` when it is not executable.

## Skill customization rules

- When adapting a skill for general-purpose agents, remove tool- or platform-specific metadata that does not apply, and keep the skill's invocation behavior explicit.
- Keep each customized skill self-contained and ensure its `SKILL.md` accurately describes the customized behavior.

## General conventions

- Use English for project documentation and agent instructions unless a skill explicitly targets another language.
- Follow existing project patterns before introducing new structure or dependencies.
- Keep changes focused on the requested skill adaptation or project maintenance task.
