import { supabaseBrowser } from '@/lib/supabase-browser';

export class ApiAuthError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiAuthError';
    this.status = status;
    this.code = code;
  }
}

export interface AuthFetchOptions extends RequestInit {
  /** Skip attaching Authorization header (for explicitly public routes). */
  skipAuth?: boolean;
  /** Disable in-flight GET request deduplication for this call. */
  skipDedupe?: boolean;
  /** If true, redirect to /auth/login?error=session_expired when session cannot be recovered. */
  redirectOnUnauthorized?: boolean;
}

const EXPIRY_BUFFER_MS = 60_000; // Refresh proactively 60s before expiry
let refreshPromise: Promise<string | null> | null = null;
let isHandlingUnauthorized = false;
const inFlightGets = new Map<string, Promise<Response>>();

/**
 * Ensures same-origin `/api/...` URLs end with a trailing slash before any query string
 * to match Next.js `trailingSlash: true` and prevent 308 redirects (which duplicate
 * requests and can drop Authorization headers behind some reverse proxies such as Hostinger).
 */
export function normalizeApiUrl(input: string): string {
  if (!input.startsWith('/api/')) return input;
  const hashIndex = input.indexOf('#');
  const hash = hashIndex >= 0 ? input.slice(hashIndex) : '';
  const withoutHash = hashIndex >= 0 ? input.slice(0, hashIndex) : input;
  const queryIndex = withoutHash.indexOf('?');
  const path = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
  const query = queryIndex >= 0 ? withoutHash.slice(queryIndex) : '';
  const normalizedPath = path.endsWith('/') ? path : `${path}/`;
  return `${normalizedPath}${query}${hash}`;
}

/**
 * Clears all legacy client-side user cache keys and the navigation hint cookie.
 */
export function clearClientAuthState(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('user');
    localStorage.removeItem('currentUser');
    sessionStorage.removeItem('user');
    document.cookie =
      'user=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
  } catch {
    // Ignore storage access errors in restricted browsing contexts
  }
}

/**
 * Writes the non-authoritative navigation cookie used only by Next.js middleware
 * to avoid flashing protected dashboard shells before redirecting unauthenticated users.
 * Backend security never trusts this cookie; all API calls verify the Supabase JWT.
 */
export function syncNavigationCookie(
  user: { id: string; email?: string; role: string; full_name?: string; is_active?: boolean; is_approved?: boolean } | null,
  rememberMe = false
): void {
  if (typeof window === 'undefined') return;
  try {
    if (!user) {
      clearClientAuthState();
      return;
    }
    const minimalUser = {
      id: user.id,
      role: user.role,
      email: user.email || '',
      full_name: user.full_name || '',
      is_active: user.is_active !== false,
      is_approved: user.is_approved !== false,
    };
    const serialized = JSON.stringify(minimalUser);
    if (rememberMe) {
      localStorage.setItem('user', serialized);
      sessionStorage.removeItem('user');
    } else {
      sessionStorage.setItem('user', serialized);
    }
    const maxAge = rememberMe ? '; max-age=2592000' : '';
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `user=${encodeURIComponent(serialized)}; path=/; SameSite=Lax${maxAge}${secure}`;
  } catch {
    // Ignore storage/cookie failures
  }
}

/**
 * Performs a single-flight Supabase session refresh so concurrent requests
 * never race or trigger duplicate refresh token calls.
 */
async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const { data, error } = await supabaseBrowser.auth.refreshSession();
      if (error || !data.session?.access_token) {
        return null;
      }
      return data.session.access_token;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Returns a valid Supabase access token from the active browser session,
 * proactively refreshing it when expired or within 60 seconds of expiration.
 */
export async function getAccessToken(options?: {
  forceRefresh?: boolean;
}): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  if (options?.forceRefresh) {
    return refreshAccessTokenSingleFlight();
  }

  try {
    const {
      data: { session },
      error,
    } = await supabaseBrowser.auth.getSession();

    if (error || !session) {
      return null;
    }

    const expiresAtMs = session.expires_at ? session.expires_at * 1000 : null;
    const isExpiringSoon =
      expiresAtMs !== null && expiresAtMs - Date.now() < EXPIRY_BUFFER_MS;

    if (!session.access_token || isExpiringSoon) {
      const refreshed = await refreshAccessTokenSingleFlight();
      return refreshed || session.access_token || null;
    }

    return session.access_token;
  } catch {
    return null;
  }
}

