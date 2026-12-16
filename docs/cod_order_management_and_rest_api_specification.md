# DOCUMENT 06: COD ORDER MANAGEMENT & REST API SPECIFICATION

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Document ID:** `VEL-DOC-06`  
**Version:** 1.1 (Updated: Product-First Merchandising — Optional Secondary Brand Attribute)  
**Base URL:** `https://api.<domain>/api/v1`  
**Protocol:** REST over HTTPS (JSON) · Custom JWT Auth · Cash on Delivery (COD) ONLY  

---

## PART A: COD ORDER MANAGEMENT SPECIFICATION

### 1. Strict COD-Only Mandate
The system supports **Cash on Delivery (COD) ONLY**.
* `orders.payment_method` is locked to `ENUM('COD')`.
* Checkout payloads **reject** any `paymentMethod` value other than `'COD'` (if supplied at all) with HTTP `400 Bad Request`.
* Zero online payment gateway SDKs, card fields, or MFS (bKash/Nagad/Rocket) instructions exist in API responses or frontend UI.

### 2. End-to-End 17-Step COD Lifecycle

| Step | Actor | Action / System Behavior |
| :--- | :--- | :--- |
| **1–2** | Shopper | Selects Product + Color + Size (`variant_id`) and adds to Cart (`POST /cart/items`). |
| **3** | Shopper | Proceeds to Checkout (Guest or Logged-in) and enters Name, BD Phone (`01[3-9]XXXXXXXX`), optional Email, Division, District, Area, Street Address, and optional Coupon code. |
| **4** | NestJS API | Validates BD phone format, checks `blacklisted_phones`, validates `Idempotency-Key`, locks `product_variants` rows (`SELECT ... FOR UPDATE`), and verifies live stock & active status. |
| **5** | NestJS API | Calculates `subtotal` from authoritative MariaDB variant effective prices (`COALESCE(sale_price, price)`). |
| **6** | NestJS API | Resolves `delivery_zone` from District/Area and calculates `delivery_charge` (`0` if net subtotal $\ge$ `free_delivery_threshold`). |
| **7** | NestJS API | Validates eligible Coupon (active, date window, usage limit, `min_order_value`) and computes `discount_amount`. |
| **8** | NestJS API | Computes $\text{total\_payable} = \max(0, \text{subtotal} - \text{discount\_amount}) + \text{delivery\_charge}$ and enforces COD order caps (`max_cod_amount`, `max_cod_items`). |
| **9–10** | NestJS API | Atomically deducts/reserves stock, writes `inventory_movements` (`ORDER_RESERVE`), generates unique `order_number` (`{PREFIX}-{YYYYMMDD}-{SEQ}`), inserts `orders` (`status = 'PENDING'`), `order_items`, `order_addresses`, `order_status_history`, and clears cart. |
| **11** | Nodemailer | Sends new-order alert email to Admin and confirmation email to Customer (if email provided). |
| **12** | Admin | Reviews `PENDING` order (optionally calls customer to verify) and transitions to `CONFIRMED` or `CANCELLED` (auto-restoring stock if cancelled). |
| **13** | Admin | Packs items, prints COD Invoice/Packing Slip, and transitions order to `PROCESSING`. |
| **14** | Admin | Hands parcel to courier, enters optional `courier_name` & `tracking_code`, and transitions to `SHIPPED`. |
| **15–16** | Courier / Shopper | Shopper receives parcel at doorstep and pays 100% of `total_payable` in BDT cash. |
| **17** | Admin | Marks order `DELIVERED` and records COD cash collection (`is_cash_collected = true`, `cash_collected_amount`, `cash_collected_at`). |

### 3. Order Statuses & Allowed Transitions

| Status | Meaning | Stock Impact | Allowed Next Statuses |
| :--- | :--- | :--- | :--- |
| **`PENDING`** | Order placed by customer; awaiting Admin verification. | Stock **Reserved/Deducted** on creation. | `CONFIRMED`, `CANCELLED` |
| **`CONFIRMED`** | Verified by Admin; approved for fulfillment. | Reserved. | `PROCESSING`, `CANCELLED` |
| **`PROCESSING`** | Being picked and packed in warehouse. | Reserved. | `SHIPPED`, `CANCELLED` |
| **`SHIPPED`** | Dispatched with courier. | Reserved. | `DELIVERED`, `FAILED_DELIVERY` |
| **`DELIVERED`** | Received by customer; cash collected (or pending courier settlement). | Finalized. | `RETURNED` |
| **`CANCELLED`** | Rejected by Admin or self-cancelled by Customer (while `PENDING`). | **Auto-Restored** (once). | *(Terminal)* |
| **`FAILED_DELIVERY`** | Courier failed to deliver (customer unreachable/refused — RTO). | **Auto-Restored** (once). | *(Terminal)* |
| **`RETURNED`** | Full order returned by customer after delivery. | **Auto-Restored** (once). | *(Terminal)* |

