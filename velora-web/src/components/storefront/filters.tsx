'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Accordion } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { CheckboxField, SelectField, TextField } from '@/components/ui/field';
import { Icon } from '@/components/ui/icons';
import { useQuery } from '@/hooks/use-api';
import { formatEnum } from '@/lib/formatters';
import {
  clearFilters,
  listingHref,
  SORTS,
  toFilterValue,
  toggleValue,
  toQuery,
  withFilters,
  type ListFilter,
  type ListingFilters,
  type Sort,
} from '@/lib/listing';
import { GENDERS } from '@/types/catalog';
import type { AgeGroupSummary, Facets } from '@/types/storefront';

export interface FiltersProps {
  /** The page without its filters, such as `/categories/kids`. */
  basePath: string;
  /** What the page is about, such as one category; not shown as a filter. */
  scope: ListingFilters;
  filters: ListingFilters;
  facets: Facets;
  ageGroups: AgeGroupSummary[];
}

interface Choice {
  value: string;
  label: string;
  swatch?: string;
}

/** One choice per value, as two size groups can have a size with the same name. */
const choicesOf = (items: { name: string; hexCode?: string }[]): Choice[] =>
  [...new Map(items.map((item) => [item.name, item])).values()].map(({ name, hexCode }) => ({
    value: toFilterValue(name),
    label: name,
    swatch: hexCode,
  }));

function PriceField({
  label,
  value,
  placeholder,
  onCommit,
}: {
  label: string;
  value?: number;
  placeholder?: number | null;
  onCommit: (price?: number) => void;
}) {
  const [text, setText] = useState(value?.toString() ?? '');
  function commit() {
    const price = /^\d{1,8}$/.test(text) ? Number(text) : undefined;
    setText(price?.toString() ?? '');
    if (price !== value) onCommit(price);
  }
  return (
    <TextField
      label={label}
      inputMode="numeric"
      placeholder={placeholder?.toString()}
      value={text}
      onChange={({ target }) => setText(target.value)}
      onBlur={commit}
      onKeyDown={({ key }) => key === 'Enter' && commit()}
    />
  );
}

/** @param onChange also gets a name for the control that changed */
function FilterFields({
  scope,
  filters,
  facets,
  ageGroups,
  onChange,
}: Omit<FiltersProps, 'basePath'> & {
  onChange: (filters: ListingFilters, control: string) => void;
}) {
  /** Short names, such as sizes, sit side by side as buttons. */
  const chips = (title: string, name: ListFilter, choices: Choice[]): ReactNode =>
    choices.length > 0 &&
    !scope[name] && (
      <Accordion title={title} defaultOpen>
        <ul className="flex flex-wrap gap-2">
          {choices.map(({ value, label }) => (
            <li key={value}>
              <label className="relative grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-sm border border-line bg-surface px-3 text-sm text-ink transition-colors hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-canvas has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold-dark lg:min-h-9">
                <input
                  type="checkbox"
                  className="absolute inset-0 cursor-pointer opacity-0"
                  checked={filters[name]?.includes(value) ?? false}
                  onChange={() => onChange(toggleValue(filters, name, value), `${name}-${value}`)}
                  data-control={`${name}-${value}`}
                />
                {label}
              </label>
            </li>
          ))}
        </ul>
      </Accordion>
    );
  const checkboxes = (
    title: string,
    name: ListFilter,
    choices: Choice[],
    columns = '',
  ): ReactNode =>
    choices.length > 0 &&
    !scope[name] && (
      <Accordion title={title} defaultOpen>
        <ul className={columns}>
          {choices.map(({ value, label, swatch }) => (
            <li key={value} className="flex items-center gap-2">
              <CheckboxField
                label={label}
                checked={filters[name]?.includes(value) ?? false}
                onChange={() => onChange(toggleValue(filters, name, value), `${name}-${value}`)}
                data-control={`${name}-${value}`}
              />
              {swatch && (
                <span
                  aria-hidden
                  className="size-4 rounded-full border border-ink/20"
                  style={{ backgroundColor: swatch }}
                />
              )}
            </li>
          ))}
        </ul>
      </Accordion>
    );
  const flag = (label: string, name: 'inStock' | 'onSale') => (
    <CheckboxField
      label={label}
      checked={filters[name] ?? false}
      onChange={({ target }) =>
        onChange(withFilters(filters, { [name]: target.checked || undefined }), name)
      }
      data-control={name}
    />
  );
  const { min, max } = facets.price;

  return (
    <div>
      <div className="flex flex-col border-b border-line py-2">
        {flag('In stock only', 'inStock')}
        {flag('On sale', 'onSale')}
      </div>
      {checkboxes(
        'Age group',
        'ageGroup',
        ageGroups.map(({ name, slug }) => ({ value: slug, label: name })),
        'grid grid-cols-2',
      )}
      {!scope.category && facets.categories.length > 0 && (
        <Accordion title="Category" defaultOpen>
          <SelectField
            label="Category"
            hideLabel
            value={filters.category ?? ''}
            onChange={({ target }) =>
              onChange(withFilters(filters, { category: target.value || undefined }), 'category')
            }
            data-control="category"
            options={[
              { value: '', label: 'All categories' },
              // A link from elsewhere may use a category above these.
              ...(filters.category &&
              !facets.categories.some(({ slug }) => slug === filters.category)
                ? [{ value: filters.category, label: formatEnum(filters.category) }]
                : []),
              ...facets.categories.map(({ name, slug }) => ({ value: slug, label: name })),
            ]}
          />
        </Accordion>
      )}
      {checkboxes(
        'Gender',
        'gender',
        GENDERS.map((gender) => ({ value: gender, label: formatEnum(gender) })),
        'grid grid-cols-2',
      )}
      {chips('Size', 'size', choicesOf(facets.sizes))}
      {checkboxes('Color', 'color', choicesOf(facets.colors), 'grid grid-cols-2')}
      <Accordion title="Price (৳)" defaultOpen>
        <div className="grid grid-cols-2 gap-3">
          <PriceField
            key={`min-${filters.minPrice}`}
            label="From"
            value={filters.minPrice}
            placeholder={min === null ? null : Math.floor(min)}
            onCommit={(minPrice) => onChange(withFilters(filters, { minPrice }), '')}
          />
          <PriceField
            key={`max-${filters.maxPrice}`}
            label="To"
            value={filters.maxPrice}
            placeholder={max === null ? null : Math.ceil(max)}
            onCommit={(maxPrice) => onChange(withFilters(filters, { maxPrice }), '')}
          />
        </div>
      </Accordion>
      {checkboxes(
        'Brand',
        'brand',
        facets.brands.map(({ name, slug }) => ({ value: slug, label: name })),
      )}
    </div>
  );
}

