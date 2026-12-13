import type { Metadata } from 'next';
import Link from 'next/link';
import { TextSection, TrustPage } from '@/components/storefront/trust-page';
import { getSettings } from '@/lib/api-server';

export const metadata: Metadata = {
  title: 'About us',
  description: 'Curated clothing, footwear and accessories for every generation of the family.',
  alternates: { canonical: '/about' },
};

export default async function AboutPage() {
  const { storeName } = await getSettings();
  return (
    <TrustPage
      title={`About ${storeName}`}
      intro="Clothing, footwear and accessories for the whole family, from newborns to grandparents."
    >
      <TextSection title="Chosen for families">
        <p>
          Shopping for a family often means visiting many shops. We bring everyday and special
          occasion pieces for babies, kids, teens and adults together in one place, and choose them
          for comfort, fit and how well they last.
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