### 4. Anti-Fraud & Duplicate Order Prevention
* **Idempotency Key:** Checkout requires `Idempotency-Key: <UUIDv4>`. Retries with the same key return the existing order (`200 OK`).
* **Rate Limiting:** Maximum 5 order submissions per IP per 15 minutes (`429 Too Many Requests`).
* **Phone Cooldown Guard:** Rejects identical cart total + same normalized phone within 2 minutes to prevent accidental double-submission across tabs (`409 DUPLICATE_ORDER`; cancelled orders do not count).
* **Phone Blacklist:** Normalized phone numbers in `blacklisted_phones` receive `403 Forbidden`.

---

## PART B: REST API SPECIFICATION

### 1. Standard Conventions
* **Auth Header:** `Authorization: Bearer <accessToken>`
* **Guest Cart Header:** `X-Cart-Token: <uuid>`
* **Success Envelope:**
  ```json
  { "success": true, "data": { ... }, "meta": { "page": 1, "limit": 24, "total": 120, "totalPages": 5 } }
  ```
* **Error Envelope:**
  ```json
  {
    "success": false,
    "error": {
      "code": "INSUFFICIENT_STOCK",
      "message": "One or more items do not have enough stock.",
      "details": [{ "variantId": 42, "requested": 3, "available": 1 }]
    },
    "timestamp": "2026-12-11T13:05:00.000Z"
  }
  ```

### 2. Authentication Module (`/auth`)

| Method | Path | Purpose | Auth | Rate Limit |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Register a new Customer (`role = 'CUSTOMER'`). | Public | 5 / 15m |
| `POST` | `/auth/login` | Login (Customer or Admin); returns Access JWT + `HttpOnly` Refresh Cookie. | Public | 5 / 15m |
| `POST` | `/auth/refresh` | Rotate Refresh Cookie & issue new Access JWT. | Refresh Cookie | 20 / 15m |
| `POST` | `/auth/logout` | Revoke Refresh Token in MariaDB & clear cookie. | Authenticated | Standard |
| `POST` | `/auth/forgot-password` | Send 30-min reset token link via Nodemailer (always returns generic `200`). | Public | 3 / 15m |
| `POST` | `/auth/reset-password` | Reset password using valid token & revoke all active refresh tokens. | Public | 5 / 15m |

#### Example: `POST /api/v1/auth/login`
**Request:**
```json
{
  "email": "farhana@example.com",
  "password": "Password123"
}
```
**Response (`200 OK` + `Set-Cookie: velora_rt=...; HttpOnly; Secure; SameSite=Lax`):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": 104,
      "fullName": "Farhana Rahman",
      "email": "farhana@example.com",
      "phone": "01712345678",
      "role": "CUSTOMER"
    }
  }
}
```
**Errors:** `400` (Validation), `401` (`INVALID_CREDENTIALS`), `429` (`RATE_LIMITED`).

### 3. Public Store Settings & Catalog Discovery (`/settings`, `/categories`, `/products`)

| Method | Path | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/settings/public` | Get configurable store name, logo, tagline, COD cap, free delivery threshold. | Public |
| `GET` | `/banners` | Get active homepage banners that have an image, in order: `{ id, name, link, imageUrl, mobileImageUrl }`. | Public |
| `GET` | `/categories` | Get active nested category tree for the Mega Menu + age groups for the filters. | Public |
| `GET` | `/products` | Paginated product listing, search & multi-facet filter. | Public |
| `GET` | `/products/filters` | Get available filter facets (categories, sizes, colors, optional brands, min/max BDT price) for a category/search. | Public |
| `GET` | `/products/:slug` | Get full PDP data: category, optional brand metadata, ordered ImageKit images, attributes, active variants, rating summary. | Public |
| `GET` | `/products/:slug/related` | Get up to 8 related active products (same category/age group). | Public |
| `GET` | `/delivery-zones` | Get active Bangladesh delivery zones & district mappings for checkout selector. | Public |
| `GET` | `/seo/sitemap-data` | Returns active category & product slugs + `updatedAt` for Next.js `sitemap.ts`. | Public |

