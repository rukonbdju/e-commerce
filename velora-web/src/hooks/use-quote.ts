'use client';

import { useEffect, useState } from 'react';
import { api, type ApiError } from '@/lib/api-client';
import { tokenHeader } from '@/lib/cart';
import type { OrderQuote, OrderRequest } from '@/types/order';
import { asApiError } from './use-api';

export type QuoteRequest = Pick<OrderRequest, 'division' | 'district' | 'area' | 'couponCode'>;

const TYPING_PAUSE_MS = 400;

/**
 * What the order will cost, asked again when the request or the bag changes. `bag` is any text
 * that differs when the bag does. A null request asks nothing.
 */
export function useQuote(request: QuoteRequest | null, bag: string) {
  const [version, setVersion] = useState(0);
  const body = request && JSON.stringify(request);
  const key = body && `${version} ${bag} ${body}`;
  const [state, setState] = useState<{ key?: string; quote?: OrderQuote; error?: ApiError }>({});

  useEffect(() => {
    if (!key || !body) return;
    let current = true;
    const timer = setTimeout(() => {
      api.post<OrderQuote>('/orders/preview', JSON.parse(body), tokenHeader()).then(
        ({ data: quote }) => current && setState({ key, quote }),
        (error: unknown) => current && setState({ key, error: asApiError(error) }),
      );
    }, TYPING_PAUSE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [key, body]);

  const isCurrent = key !== null && state.key === key;
  return {
    quote: isCurrent ? state.quote : undefined,
    error: isCurrent ? state.error : undefined,
    loading: key !== null && !isCurrent,
    retry: () => setVersion((value) => value + 1),
  };
}
