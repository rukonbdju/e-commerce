'use client';

import { useSearchParams } from 'next/navigation';
import { toQueryString, type Query } from '@/lib/api-client';

/** Next picks this up in useSearchParams, without the server round trip of router.replace. */
const replace = (query: Query) =>
  window.history.replaceState(null, '', window.location.pathname + toQueryString(query));

/** Filters kept in the URL, so that Back and reload return to the same list. */
export function useUrlFilters() {
  const params = useSearchParams();
  return {
    get: (name: string) => params.get(name) ?? '',
    page: Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1),
    /** Changes these filters; the list starts again at page 1 unless told otherwise. */
    set: (changes: Query) =>
      replace({
        ...Object.fromEntries(new URLSearchParams(window.location.search)),
        page: undefined,
        ...changes,
      }),
    /** Drops every other filter. */
    reset: replace,
  };
}
