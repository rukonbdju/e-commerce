'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/field';
import { useAction, useQuery } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import type { DeliveryZone, Division, ZoneDistrict } from '@/types/commerce';
import { ErrorMessage } from './common';

export const placeName = ({ district, area }: ZoneDistrict) =>
  area ? `${area}, ${district}` : district;

/** The districts and areas of a zone. Changes apply at once, unlike the form around it. */
export function ZoneDistricts({
  zone: { id, districts },
  onChanged,
}: {
  zone: DeliveryZone;
  onChanged: () => void;
}) {
  const { data, error: loadError, reload } = useQuery<{ divisions: Division[] }>('/delivery-zones');
  const { busy, error, run } = useAction();
  const [district, setDistrict] = useState('');
  const [area, setArea] = useState('');

  const places = (data?.divisions ?? []).flatMap(({ name, districts }) =>
    districts.map((district) => ({ division: name, district })),
  );
  const chosen = places.find((place) => place.district === district);

  async function save(next: ZoneDistrict[]): Promise<boolean> {
    const failed = await run(() => api.patch(`/admin/delivery-zones/${id}`, { districts: next }));
    if (!failed) onChanged();
    return !failed;
  }

  async function add() {
    if (!chosen || busy) return;
    if (await save([...districts, { ...chosen, area: area.trim() || null }])) setArea('');
  }

  return (
    <div className="space-y-3 rounded border border-line p-3">
      <p className="text-sm font-medium">Places in this zone</p>
      <ErrorMessage error={loadError ?? null} onRetry={reload} />
      <ErrorMessage error={error} />
      {districts.length === 0 && <p className="text-sm text-ink-soft">None yet.</p>}
      <ul className="divide-y divide-line">
        {districts.map((place) => (
          <li key={placeName(place)} className="flex items-center justify-between text-sm">
            {placeName(place)}
            <Button
              variant="link"
              className="text-danger"
              aria-label={`Remove ${placeName(place)}`}
              disabled={busy}
              onClick={() => void save(districts.filter((other) => other !== place))}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
      <SelectField
        label="District"
        value={district}
        options={[
          { value: '', label: 'Choose a district' },
          ...places.map(({ division, district }) => ({
            value: district,
            label: `${district} (${division})`,
          })),
        ]}
        onChange={({ target }) => setDistrict(target.value)}
      />
      <TextField
        label="Area"
        hint="Optional. An area goes before its district, so Savar can cost more than the rest of Dhaka."
        value={area}
        maxLength={100}
        onChange={({ target }) => setArea(target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault(); // would save the form around it
          void add();
        }}
      />
      <Button variant="secondary" disabled={busy || !chosen} onClick={() => void add()}>
        Add to zone
      </Button>
      <p className="text-xs text-ink-soft">Places are saved as soon as you add or remove them.</p>
    </div>
  );
}
