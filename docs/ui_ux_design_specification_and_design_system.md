# DOCUMENT 07: UI/UX DESIGN SPECIFICATION & DESIGN SYSTEM

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Positioning:** *"Style for Every Generation."*  
**Document ID:** `VEL-DOC-07`  
**Version:** 1.1 (Updated: Product-First Merchandising — No Brand Pages or Brand Highlights)  
**Design Direction:** Premium · Modern · Minimalist · Editorial · Family-Friendly · Mobile-First (Bangladesh)  
**Payment Constraint:** Cash on Delivery (COD) ONLY — Zero Online Payment UI Elements  

---

## 1. Visual Identity & Anti-Marketplace Brand Direction

VELORA is a **curated online fashion retail shop** (inspired by the editorial clarity of COS, Zara, and Massimo Dutti) tailored for Bangladeshi families. To strictly differentiate VELORA from cluttered local marketplaces:

1. **Restrained Editorial Palette:** Warm Ivory canvas (`#FAF8F5`) paired with deep Charcoal Black (`#1A1A1A`) typography and subtle Muted Gold (`#C5A47E`) accents. Never use neon banners, flashing countdown timers, or crowded discount stickers.
2. **Product-First Merchandising:** Product cards focus cleanly on the **Product Photograph, Product Title, BDT Price, and Color Swatches**—never cluttering cards with brand labels or marketplace badges. Brand remains strictly an optional secondary attribute inside Product Details/Admin.
3. **Photography & Aspect Ratios:** All apparel and footwear imagery uses a uniform **`3:4` portrait aspect ratio** with soft neutral studio backgrounds (`#F3F0EB`), delivered via ImageKit.io (`f-auto,q-auto`).
4. **Mobile-First Ergonomics (Bangladesh 80%+ Mobile Traffic):** Thumb-zone sticky bottom action bars on PDP and Checkout, bottom-sheet filter/size drawers, large `≥ 44px` tap targets, and ultra-clean single-column COD checkout.

---

## 2. Information Architecture & Sitemap

```mermaid
flowchart TB
    Home["Homepage (/)"]

    subgraph Discovery["Product & Age Discovery"]
        AgeNav["Shop by Age\nBaby (0-2) | Kids (2-12)\nTeens (13-19) | Adults (20+)"]
        Cat["Category Listing\n(/categories/[slug])"]
        Search["Search & Filters\n(/search?q=...)"]
        PDP["Product Detail Page\n(/products/[slug])"]
    end

    subgraph Conversion["Cart & COD Checkout"]
        Cart["Cart Drawer / Cart Page (/cart)"]
        Checkout["COD Checkout (/checkout)"]
        Confirm["Order Confirmation\n(/order-confirmation/[orderNo])"]
        Track["Public Order Tracking\n(/track-order)"]
    end

    subgraph Account["Customer Portal (/account)"]
        Auth["Login / Register\nForgot & Reset Password"]
        Dash["Account Dashboard (/account)"]
        Orders["Order History & Detail"]
        Addr["Saved BD Addresses"]
        Wish["Wishlist (/account/wishlist)"]
    end

    subgraph Trust["Static & Policy Pages"]
        About["About Us (/about)"]
        Contact["Contact Us (/contact)"]
        FAQ["FAQ (/faq)"]
        Policies["Privacy | Return & Exchange | Terms"]
    end

    subgraph Admin["Single-Admin Dashboard (/admin)"]
        ALogin["Admin Login (/admin/login)"]
        AOver["Overview KPIs (/admin)"]
        ACat["Products | Variants | Categories\nAttributes | Inventory"]
        AOrd["COD Orders | Order Details\nPrintable COD Invoice"]
        AOps["Customers & Blacklist | Delivery Zones\nCoupons | Reviews | Reports | Settings"]
    end

    Home --> Discovery
    Home --> Conversion
    Home --> Account
    Home --> Trust
    Discovery --> PDP --> Cart --> Checkout --> Confirm --> Track
    ALogin --> AOver --> ACat & AOrd & AOps
```

---

## 3. Core User Flows

### 3.1 Mobile Guest COD Purchase Flow

```mermaid
flowchart LR
    A["Land on Home / Category"] --> B["Tap Filter Sheet\n(Age / Category / Size / BDT Price)"]
    B --> C["Open PDP"]
    C --> D["Select Color Swatch\n& Size Pill"]
    D --> E{"Check Size Guide?"}
    E -- Yes --> F["View Size Guide Modal"] --> G["Tap Sticky 'Add to Bag'"]
    E -- No --> G
    G --> H["Slide-Over Cart Drawer\n(Free Delivery Progress Bar)"]
    H --> I["Tap 'Proceed to COD Checkout'"]
    I --> J["Enter Name, BD Phone,\nDivision/District/Area & Street"]
    J --> K["Optional Coupon Apply\n& Review Cash Total"]
    K --> L["Tap 'Place COD Order'"]
    L --> M["Order Confirmed (VLR-...)\n+ Optional Create Account"]
```

