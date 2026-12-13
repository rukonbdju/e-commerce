'use client';

import { useId, type ReactNode } from 'react';
import { useDialog } from '@/hooks/use-dialog';
import { DialogHeader } from './dialog-header';

/** Open while mounted. */
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogProps = useDialog(onClose);
  const titleId = useId();

  return (
    <dialog
      {...dialogProps}
      aria-labelledby={titleId}
      className="m-auto max-h-[90dvh] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded bg-surface p-5 text-ink shadow-xl backdrop:bg-ink/50"
    >
      <DialogHeader id={titleId} title={title} onClose={onClose} />
      {children}
    </dialog>
  );
}
