import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../../services/api';
import { formatDateTime, formatRupiah, getOrderBadge, getPaymentBadge } from '../../utils/format';
import { useToast } from '../../components/Toast';

export default function AdminOrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/orders', {
        params: {
          search,
          status_pesanan: statusFilter,
          startDate,
          endDate,
        },
      });
      setOrders(res.data.data || []);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, startDate, endDate, showToast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Daftar Pesanan Online</h1>
          <p className="page-subtitle">Pantau dan proses seluruh pesanan pelanggan yang masuk.</p>
        </div>
      </div>

      <div className="filter-bar">
        <input
          className="form-input"
          placeholder="Cari kode / pelanggan..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="form-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">Semua Status</option>
          <option value="menunggu">Menunggu</option>
          <option value="diproses">Diproses</option>
          <option value="dikirim">Dikirim</option>
          <option value="selesai">Selesai</option>
          <option value="dibatalkan">Dibatalkan</option>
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
          <div className="empty-state">Memuat daftar pesanan...</div>
        ) : orders.length === 0 ? (
          <div className="empty-state">Belum ada pesanan online sesuai filter.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Pelanggan</th>
                  <th>Tanggal</th>
                  <th>Total</th>
                  <th>Pembayaran</th>
                  <th>Status Pesanan</th>
                  <th style={{ textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const oBadge = getOrderBadge(o.status_pesanan);
                  const pBadge = getPaymentBadge(o.status_pembayaran);
                  return (
                    <tr key={o.id_pesanan}>
                      <td style={{ fontWeight: 700 }}>{o.kode_pesanan}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{o.nama_pelanggan}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {o.nama_metode}
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(o.tgl_pesanan)}</td>
                      <td style={{ fontWeight: 700 }}>{formatRupiah(o.total)}</td>
                      <td><span className={`badge ${pBadge.cls}`}>{pBadge.label}</span></td>
                      <td><span className={`badge ${oBadge.cls}`}>{o.label_status}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <Link to={`/admin/pesanan/${o.id_pesanan}`} className="btn btn-outline btn-sm">
                          Detail
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
