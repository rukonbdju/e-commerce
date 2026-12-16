# DOCUMENT 10: PROJECT ROADMAP & IMPLEMENTATION PLAN

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Document ID:** `VEL-DOC-10`  
**Version:** 1.0  
**Delivery Model:** 6 Sprints (12 Weeks / ~3 Months) · Agile TDD (Red-Green-Refactor)  
**Deployment Target:** Single Plesk VPS (Nginx + Node.js 20 LTS + MariaDB 10.6+ InnoDB, No SSH)  

---

## 1. Development Roadmap Overview

The implementation is structured into **4 Development Phases** spanning **6 two-week Sprints (12 Weeks total)** to deliver a production-hardened, COD-only MVP. Post-MVP enhancements (P2) are cleanly isolated and have no active build schedule per stakeholder direction.

```mermaid
gantt
    title VELORA MVP Implementation Roadmap (12 Weeks)
    dateFormat  YYYY-MM-DD
    axisFormat  W%W

    section Phase 1: Foundation
    Sprint 1: Repo, Sequelize/MariaDB, Custom JWT, Settings & Plesk Smoke Test :s1, 2027-01-04, 14d

    section Phase 2: Catalog & Discovery
    Sprint 2: Categories, Attributes, Products, Variants, ImageKit Media & Admin CRUD :s2, after s1, 14d
    Sprint 3: Storefront UI (Home, Category, Search/Filters, PDP, SEO/ISR) :s3, after s2, 14d

    section Phase 3: Cart, COD & Fulfillment
    Sprint 4: Cart, Merge, BD Delivery Zones, Coupons & Atomic COD Checkout :s4, after s3, 14d
    Sprint 5: Admin COD Lifecycle, Cash Collection, Invoice, Tracking, Account & Reviews :s5, after s4, 14d

    section Phase 4: Hardening & Launch
    Sprint 6: Reports, Security Audit, E2E/Load Tests, Plesk Prod Deploy & Go-Live :s6, after s5, 14d
```

---

## 2. MVP vs. Future Feature Separation

| Scope Tier | Included Modules | Delivery Target |
| :--- | :--- | :--- |
| **MVP — P0 (Critical Launch Blockers)** | Configurable Store Settings, Custom JWT Auth + Password Reset, Category/Age-Group Taxonomy, Configurable Attributes (Age, Size, Color, Optional Brand), Products & Variants, Backend-Mediated ImageKit.io Uploads, Editorial Storefront (Home, Category, Search/Filters, PDP, Size Guide, Static Trust Pages), Persistent Guest/User Cart, BD Address/Phone Validation, Delivery Zones & Free Shipping Threshold, Basic Coupons, Strict COD-Only Atomic Checkout (InnoDB Row Locking + Idempotency + COD Cap), Public Order Tracking, Customer Account & Self-Cancel (`PENDING`), Admin Dashboard (KPIs, Catalog, Inventory Ledger, COD Order State Machine, Cash Collection, Printable COD Invoice, Settings), Nodemailer SMTP Emails, SEO/ISR/Sitemap. | **Sprints 1–5** |
| **MVP — P1 (Launch Polish / Operational)** | Customer Wishlist, Related Products, Verified Buyer Product Reviews + Admin Moderation, Customer Directory & Abusive Phone Blacklist, Sales & COD Reconciliation Reports + CSV Export. | **Sprints 5–6** |
| **Future — P2 (Explicitly Out of Current Plan)** | Online payment gateways / MFS (bKash, Nagad, SSLCommerz), Automated BD courier APIs (Pathao/Steadfast/RedX), SMS OTP & SMS alerts, Multi-role Admin staff RBAC, Multi-warehouse inventory, Partial-item returns/exchanges, Bangla (`bn`) localization, Dedicated Brand pages, Native mobile apps. | **Not Scheduled** |

---

## 3. Development Phases & 6-Sprint Plan

