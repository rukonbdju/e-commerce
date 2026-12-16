'use client';

import { useId, type KeyboardEvent, type ReactNode } from 'react';

export interface Tab<Id extends string> {
  id: Id;
  label: string;
  disabled?: boolean;
  content: ReactNode;
}

export function Tabs<Id extends string>({
  label,
  tabs,
  active,
  onChange,
  keepMounted = false,
}: {
  label: string;
  tabs: Tab<Id>[];
  active: Id;
  onChange: (id: Id) => void;
  /** Keeps what was typed in the other tabs. */
  keepMounted?: boolean;
}) {
  const baseId = useId();

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const usable = tabs.filter(({ disabled }) => !disabled);
    const index = usable.findIndex(({ id }) => id === active) + step;
    const next = usable[(index + usable.length) % usable.length]!;
    onChange(next.id);
    document.getElementById(`${baseId}-${next.id}`)?.focus();
  }

  return (
    <>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="mb-5 scroll-strip flex gap-1 border-b border-line"
      >
        {tabs.map(({ id, label, disabled }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${baseId}-${id}`}
            aria-selected={id === active}
            aria-controls={`${baseId}-${id}-panel`}
            tabIndex={id === active ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(id)}
            className="min-h-11 border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap text-ink-soft transition-colors hover:text-ink -outline-offset-2 disabled:opacity-50 aria-selected:border-gold-dark aria-selected:text-ink"
          >
            {label}
          </button>
        ))}
      </div>
      {tabs.map(({ id, content }) => (
        <div
          key={id}
          role="tabpanel"
          id={`${baseId}-${id}-panel`}
          aria-labelledby={`${baseId}-${id}`}
          hidden={id !== active}
        >
          {(keepMounted || id === active) && content}
        </div>
      ))}
    </>
  );
}
