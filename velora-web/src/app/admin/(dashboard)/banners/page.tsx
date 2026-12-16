'use client';

import Image from 'next/image';
import { PageHeader } from '@/components/admin/common';
import { RecordImage } from '@/components/admin/record-image';
import { RecordManager } from '@/components/admin/record-manager';
import type { RecordField } from '@/components/admin/record-modal';
import { imagekitLoader } from '@/lib/imagekit';
import type { AdminBanner } from '@/types/storefront';

const FIELDS: RecordField[] = [
  {
    name: 'name',
    label: 'What the banner says',
    hint: 'Such as “Winter sale, up to 40% off”. Read aloud to customers who cannot see it.',
  },
  {
    name: 'link',
    label: 'Page it opens',
    hint: 'An address in this shop, such as /categories/shoes or /search?onSale=true.',
  },
  { name: 'sortOrder', label: 'Sort order', type: 'number', initial: '0' },
  { name: 'isActive', label: 'Active', type: 'checkbox' },
];

export default function BannersPage() {
  return (
    <>
      <PageHeader
        title="Banners"
        description="The pictures at the top of the home page. With two or more, they slide."
      />
      <RecordManager<AdminBanner>
        noun="banner"
        path="/admin/banners"
        empty="No banners yet. The home page starts with the categories until you add one."
        editAfterAdding
        columns={[
          {
            label: 'Picture',
            render: ({ imageUrl }) =>
              imageUrl ? (
                <Image
                  loader={imagekitLoader}
                  src={imageUrl}
                  alt=""
                  width={160}
                  height={50}
                  className="h-12.5 w-40 rounded bg-subtle object-cover"
                />
              ) : (
                <span className="text-danger">Missing, so not shown</span>
              ),
          },
          { label: 'Says', render: ({ name }) => name },
          { label: 'Opens', render: ({ link }) => link },
          {
            label: 'Phone picture',
            render: ({ mobileImageUrl }) => (mobileImageUrl ? 'Yes' : 'No'),
          },
          { label: 'Sort order', render: ({ sortOrder }) => sortOrder },
        ]}
        fields={() => FIELDS}
        renderModalExtra={({ id, imageUrl, mobileImageUrl }, reload) => (
          <>
            <RecordImage
              path={`/admin/banners/${id}/image`}
              imageUrl={imageUrl}
              label="main picture"
              hint="1920 × 600 pixels."
              onChanged={reload}
            />
            <RecordImage
              path={`/admin/banners/${id}/mobile-image`}
              imageUrl={mobileImageUrl}
              label="phone picture"
              hint="1200 × 800 pixels. Phones use these once every active banner has one."
              onChanged={reload}
            />
          </>
        )}
      />
    </>
  );
}
