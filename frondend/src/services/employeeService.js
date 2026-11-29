import api from './api';

export const transformBackendEmployee = (dto) => {
  return {
    id: dto.employeeCode || dto.id,
    backendId: dto.id,
    name: dto.fullName,
    role: dto.designation || 'Staff',
    department: dto.department || 'General',
    branch: dto.notes || 'Head Office - Marine Lines',
    email: dto.email || `${(dto.employeeCode || 'emp').toLowerCase()}@kotharidistributors.com`,
    phone: dto.phone || '+91 98200 00000',
    assetsCount: dto.activeAllocationsCount || 0,
    status: dto.status || 'ACTIVE',
    joiningDate: dto.joiningDate,
    exitDate: dto.exitDate,
  };
};

export const transformFrontendEmployee = (emp) => {
  return {
    employeeCode: emp.id,
    fullName: emp.name,
    designation: emp.role,
    department: emp.department,
    email: emp.email,
    phone: emp.phone,
    notes: emp.branch,
  };
};

export const employeeService = {
  // Fetch employees exclusively from backend database
  async getEmployees(params = {}) {
    const response = await api.get('/api/employees', { params });
    const pageData = response.data?.data;
    if (pageData && Array.isArray(pageData.content)) {
      return pageData.content.map(transformBackendEmployee);
    }
    if (Array.isArray(pageData)) {
      return pageData.map(transformBackendEmployee);
    }
    return [];
  },

  async createEmployee(data) {
    const dto = transformFrontendEmployee(data);
    const response = await api.post('/api/employees', dto);
    return transformBackendEmployee(response.data?.data);
  },

  async updateEmployee(id, data) {
    const dto = transformFrontendEmployee(data);
    const response = await api.put(`/api/employees/${data.backendId || id}`, dto);
    return transformBackendEmployee(response.data?.data);
  },

  async deleteEmployee(id, backendId) {
    await api.delete(`/api/employees/${backendId || id}`);
    return true;
  },

  async getExitClearance(backendId) {
    const response = await api.get(`/api/employees/${backendId}/clearance`);
    return response.data?.data;
  },
};

export default employeeService;

