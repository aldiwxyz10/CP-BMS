import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Upload } from 'lucide-react';
import api, { getApiError } from '../../services/api';
import {
  formatDateTime,
  formatRupiah,
  getOrderBadge,
  getPaymentBadge,
  SHIPPING_STEPS,
} from '../../utils/format';
import { useToast } from '../../components/Toast';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function OrderDetailPage() {
  const { id } = useParams();
  const { showToast } = useToast();

  const [order, setOrder] = useState(null);
  const [bankInfo, setBankInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [confirmReceived, setConfirmReceived] = useState(false);

  const [payForm, setPayForm] = useState({
    nama_bank: '',
    nama_pengirim: '',
    jumlah_bayar: '',
  });
  const [proofFile, setProofFile] = useState(null);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const [ordRes, bankRes] = await Promise.all([
        api.get(`/orders/${id}`),
        api.get('/payments/bank-info'),
      ]);
      const data = ordRes.data.data;
      setOrder(data);
      setBankInfo(bankRes.data.data);
      setPayForm((prev) => ({
        ...prev,
        jumlah_bayar: prev.jumlah_bayar || data.total,
      }));
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleUploadProof = async (e) => {
    e.preventDefault();
    if (!proofFile) {
      showToast('Pilih file bukti transfer (JPG/PNG).', 'error');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('nama_bank', payForm.nama_bank);
      fd.append('nama_pengirim', payForm.nama_pengirim);
      fd.append('jumlah_bayar', payForm.jumlah_bayar);
      fd.append('bukti_bayar', proofFile);

      await api.post(`/payments/order/${id}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      showToast('Bukti pembayaran berhasil diunggah. Menunggu konfirmasi admin.', 'success');
      setProofFile(null);
      loadOrder();
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmReceived = async () => {
    try {
      await api.post(`/orders/${id}/received`);
      showToast('Pesanan dikonfirmasi diterima dan selesai.', 'success');
      setConfirmReceived(false);
      loadOrder();
    } catch (err) {
      showToast(getApiError(err), 'error');
      setConfirmReceived(false);
    }
  };

  if (loading) return <div className="container empty-state">Memuat detail pesanan...</div>;
  if (!order) {
    return (
      <div className="container" style={{ paddingTop: 28 }}>
        <div className="alert alert-error">Pesanan tidak ditemukan.</div>
        <Link to="/pesanan" className="btn btn-outline">Kembali</Link>
      </div>
    );
  }

  const orderBadge = getOrderBadge(order.status_pesanan);
  const hasValidPayment = order.payments?.some((p) => p.status_bayar === 'valid');
  const hasPendingPayment = order.payments?.some((p) => p.status_bayar === 'menunggu');
  const canUploadProof =
    !hasValidPayment &&
    !hasPendingPayment &&
    order.status_pesanan !== 'dibatalkan' &&
    order.status_pesanan !== 'selesai';

  const currentStepIdx = SHIPPING_STEPS.findIndex(
    (s) => s.key === (order.pengiriman?.status_kirim || 'diproses')
  );

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <Link to="/pesanan" className="btn btn-outline btn-sm" style={{ marginBottom: 16 }}>
        <ArrowLeft size={15} /> Kembali ke Pesanan Saya
      </Link>

      <div className="page-header">
        <div>
          <h1>{order.kode_pesanan}</h1>
          <p className="page-subtitle">Dipesan pada {formatDateTime(order.tgl_pesanan)}</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <span className={`badge ${orderBadge.cls}`}>{order.label_status}</span>
          {order.status_pesanan === 'dikirim' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setConfirmReceived(true)}
            >
              <CheckCircle2 size={15} /> Pesanan Diterima
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 0.75fr', gap: 20, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Rincian Produk */}
          <div className="card">
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 12 }}>Rincian Produk</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Harga</th>
                    <th>Qty</th>
                    <th style={{ textAlign: 'right' }}>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((it) => (
                    <tr key={it.id_detail}>
                      <td style={{ fontWeight: 600 }}>{it.nama_produk}</td>
                      <td>{formatRupiah(it.harga_satuan)}</td>
                      <td>{it.jumlah}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>
                        {formatRupiah(it.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
              <div style={{ fontSize: '0.9rem' }}>
                Subtotal Produk: <strong>{formatRupiah(order.total_produk)}</strong>
              </div>
              <div style={{ fontSize: '0.9rem' }}>
                Biaya Pengiriman ({order.nama_metode}):{' '}
                <strong>
                  {Number(order.biaya_kirim) === 0 ? 'Gratis' : formatRupiah(order.biaya_kirim)}
                </strong>
              </div>
              <div style={{ fontSize: '1.12rem', color: 'var(--primary)' }}>
                Total Tagihan: <strong>{formatRupiah(order.total)}</strong>
              </div>
            </div>
          </div>

          {/* Lacak Pengiriman (UI-27) */}
          <div className="card">
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 10 }}>
              Lacak Pengiriman (Manual)
            </h2>
            <div style={{ fontSize: '0.9rem', marginBottom: 14 }}>
              <div>Ekspedisi / Metode: <strong>{order.pengiriman?.ekspedisi || order.nama_metode}</strong></div>
              <div>Nomor Resi: <strong>{order.pengiriman?.no_resi || 'Belum tersedia'}</strong></div>
              {order.pengiriman?.catatan_kirim && (
                <div style={{ color: 'var(--text-muted)', marginTop: 4 }}>
                  Catatan: {order.pengiriman.catatan_kirim}
                </div>
              )}
            </div>

            {order.status_pesanan === 'dibatalkan' ? (
              <div className="alert alert-error">Pesanan ini telah dibatalkan.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {SHIPPING_STEPS.map((step, idx) => {
                  const done = idx <= currentStepIdx;
                  return (
                    <div key={step.key} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '50%',
                          background: done ? 'var(--accent)' : 'var(--surface-alt)',
                          color: done ? '#FFF' : 'var(--text-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          flexShrink: 0,
                        }}
                      >
                        {idx + 1}
                      </div>
                      <span
                        style={{
                          fontWeight: done ? 700 : 400,
                          color: done ? 'var(--text)' : 'var(--text-muted)',
                        }}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Alamat Pengiriman */}
          <div className="card">
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 10 }}>
              Alamat Pengiriman
            </h2>
            <div style={{ fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <strong>{order.nama_penerima}</strong>
              <span>{order.hp_penerima}</span>
              <span style={{ color: 'var(--text-muted)' }}>{order.email_penerima}</span>
              <span style={{ marginTop: 4 }}>
                {order.alamat_kirim}, {order.kodepos_penerima}
              </span>
            </div>
          </div>

          {/* Pembayaran Transfer Manual (UI-24) */}
          <div className="card">
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 10 }}>
              Pembayaran Transfer Manual
            </h2>

            {bankInfo && (
              <div
                style={{
                  background: 'var(--surface-alt)',
                  padding: 12,
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.88rem',
                  marginBottom: 14,
                }}
              >
                <div>Bank Tujuan: <strong>{bankInfo.bank_name}</strong></div>
                <div>No. Rekening: <strong>{bankInfo.account_number}</strong></div>
                <div>Atas Nama: <strong>{bankInfo.account_holder}</strong></div>
                <div style={{ marginTop: 4 }}>
                  Nominal Tagihan: <strong style={{ color: 'var(--accent)' }}>{formatRupiah(order.total)}</strong>
                </div>
              </div>
            )}

            {order.payments?.length > 0 && (
              <div style={{ marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {order.payments.map((pb) => {
                  const pBadge = getPaymentBadge(pb.status_bayar);
                  return (
                    <div
                      key={pb.id_pembayaran}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-sm)',
                        padding: 10,
                        fontSize: '0.84rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <strong>{pb.nama_bank} — {pb.nama_pengirim}</strong>
                        <span className={`badge ${pBadge.cls}`}>{pBadge.label}</span>
                      </div>
                      <div>Nominal: {formatRupiah(pb.jumlah_bayar)}</div>
                      {pb.alasan_tolak && (
                        <div style={{ color: 'var(--danger)', marginTop: 4 }}>
                          Alasan ditolak: {pb.alasan_tolak}
                        </div>
                      )}
                      <a
                        href={pb.bukti_url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: 'var(--accent)', fontWeight: 600, display: 'inline-block', marginTop: 4 }}
                      >
                        Lihat Bukti Transfer
                      </a>
                    </div>
                  );
                })}
              </div>
            )}

            {canUploadProof && (
              <form onSubmit={handleUploadProof}>
                <div className="form-group">
                  <label className="form-label">Nama Bank Pengirim</label>
                  <input
                    className="form-input"
                    required
                    placeholder="Contoh: BCA / BRI / Mandiri"
                    value={payForm.nama_bank}
                    onChange={(e) => setPayForm({ ...payForm, nama_bank: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Nama Pemilik Rekening</label>
                  <input
                    className="form-input"
                    required
                    value={payForm.nama_pengirim}
                    onChange={(e) => setPayForm({ ...payForm, nama_pengirim: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Nominal Transfer (Rp)</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    required
                    value={payForm.jumlah_bayar}
                    onChange={(e) => setPayForm({ ...payForm, jumlah_bayar: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Upload Bukti Transfer (JPG/PNG, maks. 2 MB)</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    className="form-input"
                    required
                    onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                  />
                </div>
                <button type="submit" className="btn btn-accent" style={{ width: '100%' }} disabled={uploading}>
                  <Upload size={16} /> {uploading ? 'Mengunggah...' : 'Kirim Bukti Pembayaran'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReceived}
        title="Konfirmasi Pesanan Diterima"
        message="Apakah paket sudah Anda terima dengan baik? Status pesanan akan diubah menjadi Selesai."
        confirmText="Ya, Sudah Diterima"
        onConfirm={handleConfirmReceived}
        onCancel={() => setConfirmReceived(false)}
      />
    </div>
  );
}