### Phase 1: Technical Foundation & Infrastructure Validation (Sprint 1 — Weeks 1–2)
* **Goal:** Establish monorepo/dual-repo scaffolding, MariaDB + Sequelize migrations, Custom JWT auth, Nodemailer, and prove a working **"Hello World" Plesk No-SSH deployment** early so hosting risks are eliminated in Week 2 rather than Week 12.
* **Key Deliverables:**
  * `velora-api` (NestJS) & `velora-web` (Next.js App Router + Tailwind design tokens) initialized with ESLint, Prettier, Jest, Vitest, and CI workflows.
  * Initial Sequelize migrations for core tables (`users`, `refresh_tokens`, `password_reset_tokens`, `store_settings`, `audit_logs`, `notifications`).
  * Custom JWT Login, Register, Refresh Rotation (`HttpOnly` cookie), Logout, Forgot/Reset Password via Nodemailer.
  * `GET /api/v1/health` + Plesk staging/production Node.js Extension + Nginx reverse proxy + `npm run db:migrate` verified without SSH.

### Phase 2: Multi-Category Catalog, ImageKit Media & Storefront Discovery (Sprints 2–3 — Weeks 3–6)
* **Sprint 2 (Weeks 3–4 — Backend Catalog & Admin Catalog UI):**
  * Sequelize migrations for `age_groups`, `categories`, `brands` (optional), `sizes`, `colors`, `products`, `product_attributes`, `product_images`, `product_variants`, `inventory_movements`.
  * Backend-mediated ImageKit.io `MediaModule` (Multer MIME/magic-byte validation, upload, reorder, delete).
  * Admin Dashboard layout (`/admin`), Admin Login, and CRUD pages for Categories, Attributes, Products, Bulk Variants, ImageKit Gallery, and Manual Inventory Adjustments.
* **Sprint 3 (Weeks 5–6 — Public Storefront & SEO/ISR):**
  * Design system primitives (`Button`, `Input`, `ProductCard`, `Modal`, `Drawer`, Skeletons).
  * Responsive Header, Mega Menu (Age Groups → Clothing/Footwear/Accessories), Mobile Drawer, Footer.
  * Editorial Homepage (`/`), Category Listing (`/categories/[slug]`), Search & Multi-Facet Filter (`/search`), Product Detail Page (`/products/[slug]`) with ImageKit gallery, Variant Matrix selector, Size Guide modal, and 6 Static Trust Pages.
  * Dynamic `generateMetadata`, Canonical URLs, JSON-LD `Product` schema, `/sitemap.xml`, `/robots.txt`, and `/api/revalidate` webhook.

### Phase 3: Cart, Strict COD Checkout & Fulfillment Engine (Sprints 4–5 — Weeks 7–10)
* **Sprint 4 (Weeks 7–8 — Cart, Delivery Zones, Coupons & Atomic COD Checkout):**
  * Sequelize migrations for `carts`, `cart_items`, `delivery_zones`, `delivery_zone_districts`, `coupons`, `orders`, `order_items`, `order_addresses`, `order_status_history`, `blacklisted_phones`.
  * Persistent Guest (`X-Cart-Token`) & Customer Cart + Login Merge + Live Stock/Price Validation + Slide-over Cart Drawer.
  * BD Phone normalizer, Delivery Zone & Free Delivery engine, Coupon validator.
  * **TDD Core:** Atomic `POST /api/v1/orders` with `Idempotency-Key`, InnoDB `SELECT ... FOR UPDATE ORDER BY id ASC`, COD cap check, blacklist check, strict `payment_method = 'COD'`, Nodemailer confirmation & admin alert emails.
  * Mobile-first COD Checkout page (`/checkout`) and Order Confirmation page (`/order-confirmation/[orderNumber]`) with optional guest account upgrade.
* **Sprint 5 (Weeks 9–10 — Admin COD Operations, Customer Portal & P1 Features):**
  * Admin COD Order Queue (`/admin/orders`), Order Detail (`/admin/orders/[id]`), strict State Machine transitions with idempotent auto-stock restoration, COD Cash Collection toggle, and `@media print` COD Invoice/Packing Slip.
  * Admin Delivery Zones, Coupons, Customers & Phone Blacklist, Store Settings.
  * Public Order Tracking (`/track-order`), Customer Dashboard (`/account/*`: Profile, Saved BD Addresses, Order History, `PENDING` self-cancel).
  * P1: Wishlist (`/account/wishlist`), Related Products on PDP, Verified Buyer Reviews + Admin Moderation (`/admin/reviews`).

