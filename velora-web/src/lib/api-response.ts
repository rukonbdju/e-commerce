// Shared by the browser (api-client.ts) and the server (api-server.ts).

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResult<T> {
  data: T;
  meta?: PageMeta;
}

export type Query = Record<string, string | number | boolean | undefined>;

/** The API's messages start with the property name, which the form already shows as a label. */
function fieldMessages(details: unknown): Record<string, string> {
  const fields: Record<string, string> = {};
  if (!Array.isArray(details)) return fields;
  for (const { field, messages } of details as { field?: string; messages?: string[] }[]) {
    if (!field || !messages?.[0]) continue;
    const name = field.split('.').at(-1)!;
    const [message] = messages;
    fields[field] = message.startsWith(`${name} `) ? `This${message.slice(name.length)}` : message;
  }
  return fields;
}

export class ApiError extends Error {
  constructor(
    /** The HTTP status, or 0 when the API could not be reached. */
    readonly status: number,
    readonly code: string,
    message: string,
    /** Messages by field, with nested ones named like `attributes.0.value`. */
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const unreachable = () =>
  new ApiError(0, 'NETWORK', 'Could not reach the server. Check your connection and try again.');

/** Reads the API's response envelope, throwing an `ApiError` unless it succeeded. */
export function unwrap<T>(status: number, text: string): ApiResult<T> {
  let body: {
    success?: boolean;
    data: T;
    meta?: PageMeta;
    error?: { code: string; message: string; details?: unknown };
  } | null = null;
  try {
    body = JSON.parse(text);
  } catch {
    // Not from the API, such as an error page from Nginx.
  }
  if (body?.success) return { data: body.data, meta: body.meta };
  if (body?.error) {
    const { code, message, details } = body.error;
    throw new ApiError(status, code, message, fieldMessages(details));
  }
  throw new ApiError(status, 'BAD_RESPONSE', 'The server had a problem. Please try again.');
}

export function toQueryString(query: Query = {}): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(name, String(value));
  }
  return params.size > 0 ? `?${params}` : '';
}
