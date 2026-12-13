# Progress

Status: TODO, WIP, DONE, BLOCKED. Keep this file under 60 lines; replace stale notes.

**Next:** T-07, T-08 or T-12 (T-04 needs the user's Plesk access)

| Task | What | Needs | Status | Agent |
|---|---|---|---|---|
| T-01 | Scaffold both apps, strict TS, lint, tests | - | DONE | Claude |
| T-02 | Sequelize, migrations, test database | 01 | DONE | Claude |
| T-03 | JWT auth and password-reset email | 02 | DONE | Claude |
| T-04 | Plesk smoke deploy | 01 02 | TODO | |
| T-05 | Catalog schema and admin API | 02 03 | DONE | Claude |
| T-06 | ImageKit media module | 05 | DONE | Claude |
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
- Local MariaDB 12.3 is not on PATH; production is 10.6+. `npm run test:e2e` works locally. Running the app needs `JWT_ACCESS_SECRET` (64+ characters) in `velora-api/.env`; email needs `SMTP_*`; image uploads need `IMAGEKIT_PRIVATE_KEY` (the line must exist, but may be empty).
- T-04 and T-20 need the user's Plesk access and credentials.
- Seed: `db:seed:init` creates the Admin from `ADMIN_*` env vars, plus settings, age groups and sizes, each only if missing. T-12 adds delivery zones to it (doc 05 §6).
- T-05 also built inventory, settings, `audit_logs` and the public catalog API (`/categories`, `/products`, `/products/filters`, `/products/:slug`). Left for later: `/seo/sitemap-data` and revalidation calls on admin changes, TC-PRD-02 (T-10); `/products/:slug/related` (T-17).
- Stock: change it only via `InventoryService.applyChange` on a locked variant. T-13 must add the foreign key `inventory_movements.order_id` -> `orders`. Audit admin actions with `recordAudit`.
- T-07: products start as DRAFT and need an active variant to publish. Variant PATCH rejects `stockQuantity`; use `/admin/inventory/adjust` with reasons `MANUAL_RESTOCK|MANUAL_DAMAGED|MANUAL_CORRECTION`.
- T-07 images: `POST /admin/products/:id/images` takes 1-8 files in the form field `images` (all saved or none). `PATCH .../:imageId` takes `sortOrder`, `altText`, `colorId` and `isPrimary: true`; `false` is rejected. Category images have columns but no endpoint in the specs.
- T-04/T-07: the specs set Nginx `client_max_body_size 10M`, but 8 images of 5 MB need 41M. Raise it on the API, or have the admin UI send one file per request.
- T-09: the API allows 100 requests a minute per IP, and server-rendered pages all come from one IP; exempt the web server or rely on ISR. The "Sale" nav link has no API filter yet.
- T-07/T-09 web auth: run one `/auth/refresh` at a time across tabs (e.g. `navigator.locks`); a reused refresh token ends all of that user's sessions. Logout needs the cookie, not the bearer token.
- Helmet (doc 09 §4.3) is not set up yet; add it before launch (T-19). Rate limits are per Node process.
- T-04: Node 20 is end-of-life; both apps also allow 22, so check whether Plesk offers it. Builds need devDependencies (`nest`, Tailwind), which a production-mode NPM install may skip.
- Versions held back on purpose: Nest 11 (12 is ESM-only), TypeScript 5.9, Vitest 4, jsdom 26 (newer need Node 22 or break tooling).
- CI now runs the e2e tests on MariaDB 10.6; check its first run after the next push to `origin`.
- Web lockfile: npm 10 crashes (`edgesOut`) resolving Vitest 4 from scratch. If that returns, run `npx npm@11 install --package-lock-only` in `velora-web`, then `npm ci`.