### Phase 4: Reporting, QA Hardening & Production Go-Live (Sprint 6 — Weeks 11–12)
* **Goal:** Complete P1 reporting, execute full E2E/concurrency/security/performance/accessibility audits, load real initial catalog data, and launch on Plesk VPS.
* **Key Deliverables:**
  * Admin Dashboard KPI Overview (`/admin`) & Sales/COD Reconciliation Reports + CSV Export (`/admin/reports`).
  * Playwright E2E suite (Mobile `390px` & Desktop `1280px`), MariaDB concurrency race tests, k6 load test, Lighthouse Mobile CWV optimization, and Axe-Core WCAG 2.1 AA fixes.
  * Security hardening review (Nginx headers, rate limits, cookie flags, backup schedule).
  * Production Plesk deployment, Admin training, and Launch Checklist sign-off.

---

## 4. Detailed Task Breakdown & Dependencies

| Task ID | Task Description | Sprint | Depends On | Primary Owner |
| :--- | :--- | :---: | :---: | :--- |
| **T-01** | Initialize `velora-api` & `velora-web` repos, TypeScript strict config, lint/test runners | S1 | — | Full-Stack Lead |
| **T-02** | Configure Sequelize + `mysql2` + `sequelize-cli` migrations & `velora_test` MariaDB | S1 | T-01 | Backend Dev |
| **T-03** | Build Custom JWT Auth (`register`, `login`, `refresh`, `logout`, `forgot/reset-password`) + Nodemailer | S1 | T-02 | Backend Dev |
| **T-04** | Configure Plesk VPS Nginx domains (`domain.com`, `api.domain.com`), SSL, & Node.js Extension smoke deploy | S1 | T-01, T-02 | Tech Lead / DevOps |
| **T-05** | Build Catalog, Attributes & Variants schema + Admin REST CRUD endpoints | S2 | T-02, T-03 | Backend Dev |
| **T-06** | Build Backend-Mediated ImageKit.io `MediaModule` (validation, upload, delete) | S2 | T-05 | Backend Dev |
| **T-07** | Build Admin Layout, Login, Catalog/Variant/Inventory & ImageKit Uploader UI | S2 | T-03, T-05, T-06 | Frontend Dev |
| **T-08** | Build Design System tokens & core UI library (Warm Ivory/Charcoal/Gold, `ProductCard`, Drawers) | S3 | T-01 | Frontend / UI Lead |
| **T-09** | Build Public Storefront pages (Home, Category, Search/Filters, PDP, Size Guide, Static Pages) | S3 | T-05, T-08 | Frontend Dev |
| **T-10** | Implement Next.js ISR, `generateMetadata`, JSON-LD `Product` schema, Sitemap & `/api/revalidate` | S3 | T-09 | Frontend Dev |
| **T-11** | Build Cart API (Guest/User + Merge + Live Validation) & Cart Drawer/Page UI | S4 | T-05, T-09 | Full-Stack |
| **T-12** | Build Delivery Zones, Coupons & BD Phone validation modules (TDD unit tests first) | S4 | T-02 | Backend Dev |
| **T-13** | Build Atomic COD Checkout (`POST /orders`, InnoDB row lock, Idempotency, COD Cap, Nodemailer) | S4 | T-11, T-12 | Backend Dev |
| **T-14** | Build Mobile-First COD Checkout UI, Order Confirmation & Guest Upgrade flow | S4 | T-13 | Frontend Dev |
| **T-15** | Build Admin COD Order Queue, State Machine, Auto-Stock Restore, Cash Collection & Print Invoice | S5 | T-13, T-07 | Full-Stack |
| **T-16** | Build Public Order Tracking (`/track-order`) & Customer Portal (`/account/*`, Self-Cancel) | S5 | T-13, T-03 | Full-Stack |
| **T-17** | Build P1 Features: Wishlist, Related Products, Verified Reviews, Customer Blacklist | S5 | T-15, T-16 | Full-Stack |
| **T-18** | Build Admin Dashboard KPIs, Sales/COD Reconciliation Reports & CSV Export | S6 | T-15 | Full-Stack |
| **T-19** | Execute Playwright E2E, Concurrency Race Tests, k6 Load Test, Security & WCAG 2.1 AA Audit | S6 | T-14..T-18 | QA Engineer |
| **T-20** | Production Plesk Deploy, Sequelize Migrate/Seed, Plesk Backup Schedule & UptimeRobot Setup | S6 | T-04, T-19 | Tech Lead |

