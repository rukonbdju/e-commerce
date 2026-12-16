'use client';

import { PageHeader } from '@/components/admin/common';
import { RecordManager } from '@/components/admin/record-manager';
import type { RecordField } from '@/components/admin/record-modal';
import { placeName, ZoneDistricts } from '@/components/admin/zone-districts';
import { formatBDT } from '@/lib/formatters';
import type { DeliveryZone } from '@/types/commerce';

const FIELDS: RecordField[] = [
  { name: 'name', label: 'Name' },
  { name: 'chargeBdt', label: 'Delivery charge (৳)', type: 'number' },
  {
    name: 'estimatedDays',
    label: 'Estimated time',
    hint: 'Such as 1-2 Business Days.',
    blank: null,
  },
  {
    name: 'isDefaultOutside',
    label: 'Use for all places that are in no zone',
    type: 'checkbox',
    initial: false,
  },
  { name: 'isActive', label: 'Active', type: 'checkbox' },
];

const covers = ({ districts, isDefaultOutside }: DeliveryZone) =>
  [...districts.map(placeName), ...(isDefaultOutside ? ['All other places'] : [])].join('; ') ||
  '–';

export default function DeliveryZonesPage() {
  return (
    <>
      <PageHeader title="Delivery zones" description="What delivery costs, by district." />
      <RecordManager<DeliveryZone>
        noun="delivery zone"
        path="/admin/delivery-zones"
        empty="No delivery zones yet. Checkout needs at least one."
        columns={[
          { label: 'Name', render: ({ name }) => name },
          { label: 'Charge', render: ({ chargeBdt }) => formatBDT(chargeBdt) },
          { label: 'Estimated time', render: ({ estimatedDays }) => estimatedDays ?? '–' },
          { label: 'Covers', render: covers },
        ]}
        fields={() => FIELDS}
        renderModalExtra={(zone, reload) => <ZoneDistricts zone={zone} onChanged={reload} />}
      />
    </>
  );
}
