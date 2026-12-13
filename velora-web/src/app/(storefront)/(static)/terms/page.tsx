import type { Metadata } from 'next';
import Link from 'next/link';
import { TextSection, TrustPage } from '@/components/storefront/trust-page';
import { getSettings } from '@/lib/api-server';
import { formatBDT } from '@/lib/formatters';

export const metadata: Metadata = {
  title: 'Terms and conditions',
  description: 'The terms for ordering with Cash on Delivery.',
  alternates: { canonical: '/terms' },
};

export default async function TermsPage() {
  const { storeName, maxCodAmount, maxCodItems } = await getSettings();
  return (
    <TrustPage
      title="Terms and conditions"
      intro={`These terms apply to orders from ${storeName}.`}
    >
      <TextSection title="Orders">
        <p>
          Placing an order is a request to buy. We may call you to confirm it, and the sale is
          agreed once we do. We may decline an order, for example if we cannot reach you, if an item
          is no longer available or if earlier parcels were refused without a reason.
        </p>
      </TextSection>
      <TextSection title="Prices and payment">
        <p>
          Prices are in Bangladeshi taka and include VAT. The delivery charge is added at checkout.
          You pay the full amount in cash on delivery; there is no other way to pay. One order can
          be up to {formatBDT(maxCodAmount)} and {maxCodItems} items.
        </p>
      </TextSection>
      <TextSection title="Products">
        <p>
          We sell authentic products and describe them as accurately as we can. Colors may look
          slightly different on your screen.
        </p>
      </TextSection>
      <TextSection title="Delivery and returns">
        <p>
          Delivery times are estimates. Please be available on the phone number you gave us. Returns
          follow our <Link href="/return-policy">return and exchange policy</Link>.
        </p>
      </TextSection>
      <TextSection title="Law">
        <p>These terms are governed by the laws of Bangladesh.</p>
      </TextSection>
    </TrustPage>
  );
}
