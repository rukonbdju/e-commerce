import type { Metadata } from 'next';
import { OrderConfirmation } from '@/components/storefront/order-confirmation';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Order Confirmation',
  robots: { index: false, follow: false },
};

export default async function OrderConfirmationPage({
  params,
}: PageProps<'/order-confirmation/[orderNumber]'>) {
  const { orderNumber } = await params;
  return (
    <div className="container-page py-8 lg:py-12">
      <div className="mx-auto max-w-2xl">
        <OrderConfirmation orderNumber={orderNumber} />
      </div>
    </div>
  );
}
