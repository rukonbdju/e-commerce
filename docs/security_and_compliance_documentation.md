# DOCUMENT 09: SECURITY & COMPLIANCE SPECIFICATION

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Document ID:** `VEL-DOC-09`  
**Version:** 1.0  
**Scope:** Application Security · Custom JWT Auth · MariaDB/Sequelize Hardening · Plesk VPS (Nginx, No SSH) · Anti-Fraud COD Controls · Bangladesh Legal & Privacy Considerations  

---

## 1. Threat Model & Attack Surface Overview

Because VELORA is a **public B2C COD-only eCommerce store** hosted on a **single Plesk VPS (no SSH)** with a **single Admin account**, the highest-risk threat vectors are:
1. **COD Fake-Order / Inventory Denial-of-Service (DoS):** Bots or malicious actors placing mass fake COD orders to lock out inventory or inflict courier Return-to-Origin (RTO) financial losses.
2. **Admin Account Compromise:** Because one `ADMIN` controls the entire store, credential stuffing or stolen session tokens carry maximum impact.
3. **Customer PII Exposure:** Leaking customer phone numbers, home addresses, or order histories via broken object-level authorization (BOLA/IDOR) or misconfigured public tracking.
4. **Injection & Upload Abuse:** SQL injection via search/filter inputs, Stored XSS via product reviews, or malicious file uploads targeting ImageKit storage.

---

## 2. Authentication, Password & Session Security

### 2.1 Password Hashing & Policy
* **Hashing Algorithm:** `bcrypt` with **cost factor 12** (or `argon2id` if native binaries build cleanly on Plesk Node.js 20; `bcryptjs` / `bcrypt` cost 12 is recommended for zero native compilation friction on no-SSH Plesk).
* **Policy:** Minimum 8 characters, at least 1 letter and 1 number. Admin password must be ≥ 14 characters (passphrase or password-manager generated).
* **Timing-Safe Responses:** Login and Forgot-Password endpoints return generic messages (`"Invalid email or password"` / `"If an account exists, a reset link has been sent"`) to prevent email enumeration.

### 2.2 Custom JWT & Refresh Token Rotation
* **Access Token:** Signed with HS256 using a 64-character cryptographic `JWT_ACCESS_SECRET`. Short lifespan (**15 minutes**). Payload contains strictly `{ sub: userId, role: 'CUSTOMER' | 'ADMIN' }` (zero PII). Stored in frontend memory (never `localStorage`, mitigating XSS token theft).
* **Refresh Token:** Cryptographically random 64-byte opaque token (7-day expiry). Stored in MariaDB `refresh_tokens` strictly as a **SHA-256 hash** (never plaintext). Transmitted exclusively via cookie:
  ```http
  Set-Cookie: velora_rt=<token>; HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth; Max-Age=604800
  ```
* **Token Rotation & Reuse Detection:** Every `POST /api/v1/auth/refresh` revokes the used token and issues a new one. If an already-revoked refresh token is presented (indicating token theft), NestJS **immediately revokes all active refresh tokens for that `user_id`**, forcing re-authentication.

---

## 3. Authorization, RBAC & Admin Route Protection

* **Defense in Depth:**
  1. **Next.js UX Guard (`middleware.ts` / Admin layout):** Redirects unauthenticated users visiting `/admin/*` to `/admin/login`.
  2. **NestJS Authoritative Enforcement:** Every `/api/v1/admin/*` controller enforces `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles('ADMIN')`.
* **Object-Level Authorization (Anti-IDOR):** All `/account/*` and `/orders/:id` customer endpoints explicitly scope Sequelize queries by `where: { id: orderId, user_id: req.user.id }`. Customers can never read or cancel another customer's order by incrementing numeric IDs.
* **Public Order Tracking Hardening:** `POST /api/v1/orders/track` requires **both** exact `order_number` and matching normalized Bangladesh `phone`, returns minimal sanitized delivery details (masking full street address if desired, e.g., showing Area + District), and is strictly rate-limited.

---

## 4. Application Security Controls (OWASP Top 10)

### 4.1 Input Validation & Mass Assignment Prevention
* Global NestJS `ValidationPipe` configured strictly in `main.ts`:
  ```typescript
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,            // Strips unknown fields
      forbidNonWhitelisted: true, // Rejects unexpected properties (blocks mass assignment like role: 'ADMIN')
      transform: true,
    }),
  );
  ```

