'use client';

import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import type { SizeGuide } from '@/types/catalog';

const MAX_COLUMNS = 10;
const MAX_ROWS = 50;

const NEW_GUIDE: SizeGuide = {
  columns: ['Size', 'Chest (in)', 'Length (in)'],
  rows: [['', '', '']],
};

export function SizeGuideEditor({
  value,
  errors,
  onChange,
}: {
  value: SizeGuide | null;
  errors: Record<string, string>;
  onChange: (value: SizeGuide | null) => void;
}) {
  if (!value) {
    return (
      <div className="space-y-3 text-sm">
        <p className="text-ink-soft">This product has no size guide.</p>
        <Button variant="secondary" onClick={() => onChange(NEW_GUIDE)}>
          Add size guide
        </Button>
      </div>
    );
  }

  const { columns, rows, note = '' } = value;
  const update = (changes: Partial<SizeGuide>) => onChange({ ...value, ...changes });
  const columnError = errors['sizeGuide.columns'];
  const rowError = errors['sizeGuide.rows'];

  return (
    <div className="space-y-4">
      <div className="relative overflow-x-auto">
        <table aria-label="Size guide" className="text-sm [&_td]:p-1 [&_th]:p-1">
          <thead>
            <tr>
              {columns.map((column, index) => (
                <th key={index} scope="col" className="min-w-32">
                  <TextField
                    label={`Column ${index + 1} title`}
                    hideLabel
                    maxLength={40}
                    value={column}
                    onChange={({ target }) =>
                      update({ columns: columns.with(index, target.value) })
                    }
                  />
                </th>
              ))}
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, index) => (
                  <td key={index}>
                    <TextField
                      label={`${columns[index] || `Column ${index + 1}`}, row ${rowIndex + 1}`}
                      hideLabel
                      maxLength={40}
                      value={cell}
                      onChange={({ target }) =>
                        update({ rows: rows.with(rowIndex, row.with(index, target.value)) })
                      }
                    />
                  </td>
                ))}
                <td>
                  <Button
                    variant="link"
                    aria-label={`Remove row ${rowIndex + 1}`}
                    disabled={rows.length === 1}
                    onClick={() => update({ rows: rows.toSpliced(rowIndex, 1) })}
                  >
                    Remove
                  </Button>
                </td>
              </tr>
            ))}
            <tr>
              {columns.map((column, index) => (
                <td key={index}>
                  <Button
                    variant="link"
                    aria-label={`Remove column ${column || index + 1}`}
                    disabled={columns.length === 1}
                    onClick={() =>
                      update({
                        columns: columns.toSpliced(index, 1),
                        rows: rows.map((row) => row.toSpliced(index, 1)),
                      })
                    }
                  >
                    Remove
                  </Button>
                </td>
              ))}
              <td />
            </tr>
          </tbody>
        </table>
      </div>
      {(columnError || rowError) && (
        <p role="alert" className="text-xs text-danger">
          {columnError
            ? 'Every column needs a title of up to 40 letters.'
            : 'Add at least one row, with up to 40 letters in each cell.'}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={rows.length >= MAX_ROWS}
          onClick={() => update({ rows: [...rows, columns.map(() => '')] })}
        >
          Add row
        </Button>
        <Button
          variant="secondary"
          disabled={columns.length >= MAX_COLUMNS}
          onClick={() =>
            update({ columns: [...columns, ''], rows: rows.map((row) => [...row, '']) })
          }
        >
          Add column
        </Button>
        <Button variant="danger" onClick={() => onChange(null)}>
          Remove size guide
        </Button>
      </div>
      <TextField
        label="Note"
        maxLength={300}
        value={note}
        error={errors['sizeGuide.note']}
        hint="Optional, such as how the garment was measured."
        onChange={({ target }) => update({ note: target.value })}
      />
    </div>
  );
}
