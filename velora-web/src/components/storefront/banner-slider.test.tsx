import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { BannerData } from '@/types/storefront';
import { BannerSlider } from './banner-slider';

const WIDTH = 1000;
const scrollTo = vi.fn();

const banner = (id: number, values: Partial<BannerData> = {}): BannerData => ({
  id,
  name: `Offer ${id}`,
  link: `/categories/c${id}`,
  imageUrl: `https://ik.test/${id}.jpg`,
  mobileImageUrl: `https://ik.test/${id}-phone.jpg`,
  ...values,
});

const wait = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000));
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

/** What the browser does after `scrollTo`. */
function arriveAt(index: number) {
  const list = screen.getByRole('list');
  list.scrollLeft = index * WIDTH;
  fireEvent.scroll(list);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(WIDTH);
  scrollTo.mockReset();
  vi.spyOn(Element.prototype, 'scrollTo').mockImplementation(scrollTo as never);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('shows nothing without banners, and a single one without controls', () => {
  const { container, rerender } = render(<BannerSlider banners={[]} />);
  expect(container).toBeEmptyDOMElement();
  rerender(<BannerSlider banners={[banner(1)]} />);
  expect(screen.getByRole('link', { name: 'Offer 1' })).toHaveAttribute('href', '/categories/c1');
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  wait(60);
  expect(scrollTo).not.toHaveBeenCalled();
});

it('moves on by itself and starts over after the last one', () => {
  render(<BannerSlider banners={[banner(1), banner(2)]} />);
  wait(6);
  expect(scrollTo).toHaveBeenLastCalledWith({ left: WIDTH, behavior: 'smooth' });
  arriveAt(1);
  expect(screen.getByRole('button', { name: 'Banner 2 of 2' })).toHaveAttribute(
    'aria-current',
    'true',
  );
  wait(6);
  expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' });
});

it('goes where the buttons say', () => {
  render(<BannerSlider banners={[banner(1), banner(2), banner(3)]} />);
  press('Previous banner');
  expect(scrollTo).toHaveBeenLastCalledWith({ left: 2 * WIDTH, behavior: 'smooth' });
  press('Next banner');
  expect(scrollTo).toHaveBeenLastCalledWith({ left: WIDTH, behavior: 'smooth' });
  press('Banner 3 of 3');
  expect(scrollTo).toHaveBeenLastCalledWith({ left: 2 * WIDTH, behavior: 'smooth' });
});

it('stands still when paused, or while a visitor uses it', () => {
  render(<BannerSlider banners={[banner(1), banner(2)]} />);
  press('Pause banners');
  wait(30);
  expect(scrollTo).not.toHaveBeenCalled();
  press('Play banners');
  const link = screen.getByRole('link', { name: 'Offer 1' });
  act(() => link.focus());
  wait(30);
  expect(scrollTo).not.toHaveBeenCalled();
  act(() => link.blur());
  wait(6);
  expect(scrollTo).toHaveBeenCalledOnce();
});

it('never moves by itself for those who prefer less motion', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  render(<BannerSlider banners={[banner(1), banner(2)]} />);
  wait(30);
  expect(scrollTo).not.toHaveBeenCalled();
  press('Next banner');
  expect(scrollTo).toHaveBeenLastCalledWith({ left: WIDTH, behavior: 'auto' });
});

it('uses the phone pictures only when every banner has one', () => {
  const { container, rerender } = render(<BannerSlider banners={[banner(1), banner(2)]} />);
  expect(container.querySelectorAll('source')).toHaveLength(2);
  expect(container.querySelector('source')!.getAttribute('srcset')).toContain('1-phone.jpg');
  rerender(<BannerSlider banners={[banner(1), banner(2, { mobileImageUrl: null })]} />);
  expect(container.querySelector('source')).toBeNull();
});
