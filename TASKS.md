# How to do a task

1. **Claim:** in `PROGRESS.md`, check dependencies are DONE. Create the task branch (see Git in `AGENTS.md`), then set the row to WIP with your agent name. Skip rows another agent has claimed.
2. **Fetch specs:** run `node scripts/spec.mjs get <doc> <keys>` for the task's row below. Fetch more only if something is missing.
3. **Plan:** list the files to touch in five lines or fewer. If the task won't fit one session, finish a working slice and note the rest in `PROGRESS.md`.
4. **Test first:** write a failing test, implement, rerun just that test.
5. **Check:** run the app's full tests, lint and build once through `scripts/q.mjs`.
6. **Hand off:** set the row to DONE only if step 5 passed; otherwise leave it WIP and say what failed. Update **Next** and remove stale notes.
7. **Stop.** Start the next task in a fresh session.

## Spec sections per task (`doc keys; doc keys`)

| Task | Sections |
|---|---|
| T-01 | 03 4.1 5.2; 08 2; 13 3 |
| T-02 | 05 1 3.1 6; 03 16.1 |
| T-03 | 06 B.2; 09 2 3; 02 SRS-FR-006; 05 3.1 |
| T-04 | 13 4; 03 15.2 |
| T-05 | 05 3.2; 06 B.3 B.7; 02 SRS-FR-010 |
| T-06 | 03 8; 09 4.6; 02 SRS-FR-010 |
| T-07 | 07 9; 03 12; 06 B.7; 02 SRS-FR-011 |
| T-08 | 07 5 6 11 |
| T-09 | 07 7.1 7.2; 06 B.3; 02 SRS-FR-002 SRS-FR-003 SRS-FR-004 |
| T-10 | 04 4 5 6 |
| T-11 | 06 B.4; 02 SRS-FR-005; 05 3.3; 08 4.2 |
| T-12 | 02 SRS-FR-007; 05 3.4; 06 B.5; 08 5.1 |
| T-13 | 02 SRS-FR-008; 06 A.4 B.5; 05 3.4 7; 08 4.3 |
| T-14 | 07 3.1 7.3; 06 B.5 |
| T-15 | 06 A.3; 02 SRS-FR-012; 07 7.4; 08 4.4 |
| T-16 | 02 SRS-FR-009; 06 B.5 B.6 |
| T-17 | 02 SRS-FR-013 SRS-FR-014; 06 B.6 |
| T-18 | 02 SRS-FR-015; 06 B.7 |
| T-19 | 08 3.5 3.6 4; 09 4 |
| T-20 | 10 8 9; 13 4; 09 5.3 |
