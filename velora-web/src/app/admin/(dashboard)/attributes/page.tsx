'use client';

import { useState } from 'react';
import { PageHeader, Swatch } from '@/components/admin/common';
import { RecordManager } from '@/components/admin/record-manager';
import type { RecordField } from '@/components/admin/record-modal';
import { Tabs } from '@/components/ui/tabs';
import { formatEnum } from '@/lib/formatters';
import { SIZE_GROUPS, type AgeGroup, type Brand, type Color, type Size } from '@/types/catalog';

const NAME: RecordField = { name: 'name', label: 'Name' };
const SLUG: RecordField = {
  name: 'slug',
  label: 'Slug',
  hint: 'Used in page addresses. Optional.',
};
const SORT_ORDER: RecordField = {
  name: 'sortOrder',
  label: 'Sort order',
  type: 'number',
  initial: '0',
};
const IS_ACTIVE: RecordField = { name: 'isActive', label: 'Active', type: 'checkbox' };

const AGE_GROUP_FIELDS: RecordField[] = [
  NAME,
  SLUG,
  { name: 'ageRangeLabel', label: 'Age range', hint: 'Such as 2-12 Years.', blank: null },
  SORT_ORDER,
  IS_ACTIVE,
];
const SIZE_FIELDS: RecordField[] = [
  NAME,
  {
    name: 'sizeGroup',
    label: 'Group',
    type: 'select',
    initial: SIZE_GROUPS[0],
    options: SIZE_GROUPS.map((value) => ({ value, label: formatEnum(value) })),
  },
  SORT_ORDER,
  IS_ACTIVE,
];
const COLOR_FIELDS: RecordField[] = [
  NAME,
  { name: 'hexCode', label: 'Color', type: 'color', initial: '#1a1a1a' },
  IS_ACTIVE,
];
const BRAND_FIELDS: RecordField[] = [NAME, SLUG, IS_ACTIVE];

const name = { label: 'Name', render: (record: { name: string }) => record.name };
const slug = { label: 'Slug', render: (record: { slug: string }) => record.slug };
const sortOrder = {
  label: 'Sort order',
  render: (record: { sortOrder: number }) => record.sortOrder,
};

type TabId = 'age-groups' | 'sizes' | 'colors' | 'brands';

export default function AttributesPage() {
  const [tab, setTab] = useState<TabId>('age-groups');
  return (
    <>
      <PageHeader
        title="Attributes"
        description="The age groups, sizes, colors and brands that products use."
      />
      <Tabs
        label="Attribute types"
        active={tab}
        onChange={setTab}
        tabs={[
          {
            id: 'age-groups',
            label: 'Age groups',
            content: (
              <RecordManager<AgeGroup>
                noun="age group"
                path="/admin/attributes/age-groups"
                empty="No age groups yet."
                columns={[
                  name,
                  { label: 'Age range', render: ({ ageRangeLabel }) => ageRangeLabel ?? '–' },
                  slug,
                  sortOrder,
                ]}
                fields={() => AGE_GROUP_FIELDS}
              />
            ),
          },
          {
            id: 'sizes',
            label: 'Sizes',
            content: (
              <RecordManager<Size>
                noun="size"
                path="/admin/attributes/sizes"
                empty="No sizes yet."
                columns={[
                  { label: 'Group', render: ({ sizeGroup }) => formatEnum(sizeGroup) },
                  name,
                  sortOrder,
                ]}
                fields={() => SIZE_FIELDS}
              />
            ),
          },
          {
            id: 'colors',
            label: 'Colors',
            content: (
              <RecordManager<Color>
                noun="color"
                path="/admin/attributes/colors"
                empty="No colors yet. Variants need at least one."
                columns={[
                  {
                    label: 'Name',
                    render: ({ name, hexCode }) => (
                      <span className="flex items-center gap-2">
                        <Swatch hexCode={hexCode} />
                        {name}
                      </span>
                    ),
                  },
                  { label: 'Hex code', render: ({ hexCode }) => hexCode },
                ]}
                fields={() => COLOR_FIELDS}
              />
            ),
          },
          {
            id: 'brands',
            label: 'Brands (optional)',
            content: (
              <RecordManager<Brand>
                noun="brand"
                path="/admin/attributes/brands"
                empty="No brands. Products do not need one."
                columns={[name, slug]}
                fields={() => BRAND_FIELDS}
              />
            ),
          },
        ]}
      />
    </>
  );
}
