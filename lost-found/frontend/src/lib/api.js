import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': '1',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers['ngrok-skip-browser-warning'] = '1';
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refreshToken = localStorage.getItem('refresh_token');
      if (refreshToken) {
        try {
          const res = await axios.post(`${API_BASE}/auth/refresh`, { refresh_token: refreshToken }, {
            headers: { 'ngrok-skip-browser-warning': '1', 'Content-Type': 'application/json' }
          });
          localStorage.setItem('access_token', res.data.access_token);
          localStorage.setItem('refresh_token', res.data.refresh_token);
          original.headers.Authorization = `Bearer ${res.data.access_token}`;
          return api(original);
        } catch {
          localStorage.clear();
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: (data) => api.post('/auth/register', data),
  me: () => api.get('/auth/me'),
  myPermissions: () => api.get('/auth/me/permissions'),
  verifyEmail: (token) => api.get(`/auth/verify-email?token=${token}`),
  resendVerification: (email) => api.post(`/auth/resend-verification?email=${email}`),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  validateResetToken: (token) => api.get(`/auth/reset-password/validate?token=${token}`),
  resetPassword: (token, new_password) => api.post('/auth/reset-password', { token, new_password }),
  createInvite: (data) => api.post('/auth/invite', data),
  validateInvite: (token) => api.get(`/auth/invite/validate?token=${token}`),
};

export const lostApi = {
  list: (params) => api.get('/lost-reports', { params }),
  get: (id) => api.get(`/lost-reports/${id}`),
  create: (data) => api.post('/lost-reports', data),
  update: (id, data) => api.patch(`/lost-reports/${id}`, data),
  delete: (id) => api.delete(`/lost-reports/${id}`),
};

export const foundApi = {
  list: (params) => api.get('/found-reports', { params }),
  get: (id) => api.get(`/found-reports/${id}`),
  create: (data) => api.post('/found-reports', data),
  update: (id, data) => api.patch(`/found-reports/${id}`, data),
  takeCustody: (id, location) =>
    api.post(`/found-reports/${id}/take-custody`, null, { params: { custody_location: location } }),
};

export const matchApi = {
  list: (params) => api.get('/matches', { params }),
  get: (id) => api.get(`/matches/${id}`),
  review: (id, data) => api.post(`/matches/${id}/review`, data),
  confirmReturn: (id) => api.post(`/matches/${id}/confirm-return`),
};

export const claimApi = {
  list: () => api.get('/claims'),
  get: (id) => api.get(`/claims/${id}`),
  submit: (data) => api.post('/claims', data),
  review: (id, data) => api.post(`/claims/${id}/review`, data),
};

export const adminApi = {
  stats: () => api.get('/admin/stats'),
  users: (params) => api.get('/admin/users', { params }),
  toggleUser: (id) => api.patch(`/admin/users/${id}/toggle-active`),
  changeRole: (id, role) => api.patch(`/admin/users/${id}/role`, null, { params: { role } }),
  auditLogs: (params) => api.get('/admin/audit-logs', { params }),
  rerankerStatus: () => api.get('/admin/reranker/status'),
  rerankerTrain: () => api.post('/admin/reranker/train'),
};

export default api;
