import axios from 'axios';

const apiRoot = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const api = axios.create({
  baseURL: `${apiRoot}/api`,
  timeout: 20000,
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    if ((error.response?.status === 401 || (error.response?.status === 403 && /blocked/i.test(error.response?.data?.message || ''))) && !/\/auth\/(login|register)$/.test(url)) {
      localStorage.removeItem('token');
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export default api;
