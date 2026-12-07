import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
});

// ─── Request interceptor: attach auth + company headers ─────────────────────

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;

  const companyId = localStorage.getItem('currentCompanyId');
  if (companyId) config.headers['X-Company-Id'] = companyId;

  return config;
});

// ─── Response interceptor: handle token refresh ──────────────────────────────

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        localStorage.clear();
        window.location.href = '/login';
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post('/api/auth/refresh', { refreshToken });
        const { accessToken, refreshToken: newRefresh } = data.data;

        localStorage.setItem('accessToken', accessToken);
        localStorage.setItem('refreshToken', newRefresh);

        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch {
        localStorage.clear();
        window.location.href = '/login';
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  }
);

export default api;

// ─── Typed API helpers ────────────────────────────────────────────────────────

export const authApi = {
  register: (data: object) => api.post('/auth/register', data),
  login: (data: object) => api.post('/auth/login', data),
  refresh: (refreshToken: string) => api.post('/auth/refresh', { refreshToken }),
  me: () => api.get('/auth/me'),
  updateProfile: (data: object) => api.put('/auth/profile', data),
};

export const companiesApi = {
  list: () => api.get('/companies'),
  get: (id: string) => api.get(`/companies/${id}`, { headers: { 'X-Company-Id': id } }),
  create: (data: object) => api.post('/companies', data),
  update: (id: string, data: object) => api.put(`/companies/${id}`, data, { headers: { 'X-Company-Id': id } }),
  uploadLogo: (id: string, file: File) => {
    const form = new FormData();
    form.append('logo', file);
    return api.post(`/companies/${id}/logo`, form, {
      headers: { 'Content-Type': 'multipart/form-data', 'X-Company-Id': id },
    });
  },
  getPermissions: (id: string) => api.get(`/companies/${id}/permissions`),
  updatePermissions: (id: string, permissions: object[]) => api.put(`/companies/${id}/permissions`, { permissions }),
};

export const employeesApi = {
  list: () => api.get('/employees'),
  add: (data: object) => api.post('/employees', data),
  update: (profileId: string, data: object) => api.put(`/employees/${profileId}`, data),
  remove: (profileId: string) => api.delete(`/employees/${profileId}`),
  assign: (profileId: string, data: object) => api.post(`/employees/${profileId}/assign`, data),
};

export const clientsApi = {
  list: (params?: object) => api.get('/clients', { params }),
  get: (id: string) => api.get(`/clients/${id}`),
  create: (data: object) => api.post('/clients', data),
  update: (id: string, data: object) => api.put(`/clients/${id}`, data),
  delete: (id: string) => api.delete(`/clients/${id}`),
};

export const suppliersApi = {
  list: (params?: object) => api.get('/suppliers', { params }),
  get: (id: string) => api.get(`/suppliers/${id}`),
  create: (data: object) => api.post('/suppliers', data),
  update: (id: string, data: object) => api.put(`/suppliers/${id}`, data),
  delete: (id: string) => api.delete(`/suppliers/${id}`),
};

export const pricingApi = {
  list: (params?: object) => api.get('/pricing', { params }),
  get: (id: string) => api.get(`/pricing/${id}`),
  create: (data: object) => api.post('/pricing', data),
  update: (id: string, data: object) => api.put(`/pricing/${id}`, data),
  delete: (id: string) => api.delete(`/pricing/${id}`),
};

export const inboundOrdersApi = {
  list: (params?: object) => api.get('/inbound-orders', { params }),
  get: (id: string) => api.get(`/inbound-orders/${id}`),
  create: (data: object) => api.post('/inbound-orders', data),
  update: (id: string, data: object) => api.put(`/inbound-orders/${id}`, data),
  delete: (id: string) => api.delete(`/inbound-orders/${id}`),
};

export const purchaseOrdersApi = {
  list: (params?: object) => api.get('/purchase-orders', { params }),
  get: (id: string) => api.get(`/purchase-orders/${id}`),
  create: (data: object) => api.post('/purchase-orders', data),
  update: (id: string, data: object) => api.put(`/purchase-orders/${id}`, data),
  delete: (id: string) => api.delete(`/purchase-orders/${id}`),
};

export const grnsApi = {
  list: (params?: object) => api.get('/grns', { params }),
  get: (id: string) => api.get(`/grns/${id}`),
  create: (data: object) => api.post('/grns', data),
};

export const inventoryApi = {
  list: (params?: object) => api.get('/inventory', { params }),
  createItem: (data: object) => api.post('/inventory/items', data),
  adjust: (data: object) => api.post('/inventory/adjust', data),
};

export const invoicesApi = {
  list: (params?: object) => api.get('/invoices', { params }),
  get: (id: string) => api.get(`/invoices/${id}`),
  create: (data: object) => api.post('/invoices', data),
  updateStatus: (id: string, status: string) => api.put(`/invoices/${id}/status`, { status }),
  delete: (id: string) => api.delete(`/invoices/${id}`),
  getPdfUrl: (id: string) => `/api/invoices/${id}/pdf`,
  send: (id: string) => api.post(`/invoices/${id}/send`),
};

export const reportsApi = {
  summary: (params?: object) => api.get('/reports/summary', { params }),
  invoices: (params?: object) => api.get('/reports/invoices', { params }),
  orders: (params?: object) => api.get('/reports/orders', { params }),
  stock: () => api.get('/reports/stock'),
};

export const auditApi = {
  list: (params?: object) => api.get('/audit', { params }),
};

export const chatterApi = {
  list: (entityType: string, entityId: string) => api.get('/chatter', { params: { entityType, entityId } }),
  post: (data: { entityType: string; entityId: string; message: string }) => api.post('/chatter', data),
};
