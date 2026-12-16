'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ErrorMessage, ListState, PageHeader, Table } from '@/components/admin/common';
import { ProductStatusSelect, STATUS_OPTIONS } from '@/components/admin/product-status';
import { SearchBox } from '@/components/admin/search-box';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClass } from '@/components/ui/button';
import { Icon } from '@/components/ui/icons';
import { SelectField } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { useAction, useQuery } from '@/hooks/use-api';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { categoryOptions } from '@/lib/admin-catalog';
import { api } from '@/lib/api-client';
import { formatBDT } from '@/lib/formatters';
import { imagekitLoader } from '@/lib/imagekit';
import type { Category, ProductListItem } from '@/types/catalog';
import { confirmAction } from '@/store/confirm';

export default function ProductsPage() {
  const filters = useUrlFilters();
  const q = filters.get('q');
  const status = filters.get('status');
  const categoryId = filters.get('categoryId');
  const list = useQuery<ProductListItem[]>('/admin/products', {
    q,
    status,
    categoryId,
    page: filters.page,
  });
  const categories = useQuery<Category[]>('/admin/categories').data ?? [];
  const { busy, error, run } = useAction();

  async function change(request: () => Promise<unknown>) {
    await run(request);
    list.reload();
  }

  async function remove({ id, name }: ProductListItem) {
    if (
      !(await confirmAction({
        title: `Delete “${name}”?`,
        text: 'You cannot restore it here.',
        action: 'Delete',
      }))
    )
      return;
    void change(() => api.delete(`/admin/products/${id}`));
  }

  return (
    <>
      <PageHeader
        title="Products"
        description="Everything you sell, with its price, stock and status."
      >
        <Link href="/admin/products/new" className={buttonClass()}>
          <Icon name="plus" className="size-4" />
          Add product
        </Link>
      </PageHeader>
      <div className="rounded-lg border border-line bg-surface p-4 shadow-xs mb-4 grid items-end gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <SearchBox
          key={q}
          label="Search by name or SKU"
          value={q}
          onSearch={(value) => filters.set({ q: value })}
        />
        <SelectField
          label="Status"
          value={status}
          options={[{ value: '', label: 'All' }, ...STATUS_OPTIONS]}
          onChange={({ target }) => filters.set({ status: target.value })}
        />
        <SelectField
          label="Category"
          value={categoryId}
          options={[{ value: '', label: 'All' }, ...categoryOptions(categories)]}
          onChange={({ target }) => filters.set({ categoryId: target.value })}
        />
      </div>
      <ErrorMessage error={error} />
      <ListState list={list} empty="No products found.">
        <Table
          label="Products"
          hideOnPhones="max-md:[&_:is(td,th):nth-child(3)]:hidden max-md:[&_:is(td,th):nth-child(4)]:hidden max-md:[&_:is(td,th):nth-child(5)]:hidden"
          head={[
            'Image',
            'Name',
            'Category',
            'Age group',
            'Price',
            'Stock',
            'Status',
            <span key="actions" className="sr-only">
              Actions
            </span>,
          ]}
        >
          {list.data?.map((product) => (
            <tr key={product.id}>
              <td>
                {product.image ? (
                  <Image
                    loader={imagekitLoader}
                    src={product.image.url}
                    alt=""
                    width={48}
                    height={60}
                    className="h-15 w-12 max-w-none rounded bg-subtle object-cover"
                  />
                ) : (
                  <div className="h-15 w-12 rounded bg-subtle" />
                )}
              </td>
              <td className="min-w-40">
                <Link
                  href={`/admin/products/${product.id}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {product.name}
                </Link>
              </td>
              <td>{product.category.name}</td>
              <td>{product.ageGroup?.name ?? '–'}</td>
              <td className="tabular-nums">{formatBDT(product.basePrice)}</td>
              <td className="whitespace-nowrap">
                <Badge tone={product.totalStock === 0 ? 'danger' : 'neutral'}>
                  {product.totalStock}
                </Badge>{' '}
                <span className="text-xs text-ink-soft">
                  in {product.variantCount} {product.variantCount === 1 ? 'variant' : 'variants'}
                </span>
              </td>
              <td className="min-w-32">
                <ProductStatusSelect
                  name={product.name}
                  status={product.status}
                  disabled={busy}
                  onChange={(status) =>
                    void change(() => api.patch(`/admin/products/${product.id}`, { status }))
                  }
                />
              </td>
              <td>
                <Button
                  variant="ghost"
                  className="text-danger! not-disabled:hover:bg-danger/10!"
                  aria-label={`Delete ${product.name}`}
                  disabled={busy}
                  onClick={() => void remove(product)}
                >
                  Delete
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      </ListState>
      {list.meta && <Pagination meta={list.meta} onChange={(page) => filters.set({ page })} />}
    </>
  );
}
