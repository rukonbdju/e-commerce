import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { confirmAction } from '@/store/confirm';
import { ConfirmDialog } from './confirm-dialog';

const ask = () =>
  confirmAction({ title: 'Delete this image?', text: 'It is gone for good.', action: 'Delete' });

describe('ConfirmDialog', () => {
  it.each([
    ['Delete', true],
    ['Cancel', false],
    ['Close', false],
  ])('answers %s with %s, and goes away', async (button, expected) => {
    render(<ConfirmDialog />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const answer = ask();
    expect(await screen.findByRole('dialog', { name: 'Delete this image?' })).toHaveTextContent(
      'It is gone for good.',
    );
    await userEvent.click(screen.getByRole('button', { name: button }));
    await expect(answer).resolves.toBe(expected);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('answers no to a question that another one replaces', async () => {
    render(<ConfirmDialog />);
    const first = ask();
    void ask();
    await expect(first).resolves.toBe(false);
  });
});
