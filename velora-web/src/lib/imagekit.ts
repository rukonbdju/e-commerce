import type { ImageLoaderProps } from 'next/image';

/** A `next/image` loader that lets ImageKit resize and compress. */
export function imagekitLoader({ src, width, quality = 80 }: ImageLoaderProps): string {
  const url = new URL(src);
  url.searchParams.set('tr', `w-${width},q-${quality}`);
  return url.toString();
}
