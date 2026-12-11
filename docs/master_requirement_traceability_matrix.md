# DOCUMENT 11: MASTER REQUIREMENT TRACEABILITY MATRIX (RTM)

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Document ID:** `VEL-DOC-11`  
**Version:** 1.0  
**Purpose:** Provides 100% bi-directional traceability across Product Requirements (`01_PRD.md`), Software Requirements (`02_SRS.md`), REST API Endpoints (`06_API_SPECIFICATION.md`), MariaDB Tables (`05_DATABASE_DESIGN.md`), UI Screens (`07_UI_UX_DESIGN_SPECIFICATION.md`), and Automated Tests (`08_TDD_AND_TESTING_STRATEGY.md`).

---

## 1. Functional Requirements Traceability Matrix

| PRD ID | SRS ID | Priority | Core API Endpoints (`06_API`) | MariaDB Tables (`05_DB`) | UI Screens (`07_UI/UX`) | Test Cases (`08_TDD`) |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `PRD-FR-001` | `SRS-FR-001` | P0 | `GET /settings/public`, `PATCH /admin/settings` | `store_settings`, `audit_logs` | Header, Footer, `/admin/settings` | `TC-PRD-02` |
| `PRD-FR-002` | `SRS-FR-002` | P0 | `GET /products`, `GET /categories` | `products`, `categories`, `age_groups`, `product_images` | Homepage (`/`) | `TC-PRD-01`, E2E |
| `PRD-FR-003` | `SRS-FR-002` | P0 | `GET /categories` | `categories`, `age_groups` | Main Nav, Mega Menu, Mobile Drawer | E2E, Axe-Core |
| `PRD-FR-004` | `SRS-FR-002` | P0 | `GET /products?category=...` | `categories`, `products`, `product_variants` | Category Listing (`/categories/[slug]`) | `TC-PRD-05`, E2E |
| `PRD-FR-005` | `SRS-FR-003` | P0 | `GET /products`, `GET /products/filters` | `products`, `product_variants`, `sizes`, `colors`, `brands` (opt) | Search & Filters (`/search`) | `TC-PRD-01`, Integration |
| `PRD-FR-006` | `SRS-FR-004` | P0 | `GET /products/:slug` | `products`, `product_variants`, `product_images`, `product_attributes`, `sizes`, `colors` | PDP (`/products/[slug]`), Image Gallery, Size Guide Modal | `TC-PRD-05`, `TC-PRD-06` |
| `PRD-FR-007` | `SRS-FR-001` | P0 | `POST /contact` | `store_settings`, `notifications` | `/about`, `/contact`, `/faq`, `/privacy-policy`, `/return-policy`, `/terms` | Integration, E2E |
| `PRD-FR-008` | `SRS-FR-004` | P1 | `GET /products/:slug/related` | `products`, `product_images` | PDP Related Products Carousel | Component / E2E |
| `PRD-FR-009` | `SRS-FR-005` | P0 | `GET/POST/PATCH/DELETE /cart/*`, `POST /cart/merge` | `carts`, `cart_items`, `product_variants` | Cart Drawer, Cart Page (`/cart`) | `TC-CRT-01` – `TC-CRT-06` |
| `PRD-FR-010` | `SRS-FR-005` | P0 | `GET /cart`, `POST /orders/preview` | `cart_items`, `product_variants` | Cart Drawer, `/cart`, `/checkout` | `TC-CRT-02`, `TC-CRT-05` |
| `PRD-FR-011` | `SRS-FR-014` | P1 | `GET/POST/DELETE /wishlist` | `wishlists`, `wishlist_items`, `products` | Product Card Heart, `/account/wishlist` | Integration / E2E |
| `PRD-FR-012` | `SRS-FR-007`, `008` | P0 | `POST /orders/preview`, `POST /orders` | `orders`, `order_items`, `order_addresses`, `addresses` | COD Checkout (`/checkout`) | `TC-CHK-01` – `TC-CHK-08` |
| `PRD-FR-013` | `SRS-FR-007` | P0 | `POST /orders`, `GET /delivery-zones` | `order_addresses`, `addresses`, `delivery_zone_districts` | Checkout Form, `/account/addresses` | `TC-CHK-01`, `TC-CHK-02`, `TC-CHK-03` |
| `PRD-FR-014` | `SRS-FR-007`, `013` | P0 | `GET /delivery-zones`, `POST /orders/preview` | `delivery_zones`, `delivery_zone_districts`, `store_settings` | Cart Progress Bar, `/checkout`, `/admin/delivery-zones` | `TC-CHK-04` |
| `PRD-FR-015` | `SRS-FR-007`, `013` | P0 | `POST /coupons/validate`, `POST /orders` | `coupons`, `orders` | Checkout Coupon Input, `/admin/coupons` | Integration, Unit |
| `PRD-FR-016` | `SRS-FR-008`, `013` | P0 | `POST /orders` | `orders` (`ENUM('COD')`), `store_settings`, `blacklisted_phones` | Checkout COD Box (Zero Online Payment) | `TC-CHK-07`, `TC-CHK-08` |
| `PRD-FR-017` | `SRS-FR-008` | P0 | `POST /orders` | `orders`, `order_items`, `order_addresses`, `order_status_history`, `product_variants`, `inventory_movements`, `notifications` | Checkout Submit → `/order-confirmation/[orderNumber]` | `TC-CHK-05`, `TC-CHK-06`, `TC-ORD-01` |
| `PRD-FR-018` | `SRS-FR-006`, `008` | P0 | `POST /orders`, `POST /auth/register` | `orders`, `users` | Order Confirmation Page | E2E |
| `PRD-FR-019` | `SRS-FR-009` | P0 | `POST /orders/track` | `orders`, `order_addresses`, `order_status_history` | Public Order Tracking (`/track-order`) | `TC-ORD-07` |
| `PRD-FR-020` | `SRS-FR-006` | P0 | `POST /auth/[register|login|refresh|logout|forgot-password|reset-password]` | `users`, `refresh_tokens`, `password_reset_tokens`, `notifications` | `/login`, `/register`, `/forgot-password`, `/reset-password` | `TC-ADM-01`, Security Tests |
| `PRD-FR-021` | `SRS-FR-006`, `009` | P0 | `GET/PATCH /account/profile`, `/account/addresses`, `GET /orders`, `POST /orders/:id/cancel` | `users`, `addresses`, `orders`, `product_variants`, `inventory_movements` | `/account`, `/account/addresses`, `/account/orders`, `/account/orders/[id]` | `TC-ORD-03`, `TC-ORD-04` |
| `PRD-FR-022` | `SRS-FR-014` | P1 | `GET/POST /products/:id/reviews` | `reviews`, `orders`, `order_items`, `products` | PDP Reviews Section | Integration |
| `PRD-FR-023` | `SRS-FR-006`, `015` | P0 | `POST /auth/login`, `GET /admin/dashboard/overview` | `users`, `orders`, `product_variants` | `/admin/login`, `/admin` | `TC-ADM-01`, `TC-ADM-02`, `TC-ADM-03` |
| `PRD-FR-024` | `SRS-FR-010` | P0 | `/admin/categories`, `/admin/attributes/*` | `categories`, `age_groups`, `sizes`, `colors`, `brands` (opt) | `/admin/categories`, `/admin/attributes` | `TC-PRD-01` |
| `PRD-FR-025` | `SRS-FR-010` | P0 | `/admin/products`, `/admin/products/:id/variants`, `/admin/products/:id/images` | `products`, `product_variants`, `product_attributes`, `product_images` | `/admin/products` (Create/Edit, Variant Matrix, ImageKit Uploader) | `TC-PRD-01` – `TC-PRD-04` |
| `PRD-FR-026` | `SRS-FR-011` | P0 | `GET /admin/inventory`, `POST /admin/inventory/adjust`, `GET /admin/inventory/movements` | `product_variants`, `inventory_movements`, `audit_logs` | `/admin/inventory` | `TC-ADM-04` |
| `PRD-FR-027` | `SRS-FR-012` | P0 | `GET /admin/orders`, `PATCH /admin/orders/:id/status`, `PATCH /admin/orders/:id/cash-collection` | `orders`, `order_status_history`, `product_variants`, `inventory_movements`, `notifications`, `audit_logs` | `/admin/orders`, `/admin/orders/[id]`, Print COD Invoice | `TC-ORD-02`, `TC-ORD-05`, `TC-ORD-06`, `TC-ADM-05` |
| `PRD-FR-028` | `SRS-FR-001`, `013` | P0 | `/admin/delivery-zones`, `/admin/coupons`, `/admin/settings` | `delivery_zones`, `delivery_zone_districts`, `coupons`, `store_settings` | `/admin/delivery-zones`, `/admin/coupons`, `/admin/settings` | `TC-CHK-04`, `TC-CHK-08` |
| `PRD-FR-029` | `SRS-FR-013` | P1 | `GET /admin/customers`, `/admin/blacklist` | `users`, `orders`, `blacklisted_phones`, `audit_logs` | `/admin/customers` | `TC-CHK-08` |
| `PRD-FR-030` | `SRS-FR-014` | P1 | `GET/PATCH/DELETE /admin/reviews` | `reviews`, `products` | `/admin/reviews` | Integration |
| `PRD-FR-031` | `SRS-FR-015` | P1 | `GET /admin/reports/sales`, `GET /admin/reports/export` | `orders`, `order_items`, `categories` | `/admin/reports` | Integration |

