# VELORA: agent instructions

COD-only fashion shop for Bangladesh. Specs: `docs/` (268 KB; **never read whole files**).

- `velora-api/`: NestJS, Sequelize, MariaDB 10.6+ (port 3001, `/api/v1`)
- `velora-web/`: Next.js App Router, Tailwind (port 3000)
- Hosting: Plesk VPS without SSH, Node 20. Before working in either app, read its `AGENTS.md`.

## Start here
1. Read `PROGRESS.md` for status and the next task.
2. To do a task (T-01..T-20), follow `TASKS.md`. One task per session.

## Commands (run from the repo root)
```
node scripts/spec.mjs toc [doc]           # docs, or one doc's section keys
node scripts/spec.mjs get 06 B.5 A.4      # only those sections
node scripts/spec.mjs find SRS-FR-008     # find an ID or phrase
node scripts/q.mjs npm --prefix velora-api test   # quiet: full log in .logs/
cd velora-api && node ../scripts/q.mjs npm install   # install from inside the app (--prefix breaks on Windows)
```

## Git
- Never work on `main`. One branch per task, from an up-to-date `main`: `feat/t-02-database` (or `fix/`, `docs/`, `chore/`).
- Commit, merge or push only when asked. Merge only after all checks pass and the user approves; use a pull request once there is a remote.
- Small logical commits with Conventional Commit messages (`feat(api): ...`), ending with `Refs: T-02`.

## Save tokens
- Run tests, builds, lint and installs through `q.mjs`. On failure, grep the log; don't print it.
- Search first, then read only the lines needed. Don't reread files you just edited.
- Run the affected test while working; run the full suite once at the end.
- Never open lockfiles, `node_modules`, `.next`, `dist` or `coverage` in full.
- No subagents unless asked. Keep replies short: what changed, test result, what's next.

## Hard rules
- **COD only.** Never add payment gateways, cards, bKash/Nagad UI or logic.
- **No brand pages**, no prominent brand names; `brand_id` stays nullable.
- **Stock changes:** one transaction, `SELECT ... FOR UPDATE` in variant ID order, plus an `inventory_movements` row. Restore stock exactly once.
- **Schema:** reversible `sequelize-cli` migrations only; never `sync()`.
- **Web never touches the database**; it goes through the API.
- **Money:** BDT (`৳`), VAT-inclusive. **Time:** store UTC, show `Asia/Dhaka`.
- **Secrets:** never in `NEXT_PUBLIC_*`, code, logs or git.
- **TDD:** failing test first. Transaction tests use real MariaDB (`velora_test`); mock ImageKit and SMTP.
- **Out of scope (P2):** courier APIs, SMS, staff roles, multi-warehouse, partial returns, Bangla UI, native apps.
- If specs conflict or are unclear, ask; don't guess.
