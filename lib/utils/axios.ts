import Axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { generateToastId, toast } from '../components/Sonner/toast';
import { getConfig } from '../config';

// Extend AxiosRequestConfig with custom options
declare module 'axios' {
  export interface AxiosRequestConfig {
    public?: boolean;
    skipAuthRedirect?: boolean;
    showSuccessToast?: boolean;
    showErrorToast?: boolean;
    successMessage?: string;
    loadingMessage?: string;
    _toastId?: string;
  }
}

interface ApiErrorResponse {
  title?: string;
  label?: string;
  status?: number;
  detail?: string;
  message?: string;
  errors?: Array<{ field: string; message: string }>;
}

// State
interface SessionState {
  accessToken: string | null;
  // When the access token runs out; one set without saying so counts as good until the server refuses it
  accessTokenExpiresAt: number;
  refreshTimer: ReturnType<typeof setTimeout> | null;
  sessionRecoveryPromise: Promise<boolean> | null;
  csrfToken: string | null;
  csrfFetchPromise: Promise<string | null> | null;
}

// Kept on the page, as an app and each micro-frontend it loads carry their own copy of this file: one token and one
// refresh timer serve them all
const SESSION_KEY = Symbol.for('@vritti/quantum-ui/session');
const page = globalThis as { [SESSION_KEY]?: SessionState };
page[SESSION_KEY] ??= {
  accessToken: null,
  accessTokenExpiresAt: Number.POSITIVE_INFINITY,
  refreshTimer: null,
  sessionRecoveryPromise: null,
  csrfToken: null,
  csrfFetchPromise: null,
};
const session = page[SESSION_KEY];

// Token Management
export const setToken = (token: string): void => {
  if (token && typeof token === 'string') {
    session.accessToken = token;
    session.accessTokenExpiresAt = Number.POSITIVE_INFINITY;
  }
};

export const getToken = (): string | null => session.accessToken;

export const clearToken = (): void => {
  session.accessToken = null;
  cancelTokenRefresh();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('auth-state-change'));
  }
};

// CSRF Token Management
export const setCsrfToken = (token: string): void => {
  if (token && typeof token === 'string') {
    session.csrfToken = token;
  }
};

export const getCsrfToken = (): string | null => session.csrfToken;

export const clearCsrfToken = (): void => {
  session.csrfToken = null;
};

// Session Recovery & Refresh

// A token this close to running out is replaced before it is used
const EXPIRY_MARGIN_MS = 10_000;

// Runs one token request at a time across the browser's tabs. They share the refresh cookie and each refresh replaces it,
// so a request sent beside another's refresh would carry the cookie that one just used up
function oneTabAtATime<T>(request: () => Promise<T>): Promise<T> {
  // Browsers offer locks on secure pages only
  if (typeof navigator === 'undefined' || !navigator.locks) return request();
  // Its type wraps the promise it is given in another one
  return navigator.locks.request('quantum-ui-session', request) as Promise<unknown> as Promise<T>;
}

// Recovers session from httpOnly cookie
export async function recoverToken(): Promise<{ success: boolean; expiresIn: number }> {
  const config = getConfig();

  try {
    const response = await oneTabAtATime(() =>
      Axios.get<{ accessToken: string; expiresIn: number }>(config.auth.tokenEndpoint, {
        baseURL: config.axios.baseURL,
        withCredentials: true,
        timeout: config.axios.timeout,
      }),
    );

    if (response.data.accessToken) {
      setToken(response.data.accessToken);
      return { success: true, expiresIn: response.data.expiresIn };
    }

    return { success: false, expiresIn: 0 };
  } catch (error) {
    clearToken();
    // Show toast with RFC 9457 label and detail when session is invalid
    if (Axios.isAxiosError(error) && error.response?.status === 401) {
      const data = error.response.data as ApiErrorResponse;
      const title = data?.label || data?.title || 'Session expired';
      toast.error(title, { description: data?.detail });
    }
    return { success: false, expiresIn: 0 };
  }
}

