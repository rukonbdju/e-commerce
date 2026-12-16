import type { StorefrontColor } from '@/types/storefront';

const MAX_DOTS = 4;

/** The colors a product comes in, for product cards. */
export function ColorDots({ colors }: { colors: StorefrontColor[] }) {
  if (colors.length === 0) return null;
  const hidden = colors.length - MAX_DOTS;
  return (
    <div
      role="img"
      aria-label={`Colors: ${colors.map(({ name }) => name).join(', ')}`}
      className="flex items-center gap-1.5"
    >
      {colors.slice(0, MAX_DOTS).map(({ id, hexCode }) => (
        <span
          key={id}
          className="size-3.5 rounded-full border border-ink/20"
          style={{ backgroundColor: hexCode }}
        />
      ))}
      {hidden > 0 && <span className="text-xs leading-3 text-ink-soft">+{hidden}</span>}
    </div>
  );
}

export function ColorSwatch({
  name,
  hexCode,
  selected,
  onSelect,
}: {
  name: string;
  hexCode: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`Select color ${name}`}
      aria-pressed={selected}
      title={name}
      onClick={onSelect}
      className="group grid size-11 place-items-center rounded-full"
    >
      <span className="rounded-full border border-transparent p-0.5 group-hover:border-ink-muted group-aria-pressed:border-ink">
        <span
          className="block size-8 rounded-full border border-ink/20"
          style={{ backgroundColor: hexCode }}
        />
      </span>
    </button>
  );
}
