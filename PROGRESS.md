# Progress

Status: TODO, WIP, DONE, BLOCKED. Keep this file under 60 lines; replace stale notes.

**Next:** T-04, then the rest of T-20 (both need the user's Plesk access)

| Task | What | Needs | Status | Agent |
|---|---|---|---|---|
| T-01 | Scaffold both apps, strict TS, lint, tests | - | DONE | Claude |
| T-02 | Sequelize, migrations, test database | 01 | DONE | Claude |
| T-03 | JWT auth and password-reset email | 02 | DONE | Claude |
| T-04 | Plesk smoke deploy | 01 02 | TODO | |
| T-05 | Catalog schema and admin API | 02 03 | DONE | Claude |
| T-06 | ImageKit media module | 05 | DONE | Claude |
| T-07 | Admin UI: catalog, inventory, uploads | 03 05 06 | DONE | Claude |
| T-08 | Design tokens and UI library | 01 | DONE | Claude |
| T-09 | Storefront pages | 05 08 | DONE | Claude |
| T-10 | ISR, SEO, sitemap, revalidate | 09 | DONE | Claude |
| T-11 | Cart API and UI | 05 09 | DONE | Claude |
| T-12 | Delivery zones, coupons, BD phone | 02 | DONE | Claude |
| T-13 | Atomic COD checkout API | 11 12 | DONE | Claude |
| T-14 | Checkout UI and confirmation | 13 | DONE | Claude |
| T-15 | Admin orders, status, cash, invoice | 07 13 | DONE | Claude |
| T-16 | Order tracking and customer account | 03 13 | DONE | Claude |
| T-17 | Wishlist, reviews, related, blacklist | 15 16 | DONE | Claude |
| T-18 | KPIs, reports, CSV | 15 | DONE | Claude |
| T-19 | E2E, load, security, accessibility QA | 14-18 | DONE | Claude |
| T-20 | Production launch | 04 19 | WIP | Claude |

## Notes
- Local MariaDB 12.3 is not on PATH; production is 10.6+. `npm run test:e2e` works locally. Running the app needs `JWT_ACCESS_SECRET` (64+ characters) in `velora-api/.env`; email needs `SMTP_*`; image uploads need `IMAGEKIT_PRIVATE_KEY` (the line must exist, but may be empty).
- Seed: `db:seed:init` creates the Admin from `ADMIN_*` env vars, plus settings, age groups, sizes and delivery zones, each only if missing.
- T-05 also built inventory, settings, `audit_logs` and the public catalog API (`/categories`, `/products`, `/products/filters`, `/products/:slug`).
- Stock: change it only via `InventoryService.applyChange` on a locked variant. Audit admin actions with `recordAudit`.
- Web auth: call the API only through `velora-web/src/lib/api-client.ts`; it runs one `/auth/refresh` at a time across tabs. A page load costs one refresh, and the API allows 20 per 15 minutes per IP.
- UI library (T-08): `components/ui/` and `components/storefront/`. Pass `size="md"` to buttons and fields on the storefront; the default is the compact admin size. `showToast` (`store/toast.ts`) works anywhere, but a toast sits behind an open modal or drawer, so show errors inside those.
- Storefront (T-09): server data comes from `lib/api-server.ts`. It sends `REVALIDATE_SECRET`, which exempts it from the API's rate limit, so it must equal `NEXT_REVALIDATE_SECRET`. `/categories/[slug]` also serves age groups. URLs with a key from `lib/filter-keys.ts` are rewritten to the dynamic `filtered/` route, which keeps the plain page on ISR.
- `next build` works without the API: pages then start with empty content. After each deploy, once both apps are up, run `npm run revalidate` in `velora-web` (T-04, T-20). Tags in use: `home`, `products`, `product:<slug>`, `categories`, `category:<slug>`, `settings`.
- Revalidation (T-10): new admin controllers that change storefront data need `@ClearsStorefront(...tags)` or `@ClearsProduct()` (`modules/revalidation/clears-storefront.ts`). `InventoryService.applyChange` already clears a product that sells out or is restocked. The API needs `NEXT_REVALIDATE_URL`; a failed call is only logged.
- Home page: the admin's banners (`modules/banners`, `/admin/banners`, 1920×600 plus phone 1200×800), then categories. Menu, home and footer come from categories that have products; an age group is only a filter and optional on a product. One image in a record's own columns: `RecordImagesService` (API) and `RecordImage` (admin UI). Admin UI: ask before anything irreversible with `confirmAction` (`store/confirm.ts`), never `window.confirm`. New pages go in `GROUPS` in `admin-shell.tsx`. Inside `[data-admin]` corners are rounder than on the storefront (`globals.css`).
- SEO (T-10): a page that sets `openGraph` must use `openGraph()` from `lib/seo.ts`. Don't add `loading.tsx` to category or product routes: streaming turns their 404s into 200s.
- Cart (T-11): on the web, use it only through `lib/cart.ts`. `CartSync` merges the guest cart as soon as a customer session appears. The price-change alert compares with prices kept in `localStorage`. The API deletes expired guest carts (30 days) when it creates new ones.
- Orders (T-13): `POST /orders` and `/orders/preview`, in `modules/orders`. Every transaction that needs several locks takes them in this order: cart, products, variants (by ID), coupon, settings. After that, an order changes only through `OrderStatusService`, which locks the order, then variants, then the coupon, and restores stock once.
- Checkout (T-14): place orders only through `lib/checkout.ts`. It keeps the last attempt in `sessionStorage`: with an unknown result it is sent again with the same key, and once placed it is the receipt on `/order-confirmation/[orderNumber]` (that tab only). `POST /orders/claim` moves a guest's order into their new account, with the `Idempotency-Key` as proof, and saves its address as the default if they have none.
- Order status (T-15): Notes in `order_status_history` are internal. `CustomerOrdersService` lists every column that customers may see, and tracking names neither person nor address. Cancelling gives a coupon use back; failed deliveries and returns don't (the user's decision). Cash can change only while `DELIVERED`. An order returned after the cash came in keeps its cash fields; reports show that cash separately.
- Reports (T-18): the user's definitions are in doc 06 §7.1. `AMOUNTS` in `reports.service.ts` feeds both the report and the CSV, so change figures only there. In raw SQL pass times as UTC text (`sqlTime`): Sequelize writes a `Date` there in the machine's time zone.
- Customer session (T-16): `CartSync` restores it after a reload, but only if `localStorage` has `velora-customer`, so guests cost no `/auth/refresh`. Other tabs follow a login or logout through the same key. Set sessions only with `setSession`.
- Account (T-16): `modules/account`. A customer with addresses always has exactly one default. A wrong current password answers 400, because the web app takes 401 for the end of the session. After login, go only to `safeNextPath(next)`.
- Order emails (T-13): sent after the commit by `OrderNotificationsService`, which records each in `notifications`. Every other email is recorded too: send them all through `MailService.send`.
- Wishlist (T-17): change it on the web only through `lib/wishlist.ts`. `WishlistHeart` is the connected heart; `WishlistSync` loads the list on login. Reviews: `ReviewsService` recalculates `average_rating` and `review_count` with the product locked; never set them elsewhere. `GET /products/:id/reviews/mine` (not in doc 06) says whether the customer may review.
- Text from customers: use `@IsPlainText` (strips HTML). Doc 09 names `sanitize-html`, but its safe versions need Node 22.12 and Jest can't load them.
- T-20 so far: `velora-web/server.js` (Plesk startup file, also used by the browser tests), `.npmrc` in both apps (keeps devDependencies in production installs) and `scripts/smoke.mjs` (checks the live site). Runbook: doc 13 §4. Left: T-04, then the checklists in doc 10 §8 and §9 on the server. The user must also review the trust page texts (returns: complete order, within 7 days) and supply banners. `POST /contact` mails `ADMIN_ALERT_EMAIL`; sending through real SMTP is untested.
- The web build downloads its fonts from Google, so the build machine needs internet access (T-04). Load ImageKit images with `lib/imagekit.ts`. `products.sizeGuide` is `{ columns, rows, note? }`, one cell per column in every row.
- Admin pages: add each new page to `PAGES` in `components/admin/admin-shell.tsx`. The sidebar shows the number of pending orders. In Settings the logo is an address, because there is no upload endpoint for it, and only the SEO data uses it so far. The admin UI uploads one image per request, so Nginx's 10 MB limit is enough. Uploading to the real ImageKit is untested.
- Security headers (T-19): Helmet in `app.setup.ts`; for the web, `lib/security-headers.ts`. Its CSP allows images only from ImageKit and requests only to the API, so add any new host there. Rate limits are per Node process.
- Browser tests (T-19): `npm run test:browser` in `velora-web` builds both apps, wipes `velora_test` and runs `e2e/` at 390 and 1280 px. It leaves a test build in `.next`. First run: `npx playwright install chromium`.
- Load test (T-19): see `load/shop.js`. 50 users for 5 minutes on the dev PC: p95 list 127 ms, detail 90 ms, order 430 ms, no errors. One Node process is then near a full CPU core. Repeat it on the VPS (T-20). Lighthouse mobile: LCP under 1 s, but without photos; repeat it with real ones too.
- Transactions that read before they write rows tied to stock need READ COMMITTED: MariaDB 11.6+ otherwise fails with error 1020 (TC-REG-001). Orders get their number last, to hold the settings lock briefly; until then `order_number` holds the key.
- T-04: Node 20 is end-of-life; both apps also allow 22, so check whether Plesk offers it. Versions held back on purpose: Nest 11 (12 is ESM-only), TypeScript 5.9, Vitest 4, jsdom 26 (newer need Node 22 or break tooling).
- CI runs the API e2e and the browser tests on MariaDB 10.6; check its first browser run after the next push. Web lockfile: npm 10 crashes (`edgesOut`) resolving Vitest 4 from scratch. If that returns, run `npx npm@11 install --package-lock-only` in `velora-web`, then `npm ci`.
