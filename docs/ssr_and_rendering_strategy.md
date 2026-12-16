# DOCUMENT 04: SSR AND RENDERING STRATEGY

**Project Name:** VELORA — Online Fashion Shop *(Store Name Configurable)*  
**Document ID:** `VEL-DOC-04`  
**Version:** 1.1 (Updated: Product-First Merchandising — Optional Secondary Brand Attribute)  
**Framework:** Next.js (App Router, React 19 / React Server Components) · Plesk VPS (Nginx) · ImageKit.io CDN  

---

## 1. Strategic Objective

Running Next.js on a **Plesk VPS** alongside NestJS and MariaDB requires a disciplined, **hybrid rendering strategy**. Using dynamic SSR (`force-dynamic`) on every route would waste VPS CPU cycles and increase Time to First Byte (TTFB) on Bangladeshi 4G mobile networks. Conversely, pure Client-Side Rendering (CSR) would destroy Google organic SEO for fashion product and category searches (e.g., *"Kids running shoes price in Bangladesh"*, *"Baby cotton romper Dhaka"*).

Therefore, VELORA adopts **Incremental Static Regeneration (ISR) with On-Demand Revalidation** for high-traffic public catalog pages, **Dynamic SSR** for search/filtered views, and **Client-Interactive + Server-Validated** flows for Cart, COD Checkout, Account, and Admin.

---

## 2. Evaluation of Rendering Paradigms

| Paradigm | How It Works in Next.js App Router | Best Used For in VELORA | Trade-Offs |
| :--- | :--- | :--- | :--- |
| **Static Site Generation (SSG)** | Rendered once at build time (`force-static`). | Static legal/trust pages (`/about`, `/faq`, `/privacy-policy`, `/return-policy`, `/terms`). | Fastest possible TTFB; zero runtime CPU. Requires rebuild/revalidation if edited. |
| **Incremental Static Regeneration (ISR)** | Statically cached HTML served instantly, regenerated in background after `revalidate` interval *or* immediately via `revalidateTag()`. | Homepage, Category pages, Product Detail Pages (PDPs). | Near-zero VPS CPU under load + full SEO HTML + fresh prices/stock via on-demand webhook. |
| **Server-Side Rendering (SSR / Dynamic)** | Rendered per request (`export const dynamic = 'force-dynamic'` or reading `searchParams`/`cookies`). | Search & multi-facet filter results (`/search?q=...`), filtered category URLs. | Always fresh for arbitrary query combinations; slightly higher TTFB and VPS CPU. |
| **Client-Side Rendering (CSR)** | Rendered and updated interactively in the browser via `'use client'` components fetching `/api/v1`. | Cart drawer/page, COD Checkout form, Admin CRUD forms, interactive Variant Selector & live stock checks. | Instant UI interactivity; zero SEO value (never used for public catalog shell). |
| **React Server Components (RSC)** | Default App Router components executed only on the server; zero JS shipped to the client bundle. | Fetching catalog data, rendering headers, footers, product descriptions, breadcrumbs, JSON-LD. | Dramatically reduces mobile JS bundle size and improves INP/LCP on budget Android phones. |
| **Streaming & Suspense** | Streams the critical shell immediately while slower secondary blocks resolve inside `<Suspense>`. | Related products carousel, verified product reviews section on PDP, Admin KPI widgets. | Prevents slow secondary queries from blocking First Contentful Paint (FCP). |

---

## 3. Page-by-Page Rendering Matrix

| Route / Page | Rendering Strategy | Revalidation / Cache Rule | SEO Indexable? | Technical Justification |
| :--- | :--- | :--- | :---: | :--- |
| **Homepage (`/`)** | **ISR (RSC)** | `revalidate = 300` (5 min) + tag `home` | Yes | Highest traffic landing page; serving cached HTML keeps LCP < 1.8s and minimizes Plesk CPU. |
| **Category Pages (`/categories/[slug]`)** | **ISR** (base URL) / **Dynamic SSR** (with filter query params) | `revalidate = 120` + tag `category:${slug}` (base) / `no-store` (filtered) | Yes (canonical to base) | Base category pages rank heavily on Google; arbitrary filter combinations (`?size=M&color=Black`) render dynamically without cache explosion. |
| **Product Detail Page (`/products/[slug]`)** | **ISR (RSC Shell) + Client Variant Island** | `revalidate = 60` + tag `product:${slug}` + live client stock check on mount | Yes | Instant SEO HTML with `Product` JSON-LD; live client stock refresh ensures shoppers never add just-sold-out variants. |
| **Search Results (`/search`)** | **Dynamic SSR + Streaming** | `cache: 'no-store'` | No (`noindex, follow`) | Infinite query/filter permutations cannot be pre-cached; SSR ensures shareable filter URLs. |
| **Shopping Cart (`/cart`)** | **CSR + Server Validation** | `no-store` (per-user/guest token) | No (`noindex`) | Private, session-specific cart synced with `GET /api/v1/cart`. |
| **COD Checkout (`/checkout`)** | **CSR + Secure Server-Backed Workflow** | `no-store` | No (`noindex`) | Interactive BD address, coupon validation, delivery fee calculation, and atomic `POST /api/v1/orders`. |
| **Order Confirmation (`/order-confirmation/[orderNumber]`)** | **Dynamic (Private/Ephemeral)** | `no-store` | No (`noindex`) | Displays newly created COD order receipt and optional guest account upgrade. |
| **Order Tracking (`/track-order`)** | **Static Shell + CSR Lookup** | Shell static; lookup `POST /api/v1/orders/track` (`no-store`) | Yes (page only) | Publicly discoverable utility page; actual order status fetched dynamically using Order # + Phone. |
| **Customer Account (`/account/*`)** | **Authenticated Dynamic** | `no-store` | No (`noindex`) | Strictly private PII, saved addresses, order history, wishlist. |
| **Admin Dashboard (`/admin/*`)** | **Authenticated Dynamic (CSR-heavy)** | `no-store` | No (`noindex, nofollow`) | Single-owner operational dashboard; never cached by Nginx or Next.js Data Cache. |
| **Static Trust Pages (`/about`, `/faq`, `/return-policy`, etc.)** | **SSG** | `force-static` | Yes | Content rarely changes; instant edge/Nginx delivery. |