### 4.2 SQL Injection Prevention (Sequelize + MariaDB)
* **Strict ORM Parameterization:** All queries use Sequelize model methods (`findAll`, `findOne`, `create`, `update`) with bound parameters.
* **Raw Query Ban:** `sequelize.query()` is prohibited except for complex reporting aggregations, which **must** use named `replacements: { from, to }`—never template literal interpolation.
* **Sort Column Whitelisting:** Query parameter `?sort=` is mapped via an explicit TypeScript `switch`/dictionary to safe column names (`created_at`, `price`), preventing ORDER BY injection.

### 4.3 XSS Protection & Security Headers
* **React Escaping:** All storefront and admin UI text relies on React's default DOM escaping; `dangerouslySetInnerHTML` is strictly forbidden except for sanitized, server-generated JSON-LD scripts (`JSON.stringify(...).replace(/</g, '\\u003c')`).
* **Input Sanitization:** Product review comments, customer notes, and contact form messages are stripped of HTML tags server-side (`sanitize-html` with `allowedTags: []`).
* **HTTP Security Headers (Helmet + Plesk Nginx):**
  * `Strict-Transport-Security: max-age=31536000; includeSubDomains`
  * `X-Content-Type-Options: nosniff`
  * `X-Frame-Options: DENY`
  * `Referrer-Policy: strict-origin-when-cross-origin`
  * `Content-Security-Policy`: Restricts `img-src` to `'self' data: https://ik.imagekit.io`, `connect-src` to `'self' https://api.<domain>`.

### 4.4 CSRF Protection
* State-changing endpoints authenticate via `Authorization: Bearer <accessToken>` headers (which browsers do not attach automatically on cross-site requests).
* For cookie-authenticated `/api/v1/auth/refresh` and `/api/v1/auth/logout`, NestJS enforces `SameSite=Lax`, strict CORS (`origin: process.env.FRONTEND_URL`, `credentials: true`), and validates the `Origin` header matches `FRONTEND_URL`.