### 3.2 Admin COD Fulfillment Flow

```mermaid
flowchart LR
    A["Admin Login (/admin/login)"] --> B["Dashboard: 'X Pending Orders'"]
    B --> C["Open Order Queue\n(Filter: PENDING)"]
    C --> D["Open Order Detail\n& Verify Phone/Address"]
    D --> E{"Valid Order?"}
    E -- No --> F["Mark CANCELLED\n(Auto-Restores Stock)"]
    E -- Yes --> G["Mark CONFIRMED"]
    G --> H["Print COD Packing Slip\n& Mark PROCESSING"]
    H --> I["Enter Courier & Tracking\nMark SHIPPED"]
    I --> J{"Delivered?"}
    J -- Yes --> K["Mark DELIVERED\n& Record Cash Collected"]
    J -- No --> L["Mark FAILED_DELIVERY\n(Auto-Restores Stock)"]
```

---

## 4. Product Catalog & Configurable Age Segmentation Taxonomy

To satisfy **Section 9** without hardcoding age groups or sizes in application logic, the UI dynamically renders taxonomy and attribute controls from MariaDB master tables (`age_groups`, `categories`, `sizes`, `colors`, `product_attributes`, and optional `brands`):

| Primary Age Segment | Configurable Sub-Verticals | Dynamic Size Groups Rendered | Supported Configurable Attributes |
| :--- | :--- | :--- | :--- |
| **Baby (0–2 Years)** | Clothing (Rompers, Sets, Pajamas), Footwear (Soft-Sole Booties), Accessories (Bibs, Caps) | `BABY_APPAREL` (`0-3M`, `3-6M`, `6-12M`, `12-18M`, `18-24M`), `FOOTWEAR` (`EU 16–22`) | Gender/Unisex, Age Group, Size, Color, Material (e.g., 100% Organic Cotton), Season, Optional Brand, SKU, Weight, Price, Sale Price, Stock |
| **Kids (2–12 Years)** | Clothing (Tees, Dresses, Denim, Panjabi/Ethnic), Footwear (Sneakers, Sandals, School Shoes), Accessories (Backpacks, Caps) | `KIDS_APPAREL` (`2-3Y`, `4-5Y`, `6-7Y`, `8-9Y`, `10-12Y`), `FOOTWEAR` (`EU 23–35`) | Gender (`BOYS`/`GIRLS`/`UNISEX`), Age Group, Size, Color, Material, Fit, Season, Style, Optional Brand, SKU, Price, Stock |
| **Teens (13–19 Years)** | Clothing (Oversized Tees, Hoodies, Jeans, Tops), Footwear (Sneakers, Loafers), Accessories (Bags, Watches, Caps) | `ADULT_APPAREL` (`XS`, `S`, `M`, `L`, `XL`), `FOOTWEAR` (`EU 36–43`) | Gender, Age Group, Size, Color, Material, Fit (Oversized/Slim/Regular), Season, Style (Streetwear/Casual), Optional Brand, SKU, Price, Stock |
| **Adults (20+ Years)** | Men's & Women's Clothing (Shirts, Dresses, Kurtis, Trousers, Outerwear), Footwear (Formal, Heels, Sneakers), Accessories (Belts, Wallets, Scarves, Bags) | `ADULT_APPAREL` (`XS`–`XXL`, Waist `28–40`), `FOOTWEAR` (`EU 36–46` / `UK 4–12`), `ONE_SIZE` | Gender (`MEN`/`WOMEN`/`UNISEX`), Age Group, Size, Color, Material, Fit, Season, Style, Optional Brand, SKU, Weight, Price, Sale Price, Stock |

---

## 5. Design System & Figma-Ready Tokens

### 5.1 Color Tokens

