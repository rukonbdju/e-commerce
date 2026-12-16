'use client';

import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/field';
import { Icon } from '@/components/ui/icons';
import { useAction, useQuery } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { ErrorMessage, ListState, Table } from './common';
import { RecordModal, type RecordField } from './record-modal';
import { confirmAction } from '@/store/confirm';

interface ManagedRecord {
  id: number;
  name?: string;
  isActive: boolean;
}

/** The list of a simple record type, with everything needed to change it. */
export function RecordManager<T extends ManagedRecord>({
  noun,
  path,
  empty,
  columns,
  fields,
  titleOf = ({ name }) => name ?? '',
  arrange = (records) => records,
  renderModalExtra,
  editAfterAdding = false,
}: {
  noun: string;
  path: string;
  empty: string;
  columns: { label: string; render: (record: T) => ReactNode }[];
  fields: (record: T | null, all: T[]) => RecordField[];
  /** What to call a record that has no name. */
  titleOf?: (record: T) => string;
  /** Puts the records in the order to show. */
  arrange?: (records: T[]) => T[];
  renderModalExtra?: (record: T, reload: () => void) => ReactNode;
  /** For records that are not complete without what `renderModalExtra` adds. */
  editAfterAdding?: boolean;
}) {
  const list = useQuery<T[]>(path);
  const records = list.data ?? [];
  const { busy, error, run } = useAction();
  const [editingId, setEditingId] = useState<number | 'new' | null>(null);
  const editing = records.find(({ id }) => id === editingId) ?? null;

  async function change(request: () => Promise<unknown>) {
    await run(request);
    list.reload();
  }

  async function remove(record: T) {
    if (
      !(await confirmAction({
        title: `Delete “${titleOf(record)}”?`,
        text: 'This cannot be undone.',
        action: 'Delete',
      }))
    )
      return;
    void change(() => api.delete(`${path}/${record.id}`));
  }

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button disabled={!list.data} onClick={() => setEditingId('new')}>
          <Icon name="plus" className="size-4" />
          Add {noun}
        </Button>
      </div>
      <ErrorMessage error={error} />
      <ListState list={list} empty={empty}>
        <Table
          label={noun}
          head={[
            ...columns.map(({ label }) => label),
            'Active',
            <span key="x" className="sr-only">
              Actions
            </span>,
          ]}
        >
          {arrange(records).map((record) => (
            <tr key={record.id}>
              {columns.map(({ label, render }) => (
                <td key={label}>{render(record)}</td>
              ))}
              <td>
                <CheckboxField
                  label={`${titleOf(record)} is active`}
                  hideLabel
                  checked={record.isActive}
                  look="switch"
                  disabled={busy}
                  onChange={({ target }) =>
                    void change(() =>
                      api.patch(`${path}/${record.id}`, { isActive: target.checked }),
                    )
                  }
                />
              </td>
              <td className="text-right whitespace-nowrap">
                <Button
                  variant="ghost"
                  aria-label={`Edit ${titleOf(record)}`}
                  onClick={() => setEditingId(record.id)}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  className="text-danger! not-disabled:hover:bg-danger/10!"
                  aria-label={`Delete ${titleOf(record)}`}
                  disabled={busy}
                  onClick={() => void remove(record)}
                >
                  Delete
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      </ListState>
      {(editingId === 'new' || editing) && (
        <RecordModal
          noun={noun}
          path={path}
          record={editing}
          fields={fields(editing, records)}
          onClose={() => setEditingId(null)}
          onSaved={(id) => {
            setEditingId(editAfterAdding && !editing ? id : null);
            list.reload();
          }}
        >
          {editing && renderModalExtra?.(editing, list.reload)}
        </RecordModal>
      )}
    </>
  );
}
