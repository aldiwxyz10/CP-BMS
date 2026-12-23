import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../../services/api';
import { formatDateTime, formatRupiah, getOrderBadge } from '../../utils/format';
import { useToast } from '../../components/Toast';

export default function MyOrdersPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('berlangsung');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/orders/my', { params: { tab } });
      setOrders(res.data.data || []);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, showToast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <div className="page-header">
        <div>
          <h1>Pesanan Saya</h1>
          <p className="page-subtitle">Pantau pesanan berlangsung dan riwayat transaksi online Anda.</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <button
          type="button"
          className={`btn btn-sm ${tab === 'berlangsung' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setTab('berlangsung')}
        >
          Pesanan Berlangsung
        </button>
        <button
          type="button"
          className={`btn btn-sm ${tab === 'riwayat' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setTab('riwayat')}
        >
          Riwayat Pesanan
        </button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="empty-state">Memuat pesanan...</div>
        ) : orders.length === 0 ? (
          <div className="empty-state" style={{ padding: 40 }}>
            Belum ada pesanan pada kategori ini.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Kode Pesanan</th>
                  <th>Tanggal</th>
                  <th>Pengiriman</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const badge = getOrderBadge(o.status_pesanan);
                  return (
                    <tr key={o.id_pesanan}>
                      <td style={{ fontWeight: 700 }}>{o.kode_pesanan}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(o.tgl_pesanan)}</td>
                      <td>{o.nama_metode}</td>
                      <td style={{ fontWeight: 700 }}>{formatRupiah(o.total)}</td>
                      <td>
                        <span className={`badge ${badge.cls}`}>{o.label_status}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Link to={`/pesanan/${o.id_pesanan}`} className="btn btn-outline btn-sm">
                          Detail Pesanan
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
