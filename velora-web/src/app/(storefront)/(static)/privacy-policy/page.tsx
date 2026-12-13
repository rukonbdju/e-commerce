import type { Metadata } from 'next';
import Link from 'next/link';
import { TextSection, TrustPage } from '@/components/storefront/trust-page';
import { getSettings } from '@/lib/api-server';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What we know about you, why we need it and how we protect it.',
  alternates: { canonical: '/privacy-policy' },
};

export default async function PrivacyPolicyPage() {
  const { storeName } = await getSettings();
  return (
    <TrustPage
      title="Privacy policy"
      intro={`What ${storeName} knows about you, why we need it and how we protect it.`}
    >
      <TextSection title="What we collect">
        <ul>
          <li>Orders: your name, phone number, delivery address and what you bought.</li>
          <li>Accounts: your email address, and your password in a form that nobody can read.</li>
          <li>Messages: what you send us through the contact form.</li>
          <li>Security: the IP address and browser used to sign in.</li>
        </ul>
        <p>You pay in cash, so we never ask for card or bank details.</p>
      </TextSection>
      <TextSection title="How we use it">
        <p>
          We use it to confirm and deliver orders, handle returns, answer your questions and prevent
          false orders. We do not sell it.
        </p>
      </TextSection>
      <TextSection title="Who else sees it">
        <p>
          The courier gets your name, phone number, address and the amount to collect. We share
          information with authorities only if the law requires it.
        </p>
      </TextSection>
      <TextSection title="Cookies">
        <p>
          We use a cookie to keep you signed in. Your browser also remembers your bag. We do not use
          advertising cookies.
        </p>
      </TextSection>
      <TextSection title="Your choices">
        <p>
          <Link href="/contact">Contact us</Link> to see, correct or delete your information. We may
          have to keep order records for as long as the law requires.
        </p>
      </TextSection>
    </TrustPage>
  );
}
