'use client';

import { useId, type ReactNode } from 'react';
import { useDialog } from '@/hooks/use-dialog';
import { DialogHeader } from './dialog-header';

const SIDES = {
  left: 'mr-auto h-dvh max-h-none w-[min(24rem,calc(100vw-3rem))] starting:-translate-x-full',
  right: 'ml-auto h-dvh max-h-none w-[min(26rem,calc(100vw-2rem))] starting:translate-x-full',
  bottom: 'mt-auto max-h-[85dvh] w-full rounded-t starting:translate-y-full',
};

/** A panel that slides in from an edge. Open while mounted. */
export function Drawer({
  title,
  side = 'right',
  onClose,
  footer,
  children,
}: {
  title: string;
  side?: keyof typeof SIDES;
  onClose: () => void;
  /** Stays in view below the scrolling content. */
  footer?: ReactNode;
  children: ReactNode;
}) {
  const dialogProps = useDialog(onClose);
  const titleId = useId();

  return (
    <dialog
      {...dialogProps}
      aria-labelledby={titleId}
      // The content covers the dialog, so only backdrop clicks hit the dialog itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`max-w-none overflow-hidden bg-surface text-ink shadow-xl transition-transform duration-200 backdrop:bg-ink/50 ${SIDES[side]}`}
    >
      <div className="flex h-full max-h-[inherit] flex-col">
        <div className="grow overflow-y-auto overscroll-contain p-5">
          <DialogHeader id={titleId} title={title} onClose={onClose} />
          {children}
        </div>
        {footer && <div className="border-t border-line p-5">{footer}</div>}
      </div>
    </dialog>
  );
}
