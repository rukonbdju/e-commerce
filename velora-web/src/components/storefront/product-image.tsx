'use client'; // next/image needs its loader function in the client bundle.

import Image, { type ImageProps } from 'next/image';
import { imagekitLoader } from '@/lib/imagekit';

/** An ImageKit image, usable from Server Components. */
export function ProductImage({ alt, ...props }: Omit<ImageProps, 'loader'>) {
  return <Image loader={imagekitLoader} alt={alt} {...props} />;
}
