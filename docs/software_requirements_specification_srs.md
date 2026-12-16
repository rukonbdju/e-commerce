# DOCUMENT 02: SOFTWARE REQUIREMENTS SPECIFICATION (SRS)

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Document ID:** `VEL-DOC-02`  
**Standard Reference:** IEEE 830 / ISO/IEC/IEEE 29148 Inspired  
**Version:** 1.1 (Updated: Product-First Merchandising — Optional Secondary Brand Attribute)  
**Technology Baseline:** Next.js (App Router) · NestJS · Sequelize ORM · MariaDB (InnoDB) · Custom JWT · ImageKit.io · Nodemailer · Plesk VPS (Nginx, No SSH)  

---

## 1. Introduction

This Software Requirements Specification (SRS) defines the complete functional, non-functional, interface, data, security, and operational requirements for the **VELORA** online fashion retail platform. It serves as the authoritative technical contract between the business owner, software architects, full-stack developers, UI/UX designers, and QA engineers.

## 2. Purpose

The purpose of this document is to translate the business and product requirements in `01_PRD.md` into unambiguous, testable, implementation-ready software specifications with unique requirement identifiers (`SRS-FR-XXX`, `SRS-NFR-XXX`) and full bi-directional traceability.

## 3. Scope

The software system comprises:
1. **Storefront Web Application (`velora-web`):** Next.js (App Router, TypeScript, Tailwind CSS) serving public SEO-optimized pages, customer account pages, and the protected `/admin` dashboard.
2. **Backend REST API (`velora-api`):** NestJS (TypeScript) implementing all business logic, Custom JWT authentication, Sequelize ORM database access, backend-mediated ImageKit.io media operations, and Nodemailer SMTP notifications.
3. **Relational Database (`velora_db`):** MariaDB 10.6+ (InnoDB engine) hosted within Plesk.
4. **External Managed Services:** ImageKit.io (media storage & CDN transformations) and SMTP Mail Server (transactional email delivery).

## 4. Definitions and Terminology

| Term | Definition |
| :--- | :--- |
| **COD (Cash on Delivery)** | The sole payment method supported; customer pays 100% of `total_payable` in BDT cash upon parcel delivery. |
| **Product** | A catalog item representing a fashion style (e.g., "Air Runner Kids Sneaker" or "Cotton Baby Romper") linked to a Category, Age Group, and an optional Brand reference. |
| **Product Variant** | A purchasable SKU combination of a Product + specific Color + specific Size, holding its own `stock_quantity`, `price`, `sale_price`, and `sku`. |
| **Idempotency Key** | A client-generated UUID (`Idempotency-Key` header) sent on checkout to prevent duplicate order creation from double-clicks or network retries. |
| **Backend-Mediated Upload** | Pattern where Admin uploads image binaries to NestJS via `multipart/form-data`, NestJS validates & pushes to ImageKit.io using private SDK keys, and persists `fileId` + `url` in MariaDB. |
| **RTO (Return to Origin)** | A shipped COD parcel that could not be delivered (`Failed Delivery`) and is returned to the merchant. |
| **InnoDB Row Lock** | MariaDB `SELECT ... FOR UPDATE` inside a Sequelize transaction to serialize concurrent stock updates on the same variant. |

## 5. System Overview

VELORA operates as a decoupled two-tier Node.js web architecture deployed behind **Nginx** on a **Plesk VPS (no SSH access)**:
* `https://<domain>` → Nginx reverse proxy → Next.js Node.js process (`velora-web`).
* `https://api.<domain>` → Nginx reverse proxy → NestJS Node.js process (`velora-api`).
* `velora-api` connects locally (`127.0.0.1:3306`) to Plesk **MariaDB** via **Sequelize ORM (`mysql2`)**.
* `velora-web` **never** connects directly to MariaDB; all reads and mutations flow through `velora-api` REST endpoints.

## 6. Product Perspective

VELORA is a standalone, self-contained, single-owner B2C eCommerce system (not a SaaS platform). It replaces manual social-media order taking with a structured catalog, automated inventory accounting, and a controlled COD order pipeline.

## 7. System Architecture Overview

* **Presentation Layer:** Next.js App Router utilizing React Server Components (RSC), ISR/SSR for public catalog SEO, and Client Components for interactive filters, cart, checkout, and admin forms.
* **Application Layer:** NestJS modular monolith (`AuthModule`, `CatalogModule`, `MediaModule`, `CartModule`, `OrderModule`, `InventoryModule`, `CouponModule`, `DeliveryModule`, `ReviewModule`, `AdminModule`, `MailModule`).
* **Persistence Layer:** MariaDB 10.6+ (InnoDB, `utf8mb4_unicode_ci`) managed via `sequelize-typescript` models and `sequelize-cli` migrations.
* **Media Layer:** ImageKit.io Free Tier accessed exclusively by `MediaModule` for uploads/deletions, and directly via HTTPS CDN URLs by browsers for optimized image delivery.

## 8. User Classes