---

## 4. SEO Implementation Specification

### 4.1 Dynamic Metadata & Canonical URLs
Every public page exports `generateMetadata()` in Next.js App Router, fetching store name dynamically from `store_settings` (never hardcoding `VELORA`):

```typescript
// src/app/(storefront)/products/[slug]/page.tsx
import type { Metadata } from 'next';
import { getProductBySlug, getPublicSettings } from '@/lib/api-server';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [product, settings] = await Promise.all([
    getProductBySlug(slug),
    getPublicSettings(),
  ]);

  if (!product) {
    return { title: `Product Not Found | ${settings.storeName}` };
  }

  const effectivePrice = product.minSalePrice ?? product.minPrice;
  const title = `${product.name} — ৳${effectivePrice} | ${settings.storeName}`;
  const description =
    product.metaDescription ||
    `Buy ${product.name} online in Bangladesh with Cash on Delivery. ${product.shortDescription}`;
  const canonicalUrl = `${process.env.NEXT_PUBLIC_SITE_URL}/products/${product.slug}`;
  const ogImage = product.primaryImage
    ? `${product.primaryImage.url}?tr=w-1200,h-630,c-pad_resize,bg-FAF8F5,f-jpg`
    : `${process.env.NEXT_PUBLIC_SITE_URL}/og-default.jpg`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      title,
      description,
      siteName: settings.storeName,
      images: [{ url: ogImage, width: 1200, height: 630, alt: product.name }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}
```

### 4.2 Canonical URL Policy for Faceted Filters
* Filtered category URLs (e.g., `/categories/kids-shoes?color=black&sort=price_asc`) **must** set their `<link rel="canonical">` to the clean base URL (`/categories/kids-shoes`) to prevent duplicate-content SEO penalties.
* Paginated URLs (`?page=2`) set canonical to themselves (`?page=2`) while keeping `index, follow`.

### 4.3 Structured Data (JSON-LD)
Render `<script type="application/ld+json">` inside Server Components:
1. **Homepage:** `Organization` + `WebSite` (with `SearchAction` pointing to `/search?q={search_term_string}`).
2. **Category / PDP:** `BreadcrumbList`.
3. **PDP:** `Product` schema with optional `brand` (included only if set on the product), `AggregateRating` (when `reviewCount > 0`), and `AggregateOffer`:
   ```json
   {
     "@context": "https://schema.org",
     "@type": "Product",
     "name": "Air Runner Kids Sneaker",
     "image": ["https://ik.imagekit.io/velora/products/12/main.jpg?tr=w-1000,f-auto"],
     "description": "Breathable mesh kids running sneaker with cushioned sole.",
     "sku": "AR-BLK-32",
     "offers": {
       "@type": "AggregateOffer",
       "priceCurrency": "BDT",
       "lowPrice": "3450",
       "highPrice": "3850",
       "availability": "https://schema.org/InStock",
       "url": "https://yourdomain.com/products/air-runner-kids-sneaker"
     }
   }
   ```

### 4.4 Dynamic Sitemap (`/sitemap.ts`) & `robots.ts`
* **`src/app/sitemap.ts`:** Fetches all active category slugs and active product slugs + `updatedAt` timestamps from `GET /api/v1/seo/sitemap-data` (revalidated hourly) and outputs a valid XML sitemap.
* **`src/app/robots.ts`:**
  ```typescript
  import type { MetadataRoute } from 'next';

  export default function robots(): MetadataRoute.Robots {
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL;
    return {
      rules: [
        {
          userAgent: '*',
          allow: '/',
          disallow: ['/admin/', '/account/', '/cart', '/checkout', '/order-confirmation/', '/api/'],
        },
      ],
      sitemap: `${baseUrl}/sitemap.xml`,
    };
  }
  ```

