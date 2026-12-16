'use client';

import { getImageProps } from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icons';
import { imagekitLoader } from '@/lib/imagekit';
import type { BannerData } from '@/types/storefront';

const SECONDS = 6;

const prefersStillness = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

function BannerPicture({
  banner: { name, imageUrl, mobileImageUrl },
  first,
}: {
  banner: BannerData;
  first: boolean;
}) {
  const common = {
    alt: name,
    loader: imagekitLoader,
    sizes: '(min-width: 1360px) 1296px, 100vw',
    loading: first ? ('eager' as const) : ('lazy' as const),
    fetchPriority: first ? ('high' as const) : ('auto' as const),
  };
  const { props } = getImageProps({ ...common, src: imageUrl, width: 1920, height: 600 });
  const mobile =
    mobileImageUrl &&
    getImageProps({ ...common, src: mobileImageUrl, width: 1200, height: 800 }).props;
  return (
    <picture>
      {mobile && <source media="(max-width: 767px)" srcSet={mobile.srcSet} sizes={mobile.sizes} />}
      <img {...props} alt={name} className="absolute inset-0 size-full object-cover" />
    </picture>
  );
}

const ARROW =
  'absolute top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-surface/90 shadow transition-colors hover:bg-surface md:grid';

/** The admin's banners. Two or more slide by themselves, unless the visitor is using them. */
export function BannerSlider({ banners }: { banners: BannerData[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const { length } = banners;
  const moving = length > 1 && !paused && !hovered && !focused;

  function show(index: number) {
    const list = track.current;
    list?.scrollTo({
      left: ((index + length) % length) * list.clientWidth,
      behavior: prefersStillness() ? 'auto' : 'smooth',
    });
  }

  useEffect(() => {
    if (!moving || prefersStillness()) return;
    const timer = setTimeout(() => show(current + 1), SECONDS * 1000);
    return () => clearTimeout(timer);
  });

  if (length === 0) return null;
  // A phone picture in a wide frame, or the reverse, would lose the text at its edges.
  const forPhones = banners.every(({ mobileImageUrl }) => mobileImageUrl);
  return (
    <section
      aria-roledescription="carousel"
      aria-label="Offers"
      className="container-page pt-4 md:pt-6"
      onPointerEnter={({ pointerType }) => setHovered(pointerType === 'mouse')}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={({ currentTarget, relatedTarget }) =>
        setFocused(currentTarget.contains(relatedTarget))
      }
    >
      <div className="relative">
        <ul
          ref={track}
          onScroll={({ currentTarget: { scrollLeft, clientWidth } }) =>
            setCurrent(Math.round(scrollLeft / (clientWidth || 1)))
          }
          className="scroll-strip flex snap-x snap-mandatory rounded"
        >
          {banners.map((banner, index) => (
            <li key={banner.id} className="w-full shrink-0 snap-start">
              <Link
                href={banner.link}
                className={`relative block overflow-hidden rounded bg-subtle -outline-offset-4 ${
                  forPhones ? 'aspect-3/2 md:aspect-16/5' : 'aspect-16/5'
                }`}
              >
                <BannerPicture
                  banner={forPhones ? banner : { ...banner, mobileImageUrl: null }}
                  first={index === 0}
                />
              </Link>
            </li>
          ))}
        </ul>
        {length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous banner"
              onClick={() => show(current - 1)}
              className={`${ARROW} left-4`}
            >
              <Icon name="chevron" className="rotate-90" />
            </button>
            <button
              type="button"
              aria-label="Next banner"
              onClick={() => show(current + 1)}
              className={`${ARROW} right-4`}
            >
              <Icon name="chevron" className="-rotate-90" />
            </button>
          </>
        )}
      </div>
      {length > 1 && (
        <div className="mt-1 flex items-center justify-center">
          {banners.map(({ id }, index) => (
            <button
              key={id}
              type="button"
              aria-label={`Banner ${index + 1} of ${length}`}
              aria-current={index === current}
              onClick={() => show(index)}
              className="group grid h-8 min-w-8 place-items-center"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-ink-muted transition-[width,background-color] group-aria-[current=true]:w-6 group-aria-[current=true]:bg-ink" />
            </button>
          ))}
          <button
            type="button"
            aria-label={paused ? 'Play banners' : 'Pause banners'}
            onClick={() => setPaused(!paused)}
            className="grid size-8 place-items-center text-ink-soft hover:text-ink motion-reduce:hidden"
          >
            <Icon name={paused ? 'play' : 'pause'} className="size-3.5" />
          </button>
        </div>
      )}
    </section>
  );
}
