# DOCUMENT 03: SYSTEM ARCHITECTURE AND TECHNICAL DESIGN

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Document ID:** `VEL-DOC-03`  
**Version:** 1.1 (Updated: Product-First Merchandising — Optional Secondary Brand Attribute)  
**Technology Stack:** Next.js (App Router) · NestJS · Sequelize ORM · MariaDB 10.6+ (InnoDB) · Custom JWT · ImageKit.io · Nodemailer · Plesk VPS (Nginx, No SSH)  

---

## 1. Architecture Overview

VELORA is architected as a **decoupled, two-service modular monolith** deployed on a single **Plesk VPS** behind **Nginx**:

1. **Storefront & Admin Web Application (`velora-web`):** A Next.js (App Router, TypeScript, Tailwind CSS) Node.js application serving the SEO-optimized public fashion storefront, customer account portal, and the protected `/admin` management dashboard.
2. **Core Backend REST API (`velora-api`):** A NestJS (TypeScript) Node.js application serving `/api/v1/*`. It is the **sole owner of business logic, authentication, authorization, inventory locking, COD order workflows, ImageKit.io media mutations, Nodemailer SMTP dispatch, and MariaDB access**.
3. **Persistence Layer (`velora_db`):** MariaDB 10.6+ using the **InnoDB** storage engine, accessed exclusively by `velora-api` via **Sequelize ORM (`sequelize-typescript` + `mysql2`)**.

### 1.1 System Context Diagram

```mermaid
flowchart TB
    Guest["Guest Shopper\n(Mobile / Desktop Browser)"]
    Customer["Registered Customer\n(Mobile / Desktop Browser)"]
    Admin["Single Store Owner\n(Admin Browser)"]

    subgraph PleskVPS["Plesk VPS (Nginx Reverse Proxy — No SSH)"]
        Web["velora-web\nNext.js App Router\nhttps://domain.com"]
        API["velora-api\nNestJS REST API\nhttps://api.domain.com"]
        DB[("MariaDB 10.6+\nInnoDB Engine\nvelora_db")]
    end

    ImageKit["ImageKit.io (Free Tier)\nMedia Storage & Image CDN"]
    SMTP["SMTP Mail Server\n(Provided Credentials)"]

    Guest -->|"HTTPS (Pages & Assets)"| Web
    Customer -->|"HTTPS (Pages & Account)"| Web
    Admin -->|"HTTPS (/admin Dashboard)"| Web

    Guest -.->|"HTTPS CDN (WebP/AVIF)"| ImageKit
    Customer -.->|"HTTPS CDN (WebP/AVIF)"| ImageKit
    Admin -.->|"HTTPS CDN (Thumbnails)"| ImageKit

    Web -->|"REST JSON /api/v1\n(SSR Fetch & Client Fetch)"| API
    API -->|"Sequelize ORM (mysql2)\n127.0.0.1:3306"| DB
    API -->|"ImageKit Node SDK\n(Upload / Delete)"| ImageKit
    API -->|"Nodemailer TLS/SMTP\n(Order & Reset Emails)"| SMTP
    SMTP -.->|"Transactional Emails"| Customer
    SMTP -.->|"New COD Order Alerts"| Admin
```

---

## 2. Architecture Principles

1. **Single Source of Truth for Business Logic:** Next.js **never** connects directly to MariaDB and **never** computes authoritative order totals, discounts, or stock availability. Every mutation and validation runs inside NestJS.
2. **Strict Layer Boundaries (RSC vs. Client vs. Server Actions vs. API):**
   * **React Server Components (RSC):** Used for SEO-critical reads (Homepage, Category, PDP, Static pages), fetching public data from `velora-api` with Next.js cache tags.
   * **Client Components (`'use client'`):** Used strictly for interactive islands (Color/Size variant selector, filter drawers, Cart drawer, Checkout form, Admin CRUD tables/forms).
   * **Next.js Server Actions:** Used *only* as thin BFF (Backend-for-Frontend) helpers for cookie-safe mutations or triggering `revalidateTag()` / `revalidatePath()` after Admin updates—never as a replacement for NestJS endpoints.
   * **NestJS REST API (`/api/v1`):** Handles all authentication, validation (`class-validator`), business rules, atomic InnoDB transactions, ImageKit SDK calls, and Nodemailer emails.
   * **Database Operations (Sequelize):** Encapsulated inside NestJS domain services/repositories using parameterized queries and managed transactions.
