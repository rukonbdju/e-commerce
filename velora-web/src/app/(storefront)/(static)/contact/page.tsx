import type { Metadata } from 'next';
import { ContactForm } from '@/components/storefront/contact-form';
import { TextSection, TrustPage } from '@/components/storefront/trust-page';
import { getSettings } from '@/lib/api-server';

export const metadata: Metadata = {
  title: 'Contact us',
  description: 'Call, email or write to us about an order, a size or a return.',
  alternates: { canonical: '/contact' },
};

export default async function ContactPage() {
  const { supportEmail, supportPhone, storeAddress } = await getSettings();
  return (
    <TrustPage
      title="Contact us"
      intro="Questions about an order, a size or a return? Please include your order number if you have one."
    >
      {(supportPhone || supportEmail || storeAddress) && (
        <TextSection title="Reach us directly">
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6">
            {supportPhone && (
              <>
                <dt className="text-ink-soft">Phone</dt>
                <dd>
                  <a
                    href={`tel:${supportPhone}`}
                    className="inline-flex min-h-11 items-center tabular-nums"
                  >
                    {supportPhone}
                  </a>
                </dd>
              </>
            )}
            {supportEmail && (
              <>
                <dt className="text-ink-soft">Email</dt>
                <dd>
                  <a
                    href={`mailto:${supportEmail}`}
                    className="inline-flex min-h-11 items-center break-all"
                  >
                    {supportEmail}
                  </a>
                </dd>
              </>
            )}
            {storeAddress && (
              <>
                <dt className="self-start text-ink-soft">Address</dt>
                <dd className="whitespace-pre-line">{storeAddress}</dd>
              </>
            )}
          </dl>
        </TextSection>
      )}
      <TextSection title="Send a message">
        <ContactForm />
      </TextSection>
    </TrustPage>
  );
}
