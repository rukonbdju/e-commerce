---
name: task
description: Implement one roadmap task (T-01..T-20) end to end.
argument-hint: T-05
disable-model-invocation: true
---

Do task $ARGUMENTS (if blank, the next unclaimed TODO in PROGRESS.md whose dependencies are DONE).
Read TASKS.md and follow its steps exactly. When finished, tell the user to run /clear before the next task.
