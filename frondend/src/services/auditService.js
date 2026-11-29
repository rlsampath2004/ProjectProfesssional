import api from './api';

export const transformBackendSession = (dto) => {
  return {
    id: dto.sessionCode || dto.id,
    backendId: dto.id,
    title: dto.title,
    branch: dto.branchLocation,
    startDate: dto.startDate,
    targetDate: dto.targetDate,
    status: dto.status === 'CERTIFIED' ? 'Certified' :
            dto.status === 'PENDING_SIGNOFF' ? 'Pending Signoff' : 'In Progress',
    totalItems: dto.totalItems || 0,
    verifiedItems: dto.verifiedItems || 0,
    discrepanciesCount: dto.discrepanciesCount || 0,
    auditor: dto.auditorName,
    certifiedBy: dto.certifiedBy,
    certifiedDate: dto.certifiedDate,
    certificateHash: dto.certificateHash,
  };
};

export const transformBackendDiscrepancy = (dto) => {
  return {
    id: dto.id ? String(dto.id).slice(0, 8).toUpperCase() : 'DISC-NEW',
    backendId: dto.id,
    assetId: dto.assetTag || 'AST-UNKNOWN',
    assetName: dto.assetName,
    serial: dto.serialNumber || 'SN-UNKNOWN',
    branch: dto.branchLocation || 'Head Office',
    severity: dto.severity === 'CRITICAL' ? 'Critical' :
              dto.severity === 'HIGH' ? 'High' :
              dto.severity === 'LOW' ? 'Low' : 'Medium',
    issue: dto.issue,
    reportedBy: dto.reportedBy || 'Auditor',
    reportDate: dto.reportDate || '',
    status: dto.status === 'RESOLVED' ? 'Resolved' :
            dto.status === 'PENDING_REPLACEMENT' ? 'Pending Replacement' : 'Investigating',
    actionRequired: dto.actionRequired || 'Inspection pending',
  };
};

export const auditService = {
  // Fetch audit sessions exclusively from backend database
  async getAuditSessions(params = {}) {
    const response = await api.get('/api/audit/sessions', { params });
    const pageData = response.data?.data;
    if (pageData && Array.isArray(pageData.content)) {
      return pageData.content.map(transformBackendSession);
    }
    if (Array.isArray(pageData)) {
      return pageData.map(transformBackendSession);
    }
    return [];
  },

  async createAuditSession(sessionData) {
    const payload = {
      sessionCode: sessionData.id,
      title: sessionData.title,
      branchLocation: sessionData.branch,
      auditorName: sessionData.auditor,
      startDate: sessionData.startDate,
      targetDate: sessionData.targetDate,
    };
    const response = await api.post('/api/audit/sessions', payload);
    return transformBackendSession(response.data?.data);
  },

  async scanItem(backendSessionId, barcodeOrSerial, actualLocation) {
    const response = await api.post(`/api/audit/sessions/${backendSessionId}/scan`, {
      barcodeOrSerial,
      actualLocation,
    });
    return response.data?.data;
  },

  async certifyAuditSession(backendSessionId) {
    const response = await api.post(`/api/audit/sessions/${backendSessionId}/certify`);
    return transformBackendSession(response.data?.data);
  },

  async getCertificate(backendSessionId) {
    const response = await api.get(`/api/audit/sessions/${backendSessionId}/certificate`);
    return response.data?.data;
  },

  // Fetch discrepancies exclusively from backend database
  async getDiscrepancies(params = {}) {
    const response = await api.get('/api/audit/discrepancies', { params });
    const pageData = response.data?.data;
    if (pageData && Array.isArray(pageData.content)) {
      return pageData.content.map(transformBackendDiscrepancy);
    }
    if (Array.isArray(pageData)) {
      return pageData.map(transformBackendDiscrepancy);
    }
    return [];
  },

  async createDiscrepancy(discData) {
    const payload = {
      assetTag: discData.assetId,
      assetName: discData.assetName,
      serialNumber: discData.serial,
      branchLocation: discData.branch,
      severity: (discData.severity || 'MEDIUM').toUpperCase(),
      issue: discData.issue,
      reportedBy: discData.reportedBy,
      actionRequired: discData.actionRequired,
    };
    const response = await api.post('/api/audit/discrepancies', payload);
    return transformBackendDiscrepancy(response.data?.data);
  },

  async resolveDiscrepancy(backendId, remarks) {
    const response = await api.patch(`/api/audit/discrepancies/${backendId}/resolve`, null, {
      params: { remarks },
    });
    return transformBackendDiscrepancy(response.data?.data);
  },
};

export default auditService;
