'use client';

import { PageHeader } from '@/components/admin/common';
import { RecordImage } from '@/components/admin/record-image';
import { RecordManager } from '@/components/admin/record-manager';
import { categoryOptions, flattenCategories, subtreeIds } from '@/lib/admin-catalog';
import type { Category } from '@/types/catalog';

export default function CategoriesPage() {
  return (
    <>
      <PageHeader title="Categories" description="How customers browse the shop." />
      <RecordManager<Category & { depth?: number }>
        noun="category"
        path="/admin/categories"
        empty="No categories yet. Add one to start creating products."
        arrange={flattenCategories}
        columns={[
          {
            label: 'Name',
            render: ({ name, depth = 0 }) => (
              <span style={{ paddingLeft: `${depth * 1.5}rem` }}>
                {depth > 0 && <span aria-hidden>↳ </span>}
                {name}
              </span>
            ),
          },
          { label: 'Slug', render: ({ slug }) => slug },
          { label: 'Picture', render: ({ imageUrl }) => (imageUrl ? 'Yes' : 'No') },
          { label: 'Sort order', render: ({ sortOrder }) => sortOrder },
        ]}
        fields={(record, all) => {
          const excluded = record ? subtreeIds(all, record.id) : new Set<number>();
          return [
            { name: 'name', label: 'Name' },
            {
              name: 'slug',
              label: 'Slug',
              hint: 'Used in the page address. Optional.',
            },
            {
              name: 'parentId',
              label: 'Parent category',
              type: 'select',
              numeric: true,
              blank: null,
              options: [
                { value: '', label: 'None (top level)' },
                ...categoryOptions(all).filter(({ value }) => !excluded.has(value)),
              ],
            },
            { name: 'description', label: 'Description', type: 'textarea', blank: null },
            { name: 'sortOrder', label: 'Sort order', type: 'number', initial: '0' },
            { name: 'isActive', label: 'Active', type: 'checkbox' },
          ];
        }}
        renderModalExtra={({ id, imageUrl }, reload) => (
          <RecordImage
            path={`/admin/categories/${id}/image`}
            imageUrl={imageUrl}
            label="picture"
            hint="Square, shown on the home page."
            onChanged={reload}
          />
        )}
      />
    </>
  );
}