| Token Name | Hex Value | Tailwind Class | Usage | Contrast vs. Ivory |
| :--- | :--- | :--- | :--- | :---: |
| `bg-canvas` | `#FAF8F5` | `bg-[#FAF8F5]` | Primary page background (Warm Ivory) | — |
| `bg-surface` | `#FFFFFF` | `bg-white` | Cards, modals, drawers, inputs, admin panels | — |
| `bg-subtle` | `#F3F0EB` | `bg-[#F3F0EB]` | Product image frames, secondary sections, table headers | — |
| `border-subtle` | `#E5E0D8` | `border-[#E5E0D8]` | Hairline dividers, card borders, input strokes | — |
| `text-primary` | `#1A1A1A` | `text-[#1A1A1A]` | Headings, primary copy, primary CTA fill (Charcoal Black) | **16.4:1 (AAA)** |
| `text-secondary` | `#5C5852` | `text-[#5C5852]` | Metadata, helper copy, breadcrumbs | **6.7:1 (AA+)** |
| `text-muted` | `#8A847C` | `text-[#8A847C]` | Placeholders, disabled text, icons (strikethrough prices use `text-secondary`) | 3.5:1 (Large/UI) |
| `accent-gold` | `#C5A47E` | `text-[#C5A47E]` | Subtle editorial accents, active borders, star ratings (never small body text on ivory) | — |
| `accent-gold-dark` | `#9A7B56` | `outline-[#9A7B56]` | Focus rings and borders (never small text) | 3.7:1 (Large/UI) |
| `accent-gold-text` | `#80653F` | `text-[#80653F]` | Accessible gold text/links and link hover | **5.1:1 (AA)** |
| `status-success` | `#2E6B4E` | `text-[#2E6B4E]` | In-stock dot, Delivered badge, COD confirmed toast | **6.0:1 (AA)** |
| `status-warning` | `#B4690E` | `bg-[#B4690E]` | Warning dots and tints (never small text) | 4.0:1 (Large/UI) |
| `status-warning-text` | `#8F5309` | `text-[#8F5309]` | "Only 2 left" low stock, Pending order badge | **5.8:1 (AA)** |
| `status-danger` | `#B3261E` | `text-[#B3261E]` | Out of stock, Sale price highlight, Validation error, Cancelled | **6.2:1 (AA)** |

### 5.2 Typography Scale

* **Editorial Display / Headings:** `Cormorant Garamond` (weights `500`, `600`) — loaded via `next/font/google`.
* **UI / Body / Numerals:** `Inter` (weights `400`, `500`, `600`) with `tabular-nums` for all BDT (`৳`) prices and order totals.
* **Taka sign:** Inter has no `৳`, so `Anek Bangla` draws it.

| Token | Font Family | Mobile Size / Line Height | Desktop Size / Line Height | Tracking | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `display-xl` | Cormorant Garamond | `44px / 1.05` | `72px / 1.0` | `-0.02em` | Homepage Hero headline |
| `heading-lg` | Cormorant Garamond | `32px / 1.15` | `44px / 1.1` | `-0.01em` | Section titles, Category titles |
| `heading-md` | Cormorant Garamond | `26px / 1.2` | `34px / 1.15` | `0` | PDP Product Title, Modal titles |
| `heading-sm` | Inter SemiBold | `16px / 1.4` | `18px / 1.4` | `0` | Subheadings, Checkout step titles, Admin card headers |
| `body-base` | Inter Regular | `14px / 1.6` | `15px / 1.6` | `0` | Descriptions, form values, policy copy |
| `body-sm` | Inter Regular | `13px / 1.5` | `13px / 1.5` | `0` | Product card title, helper text, table rows |
| `label-micro` | Inter SemiBold (UPPERCASE) | `12px / 1.2` | `12px / 1.2` | `+0.10em` | Nav links, badges, form labels |
| `price-lg` | Inter SemiBold (`tabular-nums`) | `20px / 1.2` | `24px / 1.2` | `0` | PDP price (`৳3,450`) |
| `price-sm` | Inter SemiBold (`tabular-nums`) | `15px / 1.2` | `15px / 1.2` | `0` | Product card price |

### 5.3 Spacing, Radii & Grid System

* **Base Unit:** `4px` (`0.25rem`). Standard scale: `4, 8, 12, 16, 20, 24, 32, 48, 64, 96px`.
* **Border Radius:** Minimalist crisp corners — Buttons/Inputs: `2px` (`rounded-sm`); Cards/Modals: `4px` (`rounded`); Color swatches/Badges: `9999px` (`rounded-full`).
* **Responsive Breakpoints & Grid:**

| Breakpoint | Viewport Width | Columns | Gutter | Side Margin | Product Grid Density |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Mobile (Default)** | `360px – 767px` | 4 cols | `12px` | `16px` | **2 columns** (`gap-3`) |
| **Tablet (`md`)** | `768px – 1023px` | 8 cols | `16px` | `24px` | **3 columns** (`gap-4`) |
| **Desktop (`lg` / `xl`)** | `1024px – 1440px+` (Max container `1360px`) | 12 cols | `24px` | `40px` | **4 columns** (`gap-6`) |

---

## 6. Component Library Specifications

### 6.1 Buttons
* **Primary (`btn-primary`):** Fill `#1A1A1A`, Text `#FAF8F5`, Height `48px` (mobile) / `44px` (desktop), `label-micro` uppercase (`tracking-[0.12em]`), Hover `#333333`. Used for "Add to Bag", "Place COD Order".
* **Secondary (`btn-secondary`):** Fill transparent, `1px solid #1A1A1A`, Text `#1A1A1A`, Hover fill `#1A1A1A` + text `#FAF8F5`.
* **Ghost / Text Link (`btn-ghost`):** Underline offset `4px`, Hover `#80653F`.
* **Destructive (`btn-danger`):** Fill `#B3261E`, Text `#FFFFFF` (Admin Delete / Cancel Order confirmation).
* **States:** Default, Hover, Focus (`2px solid #9A7B56` offset `2px`), Disabled (`opacity-40 cursor-not-allowed`), Loading (inline spinner + `"Processing..."`, width preserved).

