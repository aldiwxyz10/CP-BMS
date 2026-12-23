import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import api, { getApiError } from '../../services/api';
import { formatDateTime, formatRupiah, getPaymentBadge } from '../../utils/format';
import { useToast } from '../../components/Toast';

export default function AdminPaymentsPage() {
  const { showToast } = useToast();
  const [payments, setPayments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busy, setBusy] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/payments', {
        params: statusFilter ? { status_bayar: statusFilter } : {},
      });
      setPayments(res.data.data || []);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleApprove = async (pb) => {
    setBusy(true);
    try {
      await api.patch(`/payments/${pb.id_pembayaran}/verify`, { status_bayar: 'valid' });
      showToast('Pembayaran disetujui. Pesanan otomatis Diproses.', 'success');
      loadPayments();
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusy(true);
    try {
      await api.patch(`/payments/${rejectTarget.id_pembayaran}/verify`, {
        status_bayar: 'ditolak',
        alasan_tolak: rejectReason.trim() || 'Bukti transfer tidak sesuai.',
      });
      showToast('Pembayaran ditolak.', 'success');
      setRejectTarget(null);
      setRejectReason('');
      loadPayments();
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Kelola Pembayaran</h1>
          <p className="page-subtitle">Verifikasi manual bukti transfer pelanggan sebelum pesanan diproses.</p>
        </div>
        <select
          className="form-select"
          style={{ width: 'auto' }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">Semua Status</option>
          <option value="menunggu">Menunggu Konfirmasi</option>
          <option value="valid">Valid</option>
          <option value="ditolak">Ditolak</option>
        </select>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="empty-state">Memuat data pembayaran...</div>
        ) : payments.length === 0 ? (
          <div className="empty-state">Belum ada pembayaran masuk.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Pesanan</th>
                  <th>Pengirim</th>
                  <th>Nominal</th>
                  <th>Tanggal</th>
                  <th>Bukti</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Verifikasi</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((pb) => {
                  const badge = getPaymentBadge(pb.status_bayar);
                  return (
                    <tr key={pb.id_pembayaran}>
                      <td>
                        <Link
                          to={`/admin/pesanan/${pb.id_pesanan}`}
                          style={{ fontWeight: 700, color: 'var(--accent)' }}
                        >
                          {pb.kode_pesanan}
                        </Link>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {pb.nama_pelanggan}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{pb.nama_pengirim}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{pb.nama_bank}</div>
                      </td>
                      <td style={{ fontWeight: 700 }}>
                        {formatRupiah(pb.jumlah_bayar)}
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                          Tagihan: {formatRupiah(pb.total_pesanan)}
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(pb.tgl_bayar)}</td>
                      <td>
                        <a
                          href={pb.bukti_url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline btn-sm"
                        >
                          Lihat
                        </a>
                      </td>
                      <td>
                        <span className={`badge ${badge.cls}`}>{badge.label}</span>
                        {pb.alasan_tolak && (
                          <div style={{ fontSize: '0.74rem', color: 'var(--danger)', marginTop: 4 }}>
                            {pb.alasan_tolak}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {pb.status_bayar === 'menunggu' ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ marginRight: 6 }}
                              disabled={busy}
                              onClick={() => handleApprove(pb)}
                            >
                              <Check size={14} /> Setujui
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={busy}
                              onClick={() => {
                                setRejectTarget(pb);
                                setRejectReason('');
                              }}
                            >
                              <X size={14} /> Tolak
                            </button>
                          </>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {pb.nama_verifikator || 'Selesai'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rejectTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3 style={{ fontWeight: 700 }}>Tolak Pembayaran {rejectTarget.kode_pesanan}</h3>
              <button type="button" className="btn-icon" onClick={() => setRejectTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleReject}>
              <div className="form-group">
                <label className="form-label">Alasan Penolakan</label>
                <textarea
                  className="form-textarea"
                  required
                  placeholder="Contoh: Nominal tidak sesuai / bukti buram"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setRejectTarget(null)}>
                  Batal
                </button>
                <button type="submit" className="btn btn-danger" disabled={busy}>
                  Tolak Pembayaran
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
