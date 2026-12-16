'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FormError } from '@/components/ui/form-error';
import { LoadError } from '@/components/ui/load-error';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { useAction, useQuery } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import type { SavedAddress } from '@/types/order';
import { AddressForm } from './address-form';
import { DeliveryAddress } from './delivery-address';

type Dialog = { type: 'form'; address?: SavedAddress } | { type: 'delete'; address: SavedAddress };

const nameOf = ({ label, area }: SavedAddress) => label ?? area;

export function AddressBook() {
  const { data, error, loading, reload } = useQuery<SavedAddress[]>('/account/addresses');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { busy, error: changeError, run } = useAction();

  const close = () => setDialog(null);
  async function change(request: () => Promise<unknown>) {
    if (busy || (await run(request))) return;
    close();
    reload();
  }

  if (!data) {
    if (loading) return <Skeleton className="h-64" />;
    return <LoadError error={error} onRetry={reload} />;
  }

  const add = (
    <Button size="md" onClick={() => setDialog({ type: 'form' })}>
      Add address
    </Button>
  );
  return (
    <div className="space-y-4">
      {!dialog && <FormError error={changeError ?? error} />}
      {data.length === 0 ? (
        <EmptyState icon="truck" title="No saved addresses" action={add}>
          Save an address to check out faster.
        </EmptyState>
      ) : (
        <>
          <ul className="grid gap-4 sm:grid-cols-2">
            {data.map((address) => {
              const name = nameOf(address);
              const path = `/account/addresses/${address.id}`;
              return (
                <li
                  key={address.id}
                  className="flex flex-col rounded border border-line bg-surface p-5 wrap-anywhere"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-medium">{name}</h2>
                    {address.isDefault && <Badge>Default</Badge>}
                  </div>
                  <DeliveryAddress address={address} />
                  <div className="mt-auto flex flex-wrap gap-x-4 pt-3">
                    <Button
                      variant="link"
                      aria-label={`Edit ${name}`}
                      onClick={() => setDialog({ type: 'form', address })}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="link"
                      aria-label={`Delete ${name}`}
                      onClick={() => setDialog({ type: 'delete', address })}
                    >
                      Delete
                    </Button>
                    {!address.isDefault && (
                      <Button
                        variant="link"
                        aria-label={`Make ${name} the default`}
                        onClick={() => void change(() => api.patch(path, { isDefault: true }))}
                      >
                        Make default
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {add}
        </>
      )}
      {dialog?.type === 'form' && (
        <Modal title={dialog.address ? 'Edit address' : 'Add address'} onClose={close}>
          <AddressForm
            address={dialog.address}
            onSaved={() => {
              close();
              reload();
            }}
          />
        </Modal>
      )}
      {dialog?.type === 'delete' && (
        <Modal title="Delete this address?" onClose={close}>
          <div className="space-y-4 body-base">
            <FormError error={changeError} />
            <p>{nameOf(dialog.address)} will be removed. Your earlier orders stay as they are.</p>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="danger"
                size="md"
                loading={busy}
                onClick={() =>
                  void change(() => api.delete(`/account/addresses/${dialog.address.id}`))
                }
              >
                Delete address
              </Button>
              <Button variant="secondary" size="md" onClick={close}>
                Keep it
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