### 6.2 Input Fields & Selectors
* Height `44px` (`48px` on mobile checkout for thumb comfort), white fill `#FFFFFF`, `1px solid #E5E0D8`, Focus border `#1A1A1A`.
* Always use **visible top labels** (never placeholder-only forms) and inline error text in `#B3261E` directly beneath the input with `aria-invalid="true"`.
* **BD Phone Input:** Prefix badge `+88` (non-editable visual cue) + numeric keyboard (`inputMode="tel"`), auto-accepting `01XXXXXXXXX`.

### 6.3 Product Card (`<ProductCard />`)
* `3:4` aspect ratio ImageKit frame (`bg-[#F3F0EB]`), subtle hover crossfade to 2nd image on desktop.
* Top-left micro badge (max 1 badge at a time): `SALE -15%` (`#1A1A1A` fill) or `SOLD OUT` (`#5C5852` fill).
* Top-right Wishlist Heart icon (`44x44px` tap area, subtle white translucent circle).
* Below image (left-aligned, clean product-focused hierarchy):
  1. **Product Title** (`body-sm`, `#1A1A1A`, max 2 lines `line-clamp-2`).
  2. **Price Row** (`price-sm`, e.g., `৳3,450` + muted strikethrough `৳3,850` if on sale).
  3. **Color Swatch Dots** (up to 4 `12px` circles + `+2` overflow indicator).

### 6.4 Navigation Patterns
* **Announcement Bar (`32px`, `#1A1A1A`):** `"Cash on Delivery Available Nationwide · Free Delivery on Orders Over ৳3,000"` (threshold dynamic from `store_settings`).
* **Main Header (`64px`, sticky, `#FAF8F5/95` backdrop blur, `1px` bottom border `#E5E0D8`):**
  * **Mobile:** `[Hamburger]` `[Search Icon]` — `[STORE LOGO]` — `[Account]` `[Bag + Badge]`.
  * **Desktop:** `[STORE LOGO]` — `[Baby] [Kids] [Teens] [Adults] [Accessories] [Sale]` — `[Search]` `[Track Order]` `[Wishlist]` `[Account]` `[Bag + Badge]`.

---

## 7. Detailed Text-Based Wireframes (Critical Pages)

### 7.1 Homepage — Mobile (`390px`) & Desktop (`1280px`)

```text
+-------------------------------------------------------------------------+
| [Announcement Bar] Cash on Delivery Nationwide · Free Delivery >= ৳3,000|
+-------------------------------------------------------------------------+
| [VELORA]   Baby  Kids  Teens  Adults  Accessories  Sale     [Q][♡][👤][🛍2]|
+-------------------------------------------------------------------------+
|                                                                         |
|   +-----------------------------------------------------------------+   |
|   |                   EDITORIAL HERO PHOTOGRAPHY                    |   |
|   |                  "Style for Every Generation."                  |   |
|   |     Curated clothing, footwear & accessories for the whole      |   |
|   |                 family — delivered across Bangladesh.           |   |
|   |           [ SHOP NEW ARRIVALS ]    [ EXPLORE COLLECTION ]       |   |
|   +-----------------------------------------------------------------+   |
|                                                                         |
|   SHOP BY GENERATION                                                    |
|   +---------------+ +---------------+ +---------------+ +-------------+ |
|   |  [3:4 Photo]  | |  [3:4 Photo]  | |  [3:4 Photo]  | | [3:4 Photo] | |
|   |  BABY (0-2Y)  | |  KIDS (2-12Y) | | TEENS (13-19) | | ADULTS (20+)| |
|   +---------------+ +---------------+ +---------------+ +-------------+ |
|                                                                         |
|   NEW ARRIVALS                                              View All -> |
|   +---------------+ +---------------+ +---------------+ +-------------+ |
|   | [3:4]    [♡]  | | [3:4]    [♡]  | | [3:4]    [♡]  | | [3:4]   [♡] | |
|   | Air Runner    | | Organic Cotton| | Relaxed Linen | | Classic     | |
|   | Kids Sneaker  | | Baby Romper   | | Summer Shirt  | | Leather Loafer|
|   | ৳3,450 ৳3,850 | | ৳1,250        | | ৳2,950        | | ৳2,400      | |
|   | (●)(●)        | | (●)(●)(●)     | | (●)(●)        | | (●)         | |
|   +---------------+ +---------------+ +---------------+ +-------------+ |
|                                                                         |
|   +-----------------------------------------------------------------+   |
|   | [🚚 Nationwide COD]  [✓ Quality Checked]  [↺ 7-Day Easy Return] |   |
|   +-----------------------------------------------------------------+   |
|   FOOTER: About | Contact | FAQ | Track Order | Return Policy | Terms   |
+-------------------------------------------------------------------------+
```