### Critical Path Dependency Graph

```mermaid
flowchart LR
    T01["T-01 Scaffolding"] --> T02["T-02 Sequelize/MariaDB"]
    T02 --> T03["T-03 Custom JWT Auth"]
    T02 --> T05["T-05 Catalog & Variants"]
    T05 --> T09["T-09 Storefront UI"]
    T05 --> T11["T-11 Cart System"]
    T02 --> T12["T-12 Delivery & Coupons"]
    T11 & T12 --> T13["T-13 Atomic COD Checkout"]
    T13 --> T14["T-14 Checkout UI"]
    T13 --> T15["T-15 Admin COD Workflow"]
    T14 & T15 --> T19["T-19 E2E, Load & Security QA"]
    T04["T-04 Plesk Smoke Test"] --> T20["T-20 Production Launch"]
    T19 --> T20
```

---

## 5. Recommended Lean Team Roles

For a single-owner online retail shop, a **lean 3-to-4 person team** (or 2 senior full-stack engineers + part-time UI/QA) is optimal:

| Role | Allocation | Core Responsibilities |
| :--- | :---: | :--- |
| **Full-Stack Technical Lead / Backend Engineer** | 1.0 FTE | NestJS architecture, Sequelize/MariaDB schema & row-locking transactions, Custom JWT, ImageKit/Nodemailer integration, Plesk VPS deployment & CI/CD. |
| **Frontend Engineer (Next.js / Tailwind)** | 1.0 FTE | App Router RSC/ISR pages, SEO/JSON-LD, responsive mobile-first storefront & Admin Dashboard UI, Vitest/RTL tests. |
| **UI/UX Designer** | 0.5 FTE (Sprints 1–3) | Figma design system variables, mobile/desktop high-fidelity screens, icon set, size guide visual layouts, UX QA. |
| **QA & Automation Engineer** | 0.5 FTE (Sprints 4–6) | Playwright E2E suite, MariaDB concurrency & security testing, mobile Android device testing, Lighthouse/Axe-Core audits. |
| **Store Owner (Product Owner)** | Stakeholder | Approves sprint demos, provides SMTP & ImageKit credentials, supplies initial product catalog/photos, executes final UAT sign-off. |

---

## 6. Project Risk Register

| Risk ID | Risk Description | Likelihood | Impact | Mitigation & Contingency Plan |
| :--- | :--- | :---: | :---: | :--- |
| **R-01** | **Plesk No-SSH Build / Memory OOM** (`next build` exceeding VPS RAM during deployment) | Medium | High | Validate Plesk build in Sprint 1 (`T-04`). If VPS RAM < 4 GB causes `next build` OOM, build artifacts in GitHub Actions and deploy pre-built `.next/standalone` + `dist/` via Plesk Git/File Manager. |
| **R-02** | **Fake COD Orders / RTO Financial Loss** | High | High | Enforce checkout rate limiting (5/15m), idempotency key, configurable COD cap (৳25,000 / 10 items), phone blacklist, and mandatory Admin confirmation before dispatch. |
| **R-03** | **SMTP Emails Landing in Spam** | Medium | Medium | Verify SPF, DKIM, and DMARC DNS records on the provided SMTP domain before launch; run mail-tester.com score check (target ≥ 8/10). |
| **R-04** | **Inventory Overselling Under Traffic Spikes** | Low | High | Mandatory InnoDB `SELECT ... FOR UPDATE ORDER BY id ASC` tested via automated 10-way concurrency suite (`TC-CHK-05`) before launch. |
| **R-05** | **ImageKit.io Free Tier Bandwidth Cap (20 GB/mo)** | Low | Medium | Enforce 5 MB upload limit, serve `f-auto,q-auto` responsive widths, and monitor ImageKit usage dashboard monthly (upgrade to paid tier or swap `MediaService` if traffic grows). |
| **R-06** | **Catalog Data Entry Bottleneck Before Launch** | Medium | Medium | Deliver Admin Product & Variant CRUD in Sprint 2 so the store owner can begin uploading real products and photography during Sprints 4–5. |

---

## 7. Release Plan

