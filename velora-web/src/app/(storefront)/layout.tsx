import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AnnouncementBar } from '@/components/storefront/announcement-bar';
import { CartDrawer } from '@/components/storefront/cart-drawer';
import { CartSync } from '@/components/storefront/cart-sync';
import { Footer } from '@/components/storefront/footer';
import { Header } from '@/components/storefront/header';
import { WishlistSync } from '@/components/storefront/wishlist-sync';
import { getFacets, getSettings, getTaxonomy } from '@/lib/api-server';
import { buildNavigation } from '@/lib/navigation';
import { openGraph } from '@/lib/seo';
import { FOOTER_LINKS } from '@/lib/trust-pages';

// No page here may read cookies or headers: that would turn off its caching.

export async function generateMetadata(): Promise<Metadata> {
  const { storeName, tagline } = await getSettings();
  return {
    title: { default: storeName, template: `%s | ${storeName}` },
    description: tagline ?? undefined,
    openGraph: openGraph(storeName),
    twitter: { card: 'summary_large_image' },
  };
}

async function getNavigation() {
  const taxonomy = await getTaxonomy();
  const stocked = await Promise.all(
    taxonomy.ageGroups.map(async ({ slug }) => {
      const { categories } = await getFacets(
        { ageGroup: slug },
        { revalidate: 300, tags: ['products', 'categories'] },
      );
      return [slug, categories.map(({ id }) => id)] as const;
    }),
  );
  return buildNavigation(taxonomy, Object.fromEntries(stocked));
}

export default async function StorefrontLayout({ children }: { children: ReactNode }) {
  const [settings, links] = await Promise.all([getSettings(), getNavigation()]);
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#content"
        className="sr-only z-50 bg-ink px-4 py-3 text-canvas focus:not-sr-only focus:absolute"
      >
        Skip to content
      </a>
      <AnnouncementBar freeDeliveryThreshold={settings.freeDeliveryThreshold} />
      <Header storeName={settings.storeName} links={links} />
      <main id="content" tabIndex={-1} className="grow outline-none">
        {children}
      </main>
      <Footer
        storeName={settings.storeName}
        tagline={settings.tagline}
        shopLinks={links.map(({ label, href }) => ({ label, href }))}
        links={FOOTER_LINKS}
        contact={settings}
      />
      <CartSync />
      <WishlistSync />
      <CartDrawer />
    </div>
  );
}
