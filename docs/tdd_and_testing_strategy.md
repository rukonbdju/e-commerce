# DOCUMENT 08: TEST-DRIVEN DEVELOPMENT (TDD) & TESTING STRATEGY

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Document ID:** `VEL-DOC-08`  
**Version:** 1.0  
**Testing Stack:** Vitest + React Testing Library (`velora-web`) · Jest + Supertest + Sequelize Test DB (`velora-api`) · Playwright (E2E) · Axe-Core (A11y) · k6 (Performance)  

---

## 1. TDD Principles & Red-Green-Refactor Workflow

All critical domain logic in VELORA—specifically **COD checkout calculations, Bangladesh phone normalization, coupon validation, atomic MariaDB InnoDB stock locking, order state machine transitions, and stock restoration**—must be developed using strict **Test-Driven Development (TDD)**.

### The Red-Green-Refactor Cycle
1. **RED (Write a Failing Test First):** Before writing production code, write the smallest possible unit or integration test expressing one concrete requirement from `02_SRS.md` (e.g., *"rejecting a COD order whose total exceeds `max_cod_amount`"*). Run the test suite and confirm it fails for the expected reason.
2. **GREEN (Write Minimal Passing Code):** Implement only the clean, minimal NestJS service/controller or Next.js component logic needed to turn the failing test green.
3. **REFACTOR (Clean Without Breaking Behavior):** Remove duplication, extract helpers (e.g., `normalizeBdPhone()`, `calculateOrderTotals()`), improve TypeScript types, and re-run the suite to guarantee 100% green tests.

### Non-Negotiable TDD Rules for This Project
* **Zero Flaky Tests:** Never depend on live external APIs (ImageKit.io or live SMTP servers) in unit/integration tests; mock `MediaService` and `MailService` via NestJS dependency injection.
* **Real MariaDB for Transaction Tests:** Do **not** mock Sequelize when testing stock locking or order creation—SQLite in-memory does not replicate MariaDB `InnoDB` `SELECT ... FOR UPDATE` row locking. All database/integration tests must run against a dedicated local/CI **MariaDB 10.6+ test database (`velora_test`)**.
* **COD-Only Regression Guard:** Every checkout test suite explicitly asserts that non-COD payment methods are rejected (`400 Bad Request`) and never rendered in the DOM.

---

## 2. Testing Architecture & Test Pyramid

```mermaid
flowchart TB
    E2E["End-to-End Tests (Playwright)\n10% — Critical Mobile (390px) & Desktop (1280px) COD Flows"]
    API["API, Integration & DB Tests (Jest + Supertest + MariaDB InnoDB)\n30% — Endpoints, Auth Guards, Transactions, Row Locking"]
    Unit["Unit & Component Tests (Jest + Vitest + React Testing Library)\n60% — Pure Domain Logic, DTOs, BD Validators, UI Components"]

    E2E --> API --> Unit
```

### Coverage & Quality Gates (CI Enforcement)

| Layer | Tooling | Target Coverage | Execution Trigger |
| :--- | :--- | :---: | :--- |
| **Backend Unit** | Jest (`velora-api`) | ≥ 85% on `orders`, `inventory`, `coupons`, `delivery`, `auth` | Every PR & pre-commit |
| **Frontend Unit & Component** | Vitest + React Testing Library (`velora-web`) | ≥ 80% on `validators`, `formatters`, `VariantSelector`, `CartDrawer`, `CheckoutForm` | Every PR & pre-commit |
| **API & DB Integration** | Jest + Supertest + MariaDB (`velora_test`) | 100% of P0 endpoints & concurrency locking | Every PR |
| **End-to-End (E2E)** | Playwright (Chromium Mobile + Desktop) | 100% of critical Guest/Customer/Admin COD journeys | Pre-merge to `main` & Pre-deploy |
| **Accessibility** | `@axe-core/playwright` | Zero critical/serious WCAG 2.1 AA violations | Pre-deploy |
| **Performance / Load** | k6 + Lighthouse CI | API p95 < 300ms; Mobile LCP ≤ 2.5s | Pre-release |

---

## 3. Testing Layer Specifications