3. **Zero Overselling Guarantee:** All stock mutations execute inside MariaDB `InnoDB` transactions with deterministic row-level locks (`SELECT ... FOR UPDATE ORDER BY id ASC`).
4. **COD-Only by Design:** Payment architecture contains zero abstractions or UI hooks for online payment gateways or MFS.
5. **Plesk No-SSH Operability:** Build, database migration (`sequelize-cli`), seeding, and process restarts are executable cleanly through the Plesk Node.js Extension UI and Plesk Git/File Manager.

---

## 3. High-Level Architecture Diagram

```mermaid
flowchart LR
    subgraph Browser["Client Browser (Mobile-First)"]
        UI["Tailwind UI + React Client Islands"]
        AuthMem["In-Memory Access JWT\n+ HttpOnly Refresh Cookie"]
        CartToken["Guest X-Cart-Token Cookie"]
    end

    subgraph Nginx["Plesk Nginx Reverse Proxy (TLS 1.3)"]
        ProxyWeb["domain.com -> velora-web"]
        ProxyAPI["api.domain.com -> velora-api"]
    end

    subgraph NextJS["velora-web (Next.js App Router)"]
        RSC["Server Components\n(SSR / ISR + Metadata)"]
        SA["Thin Server Actions\n(On-Demand Revalidation)"]
        MW["Next.js Middleware\n(Route Protection UX)"]
    end

    subgraph NestJS["velora-api (NestJS Modular Monolith)"]
        Guards["Throttler + Helmet + CORS\n+ JwtAuthGuard + RolesGuard"]
        Pipes["Global ValidationPipe (DTOs)"]
        Modules["Domain Modules:\nAuth | Catalog | Media | Cart\nOrder | Inventory | Coupon\nDelivery | Review | Admin | Mail"]
        Seq["Sequelize ORM\n(Connection Pool: max 10)"]
    end

    DB[("MariaDB InnoDB")]
    IK["ImageKit.io API"]
    Mail["SMTP Server"]

    Browser --> Nginx
    ProxyWeb --> NextJS
    ProxyAPI --> NestJS
    RSC -->|"Internal/HTTPS Fetch"| ProxyAPI
    UI -->|"HTTPS JSON + Credentials"| ProxyAPI
    SA -->|"POST /api/revalidate"| RSC
    Guards --> Pipes --> Modules --> Seq --> DB
    Modules --> IK
    Modules --> Mail
```

---

## 4. Frontend Architecture (`velora-web`)

### 4.1 Directory Structure (Next.js App Router)

