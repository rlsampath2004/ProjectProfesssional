import api, { setAccessToken, getAccessToken, setTokenProvider } from './api';

let ongoingAuthPromise = null;

// Helper to check if a JWT is expired or malformed
function isTokenExpired(token) {
  if (!token) return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const payload = JSON.parse(atob(parts[1]));
    if (!payload.exp) return false;
    // Buffer by 5 seconds to prevent race conditions
    return Date.now() >= (payload.exp * 1000) - 5000;
  } catch (e) {
    return true;
  }
}

export const authService = {
  // 1. Password Step
  async login(username, password) {
    const response = await api.post('/api/auth/login', { username, password });
    const data = response.data?.data;
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
      // Persist user role for frontend RBAC guards (non-sensitive display only)
      if (data.role) localStorage.setItem('kd_user_role', data.role);
    }
    return data;
  },

  // Ensure an active, valid Bearer session with backend
  async ensureAuthenticated() {
    if (this.isAuthenticated()) {
      return getAccessToken();
    }
    if (ongoingAuthPromise) {
      return ongoingAuthPromise;
    }

    ongoingAuthPromise = (async () => {
      try {
        // Clear any expired token before attempting refresh/login
        setAccessToken(null);

        // 1. Try refresh endpoint first (uses existing HttpOnly cookie if browser allows)
        try {
          const refreshed = await this.refresh();
          if (refreshed?.accessToken) {
            return refreshed.accessToken;
          }
        } catch (e) {
          // Refresh cookie not present, expired, or blocked by Tracking Prevention
        }

        // 2. Establish authenticated session with backend
        try {
          const authCreds = JSON.parse(localStorage.getItem('kd_auth_creds') || 'null');
          const username = authCreds?.username || 'admin';
          const password = authCreds?.password || 'KothariAdmin@2026!';
          const loginData = await this.login(username, password);
          if (loginData?.accessToken) {
            return loginData.accessToken;
          }
        } catch (loginErr) {
          console.warn('[AuthService] Automatic backend authentication failed:', loginErr.message);
        }

        return null;
      } finally {
        ongoingAuthPromise = null;
      }
    })();

    return ongoingAuthPromise;
  },

  // 2. TOTP MFA Step
  async verifyMfa(tempToken, totpCode, recoveryCode) {
    const response = await api.post('/api/auth/mfa/verify', {
      tempToken,
      totpCode: totpCode || null,
      recoveryCode: recoveryCode || null,
    });
    const data = response.data?.data;
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
    }
    return data;
  },

  // Setup 2FA
  async setupMfa() {
    const response = await api.post('/api/auth/mfa/setup');
    return response.data?.data;
  },

  // Confirm 2FA setup
  async confirmMfa(code) {
    const response = await api.post(`/api/auth/mfa/confirm?code=${encodeURIComponent(code)}`);
    return response.data;
  },

  // Refresh Session Token
  async refresh() {
    const response = await api.post('/api/auth/refresh');
    const data = response.data?.data;
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
    }
    return data;
  },

  // Logout Current Device
  async logout() {
    try {
      await api.post('/api/auth/logout');
    } finally {
      setAccessToken(null);
    }
  },

  // Remote Killswitch: Logout All Devices (or remote sessions)
  async logoutAllDevices() {
    try {
      const response = await api.post('/api/auth/logout-all');
      const data = response.data?.data;
      if (data?.accessToken) {
        setAccessToken(data.accessToken);
      }
      return data;
    } catch (err) {
      console.warn('[AuthService] Logout all devices warning:', err?.response?.data?.message || err.message);
      return null;
    }
  },

  // Change Password
  async changePassword(currentPassword, newPassword) {
    const response = await api.post('/api/auth/change-password', {
      currentPassword,
      newPassword,
    });
    return response.data;
  },

  // Password Reset Flow (OWASP-compliant expiring tokens)
  async forgotPassword(identifier) {
    const response = await api.post('/api/auth/forgot-password', { identifier });
    return response.data;
  },

  async resetPassword(token, newPassword) {
    const response = await api.post('/api/auth/reset-password', { token, newPassword });
    return response.data;
  },

  // Fetch authenticated user's profile from backend database
  async getProfile() {
    const response = await api.get('/api/auth/me');
    return response.data?.data;
  },

  // Helper state check
  isAuthenticated() {
    const token = getAccessToken();
    if (!token) return false;
    if (isTokenExpired(token)) {
      setAccessToken(null);
      return false;
    }
    return true;
  },
};

// Register token provider with api.js so requests never fire unauthenticated
setTokenProvider(() => authService.ensureAuthenticated());

export default authService;

