import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { TrustPage } from '@/components/storefront/trust-page';
import { Accordion } from '@/components/ui/accordion';
import { getSettings } from '@/lib/api-server';
import { formatBDT } from '@/lib/formatters';
import type { StoreSettings } from '@/types/storefront';

export const metadata: Metadata = {
  title: 'Frequently asked questions',
  description: 'Answers about ordering, Cash on Delivery, delivery charges, sizes and returns.',
  alternates: { canonical: '/faq' },
};

const topicsOf = ({
  maxCodAmount,
  maxCodItems,
  freeDeliveryThreshold,
}: StoreSettings): { title: string; questions: [string, ReactNode][] }[] => [
  {
    title: 'Ordering and Cash on Delivery',
    questions: [
      [
        'How do I pay?',
        'In cash, when your parcel arrives. We do not take cards, mobile banking or advance payment.',
      ],
      ['Do I need an account?', 'No. You can order as a guest with your name, phone and address.'],
      [
        'Is there a limit per order?',
        `Yes. One order can be up to ${formatBDT(maxCodAmount)} and ${maxCodItems} items.`,
      ],
      [
        'Can I cancel my order?',
        'Yes, until we confirm it. After that, please contact us as soon as you can.',
      ],
    ],
  },
  {
    title: 'Delivery',
    questions: [
      ['Where do you deliver?', 'All over Bangladesh, inside and outside Dhaka.'],
      [
        'What does delivery cost, and how long does it take?',
        `Both depend on your district. Checkout shows the charge and the estimated time before you order.${
          freeDeliveryThreshold !== null
            ? ` Delivery is free for orders over ${formatBDT(freeDeliveryThreshold)}.`
            : ''
        }`,
      ],
    ],
  },
  {
    title: 'Sizes',
    questions: [
      [
        'How do I find the right size?',
        'Open the size guide next to the sizes on the product page, and compare it with your measurements. Between two sizes, we suggest the larger one, especially for children.',
      ],
    ],
  },
  {
    title: 'Returns',
    questions: [
      [
        'Can I check the parcel before I pay?',
        'Yes. Check it at the doorstep. If something is wrong, you can refuse the order.',
      ],
      [
        'Can I return my order later?',
        <>
          Yes, you can return the complete order within 7 days of delivery. See the{' '}
          <Link href="/return-policy" className="underline underline-offset-4">
            return policy
          </Link>
          .
        </>,
      ],
    ],
  },
];

export default async function FaqPage() {
  const topics = topicsOf(await getSettings());
  return (
    <TrustPage title="Frequently asked questions">
      {topics.map(({ title, questions }) => (
        <section key={title}>
          <h2 className="heading-sm">{title}</h2>
          {questions.map(([question, answer]) => (
            <Accordion key={question} title={question}>
              <p>{answer}</p>
            </Accordion>
          ))}
        </section>
      ))}
    </TrustPage>
  );
}