```text
velora-web/
├── src/
│   ├── app/
│   │   ├── (storefront)/                 # Public storefront layout (Header, MegaMenu, Footer)
│   │   │   ├── page.tsx                  # Homepage (ISR 300s)
│   │   │   ├── categories/[slug]/page.tsx# Category listing (ISR 120s / SSR on filter)
│   │   │   ├── products/[slug]/page.tsx  # Product Detail Page (ISR 60s)
│   │   │   ├── search/page.tsx           # Search & Multi-facet Filter (Dynamic SSR)
│   │   │   ├── cart/page.tsx             # Cart Page (CSR + Server Validation)
│   │   │   ├── checkout/page.tsx         # COD Checkout (CSR + Server Validation)
│   │   │   ├── order-confirmation/[orderNumber]/page.tsx
│   │   │   ├── track-order/page.tsx      # Public Order Tracking (Order # + Phone)
│   │   │   ├── (auth)/login/page.tsx
│   │   │   ├── (auth)/register/page.tsx
│   │   │   ├── (auth)/forgot-password/page.tsx
│   │   │   ├── (auth)/reset-password/page.tsx
│   │   │   └── (static)/[about|contact|faq|privacy-policy|return-policy|terms]/page.tsx
│   │   ├── (account)/account/            # Protected Customer Portal (Dynamic)
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx                  # Profile overview
│   │   │   ├── addresses/page.tsx
│   │   │   ├── orders/page.tsx
│   │   │   ├── orders/[id]/page.tsx
│   │   │   └── wishlist/page.tsx
│   │   ├── admin/                        # Protected Single-Admin Dashboard (Dynamic, noindex)
│   │   │   ├── login/page.tsx
│   │   │   ├── layout.tsx                # Sidebar + Auth Guard
│   │   │   ├── page.tsx                  # KPI Overview
│   │   │   ├── products/                 # List, Create, Edit, Variants, ImageKit Gallery
│   │   │   ├── categories/
│   │   │   ├── attributes/               # Age Groups, Sizes, Colors, Optional Brands
│   │   │   ├── inventory/                # Stock adjustments & movement ledger
│   │   │   ├── orders/                   # COD Queue, Details, Status, Cash, Print Invoice
│   │   │   ├── customers/                # Customer list & Phone Blacklist
│   │   │   ├── delivery-zones/
│   │   │   ├── coupons/
│   │   │   ├── reviews/
│   │   │   ├── reports/
│   │   │   └── settings/                 # Store Name, Logo, COD Cap, Free Delivery
│   │   ├── api/revalidate/route.ts       # Secret-protected On-Demand ISR Revalidation webhook
│   │   ├── sitemap.ts                    # Dynamic XML Sitemap
│   │   └── robots.ts                     # Dynamic robots.txt
│   ├── components/
│   │   ├── ui/                           # Reusable primitives (Button, Input, Modal, Drawer, Badge)
│   │   ├── storefront/                   # ProductCard, VariantSelector, SizeGuideModal, CartDrawer
│   │   └── admin/                        # DataTable, ImageUploader, OrderStatusBadge, InvoicePrint
│   ├── lib/
│   │   ├── api-client.ts                 # Typed fetch wrapper (auto-attaches JWT + refresh retry)
│   │   ├── imagekit.ts                   # Helper to build ImageKit transformation URLs
│   │   ├── formatters.ts                 # BDT (৳) currency & Asia/Dhaka date formatters
│   │   └── validators.ts                 # Zod schemas (BD Phone, Checkout, Auth)
│   ├── store/                            # Lightweight Zustand stores (Cart UI state, Auth session)
│   └── types/                            # Shared TypeScript DTO interfaces
└── next.config.ts
```

### 4.2 Explicit Responsibility Matrix

| Mechanism | Used For | Prohibited Usage |
| :--- | :--- | :--- |
| **Server Components (RSC)** | Fetching public catalog/category/product/settings data, generating SEO metadata & JSON-LD, rendering static layouts. | Handling click events, storing JWT access tokens in browser memory, mutating DB directly. |
| **Client Components** | Variant matrix selection, filter toggles, cart drawer, checkout form, ImageKit file upload inputs, Admin modals & tables. | Embedding secrets or bypassing API validation. |
| **Route Handler (`/api/revalidate`)** | Receiving signed revalidation triggers from `velora-api` when Admin edits products, categories, or store settings. | Acting as a full REST API duplicating NestJS. |
| **NestJS REST API** | All database reads/writes, auth, JWT issuance, stock locks, COD calculation, ImageKit uploads, Nodemailer emails. | Serving HTML views. |

---

## 5. Backend Architecture (`velora-api`)

### 5.1 NestJS Modular Monolith Component Diagram

