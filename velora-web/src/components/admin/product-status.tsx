'use client';

import { SelectField } from '@/components/ui/field';
import { formatEnum } from '@/lib/formatters';
import { PRODUCT_STATUSES, type ProductStatus } from '@/types/catalog';

export const STATUS_OPTIONS = PRODUCT_STATUSES.map((value) => ({
  value,
  label: formatEnum(value),
}));

export function ProductStatusSelect({
  name,
  status,
  disabled,
  onChange,
}: {
  name: string;
  status: ProductStatus;
  disabled: boolean;
  onChange: (status: ProductStatus) => void;
}) {
  return (
    <SelectField
      label={`Status of ${name}`}
      hideLabel
      value={status}
      disabled={disabled}
      options={STATUS_OPTIONS}
      onChange={({ target }) => onChange(target.value as ProductStatus)}
    />
  );
}
