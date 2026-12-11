# Progress

Status: TODO, WIP, DONE, BLOCKED. Keep this file under 60 lines; replace stale notes.

**Next:** T-04

| Task | What | Needs | Status | Agent |
|---|---|---|---|---|
| T-01 | Scaffold both apps, strict TS, lint, tests | - | DONE | Claude |
| T-02 | Sequelize, migrations, test database | 01 | DONE | Claude |
| T-03 | JWT auth and password-reset email | 02 | DONE | Claude |
| T-04 | Plesk smoke deploy | 01 02 | TODO | |
| T-05 | Catalog schema and admin API | 02 03 | TODO | |
| T-06 | ImageKit media module | 05 | TODO | |
| T-07 | Admin UI: catalog, inventory, uploads | 03 05 06 | TODO | |
| T-08 | Design tokens and UI library | 01 | TODO | |
| T-09 | Storefront pages | 05 08 | TODO | |
| T-10 | ISR, SEO, sitemap, revalidate | 09 | TODO | |
| T-11 | Cart API and UI | 05 09 | TODO | |
| T-12 | Delivery zones, coupons, BD phone | 02 | TODO | |
| T-13 | Atomic COD checkout API | 11 12 | TODO | |
| T-14 | Checkout UI and confirmation | 13 | TODO | |
| T-15 | Admin orders, status, cash, invoice | 07 13 | TODO | |
| T-16 | Order tracking and customer account | 03 13 | TODO | |
| T-17 | Wishlist, reviews, related, blacklist | 15 16 | TODO | |
| T-18 | KPIs, reports, CSV | 15 | TODO | |
| T-19 | E2E, load, security, accessibility QA | 14-18 | TODO | |
| T-20 | Production launch | 04 19 | TODO | |

## Notes
- Local MariaDB 12.3 is not on PATH; production is 10.6+. `npm run test:e2e` works locally. Running the app needs `JWT_ACCESS_SECRET` (64+ characters) in `velora-api/.env`; email needs `SMTP_*`.
- T-04 and T-20 need the user's Plesk access and credentials.
- Seed: `db:seed:init` creates the Admin from `ADMIN_*` env vars. T-05 and T-12 extend that seeder (doc 05 §6) with sizes, age groups, settings and zones; it currently returns early once an admin exists.
- T-07/T-09 web auth: run one `/auth/refresh` at a time across tabs (e.g. `navigator.locks`); a reused refresh token ends all of that user's sessions. Logout needs the cookie, not the bearer token.
- Helmet (doc 09 §4.3) is not set up yet; add it before launch (T-19). Rate limits are per Node process.
- T-04: Node 20 is end-of-life; both apps also allow 22, so check whether Plesk offers it. Builds need devDependencies (`nest`, Tailwind), which a production-mode NPM install may skip.
- Versions held back on purpose: Nest 11 (12 is ESM-only), TypeScript 5.9, Vitest 4, jsdom 26 (newer need Node 22 or break tooling).
- CI now runs the e2e tests on MariaDB 10.6; check its first run after the next push to `origin`.
- Web lockfile: npm 10 crashes (`edgesOut`) resolving Vitest 4 from scratch. If that returns, run `npx npm@11 install --package-lock-only` in `velora-web`, then `npm ci`.