```mermaid
flowchart TB
    subgraph HTTP["HTTP & Middleware Layer"]
        Helmet["Helmet Security Headers"]
        CORS["Strict CORS (credentials: true)"]
        Throttle["@nestjs/throttler Rate Limiter"]
        ValPipe["Global ValidationPipe (DTOs)"]
        ExFilter["Global AllExceptionsFilter"]
    end

    subgraph AuthLayer["Security & Access Layer"]
        JwtGuard["JwtAuthGuard"]
        RoleGuard["RolesGuard (ADMIN / CUSTOMER)"]
        OptAuth["OptionalJwtAuthGuard (Guest/Customer)"]
    end

    subgraph DomainModules["NestJS Domain Modules"]
        AuthMod["AuthModule\n(JWT, Refresh, Reset)"]
        CatalogMod["CatalogModule\n(Products, Variants,\nCategories, Attributes)"]
        MediaMod["MediaModule\n(Multer + ImageKit SDK)"]
        CartMod["CartModule\n(Guest/User Cart + Merge)"]
        OrderMod["OrderModule\n(COD Checkout, State Machine,\nIdempotency, Cash Tracking)"]
        InvMod["InventoryModule\n(Row Locking + Movements)"]
        DelMod["DeliveryModule\n(Zones & Fee Engine)"]
        CoupMod["CouponModule\n(Validation & Usage)"]
        RevMod["ReviewModule\n(Verified Buyer + Moderation)"]
        AdminMod["AdminModule\n(Dashboard KPIs, Reports,\nSettings, Blacklist, Audit)"]
        MailMod["MailModule\n(Nodemailer SMTP + Templates)"]
    end

    subgraph DataLayer["Persistence Layer"]
        Sequelize["@nestjs/sequelize (sequelize-typescript)"]
        MariaDB[("MariaDB InnoDB")]
    end

    HTTP --> AuthLayer --> DomainModules --> Sequelize --> MariaDB
    OrderMod --> InvMod
    OrderMod --> DelMod
    OrderMod --> CoupMod
    OrderMod --> MailMod
    CatalogMod --> MediaMod
```

### 5.2 Backend Directory Structure

```text
velora-api/
├── src/
│   ├── main.ts                           # Bootstrap, Helmet, CookieParser, CORS, ValidationPipe
│   ├── app.module.ts                     # Root module, SequelizeModule, ThrottlerModule, ConfigModule
│   ├── common/
│   │   ├── decorators/                   # @CurrentUser(), @Roles()
│   │   ├── filters/                      # AllExceptionsFilter (maps Sequelize & HTTP errors)
│   │   ├── guards/                       # JwtAuthGuard, OptionalJwtAuthGuard, RolesGuard
│   │   ├── interceptors/                 # TransformResponseInterceptor, LoggingInterceptor
│   │   └── utils/                        # bd-phone.util.ts, order-number.util.ts
│   ├── database/
│   │   ├── migrations/                   # sequelize-cli versioned SQL/JS migrations
│   │   ├── seeders/                      # Initial Admin, Store Settings, Delivery Zones, Attributes
│   │   └── models/                       # sequelize-typescript entity models
│   └── modules/
│       ├── auth/
│       ├── users/
│       ├── catalog/
│       ├── media/
│       ├── cart/
│       ├── orders/
│       ├── inventory/
│       ├── delivery/
│       ├── coupons/
│       ├── reviews/
│       ├── wishlist/
│       ├── settings/
│       ├── reports/
│       ├── mail/
│       └── health/
├── .sequelizerc
└── package.json
```

---

## 6. Database Architecture

* **Engine:** MariaDB 10.6+ using **InnoDB** exclusively (`default-storage-engine=InnoDB`, `utf8mb4_unicode_ci`).
* **ORM:** `sequelize` + `sequelize-typescript` + `mysql2` driver.
* **Connection Pooling:**
  ```ts
  pool: { max: 10, min: 2, acquire: 30000, idle: 10000 }
  ```
  Sized conservatively so a single Plesk VPS MariaDB instance never exhausts `max_connections` during traffic spikes or Passenger worker restarts.
* **Transactional Consistency:** All multi-table writes (Order Creation, Order Cancellation/Return Stock Restore, Manual Inventory Adjustment) execute inside `sequelize.transaction()` with `Transaction.LOCK.UPDATE` on locked variant rows.

---

## 7. Authentication & Authorization (Custom JWT + Single Admin RBAC)

