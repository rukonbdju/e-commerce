# DOCUMENT 13: DEVELOPMENT HANDOFF & OPERATIONS GUIDE

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Document ID:** `VEL-DOC-13`  
**Version:** 1.0  
**Audience:** Incoming Full-Stack Developers, QA Engineers, and Plesk VPS Operators  

---

## 1. Documentation Map (Single Source of Truth)

Start every feature or bug fix by consulting the relevant specification in this package:

| Doc # | Filename | When to Consult |
| :---: | :--- | :--- |
| `01` | `01_PRD.md` | Business rules (`BR-01`..`BR-10`), user stories, P0/P1/P2 scope boundaries. |
| `02` | `02_SRS.md` | Detailed functional flows (`SRS-FR-001`..`015`), edge cases, NFR targets. |
| `03` | `03_SYSTEM_ARCHITECTURE.md` | Next.js vs. NestJS boundaries, JWT flow, ImageKit flow, Plesk Nginx topology. |
| `04` | `04_SSR_AND_RENDERING_STRATEGY.md` | ISR/SSR/CSR rules per route, SEO metadata, JSON-LD, `/api/revalidate`. |
| `05` | `05_DATABASE_DESIGN.md` | MariaDB InnoDB schema, Sequelize models/indexes, row-locking rules. |
| `06` | `06_API_SPECIFICATION.md` | Complete COD 17-step workflow, REST routes, DTO validation, JSON examples. |
| `07` | `07_UI_UX_DESIGN_SPECIFICATION.md` | Design tokens, wireframes, responsive grid, product-first cards, Figma specs. |
| `08` | `08_TDD_AND_TESTING_STRATEGY.md` | Red-Green-Refactor workflow, test scenarios (`TC-*`), Jest/Vitest/Playwright code. |
| `09` | `09_SECURITY_AND_COMPLIANCE.md` | OWASP controls, rate limits, PII redaction, Plesk backups, BD compliance. |
| `10–12` | `10_PROJECT_ROADMAP.md`, `11_RTM`, `12_MVP_CHECKLIST` | Sprint sequencing, requirement traceability, and production launch gates. |

---

## 2. Local Development Quickstart

### 2.1 Prerequisites
* **Node.js:** `20.x LTS` (matching Plesk Node.js Extension)
* **Database:** Local **MariaDB 10.6+** (via Docker Compose or local install) with two databases: `velora_dev` and `velora_test`.
* **External Sandbox Accounts:** ImageKit.io Free account + SMTP test credentials (e.g., Mailpit/Mailtrap locally, real SMTP in staging/prod).

### 2.2 Backend Setup (`velora-api`)
```bash
cd velora-api
cp .env.example .env          # Fill DB_*, JWT_*, IMAGEKIT_*, SMTP_*
npm install
npm run db:migrate            # Runs sequelize-cli migrations against velora_dev
npm run db:seed:init          # Seeds Admin account, VELORA settings, Age Groups, Sizes, BD Delivery Zones
npm run start:dev             # Starts NestJS on http://localhost:3001/api/v1
```

### 2.3 Frontend Setup (`velora-web`)
```bash
cd velora-web
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1
npm install
npm run dev                   # Starts Next.js App Router on http://localhost:3000
```

### 2.4 Running the Automated Test Suite
```bash
# Backend Unit & MariaDB InnoDB Concurrency/Integration Tests
cd velora-api
npm run test                  # Jest unit tests
npm run test:e2e              # Supertest + real MariaDB velora_test (concurrency & COD rules)

# Frontend Unit, Component & Playwright E2E Tests
cd velora-web
npm run test                  # Vitest + React Testing Library
npm run test:e2e              # Playwright Mobile (390px) & Desktop (1280px)
```

---

## 3. Coding Standards & Architectural Guardrails

1. **Strict COD-Only Guardrail:** Never add online payment gateways, card fields, or bKash/Nagad UI/logic.
2. **Product-First UI Guardrail:** Never add `/brands` pages or display brand names prominently above product titles on `<ProductCard />`. Keep `brand_id` strictly optional.
3. **Sequelize Discipline:**
   * Never enable `synchronize: true` or `sequelize.sync({ alter: true })`.
   * Every schema edit must be a reversible `sequelize-cli` migration (`npx sequelize-cli migration:generate --name ...`).
   * All stock-changing operations **must** execute inside `this.sequelize.transaction()` using `lock: t.LOCK.UPDATE` ordered by `variant_id ASC` and write an `inventory_movements` record.
4. **No Direct DB Access from Next.js:** `velora-web` must always communicate with MariaDB exclusively through `velora-api` REST endpoints.
5. **No Secrets in Client Bundles:** Never prefix `JWT_*`, `DB_*`, `SMTP_*`, `IMAGEKIT_PRIVATE_KEY`, or `REVALIDATE_SECRET` with `NEXT_PUBLIC_`.
6. **Consistent Formatting:** Always format currency with `৳` (`en-BD`) and display dates in `Asia/Dhaka` (`UTC+6`) while persisting timestamps in UTC.

