import type { ImageLoaderProps } from 'next/image';

/** The address of an image after an ImageKit transformation, such as `w-1000`. */
export function imagekitUrl(src: string, transformation: string): string {
  const url = new URL(src);
  url.searchParams.set('tr', transformation);
  return url.toString();
}

/** A `next/image` loader that lets ImageKit resize and compress. */
export const imagekitLoader = ({ src, width, quality = 80 }: ImageLoaderProps) =>
  imagekitUrl(src, `w-${width},q-${quality}`);