| User Class | Technical Role | Authentication State | Primary Interface |
| :--- | :--- | :--- | :--- |
| **Guest Shopper** | `GUEST` | Unauthenticated (optional `X-Cart-Token`) | Public Storefront (`/`, `/categories/*`, `/products/*`, `/checkout`, `/track-order`) |
| **Registered Customer** | `CUSTOMER` | Authenticated via JWT Access + `HttpOnly` Refresh Cookie | Storefront + `/account/*` |
| **Store Owner (Admin)** | `ADMIN` | Authenticated via JWT Access + `HttpOnly` Refresh Cookie (`role === 'ADMIN'`) | Protected Admin Panel (`/admin/*`) |

## 9. Functional Requirements

Every functional requirement below maps directly to `01_PRD.md` and specifies testable behavior.

### SRS-FR-001: Configurable Store Identity & Settings
* **Description:** The system shall store and serve configurable shop identity settings (store name, logo URL, tagline, contact email, phone, address, order prefix, COD caps, free delivery threshold) from the database.
* **Actor:** Admin (write), System / All Users (read).
* **Preconditions:** `store_settings` table initialized with default seed record (`VELORA`, prefix `VLR-`).
* **Main Flow:**
  1. Storefront requests public store configuration (`GET /api/v1/settings/public`).
  2. NestJS returns cached store metadata and active COD/delivery thresholds.
  3. Admin updates settings via `PATCH /api/v1/admin/settings`; backend invalidates cache and triggers storefront revalidation.
* **Alternative Flow:** If `store_settings` is temporarily unreachable, frontend falls back to environment variable defaults.
* **Business Rules:** `BR-01`, `BR-07`.
* **Expected Result:** Changing the store name in Admin updates the storefront header, footer, metadata, and outgoing Nodemailer templates without code redeployment.
* **Acceptance Criteria:** Updating store name from `VELORA` to `VELORA BD` reflects across SSR metadata and new emails within 60 seconds.
* **Priority:** P0

### SRS-FR-002: Category & Age-Group Catalog Browsing
* **Description:** The system shall allow users to browse products by Category and Subcategory with SEO-friendly slugs and pagination, and to filter them by Age Group (Baby, Kids, Teens, Adults). A product may have no Age Group.
* **Actor:** Guest, Customer.
* **Preconditions:** At least one active Category and published Product with ≥ 1 active variant exists.
* **Main Flow:**
  1. User navigates to `/categories/[slug]`.
  2. Next.js fetches category details and paginated product list from `GET /api/v1/products`.
  3. System renders product cards showing primary ImageKit thumbnail, Product title, VAT-inclusive BDT price (and strikethrough original price if on sale), color swatch dots, and stock badge.
* **Alternative Flow:** If slug does not exist or is inactive, return HTTP `404` and render custom Not Found page.
* **Business Rules:** `BR-02`. Only products with `status = 'ACTIVE'` appear on public storefronts. Brand names are not highlighted on product cards.
* **Expected Result:** Accurate, paginated product listings load with valid SEO metadata.
* **Acceptance Criteria:** Category pages return HTTP `200`, display ≤ 24 items per page, and support page navigation without state corruption.
* **Priority:** P0

### SRS-FR-003: Full-Text Search & Multi-Facet Filtering
* **Description:** The system shall support keyword search and combinable attribute filters (Category, Age Group, Gender, Size, Color, Min/Max Price BDT, In-Stock Only, plus optional secondary Brand filter) and sorting.
* **Actor:** Guest, Customer.
* **Preconditions:** Catalog contains indexed products and variants.
* **Main Flow:**
  1. User enters a search query (e.g., `"kids sneaker"`) and/or selects filters on `/search` or category pages.
  2. Frontend updates URL query parameters (`?q=sneaker&ageGroup=kids&size=EU-30&minPrice=1000&maxPrice=5000&sort=price_asc`).
  3. NestJS queries MariaDB using parameterized Sequelize joins/filters and returns matching products + available facet counts + pagination metadata.
* **Alternative Flow:** No products match criteria → return empty array `[]` and render an "Empty State" UI with a "Clear Filters" action.
* **Business Rules:** Price filtering must evaluate effective price (`COALESCE(sale_price, price)`).
* **Expected Result:** Filtered results strictly satisfy all active filter predicates and remain shareable via URL.
* **Acceptance Criteria:** Combining Category + Size + Price Range returns only products possessing at least one active variant matching all criteria; query responds in < 300ms (p95).
* **Priority:** P0

### SRS-FR-004: Product Detail Page (PDP) & Variant Matrix Selection
* **Description:** The system shall display complete product details, ImageKit gallery, interactive Color and Size variant selectors, live stock availability, and a Size Guide modal.
* **Actor:** Guest, Customer.
* **Preconditions:** Product exists and `status = 'ACTIVE'`.
* **Main Flow:**
  1. User opens `/products/[slug]`.
  2. System fetches product, category, optional brand metadata, ordered `product_images`, `product_attributes`, and active `product_variants`.
  3. User selects a Color swatch → Size selector dynamically highlights available vs. out-of-stock sizes for that Color.
  4. Selecting a valid Color + Size updates displayed SKU, effective BDT price, and live stock indicator ("In Stock", "Only X left", or "Out of Stock").