---

## 4. Plesk VPS (No SSH) Deployment & Operations Runbook

Because SSH access is not available on the Plesk VPS, follow this exact Control Panel runbook for initial deployment and subsequent releases:

### 4.1 Deploying `velora-api` (`https://api.<domain>`)
1. **Database Backup (Mandatory Before Updates):** Go to **Plesk → Databases → `velora_db` → Export Dump** and save a local backup.
2. **Pull Code:** Go to **Plesk → Websites & Domains → `api.<domain>` → Git** and click **Pull Updates** (or upload release bundle via **File Manager**).
3. **Node.js Configuration (Initial Setup):**
   * Node.js Version: `20.x`
   * Application Mode: `production`
   * Application Root: the `velora-api` folder of the repo (both apps share one repo)
   * Document Root: `velora-api/public`, an empty folder (create it). **Never the repo or app folder:** Nginx would serve source files from it.
   * Application Startup File: `dist/main.js`
   * Custom Environment Variables: Enter all variables from `03_SYSTEM_ARCHITECTURE.md` Section 16.1.
4. **Install, Build & Migrate (Via Plesk Node.js Extension UI):**
   * Click **NPM Install**. The app's `.npmrc` (`include=dev`) keeps the build tools, which npm skips in production mode.
   * Click **Run Node.js Script** → run `build` (`nest build`).
   * Click **Run Node.js Script** → run `db:migrate` (`npx sequelize-cli db:migrate --env production`).
   * *(First launch only)* Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (14+ characters) and `ADMIN_NAME`, click **Run Node.js Script** → run `db:seed:init`, then remove `ADMIN_PASSWORD`.
5. **Nginx Directive:** In **Apache & nginx Settings → Additional nginx directives**, ensure:
   ```nginx
   client_max_body_size 10M;
   ```
6. **Restart & Verify:** Click **Restart App** → visit `https://api.<domain>/api/v1/health` and confirm HTTP `200` (`{ "status": "ok", "database": "connected" }`).

### 4.2 Deploying `velora-web` (`https://<domain>`)
1. **Pull Code:** Go to **Plesk → Websites & Domains → `<domain>` → Git → Pull Updates**.
2. **Node.js Configuration (Initial Setup):**
   * Node.js Version: `20.x`
   * Application Mode: `production`
   * Application Root: the `velora-web` folder of the repo. Document Root: `velora-web/public`, an empty folder (create it).
   * Application Startup File: `server.js` *(starts the Next.js production build under Phusion Passenger)*.
   * Custom Environment Variables: Enter all variables from `03_SYSTEM_ARCHITECTURE.md` Section 16.2. The build fixes the `NEXT_PUBLIC_*` values, so set them first and build again after changing one.
3. **Install & Build:**
   * Click **NPM Install**.
   * Click **Run Node.js Script** → run `build` (`next build`). *(Note: If VPS RAM is tight during build, run `next build` in GitHub Actions and deploy the pre-built artifact.)*
4. **Restart & Verify:** Click **Restart App** → open `https://<domain>`, verify Homepage SSR HTML, ImageKit photos, and a test Cart/Track-Order check.
5. **Fill the cache:** Once both apps are up, click **Run Node.js Script** → run `revalidate` in `velora-web`. Pages built without the API stay empty until then.

### 4.3 Check the Deployment
From any computer with the repo and Node.js, run:
```
node scripts/smoke.mjs https://<domain> https://api.<domain>
```
It changes nothing. Every line must say `ok` before launch; until the catalog is uploaded, the product checks fail. Orders, emails, image uploads and backups still need the manual checks in Document 10, Sections 8 and 9.

### 4.4 Rollback Procedure (No SSH)
If a release introduces a critical issue:
1. Revert to the previous Git commit/tag in **Plesk Git** (or restore the previous archive in **File Manager**).
2. If a database migration ran, execute `db:migrate:undo` via **Plesk Node.js → Run Node.js Script** (or restore the pre-deploy SQL dump via **Plesk → Databases → Import Dump**).
3. Click **Restart App** on both `velora-api` and `velora-web` and verify `/api/v1/health`.

---

## 5. First-Day Store Owner Admin Onboarding

Once production is live, hand over the following operational checklist to the store owner:
1. Log in at `https://<domain>/admin/login` and immediately change the seeded Admin password.
2. Open `/admin/settings` to confirm Store Name, Logo, Support Phone/Email, Order Prefix, Max COD Cap (default `৳25,000` / `10 items`), and Free Delivery Threshold (default `৳3,000`).
3. Open `/admin/delivery-zones` to confirm flat BDT delivery rates for Inside Dhaka, Dhaka Suburbs, and Outside Dhaka.
4. Add initial products in `/admin/products` with size/color variants and `3:4` photos.
5. Practice the daily COD routine: Filter `/admin/orders` by `PENDING` → call customer to verify → mark `CONFIRMED` → print COD Invoice → mark `PROCESSING` → `SHIPPED` → `DELIVERED` + `Mark Cash Collected`.