### 7.1 Custom JWT Flow (Zero Supabase Dependency)

```mermaid
sequenceDiagram
    actor User
    participant Web as Next.js Client
    participant API as NestJS AuthModule
    participant DB as MariaDB (users & refresh_tokens)

    User->>Web: Submit Email + Password
    Web->>API: POST /api/v1/auth/login
    API->>DB: Find user by email (is_active = true)
    API->>API: bcrypt.compare(password, password_hash)
    API->>API: Sign Access JWT (15m) + Generate Refresh Token (7d)
    API->>DB: Insert SHA-256(refreshToken) into refresh_tokens
    API-->>Web: 200 OK { accessToken, user } + Set-Cookie: velora_rt (HttpOnly, Secure, SameSite=Lax)

    Note over Web,API: Subsequent Protected Request
    Web->>API: GET /api/v1/account/orders (Authorization: Bearer <accessToken>)
    API->>API: JwtAuthGuard verifies signature & exp
    API-->>Web: 200 OK { orders }

    Note over Web,API: Access Token Expired (401)
    Web->>API: POST /api/v1/auth/refresh (sends HttpOnly velora_rt cookie)
    API->>DB: Lookup SHA-256(velora_rt) -> verify not revoked & not expired
    API->>DB: Revoke old token + Insert new rotated token
    API-->>Web: 200 OK { newAccessToken } + Set-Cookie: new velora_rt
```

### 7.2 Authorization Model (BD-12: Single Admin)
* **`GUEST`:** Unauthenticated; allowed on public catalog, search, cart (via `X-Cart-Token`), COD checkout, and public order tracking.
* **`CUSTOMER`:** Valid JWT with `user.role === 'CUSTOMER'`. Ownership checks (`resource.user_id === req.user.id`) enforced on addresses, orders, wishlist, and reviews.
* **`ADMIN`:** Valid JWT with `user.role === 'ADMIN'`. Enforced via `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles('ADMIN')` on all `/api/v1/admin/*` routes.

---

## 8. Product Image Management (Backend-Mediated ImageKit.io)

1. **Upload:** Admin selects up to 8 images in the Next.js Admin Product form → sends `multipart/form-data` to `POST /api/v1/admin/products/:id/images`.
2. **Server Validation:** NestJS `Multer` (in-memory buffer, `limits: { fileSize: 5 * 1024 * 1024 }`) verifies magic bytes/MIME type (`image/jpeg`, `image/png`, `image/webp`).
3. **ImageKit SDK Upload:** `MediaService` uploads the buffer to ImageKit.io (`folder: /velora/products/${productId}`) using private server credentials (`IMAGEKIT_PRIVATE_KEY`).
4. **Database Record:** Stores `imagekit_file_id`, `url`, `alt_text`, `sort_order`, and `is_primary` in `product_images`.
5. **Delivery:** Next.js storefront appends ImageKit URL transformations (`?tr=w-400,h-533,c-at_max,f-auto,q-auto` for cards; `?tr=w-1000,f-auto,q-auto` for PDP zoom) so Plesk VPS serves **zero** image bandwidth.
6. **Deletion:** Deleting an image in Admin calls `imagekit.deleteFile(imagekit_file_id)` *first* (or handles `404` if already gone) and then deletes the MariaDB row, preventing orphaned cloud files.

---

## 9. Shopping Cart Architecture

* **Guest Cart:** On first "Add to Cart", if unauthenticated, NestJS generates a cryptographically random UUID `cart_token` and returns it to the frontend (persisted in a non-HttpOnly cookie / `localStorage` and sent via `X-Cart-Token` header). Cart rows are stored in MariaDB (`carts` + `cart_items`) with an `expires_at` (30 days) for periodic cleanup.
* **Authenticated Cart:** Bound to `carts.user_id`.
* **Login Merge (`POST /api/v1/cart/merge`):** When a guest logs in or registers, the frontend passes `X-Cart-Token`; NestJS merges guest `cart_items` into the user's cart inside a transaction, summing duplicate variants capped at `variant.stock_quantity`, and deletes the guest cart.
* **Live Recalculation:** `GET /api/v1/cart` always joins live `product_variants` prices and stock quantities, flagging `stock_warning` or `price_changed` so stale carts never surprise shoppers at checkout.

