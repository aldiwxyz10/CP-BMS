import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function AdminRoute({ children }) {
  const { user, loading, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="empty-state">Memuat sesi...</div>;
  }
  if (!user || !isAdmin) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }
  return children;
}

export function CustomerRoute({ children }) {
  const { user, loading, isCustomer } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="empty-state">Memuat sesi...</div>;
  }
  if (!user || !isCustomer) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return children;
}