* **Alternative Flow:** All variants have `stock_quantity = 0` → "Add to Cart" button is disabled and displays "Out of Stock".
* **Business Rules:** `BR-02`. Out-of-stock variants cannot be added to cart.
* **Expected Result:** User unambiguously selects a concrete `variant_id` before adding to cart.
* **Acceptance Criteria:** Switching between variants updates price, SKU, and stock state instantaneously with zero console/hydration errors.
* **Priority:** P0

### SRS-FR-005: Persistent Shopping Cart & Server Validation
* **Description:** The system shall manage persistent shopping carts for both Guests and Registered Customers, validating variant stock and prices against MariaDB.
* **Actor:** Guest, Customer.
* **Preconditions:** Selected `variant_id` exists and `is_active = true`.
* **Main Flow:**
  1. User adds a variant (`variant_id`, `quantity`) via `POST /api/v1/cart/items`.
  2. For Guests, backend creates/uses a secure UUID `cart_token` stored in client cookie/localStorage; for Customers, cart is bound to `user_id`.
  3. Backend verifies `quantity <= variant.stock_quantity` and `quantity >= 1`.
  4. On `GET /api/v1/cart`, backend recalculates live prices, flags any item whose stock dropped below requested quantity, and returns subtotal.
  5. When a Guest logs in, `POST /api/v1/cart/merge` merges guest cart items into the user's cart (capping merged quantities at available stock).
* **Alternative Flow:** Requested quantity exceeds available stock → return HTTP `409 Conflict` with `{ availableStock: N }` so UI prompts adjustment.
* **Business Rules:** `BR-02`, `BR-07`.
* **Expected Result:** Cart accurately reflects live inventory and pricing at all times.
* **Acceptance Criteria:** Guest cart persists across browser refresh, merges cleanly upon login, and blocks quantities exceeding variant stock.
* **Priority:** P0

### SRS-FR-006: Custom JWT Authentication & Password Recovery
* **Description:** The system shall provide secure registration, login, token refresh, logout, and email-based password reset using NestJS Custom JWT Auth and Nodemailer.
* **Actor:** Guest, Customer, Admin.
* **Preconditions:** Valid SMTP configuration for Nodemailer; `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` configured.
* **Main Flow (Login & Refresh):**
  1. User submits `email` + `password` to `POST /api/v1/auth/login`.
  2. NestJS verifies password hash (`bcrypt`, cost ≥ 12) and checks `is_active = true`.
  3. Backend issues short-lived JWT Access Token (15 min) in response body/cookie and a Refresh Token (7 days) stored hashed in `refresh_tokens` table and sent via `HttpOnly`, `Secure`, `SameSite=Lax` cookie.
  4. On `POST /api/v1/auth/refresh`, backend validates and rotates the refresh token (revoking the old token).
  5. On `POST /api/v1/auth/forgot-password`, backend generates a single-use cryptographic token (expires in 30 min), stores its SHA-256 hash, and emails a reset link via Nodemailer.
* **Alternative Flow:** Invalid credentials → return generic HTTP `401 Unauthorized` ("Invalid email or password") and increment rate-limit counter. Reused revoked refresh token → revoke all active sessions for that user.
* **Business Rules:** Passwords must be ≥ 8 characters containing at least 1 letter and 1 number.
* **Expected Result:** Secure, stateless-access / revocable-refresh session lifecycle with zero Supabase dependency.
* **Acceptance Criteria:** Expired access token refreshes silently; logged-out refresh token is rejected with `401`; password reset link expires after 30 minutes or single use.
* **Priority:** P0

### SRS-FR-007: Bangladesh Delivery Zone & Coupon Validation at Checkout
* **Description:** The system shall validate Bangladesh phone numbers and addresses, calculate zone-based delivery charges with free-delivery threshold logic, and validate coupon codes server-side.
* **Actor:** Guest, Customer.
* **Preconditions:** Cart has ≥ 1 valid in-stock item; Delivery Zones configured in MariaDB.
* **Main Flow:**
  1. User enters/selects Name, BD Phone (regex `^(?:\+88)?01[3-9]\d{8}$`), optional Email, Division, District, Area, and Street Address.
  2. User optionally enters a coupon code and clicks "Apply" (`POST /api/v1/coupons/validate`).
  3. Backend validates coupon (`is_active`, `starts_at <= NOW() <= expires_at`, `used_count < max_uses`, `subtotal >= min_order_value`).
  4. Backend computes `discount_amount` (Fixed BDT or Percentage capped at `subtotal`), `net_subtotal = subtotal - discount_amount`, looks up `delivery_zone` charge for selected District/Zone, and sets `delivery_charge = 0` if `net_subtotal >= free_delivery_threshold`.
* **Alternative Flow:** Invalid/expired coupon → return HTTP `400` with specific reason ("Coupon expired", "Minimum order ৳1,500 required"). Invalid BD phone → return HTTP `400` validation error.
* **Business Rules:** `BR-02`, `BR-08`.
* **Expected Result:** Exact breakdown of Subtotal, Discount, Delivery Charge, and Total Payable (BDT) displayed before order submission.
* **Acceptance Criteria:** Server recalculates all totals independently on final order placement (never trusting client-sent prices or fees).
* **Priority:** P0

