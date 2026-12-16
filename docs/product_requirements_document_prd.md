# DOCUMENT 01: PRODUCT REQUIREMENTS DOCUMENT (PRD)

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Positioning:** *"Style for Every Generation."*  
**Document ID:** `VEL-DOC-01`  
**Version:** 1.1 (Updated: Product-First Merchandising — Optional Secondary Brand Attribute)  
**Target Market:** Bangladesh (Initial Launch) — BDT (`৳`), English Only  
**Payment Model:** Cash on Delivery (COD) ONLY  
**Ownership Model:** Single-Owner B2C Online Retail Shop (Non-SaaS)  

---

## 1. Executive Summary

**VELORA** is a modern, mobile-first B2C online fashion retail shop built for a single business owner targeting shoppers across Bangladesh. The shop sells clothing, footwear, and fashion accessories sourced from various brands and suppliers across four generational segments: **Baby (0–2 years)**, **Kids (2–12 years)**, **Teens (13–19 years)**, and **Adults (20+ years)**. The storefront uses a **product-first, category-and-age-led merchandising approach**—brands are never showcased as standalone pages or highlighted above products, and remain strictly an optional secondary product attribute for internal organization or optional filtering.

To maximize conversion in Bangladesh's mobile-first, cash-preferred market while keeping initial operations lean and low-risk, the platform operates exclusively on **Cash on Delivery (COD)**. Customers browse a refined, editorial-style catalog (distinct from cluttered marketplaces), add size/color variants to their cart, and check out as either a **Guest** or **Registered Customer** without any online payment friction.

The platform is engineered on a cost-effective, self-hosted architecture deployed on a **Plesk VPS (Nginx + Node.js Extension, no SSH)** using **Next.js (App Router)**, **NestJS**, **Sequelize ORM**, **MariaDB (InnoDB)**, **Custom JWT Authentication**, **ImageKit.io** (backend-mediated image storage/CDN), and **Nodemailer** (SMTP transactional emails). A single **Admin** manages the entire store—catalog, variants, inventory, COD order confirmation, delivery zones, coupons, and verified customer reviews.

---

## 2. Business Background

Bangladesh's eCommerce fashion sector is heavily polarized between two extremes:
1. **Facebook/Instagram F-Commerce Pages:** High friction, manual inbox ordering, no real-time stock visibility, poor searchability, and frequent order errors.
2. **Cluttered Generalist Marketplaces:** Overwhelming UI, inconsistent product presentation, and poor mobile browsing ergonomics for family fashion shopping.

There is a clear commercial opportunity for a **dedicated, trustworthy, product-focused online fashion shop** where Bangladeshi households can conveniently shop for every family member—from newborn rompers and kids' shoes to teen streetwear and adult formal/casual apparel—in a single COD order, backed by accurate sizing, transparent delivery charges, and reliable order tracking.

---

## 3. Product Vision

> *"To become Bangladesh's most trusted, effortless, mobile-first online fashion destination where families can discover quality clothing, footwear, and accessories for every generation—with zero checkout friction and transparent Cash on Delivery fulfillment."*

---

## 4. Mission and Objectives

### 4.1 Mission
Deliver an international-standard online shopping experience tailored to Bangladesh's mobile-first, COD-driven retail realities while giving the store owner complete, streamlined operational control from a single admin panel.

### 4.2 Core Objectives
1. **Launch a Production-Ready Fashion Storefront:** Support configurable categories, age groups, clothing sizes, shoe sizes, optional brand metadata, and variant-level inventory.
2. **Deliver Frictionless COD Checkout:** Allow both Guest and Registered checkout with automated Bangladesh phone validation, zone-based delivery pricing, and coupon support—strictly COD only.
3. **Eliminate Overselling & Fake-Order Leakage:** Guarantee atomic inventory reservation upon order placement and protect fulfillment margins via configurable COD order caps, duplicate-order throttling, and mandatory Admin confirmation.
4. **Optimize for Mobile & Organic Search (SEO):** Achieve fast mobile load speeds on Bangladeshi 4G networks and strong Google indexing for category and product pages.
5. **Maintain Lean Single-Owner Operations:** Enable one Admin to manage all products, stock adjustments, COD order workflows, cash collection tracking, and customer communications without technical intervention.

---

## 5. Business Goals