### 4.5 Rate Limiting & COD Anti-Abuse Controls
Enforced via `@nestjs/throttler` (configured with `app.set('trust proxy', 1)` so NestJS reads the true client IP from Plesk Nginx's `X-Forwarded-For` header):

| Endpoint Group | Rate Limit | Purpose |
| :--- | :--- | :--- |
| Global API Default | 100 req / 1 min / IP | General DDoS & scraping mitigation |
| `POST /auth/login` | 5 req / 15 min / IP | Brute-force & credential stuffing defense |
| `POST /auth/forgot-password` | 3 req / 15 min / IP | Email bombing prevention |
| `POST /orders` (COD Checkout) | 5 req / 15 min / IP | Fake COD order & inventory-lock flood defense |
| `POST /orders/track` | 15 req / 15 min / IP | Order enumeration defense |
| `POST /contact` | 3 req / 15 min / IP | SMTP spam prevention |

### 4.6 File Upload Security (Backend-Mediated ImageKit.io)
* Multer memory storage caps uploads at **5 MB** per file and **8 files** per request.
* NestJS inspects both file extension and **binary magic bytes** (`file-type` package) to allow only genuine `image/jpeg`, `image/png`, and `image/webp` binaries before forwarding to ImageKit.io.
* `IMAGEKIT_PRIVATE_KEY` exists **only** on the NestJS server—never exposed to browsers or Next.js `NEXT_PUBLIC_*` variables.

---

## 5. Infrastructure, Secrets, Audit Logging & Backups (Plesk VPS — No SSH)

### 5.1 Environment & Secret Management
* Never commit `.env` files to Git (`.gitignore` strictly excludes `.env*`).
* All production secrets (`DB_PASS`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `IMAGEKIT_PRIVATE_KEY`, `SMTP_PASS`, `REVALIDATE_SECRET`) are entered solely in **Plesk → Node.js → Custom Environment Variables**.
* MariaDB user `velora_user` is granted least-privilege permissions strictly on `velora_db.*` from `127.0.0.1` only (remote port `3306` closed to the public internet via Plesk Firewall).

### 5.2 Audit Logging & PII Redaction
* **Admin Audit Trail (`audit_logs`):** Logs `admin_id`, `action`, `entity_type`, `entity_id`, sanitized `payload_json`, `ip_address`, and UTC timestamp for all sensitive mutations (Order status changes, COD cash collection, inventory adjustments, settings edits, phone blacklisting).
* **Pino Log Redaction:** Configure `nestjs-pino` `redact` paths: `['req.headers.authorization', 'req.headers.cookie', '*.password', '*.passwordHash', '*.token']`.

### 5.3 Backup & Recovery Procedures (Plesk Control Panel)
1. **Scheduled Plesk Backups:** Configure **Plesk → Tools & Settings / Backup Manager → Schedule**:
   * **Daily Incremental Backup** (retain 14 days) + **Weekly Full Backup** (retain 4 weeks) of `velora_db` and domain files.
   * **Off-Server Storage:** Configure Plesk Remote Storage Extension (Google Drive, Amazon S3, or FTP) so backups survive a VPS hardware failure.
2. **Pre-Migration Safety Dump:** Before running any `npm run db:migrate` via Plesk Node.js UI, export a manual SQL dump via **Plesk → Databases → Export Dump**.
3. **Recovery Targets:** **RPO ≤ 24 hours**, **RTO ≤ 4 hours**. Perform a quarterly test restore of `velora_db` into a temporary staging database to verify backup integrity.

---

## 6. Bangladesh Regulatory, Privacy & eCommerce Compliance

> **Important Legal Disclaimer:** The following table distinguishes **generally verified Bangladesh regulatory frameworks** applicable to B2C online retail from **legal-review recommendations**. Because Bangladesh digital commerce and data protection regulations evolve, the store owner must have final Terms, Privacy Policy, and business registrations reviewed by a qualified **Bangladesh legal counsel** prior to commercial launch.

### 6.1 Verified Regulatory Context vs. Legal-Review Recommendations

| Compliance Area | Status | Details & Platform Implementation |
| :--- | :---: | :--- |
| **Bangladesh Digital Commerce Operation Guidelines 2021** *(Ministry of Commerce)* | **Verified Framework** *(Requires counsel check for latest amendments)* | Emphasizes clear product descriptions, transparent VAT-inclusive pricing in BDT, upfront display of delivery charges before order placement, clear return/refund timelines, verifiable merchant contact details (address, phone, email), and delivery timelines (e.g., typically 5 days inside same city / 10 days outside for ready stock). **Platform Support:** All enforced via Checkout summary, static policy pages (`/return-policy`, `/terms`, `/contact`), and Admin `store_settings`. |
| **Consumer Rights Protection Act, 2009 (DNCRP)** | **Verified Law** | Prohibits deceptive advertising, selling counterfeit goods misrepresented as authentic, or charging above displayed prices. **Platform Support:** Immutable `order_items` price snapshots, honest product descriptions, and verified-buyer-only reviews. |
| **Digital Business Identification (DBID) & Trade License** | **Operational Requirement** *(Confirm with local counsel/CA)* | Bangladeshi eCommerce businesses operating online are generally required to hold a valid local **Trade License**, **TIN/BIN** (as applicable by turnover), and **DBID** registration displayed on the website footer/About page. **Platform Support:** Configurable footer/About Us fields in `store_settings` to display Trade License / DBID numbers once obtained. |
| **Data Protection & Privacy** *(Cyber Security Act / Proposed Personal Data Protection Ordinance)* | **Recommendation — Legal Review Required** | Bangladesh's personal data protection framework has undergone active legislative updates. As a proactive privacy-by-design standard, VELORA collects only **minimal necessary PII** (Name, BD Phone, Delivery Address, optional Email), publishes a clear `/privacy-policy`, restricts Admin access to a single secured account, and supports manual customer data deletion/anonymization requests. |
| **Cash on Delivery Tax / VAT Accounting** | **Recommendation — Accountant/Legal Review Required** | VAT-inclusive pricing (`BD-08`) is used on the storefront; the store owner should confirm applicable retail VAT rates and Mushak invoice format requirements with a local Chartered Accountant in Bangladesh. **Platform Support:** Printable COD invoice and CSV sales export support accounting reconciliation. |

### 6.2 Customer Data Protection Commitments Built Into MVP
1. **Data Minimization:** Never collect National ID (NID), date of birth, or financial/card details.
2. **Purpose Limitation:** Customer phone numbers and addresses are used strictly for order confirmation, delivery fulfillment, and order tracking.
3. **Retention & Deletion:** Guest carts expire and are purged after 30 days; password reset tokens expire after 30 minutes; Admin can deactivate or anonymize customer PII upon valid request while retaining anonymized financial order totals for accounting compliance.