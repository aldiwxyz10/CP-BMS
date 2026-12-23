import React, { useEffect, useState, useCallback } from 'react';
import { FileText, FileSpreadsheet } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import api, { getApiError } from '../../services/api';
import { formatDateTime, formatRupiah } from '../../utils/format';
import { useToast } from '../../components/Toast';

export default function ReportsPage() {
  const { showToast } = useToast();
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
  const todayStr = today.toISOString().slice(0, 10);

  const [mode, setMode] = useState('bulanan');
  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(todayStr);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    if (nextMode === 'harian') {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (nextMode === 'bulanan') {
      setStartDate(firstDay);
      setEndDate(todayStr);
    }
  };

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports/sales', { params: { mode, startDate, endDate } });
      setReport(res.data.data);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [mode, startDate, endDate, showToast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const queryStr = `mode=${encodeURIComponent(mode)}&startDate=${encodeURIComponent(
    startDate
  )}&endDate=${encodeURIComponent(endDate)}`;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Laporan Penjualan</h1>
          <p className="page-subtitle">
            Gabungan transaksi Kasir POS dan pesanan online yang valid/diproses/dikirim/selesai.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a
            href={`/api/reports/sales/pdf?${queryStr}`}
            className="btn btn-primary btn-sm"
          >
            <FileText size={15} /> Export PDF
          </a>
          <a
            href={`/api/reports/sales/excel?${queryStr}`}
            className="btn btn-accent btn-sm"
          >
            <FileSpreadsheet size={15} /> Export Excel
          </a>
        </div>
      </div>

      <div className="filter-bar">
        <select
          className="form-select"
          value={mode}
          onChange={(e) => handleModeChange(e.target.value)}
        >
          <option value="harian">Harian</option>
          <option value="bulanan">Bulanan</option>
          <option value="kustom">Rentang Kustom</option>
        </select>
        <input
          type="date"
          className="form-input"
          value={startDate}
          onChange={(e) => {
            setMode('kustom');
            setStartDate(e.target.value);
          }}
        />
        <input
          type="date"
          className="form-input"
          value={endDate}
          onChange={(e) => {
            setMode('kustom');
            setEndDate(e.target.value);
          }}
        />
      </div>

      {loading ? (
        <div className="empty-state">Menghitung laporan penjualan...</div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-card-label">Total Omzet</div>
              <div className="stat-card-value" style={{ fontSize: '1.35rem' }}>
                {formatRupiah(report?.summary?.total_omzet)}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Omzet Kasir POS</div>
              <div className="stat-card-value" style={{ fontSize: '1.35rem' }}>
                {formatRupiah(report?.summary?.omzet_pos)}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Omzet Online</div>
              <div className="stat-card-value" style={{ fontSize: '1.35rem', color: 'var(--accent)' }}>
                {formatRupiah(report?.summary?.omzet_online)}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Total Transaksi</div>
              <div className="stat-card-value">{report?.summary?.jumlah_transaksi ?? 0}</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.65fr', gap: 18, marginBottom: 20 }}>
            <div className="card">
              <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 12 }}>Grafik Penjualan</h2>
              {report?.daily_trend?.length ? (
                <div style={{ width: '100%', height: 240 }}>
                  <ResponsiveContainer>
                    <BarChart data={report.daily_trend}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="tanggal" fontSize={11} />
                      <YAxis fontSize={11} />
                      <Tooltip formatter={(v) => formatRupiah(v)} />
                      <Legend />
                      <Bar dataKey="pos" name="POS" fill="#14284B" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="online" name="Online" fill="#E87A3E" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="empty-state" style={{ padding: 30 }}>Belum ada data transaksi.</div>
              )}
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '16px 18px' }}>
                <h2 style={{ fontSize: '1rem', fontWeight: 700 }}>Produk Terlaris</h2>
              </div>
              {report?.top_products?.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Produk</th>
                        <th style={{ textAlign: 'right' }}>Terjual</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.top_products.map((tp) => (
                        <tr key={tp.id_produk}>
                          <td style={{ fontWeight: 600 }}>{tp.nama_produk}</td>
                          <td style={{ textAlign: 'right' }}>
                            <span className="badge badge-success">{tp.total_terjual}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state" style={{ padding: 24 }}>Belum ada produk terjual.</div>
              )}
            </div>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 700 }}>Rincian Transaksi</h2>
            </div>
            {report?.transactions?.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Tanggal</th>
                      <th>Kanal</th>
                      <th>Kasir / Pelanggan</th>
                      <th>Metode / Status</th>
                      <th style={{ textAlign: 'right' }}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.transactions.map((tx) => (
                      <tr key={`${tx.kanal}-${tx.id}`}>
                        <td style={{ fontWeight: 700 }}>{tx.kode}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(tx.tanggal)}</td>
                        <td>
                          <span className={`badge ${tx.kanal === 'POS' ? 'badge-neutral' : 'badge-accent'}`}>
                            {tx.kanal}
                          </span>
                        </td>
                        <td>{tx.pihak}</td>
                        <td style={{ textTransform: 'capitalize' }}>{tx.metode}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatRupiah(tx.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state" style={{ padding: 28 }}>
                Tidak ada transaksi pada periode yang dipilih.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
