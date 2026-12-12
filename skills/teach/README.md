# Study workflow

Run the skills from the root of a study workspace. Each skill has one job, knows nothing of the others' workflows, and hands off only through workspace files.

| Skill | Responsibility | Reads | Writes |
| --- | --- | --- | --- |
| `schedule` | Plan units at the agreed scope and depth | `plan.json`, `learner.md`, `notes/<topic>/` notes (when present) | `courses/<topic>/plan.json` |
| `keep-going` | Execute planned units to completion | `plan.json`, `learner.md`, `notes/<topic>/` prerequisite notes | `plan.json` (days/status), `learner.md`, `courses/<topic>/<module>/<slug>/` pages and diagrams, `labs/<topic>/<module>/` |
| `teach-me` | Teach any small concept or problem on demand without planning | Current conversation, `learner.md`, `notes/<topic>/` notes (when present) | `courses/<topic>/learner.md`, `notes/<topic>/assets/` |
| `write-notes` | Archive a lesson note from the conversation context | Current conversation, `plan.json` (when present), existing note | `notes/<topic>/<module>/<slug>.md` or `notes/<topic>/<slug>.md` |
| `quiz-me` | Quiz all archived notes in Q&A form (spaced retrieval + deep probing) | `plan.json`, `reviews.json`, `learner.md`, all `notes/<topic>/` notes, `notes/logs/` | `courses/<topic>/reviews.json`, `courses/<topic>/learner.md` |
| `quiz-my-code` | Quiz all archived notes in code form (implement, debug, trace, extend) | all `notes/<topic>/` notes, `plan.json`, `learner.md`, `notes/logs/` | `labs/<topic>/.../practice-<slug>/`, `courses/<topic>/learner.md` |
| `recap` | Retrospect a day's study dialogue and re-ask stuck points | Day's session transcripts, `plan.json`, `learner.md`, `notes/logs/` | `notes/logs/<YYYY-MM-DD>.md`, `courses/<topic>/learner.md` |

```text
courses/<topic>/
├── plan.json         # written by schedule; unit status/days updated by keep-going; read by write-notes, quiz-me, quiz-my-code, recap
├── reviews.json      # Leitner spaced-retrieval state, owned by quiz-me (for both course units and standalone notes)
├── <module>/<slug>/  # numbered concept pages and optional assets/ (keep-going)
└── learner.md        # learner Commands and Gaps, updated by keep-going, teach-me, quiz-me, quiz-my-code, recap; read by all
notes/
├── logs/<YYYY-MM-DD>.md      # daily retrospective, written by recap; read by recap, quiz-me, quiz-my-code
└── <topic>/
    ├── <slug>.md             # standalone archived note (write-notes)
    ├── assets/               # SVG diagrams for standalone notes
    └── <module>/
        ├── <unit-slug>.md    # course unit archived note (write-notes)
        └── assets/           # SVG diagrams archived with the note
labs/<topic>/
├── practice-<slug>/          # coding exercises for standalone notes
└── <module>/
    └── <unit-slug>/          # lab starters/checks built by keep-going (or practice-<slug>/)
```

The learning methods behind them:

- **Concept study:** each page covers one idea or problem. The learner reviews the pages and flags points to revisit.
- **Generation:** the learner writes the lab solution and checks it against executable tests.
- **Error analysis:** each recap names the mental model behind every wrong answer.
- **Spaced retrieval:** finished units and archived notes come due after 1, 2, 4, 8, then 16 days.
- **Interleaving:** a drill mixes units and topics.
- **Desirable difficulty:** a drill presses each item deeper until it finds a miss.
- **Confidence tagging:** a correct guess still counts as a fail.
- **Hypercorrection:** a confident error is examined before it is corrected.
- **Successive relearning:** each missed idea is re-asked on new cases until answered correctly.
