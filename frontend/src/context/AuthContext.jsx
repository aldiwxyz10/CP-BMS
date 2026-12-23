import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { applyThemeFromUser } = useTheme();

  const refreshMe = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      const u = res.data?.data?.user || null;
      setUser(u);
      if (u?.mode_tampilan) applyThemeFromUser(u.mode_tampilan);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [applyThemeFromUser]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const u = res.data.data.user;
    setUser(u);
    if (u?.mode_tampilan) applyThemeFromUser(u.mode_tampilan);
    return u;
  };

  const adminLogin = async (email, password) => {
    const res = await api.post('/auth/admin/login', { email, password });
    const u = res.data.data.user;
    setUser(u);
    if (u?.mode_tampilan) applyThemeFromUser(u.mode_tampilan);
    return u;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    return res.data.data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin: user?.actorType === 'admin',
        isCustomer: user?.actorType === 'pelanggan',
        login,
        adminLogin,
        register,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
