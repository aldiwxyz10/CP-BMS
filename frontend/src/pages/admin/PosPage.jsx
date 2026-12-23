import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Package, Printer, Trash2, CheckCircle2, Plus, Minus } from 'lucide-react';
import api, { getApiError } from '../../services/api';
import { formatRupiah, getStockBadge } from '../../utils/format';
import { useToast } from '../../components/Toast';

export default function PosPage() {
  const { showToast } = useToast();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');

  const [cart, setCart] = useState([]); // { id_produk, nama_produk, harga, stok, jumlah }
  const [metodeBayar, setMetodeBayar] = useState('tunai');
  const [jumlahBayar, setJumlahBayar] = useState('');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [lastTx, setLastTx] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get('/products', { params: { limit: 100, sort: 'nama_asc' } }),
        api.get('/categories'),
      ]);
      setProducts(prodRes.data.data || []);
      setCategories(catRes.data.data || []);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = !catFilter || String(p.id_kategori) === String(catFilter);
      const q = search.trim().toLowerCase();
      const matchSearch = !q || p.nama_produk.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, search, catFilter]);

  const qtyByProduct = useMemo(() => {
    const map = {};
    cart.forEach((it) => {
      map[it.id_produk] = it.jumlah;
    });
    return map;
  }, [cart]);

  const addToCart = (product) => {
    if (product.stok <= 0) {
      showToast(`Stok "${product.nama_produk}" habis.`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((it) => it.id_produk === product.id_produk);
      if (existing) {
        if (existing.jumlah >= product.stok) {
          showToast(`Jumlah "${product.nama_produk}" melebihi stok (${product.stok}).`, 'warning');
          return prev;
        }
        return prev.map((it) =>
          it.id_produk === product.id_produk ? { ...it, jumlah: it.jumlah + 1 } : it
        );
      }
      return [
        ...prev,
        {
          id_produk: product.id_produk,
          nama_produk: product.nama_produk,
          harga: Number(product.harga),
          stok: Number(product.stok),
          jumlah: 1,
        },
      ];
    });
  };

  const updateQty = (idProduk, nextQty, removeOnZero = false) => {
    if (nextQty <= 0 && removeOnZero) {
      setCart((prev) => prev.filter((it) => it.id_produk !== idProduk));
      return;
    }
    setCart((prev) =>
      prev.map((it) => {
        if (it.id_produk !== idProduk) return it;
        if (nextQty < 1) return { ...it, jumlah: 1 };
        if (nextQty > it.stok) {
          showToast(`Maksimal stok tersedia: ${it.stok}`, 'warning');
          return { ...it, jumlah: it.stok };
        }
        return { ...it, jumlah: nextQty };
      })
    );
  };

  const removeFromCart = (idProduk) => {
    setCart((prev) => prev.filter((it) => it.id_produk !== idProduk));
  };

  const total = cart.reduce((sum, it) => sum + it.harga * it.jumlah, 0);
  const paidNum =
    metodeBayar === 'transfer' && jumlahBayar === '' ? total : Number(jumlahBayar || 0);
  const kembalian = Math.max(0, paidNum - total);
  const isPaidEnough = total > 0 && paidNum >= total;

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!cart.length) {
      showToast('Tambahkan minimal 1 produk ke keranjang kasir.', 'warning');
      return;
    }
    if (!isPaidEnough) {
      showToast('Nominal uang diterima kurang dari total transaksi.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/pos/transactions', {
        items: cart.map((it) => ({ id_produk: it.id_produk, jumlah: it.jumlah })),
        metode_bayar: metodeBayar,
        jumlah_bayar: paidNum,
        catatan: catatan.trim() || null,
      });
      setLastTx(res.data.data);
      setCart([]);
      setJumlahBayar('');
      setCatatan('');
      setMetodeBayar('tunai');
      showToast('Transaksi POS berhasil disimpan.', 'success');
      loadData(); // refresh stok terbaru
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const quickCashOptions = total > 0
    ? [total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, 100000].filter(
        (v, idx, arr) => v >= total && arr.indexOf(v) === idx
      )
    : [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Kasir POS — Transaksi Baru</h1>
          <p className="page-subtitle">
            Atur jumlah barang langsung dari kartu produk, hitung total &amp; kembalian otomatis.
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.85fr', gap: 20, alignItems: 'start' }}>
        {/* Kiri: Daftar Produk */}
        <div>
          <div className="filter-bar">
            <input
              className="form-input"
              style={{ flex: '1 1 200px' }}
              placeholder="Cari nama produk..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="form-select"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id_kategori} value={c.id_kategori}>{c.nama_kategori}</option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="empty-state">Memuat produk...</div>
          ) : filteredProducts.length === 0 ? (
            <div className="card empty-state">Produk tidak ditemukan.</div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                gap: 14,
              }}
            >
              {filteredProducts.map((p) => {
                const badge = getStockBadge(p.stok_status);
                const disabled = p.stok <= 0;
                const qtyInCart = qtyByProduct[p.id_produk] || 0;
                const isSelected = qtyInCart > 0;

                return (
                  <div
                    key={p.id_produk}
                    className="product-card"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      opacity: disabled ? 0.6 : 1,
                      borderColor: isSelected ? 'var(--primary)' : undefined,
                      boxShadow: isSelected ? '0 0 0 1px var(--primary)' : undefined,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      onClick={() => !disabled && addToCart(p)}
                      style={{
                        position: 'relative',
                        cursor: disabled ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <div className="product-thumb" style={{ aspectRatio: '4 / 3' }}>
                        {p.gambar_url ? (
                          <img src={p.gambar_url} alt={p.nama_produk} />
                        ) : (
                          <Package size={32} />
                        )}
                      </div>
                      {isSelected && (
                        <span
                          style={{
                            position: 'absolute',
                            top: 8,
                            right: 8,
                            background: 'var(--primary)',
                            color: '#fff',
                            borderRadius: 999,
                            padding: '2px 8px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                          }}
                        >
                          {qtyInCart} di keranjang
                        </span>
                      )}
                    </div>

                    <div
                      className="product-body"
                      style={{
                        padding: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        flex: 1,
                      }}
                    >
                      <div
                        onClick={() => !disabled && addToCart(p)}
                        style={{
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          cursor: disabled ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {p.nama_produk}
                      </div>
                      <div className="product-price" style={{ fontSize: '0.94rem' }}>
                        {formatRupiah(p.harga)}
                      </div>
                      <span className={`badge ${badge.cls}`} style={{ alignSelf: 'flex-start' }}>
                        Stok: {p.stok}
                      </span>

                      <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                        {isSelected ? (
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 6,
                              background: 'var(--surface-alt)',
                              borderRadius: 'var(--radius-sm)',
                              padding: 4,
                            }}
                          >
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ padding: '4px 8px' }}
                              aria-label={`Kurangi ${p.nama_produk}`}
                              onClick={() => updateQty(p.id_produk, qtyInCart - 1, true)}
                            >
                              <Minus size={14} />
                            </button>
                            <span style={{ fontWeight: 800, fontSize: '0.92rem' }}>
                              {qtyInCart}
                            </span>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ padding: '4px 8px' }}
                              aria-label={`Tambah ${p.nama_produk}`}
                              disabled={qtyInCart >= p.stok}
                              onClick={() => addToCart(p)}
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ width: '100%', justifyContent: 'center' }}
                            disabled={disabled}
                            onClick={() => addToCart(p)}
                          >
                            <Plus size={14} /> {disabled ? 'Stok Habis' : 'Tambah'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Kanan: Keranjang Kasir */}
        <form className="card" onSubmit={handleCheckout} style={{ position: 'sticky', top: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 800 }}>Keranjang Kasir</h2>
            {cart.length > 0 && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setCart([])}
              >
                Kosongkan
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="empty-state" style={{ padding: '26px 10px' }}>
              Tekan tombol + Tambah pada produk di samping untuk memulai transaksi.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 280, overflowY: 'auto', marginBottom: 14 }}>
              {cart.map((it) => (
                <div
                  key={it.id_produk}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ fontSize: '0.86rem' }}>{it.nama_produk}</strong>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ padding: 4 }}
                      onClick={() => removeFromCart(it.id_produk)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ padding: '3px 7px' }}
                        onClick={() => updateQty(it.id_produk, it.jumlah - 1, true)}
                      >
                        <Minus size={12} />
                      </button>
                      <span style={{ minWidth: 22, textAlign: 'center', fontWeight: 700, fontSize: '0.86rem' }}>
                        {it.jumlah}
                      </span>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ padding: '3px 7px' }}
                        onClick={() => updateQty(it.id_produk, it.jumlah + 1)}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    <strong style={{ fontSize: '0.88rem' }}>
                      {formatRupiah(it.harga * it.jumlah)}
                    </strong>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.15rem', fontWeight: 800 }}>
              <span>Total</span>
              <span style={{ color: 'var(--primary)' }}>{formatRupiah(total)}</span>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Metode Pembayaran</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className={`btn btn-sm ${metodeBayar === 'tunai' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setMetodeBayar('tunai')}
              >
                Tunai
              </button>
              <button
                type="button"
                className={`btn btn-sm ${metodeBayar === 'transfer' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  setMetodeBayar('transfer');
                  if (total > 0) setJumlahBayar(String(total));
                }}
              >
                Transfer
              </button>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Nominal Uang Diterima (Rp)</label>
            <input
              type="number"
              min="0"
              className="form-input"
              placeholder={total > 0 ? String(total) : '0'}
              value={jumlahBayar}
              onChange={(e) => setJumlahBayar(e.target.value)}
            />
            {quickCashOptions.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                {quickCashOptions.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ fontSize: '0.75rem', padding: '4px 8px' }}
                    onClick={() => setJumlahBayar(String(amt))}
                  >
                    {formatRupiah(amt)}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            style={{
              background: 'var(--surface-alt)',
              padding: 10,
              borderRadius: 'var(--radius-sm)',
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: 14,
              fontSize: '0.94rem',
            }}
          >
            <span>Kembalian</span>
            <strong style={{ color: isPaidEnough ? 'var(--success)' : 'var(--text-muted)' }}>
              {formatRupiah(kembalian)}
            </strong>
          </div>

          <div className="form-group">
            <label className="form-label">Catatan (opsional)</label>
            <input
              className="form-input"
              placeholder="Catatan transaksi..."
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn btn-accent"
            style={{ width: '100%' }}
            disabled={submitting || !cart.length || !isPaidEnough}
          >
            {submitting ? 'Memproses...' : 'Proses Transaksi'}
          </button>
        </form>
      </div>

      {/* Modal Sukses Transaksi + Cetak Struk PDF */}
      {lastTx && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 440, textAlign: 'center' }}>
            <CheckCircle2 size={46} color="var(--success)" style={{ margin: '0 auto 10px' }} />
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 4 }}>
              Transaksi Berhasil!
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 16 }}>
              {lastTx.nomor_transaksi}
            </p>
            <div
              style={{
                background: 'var(--surface-alt)',
                padding: 14,
                borderRadius: 'var(--radius-sm)',
                textAlign: 'left',
                fontSize: '0.9rem',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                marginBottom: 18,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Total Belanja</span>
                <strong>{formatRupiah(lastTx.total)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Uang Diterima ({lastTx.metode_bayar})</span>
                <strong>{formatRupiah(lastTx.jumlah_bayar)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Kembalian</span>
                <strong style={{ color: 'var(--success)' }}>{formatRupiah(lastTx.kembalian)}</strong>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <a
                href={`/api/pos/transactions/${lastTx.id_transaksi}/receipt`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary"
              >
                <Printer size={16} /> Cetak Struk (PDF)
              </a>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setLastTx(null)}
              >
                Transaksi Baru
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
