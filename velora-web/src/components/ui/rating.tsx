const STARS = '★★★★★';

export function Rating({ value, count }: { value: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span role="img" aria-label={`${value} out of 5 stars`} className="relative leading-none">
        <span className="text-ink-muted/35">{STARS}</span>
        <span
          className="absolute inset-y-0 left-0 overflow-hidden text-gold-dark"
          style={{ width: `${(value / 5) * 100}%` }}
        >
          {STARS}
        </span>
      </span>
      {count !== undefined && <span className="text-ink-soft">({count})</span>}
    </span>
  );
}
