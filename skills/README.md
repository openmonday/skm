# Skills

This directory is SKM's default skill root. Skills are discovered recursively by `SKILL.md`; their directory basenames are their short names. `groups.json` defines the `dev`, `teach`, `meta`, and `misc` groups.

## Development

Install with `skm add @dev` or select individual skills, such as `skm add init grill-me implement`. Run `/init` in the target project to initialize the local workspace. The setup script normally excludes `.ir/` using Git's `info/exclude`; already tracked files remain tracked. Existing content and legacy directories are preserved.

| Skill         | Purpose                                                                    |
| ------------- | -------------------------------------------------------------------------- |
| `init`        | Set up the `.ir/` workspace                                                |
| `research`    | Investigate a topic using relevant code and reference material             |
| `grill-me`    | Optionally clarify requirements, or answer an issue's open questions       |
| `to-issues`   | Split the discussion into small issues, each with a spec and an interface  |
| `implement`   | Implement one issue as one commit                                          |
| `code-review` | Review an issue branch, merge it, update the map, and flag affected issues |
| `draw-map`    | Build the map, or bring every module folder in line with committed code    |
| `show-me`     | Explain an idea with a focused visual                                      |
| `wait-what`   | Re-explain an idea that was unclear                                        |

A possible workflow is `/draw-map` once → `/research` (optional) → `/grill-me` (optional) → `/to-issues` → `/implement` once per ready issue → `/code-review`. Run `/draw-map` again after commits that did not go through an issue. Consult each skill for prerequisites and verification.

```text
.ir/
├── terms.md             # when present
├── mods/<module>/       # interface.md and rules.md of committed code
├── issues/<issue-slug>/ # spec.md, interface.md, and <topic>.md research as needed
└── repos/               # reference code and libraries
```

## Teach

Install with `skm add @teach` and run the skills from the root of your study workspace. Each skill has one job and hands off only through workspace documents: `/schedule` plans into `.courses/<topic>/plan.json`, `/keep-going` teaches planned units to completion, `/teach-me` teaches any topic on demand, `/write-notes` generates lesson notes from conversation context, `/quiz-me` reviews concepts across finished units, `/quiz-my-code` runs an exercise on session code changes, and `/recap` retrospects the day into `logs/<date>.md` and `learner.md`. See the [study workflow](teach/README.md).

| Skill          | Purpose                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------- |
| `schedule`     | Plan a deadline-bound goal as scheduled units in `.courses/<topic>/plan.json`                     |
| `keep-going`   | Teach planned units to completion and mark them done in `plan.json`                               |
| `teach-me`     | Teach any topic or problem on demand in conversation and record notes                             |
| `write-notes`  | Generate lesson notes from the current conversation context                                       |
| `quiz-me`      | Review concepts from finished units with spaced retrieval and deep probing                        |
| `quiz-my-code` | Practice code written or changed in the current session                                           |
| `recap`        | Retrospect the day's study dialogue, re-ask stuck points, write `logs/<date>.md` and `learner.md` |

## Meta

Install with `skm add @meta`. `extract-skills` captures reusable workflows, and `polish-skill` rewrites an existing skill's instructions so an agent follows them exactly.

## Misc

Install with `skm add @misc`. `polish-cli` improves human-facing CLI output while preserving scripting interfaces.
