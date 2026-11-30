import api from './api';

export const transformBackendSecurityEvent = (event) => {
  let type = 'info';
  let status = 'Authorized';

  const eventType = event.eventType || '';
  if (event.severity === 'CRITICAL' || eventType.includes('THEFT') || eventType.includes('FAILURE')) {
    type = 'danger';
    status = 'Security Alert';
  } else if (event.severity === 'WARN' || eventType.includes('LOCKED')) {
    type = 'warning';
    status = 'Restricted';
  } else if (eventType.includes('SUCCESS')) {
    type = 'success';
    status = 'Verified';
  }

  return {
    id: event.id ? String(event.id).slice(0, 8).toUpperCase() : `AUD-${Math.floor(Math.random() * 1000)}`,
    backendId: event.id,
    timestamp: event.createdAt ? new Date(event.createdAt).toLocaleString('en-IN') : '',
    event: event.details || event.eventType,
    device: event.userAgent ? (event.userAgent.includes('Mobile') ? 'Mobile Terminal' : 'Office Workstation') : 'System Core',
    ip: event.ipAddress || 'Internal Loopback',
    status,
    type,
  };
};

export const securityService = {
  // Fetch security audit events exclusively from backend database
  async getSecurityLogs(params = {}) {
    const response = await api.get('/api/security/events', { params });
    const pageData = response.data?.data;
    if (pageData && Array.isArray(pageData.content)) {
      return pageData.content.map(transformBackendSecurityEvent);
    }
    if (Array.isArray(pageData)) {
      return pageData.map(transformBackendSecurityEvent);
    }
    return [];
  },

  // Fetch active device sessions exclusively from backend database
  async getActiveSessions() {
    const response = await api.get('/api/security/sessions');
    const data = response.data?.data;
    return Array.isArray(data) ? data : [];
  },

  // Revoke a specific session in backend database
  async revokeSession(sessionId) {
    await api.delete(`/api/security/sessions/${sessionId}`);
    return true;
  },
};

export default securityService;
