# Development workflow

`.ir/` is the intermediate representation between natural-language intent and code: issues describe the change, modules describe the code that must hold, and terms fix the vocabulary used by both.

```text
/init-ir
      |
  /map
      |
  /research (optional)
      |
  /grill (optional)
      |
  /plan
      |
  /build  <-- once per ready issue, in blocker order
      |
  /review  --> map updated for the changed modules; affected unfinished issues get an open question
```

| Skill                  | Reads                                                           | Produces                                                                                             |
| ---------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `init-ir`           |                                                                 | `.ir/` workspace, excluded through `.git/info/exclude`                                             |
| `map`             | committed code                                                  | `.ir/mods/` module folders that cover every file, with current `since` and logged breaches          |
| `research`             | reference projects, map                                         | `.ir/issues/<slug>/<topic>.md`                                                                    |
| `grill`             | code, map, an issue's open questions                            | a shared understanding of the plan                                                                   |
| `plan`            | the conversation, code, map                                     | `.ir/issues/<slug>/spec.md` and `interface.md` for each small issue, with open questions           |
| `build`            | one ready issue, the code and map rules of its modules             | one commit on `issue/<slug>` in a git worktree                                                    |
| `review`          | branch diff, the issue's `spec.md` and `interface.md`           | review, merge into `main`, updated map folders, open questions on affected issues, cleanup          |
| `show`, `explain` | the conversation                                                | a visual or a simpler re-explanation, at any point                                                   |

## Inside and outside

Every module, and every issue, is described by two files: an outside view that other modules rely on and an inside view that only the code being changed must keep. `interface.md` is always the outside view.

| Folder                      | Outside: `interface.md`                                                    | Inside                                                                   |
| --------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `.ir/mods/<module>/`       | role, `inputs` and `outputs`, and one entry per exposed signature           | `rules.md`: the rules its code must keep, and the commits that broke them |
| `.ir/issues/<slug>/`      | boundary entries and dependency chain                                      | `spec.md`: goal, then each module's changes, cases, and rules; open questions, verification |

Interface entries share one form everywhere, `` - `<signature>` (`<path>`): <behavior> ``, and rules share `- <rule>: <reason>`. `/plan` reads both map files of the modules an issue changes and only `interface.md` of the modules around them; `/build` then reads the issue, the `rules.md` of its modules, and the Boundary entries instead of neighbor code. After the merge, `/review` copies the issue's rules and interface changes into the map folders of its modules.

To record an issue quickly, skip `/grill` and run `/plan`: undecided points become open questions. Answer them later with `/grill` on that issue, then update it with `/plan`. The same loop handles issues that `/review` marks as affected by a merge.

Each skill assumes the earlier ones have done their job. Run `/map` after commits that did not go through an issue, so the map describes the new code.