### SRS-FR-008: Atomic COD Order Placement & Duplicate Prevention
* **Description:** The system shall create Cash on Delivery orders atomically inside a MariaDB InnoDB transaction with row-level stock locking, COD cap enforcement, blacklist checking, idempotency, and Nodemailer notifications.
* **Actor:** Guest, Customer.
* **Preconditions:** Valid cart, valid BD delivery address, `Idempotency-Key` header provided.
* **Main Flow:**
  1. Client sends `POST /api/v1/orders` with checkout payload and `Idempotency-Key`.
  2. Backend checks if `Idempotency-Key` already exists → if yes, return previously created order (`200 OK`) without duplicating.
  3. Backend normalizes BD phone to `01XXXXXXXXX` and checks `blacklisted_phones` → if blocked, reject (`403 Forbidden`).
  4. Backend enforces COD order cap (`total_payable <= max_cod_amount` and `total_items <= max_cod_items`).
  5. Inside a **Sequelize Managed Transaction (`READ COMMITTED` + `LOCK.UPDATE`)**:
     a. Lock all `product_variants` rows in cart (`SELECT ... FOR UPDATE`, ordered by `id ASC` to prevent deadlocks).
     b. Verify every variant is active and `stock_quantity >= requested_quantity`.
     c. Recalculate subtotal, coupon discount (and increment `coupon.used_count` atomically), delivery charge, and `total_payable`.
     d. Decrement `product_variants.stock_quantity` and insert `inventory_movements` (`type = 'ORDER_RESERVE'`).
     e. Generate unique `order_number` (`{PREFIX}-{YYYYMMDD}-{SEQ}`).
     f. Insert `orders` (`payment_method = 'COD'`, `status = 'PENDING'`), `order_items` (immutable snapshots), `order_addresses`, and `order_status_history`.
     g. Clear the user's/guest's cart.
  6. Commit transaction.
  7. Asynchronously dispatch Nodemailer confirmation email to customer (if email provided) and new-order alert email to Admin.
* **Alternative Flow:**
  * Insufficient stock on any variant → rollback entire transaction, return HTTP `409 Conflict` detailing unavailable items.
  * Nodemailer SMTP failure → log error to `notifications` table (`status = 'FAILED'`), **do not** fail or rollback the committed order.
* **Business Rules:** `BR-01`, `BR-02`, `BR-03`, `BR-07`, `BR-09`.
* **Expected Result:** Order persisted atomically with zero overselling, zero duplicate submissions, and 100% COD enforcement.
* **Acceptance Criteria:** 10 concurrent requests for a variant with `stock = 1` produce exactly 1 order (`201 Created`) and 9 stock errors (`409 Conflict`), leaving `stock = 0`.
* **Priority:** P0

### SRS-FR-009: Public Order Tracking & Customer Self-Service
* **Description:** The system shall allow guests and customers to track order status via Order Number + Phone Number, and allow logged-in customers to view order history and cancel `Pending` orders.
* **Actor:** Guest, Customer.
* **Preconditions:** Order exists in MariaDB.
* **Main Flow (Public Tracking):**
  1. User submits `order_number` and `phone` to `POST /api/v1/orders/track`.
  2. Backend matches normalized phone against `order_addresses.phone` and returns sanitized status timeline, courier tracking info (if shipped), and itemized summary.
* **Main Flow (Customer Self-Cancel):**
  1. Logged-in customer calls `POST /api/v1/orders/:id/cancel`.
  2. Backend verifies ownership (`order.user_id === req.user.id`) and `order.status === 'PENDING'`.
  3. Inside a Sequelize transaction, updates status to `CANCELLED`, appends `order_status_history`, restores variant stock (`type = 'ORDER_CANCEL_RESTORE'`), and commits.
* **Alternative Flow:** Order status is already `CONFIRMED` or later → return HTTP `400 Bad Request` ("Order is already confirmed; please contact support to cancel").
* **Business Rules:** `BR-04`, `BR-05`, `BR-06`.
* **Expected Result:** Transparent tracking without login; safe self-cancellation only prior to confirmation.
* **Acceptance Criteria:** Mismatched phone/order number returns generic `404`; cancelling a `PENDING` order immediately restores exact variant stock.
* **Priority:** P0

### SRS-FR-010: Admin Catalog, Variant & ImageKit Media Management
* **Description:** The system shall allow the Admin to manage Categories, Subcategories, optional Brand references, configurable Attributes, Products, Variants, and upload/delete product images via backend-mediated ImageKit.io integration.
* **Actor:** Admin (`role = 'ADMIN'`).
* **Preconditions:** Admin authenticated with valid JWT; ImageKit API keys configured in backend `.env`.
* **Main Flow (Image Upload):**
  1. Admin selects image file(s) in Product Form and submits `multipart/form-data` to `POST /api/v1/admin/products/:id/images`.
  2. NestJS (`Multer` memory storage) validates file MIME type (`image/jpeg`, `image/png`, `image/webp`) and file size (≤ 5 MB).
  3. NestJS uploads buffer to ImageKit.io via official `imagekit` Node SDK into folder `/velora/products/{productId}/`.
  4. NestJS stores returned `fileId`, `url`, `sort_order`, and `is_primary` in `product_images` table.
  5. On image deletion (`DELETE /api/v1/admin/products/:id/images/:imageId`), NestJS deletes the file from ImageKit via `fileId` and removes the DB row.
