# DOCUMENT 05: DATABASE DESIGN DOCUMENT

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Document ID:** `VEL-DOC-05`  
**Version:** 1.1 (Updated: Optional Secondary Brand Field)  
**RDBMS:** MariaDB 10.6+ (InnoDB Storage Engine, `utf8mb4_unicode_ci`)  
**ORM:** Sequelize (`sequelize-typescript`, `mysql2`, `sequelize-cli`)  

---

## 1. Database Architecture & Design Decisions

Per **BD-14** and Stage 3 confirmations, the database is a normalized **MariaDB 10.6+ (InnoDB)** schema hosted in Plesk and managed exclusively by NestJS via **Sequelize ORM**.

### Key Modeling Principles
1. **Optional Secondary Brand Metadata:** `brands` is a lightweight optional reference table (`products.brand_id` is **nullable**, `ON DELETE SET NULL`), allowing the Admin to tag a product's brand if desired for internal organization or optional search filtering—without forcing a brand on every product or driving storefront brand pages.
2. **Zero Hardcoded Sizes or Age Groups:** Age groups (`Baby 0–2Y`, `Kids 2–12Y`, `Teens 13–19Y`, `Adults 20+`), clothing sizes (`0-3M`, `6-9M`, `4-5Y`, `M`, `XL`), shoe sizes (`EU 24`, `EU 42`, `UK 8`), and colors are stored in configurable master tables (`age_groups`, `sizes`, `colors`, `product_attributes`).
3. **Variant-Level Stock & Pricing:** Every purchasable item is a row in `product_variants` (Product + Size + Color) with its own `sku`, `price` (BDT), `sale_price`, and `stock_quantity`.
4. **Immutable Order Snapshots:** `order_items` and `order_addresses` copy names, SKUs, sizes, colors, and unit prices at purchase time so subsequent catalog edits never alter historical COD invoices.
5. **InnoDB ACID Transactions & Row Locking:** All stock reservations and restorations use `SELECT ... FOR UPDATE` inside Sequelize managed transactions.
6. **Custom JWT Session Management:** `refresh_tokens` and `password_reset_tokens` support secure token rotation and revocation without Supabase.

