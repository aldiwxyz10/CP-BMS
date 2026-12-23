import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import api, { getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/Toast';
import ConfirmDialog from '../../components/ConfirmDialog';

const EMPTY = {
  nama: '',
  email: '',
  password: '',
  role: 'admin',
  mode_tampilan: 'light',
  status: 'aktif',
};

export default function AdminAccountsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admins');
      setAccounts(res.data.data || []);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAccounts();
    } else {
      setLoading(false);
    }
  }, [loadAccounts, user]);

  if (user?.role !== 'admin') {
    return (
      <div className="alert alert-error">
        Halaman Kelola Akun hanya dapat diakses oleh role <strong>Admin</strong>.
      </div>
    );
  }

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setModalOpen(true);
  };

  const openEdit = (acc) => {
    setEditing(acc);
    setForm({
      nama: acc.nama,
      email: acc.email,
      password: '',
      role: 'admin',
      mode_tampilan: acc.mode_tampilan,
      status: acc.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/admins/${editing.id_akun}`, { ...form, role: 'admin' });
        showToast('Akun admin berhasil diperbarui.', 'success');
      } else {
        await api.post('/admins', { ...form, role: 'admin' });
        showToast('Akun admin baru berhasil ditambahkan.', 'success');
      }
      setModalOpen(false);
      loadAccounts();
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/admins/${deleteTarget.id_akun}`);
      showToast('Akun admin berhasil dihapus.', 'success');
      setDeleteTarget(null);
      loadAccounts();
    } catch (err) {
      showToast(getApiError(err), 'error');
      setDeleteTarget(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Kelola Akun Admin</h1>
          <p className="page-subtitle">Atur akun Admin beserta preferensi tema tampilan (UI-15).</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> Tambah Akun
        </button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="empty-state">Memuat daftar akun...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Tema</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((acc) => (
                  <tr key={acc.id_akun}>
                    <td style={{ fontWeight: 600 }}>{acc.nama}</td>
                    <td>{acc.email}</td>
                    <td>
                      <span className="badge badge-accent">admin</span>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{acc.mode_tampilan}</td>
                    <td>
                      <span className={`badge ${acc.status === 'aktif' ? 'badge-success' : 'badge-danger'}`}>
                        {acc.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ marginRight: 6 }}
                        onClick={() => openEdit(acc)}
                      >
                        <Pencil size={14} /> Ubah
                      </button>
                      {acc.id_akun !== user.id_akun && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setDeleteTarget(acc)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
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
              <h3 style={{ fontWeight: 700 }}>{editing ? 'Ubah Akun Admin' : 'Tambah Akun Admin'}</h3>
              <button type="button" className="btn-icon" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Nama</label>
                <input
                  className="form-input"
                  required
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-input"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">
                  Password {editing ? '(kosongkan bila tidak diubah)' : '(min. 6 karakter)'}
                </label>
                <input
                  type="password"
                  className="form-input"
                  required={!editing}
                  minLength={editing ? 0 : 6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="form-group">
                  <label className="form-label">Tema</label>
                  <select
                    className="form-select"
                    value={form.mode_tampilan}
                    onChange={(e) => setForm({ ...form, mode_tampilan: e.target.value })}
                  >
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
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
        title="Hapus Akun Admin"
        message={`Yakin ingin menghapus akun "${deleteTarget?.nama}" (${deleteTarget?.email})?`}
        confirmText="Hapus"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
