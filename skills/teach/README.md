# Study workflow

Run the skills from the root of a study workspace. Each skill has one job, knows nothing of the others' workflows, and hands off only through workspace files.

| Skill | Responsibility | Reads | Writes |
| --- | --- | --- | --- |
| `schedule` | Plan a deadline-bound goal into scheduled units | `plan.json`, `learner.md`, `<topic>/` notes (when present) | `.courses/<topic>/plan.json` |
| `keep-going` | Teach planned units to completion | `plan.json`, `learner.md`, `<topic>/` prerequisite notes | `plan.json` (days/status), `<topic>/<module>/assets/`, `<topic>/<module>/labs/` |
| `write-notes` | Summarize taught units from the conversation onto disk | Current conversation, `plan.json` (when present), existing note | `<topic>/<module>/<unit-slug>.md` |
| `quiz-me` | Review concepts from finished units | `plan.json`, `reviews.json`, `learner.md`, `<topic>/` notes, `logs/` | `.courses/<topic>/reviews.json` |
| `quiz-my-code` | Practice code written or changed in the current session | Session code changes and project files | — |
| `recap` | Retrospect a day's study dialogue and re-ask stuck points | Day's session transcripts, `plan.json`, `learner.md`, `logs/` | `logs/<YYYY-MM-DD>.md`, `.courses/<topic>/learner.md` |

```text
.courses/<topic>/
├── plan.json         # written by schedule; unit status/days updated by keep-going; read by quiz-me, write-notes, recap
├── reviews.json      # Leitner spaced-retrieval state, owned by quiz-me
└── learner.md        # learner Commands and Gaps, written by recap; read by schedule, keep-going, quiz-me
<topic>/<module>/
├── <unit-slug>.md    # lesson note, written by write-notes; read by schedule, keep-going, quiz-me
├── assets/           # SVG diagrams rendered by keep-going; linked by write-notes
└── labs/<unit-slug>/ # lab starters and checks built by keep-going; linked by write-notes
logs/<YYYY-MM-DD>.md  # daily retrospective, written by recap; read by recap and quiz-me
```

The learning methods behind them:

- **Pretesting:** every concept unit opens with an application question before teaching.
- **Generation:** the learner answers every step and writes every line of lab code.
- **Error analysis:** each recap names the mental model behind every wrong answer.
- **Spaced retrieval:** finished units come due after 1, 2, 4, 8, then 16 days.
- **Interleaving:** a drill mixes units and courses.
- **Desirable difficulty:** a drill presses each unit deeper until it finds a miss.
- **Confidence tagging:** a correct guess still counts as a fail.
- **Hypercorrection:** a confident error is examined before it is corrected.
- **Successive relearning:** each missed idea is re-asked on new cases until answered correctly.
