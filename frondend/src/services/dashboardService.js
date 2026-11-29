import api from './api';

export const dashboardService = {
  // Fetch live dashboard KPI metrics from backend database
  async getOverview() {
    try {
      const response = await api.get('/api/dashboard/overview');
      return response.data?.data;
    } catch (err) {
      console.warn('[DashboardService] Live overview query failed:', err.message);
      return null;
    }
  },

  // Fetch tasks from backend database
  async getTasks() {
    const response = await api.get('/api/tasks');
    const data = response.data?.data;
    if (Array.isArray(data)) {
      return data.map(t => ({
        id: t.id,
        title: t.title,
        priority: t.priority,
        category: t.category,
        due: t.due,
        completed: t.completed,
        completedAt: t.completedAt,
        createdAt: t.createdAt
      }));
    }
    return [];
  },

  // Create a new task in backend database
  async createTask(taskData) {
    const response = await api.post('/api/tasks', taskData);
    const t = response.data?.data;
    return {
      id: t?.id,
      title: t?.title,
      priority: t?.priority,
      category: t?.category,
      due: t?.due,
      completed: t?.completed,
      completedAt: t?.completedAt,
      createdAt: t?.createdAt
    };
  },

  // Toggle task completion in backend database
  async toggleTask(id) {
    const response = await api.patch(`/api/tasks/${id}/toggle`);
    const t = response.data?.data;
    return {
      id: t?.id,
      title: t?.title,
      priority: t?.priority,
      category: t?.category,
      due: t?.due,
      completed: t?.completed,
      completedAt: t?.completedAt,
      createdAt: t?.createdAt
    };
  },

  // Delete task in backend database
  async deleteTask(id) {
    await api.delete(`/api/tasks/${id}`);
    return true;
  }
};

export default dashboardService;