| Goal ID | Business Goal | Target Metric (First 6 Months Post-Launch) |
| :--- | :--- | :--- |
| **BG-01** | Drive sustainable COD order volume | 300+ confirmed COD orders/month by Month 6 |
| **BG-02** | Minimize fake-order & RTO (Return-to-Origin) losses | Keep `Failed Delivery + Cancelled after Shipping` rate < 12% |
| **BG-03** | Maximize mobile checkout completion | Achieve ≥ 65% checkout completion rate (Checkout Start → Order Placed) |
| **BG-04** | Encourage multi-item family baskets | Average Order Value (AOV) ≥ ৳2,200 BDT (leveraging Free Delivery threshold) |
| **BG-05** | Build repeat customer base | ≥ 25% of orders from returning customers/phone numbers |
| **BG-06** | Keep infrastructure overhead minimal | Operate comfortably within Plesk VPS + ImageKit Free Tier + SMTP limits |

---

## 6. Target Customers and Personas

### Persona 1: Farhana (The Family Shopper — Primary)
* **Demographics:** Female, 31, Dhaka (Mirpur / Dhanmondi), working mother of two (ages 1 and 7).
* **Device & Habit:** Shops 90% on an Android smartphone (4G/Wi-Fi) late at night.
* **Needs:** Wants to buy outfits and shoes for her baby, her 7-year-old, and herself in one place without messaging 5 different Facebook pages. Needs clear age/size guides and reliable Cash on Delivery.
* **Pain Points:** Out-of-stock surprises after ordering, confusing size charts, hidden delivery fees.

### Persona 2: Rafi (The Style-Conscious Youth / Teen)
* **Demographics:** Male, 18, Chattogram, college student.
* **Device & Habit:** Smartphone-only, discovers products via Google Search or social links.
* **Needs:** Wants to filter sneakers and streetwear by Category, Size (EU/UK), Color, and Price in BDT. Prefers Guest Checkout without mandatory account registration.
* **Pain Points:** Slow websites, low-resolution product photos, inability to track when his parcel will arrive.

### Persona 3: Tanvir (The Practical Adult Buyer)
* **Demographics:** Male, 36, Sylhet, corporate employee.
* **Device & Habit:** Mix of desktop (office) and mobile (home).
* **Needs:** Quick search for formal shirts, polo tees, and leather shoes. Wants an account with saved office/home addresses and order history.
* **Pain Points:** Cluttered marketplace ads, fake reviews, unverified sellers.

### Persona 4: The Store Owner (Single Admin)
* **Demographics:** Business owner managing procurement, photography, order verification calls, packing, and courier handoff.
* **Needs:** A clean, fast, single-login Admin Dashboard to upload products with multiple size/color variants, check incoming `Pending` COD orders, confirm or cancel orders with automatic stock updates, print COD invoices/packing slips, and track cash collected from couriers.

---

## 7. Market Assumptions

1. **Mobile-First Traffic:** 75–85% of customer sessions will occur on mobile devices (360px–430px viewports).
2. **Cash Preference:** Cash on Delivery remains the dominant and trusted payment method for B2C fashion in Bangladesh; 100% of MVP orders are COD.
3. **Phone Number as Primary Identifier:** Every Bangladeshi shopper has an 11-digit mobile number (`013`–`019`), whereas many shoppers may not regularly check email. Order tracking must work via **Order Number + Phone Number**.
4. **Manual Verification Norm:** Calling or messaging the customer to confirm a `Pending` COD order before dispatching is standard operational practice in Bangladesh to filter out fake orders.
5. **VAT-Inclusive Pricing:** Shoppers expect the displayed BDT (`৳`) price to be final (VAT-inclusive), with only the transparent zone-based delivery charge added at checkout.

---

## 8. User Problems and Solutions

| User Problem | VELORA Platform Solution |
| :--- | :--- |
| "I ordered a size M on Facebook, and 2 days later they told me it's out of stock." | Real-time variant-level stock display + atomic MariaDB stock reservation at order placement (`Pending`). |
| "I don't want to create a password just to buy one pair of shoes." | Frictionless **Guest Checkout** with optional one-click post-order account creation. |
| "I don't know if a Baby 6-9M or Shoe EU 42 will fit." | Dedicated **Size Guide modal** on every PDP + configurable attribute system for Baby ages, Kids ages, Adult apparel, and Shoe sizes. |
| "Delivery fees are hidden until the very end." | Clear **Zone-based Delivery Charges** (Inside Dhaka, Suburbs, Outside Dhaka) calculated live in checkout, plus a visible progress indicator toward the Free Delivery threshold. |
| "Fake orders waste my courier budget and mess up my inventory." | Rate limiting, idempotency duplicate-order prevention, configurable COD order cap (max BDT / max items), phone blacklist, manual `Pending` → `Confirmed` workflow, and automatic stock restoration on `Cancelled`/`Returned`/`Failed Delivery`. |

