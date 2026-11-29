import api from './api';

export const transformBackendListing = (dto) => {
  return {
    id: dto.id || `OLX-${Math.floor(100 + Math.random() * 900)}`,
    backendId: dto.id,
    assetId: dto.assetId,
    assetTag: dto.assetTag || 'N/A',
    title: dto.title,
    category: dto.category || 'Laptops',
    brand: dto.brand || '',
    model: dto.model || '',
    serialNumber: dto.serialNumber || '',
    condition: dto.condition || 'Used - Good',
    dateListed: dto.dateListed || '',
    askingPrice: Number(dto.askingPrice || 0),
    expectedPrice: Number(dto.expectedPrice || dto.askingPrice || 0),
    soldPrice: dto.soldPrice != null ? Number(dto.soldPrice) : null,
    status: dto.status || 'Active', // 'Active', 'Negotiating', 'Sold', 'Delisted'
    olxUrl: dto.olxUrl || '',
    olxAdId: dto.olxAdId || '',
    viewsCount: dto.viewsCount || 0,
    inquiriesCount: dto.inquiriesCount || 0,
    buyerName: dto.buyerName || null,
    buyerPhone: dto.buyerPhone || null,
    paymentMode: dto.paymentMode || null,
    dateSold: dto.dateSold || null,
    soldToday: dto.soldToday || false,
    location: dto.location || 'Surat Central Warehouse',
    notes: dto.notes || '',
  };
};

export const olxService = {
  // Fetch listings exclusively from backend database
  async getListings(params = {}) {
    const response = await api.get('/api/olx/listings', { params });
    const data = response.data?.data;
    if (Array.isArray(data)) {
      return data.map(transformBackendListing);
    }
    return [];
  },

  async createListing(listingData) {
    const payload = {
      assetId: listingData.assetId || null,
      assetTag: listingData.assetTag,
      title: listingData.title,
      category: listingData.category,
      askingPrice: Number(listingData.askingPrice),
      expectedPrice: Number(listingData.expectedPrice || listingData.askingPrice),
      olxUrl: listingData.olxUrl,
      olxAdId: listingData.olxAdId,
      location: listingData.location,
      status: (listingData.status || 'ACTIVE').toUpperCase(),
      notes: listingData.notes,
    };
    const response = await api.post('/api/olx/listings', payload);
    return transformBackendListing(response.data?.data);
  },

  async updateListing(id, listingData) {
    const payload = {
      title: listingData.title,
      category: listingData.category,
      askingPrice: Number(listingData.askingPrice),
      expectedPrice: Number(listingData.expectedPrice || listingData.askingPrice),
      olxUrl: listingData.olxUrl,
      olxAdId: listingData.olxAdId,
      location: listingData.location,
      status: (listingData.status || 'ACTIVE').toUpperCase(),
      notes: listingData.notes,
    };
    const response = await api.put(`/api/olx/listings/${id}`, payload);
    return transformBackendListing(response.data?.data);
  },

  async markSold(id, saleData) {
    let mappedMode = 'UPI';
    const modeUpper = (saleData.paymentMode || '').toUpperCase();
    if (modeUpper.includes('CASH')) mappedMode = 'CASH';
    else if (modeUpper.includes('BANK') || modeUpper.includes('TRANSFER')) mappedMode = 'BANK_TRANSFER';
    else if (modeUpper.includes('CHEQUE')) mappedMode = 'CHEQUE';

    const payload = {
      soldPrice: Number(saleData.soldPrice),
      buyerName: saleData.buyerName,
      buyerPhone: saleData.buyerPhone,
      paymentMode: mappedMode,
      dateSold: saleData.dateSold || new Date().toISOString().split('T')[0],
      notes: saleData.notes,
    };
    const response = await api.post(`/api/olx/listings/${id}/mark-sold`, payload);
    return transformBackendListing(response.data?.data);
  },

  async deleteListing(id) {
    await api.delete(`/api/olx/listings/${id}`);
    return true;
  },

  async getKpis() {
    const response = await api.get('/api/olx/kpis');
    return response.data?.data;
  },

  async getSalesHistory(params = {}) {
    const response = await api.get('/api/olx/sales', { params });
    return response.data?.data;
  },
};

export default olxService;
