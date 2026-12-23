import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    return localStorage.getItem('cpbms_theme') || 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cpbms_theme', theme);
  }, [theme]);

  const applyThemeFromUser = useCallback((mode) => {
    if (mode === 'light' || mode === 'dark') {
      setThemeState(mode);
    }
  }, []);

  const setTheme = useCallback(async (mode, persistServer = false) => {
    if (mode !== 'light' && mode !== 'dark') return;
    setThemeState(mode);
    if (persistServer) {
      try {
        await api.patch('/auth/theme', { mode_tampilan: mode });
      } catch {
        // Biarkan tema lokal tetap aktif bila jaringan terputus
      }
    }
  }, []);

  const toggleTheme = useCallback(
    (persistServer = false) => {
      const next = theme === 'light' ? 'dark' : 'light';
      return setTheme(next, persistServer);
    },
    [theme, setTheme]
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, applyThemeFromUser }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
