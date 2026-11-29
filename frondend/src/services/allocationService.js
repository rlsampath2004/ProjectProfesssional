import api from './api';
import { mapBackendToCategory } from './assetService';

export const transformBackendAllocation = (dto) => {
  return {
    id: dto.receiptNumber || dto.id,
    backendId: dto.id,
    employeeId: dto.employeeCode || dto.employeeId,
    employeeName: dto.employeeName,
    department: dto.department || 'General Operations',
    branch: 'Head Office - Marine Lines',
    assetId: dto.assetTag || dto.assetId,
    assetName: dto.assetName,
    category: mapBackendToCategory(dto.assetType || 'LAPTOP'),
    serial: dto.assetSerialNumber || 'SN-UNKNOWN',
    peripherals: 'Standard Corporate Accessory Kit',
    handoverDate: dto.issueDate || '',
    returnDate: dto.actualReturnDate,
    expectedReturnDate: dto.expectedReturnDate,
    conditionAtHandover: dto.issueCondition || 'Good',
    conditionAtReturn: dto.returnCondition,
    status: dto.status === 'ACTIVE' ? 'Active Custody' : 'Returned',
    notes: dto.returnNotes || (dto.undertakingAccepted ? 'Undertaking accepted digitally' : 'Pending verification'),
  };
};

export const allocationService = {
  // Fetch allocations exclusively from backend database
  async getAllocations(params = {}) {
    const response = await api.get('/api/allocations', { params });
    const pageData = response.data?.data;
    if (pageData && Array.isArray(pageData.content)) {
      return pageData.content.map(transformBackendAllocation);
    }
    if (Array.isArray(pageData)) {
      return pageData.map(transformBackendAllocation);
    }
    return [];
  },

  async allocateAsset(allocationData) {
    const payload = {
      assetId: allocationData.assetBackendId || allocationData.assetId,
      employeeId: allocationData.employeeBackendId || allocationData.employeeId,
      issueDate: allocationData.handoverDate || new Date().toISOString().split('T')[0],
      expectedReturnDate: allocationData.expectedReturnDate || null,
      issueCondition: allocationData.conditionAtHandover || 'Good',
      undertakingAccepted: true,
    };
    const response = await api.post('/api/allocations', payload);
    return transformBackendAllocation(response.data?.data);
  },

  async returnAsset(backendId, returnCondition, returnNotes) {
    const response = await api.post(`/api/allocations/${backendId}/return`, {
      returnDate: new Date().toISOString().split('T')[0],
      returnCondition: returnCondition || 'Good',
      returnNotes: returnNotes || 'Checked into inventory',
    });
    return transformBackendAllocation(response.data?.data);
  },

  async getHandoverReceipt(backendId) {
    const response = await api.get(`/api/allocations/${backendId}/receipt`);
    return response.data?.data;
  },
};

export default allocationService;

