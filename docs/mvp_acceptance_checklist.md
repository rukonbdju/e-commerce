# DOCUMENT 12: MVP ACCEPTANCE CHECKLIST

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Document ID:** `VEL-DOC-12`  
**Version:** 1.0  
**Purpose:** Formal release-gate checklist that must achieve **100% PASS** on all P0 gates before signing off MVP v1.0.0 for public launch on the Plesk VPS.

---

## 1. Core Business & COD-Only Integrity Gates (P0 — Mandatory)

- [ ] **Zero Non-COD Payments:** Confirmed no online payment gateways (SSLCommerz, Stripe, Visa/Mastercard) or MFS (bKash, Nagad, Rocket) exist anywhere in the storefront UI, checkout flow, emails, or API.
- [ ] **Configurable Store Identity:** Changing the Store Name and Order Prefix in `/admin/settings` updates the storefront header, SEO `<title>`, new order numbers, and Nodemailer emails without code edits.
- [ ] **Product-First Merchandising:** Confirmed zero `/brands` pages, zero Featured Brand strips, and zero prominent brand labels on product cards; `brand_id` remains strictly optional in Admin.
- [ ] **Guest & Registered COD Checkout:** Both an unauthenticated Guest and a logged-in Customer can complete a full COD order on a mobile device (`390px` viewport).
- [ ] **Bangladesh Validation:** Checkout rejects invalid BD phone prefixes (e.g., `011...`), accepts and normalizes `+8801[3-9]XXXXXXXX` to `01XXXXXXXXX`, and calculates accurate zone-based delivery fees (Inside Dhaka, Suburbs, Outside Dhaka) + Free Delivery threshold.
- [ ] **COD Cap & Blacklist Protection:** Orders exceeding configured `max_cod_amount` or `max_cod_items` are rejected with a clear message; phone numbers added to `/admin/customers` Blacklist are blocked (`403`).
- [ ] **Duplicate & Concurrency Protection:** Repeating a checkout with the same `Idempotency-Key` does not create a duplicate order; 10 concurrent orders for a variant with `stock = 1` result in exactly 1 order (`201`) and 9 stock errors (`409`), leaving `stock = 0`.

---

## 2. Catalog, Inventory & COD Fulfillment Gates (P0 — Mandatory)

- [ ] **Age-Segmented & Variant Catalog:** Admin can create products across Baby (`0-2Y`), Kids (`2-12Y`), Teens (`13-19Y`), and Adults (`20+`) with configurable Clothing Sizes, Shoe Sizes, and Color swatches without hardcoding.
- [ ] **Backend-Mediated ImageKit.io Uploads:** Admin uploads JPG/PNG/WEBP images (≤ 5 MB) through NestJS → verified stored on ImageKit.io and rendered via CDN URLs; invalid file types/oversized files are rejected; deleting an image removes it from both ImageKit.io and MariaDB.
- [ ] **COD State Machine & Auto-Stock Restoration:**
  - [ ] Placing an order immediately reserves stock (`ORDER_RESERVE`).
  - [ ] Admin can transition `PENDING` → `CONFIRMED` → `PROCESSING` → `SHIPPED` (with optional courier name/tracking) → `DELIVERED` and mark COD Cash Collected.
  - [ ] Transitioning to `CANCELLED`, `FAILED_DELIVERY`, or `RETURNED` automatically restores exact variant stock **once** (`stock_restored = true`) and logs `inventory_movements`.
  - [ ] Invalid transitions (e.g., `CANCELLED` → `SHIPPED`) are blocked (`400`).
- [ ] **Printable COD Invoice:** Clicking "Print COD Packing Slip" produces a clean, readable A4/thermal layout displaying Order #, Customer Phone/Address, Itemized SKUs/Sizes, and prominent `CASH ON DELIVERY — AMOUNT DUE: ৳X`.
- [ ] **Public Order Tracking & Customer Self-Cancel:** Any user can track an order on `/track-order` via Order # + Phone; logged-in customers can cancel their own order *only* while `PENDING`.

---

## 3. Authentication, Security & Notifications Gates (P0 — Mandatory)

- [ ] **Custom JWT Auth:** Registration, Login, silent Refresh Token rotation (`HttpOnly`, `Secure`, `SameSite=Lax` cookie), Logout (revokes DB token), and Forgot/Reset Password via Nodemailer work end-to-end.
- [ ] **Admin Route Isolation:** Unauthenticated requests to `/api/v1/admin/*` return `401`; `CUSTOMER` JWT requests return `403`.
- [ ] **Rate Limiting & Headers:** Login, Checkout, Tracking, and Contact endpoints enforce rate limits (`429`); Plesk Nginx enforces HTTPS + HSTS + Helmet security headers.
- [ ] **Nodemailer Resilience:** Order confirmation, Admin new-order alert, and password reset emails deliver cleanly via provided SMTP credentials; simulated SMTP outage logs `FAILED` in `notifications` without failing order creation.

---

## 4. SEO, Performance, Accessibility & P1 Gates

- [ ] **SEO & ISR:** Homepage, Category, and PDP return server-rendered HTML with dynamic `<title>`, canonical URL, Open Graph tags, JSON-LD `Product` schema, `/sitemap.xml`, and `/robots.txt` blocking `/admin`, `/account`, `/cart`, `/checkout`.
- [ ] **On-Demand Revalidation:** Updating a product price or stock in Admin triggers `/api/revalidate` and updates the live storefront PDP within seconds.
- [ ] **Mobile Performance:** Lighthouse Mobile score achieves LCP ≤ 2.5s, CLS ≤ 0.10, INP ≤ 200ms on Homepage, Category, and PDP.
- [ ] **Accessibility:** `@axe-core/playwright` reports zero critical or serious WCAG 2.1 AA violations on core shopping pages.
- [ ] **P1 Modules Verified:** Wishlist, Related Products, Verified Buyer Reviews (only `DELIVERED` buyers; hidden until Admin approves), and Admin Sales/COD Reconciliation Reports + CSV Export work accurately.

---

## 5. Plesk VPS (No SSH) Operational Sign-Off

- [ ] Both `velora-web` and `velora-api` run stably under Plesk Node.js 20 LTS Extension behind Nginx.
- [ ] `npm run db:migrate` executes cleanly via Plesk Node.js UI against MariaDB 10.6+ (InnoDB).
- [ ] Automated daily/weekly Plesk Backups (off-server) and UptimeRobot `/api/v1/health` alerts are active.

| Sign-Off Role | Name | Status | Date |
| :--- | :--- | :---: | :---: |
| **Technical Lead** | ______________________ | `[ ] Approved` | ____-__-__ |
| **QA Engineer** | ______________________ | `[ ] Approved` | ____-__-__ |
| **Store Owner (Client)** | ______________________ | `[ ] Approved` | ____-__-__ |