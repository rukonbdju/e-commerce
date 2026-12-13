import { formatBDT } from '@/lib/formatters';

export function Price({
  price,
  salePrice,
  size = 'sm',
}: {
  price: number;
  salePrice: number | null;
  size?: 'sm' | 'lg';
}) {
  const main = size === 'lg' ? 'price-lg' : 'price-sm';
  if (salePrice === null) return <p className={main}>{formatBDT(price)}</p>;
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className={`${main} text-danger`}>
        <span className="sr-only">Sale price </span>
        {formatBDT(salePrice)}
      </span>
      <s className="price-sm text-ink-soft">
        <span className="sr-only">Regular price </span>
        {formatBDT(price)}
      </s>
    </p>
  );
}