---

## 9. Product Scope

The platform consists of two integrated applications sharing one MariaDB database via a central NestJS REST API:
1. **Customer Storefront (Next.js App Router):** Public SEO-optimized shopping experience, category and age-group discovery, search/filtering, cart, COD checkout, order tracking, and customer account portal.
2. **Admin Dashboard (Next.js App Router — Protected `/admin`):** Single-owner operational suite for catalog, attributes, variants, ImageKit media, inventory, COD order lifecycle, cash collection, delivery zones, coupons, customer directory, review moderation, and sales reports.

---

## 10. MVP Scope

All features marked **P0 (Critical for Launch)** and **P1 (Important Launch Polish)** in Section 12 define the complete MVP deliverable. Features explicitly listed in Section 22 (Out-of-Scope) are excluded from MVP development.

---

## 11. Future Roadmap (Post-MVP — P2)

*Note: Per stakeholder decision, there is no immediate implementation plan for these items; they are documented solely to ensure architectural extensibility.*
* **Phase 2 (Growth & Automation):** SMS OTP verification & SMS order status alerts (local BD gateway), Courier API integrations (e.g., Pathao/Steadfast/RedX after verifying official API docs), Bangla (`bn`) language toggle.
* **Phase 3 (Scale & Expansion):** Multi-role staff permissions (Catalog Manager, Order Manager, Support), partial-item returns & exchanges, multi-warehouse inventory, online payment gateways (SSLCommerz / bKash / Nagad), and international currency/shipping.

---

## 12. Functional Requirements

Priority definitions:
* **P0:** Critical for launch (MVP blocker).
* **P1:** Important for conversion/operations (MVP completion / immediate fast-follow).
* **P2:** Future enhancement (out of current implementation plan).

### 12.1 Storefront & Product Discovery
| PRD ID | Requirement Summary | Priority |
| :--- | :--- | :---: |
| **PRD-FR-001** | **Configurable Store Identity:** Store name (default `VELORA`), logo, tagline, support email, phone, and order prefix (`VLR-`) are loaded from store configuration without hardcoding. | P0 |
| **PRD-FR-002** | **Homepage:** Displays a slider of banners that the Admin uploads (never full screen), top-level category tiles, New Arrivals, On Sale and Featured products, and a product row per category. Age groups are not shown here. | P0 |
| **PRD-FR-003** | **Hierarchical Navigation & Mega Menu:** Desktop mega menu and mobile slide-out drawer organized by the Admin's own top-level categories → subcategories, plus a Sale link. Categories without products are left out. Age Group is a filter, not a menu. | P0 |
| **PRD-FR-004** | **Category & Subcategory Listing Pages:** Dedicated SEO-friendly pages for categories (`/categories/[slug]`) and subcategories with pagination. | P0 |
| **PRD-FR-005** | **Search & Multi-Facet Filtering:** Keyword search (title, category, SKU, optional brand) and combinable filters (Category, Age Group, Gender/Unisex, Size, Color, Price Range in BDT, In-Stock Only, plus optional secondary Brand filter) and sorting (Newest, Price Low–High, Price High–Low). | P0 |
| **PRD-FR-006** | **Product Detail Page (PDP):** Displays ImageKit-optimized photo gallery (with zoom/thumbnails), Product title, VAT-inclusive BDT price & sale price, interactive Color swatches & Size buttons, live variant stock status, Size Guide modal, product attributes (material, fit, season, optional brand in details tab), and description. | P0 |
| **PRD-FR-007** | **Static & Trust Pages:** About Us, Contact Us (with inquiry email via Nodemailer), FAQ, Privacy Policy, Return & Exchange Policy, and Terms & Conditions. | P0 |
| **PRD-FR-008** | **Related Products:** Display related items from the same category/age group on the PDP. | P1 |