#### Query Parameters for `GET /api/v1/products`
`?q=sneaker&category=footwear&ageGroup=kids&gender=UNISEX&size=EU-30&color=Black&minPrice=1000&maxPrice=5000&inStock=true&sort=price_asc&page=1&limit=24` *(optional `brand` filter also supported if populated)*.

#### Example Response: `GET /api/v1/products/air-runner-kids-sneaker` (`200 OK`)
```json
{
  "success": true,
  "data": {
    "id": 55,
    "name": "Air Runner Kids Sneaker",
    "slug": "air-runner-kids-sneaker",
    "brand": null,
    "category": { "id": 12, "name": "Sneakers", "slug": "sneakers" },
    "ageGroup": { "id": 2, "name": "Kids", "slug": "kids", "ageRangeLabel": "2-12 Years" },
    "gender": "UNISEX",
    "productType": "FOOTWEAR",
    "description": "Lightweight breathable mesh sneaker built for active kids.",
    "averageRating": 4.8,
    "reviewCount": 5,
    "images": [
      {
        "id": 201,
        "url": "https://ik.imagekit.io/velora/products/55/main.jpg",
        "altText": "Air Runner Kids Sneaker Black",
        "colorId": 1,
        "isPrimary": true
      }
    ],
    "attributes": [
      { "key": "Material", "value": "Breathable Mesh & EVA Sole" },
      { "key": "Season", "value": "All Season" }
    ],
    "variants": [
      {
        "id": 401,
        "sku": "AR-BLK-30",
        "size": { "id": 14, "name": "EU 30", "sizeGroup": "FOOTWEAR" },
        "color": { "id": 1, "name": "Black", "hexCode": "#1A1A1A" },
        "price": 3850,
        "salePrice": 3450,
        "effectivePrice": 3450,
        "stockQuantity": 7,
        "inStock": true
      }
    ]
  }
}
```

### 4. Shopping Cart Module (`/cart`)

| Method | Path | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/cart` | Fetch live-validated cart items, subtotal, free-delivery progress, and stock warnings. | Optional JWT or `X-Cart-Token` |
| `POST` | `/cart/items` | Add variant (`variantId`, `quantity`) to cart; creates guest `cartToken` if needed. | Optional JWT or `X-Cart-Token` |
| `PATCH` | `/cart/items/:itemId` | Update item quantity (`quantity >= 1`), validated against live stock. | Optional JWT or `X-Cart-Token` |
| `DELETE` | `/cart/items/:itemId` | Remove item from cart. | Optional JWT or `X-Cart-Token` |
| `POST` | `/cart/merge` | Merge guest cart (`X-Cart-Token`) into logged-in customer's cart. | `CUSTOMER` JWT |

#### Example: `POST /api/v1/cart/items`
**Request:**
```json
{ "variantId": 401, "quantity": 2 }
```
**Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "cartToken": "9d2a1b4e-8f3c-4d2a-b7c1-5e1f89a0c312",
    "itemsCount": 2,
    "subtotal": 6900,
    "freeDeliveryThreshold": 3000,
    "qualifiesForFreeDelivery": true
  }
}
```
**Errors:** `400` (`INVALID_QUANTITY`), `404` (`VARIANT_NOT_FOUND`), `409` (`INSUFFICIENT_STOCK`).

### 5. Coupons, COD Checkout & Order Tracking (`/coupons`, `/orders`)

| Method | Path | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `POST` | `/coupons/validate` | Validate coupon code against current cart subtotal. | Public / Optional JWT |
| `POST` | `/orders/preview` | Preview exact subtotal, coupon discount, delivery charge, and total payable before submit. | Optional JWT or `X-Cart-Token` |
| `POST` | `/orders` | **Place COD Order** (requires `Idempotency-Key` header; strictly COD only). | Optional JWT or `X-Cart-Token` |
| `POST` | `/orders/claim` | Move a guest order into the customer's account (requires the order's `Idempotency-Key` header). Saves its address as the default if the customer has none. `404` (`ORDER_NOT_FOUND`) for an unknown key or someone else's order. | `CUSTOMER` JWT |
| `POST` | `/orders/track` | Public order tracking by `orderNumber` + normalized BD `phone`. | Public (Rate limited: 15/15m) |
| `GET` | `/orders` | List authenticated customer's order history (paginated). | `CUSTOMER` JWT |
| `GET` | `/orders/:id` | Get full details of customer's own order. | `CUSTOMER` JWT (Owner only) |
| `POST` | `/orders/:id/cancel` | Customer self-cancel (strictly allowed only if `status === 'PENDING'`, otherwise `400` `CANCELLATION_NOT_ALLOWED`). | `CUSTOMER` JWT (Owner only) |

