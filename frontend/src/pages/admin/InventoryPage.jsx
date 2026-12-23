import React, { useEffect, useState, useCallback } from 'react';
import { Plus, X } from 'lucide-react';
import api, { getApiError } from '../../services/api';
import { formatDateTime, getStockBadge } from '../../utils/format';
import { useToast } from '../../components/Toast';

export default function InventoryPage() {
  const { showToast } = useToast();
  const [summary, setSummary] = useState({ stats: null, items: [] });
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [tab, setTab] = useState('stok'); // 'stok' | 'riwayat'

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    id_produk: '',
    jenis: 'masuk',
    jumlah: 1,
    keterangan: '',
    tanggal: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, movRes] = await Promise.all([
        api.get('/inventory/summary', { params: { filter } }),
        api.get('/inventory/movements', { params: { limit: 50 } }),
      ]);
      setSummary(sumRes.data.data || { stats: null, items: [] });
      setMovements(movRes.data.data || []);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [filter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAdjust = (item = null) => {
    setForm({
      id_produk: item?.id_produk || summary.items[0]?.id_produk || '',
      jenis: 'masuk',
      jumlah: 1,
      keterangan: '',
      tanggal: new Date().toISOString().slice(0, 16),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/inventory/adjust', {
        ...form,
        id_produk: Number(form.id_produk),
        jumlah: Number(form.jumlah),
      });
      showToast('Penyesuaian stok berhasil dicatat.', 'success');
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Stok Barang</h1>
          <p className="page-subtitle">Pantau stok aman/menipis dan riwayat pergerakan stok masuk &amp; keluar.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => openAdjust()}>
          <Plus size={16} /> Penyesuaian Stok
        </button>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <button
          type="button"
          className={`btn btn-sm ${tab === 'stok' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setTab('stok')}
        >
          Daftar Stok ({summary.items.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${tab === 'riwayat' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setTab('riwayat')}
        >
          Riwayat Stok ({movements.length})
        </button>

        {tab === 'stok' && (
          <select
            className="form-select"
            style={{ marginLeft: 'auto', width: 'auto' }}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="aman">Aman</option>
            <option value="menipis">Menipis</option>
            <option value="habis">Habis</option>
          </select>
        )}
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="empty-state">Memuat data stok...</div>
        ) : tab === 'stok' ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Produk</th>
                  <th>Kategori</th>
                  <th>Stok Saat Ini</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {summary.items.map((item) => {
                  const badge = getStockBadge(item.stok_status);
                  return (
                    <tr key={item.id_produk}>
                      <td style={{ fontWeight: 600 }}>{item.nama_produk}</td>
                      <td>{item.nama_kategori}</td>
                      <td style={{ fontWeight: 700 }}>{item.stok}</td>
                      <td><span className={`badge ${badge.cls}`}>{badge.label}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => openAdjust(item)}
                        >
                          Sesuaikan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : movements.length === 0 ? (
          <div className="empty-state">Belum ada riwayat pergerakan stok.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Produk</th>
                  <th>Jenis</th>
                  <th>Sumber</th>
                  <th>Jumlah</th>
                  <th>Stok Setelah</th>
                  <th>Petugas</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id_kelola}>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(m.tanggal)}</td>
                    <td style={{ fontWeight: 600 }}>{m.nama_produk}</td>
                    <td>
                      <span
                        className={`badge ${
                          m.jenis === 'masuk'
                            ? 'badge-success'
                            : m.jenis === 'keluar'
                            ? 'badge-danger'
                            : 'badge-warning'
                        }`}
                      >
                        {m.jenis}
                      </span>
                    </td>
                    <td><span className="badge badge-neutral">{m.sumber}</span></td>
                    <td>{m.jumlah}</td>
                    <td style={{ fontWeight: 700 }}>{m.stok_setelah}</td>
                    <td>{m.nama_petugas}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{m.keterangan || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <h3 style={{ fontWeight: 700 }}>Penyesuaian Stok</h3>
              <button type="button" className="btn-icon" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Produk</label>
                <select
                  className="form-select"
                  required
                  value={form.id_produk}
                  onChange={(e) => setForm({ ...form, id_produk: e.target.value })}
                >
                  {summary.items.map((i) => (
                    <option key={i.id_produk} value={i.id_produk}>
                      {i.nama_produk} (Stok: {i.stok})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Jenis Transaksi</label>
                <select
                  className="form-select"
                  value={form.jenis}
                  onChange={(e) => setForm({ ...form, jenis: e.target.value })}
                >
                  <option value="masuk">Stok Masuk (+)</option>
                  <option value="keluar">Stok Keluar (-)</option>
                  <option value="penyesuaian">Penyesuaian / Opname (Set Stok Akhir)</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">
                  {form.jenis === 'penyesuaian' ? 'Stok Akhir Hasil Opname' : 'Jumlah Unit'}
                </label>
                <input
                  type="number"
                  min={form.jenis === 'penyesuaian' ? 0 : 1}
                  className="form-input"
                  required
                  value={form.jumlah}
                  onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Tanggal</label>
                <input
                  type="datetime-local"
                  className="form-input"
                  value={form.tanggal}
                  onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Keterangan</label>
                <textarea
                  className="form-textarea"
                  required
                  placeholder="Contoh: Restock dari supplier / barang rusak / stok opname"
                  value={form.keterangan}
                  onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