---

## 10. Order Processing & COD Workflow Architecture

### 10.1 Checkout Data Flow Diagram

```mermaid
sequenceDiagram
    actor Shopper
    participant Web as Next.js Checkout
    participant API as NestJS OrderService
    participant DB as MariaDB (InnoDB)
    participant Mail as Nodemailer SMTP

    Shopper->>Web: Fill BD Address, Phone, Optional Coupon & Click "Place COD Order"
    Web->>API: POST /api/v1/orders (Header: Idempotency-Key: <uuid>)
    API->>DB: Check idempotency_key in orders
    alt Key already exists
        API-->>Web: 200 OK (Return existing order — no duplicate)
    end
    API->>DB: Check normalized phone in blacklisted_phones
    API->>DB: Load store_settings (max_cod_amount, max_cod_items, free_delivery_threshold)
    API->>DB: BEGIN TRANSACTION
    API->>DB: SELECT * FROM product_variants WHERE id IN (...) ORDER BY id ASC FOR UPDATE
    API->>API: Validate active status, stock >= qty, COD caps
    API->>API: Recalculate Subtotal, Coupon Discount, Zone Delivery Fee, Total Payable
    API->>DB: UPDATE product_variants SET stock_quantity = stock_quantity - qty
    API->>DB: INSERT inventory_movements (ORDER_RESERVE)
    API->>DB: INSERT orders (payment_method='COD', status='PENDING')
    API->>DB: INSERT order_items, order_addresses, order_status_history
    API->>DB: DELETE cart_items for cart
    API->>DB: COMMIT TRANSACTION
    API-->>Web: 201 Created { orderNumber, totalPayable, status: "PENDING" }
    par Async Non-Blocking Notifications
        API->>Mail: Send Customer Order Confirmation (if email provided)
        API->>Mail: Send Admin New COD Order Alert
    end
```

### 10.2 COD Order Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING : Customer Places COD Order\n(Stock Reserved Atomically)

    PENDING --> CONFIRMED : Admin Verifies & Confirms
    PENDING --> CANCELLED : Admin Rejects OR Customer Self-Cancels\n(Auto-Restore Stock)

    CONFIRMED --> PROCESSING : Admin Packs Parcel
    CONFIRMED --> CANCELLED : Admin Cancels\n(Auto-Restore Stock)

    PROCESSING --> SHIPPED : Admin Hands to Courier\n(Optional Courier Name & Tracking ID)
    PROCESSING --> CANCELLED : Admin Cancels Before Dispatch\n(Auto-Restore Stock)

    SHIPPED --> DELIVERED : Parcel Delivered & Cash Collected\n(Record Cash Collection)
    SHIPPED --> FAILED_DELIVERY : Customer Refused / Unreachable (RTO)\n(Auto-Restore Stock)

    DELIVERED --> RETURNED : Full Order Return Accepted\n(Auto-Restore Stock)

    CANCELLED --> [*]
    FAILED_DELIVERY --> [*]
    RETURNED --> [*]
