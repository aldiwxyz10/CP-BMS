import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api, { getApiError } from '../../services/api';
import { formatRupiah } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/Toast';

export default function CheckoutPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const directItem = location.state?.directItem || null;

  const [cart, setCart] = useState({ items: [], total: 0 });
  const [methods, setMethods] = useState([]);
  const [selectedMethodId, setSelectedMethodId] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    nama_penerima: user?.nama || '',
    hp_penerima: user?.no_hp || '',
    email_penerima: user?.email || '',
    alamat_kirim: user?.alamat || '',
    kodepos_penerima: user?.kodepos || '',
    catatan: '',
  });

  useEffect(() => {
    Promise.all([
      directItem ? Promise.resolve(null) : api.get('/cart'),
      api.get('/shipping/methods'),
    ])
      .then(([cartRes, shipRes]) => {
        if (cartRes) {
          setCart(cartRes.data.data || { items: [], total: 0 });
        }
        const shipMethods = shipRes.data.data || [];
        setMethods(shipMethods);
        if (shipMethods.length > 0) {
          setSelectedMethodId(String(shipMethods[0].id_metode_pengiriman));
        }
      })
      .catch((err) => showToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, [directItem, showToast]);

  const items = directItem
    ? [{ ...directItem, subtotal: Number(directItem.harga) * Number(directItem.jumlah) }]
    : cart.items;
  const totalProduk = directItem
    ? Number(directItem.harga) * Number(directItem.jumlah)
    : Number(cart.total || 0);
  const selectedMethod = methods.find(
    (m) => String(m.id_metode_pengiriman) === String(selectedMethodId)
  );
  const biayaKirim = Number(selectedMethod?.biaya_kirim || 0);
  const grandTotal = totalProduk + biayaKirim;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedMethodId) {
      showToast('Pilih metode pengiriman terlebih dahulu.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        id_metode_pengiriman: Number(selectedMethodId),
        from_cart: !directItem,
        direct_item: directItem
          ? { id_produk: directItem.id_produk, jumlah: directItem.jumlah }
          : null,
      };
      const res = await api.post('/orders', payload);
      const order = res.data.data;
      showToast('Pesanan berhasil dibuat! Silakan unggah bukti pembayaran.', 'success');
      navigate(`/pesanan/${order.id_pesanan}`, { replace: true });
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="container empty-state">Menyiapkan halaman checkout...</div>;

  if (!items.length) {
    return (
      <div className="container" style={{ paddingTop: 28 }}>
        <div className="card empty-state">
          <p style={{ marginBottom: 14 }}>Tidak ada produk yang dipilih untuk checkout.</p>
          <Link to="/katalog" className="btn btn-accent">Kembali ke Katalog</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <div className="page-header">
        <div>
          <h1>Checkout Pesanan</h1>
          <p className="page-subtitle">
            Lengkapi data pemesan (UI-22) dan pilih metode pengiriman (UI-23).
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        style={{ display: 'grid', gridTemplateColumns: '1.25fr 0.75fr', gap: 20, alignItems: 'start' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 14 }}>
              1. Data Pemesan &amp; Alamat Pengiriman
            </h2>
            <div className="form-group">
              <label className="form-label">Nama Penerima</label>
              <input
                className="form-input"
                required
                value={form.nama_penerima}
                onChange={(e) => setForm({ ...form, nama_penerima: e.target.value })}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Nomor HP</label>
                <input
                  className="form-input"
                  required
                  value={form.hp_penerima}
                  onChange={(e) => setForm({ ...form, hp_penerima: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-input"
                  required
                  value={form.email_penerima}
                  onChange={(e) => setForm({ ...form, email_penerima: e.target.value })}
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Alamat Lengkap</label>
              <textarea
                className="form-textarea"
                required
                value={form.alamat_kirim}
                onChange={(e) => setForm({ ...form, alamat_kirim: e.target.value })}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Kode Pos</label>
                <input
                  className="form-input"
                  required
                  value={form.kodepos_penerima}
                  onChange={(e) => setForm({ ...form, kodepos_penerima: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Catatan (opsional)</label>
                <input
                  className="form-input"
                  placeholder="Contoh: Titip di pos satpam"
                  value={form.catatan}
                  onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 14 }}>
              2. Pilih Metode Pengiriman
            </h2>
            {methods.length === 0 ? (
              <div className="alert alert-warning">
                Belum ada metode pengiriman aktif di database. Hubungi Admin toko.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {methods.map((m) => (
                  <label
                    key={m.id_metode_pengiriman}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: 14,
                      borderRadius: 'var(--radius-sm)',
                      border: `1.5px solid ${
                        String(selectedMethodId) === String(m.id_metode_pengiriman)
                          ? 'var(--accent)'
                          : 'var(--border)'
                      }`,
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <input
                        type="radio"
                        name="metode_pengiriman"
                        value={m.id_metode_pengiriman}
                        checked={String(selectedMethodId) === String(m.id_metode_pengiriman)}
                        onChange={(e) => setSelectedMethodId(e.target.value)}
                      />
                      <div>
                        <div style={{ fontWeight: 700 }}>{m.nama_metode}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {m.estimasi || m.deskripsi || '-'}
                        </div>
                      </div>
                    </div>
                    <strong>
                      {Number(m.biaya_kirim) === 0 ? 'Gratis' : formatRupiah(m.biaya_kirim)}
                    </strong>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 14 }}>
            Ringkasan Pesanan
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
            {items.map((it) => (
              <div
                key={it.id_keranjang || it.id_produk}
                style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', gap: 8 }}
              >
                <span>
                  {it.nama_produk} × {it.jumlah}
                </span>
                <span style={{ fontWeight: 600 }}>{formatRupiah(it.subtotal)}</span>
              </div>
            ))}
          </div>

          <div
            style={{
              borderTop: '1px solid var(--border)',
              paddingTop: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              fontSize: '0.9rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Subtotal Produk</span>
              <span>{formatRupiah(totalProduk)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Biaya Pengiriman</span>
              <span>{biayaKirim === 0 ? 'Gratis' : formatRupiah(biayaKirim)}</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '1.08rem',
                fontWeight: 800,
                paddingTop: 8,
                borderTop: '1px solid var(--border)',
                marginTop: 4,
              }}
            >
              <span>Total Tagihan</span>
              <span style={{ color: 'var(--primary)' }}>{formatRupiah(grandTotal)}</span>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-accent"
            style={{ width: '100%', marginTop: 18 }}
            disabled={submitting || methods.length === 0}
          >
            {submitting ? 'Memproses Pesanan...' : 'Buat Pesanan & Lanjut Bayar'}
          </button>
        </div>
      </form>
    </div>
  );
}