### 12.2 Shopping Cart & Wishlist
| PRD ID | Requirement Summary | Priority |
| :--- | :--- | :---: |
| **PRD-FR-009** | **Persistent Shopping Cart:** Add specific product variants (size + color) to cart, increment/decrement quantity, remove items. Supports both Guests (server-synced guest cart token) and Logged-in Customers (merged automatically upon login). | P0 |
| **PRD-FR-010** | **Real-Time Cart Validation:** Validate variant availability, active status, current stock quantity, and live unit prices against MariaDB before checkout; clearly notify the user if stock or price changed. | P0 |
| **PRD-FR-011** | **Customer Wishlist:** Logged-in customers can save/remove favorite products to a wishlist and move items to the shopping cart. | P1 |

### 12.3 COD-Only Checkout & Orders
| PRD ID | Requirement Summary | Priority |
| :--- | :--- | :---: |
| **PRD-FR-012** | **Guest & Registered Checkout:** Allow customers to complete checkout without logging in (providing Name, BD Phone, optional Email, Delivery Address) or using saved addresses when logged in. | P0 |
| **PRD-FR-013** | **Bangladesh Address & Phone Validation:** Enforce valid 11-digit BD mobile numbers (`01[3-9]XXXXXXXX`) and structured delivery address selection (Division, District, Area/Thana, Street/House Details). | P0 |
| **PRD-FR-014** | **Delivery Charge & Free Shipping Calculation:** Automatically compute zone-based flat delivery charge (e.g., Inside Dhaka City, Dhaka Suburbs, Outside Dhaka) based on selected District/Zone, waiving the fee if order subtotal meets the Admin-configured Free Delivery threshold. | P0 |
| **PRD-FR-015** | **Coupon Application:** Customers can apply a valid coupon code at checkout (Percentage or Fixed BDT discount) validated against expiry date, minimum order value, active status, and usage limits. | P0 |
| **PRD-FR-016** | **COD-Only Enforcement & Order Caps:** Display Cash on Delivery as the sole payment method (never show online payment options). Enforce Admin-configurable COD order caps (default max ৳25,000 BDT and max 10 items per order) and block blacklisted phone numbers. | P0 |
| **PRD-FR-017** | **Atomic Order Placement & Duplicate Prevention:** Submit order with an idempotency key; within an atomic MariaDB transaction, lock variant rows, verify stock, deduct/reserve stock immediately, generate a unique Order Number (e.g., `VLR-YYYYMMDD-XXXX`), create order snapshot + status history (`Pending`), and trigger Nodemailer confirmation email (if email provided) + Admin new-order email alert. | P0 |
| **PRD-FR-018** | **Order Confirmation & Optional Guest Account Creation:** Display full order summary and Order Number; offer guest buyers a one-click password prompt to convert their checkout details into a registered customer account. | P0 |
| **PRD-FR-019** | **Public Order Tracking:** Any customer (guest or registered) can look up real-time order status timeline by entering their **Order Number + Phone Number**. | P0 |

### 12.4 Customer Account & Verified Reviews
| PRD ID | Requirement Summary | Priority |
| :--- | :--- | :---: |
| **PRD-FR-020** | **Custom JWT Authentication:** Registration, Login, Logout, automatic Refresh Token rotation (`HttpOnly` cookie), and Forgot/Reset Password via Nodemailer time-limited token link. | P0 |
| **PRD-FR-021** | **Customer Dashboard:** Edit profile (name, phone, password), manage multiple saved delivery addresses (with default flag), view order history/details, and self-cancel an order *only* while its status is `Pending`. | P0 |
| **PRD-FR-022** | **Verified Buyer Product Reviews:** Logged-in customers who have a `Delivered` order containing a product may submit a 1–5 star rating and review. Reviews remain `Pending` until approved by the Admin. | P1 |