### 7.2 Product Detail Page (PDP) — Mobile (`390px`)

```text
+---------------------------------------+
| [=] [Q]        VELORA       [👤] [🛍2] |
+---------------------------------------+
| Home / Kids / Sneakers                |
| +-----------------------------------+ |
| |                                   | |
| |       [3:4 High-Res ImageKit      | |
| |        Swipeable Photo Gallery]   | |
| |                                   | |
| |             ● ○ ○ ○               | |
| +-----------------------------------+ |
| Air Runner Kids Sneaker               |
| ৳3,450  [৳3,850]  (10% OFF)  ★4.8 (5) |
| VAT Included · Cash on Delivery Only  |
|---------------------------------------|
| COLOR: Black                          |
| (◉ Black) (○ Navy) (○ Chalk White)    |
|                                       |
| SIZE: EU 30             [Size Guide ↗]|
| [EU 28] [EU 29] [■ EU 30] [EU 31]     |
| [EU 32 (crossed-out)]                 |
| ● In Stock — Only 7 left              |
|---------------------------------------|
| [ + Product Details & Material      ] |
| [ + Delivery Charges & COD Info     ] |
| [ + Return & Exchange Policy        ] |
|---------------------------------------|
| VERIFIED BUYER REVIEWS (5)            |
| ★★★★★ "Great quality..." — Farhana    |
+=======================================+
| [♡]  [  ADD TO BAG — ৳3,450       ]  | <-- Sticky Mobile Bottom Bar
+=======================================+
```

### 7.3 COD Checkout Page — Mobile & Desktop

```text
+-------------------------------------------------------------------------+
| <- Back to Bag                VELORA CHECKOUT            🔒 Secure COD  |
+-------------------------------------------------------------------------+
| LEFT COLUMN (60% Desktop / Top Mobile) | RIGHT COLUMN (40% Summary)     |
|                                        |                                |
| 1. CONTACT & DELIVERY DETAILS          | ORDER SUMMARY (2 Items)        |
| (Have an account? [Sign In] or         | [Img] Air Runner Kids Sneaker  |
|  continue as Guest)                    |       EU 30 · Black × 1 ৳3,450 |
|                                        | [Img] Organic Cotton Romper    |
| Full Name *                            |       6-12M · Ivory × 1 ৳1,250 |
| [ Farhana Rahman                   ]   | ------------------------------ |
|                                        | Coupon Code                    |
| Bangladesh Mobile Number *             | [ WELCOME10      ] [ APPLY ]   |
| [+88][ 01712345678                 ]   | ✓ WELCOME10 applied (-৳470)    |
|                                        | ------------------------------ |
| Email (Optional - for order receipt)   | Subtotal              ৳4,700   |
| [ farhana@example.com              ]   | Discount               -৳470   |
|                                        | Delivery (Inside Dhaka)  FREE  |
| Division *          District *         | (Qualified for Free Delivery!) |
| [ Dhaka        v ]  [ Dhaka      v ]   | ============================== |
|                                        | TOTAL PAYABLE (CASH)  ৳4,230   |
| Area / Thana *      Postal Code        | (VAT Included)                 |
| [ Dhanmondi    v ]  [ 1209         ]   |                                |
|                                        |                                |
| Street / House / Flat Address *        |                                |
| [ House 14, Road 7/A, Flat 4B      ]   |                                |
|                                        |                                |
| 2. PAYMENT METHOD                      |                                |
| +------------------------------------+ |                                |
| | (●) CASH ON DELIVERY (COD)         | |                                |
| | Pay ৳4,230 in cash to the courier  | |                                |
| | when your parcel arrives.          | |                                |
| +------------------------------------+ |                                |
|                                        |                                |
| [    PLACE COD ORDER — ৳4,230     ]    |                                |
+-------------------------------------------------------------------------+
```

### 7.4 Admin Order Details Page (`/admin/orders/[id]`)

