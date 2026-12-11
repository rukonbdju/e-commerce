# velora-api rules

Layout (doc 03 §5.2): `src/common/` (decorators, filters, guards, interceptors, utils), `src/database/` (migrations, seeders, models), `src/modules/<name>/`.

- **Success:** `{ success: true, data, meta?: { page, limit, total, totalPages } }`
- **Error:** `{ success: false, error: { code, message, details }, timestamp }`
- **Auth:** bearer JWT (15 min, payload only `{ sub, role }`). Refresh token is 64 random bytes, 7 days, stored as a SHA-256 hash, sent as the `velora_rt` HttpOnly cookie on `/api/v1/auth`. Rotate on use; reuse revokes all of that user's tokens.
- **Guest cart:** `X-Cart-Token: <uuid>` header.
- **Admin routes:** `/admin/*` with `JwtAuthGuard` + `RolesGuard` + `@Roles('ADMIN')`. Customers may reach only their own records.

## Orders
| From | To |
|---|---|
| PENDING | CONFIRMED, CANCELLED |
| CONFIRMED | PROCESSING, CANCELLED |
| PROCESSING | SHIPPED, CANCELLED |
| SHIPPED | DELIVERED, FAILED_DELIVERY |
| DELIVERED | RETURNED |

- CANCELLED, FAILED_DELIVERY and RETURNED are terminal and restore stock once.
- Customers may cancel only while PENDING.
- Stock is deducted when the order is created. Order items and addresses are snapshots.
- Total = max(0, subtotal - coupon) + delivery. Free delivery uses the subtotal after coupon.
- `payment_method` is always `COD`; every checkout suite asserts anything else returns 400.
- Configurable caps: ৳25,000 and 10 items per order.

Coverage: at least 85% on orders, inventory, coupons, delivery, auth.
