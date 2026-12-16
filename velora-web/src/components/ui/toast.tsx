'use client';

import { useEffect } from 'react';
import { dismissToast, useToasts, type Toast } from '@/store/toast';
import { Icon } from './icons';

const SUCCESS_MS = 4000;

function ToastItem({ id, message, tone }: Toast) {
  useEffect(() => {
    if (tone === 'error') return;
    const timer = setTimeout(() => dismissToast(id), SUCCESS_MS);
    return () => clearTimeout(timer);
  }, [id, tone]);

  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={`pointer-events-auto flex items-center justify-between gap-2 rounded pl-4 text-sm text-white shadow-xl ${
        tone === 'error' ? 'bg-danger' : 'bg-ink'
      }`}
    >
      <span className="flex items-center gap-3 py-3">
        <Icon name={tone === 'error' ? 'alert' : 'check'} className="size-4" />
        {message}
      </span>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => dismissToast(id)}
        className="grid size-11 shrink-0 place-items-center -outline-offset-4 outline-white"
      >
        <Icon name="close" className="size-4" />
      </button>
    </div>
  );
}

/** Shows what `showToast` was given. Mounted once, in the root layout. */
export function Toaster() {
  const toasts = useToasts((state) => state.toasts);
  return (
    // Always in the page, because screen readers announce only changes inside a live region.
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-4 z-50 ml-auto max-w-sm space-y-2"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} {...toast} />
      ))}
    </div>
  );
}
