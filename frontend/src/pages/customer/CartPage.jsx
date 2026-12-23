import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Package, Trash2, ShoppingBag, LogIn } from 'lucide-react';
import api, { getApiError } from '../../services/api';
import { formatRupiah } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/Toast';

export default function CartPage() {
  const { user, isCustomer, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [cart, setCart] = useState({ items: [], total_item: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const loadCart = useCallback(async () => {
    if (!isCustomer) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/cart');
      setCart(res.data.data || { items: [], total_item: 0, total: 0 });
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [isCustomer, showToast]);

  useEffect(() => {
    if (!authLoading) {
      loadCart();
    }
  }, [authLoading, loadCart]);

  const updateQty = async (item, nextQty) => {
    if (nextQty < 1 || nextQty > item.stok) return;
    setBusyId(item.id_keranjang);
    try {
      const res = await api.put(`/cart/${item.id_keranjang}`, { jumlah: nextQty });
      setCart(res.data.data);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const removeItem = async (item) => {
    setBusyId(item.id_keranjang);
    try {
      const res = await api.delete(`/cart/${item.id_keranjang}`);
      setCart(res.data.data);
      showToast('Produk dihapus dari keranjang.', 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const hasUnavailable = cart.items.some((it) => !it.tersedia);

  if (authLoading) {
    return (
      <div className="container" style={{ paddingTop: 28 }}>
        <div className="empty-state">Memuat keranjang...</div>
      </div>
    );
  }

  if (!user || !isCustomer) {
    return (
      <div className="container" style={{ paddingTop: 28 }}>
        <div className="page-header">
          <div>
            <h1>Keranjang Belanja</h1>
            <p className="page-subtitle">
              Kelola produk pilihan Anda sebelum melanjutkan ke checkout.
            </p>
          </div>
          <Link to="/katalog" className="btn btn-outline btn-sm">Lanjut Belanja</Link>
        </div>

        <div className="card empty-state" style={{ padding: 48 }}>
          <ShoppingBag size={44} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 8 }}>
            {user && !isCustomer
              ? 'Keranjang Khusus Akun Pelanggan'
              : 'Keranjang Anda Belum Tersambung ke Akun'}
          </h2>
          <p style={{ marginBottom: 20, maxWidth: 440, marginInline: 'auto' }}>
            {user && !isCustomer
              ? 'Anda sedang login sebagai akun internal toko. Gunakan akun pelanggan untuk berbelanja melalui keranjang.'
              : 'Anda tetap bisa melihat katalog produk tanpa login. Masuk ke akun terlebih dahulu saat ingin menyimpan produk ke keranjang dan checkout.'}
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            {!user && (
              <Link to="/login" className="btn btn-primary">
                <LogIn size={16} /> Masuk / Daftar
              </Link>
            )}
            <Link to="/katalog" className="btn btn-accent">Lihat Katalog</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <div className="page-header">
        <div>
          <h1>Keranjang Belanja</h1>
          <p className="page-subtitle">
            {cart.total_item} barang tersimpan pada akun Anda
          </p>
        </div>
        <Link to="/katalog" className="btn btn-outline btn-sm">Lanjut Belanja</Link>
      </div>

      {loading ? (
        <div className="empty-state">Memuat keranjang...</div>
      ) : cart.items.length === 0 ? (
        <div className="card empty-state" style={{ padding: 48 }}>
          <ShoppingBag size={42} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
          <p style={{ marginBottom: 16 }}>Keranjang belanja Anda masih kosong.</p>
          <Link to="/katalog" className="btn btn-accent">Lihat Katalog</Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20, alignItems: 'start' }}>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Harga</th>
                    <th>Jumlah</th>
                    <th>Subtotal</th>
                    <th style={{ textAlign: 'right' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {cart.items.map((item) => (
                    <tr key={item.id_keranjang}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div
                            style={{
                              width: 48,
                              height: 48,
                              borderRadius: 8,
                              overflow: 'hidden',
                              background: 'var(--surface-alt)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {item.gambar_url ? (
                              <img
                                src={item.gambar_url}
                                alt={item.nama_produk}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            ) : (
                              <Package size={18} />
                            )}
                          </div>
                          <div>
                            <Link to={`/produk/${item.slug}`} style={{ fontWeight: 700 }}>
                              {item.nama_produk}
                            </Link>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                              Stok: {item.stok}
                              {!item.tersedia && (
                                <span style={{ color: 'var(--danger)', marginLeft: 8 }}>
                                  (Melebihi stok / nonaktif)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{formatRupiah(item.harga)}</td>
                      <td>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={busyId === item.id_keranjang || item.jumlah <= 1}
                            onClick={() => updateQty(item, item.jumlah - 1)}
                          >
                            -
                          </button>
                          <span style={{ minWidth: 26, textAlign: 'center', fontWeight: 600 }}>
                            {item.jumlah}
                          </span>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={busyId === item.id_keranjang || item.jumlah >= item.stok}
                            onClick={() => updateQty(item, item.jumlah + 1)}
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td style={{ fontWeight: 700 }}>{formatRupiah(item.subtotal)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={busyId === item.id_keranjang}
                          onClick={() => removeItem(item)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 14 }}>
              Ringkasan Belanja
            </h2>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: 8,
                fontSize: '0.92rem',
              }}
            >
              <span>Total Barang</span>
              <strong>{cart.total_item}</strong>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingTop: 12,
                borderTop: '1px solid var(--border)',
                marginBottom: 16,
                fontSize: '1.08rem',
              }}
            >
              <span>Total</span>
              <strong style={{ color: 'var(--primary)' }}>{formatRupiah(cart.total)}</strong>
            </div>

            {hasUnavailable && (
              <div className="alert alert-error" style={{ fontSize: '0.82rem' }}>
                Sesuaikan atau hapus produk yang melebihi stok sebelum checkout.
              </div>
            )}

            <button
              type="button"
              className="btn btn-accent"
              style={{ width: '100%' }}
              disabled={hasUnavailable}
              onClick={() => navigate('/checkout')}
            >
              Checkout Sekarang
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