```text
+---------------------------------------------------------------------------+
| [VELORA ADMIN] | <- Orders / VLR-20261211-0001    [PENDING]  [🖨 Print COD]|
+----------------+----------------------------------------------------------+
| • Overview     | ORDER ITEMS (2)                 | ORDER STATUS CONTROL   |
| • Products     | ------------------------------- | Current: [PENDING]     |
| • Categories   | [Img] Air Runner Kids Sneaker   | Update Status:         |
| • Attributes   |       EU 30 · SKU: AR-30 | x1   | [ CONFIRMED        v ] |
| • Inventory    |       ৳3,450                    | Courier Name (Opt):    |
| • Orders (●12) | [Img] Organic Cotton Romper     | [ Steadfast Courier  ] |
| • Customers    |       6-12M · SKU: CR-6M | x1   | Tracking Code (Opt):   |
| • Delivery     |       ৳1,250                    | [ SF-BD-889231       ] |
| • Coupons      | ------------------------------- | Internal Note:         |
| • Reviews      | Subtotal: ৳4,700 | Disc: -৳470  | [ Verified via phone ] |
| • Reports      | Delivery: ৳0     | TOTAL: ৳4,230| [ UPDATE STATUS ]      |
| • Settings     |                                 |------------------------|
|                | CUSTOMER & DELIVERY ADDRESS     | COD CASH COLLECTION    |
|                | Farhana Rahman · 01712345678    | Status: [Uncollected]  |
|                | House 14, Rd 7/A, Dhanmondi,    | [✓ Mark Cash Collected]|
|                | Dhaka (Inside Dhaka City)       |                        |
|                | [Flag/Blacklist Phone]          | STATUS TIMELINE        |
|                |                                 | • 13:10 Order Placed   |
+----------------+----------------------------------------------------------+
```

---

## 8. High-Fidelity Screen Descriptions (All 25 Customer Pages)

1. **Homepage (`/`):** Full-bleed editorial hero with clear CTA, 4-column Age Group cards (Baby, Kids, Teens, Adults), 4-column New Arrivals & Best Sellers grids, and a minimalist 3-pillar trust strip (Nationwide COD, Quality Checked Products, Transparent Returns).
2. **Main Navigation:** Sticky `64px` ivory bar with configurable store wordmark/logo, top-level age groups (`Baby`, `Kids`, `Teens`, `Adults`), `Accessories`, `Sale`, and utility icons (Search, Track Order, Wishlist, Account, Bag with live item count).
3. **Mega Menu (Desktop) & Slide Drawer (Mobile):** Hovering/tapping an Age Group opens a clean 3-column panel: *Clothing* (subcategories), *Footwear* (subcategories), *Accessories* + 1 editorial campaign photo. Mobile uses an accordion drawer with quick access to "Track Order" and "Sign In".
4. **Category Listing (`/categories/[slug]`):** Editorial header showing Category name, short description, breadcrumb trail, total item count, horizontal quick-sub-category pills, sticky Filter/Sort toolbar, and paginated product grid.
5. **Product Listing Grid:** 2-column mobile / 3-column tablet / 4-column desktop `<ProductCard />` grid with active filter chips ("Size: EU 30 ×", "Color: Black ×", "Clear All") and clean numbered pagination.
6. **Product Details (`/products/[slug]`):** Desktop 2-column split (58% sticky gallery left, 42% buy box right); Mobile vertical stack with sticky bottom "Add to Bag" bar. Shows Title, VAT-inclusive BDT price, rating summary, Color/Size selectors, live stock badge, collapsible accordion tabs (Details/Attributes—including optional Brand if entered, Delivery Charges, Returns), Related Products carousel, and Verified Reviews section.
7. **Product Image Gallery:** Swipeable horizontal carousel on mobile with dot indicators; vertical thumbnail rail + main `3:4` ImageKit frame with click-to-zoom lightbox on desktop. Selecting a color swatch automatically scrolls to that color's tagged image if available.
8. **Size & Color Selection:** Color displayed as circular hex swatches with active outer ring + selected color label; Size displayed as crisp rectangular buttons (`min-w-[48px] h-[44px]`). Unavailable combinations for the selected color appear muted with a diagonal strike line and `aria-disabled="true"`.
9. **Size Guide Modal:** Accessible via "Size Guide" link beside Size selector. Displays tabbed or product-specific measurement tables (Baby Month/Height/Weight, Kids Age/Chest, Adult S–XXL inches/cm, Footwear EU/UK/Foot Length cm) rendered from `products.size_guide_json` or category defaults.
10. **Search & Filters (`/search`):** Instant search overlay/bar in header submitting to `/search?q=...`. Desktop uses a left collapsible filter sidebar (`260px`); Mobile uses a bottom-sheet Filter Drawer with "Show X Results" sticky button. Facets: Age Group, Category, Gender, Size, Color, Price Range (BDT Min–Max), and "In Stock Only" toggle (plus optional secondary Brand filter if products use it).
11. **Shopping Cart (Slide-Over Drawer + `/cart` Page):** Slide-over drawer opens immediately after "Add to Bag" showing a live Free Delivery progress bar (e.g., *"Add ৳550 more for Free Delivery"*), itemized variant thumbnails/size/color, `- / +` quantity steppers, inline stock/price change alerts, subtotal, and "Proceed to COD Checkout" CTA.
12. **COD Checkout (`/checkout`):** Distraction-free header (logo + back to bag). Guest or Logged-in (pre-fills saved default address). Structured Bangladesh fields (Division → District → Area), live BD phone format validation, optional Coupon input, live Delivery Fee calculation, and a locked **Cash on Delivery (COD)** payment confirmation card (zero online payment options). Enforces COD order cap with helpful inline notice if exceeded.
13. **Order Confirmation (`/order-confirmation/[orderNumber]`):** Warm editorial confirmation card with Checkmark icon, prominent copyable Order Number (`VLR-20261211-0001`), itemized summary, Cash Payable on Delivery badge, delivery estimate, "Track Order" button, and—for Guest buyers—a clean optional "Save your details? Set a password to create an account" box.
14. **Order Tracking (`/track-order`):** Clean centered lookup form (`Order Number` + `Phone Number`). Submitting reveals a visual 5-step progress stepper (`Pending` → `Confirmed` → `Processing` → `Shipped` → `Delivered` or terminal status), courier name/tracking code (if shipped), and itemized COD summary.
15. **Customer Login (`/login`):** Centered card (`max-w-[420px]`), Email + Password, "Forgot Password?" link, primary Sign In button, and "Continue as Guest" / "Create Account" links.
16. **Registration (`/register`) & Password Reset (`/forgot-password`, `/reset-password`):** Full Name, Email, BD Phone (`01...`), Password (with live 8-char + letter/number checklist), and clear confirmation feedback when reset email is sent via Nodemailer.
17. **Customer Dashboard (`/account`):** Sidebar navigation (Desktop) / horizontal pill tabs (Mobile) covering Profile, Saved Addresses, Order History, and Wishlist. Overview shows recent order status and quick links.
18. **Order History (`/account/orders` & `/account/orders/[id]`):** List of past COD orders with status badges and totals. Detail view shows full address, timeline, items, and a "Cancel Order" button (strictly visible only when status is `PENDING`) with confirmation modal.
19. **Wishlist (`/account/wishlist`):** Grid of saved products with quick "Select Size & Add to Bag" or "Remove" actions.
20. **About Us (`/about`):** Editorial store story highlighting VELORA's family fashion curation, quality inspection standards, and Bangladesh nationwide COD promise.
21. **Contact Us (`/contact`):** Store contact details (support phone, email, hours, address from `store_settings`) paired with a validated Contact Form that emails the Admin via Nodemailer.
22. **FAQ (`/faq`):** Categorized accordion covering Ordering & COD, Delivery Charges & Timelines (Dhaka vs. Outside Dhaka), Sizing, and Returns.
23. **Privacy Policy (`/privacy-policy`):** Clean long-form editorial typography (`max-w-[720px]`) detailing customer data usage, phone/address protection, and cookie usage.
24. **Return & Exchange Policy (`/return-policy`):** Clear, transparent breakdown of full-order return eligibility, inspection at doorstep, and how to contact support.
25. **Terms & Conditions (`/terms`):** Structured legal terms governing COD orders, order confirmation rights, COD caps, and product authenticity.

