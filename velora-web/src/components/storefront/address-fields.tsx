'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField, TextField, type Option } from '@/components/ui/field';
import { useQuery } from '@/hooks/use-api';
import type { DeliveryZone, Division } from '@/types/commerce';
import type { OrderRequest } from '@/types/order';

export type Place = Pick<OrderRequest, 'division' | 'district' | 'area'>;

/** Not a possible area: those are trimmed and not empty. */
const OTHER = ' ';

const choices = (placeholder: string, names: string[]): Option[] => [
  { value: '', label: placeholder },
  ...names.map((name) => ({ value: name, label: name })),
];

/**
 * Areas with a delivery charge of their own are offered as choices, because the API matches
 * their names exactly. A misspelled one would get the charge of the rest of its district.
 */
export function AddressFields({
  value: { division, district, area },
  errors,
  onChange,
}: {
  value: Place;
  errors: Partial<Record<keyof Place, string>>;
  onChange: (place: Place) => void;
}) {
  const { data, error, loading, reload } = useQuery<{
    zones: Pick<DeliveryZone, 'districts'>[];
    divisions: Division[];
  }>('/delivery-zones');
  const [typesArea, setTypesArea] = useState<boolean>();

  const districts = data?.divisions.find(({ name }) => name === division)?.districts ?? [];
  const areas = (data?.zones ?? [])
    .flatMap((zone) => zone.districts)
    .flatMap((row) => (row.district === district && row.area ? [row.area] : []))
    .sort();
  // Until the customer chooses, as when the form comes back filled in.
  const isOther = typesArea ?? (area !== '' && !areas.includes(area));

  const setDistrict = (place: Omit<Place, 'area'>) => {
    setTypesArea(undefined);
    onChange({ ...place, area: '' });
  };
  const chooseArea = (choice: string) => {
    setTypesArea(choice === OTHER);
    onChange({ division, district, area: choice === OTHER ? '' : choice });
  };
  const typeArea = (text: string) => {
    setTypesArea(true);
    onChange({ division, district, area: text });
  };

  if (!data && error && !loading) {
    return (
      <div role="alert" className="text-sm">
        <p className="mb-2 text-danger">{error.message}</p>
        <Button variant="secondary" size="md" onClick={reload}>
          Load divisions again
        </Button>
      </div>
    );
  }

  const areaInput = (label: string) => (
    <TextField
      label={label}
      size="md"
      required
      maxLength={100}
      autoComplete="address-level3"
      disabled={!district}
      value={area}
      error={errors.area}
      onChange={({ target }) => typeArea(target.value)}
    />
  );

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Division *"
          size="md"
          required
          disabled={!data}
          options={choices(
            data ? 'Choose a division' : 'Loading...',
            data?.divisions.map(({ name }) => name) ?? [],
          )}
          value={data ? division : ''}
          error={errors.division}
          onChange={({ target }) => setDistrict({ division: target.value, district: '' })}
        />
        <SelectField
          label="District *"
          size="md"
          required
          disabled={districts.length === 0}
          options={choices('Choose a district', districts)}
          value={data ? district : ''}
          error={errors.district}
          onChange={({ target }) => setDistrict({ division, district: target.value })}
        />
      </div>
      {areas.length === 0 ? (
        areaInput('Area / Thana *')
      ) : (
        <>
          <SelectField
            label="Area / Thana *"
            size="md"
            required
            options={[
              { value: '', label: 'Choose an area' },
              { value: OTHER, label: `Another area in ${district}` },
              ...areas.map((name) => ({ value: name, label: name })),
            ]}
            value={isOther ? OTHER : area}
            error={isOther ? undefined : errors.area}
            onChange={({ target }) => chooseArea(target.value)}
          />
          {isOther && areaInput('Area name *')}
        </>
      )}
    </>
  );
}
