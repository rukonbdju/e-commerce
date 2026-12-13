# velora-web rules

Layout (doc 03 §4.1): `src/app/` routes, `src/components/{ui,storefront,admin}/`, `src/lib/` (api-client, imagekit, formatters, validators), `src/store/` (Zustand), `src/types/`.

- Server Components for public data and SEO; Client Components only for interaction.
- `/api/revalidate` is the only route handler; don't duplicate the API.
- Access token in memory only, never `localStorage`.
- Mobile first: design at 390px, then 1280px. WCAG 2.1 AA.

| Route | Rendering |
|---|---|
| `/` | ISR 300s, tag `home` |
| `/categories/[slug]` | ISR 120s; dynamic when filtered (canonical to base) |
| `/products/[slug]` | ISR 60s, plus live stock check in the client |
| `/search` | dynamic SSR, noindex |
| `/cart`, `/checkout`, `/order-confirmation`, `/account`, `/admin` | never cached, noindex |
| `/track-order` | static shell, client lookup |
| trust pages | static |

Colors (doc 07 §5.1): canvas `#FAF8F5`, surface `#FFFFFF`, subtle `#F3F0EB`, border `#E5E0D8`, text `#1A1A1A` / `#5C5852` / muted `#8A847C`, gold `#C5A47E`, focus ring `#9A7B56` (neither for small text; use `#80653F`), success `#2E6B4E`, warning `#B4690E` (small text `#8F5309`), danger `#B3261E`. Defined once as Tailwind tokens in `globals.css`, with the type scale (`heading-lg`, `label-micro`, ...), `container-page` and `product-grid`.

Coverage: at least 80% on validators, formatters, VariantSelector, CartDrawer, CheckoutForm.
