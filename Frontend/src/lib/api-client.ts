export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly errors?: ApiFieldError[];

  constructor(status: number, message: string, code = 'API_ERROR', errors?: ApiFieldError[]) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/$/, '');

type TokenGetter = () => string | null;
type TokenSetter = (token: string | null) => void;
type UnauthorizedHandler = () => void;

let getAccessToken: TokenGetter = () => null;
let setAccessToken: TokenSetter = () => {};
let onUnauthorized: UnauthorizedHandler = () => {};

/**
 * Registers in-memory token callbacks from the Zustand auth store.
 * Avoids circular imports while ensuring tokens are never read from localStorage.
 */
export function configureApiClientAuth(config: {
  getAccessToken: TokenGetter;
  setAccessToken: TokenSetter;
  onUnauthorized: UnauthorizedHandler;
}): void {
  getAccessToken = config.getAccessToken;
  setAccessToken = config.setAccessToken;
  onUnauthorized = config.onUnauthorized;
}

let inFlightRefresh: Promise<string | null> | null = null;
let inFlightRefreshRequest: Promise<ApiEnvelope<unknown>> | null = null;

function stripAuthorizationHeader(headers?: HeadersInit): Record<string, string> {
  if (!headers) return {};
  const result: Record<string, string> = {};
  if (headers instanceof Headers) {
    headers.forEach((value, key) => {
      if (key.toLowerCase() !== 'authorization') result[key] = value;
    });
    return result;
  }
  if (Array.isArray(headers)) {
    for (const [key, value] of headers) {
      if (key.toLowerCase() !== 'authorization') result[key] = value;
    }
    return result;
  }
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() !== 'authorization' && value !== undefined) {
      result[key] = String(value);
    }
  }
  return result;
}

/**
 * Deduplicated session refresh call shared between authService.refresh() and 401 retries,
 * ensuring single-use rotating refresh tokens are never submitted twice concurrently.
 */
export async function refreshSessionRequest<T>(): Promise<ApiEnvelope<T>> {
  if (!inFlightRefreshRequest) {
    inFlightRefreshRequest = (async () => {
      let response: Response;
      try {
        response = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
      } catch {
        throw new ApiClientError(
          0,
          'Unable to reach the BillSphere server. Please check your connection and try again.',
          'NETWORK_ERROR',
        );
      }

      let payload: Record<string, unknown> | null = null;
      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        payload = (await response.json()) as Record<string, unknown>;
      }

      if (!response.ok) {
        throw new ApiClientError(
          response.status,
          (payload?.message as string) ?? 'Your session has expired. Please sign in again.',
          (payload?.code as string) ?? 'UNAUTHORIZED',
          payload?.errors as ApiFieldError[] | undefined,
        );
      }

      return payload as unknown as ApiEnvelope<unknown>;
    })().finally(() => {
      inFlightRefreshRequest = null;
    });
  }
  return inFlightRefreshRequest as Promise<ApiEnvelope<T>>;
}

async function attemptTokenRefresh(): Promise<string | null> {
  if (!inFlightRefresh) {
    inFlightRefresh = (async () => {
      try {
        const json = await refreshSessionRequest<{ accessToken?: string }>();
        const nextToken = json.data?.accessToken ?? null;
        if (nextToken) {
          setAccessToken(nextToken);
        }
        return nextToken;
      } catch {
        return null;
      } finally {
        inFlightRefresh = null;
      }
    })();
  }
  return inFlightRefresh;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuth?: boolean;
  skipRefreshOn401?: boolean;
}

export async function apiFetchResponse(
  path: string,
  options: RequestOptions = {},
): Promise<Response> {
  const { body, headers, skipAuth = false, skipRefreshOn401 = false, ...rest } = options;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const token = skipAuth ? null : getAccessToken();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const requestHeaders: Record<string, string> = {
    ...(body !== undefined && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...stripAuthorizationHeader(headers),
  };

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      ...rest,
      credentials: 'include',
      headers: requestHeaders,
      ...(body !== undefined
        ? { body: isFormData ? (body as FormData) : JSON.stringify(body) }
        : {}),
    });
  } catch {
    throw new ApiClientError(
      0,
      'Unable to reach the BillSphere server. Please check your connection and try again.',
      'NETWORK_ERROR',
    );
  }

  if (response.status === 401 && !skipAuth && !skipRefreshOn401 && normalizedPath !== '/auth/refresh') {
    const refreshedToken = await attemptTokenRefresh();
    if (refreshedToken) {
      return apiFetchResponse(path, {
        ...options,
        headers: stripAuthorizationHeader(headers),
        skipRefreshOn401: true,
      });
    }
    onUnauthorized();
  }

  return response;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiEnvelope<T>> {
  const response = await apiFetchResponse(path, options);

  let payload: Record<string, unknown> | null = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    payload = (await response.json()) as Record<string, unknown>;
  }

  if (!response.ok) {
    throw new ApiClientError(
      response.status,
      (payload?.message as string) ?? 'Something went wrong. Please try again.',
      (payload?.code as string) ?? 'API_ERROR',
      payload?.errors as ApiFieldError[] | undefined,
    );
  }

  return payload as unknown as ApiEnvelope<T>;
}
