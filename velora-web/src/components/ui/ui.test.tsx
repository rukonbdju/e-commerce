import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dismissToast, showToast, useToasts } from '@/store/toast';
import { Button } from './button';
import { Drawer } from './drawer';
import { OrderBadge } from './order-badge';
import { PhoneField } from './phone-field';
import { Rating } from './rating';
import { Toaster } from './toast';

describe('Button', () => {
  it('says it is busy and ignores clicks while loading', async () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" loading onClick={onClick}>
          Place COD order
        </Button>
      </form>,
    );
    const button = screen.getByRole('button', { name: 'Processing...' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps its own label and works when not loading', async () => {
    const onClick = vi.fn();
    render(
      <Button loading={false} onClick={onClick}>
        Add to bag
      </Button>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add to bag' }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('PhoneField', () => {
  function Form({ error }: { error?: string }) {
    const [phone, setPhone] = useState('');
    return <PhoneField label="Phone" value={phone} onValueChange={setPhone} error={error} />;
  }

  it('turns a full number with a country code into the local form', async () => {
    render(<Form />);
    const input = screen.getByRole('textbox', { name: 'Phone' });
    expect(input).toHaveAttribute('inputmode', 'tel');
    await userEvent.click(input);
    await userEvent.paste('+880 1712-345678');
    expect(input).toHaveValue('01712345678');
  });

  it('keeps an unfinished number as typed and shows the error', async () => {
    render(<Form error="Enter a valid number." />);
    const input = screen.getByRole('textbox', { name: 'Phone' });
    await userEvent.type(input, '0171');
    expect(input).toHaveValue('0171');
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Enter a valid number.');
  });
});

describe('Drawer', () => {
  it('closes on Escape, the close button and the backdrop, but not on its content', async () => {
    const onClose = vi.fn();
    render(
      <Drawer title="Filters" onClose={onClose}>
        <p>Sizes</p>
      </Drawer>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Filters' });
    await userEvent.click(screen.getByText('Sizes'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent(dialog, new Event('cancel', { cancelable: true })); // what browsers send on Escape
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await userEvent.click(dialog); // clicks on the backdrop target the dialog itself
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('closes the dialog when unmounted, so the browser returns focus', () => {
    const close = vi.spyOn(HTMLDialogElement.prototype, 'close');
    const { unmount } = render(
      <Drawer title="Filters" onClose={() => {}}>
        Sizes
      </Drawer>,
    );
    unmount();
    expect(close).toHaveBeenCalled();
    close.mockRestore();
  });
});

describe('Toaster', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    useToasts.setState({ toasts: [] });
  });

  it('removes a success message after 4 seconds', () => {
    render(<Toaster />);
    act(() => showToast('Added to bag'));
    act(() => void vi.advanceTimersByTime(3900));
    expect(screen.getByText('Added to bag')).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(200));
    expect(screen.queryByText('Added to bag')).not.toBeInTheDocument();
  });

  it('keeps an error until it is dismissed', () => {
    render(<Toaster />);
    act(() => showToast('No connection', 'error'));
    act(() => void vi.advanceTimersByTime(60_000));
    expect(screen.getByRole('alert')).toHaveTextContent('No connection');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('dismisses only the given message', () => {
    render(<Toaster />);
    act(() => {
      showToast('One', 'error');
      showToast('Two', 'error');
    });
    act(() => dismissToast(useToasts.getState().toasts[0]!.id));
    expect(screen.getByRole('alert')).toHaveTextContent('Two');
  });
});

it('reads a rating aloud', () => {
  render(<Rating value={4.8} count={5} />);
  expect(screen.getByRole('img', { name: '4.8 out of 5 stars' })).toBeInTheDocument();
  expect(screen.getByText('(5)')).toBeInTheDocument();
});

it('shows order statuses in words', () => {
  render(<OrderBadge status="FAILED_DELIVERY" />);
  expect(screen.getByText('Failed delivery')).toBeInTheDocument();
});