* **Alternative Flow:** Invalid MIME type or size > 5 MB → reject with `400 Bad Request` before calling ImageKit. ImageKit API error → return `502 Bad Gateway` and do not insert orphan DB record.
* **Business Rules:** Each active product should have ≥ 1 variant with unique `sku`. `brand_id` is strictly optional on products. Deleting a Category linked to existing products is blocked (soft-delete or deactivate instead).
* **Expected Result:** Clean catalog management with zero exposed ImageKit private keys and zero orphaned media files.
* **Acceptance Criteria:** Uploaded image renders on storefront using ImageKit CDN URL; deleting image removes it from both ImageKit and MariaDB.
* **Priority:** P0

### SRS-FR-011: Admin Inventory Adjustments & Movement Ledger
* **Description:** The system shall allow the Admin to manually adjust variant stock quantities with mandatory reasons and inspect the full inventory movement audit ledger.
* **Actor:** Admin.
* **Preconditions:** Product variant exists.
* **Main Flow:**
  1. Admin submits stock delta (`+50` or `-2`) and reason (`RESTOCK`, `DAMAGED`, `CORRECTION`) + optional note to `POST /api/v1/admin/inventory/adjust`.
  2. Inside a Sequelize transaction, backend locks variant row, verifies `stock_quantity + delta >= 0`, updates `stock_quantity`, and inserts an immutable `inventory_movements` row recording `previous_stock`, `change_amount`, `new_stock`, `reason`, and `admin_id`.
* **Alternative Flow:** Adjustment would result in negative stock → rollback and return `400 Bad Request`.
* **Business Rules:** Every stock mutation (manual or order-driven) must write an `inventory_movements` record.
* **Expected Result:** 100% auditable inventory ledger.
* **Acceptance Criteria:** Sum of all `inventory_movements.change_amount` for a variant equals its current `stock_quantity`.
* **Priority:** P0

### SRS-FR-012: Admin COD Order Management, State Machine & Cash Collection
* **Description:** The system shall enable the Admin to view, filter, confirm, process, ship, deliver, cancel, return, or mark failed delivery on COD orders, automatically managing stock restoration and tracking cash collection.
* **Actor:** Admin.
* **Preconditions:** Order exists in MariaDB.
* **Main Flow:**
  1. Admin opens `/admin/orders` and filters by status (`PENDING`, `CONFIRMED`, etc.), date range, phone, or order number.
  2. Admin updates order status via `PATCH /api/v1/admin/orders/:id/status` with `{ status, note, courierName?, trackingCode? }`.
  3. Backend validates transition against the allowed State Machine:
     * `PENDING` → `CONFIRMED` | `CANCELLED`
     * `CONFIRMED` → `PROCESSING` | `CANCELLED`
     * `PROCESSING` → `SHIPPED` | `CANCELLED`
     * `SHIPPED` → `DELIVERED` | `FAILED_DELIVERY`
     * `DELIVERED` → `RETURNED`
  4. If transitioning to `CANCELLED`, `FAILED_DELIVERY`, or `RETURNED` (and `stock_restored === false`), backend atomically restores all `order_items` quantities to `product_variants`, writes `inventory_movements`, and sets `stock_restored = true`.
  5. When marking `DELIVERED` (or via dedicated `PATCH /api/v1/admin/orders/:id/cash-collection`), Admin records `is_cash_collected = true`, `cash_collected_amount`, and `cash_collected_at`.
  6. Backend appends `order_status_history` and sends Nodemailer status update email to customer (if email exists).
* **Alternative Flow:** Invalid state transition (e.g., `CANCELLED` → `SHIPPED`) → return HTTP `400 Bad Request`.
* **Business Rules:** `BR-04`, `BR-05`. Stock restoration is idempotent (`stock_restored` flag prevents double restoration).
* **Expected Result:** Strict, error-proof COD fulfillment and cash reconciliation.
* **Acceptance Criteria:** Illegal status transitions are rejected; cancelling or returning an order restores stock exactly once; printable COD invoice displays all order details and "CASH ON DELIVERY — AMOUNT DUE: ৳X".
* **Priority:** P0

### SRS-FR-013: Admin Delivery Zones, Coupons & Customer Blacklist
* **Description:** The system shall allow the Admin to configure delivery zones/charges, manage discount coupons, view customer histories, and blacklist abusive phone numbers.
* **Actor:** Admin.
* **Preconditions:** Admin authenticated.
* **Main Flow:**
  1. Admin performs CRUD on `/api/v1/admin/delivery-zones` (e.g., Inside Dhaka ৳80, Suburbs ৳100, Outside Dhaka ৳140) and maps districts to zones.
  2. Admin performs CRUD on `/api/v1/admin/coupons` (code, type `PERCENTAGE`/`FIXED`, value, min order value, max uses, expiry).
  3. Admin views customers (`/api/v1/admin/customers`) and can add/remove phone numbers on `/api/v1/admin/blacklist` with a reason.
* **Alternative Flow:** Duplicate coupon code → return HTTP `409 Conflict`.
* **Business Rules:** `BR-07`, `BR-08`.
* **Expected Result:** Full commercial control without developer intervention.
* **Acceptance Criteria:** Updated delivery fee immediately applies to new checkout sessions; blacklisted phone number is blocked on checkout with `403`.
* **Priority:** P0 (Zones/Coupons), P1 (Customer Directory/Blacklist)