// Gets an access token when there is none, or it ran out while the computer slept (used by request interceptor)
async function recoverTokenIfNeeded(): Promise<boolean> {
  const config = getConfig();

  // Skip recovery if disabled
  if (!config.auth.sessionRecoveryEnabled) return true;

  if (session.accessToken && Date.now() < session.accessTokenExpiresAt - EXPIRY_MARGIN_MS) return true;

  if (session.sessionRecoveryPromise) {
    return session.sessionRecoveryPromise;
  }

  session.sessionRecoveryPromise = (async () => {
    try {
      const result = await recoverToken();
      if (result.success) {
        scheduleTokenRefresh(result.expiresIn);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      session.sessionRecoveryPromise = null;
    }
  })();

  return session.sessionRecoveryPromise;
}

// Schedules proactive token refresh at 80% of token lifetime
export function scheduleTokenRefresh(expiresIn: number): void {
  cancelTokenRefresh();
  session.accessTokenExpiresAt = Date.now() + expiresIn * 1000;

  const refreshAt = expiresIn * 0.8 * 1000;

  session.refreshTimer = setTimeout(async () => {
    const config = getConfig();

    try {
      // Public, as it goes by the cookie. The user did not ask for it, so a failure shows nothing
      const response = await oneTabAtATime(() =>
        axios.post<{ accessToken: string; expiresIn: number }>(
          config.auth.refreshEndpoint,
          {},
          {
            baseURL: config.axios.baseURL,
            withCredentials: true,
            timeout: config.axios.timeout,
            public: true,
            showErrorToast: false,
          },
        ),
      );

      if (response.data.accessToken) {
        setToken(response.data.accessToken);
        scheduleTokenRefresh(response.data.expiresIn);
      }
    } catch {
      clearToken();
    }
  }, refreshAt);
}

export function cancelTokenRefresh(): void {
  if (session.refreshTimer) {
    clearTimeout(session.refreshTimer);
    session.refreshTimer = null;
  }
}

// CSRF Token Fetching
async function fetchCsrfToken(): Promise<string | null> {
  if (session.csrfFetchPromise) return session.csrfFetchPromise;

  session.csrfFetchPromise = (async () => {
    try {
      const config = getConfig();
      if (!config.csrf.enabled) return null;

      const response = await Axios.get(config.csrf.endpoint, {
        baseURL: config.axios.baseURL,
        withCredentials: config.axios.withCredentials,
        timeout: config.axios.timeout,
      });

      const token = response.data?.csrfToken;
      if (token && typeof token === 'string') {
        setCsrfToken(token);
        return token;
      }
      return null;
    } catch {
      return null;
    } finally {
      session.csrfFetchPromise = null;
    }
  })();

  return session.csrfFetchPromise;
}

// Axios Instance & Interceptors
function createAxiosInstance(): AxiosInstance {
  const config = getConfig();
  return Axios.create({
    baseURL: config.axios.baseURL,
    withCredentials: config.axios.withCredentials,
    headers: config.axios.headers,
    timeout: config.axios.timeout,
  });
}

export const axios: AxiosInstance = createAxiosInstance();

// Request interceptor: auto-recover session, add headers
axios.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const quantumConfig = getConfig();
  const isPublicRequest = (config as { public?: boolean }).public === true;

  // Auto-recover session for protected requests
  if (!isPublicRequest) {
    const hasSession = await recoverTokenIfNeeded();
    if (!hasSession) {
      return Promise.reject(new Error('No valid session'));
    }
  }

  // Add Authorization header
  const token = getToken();
  if (token) {
    config.headers[quantumConfig.auth.tokenHeaderName] = `${quantumConfig.auth.tokenPrefix} ${token}`;
  }

  // Call custom request interceptor if configured
  if (quantumConfig.axios.onRequest) {
    await quantumConfig.axios.onRequest(config);
  }

  // Add CSRF token for state-changing requests
  const isStateChanging = ['post', 'put', 'patch', 'delete'].includes(config.method?.toLowerCase() || '');

  if (isStateChanging && quantumConfig.csrf.enabled) {
    let csrf = getCsrfToken();
    if (!csrf) csrf = await fetchCsrfToken();
    if (csrf) config.headers[quantumConfig.csrf.headerName] = csrf;
  }

  // Show loading toast if loadingMessage is provided
  const loadingMessage = (config as { loadingMessage?: string }).loadingMessage;
  if (loadingMessage) {
    const toastId = generateToastId();
    (config as { _toastId?: string })._toastId = toastId;
    toast.loading(loadingMessage, { id: toastId });
  }

  return config;
});

