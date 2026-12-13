'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, toQueryString, type ApiResult, type Query } from '@/lib/api-client';

export const asApiError = (error: unknown) =>
  error instanceof ApiError
    ? error
    : new ApiError(0, 'UNKNOWN', 'Something went wrong. Please try again.');

/** Loads `path`, keeping the previous result on screen until the next one arrives. */
export function useQuery<T>(path: string, query?: Query) {
  const url = path + toQueryString(query);
  const [version, setVersion] = useState(0);
  const key = `${version} ${url}`;
  const [state, setState] = useState<{
    key: string;
    result?: ApiResult<T>;
    error?: ApiError;
  }>({ key: '' });

  useEffect(() => {
    let current = true;
    api.get<T>(url).then(
      (result) => current && setState({ key, result }),
      (error: unknown) => {
        if (current) setState(({ result }) => ({ key, result, error: asApiError(error) }));
      },
    );
    return () => {
      current = false;
    };
  }, [key, url]);

  return {
    data: state.result?.data,
    meta: state.result?.meta,
    error: state.error,
    loading: state.key !== key,
    reload: useCallback(() => setVersion((value) => value + 1), []),
  };
}

/** Runs a change, tracking whether it is busy and what the API objected to. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const run = useCallback(async (change: () => Promise<unknown>): Promise<ApiError | null> => {
    setBusy(true);
    setError(null);
    try {
      await change();
      return null;
    } catch (cause) {
      const failure = asApiError(cause);
      setError(failure);
      return failure;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, fields: error?.fields ?? {}, run };
}
