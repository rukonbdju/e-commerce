'use client'; // next/image needs its loader function in the client bundle.

import Image, { type ImageProps } from 'next/image';
import { Icon } from '@/components/ui/icons';
import { imagekitLoader } from '@/lib/imagekit';

/** An ImageKit image, usable from Server Components. */
export function ProductImage({ alt, ...props }: Omit<ImageProps, 'loader'>) {
  return <Image loader={imagekitLoader} alt={alt} {...props} />;
}

/** Fills the frame of a product that has no photo yet. */
export function NoPhoto() {
  return (
    <span className="absolute inset-0 grid place-items-center bg-linear-to-b from-subtle to-sand text-ink-muted/60">
      <Icon name="image" strokeWidth={1} className="size-1/5 max-w-12" />
    </span>
  );
}
