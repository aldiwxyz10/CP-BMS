import React, { useEffect, useState, useCallback } from 'react';
import { Eye, EyeOff, Trash2 } from 'lucide-react';
import api, { getApiError } from '../../services/api';
import { formatDateTime } from '../../utils/format';
import { useToast } from '../../components/Toast';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function AdminCommentsPage() {
  const { showToast } = useToast();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadComments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/comments');
      setComments(res.data.data || []);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const toggleStatus = async (c) => {
    const next = c.status === 'tampil' ? 'disembunyikan' : 'tampil';
    try {
      await api.patch(`/comments/${c.id_komentar}/status`, { status: next });
      showToast(`Komentar ${next === 'tampil' ? 'ditampilkan' : 'disembunyikan'}.`, 'success');
      loadComments();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/comments/${deleteTarget.id_komentar}`);
      showToast('Komentar berhasil dihapus.', 'success');
      setDeleteTarget(null);
      loadComments();
    } catch (err) {
      showToast(getApiError(err), 'error');
      setDeleteTarget(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Kelola Komentar</h1>
          <p className="page-subtitle">Moderasi komentar pelanggan pada halaman detail produk (UI-14).</p>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="empty-state">Memuat komentar...</div>
        ) : comments.length === 0 ? (
          <div className="empty-state">Belum ada komentar pelanggan.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Produk</th>
                  <th>Pelanggan</th>
                  <th>Komentar</th>
                  <th>Tanggal</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {comments.map((c) => (
                  <tr key={c.id_komentar}>
                    <td style={{ fontWeight: 600 }}>{c.nama_produk}</td>
                    <td>{c.nama_pelanggan}</td>
                    <td>{c.isi_komentar}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(c.created_at)}</td>
                    <td>
                      <span className={`badge ${c.status === 'tampil' ? 'badge-success' : 'badge-neutral'}`}>
                        {c.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ marginRight: 6 }}
                        onClick={() => toggleStatus(c)}
                      >
                        {c.status === 'tampil' ? <EyeOff size={14} /> : <Eye size={14} />}
                        {c.status === 'tampil' ? ' Sembunyikan' : ' Tampilkan'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setDeleteTarget(c)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Komentar"
        message="Yakin ingin menghapus komentar ini secara permanen?"
        confirmText="Hapus"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