### 3.1 Unit Testing
* **Backend (Jest):** Tests pure business functions in isolation (Bangladesh phone normalization `01[3-9]XXXXXXXX`, coupon percentage/fixed/cap math, free delivery threshold evaluation, order state machine transition matrix, SKU/order number formatting).
* **Frontend (Vitest):** Tests Zod checkout schemas, BDT currency formatters (`৳3,450`), ImageKit URL transformation builder, and Zustand cart state reducers.

### 3.2 Component Testing (Vitest + React Testing Library)
* Tests user-centric DOM behavior (never internal React state):
  * `<ProductCard />`: Renders image, product title, BDT price, sale strikethrough, color swatches—and **never** renders a prominent brand label.
  * `<VariantSelector />`: Clicking a Color swatch updates available Sizes; out-of-stock Sizes have `aria-disabled="true"` and cannot be selected.
  * `<CheckoutForm />`: Validates BD phone format inline, displays locked **Cash on Delivery (COD)** notice, and asserts zero online payment options exist.

### 3.3 API & Integration Testing (Jest + Supertest)
* Boots the real NestJS `AppModule` via `@nestjs/testing` connected to MariaDB `velora_test`, overriding only `MailService` (spy) and `ImageKitService` (mock).
* Verifies full HTTP pipeline: `ValidationPipe` (DTO rejection), `JwtAuthGuard`, `RolesGuard('ADMIN')`, `ThrottlerGuard`, `AllExceptionsFilter`, and standardized `{ success, data, error }` envelopes.

### 3.4 Database & Concurrency Testing (MariaDB InnoDB + Sequelize)
* Runs `sequelize-cli db:migrate` against `velora_test` before the suite; truncates mutable tables between tests inside `beforeEach`.
* **Concurrency Race Test:** Fires 10 simultaneous `POST /api/v1/orders` requests (`Promise.all`) for a single variant with `stock_quantity = 1` using distinct `Idempotency-Key` values. Verifies **1 × `201 Created`**, **9 × `409 Conflict`**, final `stock_quantity === 0`, and exactly 1 `ORDER_RESERVE` row in `inventory_movements`.
* **Deadlock Prevention Test:** Fires concurrent multi-item checkouts requesting `[Variant A, Variant B]` and `[Variant B, Variant A]` in opposite orders to verify ascending `ORDER BY id ASC` locking prevents InnoDB deadlocks.

### 3.5 End-to-End Testing (Playwright)
* Runs against local production builds of `velora-web` and `velora-api` with seeded MariaDB data.
* Default mobile viewport: **`390 × 844` (iPhone 14 / Android mid-range equivalent)** + Desktop **`1280 × 800`**.
* Covers full cross-app workflows: Guest Browse → Variant Select → Cart → COD Checkout → Order Confirmation → Public Order Tracking → Admin Login → Confirm → Ship → Deliver + Cash Collected → Cancel/Stock Restore.

### 3.6 Security, Performance, Accessibility & Regression Testing
* **Security Testing:** Automated Supertest checks for SQLi payloads in search/filter params, XSS strings in product reviews/contact forms, unauthorized `CUSTOMER` access to `/api/v1/admin/*` (`403`), expired/revoked refresh token reuse detection, invalid MIME file upload rejection (`400`), and rate limit triggers (`429`).
* **Performance Testing (k6):** Simulates 50 virtual users (VUs) browsing `/api/v1/products`, `/api/v1/products/:slug`, and submitting `/api/v1/orders` for 5 minutes; asserts p95 catalog read < 300ms, p95 checkout < 500ms, and 0% `5xx` error rate.
* **Accessibility Testing:** `@axe-core/playwright` scans Homepage, Category, PDP, Cart, Checkout, and Order Tracking pages for WCAG 2.1 AA compliance.
* **Regression Testing:** Every production bug fix requires adding a dedicated regression test case (`TC-REG-XXX`) before patching, executed automatically on every release candidate.

---

## 4. Critical Test Scenarios Catalog

### 4.1 Product & Catalog Scenarios

