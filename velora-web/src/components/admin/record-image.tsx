'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useAction } from '@/hooks/use-api';
import { checkImageFile, IMAGE_TYPES } from '@/lib/admin-catalog';
import { api, ApiError, uploadFile } from '@/lib/api-client';
import { imagekitLoader } from '@/lib/imagekit';
import { ErrorMessage, Progress } from './common';

/** One image of a saved record. Changes apply at once, unlike the form around it. */
export function RecordImage({
  path,
  imageUrl,
  label,
  hint,
  onChanged,
}: {
  /** Where to POST a new image and DELETE the current one. */
  path: string;
  imageUrl: string | null;
  /** What the image is, such as `main picture`. */
  label: string;
  hint: string;
  onChanged: () => void;
}) {
  const [percent, setPercent] = useState<number | null>(null);
  const { busy, error, run } = useAction();

  async function change(request: () => Promise<unknown>) {
    const failed = await run(request);
    setPercent(null);
    if (!failed) onChanged();
  }

  const upload = (file: File) =>
    change(async () => {
      const problem = checkImageFile(file);
      if (problem) throw new ApiError(400, 'INVALID_IMAGE', problem);
      await uploadFile(path, 'image', file, setPercent);
    });

  return (
    <div className="space-y-2 rounded border border-line p-3">
      {imageUrl && (
        <Image
          loader={imagekitLoader}
          src={imageUrl}
          alt={`Current ${label}`}
          width={480}
          height={160}
          className="h-32 w-full rounded bg-subtle object-cover"
        />
      )}
      <TextField
        label={`${imageUrl ? 'Replace' : 'Add'} ${label}`}
        type="file"
        accept={IMAGE_TYPES.join()}
        disabled={busy}
        hint={`${hint} JPG, PNG or WebP up to 5 MB. Saved as soon as you choose it.`}
        onChange={({ target }) => {
          const file = target.files?.[0];
          if (file) void upload(file);
          target.value = '';
        }}
      />
      {percent !== null && <Progress percent={percent} label="Upload progress" />}
      <ErrorMessage error={error} />
      {imageUrl && (
        <Button
          variant="danger"
          disabled={busy}
          onClick={() => void change(() => api.delete(path))}
        >
          Remove {label}
        </Button>
      )}
    </div>
  );
}
