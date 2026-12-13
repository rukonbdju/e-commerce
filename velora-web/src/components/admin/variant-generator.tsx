'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CheckboxField, TextField } from '@/components/ui/field';
import { useQuery } from '@/hooks/use-api';
import { missingVariants, type VariantPair } from '@/lib/admin-catalog';
import { api, ApiError } from '@/lib/api-client';
import { formatEnum } from '@/lib/formatters';
import { SIZE_GROUPS, type Color, type Product, type Size } from '@/types/catalog';
import { Card, ErrorMessage, Swatch, Table } from './common';

interface Draft extends VariantPair {
  price: string;
  salePrice: string;
  weightGrams: string;
  stockQuantity: string;
  error?: string;
}

const COLUMNS = [
  ['sku', 'SKU', 'min-w-48'],
  ['price', 'Price', 'min-w-24'],
  ['salePrice', 'Sale price', 'min-w-24'],
  ['weightGrams', 'Weight', 'min-w-24'],
  ['stockQuantity', 'Opening stock', 'min-w-24'],
] as const;

const numberOr = <T,>(text: string, blank: T) => (text.trim() === '' ? blank : Number(text));

function toggle(set: ReadonlySet<number>, id: number): Set<number> {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
}

/** Names the column, since the messages of a row appear together. */
const describe = ({ message, fields }: ApiError) =>
  Object.entries(fields)
    .map(([field, text]) => {
      const label = COLUMNS.find(([name]) => name === field)?.[1];
      return label && /^This (must|should) /.test(text) ? `${label} ${text.slice(5)}.` : text;
    })
    .join(' ') || message;

/** Offline, logged out, rate limited or server trouble: every other row would fail too. */
const stopsAll = ({ status }: ApiError) =>
  status === 0 || status === 401 || status === 429 || status >= 500;

/** Creates many variants at once from the chosen colors and sizes. */
export function VariantGenerator({ product, onSaved }: { product: Product; onSaved: () => void }) {
  const colors = useQuery<Color[]>('/admin/attributes/colors');
  const sizes = useQuery<Size[]>('/admin/attributes/sizes');
  const [colorIds, setColorIds] = useState<ReadonlySet<number>>(new Set());
  const [sizeIds, setSizeIds] = useState<ReadonlySet<number>>(new Set());
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [saving, setSaving] = useState(false);

  const activeColors = (colors.data ?? []).filter(({ isActive }) => isActive);
  const activeSizes = (sizes.data ?? []).filter(({ isActive }) => isActive);
  const pairs = missingVariants(
    product,
    activeColors.filter(({ id }) => colorIds.has(id)),
    activeSizes.filter(({ id }) => sizeIds.has(id)),
    [
      ...product.variants,
      ...drafts.map(({ color, size }) => ({ colorId: color.id, sizeId: size.id })),
    ],
  );

  function addDrafts() {
    const defaults = {
      price: String(product.basePrice),
      salePrice: '',
      weightGrams: '',
      stockQuantity: '0',
    };
    setDrafts([...drafts, ...pairs.map((pair) => ({ ...pair, ...defaults }))]);
    setColorIds(new Set());
    setSizeIds(new Set());
  }

  /** One request per row, so a duplicate SKU fails only its own row. */
  async function saveAll() {
    setSaving(true);
    const remaining: Draft[] = [];
    for (const [index, draft] of drafts.entries()) {
      try {
        await api.post(`/admin/products/${product.id}/variants`, {
          colorId: draft.color.id,
          sizeId: draft.size.id,
          sku: draft.sku,
          price: numberOr(draft.price, undefined),
          salePrice: numberOr(draft.salePrice, null),
          weightGrams: numberOr(draft.weightGrams, null),
          stockQuantity: numberOr(draft.stockQuantity, 0),
        });
      } catch (cause) {
        const error =
          cause instanceof ApiError ? cause : new ApiError(0, 'UNKNOWN', 'Could not save this.');
        remaining.push({ ...draft, error: describe(error) });
        if (stopsAll(error)) {
          remaining.push(...drafts.slice(index + 1));
          break;
        }
      }
    }
    setDrafts(remaining);
    setSaving(false);
    if (remaining.length < drafts.length) onSaved();
  }

  return (
    <Card className="space-y-4">
      <h2 className="font-semibold">Add variants</h2>
      <ErrorMessage
        error={colors.error ?? sizes.error ?? null}
        onRetry={() => {
          colors.reload();
          sizes.reload();
        }}
      />
      <fieldset>
        <legend className="text-sm font-medium">Colors</legend>
        {colors.data && activeColors.length === 0 && (
          <p className="text-sm text-ink-soft">No active colors. Add them under Attributes.</p>
        )}
        <div className="flex flex-wrap gap-x-5">
          {activeColors.map(({ id, name, hexCode }) => (
            <span key={id} className="flex items-center gap-2">
              <CheckboxField
                label={name}
                checked={colorIds.has(id)}
                onChange={() => setColorIds(toggle(colorIds, id))}
              />
              <Swatch hexCode={hexCode} />
            </span>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-medium">Sizes</legend>
        {SIZE_GROUPS.map((group) => {
          const members = activeSizes.filter(({ sizeGroup }) => sizeGroup === group);
          if (members.length === 0) return null;
          return (
            <div key={group} className="flex flex-wrap items-center gap-x-5">
              <span className="w-28 text-xs text-ink-soft">{formatEnum(group)}</span>
              {members.map(({ id, name }) => (
                <CheckboxField
                  key={id}
                  label={name}
                  checked={sizeIds.has(id)}
                  onChange={() => setSizeIds(toggle(sizeIds, id))}
                />
              ))}
            </div>
          );
        })}
      </fieldset>
      <Button variant="secondary" disabled={pairs.length === 0 || saving} onClick={addDrafts}>
        Generate {pairs.length || ''} {pairs.length === 1 ? 'variant' : 'variants'}
      </Button>

      {drafts.length > 0 && (
        <>
          <Table
            label="New variants"
            head={[
              'Variant',
              'SKU',
              'Price (৳)',
              'Sale price (৳)',
              'Weight (g)',
              'Opening stock',
              <span key="actions" className="sr-only">
                Actions
              </span>,
            ]}
          >
            {drafts.map((draft, index) => {
              const title = `${draft.color.name} / ${draft.size.name}`;
              return (
                <tr key={`${draft.color.id}-${draft.size.id}`}>
                  <td className="min-w-36">
                    {title}
                    {draft.error && (
                      <p role="alert" className="text-xs text-danger">
                        {draft.error}
                      </p>
                    )}
                  </td>
                  {COLUMNS.map(([name, label, width]) => (
                    <td key={name} className={width}>
                      <TextField
                        label={`${label} of ${title}`}
                        hideLabel
                        type={name === 'sku' ? 'text' : 'number'}
                        min={0}
                        value={draft[name]}
                        disabled={saving}
                        onChange={({ target }) =>
                          setDrafts(drafts.with(index, { ...draft, [name]: target.value }))
                        }
                      />
                    </td>
                  ))}
                  <td>
                    <Button
                      variant="link"
                      aria-label={`Discard ${title}`}
                      disabled={saving}
                      onClick={() => setDrafts(drafts.toSpliced(index, 1))}
                    >
                      Discard
                    </Button>
                  </td>
                </tr>
              );
            })}
          </Table>
          <Button disabled={saving} onClick={() => void saveAll()}>
            {saving ? 'Saving…' : `Save ${drafts.length} new`}
          </Button>
        </>
      )}
    </Card>
  );
}
