import React, { useEffect, useState, useCallback } from 'react';
import { Printer, Eye, X } from 'lucide-react';
import api, { getApiError } from '../../services/api';
import { formatDateTime, formatRupiah } from '../../utils/format';
import { useToast } from '../../components/Toast';

export default function CashierHistoryPage() {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [metode, setMetode] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [detail, setDetail] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/pos/transactions', {
        params: { search, metode_bayar: metode, startDate, endDate },
      });
      setRows(res.data.data || []);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, metode, startDate, endDate, showToast]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/pos/transactions/${id}`);
      setDetail(res.data.data);
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Riwayat Kasir</h1>
          <p className="page-subtitle">Daftar seluruh transaksi POS beserta opsi lihat detail dan cetak ulang struk PDF.</p>
        </div>
      </div>

      <div className="filter-bar">
        <input
          className="form-input"
          placeholder="Cari nomor transaksi / kasir..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="form-select"
          value={metode}
          onChange={(e) => setMetode(e.target.value)}
        >
          <option value="">Semua Metode</option>
          <option value="tunai">Tunai</option>
          <option value="transfer">Transfer</option>
        </select>
        <input
          type="date"
          className="form-input"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <input
          type="date"
          className="form-input"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="empty-state">Memuat riwayat transaksi...</div>
        ) : rows.length === 0 ? (
          <div className="empty-state">Belum ada transaksi kasir sesuai filter.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nomor Transaksi</th>
                  <th>Tanggal</th>
                  <th>Kasir</th>
                  <th>Metode</th>
                  <th>Total</th>
                  <th style={{ textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id_transaksi}>
                    <td style={{ fontWeight: 700 }}>{r.nomor_transaksi}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(r.tgl_transaksi)}</td>
                    <td>{r.nama_kasir}</td>
                    <td>
                      <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>
                        {r.metode_bayar}
                      </span>
                    </td>
                    <td style={{ fontWeight: 700 }}>{formatRupiah(r.total)}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ marginRight: 6 }}
                        onClick={() => openDetail(r.id_transaksi)}
                      >
                        <Eye size={14} /> Detail
                      </button>
                      <a
                        href={`/api/pos/transactions/${r.id_transaksi}/receipt`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-primary btn-sm"
                      >
                        <Printer size={14} /> Struk
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detail && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h3 style={{ fontWeight: 700 }}>{detail.nomor_transaksi}</h3>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {formatDateTime(detail.tgl_transaksi)} • Kasir: {detail.nama_kasir}
                </div>
              </div>
              <button type="button" className="btn-icon" onClick={() => setDetail(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="table-wrap" style={{ marginBottom: 14 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Qty</th>
                    <th>Harga</th>
                    <th style={{ textAlign: 'right' }}>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((it) => (
                    <tr key={it.id_detail_transaksi}>
                      <td>{it.nama_produk}</td>
                      <td>{it.jumlah}</td>
                      <td>{formatRupiah(it.harga_satuan)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatRupiah(it.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.9rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Total</span>
                <strong>{formatRupiah(detail.total)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Dibayar ({detail.metode_bayar})</span>
                <strong>{formatRupiah(detail.jumlah_bayar)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Kembalian</span>
                <strong>{formatRupiah(detail.kembalian)}</strong>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setDetail(null)}>
                Tutup
              </button>
              <a
                href={`/api/pos/transactions/${detail.id_transaksi}/receipt`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary"
              >
                <Printer size={15} /> Cetak Ulang Struk
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