| Test ID | Scenario | Preconditions | Input | Expected Outcome | Priority |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-PRD-01** | Admin creates product with optional brand omitted | Admin authenticated; active Category & Age Group exist | `POST /admin/products` with `brandId: null`, valid name, category, ageGroup | `201 Created`; product stored with `brand_id = NULL` | P0 |
| **TC-PRD-02** | Admin updates product & triggers ISR revalidation | Product exists (`slug: kids-sneaker`) | `PATCH /admin/products/:id` updating name & `basePrice` | `200 OK`; DB updated; revalidation webhook called with `product:kids-sneaker` | P0 |
| **TC-PRD-03** | Duplicate variant combination rejected | Variant `(Product 1, Size M, Color Black)` exists | `POST /admin/products/1/variants` with same Size M & Color Black | `409 Conflict` (`DUPLICATE_VARIANT`) | P0 |
| **TC-PRD-04** | Backend-mediated ImageKit upload validates MIME & size | Admin authenticated; Product exists | Upload `.exe` file OR 6 MB `.jpg` to `POST /admin/products/1/images` | `400 Bad Request`; ImageKit SDK **not** called | P0 |
| **TC-PRD-05** | Out-of-stock product displays disabled Add to Bag | All variants of Product have `stock_quantity = 0` | Render PDP `/products/:slug` | Button disabled with label `"Out of Stock"`; API rejects cart add (`409`) | P0 |
| **TC-PRD-06** | Color & Size matrix selection updates price & SKU | Product has Black/M (৳1,200, stock 5) and Navy/L (৳1,350, stock 0) | Click Black → M, then click Navy | Selecting Black/M shows ৳1,200 & In Stock; selecting Navy disables L | P0 |

### 4.2 Shopping Cart Scenarios

| Test ID | Scenario | Preconditions | Input | Expected Outcome | Priority |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-CRT-01** | Guest adds valid variant to cart | Variant 401 has `stock_quantity = 5` | `POST /cart/items` `{ variantId: 401, quantity: 2 }` | `201 Created`; returns `cartToken`, `itemsCount: 2`, accurate subtotal | P0 |
| **TC-CRT-02** | Update cart quantity exceeding stock | Variant 401 has `stock_quantity = 3` | `PATCH /cart/items/:id` `{ quantity: 4 }` | `409 Conflict` (`INSUFFICIENT_STOCK`, `available: 3`) | P0 |
| **TC-CRT-03** | Remove item from cart | Cart has 1 item | `DELETE /cart/items/:id` | `200 OK`; cart becomes empty (`subtotal: 0`) | P0 |
| **TC-CRT-04** | Reject invalid or inactive variant | Variant 999 does not exist or `is_active = false` | `POST /cart/items` `{ variantId: 999, quantity: 1 }` | `404 Not Found` (`VARIANT_NOT_FOUND`) | P0 |
| **TC-CRT-05** | Live cart reflects price & stock drops | Cart has qty 3 at ৳1,000; Admin changes price to ৳1,200 & stock to 2 | `GET /cart` | `200 OK`; returns live unit price ৳1,200 and `stockWarning: true` (`available: 2`) | P0 |
| **TC-CRT-06** | Guest cart merges cleanly on login | Guest cart has 2 of Variant 401; User cart has 2 of Variant 401; stock is 3 | `POST /cart/merge` with `X-Cart-Token` + Customer JWT | Merged qty capped at `3`; guest cart deleted | P0 |

### 4.3 COD Checkout Scenarios

