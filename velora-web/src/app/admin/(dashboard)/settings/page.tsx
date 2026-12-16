'use client';

import { ErrorMessage, PageHeader, Loading } from '@/components/admin/common';
import { SettingsForm } from '@/components/admin/settings-form';
import { useQuery } from '@/hooks/use-api';
import type { AdminSettings } from '@/types/storefront';

export default function SettingsPage() {
  const { data, error, loading, reload } = useQuery<AdminSettings>('/admin/settings');
  return (
    <>
      <PageHeader
        title="Settings"
        description="The shop’s name, contact details and order limits."
      />
      {error && !loading && <ErrorMessage error={error} onRetry={reload} />}
      {!data && loading && <Loading />}
      {data && <SettingsForm settings={data} />}
    </>
  );
}
