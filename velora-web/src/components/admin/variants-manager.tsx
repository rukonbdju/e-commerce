'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckboxField, TextField } from '@/components/ui/field';
import { useAction } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import type { Product, ProductVariant } from '@/types/catalog';
import { AdjustStockModal } from './adjust-stock-modal';
import { Swatch, Table } from './common';
import { VariantGenerator } from './variant-generator';
import { confirmAction } from '@/store/confirm';

export function VariantsManager({
  product,
  onChanged,
}: {
  product: Product;
  onChanged: () => void;
}) {
  const [adjusting, setAdjusting] = useState<ProductVariant | null>(null);
  return (
    <div className="space-y-6">
      {product.variants.length > 0 && (
        <Table
          label="Variants"
          dense
          head={[
            'Variant',
            'SKU',
            'Price (৳)',
            'Sale price (৳)',
            'Weight (g)',
            'Low-stock level',
            'Stock',
            'Active',
            <span key="actions" className="sr-only">
              Actions
            </span>,
          ]}
        >
          {product.variants.map((variant) => (
            <VariantRow
              key={variant.id}
              variant={variant}
              onAdjust={() => setAdjusting(variant)}
              onChanged={onChanged}
            />
          ))}
        </Table>
      )}
      <VariantGenerator product={product} onSaved={onChanged} />
      {adjusting && (
        <AdjustStockModal
          variant={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={() => {
            setAdjusting(null);
            onChanged();
          }}
        />
      )}
    </div>
  );
}

const toValues = (variant: ProductVariant) => ({
  sku: variant.sku,
  price: String(variant.price),
  salePrice: String(variant.salePrice ?? ''),
  weightGrams: String(variant.weightGrams ?? ''),
  lowStockThreshold: String(variant.lowStockThreshold),
  isActive: variant.isActive,
});

type Values = ReturnType<typeof toValues>;

const NUMBERS = [
  ['price', 'Price'],
  ['salePrice', 'Sale price'],
  ['weightGrams', 'Weight'],
  ['lowStockThreshold', 'Low-stock level'],
] as const;

/** Blank clears a number; the API rejects that for the ones it requires. */
const toNumber = (text: string) => (text.trim() === '' ? null : Number(text));

function VariantRow({
  variant,
  onAdjust,
  onChanged,
}: {
  variant: ProductVariant;
  onAdjust: () => void;
  onChanged: () => void;
}) {
  // The last saved values and what was typed since.
  const [saved, setSaved] = useState(() => toValues(variant));
  const [values, setValues] = useState(saved);
  const { busy, error, fields, run } = useAction();

  const isDirty = JSON.stringify(values) !== JSON.stringify(saved);
  const path = `/admin/products/${variant.productId}/variants/${variant.id}`;
  const title = `${variant.color.name} / ${variant.size.name}`;
  const edit = (changes: Partial<Values>) => setValues({ ...values, ...changes });

  const save = () =>
    run(async () => {
      const { data } = await api.patch<ProductVariant>(path, {
        sku: values.sku,
        isActive: values.isActive,
        ...Object.fromEntries(NUMBERS.map(([name]) => [name, toNumber(values[name])])),
      });
      setSaved(toValues(data));
      setValues(toValues(data));
      onChanged();
    });

  async function remove() {
    if (
      !(await confirmAction({
        title: `Delete ${variant.sku}?`,
        text: 'This cannot be undone.',
        action: 'Delete',
      }))
    )
      return;
    void run(async () => {
      await api.delete(path);
      onChanged();
    });
  }

  const isLow = variant.stockQuantity <= variant.lowStockThreshold;

  return (
    <tr className="align-top">
      <td className="min-w-32">
        <span className="flex items-center gap-2">
          <Swatch hexCode={variant.color.hexCode} />
          {title}
        </span>
        {error && (
          <p role="alert" className="text-xs text-danger">
            {error.message}
          </p>
        )}
      </td>
      <td className="min-w-44">
        <TextField
          label={`SKU of ${title}`}
          hideLabel
          value={values.sku}
          error={fields.sku}
          disabled={busy}
          onChange={({ target }) => edit({ sku: target.value })}
        />
      </td>
      {NUMBERS.map(([name, label]) => (
        <td key={name} className="min-w-24">
          <TextField
            label={`${label} of ${title}`}
            hideLabel
            type="number"
            min={0}
            value={values[name]}
            error={fields[name]}
            disabled={busy}
            onChange={({ target }) => edit({ [name]: target.value })}
          />
        </td>
      ))}
      <td className="whitespace-nowrap">
        <Badge tone={variant.stockQuantity === 0 ? 'danger' : isLow ? 'warning' : 'success'}>
          {variant.stockQuantity}
        </Badge>
        <Button
          variant="link"
          className="ml-1"
          aria-label={`Adjust stock of ${title}`}
          onClick={onAdjust}
        >
          Adjust
        </Button>
      </td>
      <td>
        <CheckboxField
          label={`${title} is active`}
          hideLabel
          look="switch"
          checked={values.isActive}
          disabled={busy}
          onChange={({ target }) => edit({ isActive: target.checked })}
        />
      </td>
      <td className="whitespace-nowrap">
        <Button
          variant="secondary"
          aria-label={`Save ${title}`}
          disabled={busy || !isDirty}
          onClick={() => void save()}
        >
          Save
        </Button>
        <Button
          variant="ghost"
          className="text-danger! not-disabled:hover:bg-danger/10!"
          aria-label={`Delete ${title}`}
          disabled={busy}
          onClick={() => void remove()}
        >
          Delete
        </Button>
      </td>
    </tr>
  );
}