| Test ID | Scenario | Preconditions | Input | Expected Outcome | Priority |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-CHK-01** | Required checkout field validation | Cart has 1 item | `POST /orders` missing `recipientName` and `streetAddress` | `400 Bad Request` with field-level validation errors | P0 |
| **TC-CHK-02** | Invalid Bangladesh phone number rejected | Cart has 1 item | `phone: "01112345678"` (invalid prefix `011`) or `"0171234"` (short) | `400 Bad Request` (`INVALID_BD_PHONE`) | P0 |
| **TC-CHK-03** | Valid BD phone formats normalized | Cart has 1 item | `phone: "+8801712345678"` | Normalized and saved in `order_addresses.phone` as `"01712345678"` | P0 |
| **TC-CHK-04** | Delivery fee & Free Delivery calculation | Inside Dhaka = ৳80, Outside Dhaka = ৳140, Free threshold = ৳3,000 | Order A: Dhaka ৳2,000; Order B: Sylhet ৳2,000; Order C: Sylhet ৳3,200 | Order A fee = ৳80; Order B fee = ৳140; Order C fee = ৳0 | P0 |
| **TC-CHK-05** | Concurrent stock validation (Race Condition) | Variant 401 has `stock_quantity = 1` | 10 parallel `POST /orders` with unique `Idempotency-Key`s | Exactly 1 × `201 Created`, 9 × `409 Conflict`, DB `stock_quantity = 0` | P0 |
| **TC-CHK-06** | Duplicate submission prevented via Idempotency-Key | Order already created with Key `UUID-1` | Repeat `POST /orders` with same `Idempotency-Key: UUID-1` | `200 OK` returning original order; no duplicate row or double stock deduction | P0 |
| **TC-CHK-07** | Strict COD-only validation | Cart has 1 item | `POST /orders` with `{ paymentMethod: "BKASH" }` or `"CARD"` | `400 Bad Request` (`INVALID_PAYMENT_METHOD`) | P0 |
| **TC-CHK-08** | COD order cap & blacklisted phone enforced | `max_cod_amount = 25000`; `01900000000` blacklisted | Order 1: total ৳28,000; Order 2: phone `01900000000` | Order 1 → `400` (`COD_CAP_EXCEEDED`); Order 2 → `403` (`PHONE_BLACKLISTED`) | P0 |

### 4.4 Order Lifecycle & Inventory Restoration Scenarios

| Test ID | Scenario | Preconditions | Input | Expected Outcome | Priority |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-ORD-01** | Unique order number generation | Store prefix is `VLR` | Place 2 consecutive COD orders | Generates `VLR-YYYYMMDD-0001` and `VLR-YYYYMMDD-0002` (unique constraint enforced) | P0 |
| **TC-ORD-02** | Admin confirms Pending order | Order in `PENDING` status | `PATCH /admin/orders/:id/status` `{ status: "CONFIRMED" }` | `200 OK`; status = `CONFIRMED`; `order_status_history` row appended; Nodemailer email triggered | P0 |
| **TC-ORD-03** | Customer self-cancel while Pending restores stock | Customer owns `PENDING` order (qty 2 of Variant 401; stock currently 3) | `POST /orders/:id/cancel` | `200 OK`; status = `CANCELLED`; Variant 401 stock restored to `5`; `stock_restored = true` | P0 |
| **TC-ORD-04** | Customer cannot self-cancel Confirmed order | Customer owns `CONFIRMED` order | `POST /orders/:id/cancel` | `400 Bad Request` (`CANCELLATION_NOT_ALLOWED`) | P0 |
| **TC-ORD-05** | Failed Delivery & Returned auto-restore stock once | Shipped order (qty 2); `stock_restored = false` | Admin marks `FAILED_DELIVERY` (or `DELIVERED` → `RETURNED`) | Stock increases by +2; `inventory_movements` logs `ORDER_FAILED_RESTORE`/`ORDER_RETURN_RESTORE`; `stock_restored = true` | P0 |
| **TC-ORD-06** | Illegal state transition blocked | Order in `CANCELLED` (terminal) | `PATCH /admin/orders/:id/status` `{ status: "SHIPPED" }` | `400 Bad Request` (`INVALID_STATUS_TRANSITION`) | P0 |
| **TC-ORD-07** | Public tracking matches Order # + Phone | Order `VLR-...-0001` placed with `01712345678` | `POST /orders/track` with wrong phone vs. right phone | Wrong phone → `404`; Right phone → `200` with status timeline & items | P0 |

### 4.5 Admin & Security Scenarios

