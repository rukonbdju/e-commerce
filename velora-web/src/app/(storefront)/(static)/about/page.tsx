import type { Metadata } from 'next';
import Link from 'next/link';
import { TextSection, TrustPage } from '@/components/storefront/trust-page';
import { getSettings } from '@/lib/api-server';

export const metadata: Metadata = {
  title: 'About us',
  description: 'Clothing, footwear, accessories and more, delivered across Bangladesh.',
  alternates: { canonical: '/about' },
};

export default async function AboutPage() {
  const { storeName } = await getSettings();
  return (
    <TrustPage
      title={`About ${storeName}`}
      intro="Clothing, footwear, accessories and more, all in one place."
    >
      <TextSection title="Chosen with care">
        <p>
          Finding good things often means visiting many shops. We bring everyday and special
          occasion pieces together in one place, and choose them for comfort, fit and how well they
          last.
        </p>
      </TextSection>
      <TextSection title="Checked before it ships">
        <p>
          We check the stitching, size and color of every item before we pack it, so that what
          arrives matches what you saw.
        </p>
      </TextSection>
      <TextSection title="Cash on Delivery, nationwide">
        <p>
          We deliver all over Bangladesh, and you pay in cash when your parcel arrives. Prices
          include VAT. Any question? <Link href="/contact">Contact us</Link>.
        </p>
      </TextSection>
    </TrustPage>
  );
}