1. **Alpha Release (End of Sprint 3):** Internal staging deployment of Catalog, Admin Product/ImageKit CRUD, and Public Storefront browsing.
2. **Beta / UAT Release (End of Sprint 5):** Feature-complete MVP on staging URL; Store Owner conducts end-to-end COD ordering, phone verification, invoice printing, and stock restoration UAT.
3. **Production Release v1.0.0 (End of Sprint 6):** Production cutover on `https://<domain>` and `https://api.<domain>` with initial real catalog seeded, followed by a 7-day hypercare monitoring window.

---

## 8. Plesk Production Deployment Checklist (No SSH)

- [ ] **DNS & SSL:** `A` records for `<domain>` and `api.<domain>` point to Plesk VPS IP; Let's Encrypt SSL certificates active with **Permanent SEO-safe 301 Redirect HTTP → HTTPS** enabled.
- [ ] **MariaDB Setup:** Production database `velora_db` (`utf8mb4_unicode_ci`) and least-privilege user `velora_user@127.0.0.1` created in Plesk Databases; port `3306` blocked externally.
- [ ] **Nginx Proxy Rules:** `client_max_body_size 10M;` added to `api.<domain>` Additional Nginx Directives; security headers (`HSTS`, `X-Content-Type-Options`, `X-Frame-Options`) verified.
- [ ] **Environment Variables:** All production secrets (`DB_PASS`, `JWT_*_SECRET`, `IMAGEKIT_PRIVATE_KEY`, `SMTP_PASS`, `REVALIDATE_SECRET`) entered in Plesk Node.js Custom Environment Variables.
- [ ] **Sequelize Migrations & Bootstrap Seed:** Run `db:migrate` and `db:seed:init` via Plesk Node.js UI; verify all 30 tables (plus `SequelizeMeta`) created with `InnoDB` engine via phpMyAdmin.
- [ ] **Admin Password Hardening:** Immediately change default seeded Admin password to a unique ≥ 14-character passphrase.
- [ ] **Smoke Tests:** `GET https://api.<domain>/api/v1/health` returns `200 OK` (`db: "connected"`); storefront loads with valid SSR HTML and ImageKit images.

---

## 9. Go-Live Launch Checklist

- [ ] Minimum 20–50 real products across Baby, Kids, Teens, and Adults uploaded with `3:4` photos, accurate BDT prices, and verified variant stock.
- [ ] Bangladesh Delivery Zones (`Inside Dhaka City`, `Dhaka Suburbs`, `Outside Dhaka`), Free Delivery threshold, and COD Order Cap verified in `/admin/settings`.
- [ ] Store legal/trust pages (`/about`, `/contact`, `/faq`, `/privacy-policy`, `/return-policy`, `/terms`) populated with real business address, phone, Trade License/DBID details (as applicable), and reviewed.
- [ ] Live end-to-end test COD order placed on a real Bangladeshi Android smartphone (4G), confirmed in Admin, invoice printed, and cancelled to verify stock restoration + Nodemailer email delivery.
- [ ] `/sitemap.xml` submitted to Google Search Console; `/robots.txt` verified disallowing `/admin`, `/account`, `/cart`, `/checkout`.
- [ ] UptimeRobot monitoring active on storefront & API `/health` endpoint; Plesk Backup Manager scheduled (Daily incremental + Weekly full to off-server storage).

---

## 10. Post-Launch Maintenance Plan

| Cadence | Operational Activity | Owner |
| :--- | :--- | :--- |
| **Daily** | Process `PENDING` COD orders, reconcile courier cash collection, review low-stock alerts, check UptimeRobot/SMTP alerts. | Store Owner |
| **Weekly** | Inspect `notifications` table for any `FAILED` Nodemailer emails; review Plesk disk space and MariaDB backup completion status; check ImageKit monthly bandwidth meter. | Store Owner / Dev Support |
| **Monthly** | Run `npm audit` on `velora-api` and `velora-web`, apply minor security patches via staging → Plesk production deploy, purge expired guest carts (> 30 days) and expired refresh tokens. | Dev Support |
| **Quarterly** | Execute a test restore of the latest Plesk MariaDB backup into a temporary staging database to verify RPO/RTO recovery integrity; review Lighthouse Core Web Vitals. | Dev Support |