| Test ID | Scenario | Preconditions | Input | Expected Outcome | Priority |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-ADM-01** | Admin login & refresh token rotation | Seeded `ADMIN` account exists | `POST /auth/login` → `POST /auth/refresh` | Issues Access JWT + rotates `HttpOnly` refresh cookie; old token revoked | P0 |
| **TC-ADM-02** | Customer blocked from Admin routes | Authenticated as `CUSTOMER` | `GET /admin/orders` or `POST /admin/products` | `403 Forbidden` | P0 |
| **TC-ADM-03** | Unauthenticated user blocked from Admin routes | No JWT header | `GET /admin/dashboard/overview` | `401 Unauthorized` | P0 |
| **TC-ADM-04** | Manual inventory adjustment rejects negative stock | Variant stock is `2` | `POST /admin/inventory/adjust` `{ changeAmount: -5, reason: "MANUAL_DAMAGED" }` | `400 Bad Request` (`INSUFFICIENT_STOCK_FOR_ADJUSTMENT`); stock stays `2` | P0 |
| **TC-ADM-05** | Admin records COD cash collection | Order in `DELIVERED` status | `PATCH /admin/orders/:id/cash-collection` `{ isCashCollected: true, cashCollectedAmount: 3450 }` | `200 OK`; `is_cash_collected = true`, audit log written | P0 |

---

## 5. Executable Example Test Code (TypeScript)

### 5.1 Backend Unit Test — Bangladesh Phone & COD Total Calculator (Jest)

```typescript
// velora-api/src/common/utils/bd-phone.util.spec.ts
import { normalizeBdPhone, isValidBdPhone } from './bd-phone.util';

describe('Bangladesh Mobile Number Validation & Normalization', () => {
  it('accepts valid 11-digit BD numbers starting with 013-019', () => {
    expect(isValidBdPhone('01712345678')).toBe(true);
    expect(isValidBdPhone('+8801912345678')).toBe(true);
    expect(normalizeBdPhone('+8801712345678')).toBe('01712345678');
    expect(normalizeBdPhone(' 018-1234-5678 ')).toBe('01812345678');
  });

  it('rejects invalid BD prefixes, short numbers, and non-numeric strings', () => {
    expect(isValidBdPhone('01112345678')).toBe(false); // 011 discontinued
    expect(isValidBdPhone('0171234567')).toBe(false);  // 10 digits
    expect(isValidBdPhone('02712345678')).toBe(false);
    expect(() => normalizeBdPhone('invalid-phone')).toThrow('INVALID_BD_PHONE');
  });
});
```

### 5.2 Backend Integration Test — Concurrent COD Stock Locking (Jest + Supertest + MariaDB InnoDB)

```typescript
// velora-api/test/orders-concurrency.e2e-spec.ts
import request from 'supertest';
import { v4 as uuidv4 } from 'uuid';
import { INestApplication } from '@nestjs/common';
import { ProductVariant } from '../src/database/models/product-variant.model';
import { InventoryMovement } from '../src/database/models/inventory-movement.model';
import { createTestApp, seedSingleStockVariant } from './test-utils';

describe('COD Checkout Concurrency & InnoDB Row Locking (e2e)', () => {
  let app: INestApplication;
  let variantId: number;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    const seeded = await seedSingleStockVariant({ stockQuantity: 1, price: 1500 });
    variantId = seeded.variantId;
  });

  afterAll(async () => {
    await app.close();
  });

  it('prevents overselling when 10 concurrent COD orders compete for the last 1 unit', async () => {
    const createGuestCheckout = async (idx: number) => {
      const cartRes = await request(app.getHttpServer())
        .post('/api/v1/cart/items')
        .send({ variantId, quantity: 1 });

      const cartToken = cartRes.body.data.cartToken;

      return request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('X-Cart-Token', cartToken)
        .set('Idempotency-Key', uuidv4())
        .send({
          recipientName: `Shopper ${idx}`,
          phone: `0171000000${idx}`,
          division: 'Dhaka',
          district: 'Dhaka',
          area: 'Dhanmondi',
          streetAddress: `House ${idx}, Road 7`,
          paymentMethod: 'COD',
        });
    };

    const responses = await Promise.all(
      Array.from({ length: 10 }, (_, idx) => createGuestCheckout(idx)),
    );

    const created = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(created).toHaveLength(1);
    expect(conflicts).toHaveLength(9);

    const updatedVariant = await ProductVariant.findByPk(variantId);
    expect(updatedVariant?.stock_quantity).toBe(0);

    const movements = await InventoryMovement.findAll({
      where: { variant_id: variantId, movement_type: 'ORDER_RESERVE' },
    });
    expect(movements).toHaveLength(1);
    expect(movements[0].change_amount).toBe(-1);
  });

  it('strictly rejects non-COD payment methods', async () => {
    const cartRes = await request(app.getHttpServer())
      .post('/api/v1/cart/items')
      .send({ variantId, quantity: 1 });

    const res = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('X-Cart-Token', cartRes.body.data.cartToken)
      .set('Idempotency-Key', uuidv4())
      .send({
        recipientName: 'Test Buyer',
        phone: '01712345678',
        division: 'Dhaka',
        district: 'Dhaka',
        area: 'Banani',
        streetAddress: 'Road 11',
        paymentMethod: 'BKASH',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
```

