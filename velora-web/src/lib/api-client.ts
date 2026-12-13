import { setSession, useAuth, type Session } from '@/store/auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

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

const unreachable = () =>
  new ApiError(0, 'NETWORK', 'Could not reach the server. Check your connection and try again.');

function unwrap<T>(status: number, text: string): ApiResult<T> {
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

async function send<T>(
  method: string,
  path: string,
  { body, token }: { body?: unknown; token?: string } = {},
): Promise<ApiResult<T>> {
  let status: number;
  let text: string;
  try {
    const response = await fetch(API_URL + path, {
      method,
      credentials: 'include', // the refresh cookie
      cache: 'no-store',
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    status = response.status;
    text = await response.text();
  } catch {
    throw unreachable();
  }
  return unwrap<T>(status, text);
}

/**
 * Runs one session change at a time across tabs. They share the refresh cookie, and using
 * an old one would end every session of the user.
 */
async function withSessionLock<T>(change: () => Promise<T>): Promise<T> {
  return navigator.locks ? await navigator.locks.request('velora-session', change) : change();
}

let refreshing: Promise<void> | null = null;

/** Gets a new access token. Only a rejected refresh token ends the session. */
export function restoreSession(): Promise<void> {
  refreshing ??= withSessionLock(async () => {
    try {
      setSession((await send<Session>('POST', '/auth/refresh')).data);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setSession(null);
      throw error;
    }
  }).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function login(email: string, password: string): Promise<Session> {
  return withSessionLock(async () => {
    const { data } = await send<Session>('POST', '/auth/login', { body: { email, password } });
    setSession(data);
    return data;
  });
}

export async function logout(): Promise<void> {
  await withSessionLock(() => send('POST', '/auth/logout'));
  setSession(null);
}

/** Sends with the current token, and once more with a new one if it has expired. */
async function withToken<T>(request: (token?: string) => Promise<T>): Promise<T> {
  const currentToken = () => useAuth.getState().session?.accessToken;
  const token = currentToken();
  try {
    return await request(token);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    // Another request may have refreshed it while this one was on its way.
    if (currentToken() === token) await restoreSession();
    return request(currentToken());
  }
}

export function toQueryString(query: Query = {}): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(name, String(value));
  }
  return params.size > 0 ? `?${params}` : '';
}

const call = <T>(method: string, path: string, body?: unknown) =>
  withToken((token) => send<T>(method, path, { body, token }));

export const api = {
  get: <T>(path: string, query?: Query) => call<T>('GET', path + toQueryString(query)),
  post: <T>(path: string, body: unknown) => call<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => call<T>('PATCH', path, body),
  delete: <T>(path: string) => call<T>('DELETE', path),
};

/** Posts one file as form data. Uses XMLHttpRequest because fetch can't report progress. */
export function uploadFile<T>(
  path: string,
  field: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<ApiResult<T>> {
  return withToken(
    (token) =>
      new Promise((resolve, reject) => {
        const body = new FormData();
        body.append(field, file);
        const xhr = new XMLHttpRequest();
        xhr.open('POST', API_URL + path);
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.upload.onprogress = ({ loaded, total }) =>
          onProgress(Math.round((loaded / total) * 100));
        xhr.onerror = () => reject(unreachable());
        xhr.onload = () => {
          try {
            resolve(unwrap<T>(xhr.status, xhr.responseText));
          } catch (error) {
            reject(error);
          }
        };
        xhr.send(body);
      }),
  );
}
