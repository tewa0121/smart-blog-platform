import { createContext, useCallback, useEffect, useState } from 'react';
import api from '../api/axios';
import { useToast } from './ToastContext';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return setLoading(false);
    api.get('/auth/me')
      .then((res) => setUser(res.data))
      .catch((e) => { if (e.response?.status === 401 || e.response?.status === 403) localStorage.removeItem('token'); })
      .finally(() => setLoading(false));
  }, []);

  // The API said our token is no longer valid
  useEffect(() => {
    const expired = () => { setUser(null); toast('Your session ended. Please log in again.', 'error'); };
    window.addEventListener('auth:expired', expired);
    return () => window.removeEventListener('auth:expired', expired);
  }, [toast]);

  const saveSession = ({ token, user }) => {
    localStorage.setItem('token', token);
    setUser(user);
    return user;
  };

  const login = async (identifier, password) =>
    saveSession((await api.post('/auth/login', { identifier, password })).data);

  const register = async (form) => saveSession((await api.post('/auth/register', form)).data);

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  const refresh = useCallback(async () => setUser((await api.get('/auth/me')).data), []);

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}
