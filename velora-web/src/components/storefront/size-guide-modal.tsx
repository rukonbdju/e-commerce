import { Modal } from '@/components/ui/modal';
import type { SizeGuide } from '@/types/catalog';

export function SizeGuideModal({
  guide: { columns, rows, note },
  onClose,
}: {
  guide: SizeGuide;
  onClose: () => void;
}) {
  return (
    <Modal title="Size guide" onClose={onClose}>
      {/* Focusable, so that the keyboard can scroll a wide table. */}
      <div role="region" aria-label="Measurements" tabIndex={0} className="overflow-x-auto">
        <table className="w-full text-left text-sm tabular-nums">
          <thead>
            <tr className="border-b border-ink">
              {columns.map((column, index) => (
                <th key={index} scope="col" className="px-3 py-2 font-medium whitespace-nowrap">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-b border-line">
                {row.map((cell, column) => (
                  <td key={column} className="px-3 py-2 whitespace-nowrap">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <p className="mt-4 body-sm text-ink-soft">{note}</p>}
    </Modal>
  );
}