---

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has"
    users ||--o{ password_reset_tokens : "requests"
    users ||--o{ addresses : "saves"
    users ||--o| carts : "owns"
    users ||--o{ orders : "places"
    users ||--o{ reviews : "writes"
    users ||--o| wishlists : "owns"
    users ||--o{ audit_logs : "performs"

    categories ||--o{ categories : "parent_of"
    categories ||--o{ products : "categorizes"
    brands |o--o{ products : "optional_brand"
    age_groups ||--o{ products : "segments"

    products ||--o{ product_images : "has"
    products ||--o{ product_variants : "has"
    products ||--o{ product_attributes : "described_by"
    products ||--o{ reviews : "receives"

    sizes ||--o{ product_variants : "sizes"
    colors ||--o{ product_variants : "colors"
    product_variants ||--o{ inventory_movements : "tracks"

    carts ||--o{ cart_items : "contains"
    product_variants ||--o{ cart_items : "referenced_in"

    wishlists ||--o{ wishlist_items : "contains"
    products ||--o{ wishlist_items : "saved_in"

    delivery_zones ||--o{ delivery_zone_districts : "covers"
    delivery_zones ||--o{ orders : "prices"
    coupons ||--o{ orders : "discounts"

    orders ||--o{ order_items : "contains"
    orders ||--|| order_addresses : "ships_to"
    orders ||--o{ order_status_history : "logs"
    orders ||--o{ notifications : "triggers"
    product_variants ||--o{ order_items : "ordered_as"
```

---

## 3. Complete Table Specifications

All tables use `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`. Monetary values use `DECIMAL(10, 2)` in BDT. All timestamps are stored in **UTC**.

### 3.1 Identity, Auth & Access

| Table | Purpose | Key Columns & Constraints | Indexes |
| :--- | :--- | :--- | :--- |
| **`users`** | Stores Registered Customers and the single Store Admin. | `id` (BIGINT PK AI), `full_name` (VARCHAR 120 NOT NULL), `email` (VARCHAR 191 UNIQUE NOT NULL), `phone` (VARCHAR 20 NULL), `password_hash` (VARCHAR 255 NOT NULL), `role` (`ENUM('CUSTOMER','ADMIN')` DEFAULT `'CUSTOMER'`), `is_active` (BOOLEAN DEFAULT TRUE), `last_login_at` (DATETIME NULL), `created_at`, `updated_at` | `UQ_users_email`, `IDX_users_phone`, `IDX_users_role` |
| **`refresh_tokens`** | Tracks hashed JWT refresh tokens for rotation and revocation. | `id` (BIGINT PK AI), `user_id` (BIGINT FK → `users.id` ON DELETE CASCADE), `token_hash` (CHAR 64 UNIQUE NOT NULL), `user_agent` (VARCHAR 255), `ip_address` (VARCHAR 45), `expires_at` (DATETIME NOT NULL), `revoked_at` (DATETIME NULL), `created_at` | `UQ_rt_hash`, `IDX_rt_user_expires` |
| **`password_reset_tokens`** | Single-use SHA-256 hashed tokens for Nodemailer password resets. | `id` (BIGINT PK AI), `user_id` (BIGINT FK → `users.id` ON DELETE CASCADE), `token_hash` (CHAR 64 UNIQUE NOT NULL), `expires_at` (DATETIME NOT NULL), `used_at` (DATETIME NULL), `created_at` | `UQ_prt_hash`, `IDX_prt_user` |
| **`addresses`** | Customer saved Bangladesh delivery addresses. | `id` (BIGINT PK AI), `user_id` (BIGINT FK → `users.id` ON DELETE CASCADE), `label` (VARCHAR 40 e.g. 'Home'), `recipient_name` (VARCHAR 120 NOT NULL), `phone` (VARCHAR 20 NOT NULL), `division` (VARCHAR 60 NOT NULL), `district` (VARCHAR 60 NOT NULL), `area` (VARCHAR 100 NOT NULL), `street_address` (TEXT NOT NULL), `postal_code` (VARCHAR 20 NULL), `is_default` (BOOLEAN DEFAULT FALSE), `created_at`, `updated_at` | `IDX_addresses_user` |
| **`blacklisted_phones`** | Anti-fake-order phone blacklist managed by Admin. | `id` (BIGINT PK AI), `phone` (VARCHAR 20 UNIQUE NOT NULL — normalized `01XXXXXXXXX`), `reason` (VARCHAR 255 NOT NULL), `created_by` (BIGINT FK → `users.id`), `created_at` | `UQ_blacklist_phone` |

### 3.2 Product Catalog & Configurable Taxonomy

| Table | Purpose | Key Columns & Constraints | Indexes |
| :--- | :--- | :--- | :--- |
| **`age_groups`** | Configurable age segments (`Baby`, `Kids`, `Teens`, `Adults`). | `id` (BIGINT PK AI), `name` (VARCHAR 60 UNIQUE NOT NULL), `slug` (VARCHAR 80 UNIQUE NOT NULL), `age_range_label` (VARCHAR 40 e.g. `'0-2 Years'`), `sort_order` (INT DEFAULT 0), `is_active` (BOOLEAN DEFAULT TRUE), `created_at`, `updated_at` | `UQ_age_slug` |
| **`categories`** | Self-referencing categories & subcategories (Clothing, Footwear, Accessories → Shirts, Sneakers, Rompers). | `id` (BIGINT PK AI), `parent_id` (BIGINT NULL FK → `categories.id` ON DELETE RESTRICT), `name` (VARCHAR 100 NOT NULL), `slug` (VARCHAR 120 UNIQUE NOT NULL), `description` (TEXT NULL), `image_url` (VARCHAR 500 NULL), `imagekit_file_id` (VARCHAR 120 NULL), `sort_order` (INT DEFAULT 0), `is_active` (BOOLEAN DEFAULT TRUE), `created_at`, `updated_at` | `UQ_cat_slug`, `IDX_cat_parent_active` |
| **`brands`** | Lightweight optional brand reference table (internal tagging & optional filter only; not highlighted on storefront). | `id` (BIGINT PK AI), `name` (VARCHAR 100 UNIQUE NOT NULL), `slug` (VARCHAR 120 UNIQUE NOT NULL), `is_active` (BOOLEAN DEFAULT TRUE), `created_at`, `updated_at` | `UQ_brand_slug` |
| **`sizes`** | Configurable size master supporting Baby ages, Kids ages, Adult apparel, and Shoe sizes. | `id` (BIGINT PK AI), `name` (VARCHAR 40 NOT NULL e.g. `'0-3M'`, `'4-5Y'`, `'XL'`, `'EU 42'`), `size_group` (`ENUM('BABY_APPAREL','KIDS_APPAREL','ADULT_APPAREL','FOOTWEAR','ACCESSORY','ONE_SIZE')` NOT NULL), `sort_order` (INT DEFAULT 0), `is_active` (BOOLEAN DEFAULT TRUE) | `UQ_size_name_group` (`name`, `size_group`) |
| **`colors`** | Configurable color palette with hex swatches. | `id` (BIGINT PK AI), `name` (VARCHAR 50 UNIQUE NOT NULL), `hex_code` (CHAR 7 NOT NULL e.g. `'#1A1A1A'`), `is_active` (BOOLEAN DEFAULT TRUE) | `UQ_color_name` |
| **`products`** | Core fashion product entity. | `id` (BIGINT PK AI), `brand_id` (BIGINT **NULL** FK → `brands.id` ON DELETE SET NULL), `category_id` (BIGINT NOT NULL FK → `categories.id` ON DELETE RESTRICT), `age_group_id` (BIGINT **NULL** FK → `age_groups.id` ON DELETE RESTRICT; NULL suits any age), `name` (VARCHAR 200 NOT NULL), `slug` (VARCHAR 220 UNIQUE NOT NULL), `gender` (`ENUM('MEN','WOMEN','BOYS','GIRLS','UNISEX')` NOT NULL), `product_type` (`ENUM('CLOTHING','FOOTWEAR','ACCESSORY')` NOT NULL), `short_description` (VARCHAR 500 NULL), `description` (TEXT NOT NULL), `size_guide_json` (JSON NULL), `base_price` (DECIMAL 10,2 NOT NULL), `status` (`ENUM('DRAFT','ACTIVE','ARCHIVED')` DEFAULT `'DRAFT'`), `is_featured` (BOOLEAN DEFAULT FALSE), `average_rating` (DECIMAL 3,2 DEFAULT 0.00), `review_count` (INT DEFAULT 0), `meta_title` (VARCHAR 160 NULL), `meta_description` (VARCHAR 320 NULL), `created_at`, `updated_at`, `deleted_at` (DATETIME NULL — soft delete) | `UQ_prod_slug`, `IDX_prod_status_cat`, `IDX_prod_brand`, `IDX_prod_age_gender`, `FT_prod_search` (`FULLTEXT(name, short_description)`) |
| **`product_attributes`** | Flexible key-value attributes (Material, Fit, Season, Style, Care Instructions). | `id` (BIGINT PK AI), `product_id` (BIGINT NOT NULL FK → `products.id` ON DELETE CASCADE), `attr_key` (VARCHAR 60 NOT NULL e.g. `'Material'`), `attr_value` (VARCHAR 150 NOT NULL e.g. `'100% Organic Cotton'`) | `IDX_pa_product`, `IDX_pa_key_val` |
| **`product_images`** | ImageKit.io hosted images linked to a product (optionally color-specific). | `id` (BIGINT PK AI), `product_id` (BIGINT NOT NULL FK → `products.id` ON DELETE CASCADE), `color_id` (BIGINT NULL FK → `colors.id` ON DELETE SET NULL), `imagekit_file_id` (VARCHAR 120 NOT NULL), `url` (VARCHAR 500 NOT NULL), `alt_text` (VARCHAR 200 NULL), `sort_order` (INT DEFAULT 0), `is_primary` (BOOLEAN DEFAULT FALSE), `created_at` | `IDX_pimg_product_sort` |
| **`product_variants`** | Purchasable SKU combining Product + Size + Color + Stock + Price. | `id` (BIGINT PK AI), `product_id` (BIGINT NOT NULL FK → `products.id` ON DELETE CASCADE), `size_id` (BIGINT NOT NULL FK → `sizes.id` ON DELETE RESTRICT), `color_id` (BIGINT NOT NULL FK → `colors.id` ON DELETE RESTRICT), `sku` (VARCHAR 80 UNIQUE NOT NULL), `price` (DECIMAL 10,2 NOT NULL CHECK `price >= 0`), `sale_price` (DECIMAL 10,2 NULL CHECK `sale_price IS NULL OR sale_price >= 0`), `stock_quantity` (INT NOT NULL DEFAULT 0 CHECK `stock_quantity >= 0`), `low_stock_threshold` (INT NOT NULL DEFAULT 5), `weight_grams` (INT NULL), `is_active` (BOOLEAN DEFAULT TRUE), `created_at`, `updated_at` | `UQ_var_sku`, `UQ_var_combo` (`product_id`, `size_id`, `color_id`), `IDX_var_stock`, `IDX_var_price` |
| **`inventory_movements`** | Append-only audit ledger of every stock change. | `id` (BIGINT PK AI), `variant_id` (BIGINT NOT NULL FK → `product_variants.id` ON DELETE RESTRICT), `order_id` (BIGINT NULL FK → `orders.id` ON DELETE SET NULL), `admin_id` (BIGINT NULL FK → `users.id` ON DELETE SET NULL), `movement_type` (`ENUM('ORDER_RESERVE','ORDER_CANCEL_RESTORE','ORDER_RETURN_RESTORE','ORDER_FAILED_RESTORE','MANUAL_RESTOCK','MANUAL_DAMAGED','MANUAL_CORRECTION')` NOT NULL), `previous_stock` (INT NOT NULL), `change_amount` (INT NOT NULL), `new_stock` (INT NOT NULL), `note` (VARCHAR 255 NULL), `created_at` | `IDX_im_variant_created`, `IDX_im_order` |

### 3.3 Cart, Wishlist & Reviews

| Table | Purpose | Key Columns & Constraints | Indexes |
| :--- | :--- | :--- | :--- |
| **`carts`** | Persistent shopping cart for Guests (`cart_token`) or Customers (`user_id`). | `id` (BIGINT PK AI), `user_id` (BIGINT NULL UNIQUE FK → `users.id` ON DELETE CASCADE), `cart_token` (CHAR 36 NULL UNIQUE), `expires_at` (DATETIME NULL), `created_at`, `updated_at` | `UQ_cart_user`, `UQ_cart_token` |
| **`cart_items`** | Line items inside a shopping cart. | `id` (BIGINT PK AI), `cart_id` (BIGINT NOT NULL FK → `carts.id` ON DELETE CASCADE), `variant_id` (BIGINT NOT NULL FK → `product_variants.id` ON DELETE CASCADE), `quantity` (INT NOT NULL CHECK `quantity >= 1`), `created_at`, `updated_at` | `UQ_ci_cart_variant` (`cart_id`, `variant_id`) |
| **`wishlists`** | Customer wishlist container. | `id` (BIGINT PK AI), `user_id` (BIGINT UNIQUE NOT NULL FK → `users.id` ON DELETE CASCADE), `created_at` | `UQ_wl_user` |
| **`wishlist_items`** | Saved products in a customer's wishlist. | `id` (BIGINT PK AI), `wishlist_id` (BIGINT NOT NULL FK → `wishlists.id` ON DELETE CASCADE), `product_id` (BIGINT NOT NULL FK → `products.id` ON DELETE CASCADE), `created_at` | `UQ_wli_wl_prod` |
| **`reviews`** | Verified-buyer product reviews moderated by Admin. | `id` (BIGINT PK AI), `product_id` (BIGINT NOT NULL FK → `products.id` ON DELETE CASCADE), `user_id` (BIGINT NOT NULL FK → `users.id` ON DELETE CASCADE), `order_id` (BIGINT NOT NULL FK → `orders.id` ON DELETE CASCADE), `rating` (TINYINT NOT NULL CHECK `rating BETWEEN 1 AND 5`), `title` (VARCHAR 120 NULL), `comment` (TEXT NOT NULL), `status` (`ENUM('PENDING','APPROVED','REJECTED')` DEFAULT `'PENDING'`), `moderated_at` (DATETIME NULL), `created_at`, `updated_at` | `UQ_rev_user_prod` (`user_id`, `product_id`), `IDX_rev_prod_status` |

### 3.4 Delivery, Coupons, COD Orders & Operations

| Table | Purpose | Key Columns & Constraints | Indexes |
| :--- | :--- | :--- | :--- |
| **`delivery_zones`** | Configurable Bangladesh delivery zones and flat charges. | `id` (BIGINT PK AI), `name` (VARCHAR 80 UNIQUE NOT NULL e.g. `'Inside Dhaka City'`), `charge_bdt` (DECIMAL 10,2 NOT NULL), `estimated_days` (VARCHAR 40 e.g. `'1-2 Business Days'`), `is_default_outside` (BOOLEAN DEFAULT FALSE), `is_active` (BOOLEAN DEFAULT TRUE), `created_at`, `updated_at` | `UQ_dz_name` |
| **`delivery_zone_districts`** | Maps Bangladesh districts/areas to a `delivery_zone`. | `id` (BIGINT PK AI), `delivery_zone_id` (BIGINT NOT NULL FK → `delivery_zones.id` ON DELETE CASCADE), `division` (VARCHAR 60 NOT NULL), `district` (VARCHAR 60 NOT NULL), `area` (VARCHAR 100 NULL) | `IDX_dzd_district_area` (`district`, `area`) |
| **`coupons`** | Configurable promotional discount codes. | `id` (BIGINT PK AI), `code` (VARCHAR 40 UNIQUE NOT NULL — stored UPPERCASE), `discount_type` (`ENUM('PERCENTAGE','FIXED')` NOT NULL), `discount_value` (DECIMAL 10,2 NOT NULL), `min_order_value` (DECIMAL 10,2 DEFAULT 0.00), `max_discount_cap` (DECIMAL 10,2 NULL), `max_uses` (INT NULL), `used_count` (INT NOT NULL DEFAULT 0), `starts_at` (DATETIME NOT NULL), `expires_at` (DATETIME NOT NULL), `is_active` (BOOLEAN DEFAULT TRUE), `created_at`, `updated_at` | `UQ_coupon_code`, `IDX_coupon_active_dates` |
| **`orders`** | Master COD order record. Strictly `payment_method = 'COD'`. | `id` (BIGINT PK AI), `order_number` (VARCHAR 32 UNIQUE NOT NULL e.g. `'VLR-20261211-0001'`), `idempotency_key` (CHAR 36 UNIQUE NOT NULL), `user_id` (BIGINT NULL FK → `users.id` ON DELETE SET NULL), `guest_email` (VARCHAR 191 NULL), `payment_method` (`ENUM('COD')` NOT NULL DEFAULT `'COD'`), `status` (`ENUM('PENDING','CONFIRMED','PROCESSING','SHIPPED','DELIVERED','CANCELLED','RETURNED','FAILED_DELIVERY')` NOT NULL DEFAULT `'PENDING'`), `subtotal` (DECIMAL 10,2 NOT NULL), `discount_amount` (DECIMAL 10,2 NOT NULL DEFAULT 0.00), `delivery_charge` (DECIMAL 10,2 NOT NULL DEFAULT 0.00), `total_payable` (DECIMAL 10,2 NOT NULL), `coupon_id` (BIGINT NULL FK → `coupons.id` ON DELETE SET NULL), `coupon_code_snapshot` (VARCHAR 40 NULL), `delivery_zone_id` (BIGINT NULL FK → `delivery_zones.id` ON DELETE SET NULL), `customer_note` (VARCHAR 500 NULL), `admin_note` (VARCHAR 500 NULL), `courier_name` (VARCHAR 80 NULL), `tracking_code` (VARCHAR 100 NULL), `stock_restored` (BOOLEAN NOT NULL DEFAULT FALSE), `is_cash_collected` (BOOLEAN NOT NULL DEFAULT FALSE), `cash_collected_amount` (DECIMAL 10,2 NULL), `cash_collected_at` (DATETIME NULL), `created_at`, `updated_at` | `UQ_ord_number`, `UQ_ord_idempotency`, `IDX_ord_status_created`, `IDX_ord_user`, `IDX_ord_cash` |
| **`order_items`** | Immutable line-item snapshots for each ordered variant. | `id` (BIGINT PK AI), `order_id` (BIGINT NOT NULL FK → `orders.id` ON DELETE CASCADE), `product_id` (BIGINT NULL FK → `products.id` ON DELETE SET NULL), `variant_id` (BIGINT NULL FK → `product_variants.id` ON DELETE SET NULL), `product_name_snapshot` (VARCHAR 200 NOT NULL), `brand_name_snapshot` (VARCHAR 100 **NULL**), `sku_snapshot` (VARCHAR 80 NOT NULL), `size_snapshot` (VARCHAR 40 NOT NULL), `color_snapshot` (VARCHAR 50 NOT NULL), `image_url_snapshot` (VARCHAR 500 NULL), `unit_price` (DECIMAL 10,2 NOT NULL), `quantity` (INT NOT NULL CHECK `quantity >= 1`), `line_total` (DECIMAL 10,2 NOT NULL) | `IDX_oi_order`, `IDX_oi_product` |
| **`order_addresses`** | Immutable delivery address snapshot per order (used for public tracking by phone). | `id` (BIGINT PK AI), `order_id` (BIGINT UNIQUE NOT NULL FK → `orders.id` ON DELETE CASCADE), `recipient_name` (VARCHAR 120 NOT NULL), `phone` (VARCHAR 20 NOT NULL — normalized `01XXXXXXXXX`), `division` (VARCHAR 60 NOT NULL), `district` (VARCHAR 60 NOT NULL), `area` (VARCHAR 100 NOT NULL), `street_address` (TEXT NOT NULL), `postal_code` (VARCHAR 20 NULL) | `UQ_oa_order`, `IDX_oa_phone` |
| **`order_status_history`** | Complete timeline of every order status change. | `id` (BIGINT PK AI), `order_id` (BIGINT NOT NULL FK → `orders.id` ON DELETE CASCADE), `from_status` (VARCHAR 30 NULL), `to_status` (VARCHAR 30 NOT NULL), `changed_by` (BIGINT NULL FK → `users.id` ON DELETE SET NULL), `note` (VARCHAR 255 NULL), `created_at` | `IDX_osh_order_created` |
| **`banners`** | Homepage banners uploaded by the Admin. | `id` (BIGINT PK AI), `name` (VARCHAR 160 NOT NULL, alt text), `link` (VARCHAR 500 NOT NULL, a path in this shop), `image_url` (VARCHAR 500 NULL), `imagekit_file_id` (VARCHAR 120 NULL), `mobile_image_url` (VARCHAR 500 NULL), `mobile_imagekit_file_id` (VARCHAR 120 NULL), `sort_order` (INT DEFAULT 0), `is_active` (BOOLEAN DEFAULT TRUE), `created_at`, `updated_at` | `PK (id)` |
| **`store_settings`** | Single-row configurable store identity, COD caps & free delivery threshold. | `id` (TINYINT PK DEFAULT 1), `store_name` (VARCHAR 100 NOT NULL DEFAULT `'VELORA'`), `tagline` (VARCHAR 200 DEFAULT `'Style for Every Generation.'`), `logo_url` (VARCHAR 500 NULL), `order_prefix` (VARCHAR 10 NOT NULL DEFAULT `'VLR'`), `support_email` (VARCHAR 191 NOT NULL), `support_phone` (VARCHAR 20 NOT NULL), `store_address` (TEXT NULL), `max_cod_amount` (DECIMAL 10,2 NOT NULL DEFAULT 25000.00), `max_cod_items` (INT NOT NULL DEFAULT 10), `free_delivery_threshold` (DECIMAL 10,2 NULL DEFAULT 3000.00), `updated_at` | `PK (id)` |
| **`notifications`** | Outbound Nodemailer email delivery log & failure audit. | `id` (BIGINT PK AI), `order_id` (BIGINT NULL FK → `orders.id` ON DELETE SET NULL), `recipient_email` (VARCHAR 191 NOT NULL), `template_type` (VARCHAR 50 NOT NULL), `subject` (VARCHAR 200 NOT NULL), `status` (`ENUM('SENT','FAILED')` NOT NULL), `error_message` (TEXT NULL), `created_at` | `IDX_notif_status_created` |
| **`audit_logs`** | Security & operational audit log of Admin actions. | `id` (BIGINT PK AI), `admin_id` (BIGINT NULL FK → `users.id` ON DELETE SET NULL), `action` (VARCHAR 80 NOT NULL e.g. `'ORDER_STATUS_UPDATE'`), `entity_type` (VARCHAR 50 NOT NULL), `entity_id` (BIGINT NULL), `payload_json` (JSON NULL), `ip_address` (VARCHAR 45 NULL), `created_at` | `IDX_audit_entity`, `IDX_audit_created` |

---

## 4. Production MariaDB (InnoDB) SQL Schema Examples

```sql
-- Optional Secondary Brands Table, Product Variants & COD Orders (MariaDB 10.6+ InnoDB)

CREATE TABLE `brands` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_brands_name` (`name`),
  UNIQUE KEY `uq_brands_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `product_variants` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_id` BIGINT UNSIGNED NOT NULL,
  `size_id` BIGINT UNSIGNED NOT NULL,
  `color_id` BIGINT UNSIGNED NOT NULL,
  `sku` VARCHAR(80) NOT NULL,
  `price` DECIMAL(10, 2) NOT NULL,
  `sale_price` DECIMAL(10, 2) NULL,
  `stock_quantity` INT NOT NULL DEFAULT 0,
  `low_stock_threshold` INT NOT NULL DEFAULT 5,
  `weight_grams` INT UNSIGNED NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_variants_sku` (`sku`),
  UNIQUE KEY `uq_variants_product_size_color` (`product_id`, `size_id`, `color_id`),
  KEY `idx_variants_stock` (`product_id`, `is_active`, `stock_quantity`),
  CONSTRAINT `fk_variants_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_variants_size` FOREIGN KEY (`size_id`) REFERENCES `sizes` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_variants_color` FOREIGN KEY (`color_id`) REFERENCES `colors` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `chk_variants_stock_nonneg` CHECK (`stock_quantity` >= 0),
  CONSTRAINT `chk_variants_price_nonneg` CHECK (`price` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `orders` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_number` VARCHAR(32) NOT NULL,
  `idempotency_key` CHAR(36) NOT NULL,
  `user_id` BIGINT UNSIGNED NULL,
  `guest_email` VARCHAR(191) NULL,
  `payment_method` ENUM('COD') NOT NULL DEFAULT 'COD',
  `status` ENUM('PENDING','CONFIRMED','PROCESSING','SHIPPED','DELIVERED','CANCELLED','RETURNED','FAILED_DELIVERY') NOT NULL DEFAULT 'PENDING',
  `subtotal` DECIMAL(10, 2) NOT NULL,
  `discount_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `delivery_charge` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `total_payable` DECIMAL(10, 2) NOT NULL,
  `coupon_id` BIGINT UNSIGNED NULL,
  `coupon_code_snapshot` VARCHAR(40) NULL,
  `delivery_zone_id` BIGINT UNSIGNED NULL,
  `customer_note` VARCHAR(500) NULL,
  `admin_note` VARCHAR(500) NULL,
  `courier_name` VARCHAR(80) NULL,
  `tracking_code` VARCHAR(100) NULL,
  `stock_restored` TINYINT(1) NOT NULL DEFAULT 0,
  `is_cash_collected` TINYINT(1) NOT NULL DEFAULT 0,
  `cash_collected_amount` DECIMAL(10, 2) NULL,
  `cash_collected_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_orders_number` (`order_number`),
  UNIQUE KEY `uq_orders_idempotency` (`idempotency_key`),
  KEY `idx_orders_status_created` (`status`, `created_at`),
  KEY `idx_orders_user` (`user_id`),
  CONSTRAINT `fk_orders_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_orders_coupon` FOREIGN KEY (`coupon_id`) REFERENCES `coupons` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_orders_zone` FOREIGN KEY (`delivery_zone_id`) REFERENCES `delivery_zones` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## 5. Sample Seed Data (Bangladesh Context)

```sql
-- 1. Default Store Settings (Configurable)
INSERT INTO `store_settings`
(`id`, `store_name`, `tagline`, `order_prefix`, `support_email`, `support_phone`, `max_cod_amount`, `max_cod_items`, `free_delivery_threshold`)
VALUES
(1, 'VELORA', 'Style for Every Generation.', 'VLR', 'support@velorashop.com', '01700000000', 25000.00, 10, 3000.00);

-- 2. Configurable Age Groups
INSERT INTO `age_groups` (`name`, `slug`, `age_range_label`, `sort_order`) VALUES
('Baby', 'baby', '0-2 Years', 1),
('Kids', 'kids', '2-12 Years', 2),
('Teens', 'teens', '13-19 Years', 3),
('Adults', 'adults', '20+ Years', 4);

-- 3. Configurable Sizes (Baby, Kids, Adults, Footwear)
INSERT INTO `sizes` (`name`, `size_group`, `sort_order`) VALUES
('0-3M', 'BABY_APPAREL', 1), ('3-6M', 'BABY_APPAREL', 2), ('6-12M', 'BABY_APPAREL', 3), ('12-24M', 'BABY_APPAREL', 4),
('2-3Y', 'KIDS_APPAREL', 1), ('4-5Y', 'KIDS_APPAREL', 2), ('6-8Y', 'KIDS_APPAREL', 3), ('9-12Y', 'KIDS_APPAREL', 4),
('S', 'ADULT_APPAREL', 1), ('M', 'ADULT_APPAREL', 2), ('L', 'ADULT_APPAREL', 3), ('XL', 'ADULT_APPAREL', 4),
('EU 24', 'FOOTWEAR', 1), ('EU 30', 'FOOTWEAR', 2), ('EU 40', 'FOOTWEAR', 3), ('EU 42', 'FOOTWEAR', 4);

-- 4. Bangladesh Delivery Zones
INSERT INTO `delivery_zones` (`name`, `charge_bdt`, `estimated_days`, `is_default_outside`) VALUES
('Inside Dhaka City', 80.00, '1-2 Business Days', 0),
('Dhaka Suburbs (Savar, Gazipur, Narayanganj, Keraniganj)', 100.00, '2-3 Business Days', 0),
('Outside Dhaka (All Other Districts)', 140.00, '3-5 Business Days', 1);
```

---

## 6. Sequelize Migration Strategy (Plesk No-SSH Compatible)

1. **Strict Migration Discipline:** `sequelize.sync()` is **strictly disabled** in production. Every schema change is authored as a timestamped `sequelize-cli` migration file (`src/database/migrations/202612110001-create-core-tables.js`) with reversible `up()` and `down()` methods.
2. **Plesk Execution Without SSH:** Add explicit scripts in `velora-api/package.json`:
   ```json
   "scripts": {
     "db:migrate": "npx sequelize-cli db:migrate --env production",
     "db:migrate:status": "npx sequelize-cli db:migrate:status --env production",
     "db:seed:init": "npx sequelize-cli db:seed --seed 202612110001-initial-bootstrap.js --env production"
   }
   ```
   The operator runs these directly from **Plesk → Websites & Domains → `api.domain.com` → Node.js → Run Node.js Script**.
3. **Backup-First Rule:** Always trigger an on-demand MariaDB dump via **Plesk → Databases → Export Dump** before running destructive or altering migrations in production.

---

## 7. Data Integrity & Inventory Consistency Rules

1. **Row-Level Locking Pattern in Sequelize:**
   ```typescript
   // Inside OrderService.placeCodOrder()
   return this.sequelize.transaction(async (t) => {
     const sortedVariantIds = [...variantIds].sort((a, b) => a - b);
     const variants = await this.variantModel.findAll({
       where: { id: sortedVariantIds, is_active: true },
       order: [['id', 'ASC']],
       lock: t.LOCK.UPDATE,
       transaction: t,
     });
     // Verify stock >= requested qty for every item, decrement, and write inventory_movements
   });
   ```
2. **CHECK Constraint Safety Net:** MariaDB `CHECK (stock_quantity >= 0)` acts as a database-level last line of defense against negative stock.
3. **Idempotent Restoration Guard:** Before restoring stock on `CANCELLED`, `RETURNED`, or `FAILED_DELIVERY`, the transaction locks the `orders` row (`lock: t.LOCK.UPDATE`), verifies `order.stock_restored === false`, restores each `order_items.quantity` to `product_variants`, logs `inventory_movements`, and sets `order.stock_restored = true`.