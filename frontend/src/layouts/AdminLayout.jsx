import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Tags,
  Boxes,
  ShoppingBag,
  Receipt,
  ClipboardList,
  CreditCard,
  BarChart3,
  MessageSquare,
  Users,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const handleLogout = async () => {
    await logout();
    setConfirmLogout(false);
    showToast('Logout berhasil.', 'success');
    navigate('/admin/login');
  };

  const navLinkClass = ({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`;
  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="admin-sidebar-brand">
          <span className="brand-mark" style={{ background: 'var(--accent)' }}>CP</span>
          <div style={{ flex: 1 }}>
            <div>CP-BMS</div>
            <div style={{ fontSize: '0.72rem', fontWeight: 500, color: '#94A3B8' }}>
              Toko Cahaya Purnama
            </div>
          </div>
          <button
            type="button"
            className="btn-icon mobile-menu-btn"
            style={{ color: '#FFF', borderColor: 'rgba(255,255,255,0.2)' }}
            onClick={closeSidebar}
          >
            <X size={18} />
          </button>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, overflowY: 'auto' }}>
          <div className="admin-nav-section">Utama</div>
          <NavLink to="/admin" end className={navLinkClass} onClick={closeSidebar}>
            <LayoutDashboard size={17} /> Dashboard
          </NavLink>

          <div className="admin-nav-section">Katalog &amp; Stok</div>
          <NavLink to="/admin/produk" className={navLinkClass} onClick={closeSidebar}>
            <Package size={17} /> Kelola Produk
          </NavLink>
          <NavLink to="/admin/kategori" className={navLinkClass} onClick={closeSidebar}>
            <Tags size={17} /> Kelola Kategori
          </NavLink>
          <NavLink to="/admin/stok" className={navLinkClass} onClick={closeSidebar}>
            <Boxes size={17} /> Stok Barang
          </NavLink>

          <div className="admin-nav-section">Transaksi</div>
          <NavLink to="/admin/pos" className={navLinkClass} onClick={closeSidebar}>
            <ShoppingBag size={17} /> Kasir POS
          </NavLink>
          <NavLink to="/admin/riwayat-kasir" className={navLinkClass} onClick={closeSidebar}>
            <Receipt size={17} /> Riwayat Kasir
          </NavLink>
          <NavLink to="/admin/pesanan" className={navLinkClass} onClick={closeSidebar}>
            <ClipboardList size={17} /> Pesanan Online
          </NavLink>
          <NavLink to="/admin/pembayaran" className={navLinkClass} onClick={closeSidebar}>
            <CreditCard size={17} /> Pembayaran
          </NavLink>

          <div className="admin-nav-section">Lainnya</div>
          <NavLink to="/admin/laporan" className={navLinkClass} onClick={closeSidebar}>
            <BarChart3 size={17} /> Laporan Penjualan
          </NavLink>
          <NavLink to="/admin/komentar" className={navLinkClass} onClick={closeSidebar}>
            <MessageSquare size={17} /> Kelola Komentar
          </NavLink>
          <NavLink to="/admin/akun" className={navLinkClass} onClick={closeSidebar}>
            <Users size={17} /> Kelola Akun
          </NavLink>
        </nav>

        <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 12, marginTop: 12 }}>
          <button
            type="button"
            className="admin-nav-link"
            style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
            onClick={() => setConfirmLogout(true)}
          >
            <LogOut size={17} /> Logout
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="btn-icon mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu"
            >
              <Menu size={18} />
            </button>
            <span style={{ fontWeight: 700, fontSize: '0.96rem' }}>Panel Operasional</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="btn-icon"
              title={theme === 'light' ? 'Mode Gelap (UI-16)' : 'Mode Terang (UI-16)'}
              onClick={() => toggleTheme(true)}
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <div style={{ textAlign: 'right', lineHeight: 1.25 }}>
              <div style={{ fontSize: '0.86rem', fontWeight: 700 }}>{user?.nama}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                {user?.role}
              </div>
            </div>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Konfirmasi Logout Admin"
        message="Apakah Anda yakin ingin keluar dari dashboard admin CP-BMS?"
        confirmText="Logout"
        cancelText="Batal"
        danger
        onConfirm={handleLogout}
        onCancel={() => setConfirmLogout(false)}
      />
    </div>
  );
}
