import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 20000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired or revoked token ends the session everywhere in the app.
api.interceptors.response.use(
  (r) => r,
  (error) => {
    const url = error.config?.url || '';
    const isAuthForm = /\/auth\/(login|register|forgot-password|reset-password|verify-email)/.test(url);
    if (error.response?.status === 401 && localStorage.getItem('token') && !isAuthForm) {
      localStorage.removeItem('token');
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }
    return Promise.reject(error);
  }
);

export default api;