### 5.3 Frontend Component Test — COD Checkout Form (Vitest + React Testing Library)

```tsx
// velora-web/src/components/storefront/__tests__/CheckoutForm.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { CheckoutForm } from '../CheckoutForm';

describe('<CheckoutForm /> — COD-Only & BD Validation', () => {
  it('displays Cash on Delivery exclusively and never renders online payment options', () => {
    render(<CheckoutForm subtotal={2000} onSubmit={vi.fn()} />);

    expect(screen.getByText(/cash on delivery \(cod\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/bkash|nagad|rocket|credit card|sslcommerz/i)).not.toBeInTheDocument();
  });

  it('shows inline validation error for an invalid Bangladesh mobile number', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<CheckoutForm subtotal={2000} onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/full name/i), 'Farhana Rahman');
    await user.type(screen.getByLabelText(/bangladesh mobile number/i), '01112345678');
    await user.click(screen.getByRole('button', { name: /place cod order/i }));

    expect(await screen.findByText(/enter a valid bangladesh mobile number/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
```

---

## 6. Requirement-to-Test Traceability Matrix

| SRS Requirement | PRD Mapping | Mapped Test Cases | Automated Layer |
| :--- | :--- | :--- | :--- |
| `SRS-FR-001` (Store Settings) | `PRD-FR-001` | `TC-PRD-02` | Integration / E2E |
| `SRS-FR-002`, `SRS-FR-003` (Catalog & Search) | `PRD-FR-002..005` | `TC-PRD-01`, `TC-PRD-05` | Integration / Component / E2E |
| `SRS-FR-004` (PDP & Variant Matrix) | `PRD-FR-006` | `TC-PRD-05`, `TC-PRD-06` | Component / E2E |
| `SRS-FR-005` (Cart & Merge) | `PRD-FR-009..010` | `TC-CRT-01` – `TC-CRT-06` | Unit / Integration / E2E |
| `SRS-FR-006` (Custom JWT Auth) | `PRD-FR-020` | `TC-ADM-01`, `TC-ADM-02`, `TC-ADM-03` | Integration |
| `SRS-FR-007` (BD Validation, Delivery, Coupons) | `PRD-FR-013..015` | `TC-CHK-01` – `TC-CHK-04` | Unit / Component / Integration |
| `SRS-FR-008` (Atomic COD Checkout & Locking) | `PRD-FR-016..017` | `TC-CHK-05` – `TC-CHK-08`, `TC-ORD-01` | Integration (MariaDB InnoDB) / E2E |
| `SRS-FR-009` (Public Tracking & Self-Cancel) | `PRD-FR-019`, `PRD-FR-021` | `TC-ORD-03`, `TC-ORD-04`, `TC-ORD-07` | Integration / E2E |
| `SRS-FR-010` (Admin Catalog & ImageKit) | `PRD-FR-024..025` | `TC-PRD-01` – `TC-PRD-04` | Integration |
| `SRS-FR-011` (Inventory Ledger) | `PRD-FR-026` | `TC-ADM-04`, `TC-CHK-05` | Integration |
| `SRS-FR-012` (Admin COD Lifecycle & Cash) | `PRD-FR-027` | `TC-ORD-02`, `TC-ORD-05`, `TC-ORD-06`, `TC-ADM-05` | Integration / E2E |