### 12.5 Admin Dashboard (Single Admin — Full Control)
| PRD ID | Requirement Summary | Priority |
| :--- | :--- | :---: |
| **PRD-FR-023** | **Admin Authentication & KPI Overview:** Protected `/admin` login (JWT + `ADMIN` role). Dashboard displays Today's Orders, Pending Confirmations count, COD Revenue Collected vs. Pending Cash, Total Products, and Low-Stock Variant Alerts. | P0 |
| **PRD-FR-024** | **Catalog & Attribute Management:** Full CRUD for Categories, Subcategories, optional Brand references, and Configurable Attributes (Age Groups, Clothing Sizes, Shoe Sizes, Colors, Materials, Fits, Seasons) without hardcoding values. | P0 |
| **PRD-FR-025** | **Product, Variant & ImageKit Media Management:** Create/edit products with optional brand field and multiple variants (SKU, size, color, price, sale price, stock, weight). Upload, reorder, set primary, and delete product images via backend-mediated **ImageKit.io** integration. | P0 |
| **PRD-FR-026** | **Inventory Management & Audit Trail:** Adjust variant stock manually with mandatory reason (e.g., Restock, Damage, Audit Correction); view full `inventory_movements` ledger for every stock change (automated and manual). | P0 |
| **PRD-FR-027** | **COD Order Lifecycle & Cash Collection:** View/filter orders; transition statuses (`Pending` → `Confirmed` → `Processing` → `Shipped` → `Delivered`, or `Cancelled` / `Returned` / `Failed Delivery`); auto-restore stock when transitioning to `Cancelled`, `Returned`, or `Failed Delivery`; enter optional manual courier name & tracking ID; record COD cash collection (`is_cash_collected`, amount, collected date); print COD Invoice/Packing Slip; trigger Nodemailer status emails. | P0 |
| **PRD-FR-028** | **Delivery Zones, Coupons & Store Settings:** Configure Delivery Zones & flat charges, Free Delivery threshold, COD max order cap (BDT & items), Coupon CRUD, and Store Branding/Contact settings. | P0 |
| **PRD-FR-029** | **Customer Management & Phone Blacklist:** View registered customers and guest phone order histories; flag/block abusive phone numbers from placing future COD orders. | P1 |
| **PRD-FR-030** | **Review Moderation:** Approve, reject, or delete customer-submitted product reviews. | P1 |
| **PRD-FR-031** | **Sales & COD Reconciliation Reports:** Filterable date-range reports for Total Orders, Delivered vs. Cancelled/Returned rates, COD Cash Collected vs. Uncollected, Top Products/Categories, and CSV export. | P1 |

---

## 13. Non-Functional Requirements

| Category | Requirement Summary | Target |
| :--- | :--- | :--- |
| **Performance** | Mobile-first speed on 4G connections via Next.js SSR/ISR + ImageKit WebP/AVIF. | LCP ≤ 2.5s, CLS ≤ 0.1, INP ≤ 200ms; API p95 < 300ms |
| **Security** | Custom JWT (`HttpOnly` refresh cookies), bcrypt/argon2 password hashing, strict DTO validation, parameterized Sequelize queries, rate limiting, helmet/CORS. | Zero critical/high OWASP Top 10 vulnerabilities |
| **Data Integrity** | ACID transactions with row-level locking (`InnoDB`) for all stock deductions/restorations. | 0% overselling under concurrent checkout requests |
| **Availability** | Hosted on Plesk VPS (Nginx + Node.js Extension). | ≥ 99.5% monthly uptime |
| **SEO** | Dynamic metadata, canonical URLs, Open Graph, JSON-LD `Product` schema, auto-generated `sitemap.xml` & `robots.txt`. | 100% indexability on public catalog pages |
| **Accessibility** | Semantic HTML, keyboard navigation, ARIA labels, color contrast. | WCAG 2.1 Level AA compliance |
| **Maintainability** | Modular NestJS domain architecture, strict TypeScript, Sequelize migrations, TDD test suite. | ≥ 80% unit/integration coverage on critical business logic |

---

## 14. Business Rules

* **BR-01 (COD Exclusive):** No online payment gateway, card form, or MFS (bKash/Nagad/Rocket) UI or API shall exist anywhere in the codebase. Every order is strictly `payment_method = 'COD'`.
* **BR-02 (VAT-Inclusive Pricing):** All displayed prices are in BDT (`৳`) and inclusive of VAT. Order total formula:
  $$\text{Total Payable} = \max(0, \text{Subtotal} - \text{Coupon Discount}) + \text{Delivery Charge}$$