function handleExpiredSession(redirectOnUnauthorized: boolean): void {
  if (typeof window === 'undefined') return;
  if (isHandlingUnauthorized) return;

  const pathname = window.location.pathname;
  const isOnAuthPage =
    pathname.startsWith('/auth/') || pathname.startsWith('/admin-login');

  if (isOnAuthPage) return;

  isHandlingUnauthorized = true;
  clearClientAuthState();

  void supabaseBrowser.auth
    .signOut({ scope: 'local' })
    .catch(() => undefined)
    .finally(() => {
      if (redirectOnUnauthorized) {
        window.location.href = '/auth/login?error=session_expired';
      } else {
        setTimeout(() => {
          isHandlingUnauthorized = false;
        }, 1000);
      }
    });
}

function createUnauthorizedResponse(message: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function executeAuthenticatedFetch(
  url: string,
  options: AuthFetchOptions
): Promise<Response> {
  const {
    skipAuth = false,
    skipDedupe: _skipDedupe,
    redirectOnUnauthorized = false,
    headers: rawHeaders,
    ...rest
  } = options;

  const buildHeaders = (token: string | null): Headers => {
    const headers = new Headers(rawHeaders);
    if (token && !skipAuth) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (
      rest.body &&
      typeof rest.body === 'string' &&
      !headers.has('Content-Type')
    ) {
      headers.set('Content-Type', 'application/json');
    }
    return headers;
  };

  if (skipAuth) {
    return fetch(url, {
      ...rest,
      headers: buildHeaders(null),
      cache: rest.cache ?? 'no-store',
    });
  }

  const initialToken = await getAccessToken();
  if (!initialToken) {
    handleExpiredSession(redirectOnUnauthorized);
    return createUnauthorizedResponse(
      'Your session has expired. Please sign in again.'
    );
  }

  const firstResponse = await fetch(url, {
    ...rest,
    headers: buildHeaders(initialToken),
    credentials: rest.credentials ?? 'same-origin',
    cache: rest.cache ?? 'no-store',
  });

  if (firstResponse.status !== 401) {
    return firstResponse;
  }

  // Attempt exactly ONE single-flight refresh & retry on 401
  const refreshedToken = await getAccessToken({ forceRefresh: true });
  if (!refreshedToken || refreshedToken === initialToken) {
    handleExpiredSession(redirectOnUnauthorized);
    return firstResponse;
  }

  const retryResponse = await fetch(url, {
    ...rest,
    headers: buildHeaders(refreshedToken),
    credentials: rest.credentials ?? 'same-origin',
    cache: rest.cache ?? 'no-store',
  });

  if (retryResponse.status === 401) {
    handleExpiredSession(redirectOnUnauthorized);
  }

  return retryResponse;
}

/**
 * Centralized authenticated `fetch` wrapper for all protected API endpoints.
 * - Normalizes `/api/...` trailing slashes (prevents Hostinger/Next.js 308 redirects)
 * - Injects `Authorization: Bearer <supabase_access_token>` from active session
 * - Deduplicates concurrent identical GET requests
 * - Proactively refreshes expiring tokens and performs at most one 401 retry
 */
export async function authFetch(
  input: string,
  options: AuthFetchOptions = {}
): Promise<Response> {
  const url = normalizeApiUrl(input);
  const method = (options.method || 'GET').toUpperCase();
  const shouldDedupe =
    method === 'GET' && !options.skipDedupe && !options.signal && !options.body;

  if (!shouldDedupe) {
    return executeAuthenticatedFetch(url, options);
  }

  const existing = inFlightGets.get(url);
  if (existing) {
    const res = await existing;
    return res.clone();
  }

  const promise = executeAuthenticatedFetch(url, options).finally(() => {
    inFlightGets.delete(url);
  });
  inFlightGets.set(url, promise);

  const response = await promise;
  return response.clone();
}

/**
 * Convenience helper that executes `authFetch`, parses JSON, and throws
 * a typed `ApiAuthError` on non-2xx responses.
 */
export async function authJson<T = Record<string, unknown>>(
  input: string,
  options: AuthFetchOptions = {}
): Promise<T> {
  const response = await authFetch(input, options);
  const data = (await response.json().catch(() => ({}))) as T & {
    error?: string;
    code?: string;
  };

  if (!response.ok) {
    throw new ApiAuthError(
      data?.error || `Request failed with status ${response.status}`,
      response.status,
      data?.code
    );
  }

  return data;
}
