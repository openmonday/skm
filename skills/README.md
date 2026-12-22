# Skills

This directory is SKM's default skill root. Skills are discovered recursively by `SKILL.md`; their directory basenames are their short names. Top-level subdirectories automatically form the `dev`, `chat`, `teach`, `web`, `meta`, and `misc` groups.

## Development

Install with `skm add @dev` or select individual skills, such as `skm add setup to-issues implement`. Run `/setup` in the target project to initialize the local workspace. The setup script normally excludes `.ir/` using Git's `info/exclude`; already tracked files remain tracked. Existing content and legacy directories are preserved.

| Skill         | Purpose                                                                           |
| ------------- | --------------------------------------------------------------------------------- |
| `workflow`    | Orchestrate the full `.ir/` pipeline from the main session via focused subagents  |
| `setup`       | Set up the `.ir/` workspace                                                       |
| `draw-map`    | Build the map, or bring every module folder in line with committed code           |
| `research`    | Investigate a topic using relevant code and reference material                    |
| `to-issues`   | Split the discussion into small issues, each with a spec and an interface         |
| `implement`   | Implement one issue as one commit                                                 |
| `code-review` | Review an issue branch, merge it, update the map, and flag affected issues        |

A standard workflow is `/setup` once → `/draw-map` → `/research` (optional) → `/to-issues` → `/implement` once per ready issue → `/code-review`, or use `/workflow` to have the main session orchestrate these stages with subagents. Run `/draw-map` again after commits that did not go through an issue. Consult each skill for prerequisites and verification.

```text
.ir/
├── terms.md             # when present
├── mods/<module>/       # interface.md and rules.md of committed code
├── issues/<issue-slug>/ # spec.md, interface.md, and <topic>.md research as needed
└── repos/               # reference code and libraries
```

## Chat

Install with `skm add @chat` for short conversational lenses, visual/re-explanation helpers, and `discuss`-room patterns used while talking with AI during daily coding. See [Chat skills](chat/README.md) for the full list.

## Teach

Install with `skm add @teach` and run from the root of your study workspace. See the [study workflow](teach/README.md) for file locations and handoffs.

| Skill | Purpose |
| --- | --- |
| `roadmap` | Lay down a critical path of capability landmarks toward a final proof in `courses/<topic>/plan.json` |
| `keep-going` | Work around the active landmark with live causal dialogue, diverging branches, labs, and proofs |
| `teach-me` | Teach a concept or problem on demand without a plan |
| `render` | Produce a voice-synced MP4 teaching video, SRT captions, cover PNG, and editable HyperFrames project under `courses/<topic>/<slug>/assets/` |
| `write-notes` | Archive a lesson from the conversation under `notes/<topic>/` |
| `quiz-me` | Review finished landmarks and standalone notes with spaced retrieval |
| `quiz-code` | Turn archived notes into hands-on coding exercises |
| `recap` | Revisit the day's sticking points and update `notes/logs/` and `profile.md` |

## Web

Install `skm add @web` for browser interaction, DevTools inspection, debugging and frontend acceptance checks. See [Web workflows](web/README.md) for setup and task selection.

## Meta

Install with `skm add @meta`. `extract-skills` captures reusable workflows, and `polish-skill` rewrites an existing skill's instructions so an agent follows them exactly.

## Misc

Install both with `skm add @misc` or choose one by name, such as `skm add optimize`.

- `/optimize` chooses, implements, and verifies the most valuable project improvements. Add a goal or bug report to focus the work.
- `/polish-cli` improves human-facing CLI output while preserving scripting interfaces.