#### Example: `POST /api/v1/orders` (COD Checkout)
**Headers:** `Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000`, `X-Cart-Token: 9d2a...`

**Request:**
```json
{
  "recipientName": "Farhana Rahman",
  "phone": "01712345678",
  "email": "farhana@example.com",
  "division": "Dhaka",
  "district": "Dhaka",
  "area": "Dhanmondi",
  "streetAddress": "House 14, Road 7/A, Flat 4B",
  "postalCode": "1209",
  "couponCode": "WELCOME10",
  "customerNote": "Please call before arriving.",
  "paymentMethod": "COD"
}
```
**Validation Rules:**
* `phone`: matches `^(?:\+88)?01[3-9]\d{8}$` (normalized to `01XXXXXXXXX`).
* `paymentMethod`: must be `'COD'` (optional; any other value rejected with `400`).
* Total payable $\le$ `store_settings.max_cod_amount` and total items $\le$ `max_cod_items`.

**Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "id": 1001,
    "orderNumber": "VLR-20261211-0001",
    "status": "PENDING",
    "paymentMethod": "COD",
    "subtotal": 6900,
    "discountAmount": 690,
    "deliveryCharge": 0,
    "totalPayable": 6210,
    "createdAt": "2026-12-11T13:10:00.000Z"
  }
}
```
**Errors:** `400` (`COD_CAP_EXCEEDED`, `INVALID_COUPON`, `INVALID_PAYMENT_METHOD`, `INVALID_BD_PHONE`, `INVALID_DISTRICT`, `INVALID_IDEMPOTENCY_KEY`, `EMPTY_CART`), `403` (`PHONE_BLACKLISTED`), `409` (`INSUFFICIENT_STOCK`, `DUPLICATE_ORDER`), `429` (`RATE_LIMITED`).

### 6. Customer Profile, Addresses, Wishlist & Verified Reviews

| Method | Path | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `GET` / `PATCH` | `/account/profile` | View or update customer name/phone; `PATCH /account/password` changes password. | `CUSTOMER` JWT |
| `GET` / `POST` / `PATCH` / `DELETE` | `/account/addresses` (`/:id`) | Manage saved BD delivery addresses & default flag. | `CUSTOMER` JWT |
| `GET` / `POST` / `DELETE` | `/wishlist` (`/:productId`) | View, add, or remove wishlist items. | `CUSTOMER` JWT |
| `GET` | `/products/:id/reviews` | List `APPROVED` reviews for a product (paginated). | Public |
| `POST` | `/products/:id/reviews` | Submit a verified buyer review (checks `DELIVERED` order ownership; saved as `PENDING`). | `CUSTOMER` JWT |
| `POST` | `/contact` | Submit Contact Us inquiry (rate limited; emailed to Admin via Nodemailer). | Public (3 / 15m) |

### 7. Admin Management Endpoints (`/admin/*`)

**Authorization Rule:** Every endpoint below strictly requires `JwtAuthGuard` + `RolesGuard('ADMIN')`. Non-admin JWTs receive `403 Forbidden`.

#### 7.1 Dashboard, Settings & Reports
| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/admin/dashboard/overview` | Today's orders, pending confirmations, COD collected vs. pending cash, low-stock variants count, total products, and orders per day for the last 7 days. |
| `GET` / `PATCH` | `/admin/settings` | Read/update `store_settings` (Store Name, Logo, COD Cap, Free Delivery Threshold) + trigger Next.js revalidation. |
| `GET` | `/admin/reports/sales` | Date-range (`?from=&to=`) revenue, order status breakdown, COD reconciliation, top products/categories. Days are Dhaka days, by when the order was placed. |
| `GET` | `/admin/reports/export` | Stream UTF-8 CSV export of orders for selected date range. |

**Report definitions.** The CSV has a column for each amount, so its sums equal the report.
* **Gross revenue:** total payable of every order. **Net revenue:** the same without `CANCELLED`, `FAILED_DELIVERY` and `RETURNED` orders. Both include the delivery charge, and `deliveryCharges` gives that part of the net revenue.
* **COD collected:** cash recorded on orders that were not returned. Cash from orders returned later is reported separately (`cashOnReturned`).
* **COD receivable:** total payable of `SHIPPED` and `DELIVERED` orders whose cash is not recorded.
* **Top products and categories:** by line totals (before coupons and delivery) of the orders in net revenue.

#### 7.2 Catalog, Attributes & ImageKit Media
| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` / `POST` / `PATCH` / `DELETE` | `/admin/categories` (`/:id`) | Category & subcategory CRUD. |
| `POST` / `DELETE` | `/admin/categories/:id/image` | Upload or replace the banner (one file, form field `image`, ≤ 5 MB, JPG/PNG/WEBP), or remove it. The old file is deleted from ImageKit.io. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/admin/banners` (`/:id`) | Homepage banner CRUD (`name`, `link`, `sortOrder`, `isActive`). `link` must be a path in this shop. |
| `POST` / `DELETE` | `/admin/banners/:id/image`, `/admin/banners/:id/mobile-image` | Upload, replace or remove the main (1920×600) or phone (1200×800) image. Same rules as category images. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/admin/attributes/[age-groups|sizes|colors|brands]` | Manage configurable age groups, sizes, colors, and optional brand reference list. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/admin/products` (`/:id`) | Product CRUD (with optional `brandId` and `ageGroupId`) + attributes + size guide JSON (`{ columns: string[], rows: string[][], note?: string }`, one cell per column in every row). |
| `POST` / `PATCH` / `DELETE` | `/admin/products/:id/variants` (`/:variantId`) | Variant CRUD (SKU, Size, Color, Price, Sale Price, Stock). |
| `POST` | `/admin/products/:id/images` | `multipart/form-data` upload → NestJS validates (≤ 5 MB, JPG/PNG/WEBP) → uploads to ImageKit.io → saves `fileId` & `url`. |
| `PATCH` / `DELETE` | `/admin/products/:id/images/:imageId` | Set `isPrimary` / `sortOrder`, or delete from both ImageKit.io and MariaDB. |

#### 7.3 Inventory Ledger
| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/admin/inventory` | List all variants with stock levels (`?lowStockOnly=true`). |
| `POST` | `/admin/inventory/adjust` | Atomic manual adjustment (`variantId`, `changeAmount`, `reason`, `note`). |
| `GET` | `/admin/inventory/movements` | Paginated `inventory_movements` audit trail (filterable by `variantId`, `type`, date). |

#### 7.4 Admin COD Order Management & Cash Collection
| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/admin/orders` | Filterable COD order queue (`?status=PENDING&q=&from=&to=&cashCollected=`). `status` takes several, separated by commas; `q` matches the order number or phone. |
| `GET` | `/admin/orders/:id` | Full order details, items, delivery address, status timeline, cash collection state, and printable invoice payload. |
| `PATCH` | `/admin/orders/:id/status` | Validate state machine transition, auto-restore stock on `CANCELLED`/`FAILED_DELIVERY`/`RETURNED`, log history, send Nodemailer update. |
| `PATCH` | `/admin/orders/:id/cash-collection` | Record COD cash collection (`isCashCollected: true`, `cashCollectedAmount`, `cashCollectedAt`). The amount defaults to the total payable and the time to now. `isCashCollected: false` undoes it. Only while `DELIVERED`, otherwise `400` (`CASH_COLLECTION_NOT_ALLOWED`). |

#### Example: `PATCH /api/v1/admin/orders/1001/status`
**Request:**
```json
{
  "status": "SHIPPED",
  "courierName": "Steadfast Courier",
  "trackingCode": "SF-BD-889231",
  "note": "Parcel handed over to Dhaka hub."
}
```
**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "id": 1001,
    "orderNumber": "VLR-20261211-0001",
    "status": "SHIPPED",
    "courierName": "Steadfast Courier",
    "trackingCode": "SF-BD-889231",
    "stockRestored": false
  }
}
```
The `note` is internal and never shown to the customer. Cancelling an order gives back its coupon use (`used_count`); failed deliveries and returns do not.

**Errors:** `400` (`INVALID_STATUS_TRANSITION`), `403` (`FORBIDDEN`), `404` (`ORDER_NOT_FOUND`).

#### 7.5 Delivery Zones, Coupons, Customers, Blacklist & Reviews
| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` / `POST` / `PATCH` / `DELETE` | `/admin/delivery-zones` (`/:id`) | Manage Bangladesh delivery zones, charges, and district mappings. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/admin/coupons` (`/:id`) | Manage discount coupons. |
| `GET` | `/admin/customers` (`/:id`) | View registered customers & order histories. |
| `GET` / `POST` / `DELETE` | `/admin/blacklist` (`/:id`) | Manage blacklisted phone numbers. |
| `GET` / `PATCH` / `DELETE` | `/admin/reviews` (`/:id`) | List pending/all reviews; approve or reject (`{ status: "APPROVED" | "REJECTED" }`). |
| `GET` | `/health` | Public liveness & MariaDB `SELECT 1` readiness probe. |