'use client';

import { useId, type ReactNode } from 'react';
import { useDialog } from '@/hooks/use-dialog';
import { DialogHeader } from './dialog-header';

const SIZES = {
  md: 'max-h-[90dvh] w-[min(34rem,calc(100vw-2rem))] rounded',
  full: 'h-dvh max-h-none w-screen max-w-none',
};

/** Open while mounted. */
export function Modal({
  title,
  size = 'md',
  onClose,
  children,
}: {
  title: string;
  size?: keyof typeof SIZES;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogProps = useDialog(onClose);
  const titleId = useId();

  return (
    <dialog
      {...dialogProps}
      aria-labelledby={titleId}
      className={`m-auto overflow-auto overscroll-contain bg-surface p-5 text-ink md:p-6 shadow-xl backdrop:bg-ink/50 ${SIZES[size]}`}
    >
      <DialogHeader id={titleId} title={title} onClose={onClose} />
      {children}
    </dialog>
  );
}
