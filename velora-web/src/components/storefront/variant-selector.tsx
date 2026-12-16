import type { ReactNode } from 'react';
import { colorsOf, findVariant, sizesOf } from '@/lib/variants';
import type { StorefrontVariant } from '@/types/storefront';
import { ColorSwatch } from './color-swatch';

// A diagonal line from corner to corner.
const STRUCK =
  'linear-gradient(to top right, transparent calc(50% - 0.5px), var(--color-ink-muted) calc(50% - 0.5px), var(--color-ink-muted) calc(50% + 0.5px), transparent calc(50% + 0.5px))';

export function VariantSelector({
  variants,
  colorId,
  sizeId,
  onColorChange,
  onSizeChange,
  sizeGuide,
}: {
  variants: StorefrontVariant[];
  colorId: number | null;
  sizeId: number | null;
  onColorChange: (colorId: number) => void;
  onSizeChange: (sizeId: number) => void;
  /** Goes next to the size label. */
  sizeGuide?: ReactNode;
}) {
  const colors = colorsOf(variants);
  const sizes = sizesOf(variants);
  const colorName = colors.find(({ id }) => id === colorId)?.name;
  const sizeName = sizes.find(({ id }) => id === sizeId)?.name;

  return (
    <div className="space-y-6">
      <div role="group" aria-label="Color">
        <p className="label-micro">
          Color:{' '}
          <span className="font-medium tracking-normal text-ink-soft normal-case">{colorName}</span>
        </p>
        <div className="mt-1 -ml-1.5 flex flex-wrap">
          {colors.map(({ id, name, hexCode }) => (
            <ColorSwatch
              key={id}
              name={name}
              hexCode={hexCode}
              selected={id === colorId}
              onSelect={() => onColorChange(id)}
            />
          ))}
        </div>
      </div>
      <div role="group" aria-label="Size">
        <div className="flex min-h-11 items-center justify-between">
          <p className="label-micro">
            Size:{' '}
            <span className="font-medium tracking-normal text-ink-soft normal-case">
              {sizeName ?? 'Select a size'}
            </span>
          </p>
          {sizeGuide}
        </div>
        <div className="flex flex-wrap gap-2">
          {sizes.map(({ id, name }) => {
            const available = findVariant(variants, colorId, id)?.inStock ?? false;
            return (
              <button
                key={id}
                type="button"
                aria-label={available ? `Select size ${name}` : `Size ${name}, not available`}
                aria-pressed={id === sizeId}
                aria-disabled={!available || undefined}
                onClick={() => available && onSizeChange(id)}
                style={available ? undefined : { backgroundImage: STRUCK }}
                className="h-12 min-w-14 rounded-sm border border-line bg-surface px-4 text-sm font-medium transition-colors hover:border-ink aria-disabled:cursor-not-allowed aria-disabled:border-line aria-disabled:bg-subtle aria-disabled:text-ink-muted aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-canvas"
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
