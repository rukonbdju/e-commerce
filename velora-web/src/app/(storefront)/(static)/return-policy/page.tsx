import type { Metadata } from 'next';
import Link from 'next/link';
import { TextSection, TrustPage } from '@/components/storefront/trust-page';

export const metadata: Metadata = {
  title: 'Return and exchange policy',
  description: 'Check your parcel at the doorstep, or return the complete order within 7 days.',
  alternates: { canonical: '/return-policy' },
};

export default function ReturnPolicyPage() {
  return (
    <TrustPage
      title="Return and exchange policy"
      intro="Check your parcel at the doorstep. If you change your mind later, you have 7 days to return the complete order."
    >
      <TextSection title="At the doorstep">
        <p>
          Please check the items, sizes and colors before you pay. If something is wrong or damaged,
          you can refuse the order and pay nothing for the items.
        </p>
      </TextSection>
      <TextSection title="Within 7 days of delivery">
        <p>You can return an order if:</p>
        <ul>
          <li>you contact us within 7 days of delivery;</li>
          <li>you return the complete order, as we cannot take back single items from it;</li>
          <li>the items are unworn and unwashed, with their tags and packaging.</li>
        </ul>
      </TextSection>
      <TextSection title="Exchanges">
        <p>
          To get another size or color, return the complete order and place a new one. Please check
          first that the size you want is in stock.
        </p>
      </TextSection>
      <TextSection title="How to start a return">
        <p>
          <Link href="/contact">Contact us</Link> with your order number and the phone number you
          ordered with. We will explain how to send the parcel back and how you get your money back
          once we have checked the items.
        </p>
      </TextSection>
    </TrustPage>
  );
}
