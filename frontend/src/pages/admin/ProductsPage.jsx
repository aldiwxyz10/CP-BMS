import React, { useEffect, useState, useCallback } from 'react';
import { Package, Plus, Pencil, Trash2, X } from 'lucide-react';
import api, { getApiError } from '../../services/api';
import { formatRupiah, getStockBadge } from '../../utils/format';
import { useToast } from '../../components/Toast';
import ConfirmDialog from '../../components/ConfirmDialog';

const EMPTY_FORM = {
  id_kategori: '',
  nama_produk: '',
  deskripsi: '',
  harga: '',
  stok: 0,
  status: 'aktif',
};

export default function ProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get('/products', {
          params: { includeInactive: true, limit: 100, search, category: catFilter },
        }),
        api.get('/categories'),
      ]);
      setProducts(prodRes.data.data || []);
      setCategories(catRes.data.data || []);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, catFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, id_kategori: categories[0]?.id_kategori || '' });
    setImageFile(null);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      id_kategori: p.id_kategori,
      nama_produk: p.nama_produk,
      deskripsi: p.deskripsi || '',
      harga: p.harga,
      stok: p.stok,
      status: p.status,
    });
    setImageFile(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('id_kategori', form.id_kategori);
      fd.append('nama_produk', form.nama_produk);
      fd.append('deskripsi', form.deskripsi || '');
      fd.append('harga', form.harga);
      fd.append('stok', form.stok);
      fd.append('status', form.status);
      if (imageFile) fd.append('gambar', imageFile);

      if (editing) {
        await api.put(`/products/${editing.id_produk}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Produk berhasil diperbarui.', 'success');
      } else {
        await api.post('/products', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Produk baru berhasil ditambahkan.', 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (p) => {
    const next = p.status === 'aktif' ? 'nonaktif' : 'aktif';
    try {
      await api.patch(`/products/${p.id_produk}/status`, { status: next });
      showToast(`Status produk diubah menjadi ${next}.`, 'success');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/products/${deleteTarget.id_produk}`);
      showToast('Produk berhasil dihapus.', 'success');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
      setDeleteTarget(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Kelola Produk</h1>
          <p className="page-subtitle">Tambah, ubah, atur harga/stok, unggah foto, dan ubah status produk.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> Tambah Produk
        </button>
      </div>

      <div className="filter-bar">
        <input
          className="form-input"
          placeholder="Cari produk..."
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

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="empty-state">Memuat daftar produk...</div>
        ) : products.length === 0 ? (
          <div className="empty-state">Belum ada produk. Klik &quot;Tambah Produk&quot; untuk memulai.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Produk</th>
                  <th>Kategori</th>
                  <th>Harga</th>
                  <th>Stok</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const sBadge = getStockBadge(p.stok_status);
                  return (
                    <tr key={p.id_produk}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div
                            style={{
                              width: 42,
                              height: 42,
                              borderRadius: 8,
                              overflow: 'hidden',
                              background: 'var(--surface-alt)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {p.gambar_url ? (
                              <img
                                src={p.gambar_url}
                                alt={p.nama_produk}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            ) : (
                              <Package size={18} />
                            )}
                          </div>
                          <span style={{ fontWeight: 600 }}>{p.nama_produk}</span>
                        </div>
                      </td>
                      <td>{p.nama_kategori}</td>
                      <td>{formatRupiah(p.harga)}</td>
                      <td>
                        <span className={`badge ${sBadge.cls}`}>{p.stok}</span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`badge ${p.status === 'aktif' ? 'badge-success' : 'badge-neutral'}`}
                          style={{ border: 'none', cursor: 'pointer' }}
                          onClick={() => toggleStatus(p)}
                          title="Klik untuk ubah status"
                        >
                          {p.status}
                        </button>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ marginRight: 6 }}
                          onClick={() => openEdit(p)}
                        >
                          <Pencil size={14} /> Ubah
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setDeleteTarget(p)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h3 style={{ fontWeight: 700 }}>{editing ? 'Ubah Produk' : 'Tambah Produk Baru'}</h3>
              <button type="button" className="btn-icon" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Nama Produk</label>
                <input
                  className="form-input"
                  required
                  value={form.nama_produk}
                  onChange={(e) => setForm({ ...form, nama_produk: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Kategori</label>
                <select
                  className="form-select"
                  required
                  value={form.id_kategori}
                  onChange={(e) => setForm({ ...form, id_kategori: e.target.value })}
                >
                  <option value="">-- Pilih Kategori --</option>
                  {categories.map((c) => (
                    <option key={c.id_kategori} value={c.id_kategori}>{c.nama_kategori}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Harga (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    required
                    value={form.harga}
                    onChange={(e) => setForm({ ...form, harga: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Stok</label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    required
                    value={form.stok}
                    onChange={(e) => setForm({ ...form, stok: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="form-select"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Deskripsi</label>
                <textarea
                  className="form-textarea"
                  value={form.deskripsi}
                  onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Foto Produk (JPG/PNG, maks. 2 MB)</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  className="form-input"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Produk"
        message={`Hapus produk "${deleteTarget?.nama_produk}"? Tindakan ini tidak dapat dibatalkan.`}
        confirmText="Hapus"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
