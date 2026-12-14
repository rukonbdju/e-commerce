'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RecordModal } from './record-modal';

/** Asks for the reason, and for the phone unless it is given. */
export function BlacklistModal({
  phone = '',
  onClose,
  onSaved,
}: {
  phone?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <RecordModal
      noun="phone to the blacklist"
      path="/admin/blacklist"
      record={null}
      fields={[
        { name: 'phone', label: 'Phone', initial: phone },
        {
          name: 'reason',
          label: 'Reason',
          hint: 'Only you see this. New orders with this phone will be refused.',
        },
      ]}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

/** Whether a phone is blocked, with a button to block it. */
export function PhoneBlacklist({
  phone,
  entry,
  onChanged,
}: {
  phone: string;
  entry: { reason: string } | null;
  onChanged: () => void;
}) {
  const [adding, setAdding] = useState(false);
  if (entry) {
    return (
      <p className="flex flex-wrap items-center gap-2">
        <Badge tone="danger">Blacklisted</Badge>
        <span className="wrap-anywhere">{entry.reason}</span>
        <Link
          href={`/admin/customers?tab=blacklist&q=${phone}`}
          className="underline underline-offset-4"
        >
          Manage
        </Link>
      </p>
    );
  }
  return (
    <>
      <Button variant="secondary" onClick={() => setAdding(true)}>
        Blacklist phone
      </Button>
      {adding && (
        <BlacklistModal
          phone={phone}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            onChanged();
          }}
        />
      )}
    </>
  );
}
