'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AdjustStockModal } from '@/components/admin/adjust-stock-modal';
import { ListState, PageHeader, Table } from '@/components/admin/common';
import { SearchBox } from '@/components/admin/search-box';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckboxField, SelectField, TextField } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { Tabs } from '@/components/ui/tabs';
import { useQuery } from '@/hooks/use-api';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { formatDateTime, formatEnum } from '@/lib/formatters';
import { MOVEMENT_TYPES, type InventoryMovement, type StockItem } from '@/types/catalog';

type TabId = 'stock' | 'movements';

export default function InventoryPage() {
  const filters = useUrlFilters();
  return (
    <>
      <PageHeader
        title="Inventory"
        description="Stock of every size and color, and each change to it."
      />
      <Tabs<TabId>
        label="Inventory views"
        active={filters.get('tab') === 'movements' ? 'movements' : 'stock'}
        onChange={(tab) => filters.reset({ tab })}
        tabs={[
          { id: 'stock', label: 'Stock', content: <StockList /> },
          { id: 'movements', label: 'Movement log', content: <MovementLog /> },
        ]}
      />
    </>
  );
}

function StockList() {
  const filters = useUrlFilters();
  const q = filters.get('q');
  const lowStockOnly = filters.get('lowStockOnly') === 'true';
  const list = useQuery<StockItem[]>('/admin/inventory', {
    q,
    lowStockOnly: lowStockOnly || undefined,
    page: filters.page,
  });
  const [adjusting, setAdjusting] = useState<StockItem | null>(null);

  return (
    <>
      <div className="rounded-lg border border-line bg-surface p-4 shadow-xs mb-4 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="min-w-64 flex-1">
          <SearchBox
            key={q}
            label="Search by product or SKU"
            value={q}
            onSearch={(value) => filters.set({ q: value })}
          />
        </div>
        <CheckboxField
          label="Low stock only"
          checked={lowStockOnly}
          onChange={({ target }) => filters.set({ lowStockOnly: target.checked || undefined })}
        />
      </div>
      <ListState
        list={list}
        empty={lowStockOnly ? 'Nothing is low on stock.' : 'No variants found.'}
      >
        <Table
          label="Stock"
          head={[
            'Product',
            'Variant',
            'SKU',
            'Stock',
            'Low-stock level',
            <span key="actions" className="sr-only">
              Actions
            </span>,
          ]}
        >
          {list.data?.map((variant) => (
            <tr key={variant.id}>
              <td className="min-w-40">
                <Link
                  href={`/admin/products/${variant.product.id}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {variant.product.name}
                </Link>
              </td>
              <td>
                {variant.color.name} / {variant.size.name}
              </td>
              <td className="whitespace-nowrap">{variant.sku}</td>
              <td>
                <StockBadge variant={variant} />
              </td>
              <td>{variant.lowStockThreshold}</td>
              <td className="text-right whitespace-nowrap">
                <Button
                  variant="secondary"
                  aria-label={`Adjust stock of ${variant.sku}`}
                  onClick={() => setAdjusting(variant)}
                >
                  Adjust
                </Button>
                <Link
                  href={`/admin/inventory?tab=movements&variantId=${variant.id}`}
                  aria-label={`History of ${variant.sku}`}
                  className="ml-3 inline-flex min-h-11 items-center underline underline-offset-4 md:min-h-9"
                >
                  History
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      </ListState>
      {list.meta && <Pagination meta={list.meta} onChange={(page) => filters.set({ page })} />}
      {adjusting && (
        <AdjustStockModal
          variant={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={() => {
            setAdjusting(null);
            list.reload();
          }}
        />
      )}
    </>
  );
}

function StockBadge({ variant: { stockQuantity, lowStockThreshold } }: { variant: StockItem }) {
  if (stockQuantity === 0) return <Badge tone="danger">Out of stock</Badge>;
  if (stockQuantity <= lowStockThreshold) return <Badge tone="warning">{stockQuantity} low</Badge>;
  return <Badge tone="success">{stockQuantity}</Badge>;
}

function MovementLog() {
  const filters = useUrlFilters();
  const type = filters.get('type');
  const variantId = filters.get('variantId');
  const from = filters.get('from');
  const to = filters.get('to');
  const list = useQuery<InventoryMovement[]>('/admin/inventory/movements', {
    type,
    variantId,
    from,
    to,
    page: filters.page,
  });

  return (
    <>
      <div className="rounded-lg border border-line bg-surface p-4 shadow-xs mb-4 grid items-end gap-3 sm:grid-cols-4">
        <SelectField
          label="Type"
          value={type}
          options={[
            { value: '', label: 'All' },
            ...MOVEMENT_TYPES.map((value) => ({ value, label: formatEnum(value) })),
          ]}
          onChange={({ target }) => filters.set({ type: target.value })}
        />
        <TextField
          label="From"
          type="date"
          value={from}
          max={to}
          onChange={({ target }) => filters.set({ from: target.value })}
        />
        <TextField
          label="To"
          type="date"
          value={to}
          min={from}
          onChange={({ target }) => filters.set({ to: target.value })}
        />
        {variantId && (
          <Button variant="secondary" onClick={() => filters.set({ variantId: undefined })}>
            Show all variants
          </Button>
        )}
      </div>
      <ListState list={list} empty="No stock movements found.">
        <Table
          label="Stock movements"
          head={['Time', 'Variant', 'Type', 'Change', 'Stock', 'Note', 'By']}
        >
          {list.data?.map(({ id, createdAt, variant, movementType, changeAmount, ...movement }) => (
            <tr key={id}>
              <td className="whitespace-nowrap">{formatDateTime(createdAt)}</td>
              <td className="min-w-40">
                {variant.product.name}, {variant.color.name} / {variant.size.name}
                <span className="block text-xs text-ink-soft">{variant.sku}</span>
              </td>
              <td className="whitespace-nowrap">{formatEnum(movementType)}</td>
              <td className={changeAmount < 0 ? 'text-danger' : 'text-success'}>
                {changeAmount > 0 && '+'}
                {changeAmount}
              </td>
              <td className="whitespace-nowrap">
                {movement.previousStock} → {movement.newStock}
              </td>
              <td>{movement.note}</td>
              <td>{movement.admin?.fullName ?? 'Order'}</td>
            </tr>
          ))}
        </Table>
      </ListState>
      {list.meta && <Pagination meta={list.meta} onChange={(page) => filters.set({ page })} />}
    </>
  );
}