### SRS-FR-014: Wishlist & Verified Buyer Product Reviews
* **Description:** The system shall allow logged-in customers to manage a wishlist and submit verified product reviews subject to Admin approval.
* **Actor:** Customer (submit/wishlist), Admin (moderate).
* **Preconditions:** Customer authenticated (`role = 'CUSTOMER'`).
* **Main Flow (Reviews):**
  1. Customer calls `POST /api/v1/products/:id/reviews` with `{ rating: 1..5, title, comment }`.
  2. Backend verifies customer has at least one `orders` record with `status = 'DELIVERED'` containing `product_id`, and has not already reviewed this product.
  3. Backend saves review with `status = 'PENDING'`.
  4. Admin approves/rejects via `PATCH /api/v1/admin/reviews/:id`. Upon approval, product's `average_rating` and `review_count` are recalculated.
* **Alternative Flow:** Customer without a `DELIVERED` order attempts to review → return HTTP `403 Forbidden` ("Only verified buyers with delivered orders can review this product").
* **Business Rules:** `BR-10`.
* **Expected Result:** High-trust, spam-free product ratings.
* **Acceptance Criteria:** Unapproved reviews never appear on public PDP; approved reviews update average rating accurately.
* **Priority:** P1

### SRS-FR-015: Admin Sales & COD Reconciliation Reporting
* **Description:** The system shall generate date-range sales reports, COD cash collection summaries, top products/categories, and CSV exports.
* **Actor:** Admin.
* **Preconditions:** Admin authenticated; historical orders exist.
* **Main Flow:**
  1. Admin selects a date range on `/admin/reports`.
  2. `GET /api/v1/admin/reports/sales?from=...&to=...` aggregates total orders by status, gross merchandise value, total COD collected, pending COD receivable, and top 10 products/categories.
  3. Admin clicks "Export CSV" (`GET /api/v1/admin/reports/export`) to download a UTF-8 CSV file of orders.
* **Alternative Flow:** No orders in selected date range → return zeroed KPIs and empty table state.
* **Business Rules:** Cancelled/Returned/Failed orders are excluded from Net Revenue but counted in RTO/Cancellation metrics.
* **Expected Result:** Clear financial visibility for the single store owner.
* **Acceptance Criteria:** Exported CSV totals match dashboard KPI cards exactly.
* **Priority:** P1

## 10. External Interface Requirements

### 10.1 User Interfaces
* **Storefront & Admin:** Responsive web applications built with Next.js + Tailwind CSS targeting Mobile (`360px–767px`), Tablet (`768px–1023px`), and Desktop (`≥ 1024px`). Detailed in `07_UI_UX_DESIGN_SPECIFICATION.md`.

### 10.2 Hardware & Hosting Interfaces (Plesk VPS — No SSH)
* **Web Server:** Nginx reverse proxy managed via Plesk Domains & Proxy Rules.
* **Runtime:** Plesk Node.js Extension (Node.js 20 LTS) running two separate domain/subdomain apps (`velora-web` and `velora-api`).
* **Deployment Interface:** Plesk Git integration or Plesk File Manager + Plesk Node.js UI (`NPM Install`, `Run Node.js Script` for Sequelize migrations/builds, `Restart App`).

### 10.3 External Software Interfaces
1. **ImageKit.io REST API / Node SDK:** HTTPS outbound calls from `velora-api` for image upload (`imagekit.upload`) and deletion (`imagekit.deleteFile`); public HTTPS CDN URLs served to browsers.
2. **SMTP Mail Server (Nodemailer):** Outbound TLS/SSL SMTP connection (Port 587 STARTTLS or 465 SSL) from `velora-api` using provided SMTP credentials.

## 11. API Requirements

