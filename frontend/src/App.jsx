import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/Toast';
import { AdminRoute, CustomerRoute } from './components/ProtectedRoute';

import CustomerLayout from './layouts/CustomerLayout';
import AdminLayout from './layouts/AdminLayout';

import HomePage from './pages/customer/HomePage';
import CatalogPage from './pages/customer/CatalogPage';
import ProductDetailPage from './pages/customer/ProductDetailPage';
import LoginPage from './pages/customer/LoginPage';
import RegisterPage from './pages/customer/RegisterPage';
import CartPage from './pages/customer/CartPage';
import CheckoutPage from './pages/customer/CheckoutPage';
import MyOrdersPage from './pages/customer/MyOrdersPage';
import OrderDetailPage from './pages/customer/OrderDetailPage';
import ProfilePage from './pages/customer/ProfilePage';

import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import ProductsPage from './pages/admin/ProductsPage';
import CategoriesPage from './pages/admin/CategoriesPage';
import InventoryPage from './pages/admin/InventoryPage';
import AdminOrdersPage from './pages/admin/AdminOrdersPage';
import AdminOrderDetailPage from './pages/admin/AdminOrderDetailPage';
import AdminPaymentsPage from './pages/admin/AdminPaymentsPage';
import PosPage from './pages/admin/PosPage';
import CashierHistoryPage from './pages/admin/CashierHistoryPage';
import ReportsPage from './pages/admin/ReportsPage';
import AdminCommentsPage from './pages/admin/AdminCommentsPage';
import AdminAccountsPage from './pages/admin/AdminAccountsPage';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Website Pelanggan */}
              <Route element={<CustomerLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/katalog" element={<CatalogPage />} />
                <Route path="/produk/:idOrSlug" element={<ProductDetailPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/daftar" element={<RegisterPage />} />
                <Route path="/keranjang" element={<CartPage />} />

                <Route
                  path="/checkout"
                  element={
                    <CustomerRoute>
                      <CheckoutPage />
                    </CustomerRoute>
                  }
                />
                <Route
                  path="/pesanan"
                  element={
                    <CustomerRoute>
                      <MyOrdersPage />
                    </CustomerRoute>
                  }
                />
                <Route
                  path="/pesanan/:id"
                  element={
                    <CustomerRoute>
                      <OrderDetailPage />
                    </CustomerRoute>
                  }
                />
                <Route
                  path="/profil"
                  element={
                    <CustomerRoute>
                      <ProfilePage />
                    </CustomerRoute>
                  }
                />
              </Route>

              {/* Login Admin (UI-01) */}
              <Route path="/admin/login" element={<AdminLoginPage />} />

              {/* Dashboard Admin */}
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <AdminLayout />
                  </AdminRoute>
                }
              >
                <Route index element={<AdminDashboardPage />} />
                <Route path="produk" element={<ProductsPage />} />
                <Route path="kategori" element={<CategoriesPage />} />
                <Route path="stok" element={<InventoryPage />} />
                <Route path="pesanan" element={<AdminOrdersPage />} />
                <Route path="pesanan/:id" element={<AdminOrderDetailPage />} />
                <Route path="pembayaran" element={<AdminPaymentsPage />} />
                <Route path="pos" element={<PosPage />} />
                <Route path="riwayat-kasir" element={<CashierHistoryPage />} />
                <Route path="laporan" element={<ReportsPage />} />
                <Route path="komentar" element={<AdminCommentsPage />} />
                <Route path="akun" element={<AdminAccountsPage />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