// The plain and the filtered page are separate routes, so the first filter replaces the
// sidebar. This remembers which control to give the focus back to.
let lastControl = '';

/** The desktop filters, which apply at once. */
export function FilterSidebar({ basePath, ...fields }: FiltersProps) {
  const router = useRouter();
  const sidebar = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!lastControl) return;
    const control = `[data-control="${CSS.escape(lastControl)}"]`;
    sidebar.current?.querySelector<HTMLElement>(control)?.focus({ preventScroll: true });
    lastControl = '';
  }, []);

  return (
    <aside ref={sidebar} aria-label="Filters" className="hidden lg:block">
      <h2 className="flex min-h-12 items-center gap-2 border-b border-line label-micro">
        <Icon name="filter" className="size-4" />
        Filters
      </h2>
      <FilterFields
        {...fields}
        onChange={(filters, control) => {
          lastControl = control;
          router.push(listingHref(basePath, filters), { scroll: false });
        }}
      />
    </aside>
  );
}

function FilterDrawer({ basePath, onClose, ...fields }: FiltersProps & { onClose: () => void }) {
  const router = useRouter();
  const [draft, setDraft] = useState(fields.filters);
  const { meta } = useQuery('/products', { ...toQuery({ ...draft, ...fields.scope }), limit: 1 });
  const total = meta?.total;

  return (
    <Drawer
      title="Filters"
      side="bottom"
      onClose={onClose}
      footer={
        <div className="flex gap-3">
          <Button size="md" variant="secondary" onClick={() => setDraft(clearFilters(draft))}>
            Clear
          </Button>
          <Button
            size="md"
            className="grow"
            onClick={() => {
              onClose();
              router.push(listingHref(basePath, draft), { scroll: false });
            }}
          >
            <span aria-live="polite">
              Show {total ?? ''} {total === 1 ? 'result' : 'results'}
            </span>
          </Button>
        </div>
      }
    >
      <FilterFields {...fields} filters={draft} onChange={setDraft} />
    </Drawer>
  );
}

/** The filter button for small screens, and the order for all. */
export function ListingToolbar({ activeCount, ...props }: FiltersProps & { activeCount: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { basePath, filters } = props;

  return (
    <>
      <Button size="md" variant="secondary" className="lg:hidden" onClick={() => setOpen(true)}>
        <Icon name="filter" className="size-4" />
        Filters{activeCount > 0 && ` (${activeCount})`}
      </Button>
      <div className="ml-auto w-44">
        <SelectField
          label="Sort by"
          hideLabel
          size="md"
          value={filters.sort ?? (filters.q ? '' : 'newest')}
          onChange={({ target }) =>
            router.push(
              listingHref(
                basePath,
                withFilters(filters, { sort: (target.value || undefined) as Sort | undefined }),
              ),
              { scroll: false },
            )
          }
          options={filters.q ? [{ value: '', label: 'Best match' }, ...SORTS] : SORTS}
        />
      </div>
      {open && <FilterDrawer {...props} onClose={() => setOpen(false)} />}
    </>
  );
}
