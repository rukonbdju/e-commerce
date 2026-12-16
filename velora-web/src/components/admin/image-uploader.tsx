'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/field';
import { useAction, useQuery } from '@/hooks/use-api';
import { checkImageFile, IMAGE_TYPES, moveImage } from '@/lib/admin-catalog';
import { api, ApiError, uploadFile } from '@/lib/api-client';
import { imagekitLoader } from '@/lib/imagekit';
import type { Color, Product, ProductImage } from '@/types/catalog';
import { Card, ErrorMessage, Progress } from './common';
import { confirmAction } from '@/store/confirm';

interface Upload {
  key: number;
  file: File;
  percent: number;
  error?: string;
}

export function ImageUploader({
  product: { id, name, images: unsorted },
  onChanged,
}: {
  product: Product;
  onChanged: () => void;
}) {
  const path = `/admin/products/${id}/images`;
  // The API lists the primary image first; here they keep their own order.
  const images = unsorted.toSorted((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  const colors = useQuery<Color[]>('/admin/attributes/colors').data ?? [];
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [uploading, setUploading] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const { busy, error, run } = useAction();
  // Separate, because leaving the description by clicking a button must not disable that button.
  const details = useAction();

  /** One file per request: a batch could exceed what Nginx accepts, and would fail as a whole. */
  async function upload(files: File[]) {
    if (files.length === 0) return;
    const queue = files.map((file, key): Upload => {
      return { key, file, percent: 0, error: checkImageFile(file) ?? undefined };
    });
    const update = (key: number, changes: Partial<Upload>) =>
      setUploads((all) => all.map((item) => (item.key === key ? { ...item, ...changes } : item)));

    setUploads(queue);
    setUploading(true);
    for (const { key, file, error } of queue) {
      if (error) continue;
      try {
        await uploadFile(path, 'images', file, (percent) => update(key, { percent }));
        setUploads((all) => all.filter((item) => item.key !== key));
      } catch (cause) {
        update(key, { error: cause instanceof ApiError ? cause.message : 'The upload failed.' });
      }
    }
    setUploading(false);
    onChanged();
  }

  async function change(request: () => Promise<unknown>) {
    await run(request);
    onChanged(); // even after a failure, since part of a reorder may have been saved
  }

  const describe = async (imageId: number, changes: Partial<ProductImage>) => {
    await details.run(() => api.patch(`${path}/${imageId}`, changes));
    onChanged();
  };

  const move = (from: number, to: number) =>
    void change(async () => {
      for (const { id, sortOrder } of moveImage(images, from, to)) {
        await api.patch(`${path}/${id}`, { sortOrder });
      }
    });

  async function remove(id: number) {
    const text = 'It disappears from the shop, too.';
    if (!(await confirmAction({ title: 'Delete this image?', text, action: 'Delete' }))) return;
    await change(() => api.delete(`${path}/${id}`));
  }

  return (
    <div className="space-y-5">
      <Card
        className="border-2 border-dashed bg-subtle/30 [&_input]:h-auto [&_input]:cursor-pointer [&_input]:border-0 [&_input]:bg-transparent [&_input]:p-0 [&_input]:py-2 [&_input]:text-ink-soft [&_input]:file:mr-4 [&_input]:file:min-h-11 [&_input]:file:cursor-pointer [&_input]:file:rounded-sm [&_input]:file:bg-ink [&_input]:file:px-5 [&_input]:file:text-sm [&_input]:file:font-medium [&_input]:file:text-white"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (!uploading) void upload([...event.dataTransfer.files]);
        }}
      >
        <TextField
          label="Add images"
          type="file"
          multiple
          accept={IMAGE_TYPES.join()}
          disabled={uploading}
          hint="Choose files or drop them here. JPG, PNG or WebP, up to 5 MB each."
          onChange={({ target }) => {
            void upload([...(target.files ?? [])]);
            target.value = '';
          }}
        />
        <ul className="text-sm">
          {uploads.map(({ key, file, percent, error }) => (
            <li key={key} className="mt-3">
              {file.name}
              {error ? (
                <p role="alert" className="text-xs text-danger">
                  {error}
                </p>
              ) : (
                <Progress percent={percent} label={`Upload progress of ${file.name}`} />
              )}
            </li>
          ))}
        </ul>
      </Card>
      <ErrorMessage error={error ?? details.error} />
      {images.length === 0 && <p className="text-sm text-ink-soft">No images yet.</p>}
      <ol aria-label="Images" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {images.map((image, index) => (
          <li
            key={image.id}
            onDragOver={(event) => {
              if (draggedIndex !== null) event.preventDefault();
            }}
            onDrop={() => {
              if (draggedIndex !== null && draggedIndex !== index) move(draggedIndex, index);
            }}
            className={`rounded-lg border bg-surface p-3 shadow-xs ${
              index === draggedIndex ? 'border-gold opacity-60' : 'border-line'
            }`}
          >
            <div
              draggable={!busy}
              onDragStart={() => setDraggedIndex(index)}
              onDragEnd={() => setDraggedIndex(null)}
              className="relative cursor-grab"
            >
              <Image
                loader={imagekitLoader}
                src={image.url}
                alt={image.altText ?? name}
                width={320}
                height={400}
                draggable={false}
                className="aspect-4/5 w-full rounded bg-subtle object-cover"
              />
              {image.isPrimary && (
                <span className="absolute top-2 left-2">
                  <Badge>Primary</Badge>
                </span>
              )}
            </div>
            <div className="my-2 flex items-center justify-between">
              <span>
                <Button
                  variant="icon"
                  aria-label={`Move image ${index + 1} earlier`}
                  disabled={busy || index === 0}
                  onClick={() => move(index, index - 1)}
                >
                  ←
                </Button>
                <Button
                  variant="icon"
                  aria-label={`Move image ${index + 1} later`}
                  disabled={busy || index === images.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  →
                </Button>
              </span>
              <Button
                variant="icon"
                aria-label={`Make image ${index + 1} primary`}
                disabled={busy || image.isPrimary}
                onClick={() =>
                  void change(() => api.patch(`${path}/${image.id}`, { isPrimary: true }))
                }
              >
                {image.isPrimary ? '★' : '☆'}
              </Button>
              <Button
                variant="ghost"
                className="text-danger! not-disabled:hover:bg-danger/10!"
                aria-label={`Delete image ${index + 1}`}
                disabled={busy}
                onClick={() => void remove(image.id)}
              >
                Delete
              </Button>
            </div>
            <div className="space-y-2">
              <TextField
                label={`Description of image ${index + 1}`}
                hideLabel
                placeholder="Describe the image"
                maxLength={200}
                defaultValue={image.altText ?? ''}
                onBlur={({ target }) => {
                  const altText = target.value.trim() || null;
                  if (altText !== image.altText) void describe(image.id, { altText });
                }}
              />
              <SelectField
                label={`Color of image ${index + 1}`}
                hideLabel
                value={image.colorId ?? ''}
                options={[
                  { value: '', label: 'Any color' },
                  ...colors.map(({ id, name }) => ({ value: id, label: name })),
                ]}
                onChange={({ target }) =>
                  void describe(image.id, { colorId: target.value ? Number(target.value) : null })
                }
              />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
