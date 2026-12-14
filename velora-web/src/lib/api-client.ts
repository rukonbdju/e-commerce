import { setSession, useAuth, type Session } from '@/store/auth';
import {
  API_URL,
  ApiError,
  toQueryString,
  unreachable,
  unwrap,
  type ApiResult,
  type Query,
} from './api-response';

export { ApiError, toQueryString };
export type { ApiResult, PageMeta, Query } from './api-response';

/** Such as `X-Cart-Token`. */
type ExtraHeaders = Record<string, string>;

async function send<T>(
  method: string,
  path: string,
  { body, token, headers }: { body?: unknown; token?: string; headers?: ExtraHeaders } = {},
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
        ...headers,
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

const startSession = (path: string, body: object): Promise<Session> =>
  withSessionLock(async () => {
    const { data } = await send<Session>('POST', path, { body });
    setSession(data);
    return data;
  });

export const login = (email: string, password: string): Promise<Session> =>
  startSession('/auth/login', { email, password });

/** Creates a customer account and logs in. */
export const register = (account: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<Session> => startSession('/auth/register', account);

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

/** Changing the password ends every session and starts a new one here. */
export const changePassword = (passwords: {
  currentPassword: string;
  password: string;
}): Promise<void> =>
  withToken((token) =>
    withSessionLock(async () => {
      const options = { body: passwords, token };
      setSession((await send<Session>('PATCH', '/account/password', options)).data);
    }),
  );

const call = <T>(method: string, path: string, body?: unknown, headers?: ExtraHeaders) =>
  withToken((token) => send<T>(method, path, { body, token, headers }));

export const api = {
  get: <T>(path: string, query?: Query, headers?: ExtraHeaders) =>
    call<T>('GET', path + toQueryString(query), undefined, headers),
  post: <T>(path: string, body: unknown, headers?: ExtraHeaders) =>
    call<T>('POST', path, body, headers),
  patch: <T>(path: string, body: unknown, headers?: ExtraHeaders) =>
    call<T>('PATCH', path, body, headers),
  delete: <T>(path: string, headers?: ExtraHeaders) => call<T>('DELETE', path, undefined, headers),
};

/** Gets a file, which comes without the API's response envelope. */
export const download = (path: string, query?: Query): Promise<Blob> =>
  withToken(async (token) => {
    let response: Response;
    let file: Blob;
    try {
      response = await fetch(API_URL + path + toQueryString(query), {
        credentials: 'include',
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      file = await response.blob();
    } catch {
      throw unreachable();
    }
    if (!response.ok) unwrap(response.status, await file.text()); // throws
    return file;
  });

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