* **Protocol:** REST over HTTPS (JSON request/response payloads), prefixed `/api/v1`.
* **Validation:** Global NestJS `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) using `class-validator` DTOs.
* **Standard Response Envelope:**
  * Success: `{ "success": true, "data": { ... }, "meta": { ... } }`
  * Error: `{ "success": false, "error": { "code": "INSUFFICIENT_STOCK", "message": "...", "details": [...] }, "timestamp": "..." }`
* **CORS:** Strictly whitelisted to the storefront origin (`FRONTEND_URL`) with `credentials: true` for `HttpOnly` refresh cookies.
* **Rate Limiting:** `@nestjs/throttler` — global limit (100 req/min/IP) and strict endpoint limits on `/auth/login` (5 req/15 min), `/orders` (5 req/15 min), and `/orders/track` (15 req/15 min).

## 12. Database Requirements

* **Engine:** MariaDB 10.6+ using **InnoDB** storage engine exclusively (enforcing foreign keys and ACID transactions).
* **Character Set:** `utf8mb4` with `utf8mb4_unicode_ci` collation.
* **ORM:** **Sequelize** (`sequelize`, `sequelize-typescript`, `mysql2`, `sequelize-cli`) integrated via `@nestjs/sequelize`.
* **Connection Pooling:** Configured in Sequelize (`max: 10`, `min: 2`, `acquire: 30000`, `idle: 10000`) to stay well within Plesk MariaDB `max_connections` limits.
* **Migrations:** Schema changes strictly managed via versioned `sequelize-cli` migration files (never `sequelize.sync({ force: true })` or `alter: true` in production). Executed via `npm run db:migrate` from the Plesk Node.js Extension UI.

## 13. Security Requirements

* **SRS-SEC-01 (Password Hashing):** Hash passwords using `bcrypt` (cost factor 12) or `argon2id`. Never log or return password hashes.
* **SRS-SEC-02 (JWT & Cookies):** Access tokens expire in 15 minutes; Refresh tokens expire in 7 days, stored as SHA-256 hashes in MariaDB, transmitted exclusively via `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
* **SRS-SEC-03 (RBAC Guard):** Every `/api/v1/admin/*` route must enforce `JwtAuthGuard` + `RolesGuard('ADMIN')`.
* **SRS-SEC-04 (SQLi & XSS):** All queries strictly parameterized via Sequelize ORM; Helmet HTTP security headers enabled; user-generated inputs (reviews, contact messages) sanitized/escaped.
* **SRS-SEC-05 (Secret Management):** All credentials (`DB_PASSWORD`, `JWT_*_SECRET`, `IMAGEKIT_PRIVATE_KEY`, `SMTP_PASS`) injected exclusively via Plesk Node.js Environment Variables—never committed to Git.
* **SRS-SEC-06 (Audit Logging):** Admin mutations (order status changes, inventory adjustments, settings updates, blacklist actions) recorded in `audit_logs` with timestamp, IP, and payload diff.

## 14. Performance Requirements

*Measured under simulated 4G mobile throttling (1.6 Mbps down, 150ms RTT) on catalog pages with 1,000 products / 5,000 variants:*
* **LCP (Largest Contentful Paint):** ≤ 2.5 seconds on Homepage, Category, and PDP.
* **CLS (Cumulative Layout Shift):** ≤ 0.10 (enforced via explicit aspect ratios `3:4` on product images).
* **INP (Interaction to Next Paint):** ≤ 200 ms.
* **API Response Time:** p95 ≤ 300 ms for catalog/search reads; p95 ≤ 500 ms for atomic COD checkout write.
* **Image Payload:** All product images served via ImageKit.io with automatic format (`f-auto` WebP/AVIF) and responsive widths (`w-400` for cards, `w-1000` for PDP).

## 15. Availability and Reliability

* **Target Availability:** ≥ 99.5% monthly uptime.
* **Process Resilience:** Plesk Node.js Extension / Passenger automatically restarts crashed Node.js workers.
* **Graceful Degradation:** SMTP email delivery failures must never fail an order placement; failed email jobs are logged in `notifications` for inspection.
* **Health Check Endpoint:** `GET /api/v1/health` verifies NestJS liveness and MariaDB connectivity (`SELECT 1`).

## 16. Scalability Requirements

* **MVP Capacity Target:** Support up to 10,000 products (50,000 variants), 100 concurrent active shoppers, and 500 COD orders/day on a single Plesk VPS (2–4 vCPU, 4–8 GB RAM).
* **Horizontal Readiness:** Because NestJS is stateless (JWT + MariaDB), the API can be moved to a dedicated container cluster or multi-instance setup in the future without application rewrites.

## 17. Accessibility Requirements

* Conform to **WCAG 2.1 Level AA**:
  * Minimum contrast ratio 4.5:1 for normal text and 3:1 for large text/UI controls.
  * Full keyboard navigability (focus rings, Escape to close modals/drawers).
  * Descriptive `alt` text for all product images; ARIA labels on icon buttons, color swatches, and size selectors; accessible form error announcements (`aria-live="polite"`).

## 18. SEO Requirements

* Server-rendered HTML (SSR/ISR) for Homepage, Categories, Products, and Static Pages.
* Dynamic `<title>`, `<meta name="description">`, canonical `<link rel="canonical">`, Open Graph, and Twitter Card tags per route.
* JSON-LD structured data: `Organization` on Homepage, `BreadcrumbList` on Category/PDP, and `Product` + `Offer` (`priceCurrency: "BDT"`, `availability`) on every PDP.
* Dynamic `/sitemap.xml` (auto-updated with active categories and products) and `/robots.txt` (disallowing `/admin`, `/checkout`, `/cart`, `/account`).

## 19. Localization Requirements

* **Language:** English (`en`) exclusively for MVP.
* **Currency:** Bangladeshi Taka (`BDT`, symbol `৳`), formatted clearly (e.g., `৳1,450`).
* **Timezone:** Display all customer and admin timestamps in `Asia/Dhaka` (`UTC+6`), while storing all database timestamps in `UTC`.
* **Phone & Address Format:** Bangladesh 11-digit mobile numbers (`01[3-9]XXXXXXXX`) and Bangladesh Divisions/Districts/Areas.

## 20. Backup and Recovery

* **Automated Backups (Plesk Backup Manager):** Scheduled daily incremental backups + weekly full backups of MariaDB (`velora_db`) and application files, exported to external off-server storage.
* **Retention Policy:** 14 daily backups + 4 weekly backups.
* **Recovery Targets:** RPO ≤ 24 hours; RTO ≤ 4 hours via Plesk Backup Restore UI.
* **Media Recovery:** Product images are durably stored on ImageKit.io independently of the Plesk VPS disk.

