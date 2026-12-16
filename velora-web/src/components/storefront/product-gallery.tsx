'use client';

import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import type { StorefrontImage } from '@/types/storefront';
import { NoPhoto, ProductImage } from './product-image';

const MAIN_SIZES = '(min-width: 1360px) 660px, (min-width: 1024px) 50vw, 100vw';

/** Swipes on touch screens, has thumbnails on desktop, and zooms with a click. */
export function ProductGallery({
  images,
  productName,
  colorId,
}: {
  images: StorefrontImage[];
  productName: string;
  /** Choosing a color shows its first image, if it has one. */
  colorId: number | null;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [zoomed, setZoomed] = useState<StorefrontImage | null>(null);
  const shownColor = useRef(colorId);

  function show(index: number) {
    const element = track.current;
    element?.scrollTo({ left: index * element.clientWidth });
  }

  useEffect(() => {
    if (shownColor.current === colorId) return;
    shownColor.current = colorId;
    const index = images.findIndex((image) => image.colorId === colorId);
    if (index >= 0) show(index);
  }, [colorId, images]);

  if (images.length === 0) {
    return (
      <div className="relative aspect-3/4 overflow-hidden rounded bg-subtle">
        <NoPhoto />
      </div>
    );
  }

  const altOf = ({ altText }: StorefrontImage) => altText ?? productName;

  return (
    <div className="lg:flex lg:flex-row-reverse lg:gap-4">
      <div className="relative min-w-0 grow">
        <div
          ref={track}
          onScroll={({ currentTarget: { scrollLeft, clientWidth } }) =>
            clientWidth > 0 && setCurrent(Math.round(scrollLeft / clientWidth))
          }
          className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto rounded bg-subtle motion-safe:scroll-smooth"
        >
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              aria-label={`Zoom image ${index + 1} of ${images.length}: ${altOf(image)}`}
              onClick={() => setZoomed(image)}
              className="relative aspect-3/4 w-full shrink-0 cursor-zoom-in snap-center -outline-offset-2"
            >
              <ProductImage
                src={image.url}
                alt=""
                fill
                sizes={MAIN_SIZES}
                preload={index === 0}
                className="object-cover"
              />
            </button>
          ))}
        </div>
        {images.length > 1 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-2 lg:hidden"
          >
            {images.map(({ id }, index) => (
              <span
                key={id}
                className={`h-1.5 rounded-full transition-all ${index === current ? 'w-6 bg-ink' : 'w-1.5 bg-ink/35'}`}
              />
            ))}
          </div>
        )}
      </div>
      {images.length > 1 && (
        <ul className="hidden w-20 shrink-0 space-y-3 lg:block">
          {images.map((image, index) => (
            <li key={image.id}>
              <button
                type="button"
                aria-label={`Show image ${index + 1}`}
                aria-current={index === current || undefined}
                onClick={() => show(index)}
                className="relative block aspect-3/4 w-full overflow-hidden rounded bg-subtle opacity-70 ring-ink ring-offset-2 ring-offset-canvas transition-opacity hover:opacity-100 aria-[current]:opacity-100 aria-[current]:ring-1"
              >
                <ProductImage src={image.url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {zoomed && (
        <Modal title={productName} size="full" onClose={() => setZoomed(null)}>
          <ProductImage
            src={zoomed.url}
            alt={altOf(zoomed)}
            width={1600}
            height={2133}
            sizes="(min-width: 1024px) 1200px, 180vw"
            // Larger than the screen; the dialog scrolls in both directions.
            className="mx-auto h-auto w-[180vw] max-w-none lg:w-full lg:max-w-[1200px]"
          />
        </Modal>
      )}
    </div>
  );
}
