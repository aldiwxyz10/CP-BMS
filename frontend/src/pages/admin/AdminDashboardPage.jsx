import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import api, { getApiError } from '../../services/api';
import { formatDateTime, formatRupiah, getOrderBadge } from '../../utils/format';
import { useToast } from '../../components/Toast';

const PIE_COLORS = ['#14284B', '#E87A3E'];

export default function AdminDashboardPage() {
  const { showToast } = useToast();
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
  const todayStr = today.toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(todayStr);
  const [year, setYear] = useState(today.getFullYear());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/dashboard', { params: { startDate, endDate, year } });
      setData(res.data.data);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, year, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const kpis = data?.kpis;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Dashboard Admin</h1>
          <p className="page-subtitle">
            Seluruh angka dan grafik diambil langsung dari database MySQL CP-BMS.
          </p>
        </div>
        <div className="filter-bar" style={{ marginBottom: 0 }}>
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
          <select
            className="form-select"
            style={{ minWidth: 100 }}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {[today.getFullYear(), today.getFullYear() - 1, today.getFullYear() - 2].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">Memuat analitik dashboard...</div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-card-label">Penjualan Hari Ini</div>
              <div className="stat-card-value" style={{ fontSize: '1.35rem' }}>
                {formatRupiah(kpis?.penjualan_hari_ini)}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Total Omzet (Periode)</div>
              <div className="stat-card-value" style={{ fontSize: '1.35rem' }}>
                {formatRupiah(kpis?.total_omzet)}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Jumlah Transaksi</div>
              <div className="stat-card-value">{kpis?.jumlah_transaksi ?? 0}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Pesanan Baru</div>
              <div className="stat-card-value" style={{ color: 'var(--accent)' }}>
                {kpis?.pesanan_baru ?? 0}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Pembayaran Menunggu</div>
              <div className="stat-card-value" style={{ color: 'var(--warning)' }}>
                {kpis?.pembayaran_menunggu ?? 0}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">
                Stok Menipis (&le; {kpis?.low_stock_threshold ?? 5})
              </div>
              <div className="stat-card-value" style={{ color: 'var(--danger)' }}>
                {kpis?.produk_stok_menipis ?? 0}
              </div>
            </div>
          </div>

          {/* Baris Grafik */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 18, marginBottom: 20 }}>
            <div className="card">
              <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 12 }}>
                Penjualan Harian (POS vs Online)
              </h2>
              {data?.daily_trend?.length ? (
                <div style={{ width: '100%', height: 260 }}>
                  <ResponsiveContainer>
                    <LineChart data={data.daily_trend}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="tanggal" fontSize={11} />
                      <YAxis fontSize={11} />
                      <Tooltip formatter={(v) => formatRupiah(v)} />
                      <Legend />
                      <Line type="monotone" dataKey="pos" name="Kasir POS" stroke="#14284B" strokeWidth={2} />
                      <Line type="monotone" dataKey="online" name="Online" stroke="#E87A3E" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="empty-state" style={{ padding: 36 }}>
                  Belum ada transaksi pada rentang tanggal ini.
                </div>
              )}
            </div>

            <div className="card">
              <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 12 }}>
                Perbandingan POS vs Online
              </h2>
              {kpis?.total_omzet > 0 ? (
                <div style={{ width: '100%', height: 260 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={data.comparison}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label={(entry) => entry.name}
                      >
                        {data.comparison.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => formatRupiah(v)} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="empty-state" style={{ padding: 36 }}>
                  Belum ada omzet tercatat.
                </div>
              )}
            </div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 12 }}>
              Penjualan Bulanan ({year})
            </h2>
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer>
                <BarChart data={data?.monthly_trend || []}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="bulan" fontSize={12} />
                  <YAxis fontSize={11} />
                  <Tooltip formatter={(v) => formatRupiah(v)} />
                  <Legend />
                  <Bar dataKey="pos" name="Kasir POS" fill="#14284B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="online" name="Online" fill="#E87A3E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tabel Pesanan Terbaru & Stok Menipis */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 0.75fr', gap: 18 }}>
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px' }}>
                <h2 style={{ fontSize: '1rem', fontWeight: 700 }}>Pesanan Terbaru</h2>
                <Link to="/admin/pesanan" className="btn btn-outline btn-sm">Semua</Link>
              </div>
              {data?.recent_orders?.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Kode</th>
                        <th>Pelanggan</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recent_orders.map((o) => {
                        const badge = getOrderBadge(o.status_pesanan);
                        return (
                          <tr key={o.id_pesanan}>
                            <td>
                              <Link to={`/admin/pesanan/${o.id_pesanan}`} style={{ fontWeight: 700, color: 'var(--accent)' }}>
                                {o.kode_pesanan}
                              </Link>
                              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                {formatDateTime(o.tgl_pesanan)}
                              </div>
                            </td>
                            <td>{o.nama_pelanggan}</td>
                            <td style={{ fontWeight: 600 }}>{formatRupiah(o.total)}</td>
                            <td><span className={`badge ${badge.cls}`}>{badge.label}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state" style={{ padding: 24 }}>Belum ada pesanan masuk.</div>
              )}
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px' }}>
                <h2 style={{ fontSize: '1rem', fontWeight: 700 }}>Produk Stok Rendah</h2>
                <Link to="/admin/stok" className="btn btn-outline btn-sm">Atur</Link>
              </div>
              {data?.low_stock_products?.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Produk</th>
                        <th style={{ textAlign: 'right' }}>Stok</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.low_stock_products.map((p) => (
                        <tr key={p.id_produk}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{p.nama_produk}</div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                              {p.nama_kategori}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <span className={`badge ${p.stok <= 0 ? 'badge-danger' : 'badge-warning'}`}>
                              {p.stok}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state" style={{ padding: 24 }}>Seluruh stok aman.</div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
