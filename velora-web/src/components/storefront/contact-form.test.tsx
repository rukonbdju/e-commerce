import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/lib/api-client';
import { ContactForm } from './contact-form';

vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  api: { post: vi.fn() },
}));

const post = vi.mocked(api.post);
beforeEach(() => {
  post.mockReset().mockResolvedValue({ data: { sent: true } });
});

async function fill(phone = '') {
  render(<ContactForm />);
  await userEvent.type(screen.getByLabelText('Name'), 'Farhana');
  await userEvent.type(screen.getByLabelText('Email'), 'farhana@example.com');
  await userEvent.type(screen.getByLabelText('Message'), 'Hello');
  if (phone) await userEvent.type(screen.getByLabelText('Phone (optional)'), phone);
  await userEvent.click(screen.getByRole('button', { name: /send message/i }));
}

it('sends the message without an empty phone number', async () => {
  await fill();
  expect(post).toHaveBeenCalledWith('/contact', {
    name: 'Farhana',
    email: 'farhana@example.com',
    message: 'Hello',
    phone: undefined,
  });
  expect(screen.getByRole('status')).toHaveTextContent('Thank you');
});

it('checks the phone number first', async () => {
  await fill('123');
  expect(post).not.toHaveBeenCalled();
  expect(screen.getByText(/Enter a mobile number/)).toBeInTheDocument();
});

it('keeps the message when sending fails', async () => {
  post.mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 'Too many'));
  await fill();
  expect(screen.getByRole('alert')).toHaveTextContent('try again in 15 minutes');
  expect(screen.getByLabelText('Message')).toHaveValue('Hello');
});