* **BR-03 (Immediate Stock Reservation):** Stock is decremented atomically when an order is created in `Pending` status.
* **BR-04 (Automatic Stock Restoration):** Transitioning an order into `Cancelled`, `Returned`, or `Failed Delivery` automatically restores the exact ordered quantities back to each variant's inventory *once* (guarded against double-restoration).
* **BR-05 (Valid Status Transitions):** Orders follow a strict state machine. Terminal states (`Cancelled`, `Returned`, `Failed Delivery`) cannot be transitioned back to active fulfillment states. `Delivered` can only transition to `Returned`.
* **BR-06 (Customer Self-Cancellation):** Customers may cancel their own order *only* while status is `Pending`. Once `Confirmed`, cancellation requires contacting the Admin.
* **BR-07 (COD Order Cap):** Orders exceeding the configured max BDT total (default ৳25,000) or max total item count (default 10 units) are rejected at checkout with a clear instructional message.
* **BR-08 (Free Delivery Evaluation):** Free delivery threshold is evaluated against the **net merchandise subtotal** (after coupon discount, before delivery fee).
* **BR-09 (Immutable Order Snapshots):** Order items store snapshot copies of product title, optional brand name, variant SKU, size, color, and unit price at the time of purchase so later catalog edits never corrupt historical invoices.
* **BR-10 (Verified Reviews Only):** Only authenticated customers with at least one `Delivered` order containing Product $X$ may submit one review for Product $X$; it becomes publicly visible only after Admin approval.

---

## 15. User Roles and Permissions

Per **BD-12**, the platform uses a clean, lean 3-tier access model (single Admin manages everything):

| Role | Description | Key Permissions |
| :--- | :--- | :--- |
| **`GUEST`** | Unauthenticated visitor | Browse catalog/categories/search, manage guest cart, place COD order, track order via Order # + Phone, submit contact form, register/login. |
| **`CUSTOMER`** | Authenticated shopper (`role = 'CUSTOMER'`) | All Guest permissions + manage profile & saved addresses, view order history, cancel own `Pending` orders, manage wishlist, submit verified product reviews. |
| **`ADMIN`** | Single store owner (`role = 'ADMIN'`) | Full unrestricted access to `/admin` dashboard: CRUD catalog/variants/images, manage inventory, manage/confirm/update all COD orders & cash collection, configure delivery zones/coupons/store settings, manage customers/blacklist, moderate reviews, export reports. |

---

## 16. Customer Journey

1. **Discovery:** Customer lands on Homepage or a Category page via Google Search or social link → browses by Age Group (e.g., Kids 2–12) or Category → filters by Size, Color, and Price.
2. **Evaluation:** Opens PDP → inspects high-res ImageKit photos → checks Size Guide → selects Color & Size → sees live "In Stock" badge and BDT price.
3. **Cart & Review:** Adds items for multiple family members → opens Cart Drawer/Page → adjusts quantities → sees progress toward Free Delivery.
4. **COD Checkout:** Proceeds to Checkout (Guest or Logged-in) → enters Name, BD Phone (`017...`), District/Area, Street Address → applies optional Coupon → sees exact Delivery Fee & Total Payable in Cash → confirms **Cash on Delivery** → clicks "Place COD Order".
5. **Confirmation & Tracking:** Receives unique Order Number (`VLR-...`) and optional email confirmation → tracks status (`Pending` → `Confirmed` → `Processing` → `Shipped`) on `/track-order`.
6. **Fulfillment & Cash Payment:** Receives parcel at doorstep → pays exact cash to courier → Admin marks `Delivered` & `Cash Collected` → Registered customer can leave a Verified Review.

---

## 17. User Stories

* **US-01 (Discovery):** As a parent, I want to filter products by Age Group (`Kids 2–12`), Category (`Footwear`), and Shoe Size so I can quickly find shoes that fit my child.
* **US-02 (Variant Selection):** As a shopper, I want to see which Size/Color combinations are in stock before adding to my cart so I don't waste time on unavailable items.
* **US-03 (Guest COD Checkout):** As a mobile shopper, I want to place a Cash on Delivery order using just my name, Bangladesh phone number, and address without being forced to create an account.
* **US-04 (Coupon & Delivery Clarity):** As a buyer, I want to enter a promo code and see my exact delivery fee for my district before placing my order so there are no surprises when the courier arrives.
* **US-05 (Order Tracking):** As a guest customer, I want to track my order using my Order Number and Phone Number so I know when it has been confirmed and shipped.
* **US-06 (Admin Catalog):** As the store owner, I want to add a product with multiple color/size variants and upload photos that automatically optimize via ImageKit so my store looks premium and loads fast.
* **US-07 (Admin COD Workflow):** As the store owner, I want to review `Pending` COD orders, confirm them after verifying with the customer, print a COD packing slip, and have stock automatically restored if an order is cancelled or returned.
* **US-08 (Admin Anti-Fraud):** As the store owner, I want to set a maximum COD order cap and blacklist repeat fake-order phone numbers so I protect my business from delivery losses.

