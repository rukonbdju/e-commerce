import { create } from 'zustand';

export interface Toast {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

export const useToasts = create<{ toasts: Toast[] }>(() => ({ toasts: [] }));

let lastId = 0;

export const showToast = (message: string, tone: Toast['tone'] = 'success') =>
  useToasts.setState(({ toasts }) => ({ toasts: [...toasts, { id: ++lastId, message, tone }] }));

export const dismissToast = (id: number) =>
  useToasts.setState(({ toasts }) => ({ toasts: toasts.filter((toast) => toast.id !== id) }));
