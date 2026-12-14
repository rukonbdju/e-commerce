'use client';

import { ErrorMessage, PageHeader } from '@/components/admin/common';
import { SettingsForm } from '@/components/admin/settings-form';
import { useQuery } from '@/hooks/use-api';
import type { AdminSettings } from '@/types/storefront';

export default function SettingsPage() {
  const { data, error, loading, reload } = useQuery<AdminSettings>('/admin/settings');
  return (
    <>
      <PageHeader title="Settings" />
      {error && !loading && <ErrorMessage error={error} onRetry={reload} />}
      {!data && loading && <p className="text-sm text-ink-soft">Loading…</p>}
      {data && <SettingsForm settings={data} />}
    </>
  );
}