---

## 18. Acceptance Criteria (High-Level MVP Release Gates)

1. A Guest and a Registered Customer can each complete an end-to-end COD order across multiple products/variants, receiving a unique Order Number and Nodemailer email confirmation.
2. Concurrent checkout requests for the last 1 unit of a variant result in exactly 1 successful order and 1 graceful "Insufficient Stock" error (0 negative stock).
3. Zero non-COD payment methods appear anywhere in the frontend UI or backend API.
4. Admin can create a multi-variant product with ImageKit images, confirm a `Pending` order, mark it `Shipped` and `Delivered` with cash collected, and verify stock restoration upon `Cancelled`/`Returned`/`Failed Delivery`.
5. Public catalog pages (Homepage, Category, PDP) render valid SSR/ISR HTML with SEO metadata, canonical URLs, and JSON-LD `Product` schema.
6. Both Next.js and NestJS deploy cleanly on the Plesk VPS (Nginx + Node.js Extension, no SSH) connected to Plesk MariaDB.

---

## 19. Product Success Metrics and KPIs

* **Conversion Rate:** Sessions → Placed COD Orders (Target: ≥ 2.5%).
* **Order Confirmation Rate:** `Confirmed` / `Pending` orders (Target: ≥ 85%).
* **Delivery Success Rate:** `Delivered` / `Shipped` orders (Target: ≥ 88%).
* **Cart Abandonment Rate:** Cart Created → Order Placed (Target: < 65%).
* **Mobile Core Web Vitals Pass Rate:** ≥ 90% of mobile URLs passing LCP, CLS, INP.
* **COD Cash Reconciliation Accuracy:** 100% match between `Delivered` orders and `cash_collected` records.

---

## 20. Risks and Dependencies

| Risk / Dependency | Severity | Mitigation |
| :--- | :---: | :--- |
| **No SSH Access on Plesk VPS** | High | Design deployment scripts to run cleanly via Plesk Node.js Extension UI (`Run script` for Sequelize migrations & Next.js build) and Plesk Git/File Manager. |
| **Fake / Spam COD Orders** | High | Rate limiting, idempotency keys, configurable COD cap, phone blacklist, and mandatory Admin Confirmation gate. |
| **SMTP Deliverability (Spam Folder)** | Medium | Require properly configured SPF/DKIM/DMARC on the provided SMTP domain; log Nodemailer failures without blocking order creation. |
| **ImageKit.io Free Tier Limits (20 GB/mo)** | Medium | Enforce 5 MB max upload, serve transformed WebP/AVIF URLs (`f-auto,q-auto`), and abstract `MediaService` for future upgrade. |
| **Manual Courier Tracking** | Low | Provide optional `courier_name` and `tracking_code` fields on orders so Admin can paste courier details without needing API integrations. |

---

## 21. Assumptions and Constraints

* **Single Owner / Non-SaaS:** Built exclusively for one business owner; no multi-tenant isolation or subscription billing logic.
* **Technology Constraints:** Strictly Next.js (App Router), NestJS, **Sequelize ORM**, **MariaDB (InnoDB)**, **Custom JWT Auth**, **ImageKit.io (Free)** via backend-mediated uploads, **Nodemailer (SMTP)**, deployed on **Plesk VPS (Nginx, no SSH)**.
* **Language & Currency:** English only and BDT (`৳`) only for MVP.
* **Single Warehouse:** All variant inventory is tracked as a single central stock pool.

---

## 22. Out-of-Scope Features (Strictly Excluded from Current Plan)

* Online payment gateways (SSLCommerz, Stripe, Visa/Mastercard) and Mobile Financial Services (bKash, Nagad, Rocket).
* Dedicated Brand showcase pages (`/brands`, `/brands/[slug]`) or featured brand carousels.
* Automated local courier API integrations (Pathao, Steadfast, RedX, Paperfly).
* SMS OTP verification and automated SMS/WhatsApp notifications.
* Multi-vendor seller portals or SaaS multi-tenancy.
* Multi-role Admin staff accounts (RBAC beyond single `ADMIN` + `CUSTOMER`).
* Multi-warehouse inventory or split shipments.
* Partial-item returns / automated exchange portals.
* Bangla (`bn`) language localization and international multi-currency shipping.
* Native iOS / Android mobile apps.