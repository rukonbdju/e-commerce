import { formatBDT, formatDate } from '@/lib/formatters';
import type { AdminOrder } from '@/types/order';

/** Appears only on paper, A4 or thermal. */
export function OrderInvoice({ order }: { order: AdminOrder }) {
  const { store, address, deliveryCharge } = order;
  const contact = [store.storeAddress, store.supportPhone, store.supportEmail].filter(Boolean);
  const courier = [order.courierName, order.trackingCode].filter(Boolean);
  return (
    <article aria-label="Invoice" className="hidden text-sm text-black print:block">
      <header className="flex flex-wrap justify-between gap-x-8 gap-y-2 border-b border-black pb-3">
        <div>
          <p className="text-xl font-semibold tracking-widest">{store.storeName}</p>
          <p className="text-xs">{contact.join(' · ')}</p>
        </div>
        <div>
          <h1 className="font-semibold">Invoice / Packing slip</h1>
          <p>{order.orderNumber}</p>
          <p>{formatDate(order.createdAt)}</p>
        </div>
      </header>

      <section className="py-3">
        <h2 className="font-semibold">Deliver to</h2>
        <p>{address.recipientName}</p>
        <p className="font-semibold">{address.phone}</p>
        <p>
          {address.streetAddress}, {address.area}, {address.district}
          {address.postalCode && ` ${address.postalCode}`}, {address.division}
        </p>
        {order.customerNote && <p>Note: {order.customerNote}</p>}
        {courier.length > 0 && <p>Courier: {courier.join(', ')}</p>}
      </section>

      <table className="w-full border-y border-black [&_td]:py-1.5 [&_td]:align-top [&_th]:py-1.5">
        <thead className="border-b border-black text-left">
          <tr>
            <th scope="col">Item</th>
            <th scope="col" className="px-2 text-right">
              Qty
            </th>
            <th scope="col" className="text-right">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id} className="break-inside-avoid">
              <td>
                {item.productNameSnapshot}
                <span className="block text-xs">
                  {item.sizeSnapshot}, {item.colorSnapshot}, SKU {item.skuSnapshot}
                </span>
                <span className="block text-xs">{formatBDT(item.unitPrice)} each</span>
              </td>
              <td className="px-2 text-right">{item.quantity}</td>
              <td className="text-right">{formatBDT(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="ml-auto max-w-64 space-y-1 py-3">
        <Line label="Subtotal" value={formatBDT(order.subtotal)} />
        {order.discountAmount > 0 && (
          <Line label="Discount" value={`-${formatBDT(order.discountAmount)}`} />
        )}
        <Line label="Delivery" value={deliveryCharge > 0 ? formatBDT(deliveryCharge) : 'Free'} />
        <Line label="Total (VAT included)" value={formatBDT(order.totalPayable)} />
      </dl>

      <p className="break-inside-avoid border-2 border-black p-3 text-center text-lg font-bold">
        {order.isCashCollected
          ? `CASH ON DELIVERY — PAID: ${formatBDT(order.cashCollectedAmount ?? 0)}`
          : `CASH ON DELIVERY — AMOUNT DUE: ${formatBDT(order.totalPayable)}`}
      </p>
    </article>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