```

---

## 11. Inventory Management Architecture

* **Single Warehouse Model (BD-06):** `product_variants.stock_quantity` is the single source of truth for available sellable stock.
* **Deadlock Prevention:** Whenever a checkout locks multiple variants, `InventoryService` sorts `variant_ids` in ascending numeric order (`ORDER BY id ASC`) before executing `SELECT ... FOR UPDATE`, eliminating circular wait deadlocks.
* **Idempotent Stock Restoration:** `orders.stock_restored` (`BOOLEAN DEFAULT FALSE`) ensures that transitioning to `CANCELLED`, `FAILED_DELIVERY`, or `RETURNED` restores inventory **at most once**.
* **Auditability:** Every mutation writes an append-only row in `inventory_movements` (`ORDER_RESERVE`, `ORDER_CANCEL_RESTORE`, `ORDER_RETURN_RESTORE`, `ORDER_FAILED_RESTORE`, `MANUAL_RESTOCK`, `MANUAL_DAMAGED`, `MANUAL_CORRECTION`).

---

## 12. Admin Dashboard Architecture

* Mounted under `/admin/*` within `velora-web` (reusing shared TypeScript types, Tailwind design tokens, and `api-client.ts`) with a completely separate `admin/layout.tsx` (no storefront header/footer, `<meta name="robots" content="noindex, nofollow" />`).
* Protected at two layers:
  1. **UX Guard (Next.js):** Redirects unauthenticated or non-`ADMIN` sessions to `/admin/login`.
  2. **Security Enforcement (NestJS):** Every `/api/v1/admin/*` endpoint independently verifies JWT signature and `role === 'ADMIN'`.
* **Printable COD Invoice:** Uses a dedicated CSS `@media print` stylesheet component so the store owner can print clean A4/thermal COD packing slips directly from the browser without heavy PDF generation libraries consuming VPS RAM.

---

## 13. SEO, Rendering & Caching Strategy (Summary)

*(Full implementation details in `04_SSR_AND_RENDERING_STRATEGY.md`.)*
* **Public Catalog Pages:** Next.js ISR (`revalidate`) with on-demand webhook invalidation (`POST /api/revalidate`) triggered by NestJS whenever the Admin updates products, categories, or store settings.
* **Dynamic/Private Pages:** Cart, Checkout, Order Tracking, Account, and Admin use `cache: 'no-store'` and dynamic rendering to guarantee zero private data leakage.
* **Backend Caching:** Lightweight in-memory TTL cache (`@nestjs/cache-manager`, 60s–300s) for high-read, low-write tables (`store_settings`, `categories` tree, `delivery_zones`), cleared immediately on Admin mutation.

---

## 14. Error Handling, Logging & Monitoring

* **Error Handling:** `AllExceptionsFilter` maps:
  * `ValidationError` (DTO) → `400 Bad Request` with field-level error array.
  * `SequelizeUniqueConstraintError` → `409 Conflict`.
  * `SequelizeForeignKeyConstraintError` → `400 Bad Request`.
  * Insufficient stock / concurrency conflict → `409 Conflict` with `{ code: "INSUFFICIENT_STOCK", items: [...] }`.
  * Unhandled exceptions → `500 Internal Server Error` (generic message in prod, full stack logged privately).
* **Logging:** `nestjs-pino` writing JSON logs with daily rotation (max 14 days / 20 MB per file) stored in Plesk's writable `logs/` directory, redacting `password`, `authorization`, `cookie`, and `SMTP_PASS`.
* **Health Monitoring:** `GET /api/v1/health` checks NestJS uptime + MariaDB `SELECT 1`. Monitored externally every 5 minutes via UptimeRobot.

---

## 15. Deployment Architecture (Plesk VPS — Nginx, No SSH)

### 15.1 Deployment Topology Diagram

```mermaid
flowchart TB
    Internet(("Internet / Shoppers\nHTTPS :443"))

    subgraph PleskServer["Plesk VPS (Linux + Nginx + Node.js 20 LTS Extension)"]
        Nginx["Nginx Reverse Proxy\n(Let's Encrypt SSL Auto-Renew)"]

        subgraph Domain1["Domain: domain.com"]
            NextApp["Plesk Node.js App: velora-web\nEntry: server.js (Next.js standalone)\nPort: Managed by Passenger"]
        end

        subgraph Domain2["Subdomain: api.domain.com"]
            NestApp["Plesk Node.js App: velora-api\nEntry: dist/main.js (NestJS)\nPort: Managed by Passenger"]
        end

        MariaDB[("Plesk MariaDB 10.6+\n127.0.0.1:3306\nDatabase: velora_db")]
        PleskBackup["Plesk Backup Manager\nDaily DB + Files -> Off-server"]
    end

    Internet --> Nginx
    Nginx -->|"domain.com"| NextApp
    Nginx -->|"api.domain.com"| NestApp
    NextApp -->|"HTTPS REST"| NestApp
    NestApp -->|"mysql2 Pool"| MariaDB
    MariaDB -.-> PleskBackup
```

### 15.2 No-SSH Deployment & Operations Workflow on Plesk
Because SSH access is unavailable on the Plesk VPS, deployments and maintenance are operated exclusively through the **Plesk Control Panel**:
1. **Code Delivery:** Connect GitHub/GitLab repositories via **Plesk Git Extension** (with automatic webhook deployment) or upload pre-built artifacts via **Plesk File Manager**.
2. **Nginx Proxy Configuration:** Enable Plesk Node.js Extension on both `domain.com` and `api.domain.com` (Nginx handles TLS termination, gzip/brotli compression, and `client_max_body_size 10M` for product image uploads).
3. **Build & Dependencies (via Plesk Node.js UI):**
   * Click **NPM Install** for each app.
   * Click **Run Node.js Script** → `build` (`nest build` for API, `next build` for Web).
4. **Sequelize Migrations (via Plesk Node.js UI):**
   * Click **Run Node.js Script** → `db:migrate` (executes `sequelize-cli db:migrate --env production`).
   * Initial launch only: **Run Node.js Script** → `db:seed:init` (creates initial Admin account, default `VELORA` settings, and Bangladesh Delivery Zones).
5. **Zero-Config Restart:** Click **Restart App** in Plesk Node.js UI (Phusion Passenger gracefully recycles workers).

---

## 16. Environment Management

All secrets are configured exclusively in the **Plesk Node.js → Custom Environment Variables** panel (never committed to Git).

### 16.1 `velora-api` Environment Variables
```env
NODE_ENV=production
PORT=3001
APP_URL=https://api.yourdomain.com
FRONTEND_URL=https://yourdomain.com

# MariaDB (Plesk Local)
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=velora_db
DB_USER=velora_user
DB_PASS=<strong_random_password>

# Custom JWT Auth
JWT_ACCESS_SECRET=<64_char_hex_secret>
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_SECRET=<64_char_hex_secret>
JWT_REFRESH_EXPIRES_IN=7d
COOKIE_DOMAIN=.yourdomain.com

# ImageKit.io (Free Tier)
IMAGEKIT_PUBLIC_KEY=<public_key>
IMAGEKIT_PRIVATE_KEY=<private_key>
IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/<your_id>

# Nodemailer (Provided SMTP Credentials)
SMTP_HOST=<smtp_host>
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<smtp_username>
SMTP_PASS=<smtp_password>
MAIL_FROM="VELORA Store <no-reply@yourdomain.com>"
ADMIN_ALERT_EMAIL=owner@yourdomain.com

# On-Demand Next.js Revalidation Webhook
NEXT_REVALIDATE_URL=https://yourdomain.com/api/revalidate
NEXT_REVALIDATE_SECRET=<32_char_hex_secret>
```

### 16.2 `velora-web` Environment Variables
```env
NODE_ENV=production
NEXT_PUBLIC_SITE_URL=https://yourdomain.com
NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1
NEXT_PUBLIC_IMAGEKIT_URL=https://ik.imagekit.io/<your_id>
NEXT_PUBLIC_DEFAULT_STORE_NAME=VELORA
REVALIDATE_SECRET=<same_32_char_hex_secret>
```

---

## 17. Security Architecture Summary

*(Full compliance and threat controls detailed in `09_SECURITY_AND_COMPLIANCE.md`.)*
* **Transport:** Strict HTTPS (TLS 1.2/1.3) enforced by Plesk Nginx with HSTS.
* **Cookies:** Refresh token cookie uses `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/api/v1/auth`.
* **CSRF Defense:** Access tokens sent via `Authorization: Bearer` header (immune to CSRF); `/auth/refresh` validates `Origin` header against `FRONTEND_URL` + `SameSite=Lax`.
* **Abuse Protection:** Rate limiting on login, password reset, COD order placement, and public order tracking; phone blacklist table; COD order cap.