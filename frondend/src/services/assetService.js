import api from './api';

// Map frontend categories to backend AssetType enum
export const mapCategoryToBackend = (category) => {
  switch (category) {
    case 'Laptops': return 'LAPTOP';
    case 'Desktops': return 'DESKTOP';
    case 'Monitors': return 'MONITOR';
    case 'Printers': return 'PRINTER';
    case 'SIM Cards': return 'SIM_CARD';
    case 'Servers': return 'SERVER';
    case 'Network':
    case 'Network Equipment': return 'NETWORK_EQUIPMENT';
    case 'Tablets': return 'TABLET';
    case 'Smartphones': return 'SMARTPHONE';
    case 'Accessories': return 'ACCESSORY';
    default: return 'OTHER';
  }
};

// Map backend AssetType enum to frontend category
export const mapBackendToCategory = (type) => {
  switch (type) {
    case 'LAPTOP': return 'Laptops';
    case 'DESKTOP': return 'Desktops';
    case 'MONITOR': return 'Monitors';
    case 'PRINTER': return 'Printers';
    case 'SIM_CARD': return 'SIM Cards';
    case 'SERVER': return 'Servers';
    case 'NETWORK_EQUIPMENT': return 'Network Equipment';
    case 'TABLET': return 'Tablets';
    case 'SMARTPHONE': return 'Smartphones';
    case 'ACCESSORY': return 'Accessories';
    default: return 'Accessories';
  }
};

// Map frontend status to backend AssetStatus enum
export const mapStatusToBackend = (status) => {
  switch (status) {
    case 'In Use': return 'ALLOCATED';
    case 'Available': return 'IN_STORE';
    case 'Unused': return 'IN_STORE';
    case 'Under Maintenance': return 'MAINTENANCE';
    case 'Sold (OLX)': return 'SALVAGE_OLX';
    case 'Scrapped': return 'SCRAPPED';
    case 'Disposed': return 'DISPOSED';
    default: return 'IN_STORE';
  }
};

// Map backend AssetStatus enum to frontend status
export const mapBackendToStatus = (status) => {
  switch (status) {
    case 'ALLOCATED': return 'In Use';
    case 'IN_STORE': return 'Available';
    case 'MAINTENANCE': return 'Under Maintenance';
    case 'SALVAGE_OLX': return 'Sold (OLX)';
    case 'SCRAPPED': return 'Scrapped';
    case 'DISPOSED': return 'Disposed';
    default: return 'Available';
  }
};

// Transform backend DTO to frontend UI object
export const transformBackendAsset = (dto) => {
  return {
    id: dto.assetTag || dto.id,
    backendId: dto.id,
    name: dto.name,
    category: mapBackendToCategory(dto.type),
    serial: dto.serialNumber,
    location: dto.location || 'Head Office - Marine Lines',
    status: mapBackendToStatus(dto.status),
    condition: dto.condition || 'Good',
    assignedTo: dto.assignedEmployeeName || 'Unassigned (Pool)',
    assignedEmployeeId: dto.assignedEmployeeId,
    purchaseDate: dto.purchaseDate || '',
    value: Number(dto.purchaseCost) || 0,
    specs: dto.notes || `${dto.brand || ''} ${dto.model || ''}`.trim() || 'Standard Office Configuration',
  };
};

// Transform frontend UI object to backend request DTO
export const transformFrontendAsset = (asset) => {
  const parts = (asset.name || '').trim().split(' ');
  const brand = parts[0] || 'Generic';
  const model = parts.slice(1).join(' ') || 'Standard';

  return {
    assetTag: asset.id,
    name: asset.name,
    type: mapCategoryToBackend(asset.category),
    serialNumber: asset.serial,
    brand,
    model,
    purchaseDate: asset.purchaseDate || null,
    purchaseCost: Number(asset.value) || 0,
    status: mapStatusToBackend(asset.status),
    condition: asset.condition || 'Good',
    location: asset.location || 'Head Office - Marine Lines',
    assignedEmployeeName: asset.assignedTo !== 'Unassigned (Pool)' ? asset.assignedTo : null,
    notes: asset.specs || '',
  };
};

export const assetService = {
  // Fetch assets exclusively from backend database
  async getAssets(params = {}) {
    const response = await api.get('/api/assets', { params });
    const pageData = response.data?.data;
    if (pageData && Array.isArray(pageData.content)) {
      return pageData.content.map(transformBackendAsset);
    }
    if (Array.isArray(pageData)) {
      return pageData.map(transformBackendAsset);
    }
    return [];
  },

  // Create an asset on backend
  async createAsset(assetData) {
    const dto = transformFrontendAsset(assetData);
    const response = await api.post('/api/assets', dto);
    return transformBackendAsset(response.data?.data);
  },

  // Update asset on backend
  async updateAsset(id, assetData) {
    const dto = transformFrontendAsset(assetData);
    const response = await api.put(`/api/assets/${assetData.backendId || id}`, dto);
    return transformBackendAsset(response.data?.data);
  },

  // Delete asset
  async deleteAsset(id, backendId) {
    await api.delete(`/api/assets/${backendId || id}`);
    return true;
  },

  // Update status transition
  async updateStatus(id, backendId, newStatus, reason = 'Status changed via dashboard') {
    const response = await api.patch(`/api/assets/${backendId || id}/status`, {
      newStatus: mapStatusToBackend(newStatus),
      reason,
    });
    return transformBackendAsset(response.data?.data);
  },

  // Fetch WDV Depreciation from backend
  async getDepreciation(backendId) {
    const response = await api.get(`/api/assets/${backendId}/depreciation`);
    return response.data?.data;
  },
};

export default assetService;

