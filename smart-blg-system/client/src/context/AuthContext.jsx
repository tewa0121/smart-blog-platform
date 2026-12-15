import { createContext, useEffect, useState } from 'react';
import api from '../api/axios';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const expire = () => setUser(null);
    const refresh = () => {
      if (!localStorage.getItem('token')) return;
      api.get('/auth/me').then((response) => setUser(response.data)).catch((error) => {
        if ([401, 403].includes(error.response?.status)) {
          localStorage.removeItem('token');
          setUser(null);
        }
      });
    };
    window.addEventListener('auth:unauthorized', expire);
    window.addEventListener('auth:refresh', refresh);
    window.addEventListener('focus', refresh);
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return () => { window.removeEventListener('auth:unauthorized', expire); window.removeEventListener('auth:refresh', refresh); window.removeEventListener('focus', refresh); };
    }
    api.get('/auth/me')
      .then((response) => setUser(response.data))
      .catch((error) => {
        if ([401, 403].includes(error.response?.status)) {
          localStorage.removeItem('token');
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
    return () => { window.removeEventListener('auth:unauthorized', expire); window.removeEventListener('auth:refresh', refresh); window.removeEventListener('focus', refresh); };
  }, []);

  const saveSession = ({ token, user: nextUser }) => {
    localStorage.setItem('token', token);
    setUser(nextUser);
    return nextUser;
  };

  const login = async (identifier, password) =>
    saveSession((await api.post('/auth/login', { identifier, password })).data);

  const register = async (form) => saveSession((await api.post('/auth/register', form)).data);

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