---

## 2. Non-Functional & Compliance Traceability Matrix

| NFR / Compliance Area | SRS Reference | Architectural Implementation (`03`, `04`, `09`) | Verification Method (`08_TDD`) |
| :--- | :--- | :--- | :--- |
| **Strict COD-Only Mandate** | `BR-01`, `SRS-FR-008` | `ENUM('COD')` in MariaDB, DTO validation, locked COD UI card | `TC-CHK-07`, `<CheckoutForm />` RTL test |
| **Zero Overselling (Concurrency)** | `SRS-FR-008`, `Sec 12` | MariaDB InnoDB `SELECT ... FOR UPDATE ORDER BY id ASC` + `CHECK (stock >= 0)` | `TC-CHK-05` (10-way parallel Supertest) |
| **Custom JWT & Refresh Rotation** | `SRS-SEC-01`, `02` | `bcrypt` cost 12, 15m Access JWT, SHA-256 hashed 7d `HttpOnly` Refresh Cookie | `TC-ADM-01`, Security suite |
| **Single Admin RBAC Enforcement** | `SRS-SEC-03` | NestJS `JwtAuthGuard` + `RolesGuard('ADMIN')` on all `/api/v1/admin/*` | `TC-ADM-02`, `TC-ADM-03` |
| **Mobile Performance & CWV** | `Sec 14`, `04_SSR` | Next.js ISR + ImageKit `f-auto,q-auto` + `3:4` aspect ratio | Lighthouse CI (Mobile 4G) & k6 load test |
| **SEO & Structured Data** | `Sec 18`, `04_SSR` | `generateMetadata`, Canonical URLs, JSON-LD `Product`, `/sitemap.xml` | Automated HTML meta assertions + Google Rich Results Test |
| **Accessibility (WCAG 2.1 AA)** | `Sec 17`, `07_UI/UX` | Semantic HTML, `≥ 44px` tap targets, `≥ 4.5:1` contrast, keyboard traps | `@axe-core/playwright` zero critical/serious errors |
| **Plesk No-SSH Backup & Recovery** | `Sec 20`, `09_SEC` | Plesk Backup Manager (Daily/Weekly off-server) + phpMyAdmin Export Dump | Quarterly test restore verification |