---

## 9. Admin Dashboard Page Specifications (Single Admin — BD-12)

*All `/admin/*` pages use a crisp, high-density neutral workspace (`#F8F7F4` canvas, `#FFFFFF` cards, `#1A1A1A` sidebar) optimized for desktop/tablet operations and responsive enough for quick mobile order checks.*

1. **Admin Login (`/admin/login`):** Minimalist isolated login screen (no storefront nav, no registration link).
2. **Dashboard Overview (`/admin`):** 4 KPI cards (Today's Orders, Pending Confirmations [clickable], COD Collected Today, Low-Stock Variants), Recent Pending Orders quick-action table, and 7-day order volume summary.
3. **Product Management (`/admin/products`):** Searchable/filterable table (Image, Name, Category, Age Group, Total Stock, Status toggle). Create/Edit form includes tabbed sections: Basic Info (Category, Age Group, Gender, Type, optional Brand dropdown), Description & Attributes, Size Guide JSON editor, Variants Manager, and **ImageKit Drag-and-Drop Uploader** (shows upload progress, primary star toggle, drag reorder, delete).
4. **Category Management (`/admin/categories`):** Tree/nested list of parent categories & subcategories with active toggle, sort order, and ImageKit banner upload.
5. **Configurable Attributes (`/admin/attributes`):** Tabbed manager for Age Groups, Sizes (grouped by Baby/Kids/Adult/Footwear), Colors (with hex color picker), and Optional Brand Reference list.
6. **Product Variants (Integrated in Product Edit + Quick Matrix):** Bulk-generate variant rows by selecting Colors × Sizes, editing individual SKU, Price, Sale Price, Weight, and Stock inline.
7. **Inventory Management (`/admin/inventory`):** Low-stock alert view + full variant stock table with inline "Adjust Stock" modal (`+/-` delta, mandatory reason, note) and filterable `inventory_movements` audit log tab.
8. **Order Management (`/admin/orders`):** Filterable COD Order Queue with status tabs (`All`, `Pending`, `Confirmed`, `Processing`, `Shipped`, `Delivered`, `Cancelled/Returned/Failed`), search by Order # or Phone, and cash collection filter.
9. **Order Details (`/admin/orders/[id]`):** Complete order breakdown, status transition dropdown (strictly showing valid next states only), optional Courier Name & Tracking Code inputs, one-click "Mark Cash Collected", "Print COD Packing Slip / Invoice" button (`@media print` layout), and immutable status history timeline.
10. **Customer Management (`/admin/customers`):** Directory of registered customers + guest phone order lookups, lifetime order count, and a dedicated **Phone Blacklist** tab to block/unblock abusive numbers.
11. **Delivery Charge Configuration (`/admin/delivery-zones`):** Manage Bangladesh delivery zones (`Inside Dhaka City`, `Dhaka Suburbs`, `Outside Dhaka`), edit flat BDT rates, estimated days, and district mappings.
12. **Coupon Management (`/admin/coupons`):** CRUD table for promo codes showing usage count (`14 / 100`), discount type/value, min order BDT, expiry, and active toggle.
13. **Review Moderation (`/admin/reviews`):** Filterable queue of `PENDING`, `APPROVED`, and `REJECTED` verified buyer reviews with one-click Approve/Reject actions.
14. **Sales Reports (`/admin/reports`):** Date-range picker displaying Gross/Net Revenue, Delivered vs. RTO/Cancelled rate, COD Cash Collected vs. Uncollected Receivable, Top Products & Categories table, and "Export CSV" button.
15. **Settings (`/admin/settings`):** Single-form configuration for Store Name, Tagline, Logo (ImageKit), Order Prefix, Support Email/Phone, Max COD Order Cap (BDT & Items), and Free Delivery Threshold.
* *(Note: **Staff & Roles** is intentionally excluded from MVP per **BD-12** — single Admin manages everything; deferred to P2.)*

---

## 10. UI States Specification

| State Type | Design Standard & Examples |
| :--- | :--- |
| **Empty States** | Centered minimalist line icon (`40px`, `#8A847C`), concise title (`heading-sm`), 1-line helpful guidance, and 1 clear primary/secondary CTA (e.g., Empty Cart → `"Continue Shopping"`; No Search Results → `"Clear Filters"`). |
| **Loading States** | Shimmer skeleton placeholders (`bg-[#EDE9E2] animate-pulse`) matching exact `3:4` product card dimensions and text line heights to prevent CLS. Buttons show an inline 16px spinner and disable double-clicks. |
| **Error States** | Inline form errors in `#B3261E` below inputs; top-right dismissible toast banners (`role="alert"`) for API/network errors; full-page friendly 404/500 fallback with "Return Home" CTA. |
| **Success States** | Subtle `#2E6B4E` toast confirmation ("Added to bag", "Coupon applied", "Order status updated") auto-dismissing after 4 seconds, plus high-clarity Order Confirmation page. |

---

## 11. Accessibility Guidelines (WCAG 2.1 Level AA)

1. **Keyboard Navigation:** All dropdowns, mega menus, filter drawers, size guide modals, and cart drawers trap focus when open, close on `Escape`, and restore focus to the trigger element.
2. **Screen Readers:** Color swatches include `aria-label="Select color Black"` and `aria-pressed`; star ratings include `aria-label="4.8 out of 5 stars"`; dynamic cart/checkout totals use `aria-live="polite"`.
3. **Tap Targets & Contrast:** Minimum `44 × 44px` touch target on all mobile interactive elements; minimum `4.5:1` contrast for all body and label text.

---

## 12. Figma Translation Instructions (For Design Handoff)

1. **Figma Variables Setup:** Create two Variable Collections: `Primitives` (Hex colors, spacing `4–96`, font sizes) and `Semantic` (`bg-canvas`, `text-primary`, `status-success`, etc.) mapped directly to Section 5 tokens so Tailwind CSS and Figma stay 1:1 synchronized.
2. **Auto Layout Everywhere:** Build every component (`ProductCard`, `Button`, `Input`, `CartItem`, `OrderRow`) using Figma Auto Layout (`Fill container` / `Hug contents`) so frames resize cleanly across `390px` (Mobile), `768px` (Tablet), and `1280px` (Desktop).
3. **Component Variants:** Create Figma Component Sets with explicit properties:
   * `Button`: `variant=[Primary, Secondary, Ghost, Danger]`, `size=[Sm, Md, Lg]`, `state=[Default, Hover, Disabled, Loading]`.
   * `ProductCard`: `badge=[None, Sale, SoldOut]`, `wishlisted=[False, True]`.
   * `OrderBadge`: `status=[Pending, Confirmed, Processing, Shipped, Delivered, Cancelled, Returned, Failed]`.
4. **Page Organization in Figma:** Organize the file into 5 pages: `00_Tokens_&_Foundations`, `01_Component_Library`, `02_Storefront_Mobile_390px`, `03_Storefront_Desktop_1280px`, and `04_Admin_Dashboard_1280px`.