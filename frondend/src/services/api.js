import axios from 'axios';
import { sanitizePayload } from '../utils/security';

// Base API configuration with local backend fallback for development and environment override for production
const API_BASE_URL = process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8080' : '');

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Enables sending and receiving HttpOnly cookies (refresh tokens)
});

// Access token storage with persistent fallback across reloads and tab navigations
let inMemoryToken = 
  sessionStorage.getItem('kd_access_token') || 
  localStorage.getItem('kd_access_token') || 
  null;

export const setAccessToken = (token) => {
  inMemoryToken = token;
  if (token) {
    try { sessionStorage.setItem('kd_access_token', token); } catch (e) {}
    try { localStorage.setItem('kd_access_token', token); } catch (e) {}
  } else {
    try { sessionStorage.removeItem('kd_access_token'); } catch (e) {}
    try { localStorage.removeItem('kd_access_token'); } catch (e) {}
  }
};

export const getAccessToken = () => {
  return inMemoryToken;
};

// Function provider allowing api to lazily request an access token before first dispatch
let tokenProvider = null;
export const setTokenProvider = (fn) => {
  tokenProvider = fn;
};

// Rule 5: Network Latency & Progress Tracker
let activeRequestsCount = 0;
let slowNetworkTimer = null;

const startRequestTracking = () => {
  activeRequestsCount++;
  if (!slowNetworkTimer) {
    slowNetworkTimer = setTimeout(() => {
      if (activeRequestsCount > 0) {
        window.dispatchEvent(new CustomEvent('kd_slow_network', { detail: { slow: true } }));
      }
    }, 2200);
  }
};

const finishRequestTracking = () => {
  activeRequestsCount = Math.max(0, activeRequestsCount - 1);
  if (activeRequestsCount === 0) {
    if (slowNetworkTimer) {
      clearTimeout(slowNetworkTimer);
      slowNetworkTimer = null;
    }
    window.dispatchEvent(new CustomEvent('kd_slow_network', { detail: { slow: false } }));
  }
};

// Request Interceptor: injects Bearer token into Authorization header
api.interceptors.request.use(
  async (config) => {
    startRequestTracking();
    // Avoid recursion on public auth endpoints when lazily fetching token
    const isPublicAuthEndpoint =
      config.url?.includes('/api/auth/login') ||
      config.url?.includes('/api/auth/refresh') ||
      config.url?.includes('/api/auth/mfa/verify') ||
      config.url?.includes('/api/auth/forgot-password') ||
      config.url?.includes('/api/auth/reset-password');

    let token = getAccessToken();
    if (!token && tokenProvider && !isPublicAuthEndpoint) {
      try {
        token = await tokenProvider();
      } catch (e) {
        // Continue if provider throws
      }
    }

    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }

    // XSS Form Defense: Sanitize request payload strings before dispatch
    if (config.data && typeof config.data === 'object' && !(config.data instanceof FormData)) {
      config.data = sanitizePayload(config.data);
    }

    return config;
  },
  (error) => {
    finishRequestTracking();
    return Promise.reject(error);
  }
);

// Response Interceptor: handles 401 Unauthorized by attempting a token refresh
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => {
    finishRequestTracking();
    return response;
  },
  async (error) => {
    finishRequestTracking();
    const originalRequest = error.config;

    // Rule 7: Permission Denied Interception (HTTP 403)
    if (error.response?.status === 403) {
      window.dispatchEvent(new CustomEvent('kd_permission_denied', {
        detail: {
          url: originalRequest?.url,
          action: originalRequest?.url || 'Operation',
          message: error.response?.data?.message || 'Access Denied: Action requires RBAC Tier 3 (Security Officer / Executive Clearance).'
        }
      }));
    }

    // Only attempt refresh on 401 if not already refreshing and not an auth endpoint
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/api/auth/login') &&
      !originalRequest.url?.includes('/api/auth/refresh') &&
      !originalRequest.url?.includes('/api/auth/mfa/verify')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers['Authorization'] = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshResponse = await axios.post(
          `${API_BASE_URL}/api/auth/refresh`,
          {},
          { withCredentials: true }
        );

        const newAccessToken = refreshResponse.data?.data?.accessToken;
        if (newAccessToken) {
          setAccessToken(newAccessToken);
          processQueue(null, newAccessToken);
          originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Clear stale token so tokenProvider generates a fresh session instead of reusing expired credentials
        setAccessToken(null);

        // Fallback: If cookie refresh failed (e.g. cross-port cookies blocked by browser Tracking Prevention),
        // attempt seamless re-authentication via tokenProvider before failing
        if (tokenProvider) {
          try {
            const reauthToken = await tokenProvider();
            if (reauthToken) {
              setAccessToken(reauthToken);
              processQueue(null, reauthToken);
              originalRequest.headers['Authorization'] = `Bearer ${reauthToken}`;
              return api(originalRequest);
            }
          } catch (reauthErr) {
            console.warn('[API] Re-authentication failed:', reauthErr.message);
          }
        }

        processQueue(refreshError, null);
        setAccessToken(null);

        // Rule 8: Save work before signing them out or locking
        window.dispatchEvent(new CustomEvent('kd_save_draft_before_lock'));
        // Dispatch session expired custom event for app UI to handle gracefully
        window.dispatchEvent(new CustomEvent('kd_session_expired'));
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;