// Response interceptor: handle success toasts and errors
axios.interceptors.response.use(
  (response) => {
    const config = response.config;
    const method = config.method?.toUpperCase();
    const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method || '');
    const toastId = (config as { _toastId?: string })._toastId;

    // If there was a loading toast, update it
    if (toastId) {
      const message = config.successMessage || response.data?.message;
      if (message) {
        toast.success(message, { id: toastId });
      } else {
        // No message - just show brief success to dismiss loading
        toast.success('Done', { id: toastId, duration: 1000 });
      }
    } else {
      // Original behavior - show success toast for mutations
      const showSuccess = config.showSuccessToast ?? isMutation;

      if (showSuccess) {
        // Use custom message if provided, otherwise use API response message
        const message = config.successMessage || response.data?.message;
        if (message) {
          toast.success(message);
        }
      }
    }

    return response;
  },
  (error: AxiosError<ApiErrorResponse>) => {
    const config = error.config;
    const method = config?.method?.toUpperCase();
    const isGet = method === 'GET';
    const showError = isGet ? false : (config?.showErrorToast ?? true);
    const status = error.response?.status;
    const errorData = error.response?.data;
    const isPublicRequest = (config as { public?: boolean })?.public === true;
    const toastId = (config as { _toastId?: string })?._toastId;

    // Handle 401 - clear session and let event listeners handle navigation
    if (status === 401 && !isPublicRequest) {
      if (showError) {
        const errorTitle = errorData?.label || errorData?.title || 'Session expired';
        const errorDescription = errorData?.detail;
        if (toastId) {
          toast.error(errorTitle, { id: toastId, description: errorDescription });
        } else {
          toast.error(errorTitle, { description: errorDescription });
        }
      }
      clearToken();
      cancelTokenRefresh();
      return Promise.reject(error);
    }

    // Show toast for server errors (5xx)
    if (showError && status && status >= 500) {
      const errorMessage = errorData?.message || errorData?.detail || 'Something went wrong. Please try again.';
      if (toastId) {
        toast.error('Server Error', { id: toastId, description: errorMessage });
      } else {
        toast.error('Server Error', { description: errorMessage });
      }
    }

    // Show toast for actual network errors only — not internal session rejections
    if (showError && !error.response && Axios.isAxiosError(error)) {
      if (toastId) {
        toast.error('Network Error', { id: toastId, description: 'Please check your internet connection.' });
      } else {
        toast.error('Network Error', { description: 'Please check your internet connection.' });
      }
    }

    // Show toast for 4xx errors (non-401) — Form suppresses via showErrorToast: false
    if (showError && status && status >= 400 && status < 500 && status !== 401) {
      const errorTitle = errorData?.label || errorData?.title || 'Request failed';
      const errorDescription = errorData?.detail;
      if (toastId) {
        toast.error(errorTitle, { id: toastId, description: errorDescription });
      } else {
        toast.error(errorTitle, { description: errorDescription });
      }
    }

    return Promise.reject(error);
  },
);

export default axios;

// The problem detail a failed request carries (RFC 9457), if any
export function problemDetail(error: unknown): string | undefined {
  const detail = Axios.isAxiosError(error) ? error.response?.data?.detail : undefined;
  return typeof detail === 'string' ? detail : undefined;
}
