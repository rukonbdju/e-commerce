'use client';

import { PageHeader } from '@/components/admin/common';
import { RecordManager } from '@/components/admin/record-manager';
import type { RecordField } from '@/components/admin/record-modal';
import { formatBDT, formatDateTime } from '@/lib/formatters';
import type { Coupon } from '@/types/commerce';

const FIELDS: RecordField[] = [
  { name: 'code', label: 'Code', hint: 'Letters, digits, hyphens and underscores.' },
  {
    name: 'discountType',
    label: 'Discount type',
    type: 'select',
    initial: 'PERCENTAGE',
    options: [
      { value: 'PERCENTAGE', label: 'Percentage' },
      { value: 'FIXED', label: 'Fixed amount (৳)' },
    ],
  },
  { name: 'discountValue', label: 'Discount', type: 'number', hint: 'In percent or in ৳.' },
  {
    name: 'maxDiscountCap',
    label: 'Maximum discount (৳)',
    type: 'number',
    blank: null,
    hint: 'Only for percentages. Leave blank for no maximum.',
  },
  { name: 'minOrderValue', label: 'Minimum order (৳)', type: 'number', initial: '0' },
  {
    name: 'maxUses',
    label: 'Usage limit',
    type: 'number',
    blank: null,
    hint: 'Orders in total. Leave blank for no limit.',
  },
  { name: 'startsAt', label: 'Starts', type: 'datetime-local', hint: 'Dhaka time.' },
  { name: 'expiresAt', label: 'Ends', type: 'datetime-local', hint: 'Dhaka time.' },
  { name: 'isActive', label: 'Active', type: 'checkbox' },
];

function describeDiscount({ discountType, discountValue, maxDiscountCap }: Coupon): string {
  if (discountType === 'FIXED') return formatBDT(discountValue);
  const cap = maxDiscountCap === null ? '' : `, up to ${formatBDT(maxDiscountCap)}`;
  return `${discountValue}%${cap}`;
}

export default function CouponsPage() {
  return (
    <>
      <PageHeader title="Coupons" description="Discount codes for the checkout." />
      <RecordManager<Coupon>
        noun="coupon"
        path="/admin/coupons"
        empty="No coupons yet."
        titleOf={({ code }) => code}
        columns={[
          { label: 'Code', render: ({ code }) => code },
          { label: 'Discount', render: describeDiscount },
          { label: 'Minimum order', render: ({ minOrderValue }) => formatBDT(minOrderValue) },
          {
            label: 'Used',
            render: ({ usedCount, maxUses }) =>
              maxUses === null ? usedCount : `${usedCount} / ${maxUses}`,
          },
          { label: 'Ends', render: ({ expiresAt }) => formatDateTime(expiresAt) },
        ]}
        fields={() => FIELDS}
      />
    </>
  );
}
