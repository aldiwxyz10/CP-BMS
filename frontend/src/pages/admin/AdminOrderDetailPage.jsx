import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, Download } from 'lucide-react';
import api, { getApiError } from '../../services/api';
import { formatDateTime, formatRupiah, getOrderBadge, getPaymentBadge } from '../../utils/format';
import { useToast } from '../../components/Toast';

export default function AdminOrderDetailPage() {
  const { id } = useParams();
  const { showToast } = useToast();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusValue, setStatusValue] = useState('menunggu');
  const [shipForm, setShipForm] = useState({
    ekspedisi: '',
    no_resi: '',
    status_kirim: 'diproses',
    catatan_kirim: '',
  });
  const [saving, setSaving] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/orders/${id}`);
      const data = res.data.data;
      setOrder(data);
      setStatusValue(data.status_pesanan);
      setShipForm({
        ekspedisi: data.pengiriman?.ekspedisi || data.nama_metode || '',
        no_resi: data.pengiriman?.no_resi || '',
        status_kirim: data.pengiriman?.status_kirim || 'diproses',
        catatan_kirim: data.pengiriman?.catatan_kirim || '',
      });
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/orders/${id}/status`, { status_pesanan: statusValue });
      showToast('Status pesanan berhasil diperbarui.', 'success');
      loadOrder();
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateShipping = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/orders/${id}/shipping`, shipForm);
      showToast('Informasi pengiriman & resi diperbarui.', 'success');
      loadOrder();
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="empty-state">Memuat detail pesanan...</div>;
  if (!order) {
    return (
      <div>
        <div className="alert alert-error">Pesanan tidak ditemukan.</div>
        <Link to="/admin/pesanan" className="btn btn-outline">Kembali</Link>
      </div>
    );
  }

  const oBadge = getOrderBadge(order.status_pesanan);

  return (
    <div>
      <Link to="/admin/pesanan" className="btn btn-outline btn-sm" style={{ marginBottom: 16 }}>
        <ArrowLeft size={15} /> Kembali ke Daftar Pesanan
      </Link>

      <div className="page-header">
        <div>
          <h1>{order.kode_pesanan}</h1>
          <p className="page-subtitle">
            {order.nama_pelanggan} • {formatDateTime(order.tgl_pesanan)}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className={`badge ${oBadge.cls}`}>{order.label_status}</span>
          <a
            href={`/api/orders/${order.id_pesanan}/resi`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary btn-sm"
          >
            <Printer size={14} /> Cetak Resi PDF
          </a>
          <a
            href={`/api/orders/${order.id_pesanan}/resi?download=true`}
            className="btn btn-outline btn-sm"
          >
            <Download size={14} /> Unduh
          </a>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 0.75fr', gap: 20, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 12 }}>Daftar Produk</h2>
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
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
              <div>Subtotal Produk: <strong>{formatRupiah(order.total_produk)}</strong></div>
              <div>Ongkir ({order.nama_metode}): <strong>{formatRupiah(order.biaya_kirim)}</strong></div>
              <div style={{ fontSize: '1.1rem', color: 'var(--primary)' }}>
                Total: <strong>{formatRupiah(order.total)}</strong>
              </div>
            </div>
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 12 }}>
              Riwayat Bukti Pembayaran
            </h2>
            {!order.payments?.length ? (
              <div className="empty-state" style={{ padding: 18 }}>
                Pelanggan belum mengunggah bukti pembayaran.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {order.payments.map((pb) => {
                  const pBadge = getPaymentBadge(pb.status_bayar);
                  return (
                    <div
                      key={pb.id_pembayaran}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-sm)',
                        padding: 12,
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                        alignItems: 'center',
                      }}
                    >
                      <div style={{ fontSize: '0.88rem' }}>
                        <div><strong>{pb.nama_bank}</strong> — {pb.nama_pengirim}</div>
                        <div>Nominal: {formatRupiah(pb.jumlah_bayar)}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                          {formatDateTime(pb.tgl_bayar)}
                        </div>
                        {pb.alasan_tolak && (
                          <div style={{ color: 'var(--danger)' }}>Alasan: {pb.alasan_tolak}</div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <span className={`badge ${pBadge.cls}`}>{pBadge.label}</span>
                        <a
                          href={pb.bukti_url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline btn-sm"
                        >
                          Lihat Bukti
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 10 }}>
              Informasi Penerima
            </h2>
            <div style={{ fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <strong>{order.nama_penerima}</strong>
              <span>{order.hp_penerima}</span>
              <span style={{ color: 'var(--text-muted)' }}>{order.email_penerima}</span>
              <span>{order.alamat_kirim}, {order.kodepos_penerima}</span>
              {order.catatan && (
                <span style={{ color: 'var(--text-muted)', marginTop: 4 }}>
                  Catatan: {order.catatan}
                </span>
              )}
            </div>
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 12 }}>
              Perbarui Status Pesanan
            </h2>
            <form onSubmit={handleUpdateStatus}>
              <div className="form-group">
                <select
                  className="form-select"
                  value={statusValue}
                  disabled={order.status_pesanan === 'dibatalkan'}
                  onChange={(e) => setStatusValue(e.target.value)}
                >
                  <option value="menunggu">Menunggu</option>
                  <option value="diproses">Diproses</option>
                  <option value="dikirim">Dikirim</option>
                  <option value="selesai">Selesai</option>
                  <option value="dibatalkan">Dibatalkan (kembalikan stok)</option>
                </select>
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={saving || order.status_pesanan === 'dibatalkan'}
              >
                Simpan Status
              </button>
            </form>
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 12 }}>
              Pengiriman &amp; Nomor Resi
            </h2>
            <form onSubmit={handleUpdateShipping}>
              <div className="form-group">
                <label className="form-label">Ekspedisi</label>
                <input
                  className="form-input"
                  value={shipForm.ekspedisi}
                  onChange={(e) => setShipForm({ ...shipForm, ekspedisi: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Nomor Resi (input manual)</label>
                <input
                  className="form-input"
                  placeholder="Contoh: JNE1234567890"
                  value={shipForm.no_resi}
                  onChange={(e) => setShipForm({ ...shipForm, no_resi: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Status Pengiriman</label>
                <select
                  className="form-select"
                  value={shipForm.status_kirim}
                  onChange={(e) => setShipForm({ ...shipForm, status_kirim: e.target.value })}
                >
                  <option value="diproses">Pesanan diproses</option>
                  <option value="diserahkan_kurir">Paket diserahkan ke kurir</option>
                  <option value="dalam_perjalanan">Dalam perjalanan</option>
                  <option value="diterima">Paket diterima</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Catatan Pengiriman</label>
                <textarea
                  className="form-textarea"
                  value={shipForm.catatan_kirim}
                  onChange={(e) => setShipForm({ ...shipForm, catatan_kirim: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-accent" style={{ width: '100%' }} disabled={saving}>
                Simpan Pengiriman
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