## 21. Error Handling

* **Backend:** Global NestJS `AllExceptionsFilter` catches `HttpException`, Sequelize validation/unique/foreign-key errors, and unhandled exceptions, mapping them to clean, standardized JSON error responses without leaking stack traces in production.
* **Frontend:** Next.js `error.tsx` and `not-found.tsx` boundaries handle route failures gracefully; toast notifications and inline field errors guide users on form/stock/network errors.

## 22. Logging and Monitoring

* **Structured Logging:** NestJS uses `pino` writing structured JSON logs (timestamp, level, requestId, userId, method, path, statusCode, durationMs) with daily log rotation.
* **Sensitive Data Redaction:** Passwords, JWT tokens, and SMTP credentials are strictly redacted from all logs.
* **Monitoring:** External uptime monitor (e.g., UptimeRobot Free) pinging `https://<domain>` and `https://api.<domain>/api/v1/health` every 5 minutes with email alerts on downtime.

## 23. Acceptance Requirements & PRD-to-SRS Traceability

### 23.1 Verification Methods
* **Automated Unit & Integration Tests:** Jest + Supertest (NestJS + Sequelize test DB) and Vitest + React Testing Library (Next.js).
* **End-to-End Tests:** Playwright critical path suite (Browse → Variant Select → Guest COD Checkout → Admin Confirm → Deliver → Cancel/Stock Restore).
* **Manual UAT:** Full walkthrough on mobile Android device against the Plesk staging/production deployment.

### 23.2 PRD-to-SRS Traceability Matrix

| PRD Requirement ID | PRD Feature Area | Mapped SRS Requirement ID(s) | Priority |
| :--- | :--- | :--- | :---: |
| `PRD-FR-001` | Configurable Store Identity | `SRS-FR-001` | P0 |
| `PRD-FR-002` | Editorial Homepage | `SRS-FR-001`, `SRS-FR-002` | P0 |
| `PRD-FR-003` | Navigation & Mega Menu | `SRS-FR-002` | P0 |
| `PRD-FR-004` | Category & Subcategory Listing Pages | `SRS-FR-002` | P0 |
| `PRD-FR-005` | Search & Multi-Facet Filtering | `SRS-FR-003` | P0 |
| `PRD-FR-006` | Product Detail Page & Variants | `SRS-FR-004` | P0 |
| `PRD-FR-007` | Static & Trust Pages | `SRS-FR-001`, `SRS-FR-006` (Nodemailer) | P0 |
| `PRD-FR-008` | Related Products | `SRS-FR-004` | P1 |
| `PRD-FR-009` | Persistent Shopping Cart | `SRS-FR-005` | P0 |
| `PRD-FR-010` | Real-Time Cart Validation | `SRS-FR-005` | P0 |
| `PRD-FR-011` | Customer Wishlist | `SRS-FR-014` | P1 |
| `PRD-FR-012` | Guest & Registered Checkout | `SRS-FR-007`, `SRS-FR-008` | P0 |
| `PRD-FR-013` | BD Address & Phone Validation | `SRS-FR-007` | P0 |
| `PRD-FR-014` | Delivery Charge & Free Shipping | `SRS-FR-007`, `SRS-FR-013` | P0 |
| `PRD-FR-015` | Coupon Application | `SRS-FR-007`, `SRS-FR-013` | P0 |
| `PRD-FR-016` | COD-Only Enforcement & Caps | `SRS-FR-008`, `SRS-FR-013` | P0 |
| `PRD-FR-017` | Atomic Order Placement & Idempotency | `SRS-FR-008` | P0 |
| `PRD-FR-018` | Order Confirmation & Guest Upgrade | `SRS-FR-006`, `SRS-FR-008` | P0 |
| `PRD-FR-019` | Public Order Tracking | `SRS-FR-009` | P0 |
| `PRD-FR-020` | Custom JWT Authentication | `SRS-FR-006` | P0 |
| `PRD-FR-021` | Customer Dashboard & Self-Cancel | `SRS-FR-006`, `SRS-FR-009` | P0 |
| `PRD-FR-022` | Verified Buyer Product Reviews | `SRS-FR-014` | P1 |
| `PRD-FR-023` | Admin Auth & KPI Overview | `SRS-FR-006`, `SRS-FR-015` | P0 |
| `PRD-FR-024` | Catalog & Attribute CRUD | `SRS-FR-010` | P0 |
| `PRD-FR-025` | Product, Variant & ImageKit Media | `SRS-FR-010` | P0 |
| `PRD-FR-026` | Inventory Management & Ledger | `SRS-FR-011` | P0 |
| `PRD-FR-027` | Admin COD Order Lifecycle & Cash | `SRS-FR-012` | P0 |
| `PRD-FR-028` | Delivery Zones, Coupons & Settings | `SRS-FR-001`, `SRS-FR-013` | P0 |
| `PRD-FR-029` | Customer Directory & Blacklist | `SRS-FR-013` | P1 |
| `PRD-FR-030` | Review Moderation | `SRS-FR-014` | P1 |
| `PRD-FR-031` | Sales & COD Reports + CSV | `SRS-FR-015` | P1 |