---

## 5. Image Optimization Strategy (ImageKit.io + Next.js)

Because the application runs on a Plesk VPS, **offload 100% of image resizing and format conversion to ImageKit.io** rather than running `sharp` image optimization on the VPS CPU.

* Configure a custom `imageKitLoader` in `next.config.ts` (or use `loader` prop on `<Image>`):
  ```typescript
  // src/lib/imagekit.ts
  export const imageKitLoader = ({
    src,
    width,
    quality,
  }: {
    src: string;
    width: number;
    quality?: number;
  }) => {
    const params = [`w-${width}`, `q-${quality || 80}`, 'f-auto'];
    const separator = src.includes('?') ? '&' : '?';
    return `${src}${separator}tr=${params.join(',')}`;
  };
  ```
* **Aspect Ratio Enforcement:** All fashion product cards enforce `aspect-[3/4]` (`object-cover`) to achieve **CLS ≤ 0.05**.
* **LCP Priority:** Hero banner image on Homepage and primary image on PDP use `priority` (`fetchPriority="high"`); all below-the-fold product grid images use native lazy loading.

---

## 6. Cache Invalidation & On-Demand Revalidation

When the Admin updates a product, changes a price, marks an order that drops stock to `0`, or edits store settings, the storefront must reflect the change immediately without waiting for ISR timers.

### 6.1 Tag-Based Revalidation Flow
1. Next.js Server Component fetches include Next.js cache tags:
   ```typescript
   // src/lib/api-server.ts
   export async function getProductBySlug(slug: string) {
     const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/products/${slug}`, {
       next: { revalidate: 60, tags: [`product:${slug}`, 'products'] },
     });
     if (res.status === 404) return null;
     if (!res.ok) throw new Error('Failed to fetch product');
     const json = await res.json();
     return json.data;
   }
   ```
2. Next.js exposes a secret-protected Route Handler (`src/app/api/revalidate/route.ts`):
   ```typescript
   import { NextRequest, NextResponse } from 'next/server';
   import { revalidateTag } from 'next/cache';

   export async function POST(req: NextRequest) {
     const secret = req.headers.get('x-revalidate-secret');
     if (secret !== process.env.REVALIDATE_SECRET) {
       return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
     }

     const { tags } = (await req.json()) as { tags?: string[] };
     if (Array.isArray(tags)) {
       tags.forEach((tag) => revalidateTag(tag));
     }

     return NextResponse.json({ revalidated: true, tags });
   }
   ```
3. **NestJS Trigger Events:**
   * Product created/updated/deleted → revalidate `['home', 'products', 'product:${slug}', 'category:${catSlug}']`.
   * Variant stock hits `0` or restocks from `0` → revalidate `['product:${slug}']`.
   * Store settings updated → revalidate `['settings', 'home']`.
   * Homepage banner created/updated/deleted → revalidate `['home']`.

---

## 7. Authentication, Private-Page Caching & Hydration Management

### 7.1 Zero Private Data Caching
* All routes under `/account/*`, `/admin/*`, `/cart`, and `/checkout` set `export const dynamic = 'force-dynamic';` and send `Cache-Control: private, no-store, no-cache, must-revalidate` via Nginx/Next.js headers.
* Never call `cookies()` inside public ISR pages (Homepage, Category, PDP), because reading cookies opts a route out of static/ISR caching. Instead, render user-specific header elements (Cart item count badge, Login vs. Account icon) inside a lightweight `'use client'` `<HeaderActions />` island.

### 7.2 Hydration Management
* **Currency & Date Formatting:** Always pass explicit locale (`en-BD`) and timezone (`Asia/Dhaka`) to `Intl.NumberFormat` / `Intl.DateTimeFormat` so Server HTML and Browser hydration output match identically.
* **Cart Badge Hydration:** Initialize client cart count to `0` during SSR and hydrate from `GET /api/v1/cart` inside `useEffect` to prevent React hydration mismatch errors.

---

## 8. Core Web Vitals Optimization Targets

| Metric | Target (Mobile 4G) | Key Architectural Enablers |
| :--- | :---: | :--- |
| **LCP** (Largest Contentful Paint) | **≤ 2.5s** | ISR cached HTML + ImageKit `f-auto` (WebP/AVIF) + `priority` on Hero/PDP main image + `next/font/google` (`display: 'swap'`) for Cormorant Garamond / Inter. |
| **CLS** (Cumulative Layout Shift) | **≤ 0.10** | Fixed `aspect-[3/4]` image containers, reserved header height (`64px`), skeleton loaders matching exact card dimensions. |
| **INP** (Interaction to Next Paint) | **≤ 200ms** | RSC minimizes JS hydration payload; variant switching updates local React state synchronously without blocking network calls. |
| **TTFB** (Time to First Byte) | **≤ 400ms** | Plesk Nginx reverse proxy + Next.js ISR cache serving pre-rendered pages in < 50ms server time. |