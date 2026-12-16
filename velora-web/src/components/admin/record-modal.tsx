'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
  type Option,
} from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useAction } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { fromDhakaInput, toDhakaInput } from '@/lib/formatters';
import { ErrorMessage } from './common';

export interface RecordField {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'textarea' | 'color' | 'select' | 'checkbox' | 'datetime-local';
  /** For selects; a select of IDs needs `numeric`. */
  options?: readonly Option[];
  numeric?: boolean;
  /** What a blank field is sent as: `null` clears it, otherwise it is left out. */
  blank?: null;
  initial?: string | boolean;
  hint?: string;
}

type Values = Record<string, string | boolean>;

const initialValues = (fields: readonly RecordField[], record: object | null): Values =>
  Object.fromEntries(
    fields.map(({ name, type, initial }) => {
      const value = (record as Record<string, unknown> | null)?.[name];
      if (type === 'checkbox') return [name, record ? value === true : (initial ?? true)];
      if (type === 'datetime-local' && value) return [name, toDhakaInput(String(value))];
      return [name, record ? String(value ?? '') : (initial ?? '')];
    }),
  );

const toBody = (fields: readonly RecordField[], values: Values) =>
  Object.fromEntries(
    fields.map(({ name, type, numeric, blank }) => {
      const value = values[name]!;
      if (typeof value === 'boolean') return [name, value];
      if (value.trim() === '') return [name, blank];
      if (type === 'datetime-local') return [name, fromDhakaInput(value)];
      return [name, numeric || type === 'number' ? Number(value) : value];
    }),
  );

/** Creates or edits one record of a simple list. */
export function RecordModal<T extends { id: number }>({
  noun,
  path,
  record,
  fields,
  onClose,
  onSaved,
  children,
}: {
  noun: string;
  path: string;
  record: T | null;
  fields: readonly RecordField[];
  onClose: () => void;
  onSaved: (id: number) => void;
  children?: ReactNode;
}) {
  const [values, setValues] = useState(() => initialValues(fields, record));
  const { busy, error, fields: errors, run } = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = toBody(fields, values);
    let id = record?.id;
    const failed = await run(async () => {
      if (record) await api.patch(`${path}/${record.id}`, body);
      else id = (await api.post<T>(path, body)).data?.id;
    });
    if (!failed) onSaved(id!);
  }

  return (
    <Modal title={`${record ? 'Edit' : 'Add'} ${noun}`} onClose={onClose}>
      <ErrorMessage error={error} />
      <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
        {fields.map(({ name, label, type = 'text', options = [], hint }) => {
          const value = values[name]!;
          const set = (next: string | boolean) => setValues({ ...values, [name]: next });
          if (typeof value === 'boolean') {
            return (
              <div key={name}>
                <CheckboxField
                  label={label}
                  checked={value}
                  onChange={(event) => set(event.target.checked)}
                />
              </div>
            );
          }
          const props = { label, value, hint, error: errors[name] };
          if (type === 'select') {
            return (
              <SelectField
                key={name}
                {...props}
                options={options}
                onChange={(event) => set(event.target.value)}
              />
            );
          }
          if (type === 'textarea') {
            return (
              <TextAreaField key={name} {...props} onChange={(event) => set(event.target.value)} />
            );
          }
          return (
            <TextField
              key={name}
              {...props}
              type={type}
              onChange={(event) => set(event.target.value)}
            />
          );
        })}
        {children}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
